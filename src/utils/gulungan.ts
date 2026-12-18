// Aturan permainan TTS "Lingkaran Ahli Taurat" (serambi Bait Allah, Logos World; browser: public/js/kota-alim.js).
// Pemain menjawab TTS dari Bank Soal TTS yang diajukan para ahli Taurat. Beberapa kotak bertanda membentuk KATA RAHASIA
// (topik diskusi dari Gamaliel; jawaban bank lain); menebaknya lebih awal memberi bonus lebih besar.
// Nama "gulungan" di kode tetap dari versi pertama permainan ini. Fungsi di sini murni (tanpa database) supaya bisa dites.
import { buildCrossword, type CrosswordCell } from "../../public/js/puzzle-grid.js";

export type BankLevel = "MUDAH" | "SEDANG" | "SULIT";
export type BankTts = { id: number; clue: string; answer: string; difficulty: BankLevel; explanation: string | null; paketId?: number | null };

export type GulunganClue = {
  number: number; direction: "ACROSS" | "DOWN"; clue: string; answer: string;
  startRow: number; startCol: number; explanation: string; points: number;
  paketId: number | null; // Paket Soal asal (untuk tulisan "Disusun oleh … · Ditinjau oleh …"); null = soal lama
  bankId: number;         // id soal di bank_soal_tts (catatan jawaban per soal)
};
export type GulunganPuzzle = {
  level: BankLevel;
  gridSize: number;
  grid: CrosswordCell[][];
  clues: GulunganClue[];
  secret: { word: string; clue: string; explanation: string; cells: [number, number][] };
};

/** Komposisi soal per tingkat gulungan: berapa soal dari tiap tingkat bank. */
export const GULUNGAN_MIX: Record<BankLevel, Partial<Record<BankLevel, number>>> = {
  MUDAH: { MUDAH: 7 },
  SEDANG: { MUDAH: 3, SEDANG: 5 },
  SULIT: { SEDANG: 3, SULIT: 6 },
};
export const CLUE_POINTS: Record<BankLevel, number> = { MUDAH: 10, SEDANG: 15, SULIT: 20 };
export const SECRET_BASE = 30;       // poin kata rahasia
export const SECRET_PER_EMPTY = 5;   // bonus per kotak rahasia yang belum terisi saat ditebak
export const HINT_COST = 5;          // "Minta petunjuk": membuka satu huruf
export const MAX_HINTS = 3;
export const WRONG_SECRET_COST = 5;
export const MAX_SECRET_GUESSES = 3;

const shuffle = <T>(list: T[], rand: () => number) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
  return a;
};
const cleanText = (s: string | null) => String(s ?? "").trim();

/**
 * Menyusun satu gulungan dari isi Bank Soal TTS. Mengembalikan null jika bank belum cukup.
 * rand bisa diganti di tes supaya hasilnya tetap.
 */
export function makeGulungan(bank: BankTts[], level: BankLevel, rand: () => number = Math.random): GulunganPuzzle | null {
  const mix = GULUNGAN_MIX[level];
  const usable = bank.filter(b => /^[A-Z]{2,15}$/.test(b.answer));
  for (let attempt = 0; attempt < 30; attempt++) {
    const picked: BankTts[] = [];
    for (const [lv, count] of Object.entries(mix) as [BankLevel, number][]) {
      const pool = shuffle(usable.filter(b => b.difficulty === lv && !picked.some(p => p.answer === b.answer)), rand);
      if (pool.length < count) return null;
      picked.push(...pool.slice(0, count));
    }
    const nearLevel = (b: BankTts) => level === "SULIT" ? b.difficulty !== "MUDAH" : level === "MUDAH" ? b.difficulty !== "SULIT" : true;
    const puzzle = withSecret(picked, usable.filter(b => b.answer.length >= 4 && b.answer.length <= 8 && nearLevel(b)), level, rand);
    if (puzzle) return puzzle;
  }
  return null;
}

/**
 * "Main per tema": gulungan dari semua soal satu Paket Soal TTS (paket sudah dicek bisa disilangkan saat disimpan).
 * Kata rahasia tetap diambil dari jawaban Bank lain. Tingkat = tingkat terbanyak di paket. Null jika tidak bisa disusun.
 */
export function makeGulunganPaket(paket: BankTts[], bank: BankTts[], rand: () => number = Math.random): GulunganPuzzle | null {
  const picked = paket.filter(b => /^[A-Z]{2,15}$/.test(b.answer));
  if (picked.length < 3) return null;
  const counts = new Map<BankLevel, number>();
  picked.forEach(b => counts.set(b.difficulty, (counts.get(b.difficulty) ?? 0) + 1));
  const level = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]![0];
  const pool = bank.filter(b => /^[A-Z]{3,8}$/.test(b.answer));
  for (let attempt = 0; attempt < 10; attempt++) {
    const puzzle = withSecret(picked, pool, level, rand);
    if (puzzle) return puzzle;
  }
  return null;
}

// Menyusun kotak dari soal terpilih lalu mencari kata rahasia: jawaban bank lain yang semua hurufnya ada di kotak
// (satu kotak per huruf). Null jika ada jawaban yang tidak bisa disilangkan atau tidak ada kata rahasia yang cocok.
function withSecret(picked: BankTts[], candidatesPool: BankTts[], level: BankLevel, rand: () => number): GulunganPuzzle | null {
  const layout = buildCrossword(picked.map(b => ({ clue: b.clue, answer: b.answer, explanation: cleanText(b.explanation) })));
  if (layout.unplaced.length) return null;
  const letterCells: [number, number, string][] = [];
  layout.gridData.forEach((row, r) => row.forEach((cell, c) => { if (!cell.isBlack) letterCells.push([r, c, cell.letter]); }));
  const used = new Set(picked.map(p => p.answer));
  const candidates = shuffle(candidatesPool.filter(b => !used.has(b.answer)), rand);
  for (const cand of candidates) {
    const taken = new Set<string>();
    const cells: [number, number][] = [];
    for (const ch of cand.answer) {
      const options = shuffle(letterCells.filter(([r, c, l]) => l === ch && !taken.has(r + "," + c)), rand);
      if (!options.length) break;
      const [r, c] = options[0]!;
      taken.add(r + "," + c);
      cells.push([r, c]);
    }
    if (cells.length !== cand.answer.length) continue;
    const byAnswer = new Map(picked.map(b => [b.answer, b]));
    return {
      level,
      gridSize: layout.gridSize,
      grid: layout.gridData,
      clues: layout.clues.map(c => ({ ...c, points: CLUE_POINTS[byAnswer.get(c.answer)!.difficulty], paketId: byAnswer.get(c.answer)!.paketId ?? null, bankId: byAnswer.get(c.answer)!.id })),
      secret: { word: cand.answer, clue: cand.clue, explanation: cleanText(cand.explanation), cells },
    };
  }
  return null;
}

/** Kotak milik satu soal. */
export const clueCells = (c: Pick<GulunganClue, "direction" | "startRow" | "startCol" | "answer">): [number, number][] =>
  Array.from({ length: c.answer.length }, (_, i) => (c.direction === "ACROSS" ? [c.startRow, c.startCol + i] : [c.startRow + i, c.startCol]));

/** Tampilan gulungan untuk pemain: tanpa huruf jawaban dan tanpa kata rahasia. */
export function publicGulungan(p: GulunganPuzzle) {
  const slotAt = new Map(p.secret.cells.map(([r, c], i) => [r + "," + c, i + 1]));
  return {
    level: p.level,
    gridSize: p.gridSize,
    grid: p.grid.map((row, r) => row.map((cell, c) => ({ isBlack: cell.isBlack, number: cell.number, slot: slotAt.get(r + "," + c) ?? null }))),
    clues: p.clues.map(({ answer, explanation, paketId, bankId, ...rest }) => ({ ...rest, length: answer.length })),
    secret: { length: p.secret.word.length, clue: p.secret.clue },
    maxScore: maxScore(p),
  };
}

/** Nilai penuh (untuk bintang): semua soal + kata rahasia tanpa bonus awal. */
export const maxScore = (p: GulunganPuzzle) => p.clues.reduce((s, c) => s + c.points, 0) + SECRET_BASE;

/** Bintang 0-3 dari persentase nilai. */
export function starsFor(score: number, max: number) {
  if (score <= 0 || max <= 0) return 0;
  const pct = score / max;
  return pct >= 0.9 ? 3 : pct >= 0.6 ? 2 : 1;
}
