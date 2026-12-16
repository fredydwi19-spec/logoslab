// Tipe untuk puzzle-grid.js (penyusun grid Word Search & TTS yang dipakai browser dan server).
export declare const cleanAnswer: (raw: unknown) => string;
export declare const WS_DIRECTIONS: Record<"EASY" | "MEDIUM" | "HARD", [number, number][]>;
export declare const WS_BASE_SIZE: Record<"EASY" | "MEDIUM" | "HARD", number>;
export declare function buildWordSearchGrid(words: string[], difficulty: string):
  { gridSize: number; gridData: string[][]; error?: undefined } | { error: string; gridSize?: undefined; gridData?: undefined };
export type CrosswordCell = { letter: string; isBlack: boolean; number: number | null };
export type CrosswordClue = { number: number; direction: "ACROSS" | "DOWN"; clue: string; answer: string; startRow: number; startCol: number; explanation: string };
export declare function buildCrossword(items: { clue: string; answer: string; explanation?: string }[]):
  { gridSize: number; gridData: CrosswordCell[][]; clues: CrosswordClue[]; unplaced: string[] };
