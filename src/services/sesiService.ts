import { eq, sql } from "drizzle-orm";
import { db } from "../db/db";
import { users } from "../db/schema";

// Keluar dari semua perangkat (tahap 16).
// Setiap tanda login (JWT di cookie `auth`) membawa `sv` = versi sesi pengguna saat masuk. Versi di database naik
// saat password diganti (Lupa password) atau saat pengguna menekan "Keluar dari semua perangkat"; sejak itu semua
// tanda login lama ditolak oleh pemeriksaan pusat di src/index.tsx. Tanda login lama tanpa `sv` dianggap versi 0.
//
// Versi disimpan sementara di memori (satu server) agar tidak membuka database di setiap permintaan;
// saat versi dinaikkan, catatan memori langsung dibuang sehingga penolakan berlaku seketika.

const SIMPAN_MS = 5 * 60 * 1000;
const cache = new Map<number, { versi: number | null; sampai: number }>();

// Versi sesi pengguna sekarang; null = akun tidak ada
export async function versiSesi(userId: number, now = Date.now()): Promise<number | null> {
  const ada = cache.get(userId);
  if (ada && ada.sampai > now) return ada.versi;
  const [baris] = await db.select({ versi: users.sessionVersion }).from(users).where(eq(users.id, userId));
  const versi = baris ? baris.versi : null;
  if (cache.size > 20000) cache.clear();
  cache.set(userId, { versi, sampai: now + SIMPAN_MS });
  return versi;
}

export function lupakanVersiSesi(userId: number): void {
  cache.delete(userId);
}

// Naikkan versi (bisa di dalam transaksi). Panggil lupakanVersiSesi setelah transaksi selesai.
export async function naikkanVersiSesi(userId: number, tx: Pick<typeof db, "update"> = db): Promise<void> {
  await tx.update(users).set({ sessionVersion: sql`${users.sessionVersion} + 1` }).where(eq(users.id, userId));
}

// Tanda login masih berlaku? (payload sudah lolos cek tanda tangan JWT)
export async function sesiMasihBerlaku(payload: { id?: unknown; sv?: unknown }): Promise<boolean> {
  const id = Number(payload.id);
  if (!Number.isInteger(id) || id <= 0) return true; // bukan tanda login pengguna; biarkan rute yang memutuskan
  const versi = await versiSesi(id);
  // Akun yang tidak ada dibiarkan: rute yang membutuhkan akun sudah mengeceknya ke database
  if (versi === null) return true;
  return (Number(payload.sv) || 0) === versi;
}
