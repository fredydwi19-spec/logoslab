// Tipe untuk csv-soal.js (impor dan template CSV soal Quiz / Fill the Blank).
export declare function bacaCsv(text: unknown): string[][];
export declare function tulisCsv(rows: unknown[][]): string;
export declare function templateCsv(gameType: string): string;
export declare function soalDariCsv(gameType: string, text: unknown): { soal: any[]; dilewati: { baris: number; alasan: string }[] };
