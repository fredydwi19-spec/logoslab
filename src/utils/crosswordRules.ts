// Aturan satu Paket Soal Teka-Teki Silang (TTS): tim hanya menulis petunjuk, jawaban, dan penjelasan;
// letak kotak disusun otomatis oleh buildCrossword (public/js/puzzle-grid.js).
import { buildCrossword, cleanAnswer, type CrosswordCell, type CrosswordClue } from "../../public/js/puzzle-grid.js";

export const CW_MIN_CLUES = 3;
export const CW_MAX_CLUES = 20;
export const CW_MIN_LETTERS = 3;  // sama dengan pedoman Paket Soal (public/js/pedoman-soal.js)
export const CW_MAX_LETTERS = 12;

export type CrosswordLayout = { gridSize: number; gridData: CrosswordCell[][]; clues: CrosswordClue[] };

/** Memeriksa soal satu paket lalu menyusun gridnya. Mengembalikan grid siap simpan, atau pesan kesalahan pertama. */
export function checkAndBuildCrossword(items: unknown): ({ ok: true } & CrosswordLayout) | { ok: false; error: string } {
  if (!Array.isArray(items)) return { ok: false, error: "Daftar soal tidak valid" };
  const list = items
    .map((it: any) => ({ clue: String(it?.clue ?? "").trim(), raw: String(it?.answer ?? ""), answer: cleanAnswer(it?.answer), explanation: String(it?.explanation ?? "").trim() }))
    .filter(it => it.clue || it.raw.trim() || it.explanation);
  if (list.length < CW_MIN_CLUES || list.length > CW_MAX_CLUES) {
    return { ok: false, error: `Satu paket TTS harus berisi ${CW_MIN_CLUES}-${CW_MAX_CLUES} soal (sekarang ${list.length})` };
  }
  const seen = new Set<string>();
  for (const [i, it] of list.entries()) {
    const where = `Soal ke-${i + 1}`;
    if (!it.clue) return { ok: false, error: `${where} belum punya petunjuk` };
    if (/[^A-Za-z\s]/.test(it.raw)) return { ok: false, error: `${where}: jawaban "${it.raw}" hanya boleh berisi huruf` };
    if (it.answer.length < CW_MIN_LETTERS || it.answer.length > CW_MAX_LETTERS) {
      return { ok: false, error: `${where}: jawaban harus ${CW_MIN_LETTERS}-${CW_MAX_LETTERS} huruf` };
    }
    if (seen.has(it.answer)) return { ok: false, error: `Jawaban ${it.answer} ditulis dua kali` };
    seen.add(it.answer);
  }
  const layout = buildCrossword(list);
  if (layout.unplaced.length) {
    return { ok: false, error: `Jawaban ${layout.unplaced.join(", ")} tidak bisa disilangkan dengan jawaban lain. Ganti jawabannya atau tambah soal yang punya huruf sama.` };
  }
  return { ok: true, gridSize: layout.gridSize, gridData: layout.gridData, clues: layout.clues };
}
