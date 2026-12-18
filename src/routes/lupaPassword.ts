import { Elysia } from "elysia";
import { and, eq, gt, lte } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { db } from "../db/db";
import { passwordResetTokens, users } from "../db/schema";
import { sameOrigin } from "../utils/sameOrigin";
import { clientIp } from "../services/loginLimiter";
import { sendInfoAkunGoogleEmail, sendResetPasswordEmail } from "../utils/mailer";
import { lupakanVersiSesi, naikkanVersiSesi } from "../services/sesiService";
import {
  MASA_BERLAKU_MENIT, PESAN_TERKIRIM, bentukTokenBenar, bolehMinta, buatToken, emailWajar, hashToken,
  periksaPasswordBaru, rapikanEmail,
} from "../utils/lupaPassword";
import { LupaPasswordPage, ResetPasswordPage } from "../views/pages/LupaPasswordPage";

// Lupa password (tahap 14). Alur: /lupa-password → email berisi tautan → /reset-password?token=… → password baru.
// - Balasan permintaan selalu sama (email terdaftar atau tidak), dan email dikirim di belakang layar
//   supaya lama balasan juga tidak membocorkan email mana yang terdaftar.
// - Token disimpan sebagai hash, berlaku 1 jam, sekali pakai; meminta tautan baru membatalkan tautan lama.

const halaman = (html: string) => new Response(html, {
  headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
});

async function tokenBerlaku(token: unknown) {
  if (!bentukTokenBenar(token)) return null;
  const [baris] = await db.select({ id: passwordResetTokens.id, userId: passwordResetTokens.userId })
    .from(passwordResetTokens)
    .where(and(eq(passwordResetTokens.tokenHash, hashToken(token)), gt(passwordResetTokens.expiresAt, new Date())));
  return baris ?? null;
}

async function prosesPermintaan(email: string) {
  const [user] = await db.select({ id: users.id, email: users.email, password: users.password, googleId: users.googleId })
    .from(users).where(eq(users.email, email));
  if (!user?.email) return;
  if (user.password) {
    const token = buatToken();
    await db.transaction(async (tx) => {
      await tx.delete(passwordResetTokens).where(eq(passwordResetTokens.userId, user.id));
      await tx.insert(passwordResetTokens).values({
        userId: user.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + MASA_BERLAKU_MENIT * 60 * 1000),
      });
    });
    await sendResetPasswordEmail(user.email, token);
  } else if (user.googleId) {
    await sendInfoAkunGoogleEmail(user.email);
  }
}

export const lupaPasswordRoutes = new Elysia()
  .get("/lupa-password", () => halaman(LupaPasswordPage()))
  .get("/reset-password", async ({ query }) => halaman(ResetPasswordPage({ berlaku: !!(await tokenBerlaku(query.token)) })))
  .post("/api/auth/lupa-password", async ({ body, request, server, set }) => {
    if (!sameOrigin(request)) { set.status = 403; return { error: "Ditolak." }; }
    const email = rapikanEmail((body as any)?.email);
    if (!emailWajar(email)) { set.status = 400; return { error: "Masukkan alamat email yang benar." }; }
    const ip = clientIp(request, server?.requestIP(request)?.address);
    if (!bolehMinta(email, ip)) {
      set.status = 429;
      return { error: "Terlalu banyak permintaan untuk email ini. Coba lagi dalam 1 jam." };
    }
    // Dikerjakan di belakang layar: balasan tidak menunggu database dan pengiriman email
    prosesPermintaan(email).catch((err) => console.error("[Lupa password] Gagal memproses permintaan:", err));
    // Token yang sudah kedaluwarsa dibersihkan sesekali
    db.delete(passwordResetTokens).where(lte(passwordResetTokens.expiresAt, new Date())).catch(() => {});
    return { pesan: PESAN_TERKIRIM };
  })
  .post("/api/auth/reset-password", async ({ body, request, set }) => {
    if (!sameOrigin(request)) { set.status = 403; return { error: "Ditolak." }; }
    const { token, password, konfirmasi } = (body ?? {}) as Record<string, unknown>;
    const baris = await tokenBerlaku(token);
    if (!baris) {
      set.status = 400;
      return { error: "Tautan sudah kedaluwarsa atau sudah dipakai. Minta tautan baru di halaman Lupa Password." };
    }
    const cek = periksaPasswordBaru(password, konfirmasi);
    if (!cek.ok) { set.status = 400; return { error: cek.error }; }
    const hash = await bcrypt.hash(password as string, 10);
    const dipakai = await db.transaction(async (tx) => {
      // Hapus token lebih dulu: bila dua permintaan datang bersamaan, hanya satu yang berhasil
      const hasil = await tx.delete(passwordResetTokens).where(eq(passwordResetTokens.id, baris.id));
      if (Number((hasil as any)[0]?.affectedRows ?? 0) !== 1) return false;
      await tx.delete(passwordResetTokens).where(eq(passwordResetTokens.userId, baris.userId));
      // Email terbukti milik pemain (tautan diterima di emailnya), jadi akun yang belum terverifikasi ikut aktif
      await tx.update(users).set({ password: hash, isVerified: true }).where(eq(users.id, baris.userId));
      // Semua sesi login lama (di perangkat lain) ikut keluar
      await naikkanVersiSesi(baris.userId, tx);
      return true;
    });
    lupakanVersiSesi(baris.userId);
    if (!dipakai) {
      set.status = 400;
      return { error: "Tautan sudah kedaluwarsa atau sudah dipakai. Minta tautan baru di halaman Lupa Password." };
    }
    return { success: true };
  });
