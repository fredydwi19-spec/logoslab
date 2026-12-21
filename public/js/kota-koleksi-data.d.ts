// Tipe untuk kota-koleksi-data.js (dipakai juga oleh server TypeScript)
export type Potongan = { kunci: string; peta: string; x: number; z: number; r: number; petunjuk: string; teks: string };
export type Gulungan = { kunci: string; judul: string; rujukan: string; potongan: Potongan[] };
export const KOLEKSI: Gulungan[];
export const KOLEKSI_XP: number;
export const SEMUA_POTONGAN: (Potongan & { gulungan: string })[];
export const KUNCI_POTONGAN: Set<string>;
export function gulunganDari(kunciPotongan: string): Gulungan | null;
