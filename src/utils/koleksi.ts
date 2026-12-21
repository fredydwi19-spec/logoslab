// Koleksi Gulungan: aturan murni (tanpa database) supaya mudah dites. Data gulungan di public/js/kota-koleksi-data.js.
import { KOLEKSI, SEMUA_POTONGAN, type Gulungan } from "../../public/js/kota-koleksi-data.js";

export const TOTAL_POTONGAN = SEMUA_POTONGAN.length;

/** Apakah semua potongan satu gulungan sudah diambil. */
export const gulunganLengkap = (g: Gulungan, diambil: ReadonlySet<string>) => g.potongan.every((p) => diambil.has(p.kunci));

/** Ringkasan kemajuan: jumlah potongan, gulungan lengkap, dan apakah semuanya lengkap (lencana Penjaga Gulungan). */
export function ringkasKoleksi(kunci: Iterable<string>) {
  const sah = new Set(SEMUA_POTONGAN.map((p) => p.kunci));
  const diambil = new Set([...kunci].filter((k) => sah.has(k)));
  const lengkap = KOLEKSI.filter((g) => gulunganLengkap(g, diambil)).map((g) => g.kunci);
  return { potongan: diambil.size, total: TOTAL_POTONGAN, lengkap, semuaLengkap: lengkap.length === KOLEKSI.length };
}

export const teksGulunganLengkap = (g: Gulungan, xp: number) =>
  `Gulungan "${g.judul}" lengkap! Ayatnya (${g.rujukan}) kini terbuka di Koleksi Gulungan Logos World. +${xp} XP.`;
export const TEKS_PENJAGA_GULUNGAN =
  'Selamat! Kamu mengumpulkan semua potongan gulungan di Logos World dan mendapat lencana "Penjaga Gulungan". Lihat di Koleksi Lencana dashboard-mu.';
