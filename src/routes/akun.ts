import { Elysia } from "elysia";
import { jwt } from "@elysiajs/jwt";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { db } from "../db/db";
import { users } from "../db/schema";
import { sameOrigin } from "../utils/sameOrigin";
import { namaFileUnduhan, periksaPermintaanHapus } from "../utils/privasi";
import { hapusAkunPemain, kumpulkanDataPemain, punyaDataTim } from "../services/akunService";
import { lupakanVersiSesi, naikkanVersiSesi } from "../services/sesiService";
import { KebijakanPrivasiPage } from "../views/pages/KebijakanPrivasiPage";

// Privasi & data pribadi (tahap 13): halaman Kebijakan Privasi, unduh data, dan hapus akun.
// Pengguna selalu dicek dari database (bukan hanya dari token), supaya akun yang sudah dihapus tidak bisa dipakai lagi.

async function penggunaDariCookie(jwtPlugin: any, cookie: any) {
  const token = cookie.auth?.value;
  const payload = token ? await jwtPlugin.verify(String(token)) : null;
  if (!payload) return null;
  const [me] = await db.select({ id: users.id, role: users.role, password: users.password }).from(users).where(eq(users.id, Number((payload as any).id)));
  return me ?? null;
}

export const akunRoutes = new Elysia()
  .use(jwt({ name: "jwt", secret: process.env.JWT_SECRET! }))
  .get("/privasi", async ({ jwt, cookie }) => {
    const me = await penggunaDariCookie(jwt, cookie);
    return new Response(KebijakanPrivasiPage({ loggedIn: !!me }), { headers: { "Content-Type": "text/html; charset=utf-8" } });
  })
  // Unduh seluruh data akun sebagai file JSON
  .get("/api/akun/data", async ({ jwt, cookie, set }) => {
    const me = await penggunaDariCookie(jwt, cookie);
    if (!me) { set.status = 401; return { error: "Masuk akun dulu untuk mengunduh data." }; }
    const data = await kumpulkanDataPemain(me.id);
    if (!data) { set.status = 404; return { error: "Akun tidak ditemukan." }; }
    return new Response(JSON.stringify(data, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${namaFileUnduhan(new Date())}"`,
        "Cache-Control": "no-store",
      },
    });
  })
  // Keluar dari semua perangkat (tahap 16): versi sesi naik, semua tanda login akun ini (termasuk perangkat ini) tidak berlaku
  .post("/api/akun/keluar-semua", async ({ jwt, cookie, request, set }) => {
    if (!sameOrigin(request)) { set.status = 403; return { error: "Ditolak." }; }
    const me = await penggunaDariCookie(jwt, cookie);
    if (!me) { set.status = 401; return { error: "Masuk akun dulu." }; }
    await naikkanVersiSesi(me.id);
    lupakanVersiSesi(me.id);
    cookie.auth?.remove();
    return { success: true };
  })
  // Hapus akun sendiri: JSON { konfirmasi: "HAPUS AKUN", password? }. Hanya pemain (USER) tanpa karya tim.
  .post("/api/akun/hapus", async ({ jwt, cookie, body, request, set }) => {
    if (!sameOrigin(request)) { set.status = 403; return { error: "Ditolak." }; }
    const me = await penggunaDariCookie(jwt, cookie);
    if (!me) { set.status = 401; return { error: "Masuk akun dulu." }; }
    if (me.role !== "USER" || (await punyaDataTim(me.id))) {
      set.status = 403;
      return { error: "Akun tim tidak bisa dihapus sendiri karena terkait paket soal dan materi. Hubungi Ketua Tim." };
    }
    const punyaPassword = !!me.password;
    const periksa = periksaPermintaanHapus(body, punyaPassword);
    if (!periksa.ok) { set.status = 400; return { error: periksa.error }; }
    if (punyaPassword && !(await bcrypt.compare(String((body as any).password), me.password!))) {
      set.status = 400;
      return { error: "Password salah." };
    }
    await hapusAkunPemain(me.id);
    cookie.auth?.remove();
    return { success: true };
  });
