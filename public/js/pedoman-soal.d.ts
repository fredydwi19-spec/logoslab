// Tipe untuk pedoman-soal.js (pedoman dan pengecekan Paket Soal, dipakai browser dan server).
export type PaketType = "QUIZ" | "FILL_THE_BLANK" | "CROSSWORD" | "WORD_SEARCH";
export type PaketIssue = { no: number; text: string };
export declare const PEDOMAN_BATAS: Record<PaketType, Record<string, number>>;
export declare const PEDOMAN: Record<PaketType, string[]>;
export declare const hasAyat: (text: unknown) => boolean;
export declare function checkPaket(gameType: string, items: unknown): { errors: PaketIssue[]; tips: PaketIssue[] };
export declare function describeIssue(gameType: string, issue: PaketIssue): string;
