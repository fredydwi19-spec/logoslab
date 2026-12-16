// Aturan satu tema Bank Soal Word Search dan satu level Word Search proyek. Dipakai rute /api/bank-soal/word-search,
// /api/word-search, dan skrip pengisi bank soal,
// supaya setiap tema pasti bisa disusun menjadi grid oleh gedung permainan.
export const WS_MIN_WORDS = 8;
export const WS_MAX_WORDS = 12;
export const WS_MIN_LETTERS = 3;
export const WS_MAX_LETTERS = 12;

export type WordSearchWord = { word: string; explanation: string };

/** Huruf kapital tanpa spasi/tanda baca: "Yohanes Markus" → "YOHANESMARKUS". */
export const cleanWord = (raw: string) => String(raw ?? "").toUpperCase().replace(/[^A-Z]/g, "");

type WordListResult = { ok: true; words: WordSearchWord[] } | { ok: false; error: string };

/** Memeriksa dan merapikan isi tema. Mengembalikan daftar kata yang sudah rapi, atau pesan kesalahan pertama. */
export function checkWordSearchTheme(theme: unknown, words: unknown): WordListResult {
  if (typeof theme !== "string" || !theme.trim()) return { ok: false, error: "Judul tema wajib diisi" };
  if (theme.trim().length > 255) return { ok: false, error: "Judul tema paling banyak 255 huruf" };
  return checkWordList(words);
}

/** Aturan daftar kata (dipakai tema bank dan satu level Word Search di proyek). */
export function checkWordList(words: unknown): WordListResult {
  if (!Array.isArray(words)) return { ok: false, error: "Daftar kata tidak valid" };
  const list = words
    .map((w: any) => ({ raw: String(w?.word ?? ""), word: cleanWord(w?.word), explanation: String(w?.explanation ?? "").trim() }))
    .filter(w => w.raw.trim() || w.explanation);
  if (list.length < WS_MIN_WORDS || list.length > WS_MAX_WORDS) {
    return { ok: false, error: `Daftar kata harus berisi ${WS_MIN_WORDS}-${WS_MAX_WORDS} kata (sekarang ${list.length})` };
  }
  const seen = new Set<string>();
  for (const [i, w] of list.entries()) {
    const where = `Kata ke-${i + 1}`;
    if (/[^A-Za-z\s]/.test(w.raw)) return { ok: false, error: `${where} ("${w.raw}") hanya boleh berisi huruf` };
    if (w.word.length < WS_MIN_LETTERS || w.word.length > WS_MAX_LETTERS) {
      return { ok: false, error: `${where} ("${w.raw}") harus ${WS_MIN_LETTERS}-${WS_MAX_LETTERS} huruf` };
    }
    if (!w.explanation) return { ok: false, error: `${where} (${w.word}) belum punya penjelasan` };
    if (seen.has(w.word)) return { ok: false, error: `Kata ${w.word} ditulis dua kali` };
    seen.add(w.word);
  }
  return { ok: true, words: list.map(({ word, explanation }) => ({ word, explanation })) };
}
