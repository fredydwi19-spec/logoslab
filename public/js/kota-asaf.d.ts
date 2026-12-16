// Tipe untuk kota-asaf.js (dipakai oleh tes TypeScript)
export type AsafEntry = { id: string; t: string | null; q: string; k: string[]; a?: string; r?: string; dyn?: "gulungan" };
export const ASAF_TOPICS: { key: string; label: string; icon: string }[];
export const ASAF_QA: AsafEntry[];
export const ASAF_GREETING: string;
export const ASAF_UNKNOWN: string;
export function normalizeAsk(text: string): string;
export function findAsafAnswer(text: string): AsafEntry | null;
export function relatedAsaf(entry: AsafEntry | null, asked?: Set<string>, count?: number): AsafEntry[];
export function scrollListAnswer(materials: { title: string }[]): string;
