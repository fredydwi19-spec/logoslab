// Tipe untuk kota-cuaca.js (bagian murni yang dipakai tes)
export const WAKTU: { key: string; name: string; hour: number; icon: string }[];
export const CUACA: { key: string; name: string; icon: string; chance: number }[];
export function bagianHari(h: number): string;
export function cuacaOtomatis(ms: number): string;
export function createCuaca(opts: any): any;
