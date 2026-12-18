// Tipe untuk kota-cuaca.js (bagian murni yang dipakai tes)
export const WAKTU: { key: string; name: string; hour: number; icon: string }[];
export const CUACA: { key: string; name: string; icon: string }[];
export function bagianHari(h: number): string;
export function cuacaPada(msLokal: number): string;
export function cuacaBerikut(now: string, r: number, jam: number, hujan: number): string;
export function createCuaca(opts: any): any;
