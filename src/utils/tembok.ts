// Aturan permainan "Tembok Nehemia" (Fill the Blank di Logos World, Nehemia 4:6).
// Pemain menjawab 10 soal FTB dari Bank Soal; setiap jawaban benar memasang batu di tembok kota yang runtuh.
// Tembok dibangun bersama semua pemain, bagian demi bagian (Nehemia 3): 10 bagian runtuh di sekeliling kota.
// Fungsi di sini murni (tanpa database) supaya bisa dites.
import type { BankLevel } from "./gulungan";

export const ROUND_SIZE = 10;                 // soal per ronde
export const TEMBOK_SECTIONS = 10;            // bagian tembok yang runtuh di sekeliling kota
export const STONES_PER_SECTION = 3000;       // batu sampai satu bagian pulih
export const TEMBOK_TARGET = TEMBOK_SECTIONS * STONES_PER_SECTION;
export const DAILY_ROUNDS = 3;                // ronde yang memasang batu & memberi XP per pemain per hari (WITA); sesudahnya latihan
export const STONES_PER_ANSWER: Record<BankLevel, number> = { MUDAH: 1, SEDANG: 2, SULIT: 3 };
export const COMBO_EVERY = 3;                 // setiap 3 jawaban benar berturut-turut: +1 batu bonus
export const XP_PER_CORRECT = 2;
export const PERFECT_BONUS_XP = 10;           // ronde sempurna (10/10)

export type BankFtb = { id: number; fullText: string; answers: string; difficulty: BankLevel; paketId?: number | null };
export type FtbBlank = { word: string; explanation: string };
export type FtbQuestion = { id: number; segments: string[]; blanks: FtbBlank[]; level: BankLevel; paketId: number | null };

export const normalizeWord = (text: unknown) => String(text ?? "").trim().replace(/\s+/g, " ").toUpperCase();

/** Memecah kalimat "Yesus lahir di [Betlehem]." menjadi potongan teks dan bagian kosong. Null jika data tidak cocok. */
export function parseFtb(row: BankFtb): FtbQuestion | null {
  let answers: FtbBlank[];
  try {
    const list = JSON.parse(row.answers);
    if (!Array.isArray(list)) return null;
    answers = list.map((a: any) => ({ word: String(a?.word ?? "").trim(), explanation: String(a?.explanation ?? "").trim() }));
  } catch {
    return null;
  }
  const segments: string[] = [];
  const words: string[] = [];
  const re = /\[([^\]]+)\]/g;
  let last = 0;
  for (let m = re.exec(row.fullText); m; m = re.exec(row.fullText)) {
    segments.push(row.fullText.slice(last, m.index));
    words.push(m[1]!.trim());
    last = m.index + m[0].length;
  }
  segments.push(row.fullText.slice(last));
  if (!words.length || words.length !== answers.length) return null;
  if (words.some((w, i) => normalizeWord(w) !== normalizeWord(answers[i]!.word) || !w)) return null;
  return { id: row.id, segments, blanks: answers, level: row.difficulty, paketId: row.paketId ?? null };
}

/** Memilih soal acak untuk satu ronde dari bank tingkat yang dipilih. */
export function pickRound(bank: BankFtb[], level: BankLevel, rand: () => number = Math.random): FtbQuestion[] {
  const pool = bank.filter((b) => b.difficulty === level).map(parseFtb).filter((q): q is FtbQuestion => !!q);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  return pool.slice(0, ROUND_SIZE);
}

/** "Main per tema": semua soal satu Paket Soal (semua tingkat), diacak, paling banyak satu ronde. */
export function pickPaketRound(bank: BankFtb[], rand: () => number = Math.random): FtbQuestion[] {
  const pool = bank.map(parseFtb).filter((q): q is FtbQuestion => !!q);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  return pool.slice(0, ROUND_SIZE);
}

/** Tingkat yang paling banyak di satu ronde (untuk catatan ronde per tema yang tingkatnya campuran). */
export function mainLevel(questions: FtbQuestion[]): BankLevel {
  const counts = new Map<BankLevel, number>();
  questions.forEach((q) => counts.set(q.level, (counts.get(q.level) ?? 0) + 1));
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "MUDAH";
}

/** Versi soal untuk browser: potongan teks dan panjang setiap bagian kosong, tanpa kata jawaban. */
export function publicQuestion(q: FtbQuestion) {
  return { segments: q.segments, blanks: q.blanks.map((b) => ({ length: b.word.length })) };
}

/** Memeriksa jawaban satu soal: semua bagian kosong harus benar (huruf besar/kecil dan spasi di tepi diabaikan). */
export function checkBlanks(q: FtbQuestion, given: unknown) {
  const list = Array.isArray(given) ? given : [];
  const details = q.blanks.map((b, i) => ({ correct: normalizeWord(list[i]) === normalizeWord(b.word), word: b.word, explanation: b.explanation }));
  return { correct: details.every((d) => d.correct), details };
}

/** Batu untuk satu jawaban benar; streak = jumlah benar berturut-turut termasuk jawaban ini. */
export function stonesFor(level: BankLevel, streak: number) {
  return STONES_PER_ANSWER[level] + (streak > 0 && streak % COMBO_EVERY === 0 ? 1 : 0);
}

/** XP satu ronde; ronde latihan (counted = false) tidak memberi XP. */
export function roundXp(correct: number, total: number, counted: boolean) {
  if (!counted) return 0;
  return correct * XP_PER_CORRECT + (total > 0 && correct === total ? PERFECT_BONUS_XP : 0);
}

/** Ronde hari ini masih memasang batu? roundsToday = ronde terhitung yang sudah selesai hari ini. */
export const roundsLeft = (roundsToday: number) => Math.max(0, DAILY_ROUNDS - roundsToday);

/** Keadaan tembok dari jumlah semua batu: bagian yang sedang dibangun (1-10) dan batu di bagian itu. */
export function wallProgress(totalStones: number) {
  const placed = Math.max(0, Math.floor(totalStones));
  const done = placed >= TEMBOK_TARGET;
  const section = done ? TEMBOK_SECTIONS : Math.floor(placed / STONES_PER_SECTION) + 1;
  const inSection = done ? STONES_PER_SECTION : placed % STONES_PER_SECTION;
  return { totalStones: placed, target: TEMBOK_TARGET, sections: TEMBOK_SECTIONS, perSection: STONES_PER_SECTION, section, inSection, done };
}
