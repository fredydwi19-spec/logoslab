// Tipe untuk kota-warga.js (dipakai juga oleh server TypeScript)
export type Warga = { name: string; role: string; ref: string; lines: string[] };
export const WALKERS: Warga[];
export const MERCHANTS: Warga[];
export const PRIESTS: Warga[];
export const SHEPHERD: Warga;
