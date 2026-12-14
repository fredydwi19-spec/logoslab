// Tipe untuk kota-tempat.js (dipakai juga oleh server TypeScript)
export const WORLD: number;
export const WALL_R: number;
export const TEMPLE: { x: number; z: number; w: number; d: number };
export const REGIONS: { name: string; x: number; z: number; verse: string }[];
export function placeName(x: number, z: number): { name: string; verse: string };
export const VISIT_PLACES: { name: string; hint: string }[];
