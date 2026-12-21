// Koleksi Gulungan (tahap 38): GET /api/kota/koleksi (potongan yang sudah diambil) dan POST /api/kota/koleksi/ambil.
// Potongan diambil saat pemain mendekatinya di dunia 3D. Kunci dicek dengan daftar sah; kunci unik di tabel menjamin
// setiap potongan hanya tercatat sekali, dan XP gulungan lengkap diberikan dalam transaksi yang sama.
import { Elysia } from "elysia";
import { jwt } from "@elysiajs/jwt";
import { eq } from "drizzle-orm";
import { db } from "../db/db";
import { koleksiPotongan, notifications } from "../db/schema";
import { addXp } from "../services/xpService";
import { sameOrigin } from "../utils/sameOrigin";
import { KOLEKSI_XP, KUNCI_POTONGAN, gulunganDari } from "../../public/js/kota-koleksi-data.js";
import { TEKS_PENJAGA_GULUNGAN, gulunganLengkap, ringkasKoleksi, teksGulunganLengkap } from "../utils/koleksi";

const JEDA_MS = 800; // jeda minimum antarpengambilan per pemain
const terakhir = new Map<number, number>();

export const koleksiRoutes = new Elysia({ prefix: "/api/kota/koleksi" })
  .use(jwt({ name: "jwt", secret: process.env.JWT_SECRET! }))
  .derive(async ({ jwt, cookie }) => {
    const payload = cookie.auth?.value ? await jwt.verify(String(cookie.auth.value)) : null;
    return { userId: payload ? Number((payload as any).id) : null };
  })
  .get("/", async ({ userId, set }) => {
    set.headers["Cache-Control"] = "no-store";
    if (!userId) return { success: true, diambil: [] };
    const rows = await db.select({ kunci: koleksiPotongan.kunci }).from(koleksiPotongan).where(eq(koleksiPotongan.userId, userId));
    return { success: true, diambil: rows.map((r) => r.kunci) };
  })
  .post("/ambil", async ({ userId, body, request, set }) => {
    if (!sameOrigin(request)) { set.status = 403; return { error: "Ditolak." }; }
    if (!userId) { set.status = 401; return { error: "Masuk akun untuk mengumpulkan potongan gulungan." }; }
    const kunci = String((body as any)?.kunci ?? "");
    if (!KUNCI_POTONGAN.has(kunci)) { set.status = 400; return { error: "Potongan tidak dikenal." }; }
    const now = Date.now();
    if (now - (terakhir.get(userId) ?? 0) < JEDA_MS) { set.status = 429; return { error: "Pelan-pelan, coba lagi." }; }
    terakhir.set(userId, now);
    const gulungan = gulunganDari(kunci)!;
    return db.transaction(async (tx) => {
      const [res] = await tx.insert(koleksiPotongan).ignore().values({ userId, kunci });
      const rows = await tx.select({ kunci: koleksiPotongan.kunci }).from(koleksiPotongan).where(eq(koleksiPotongan.userId, userId));
      const diambil = new Set(rows.map((r) => r.kunci));
      const ringkas = ringkasKoleksi(diambil);
      if (res.affectedRows !== 1) return { success: true, baru: false, ...ringkas, diambil: [...diambil] };
      const lengkap = gulunganLengkap(gulungan, diambil);
      if (lengkap) {
        await addXp(tx, userId, KOLEKSI_XP, "GAME", `Koleksi Gulungan · ${gulungan.judul}`);
        await tx.insert(notifications).values({ userId, message: teksGulunganLengkap(gulungan, KOLEKSI_XP) });
        if (ringkas.semuaLengkap) await tx.insert(notifications).values({ userId, message: TEKS_PENJAGA_GULUNGAN });
      }
      return { success: true, baru: true, gulunganLengkap: lengkap ? gulungan.kunci : null, xp: lengkap ? KOLEKSI_XP : 0, ...ringkas, diambil: [...diambil] };
    });
  });
