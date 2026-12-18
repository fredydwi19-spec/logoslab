// Tipe untuk kota-desa.js (dipakai juga oleh server TypeScript)
export type DesaKey = "betania" | "betfage" | "betlehem" | "emaus" | "yerikho";
export const DESA_KEYS: DesaKey[];
export function isDesaKey(v: unknown): v is DesaKey;
export const MAP_NAMES: Record<string, string>;
export const DESA_LIST: Record<DesaKey, {
  key: DesaKey; name: string; sub: string; verse: string; world: number;
  plaza: { x: number; z: number; r: number };
  exits: { to: string; x: number; z: number; arrive: [number, number]; path?: [number, number][] }[];
  kisah: { key: string; title: string; x: number; z: number; r: number; ref: string; text: string[]; quote: string }[];
  people: { name: string; role: string; x: number; z: number; ref: string; lines: string[] }[];
  walkers: { name: string; role: string; path: [number, number][]; ref: string; lines: string[] }[];
  games: {
    belajar: { x: number; z: number; teacher: { name: string; role: string; hello: string } };
    diskusi: { x: number; z: number; title: string; sub: string; people: { name: string; role: string; a: number; head?: boolean; model?: string; hello: string; ask?: string[] }[] };
  };
  life: {
    courtyards: number;
    items: ["tungku" | "pengirikan" | "pemeras" | "kandang", number, number][];
    fences: [number, number, number][];
    wheat?: [number, number, number, number, number][];
    terraces?: { radii: number[]; from: number; to: number };
    herodium?: { x: number; z: number };
    balsam?: { x: number; z: number; w: number; d: number };
    cukai?: { x: number; z: number };
  };
  ground(x: number, z: number): number;
  village(x: number, z: number): boolean;
}>;
export const YERUSALEM_EXITS: { to: string; x: number; z: number; arrive: [number, number]; path: [number, number][] }[];
export function routeOf(a: string, b: string): { km: number; via: string };
export function travelTime(km: number, mode: "kaki" | "keledai"): string;
export function desaPlaceName(d: (typeof DESA_LIST)[DesaKey], x: number, z: number): { name: string; verse: string };
export function desaSpawn(d: (typeof DESA_LIST)[DesaKey], dari: string | null): [number, number, number];
export function yerusalemSpawn(dari: string | null): [number, number, number] | null;
