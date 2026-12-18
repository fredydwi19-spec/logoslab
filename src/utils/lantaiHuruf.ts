// Aturan permainan "Gulungan Rusak" (dulu Lantai Huruf; Word Search sambil berjalan di dalam Rumah Penyalin, Logos World).
// Grid huruf raksasa dilukis di lantai halaman. Pemain berdiri di huruf pertama sebuah kata, menekan E,
// berjalan ke huruf terakhir, lalu menekan E lagi. Fungsi di sini murni (tanpa database) supaya bisa dites.
import { buildWordSearchGrid, cleanAnswer } from "../../public/js/puzzle-grid.js";
import type { BankLevel } from "./gulungan";

export type LantaiTheme = { id: number; theme: string; description: string | null; difficulty: BankLevel; words: string };
export type LantaiWord = { word: string; explanation: string; cells: [number, number][] };
export type LantaiFloor = {
  themeId: number; theme: string; description: string; level: BankLevel;
  gridSize: number; grid: string[][]; words: LantaiWord[];
};

const GRID_LEVEL: Record<BankLevel, "EASY" | "MEDIUM" | "HARD"> = { MUDAH: "EASY", SEDANG: "MEDIUM", SULIT: "HARD" };
export const WORD_POINTS: Record<BankLevel, number> = { MUDAH: 10, SEDANG: 15, SULIT: 20 };
export const TIME_LIMIT_SEC: Record<BankLevel, number> = { MUDAH: 240, SEDANG: 360, SULIT: 480 };
export const TIME_BONUS_MAX = 30; // bonus waktu jika semua kata ditemukan: sebanding sisa waktu
const ALL_DIRECTIONS: [number, number][] = [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]];

function parseWords(json: string): { word: string; explanation: string }[] {
  try {
    const list = JSON.parse(json);
    if (!Array.isArray(list)) return [];
    return list.map((w: any) => ({ word: cleanAnswer(w?.word), explanation: String(w?.explanation ?? "").trim() }))
      .filter((w) => w.word.length >= 2);
  } catch {
    return [];
  }
}

/** Letak sebuah kata di grid (arah apa pun), atau null jika tidak ada. */
export function findWordCells(grid: string[][], word: string): [number, number][] | null {
  const n = grid.length;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (grid[r]![c] !== word[0]) continue;
    for (const [dr, dc] of ALL_DIRECTIONS) {
      const cells: [number, number][] = [];
      for (let i = 0; i < word.length; i++) {
        const rr = r + dr * i, cc = c + dc * i;
        if (rr < 0 || cc < 0 || rr >= n || cc >= n || grid[rr]![cc] !== word[i]) break;
        cells.push([rr, cc]);
      }
      if (cells.length === word.length) return cells;
    }
  }
  return null;
}

/** Menyusun lantai dari satu tema Bank Word Search. Grid sama untuk tema yang sama (penyusun grid deterministik). */
export function makeFloor(theme: LantaiTheme): LantaiFloor | null {
  const list = parseWords(theme.words);
  if (list.length < 3) return null;
  const built = buildWordSearchGrid(list.map((w) => w.word), GRID_LEVEL[theme.difficulty] ?? "EASY");
  if (built.error !== undefined) return null;
  const words: LantaiWord[] = [];
  for (const w of list) {
    const cells = findWordCells(built.gridData, w.word);
    if (!cells) return null;
    words.push({ ...w, cells });
  }
  return {
    themeId: theme.id, theme: theme.theme, description: theme.description ?? "", level: theme.difficulty,
    gridSize: built.gridSize, grid: built.gridData, words,
  };
}

/** Versi lantai untuk browser: huruf dan daftar kata saja, tanpa letak kata dan penjelasan. */
/**
 * Satu baris gulungan rusak di Rumah Penyalin: penjelasan kata dengan kata itu sebagai bagian yang robek.
 * parts = potongan teks; di antara dua potongan ada satu bagian robek (diisi kata itu setelah ditemukan).
 * Jika kata tidak muncul di penjelasannya, bagian robek diletakkan di awal: "____: penjelasan".
 */
export function scrollLine(word: string, explanation: string): string[] {
  const text = explanation.trim();
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(?<![\\p{L}])${escaped}(?![\\p{L}])`, "giu");
  const parts = text.split(re);
  if (parts.length > 1) return parts;
  return ["", text ? ": " + text : ""];
}

export function publicFloor(floor: LantaiFloor) {
  return {
    themeId: floor.themeId, theme: floor.theme, description: floor.description, level: floor.level,
    gridSize: floor.gridSize, grid: floor.grid, words: floor.words.map((w) => w.word),
    // Gulungan rusak: kata yang dicari sudah dikirim di "words", jadi penjelasan berlubang ini tidak membocorkan letak kata
    lines: floor.words.map((w) => scrollLine(w.word, w.explanation)),
    timeLimit: TIME_LIMIT_SEC[floor.level], pointsPerWord: WORD_POINTS[floor.level],
  };
}

/** Kotak-kotak pada garis lurus (mendatar, menurun, atau diagonal) dari (r1,c1) ke (r2,c2); null jika bukan garis lurus. */
export function segmentCells(size: number, r1: number, c1: number, r2: number, c2: number): [number, number][] | null {
  if (![r1, c1, r2, c2].every((v) => Number.isInteger(v) && v >= 0 && v < size)) return null;
  const dr = Math.sign(r2 - r1), dc = Math.sign(c2 - c1);
  const len = Math.max(Math.abs(r2 - r1), Math.abs(c2 - c1));
  if (len === 0) return null;
  if (dr !== 0 && dc !== 0 && Math.abs(r2 - r1) !== Math.abs(c2 - c1)) return null;
  return Array.from({ length: len + 1 }, (_, i) => [r1 + dr * i, c1 + dc * i] as [number, number]);
}

/** Kata yang ditandai pemain: indeks kata yang belum ditemukan dan hurufnya cocok (boleh dibaca terbalik), atau -1. */
export function matchSegment(floor: LantaiFloor, found: Set<number>, r1: number, c1: number, r2: number, c2: number) {
  const cells = segmentCells(floor.gridSize, r1, c1, r2, c2);
  if (!cells) return { index: -1, cells: null };
  const text = cells.map(([r, c]) => floor.grid[r]![c]).join("");
  const reversed = [...text].reverse().join("");
  const index = floor.words.findIndex((w, i) => !found.has(i) && (w.word === text || w.word === reversed));
  return { index, cells };
}

/** Skor: poin per kata + bonus waktu (hanya jika semua kata ditemukan). */
export function lantaiScore(floor: LantaiFloor, foundCount: number, secondsLeft: number) {
  const words = foundCount * WORD_POINTS[floor.level];
  const all = foundCount === floor.words.length;
  const timeBonus = all ? Math.round(TIME_BONUS_MAX * Math.max(0, Math.min(1, secondsLeft / TIME_LIMIT_SEC[floor.level]))) : 0;
  return { score: words + timeBonus, timeBonus, maxScore: floor.words.length * WORD_POINTS[floor.level] + TIME_BONUS_MAX };
}

/** Tema hari ini: sama untuk semua pemain, berganti setiap hari (urutan id tema). day = "YYYY-MM-DD". */
export function todayThemeIndex(count: number, day: string) {
  if (count <= 0) return -1;
  const n = Math.floor(Date.parse(day + "T00:00:00Z") / 86_400_000);
  return ((n % count) + count) % count;
}
