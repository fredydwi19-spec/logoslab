// Aturan permainan "Tembok Nehemia" (Fill the Blank di Kota Logos, Nehemia 4:6).
// Pemain menjawab 10 soal FTB dari Bank Soal; setiap jawaban benar memasang batu di tembok kota yang runtuh.
// Tembok dibangun bersama semua pemain. Fungsi di sini murni (tanpa database) supaya bisa dites.
import type { BankLevel } from "./gulungan";

export const ROUND_SIZE = 10;                 // soal per ronde
export const TEMBOK_TARGET = 600;             // batu sampai tembok yang runtuh pulih seluruhnya
export const STONES_PER_ANSWER: Record<BankLevel, number> = { MUDAH: 1, SEDANG: 2, SULIT: 3 };
export const COMBO_EVERY = 3;                 // setiap 3 jawaban benar berturut-turut: +1 batu bonus
export const XP_PER_CORRECT = 2;
export const PERFECT_BONUS_XP = 10;           // ronde sempurna (10/10)
export const XP_ROUNDS_PER_DAY = 10;          // XP hanya untuk 10 ronde pertama per 24 jam (batu tetap dihitung)

export type BankFtb = { id: number; fullText: string; answers: string; difficulty: BankLevel };
export type FtbBlank = { word: string; explanation: string };
export type FtbQuestion = { id: number; segments: string[]; blanks: FtbBlank[] };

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
  return { id: row.id, segments, blanks: answers };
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

/** XP satu ronde. roundsToday = ronde yang sudah selesai dalam 24 jam terakhir (sebelum ronde ini). */
export function roundXp(correct: number, total: number, roundsToday: number) {
  if (roundsToday >= XP_ROUNDS_PER_DAY) return 0;
  return correct * XP_PER_CORRECT + (total > 0 && correct === total ? PERFECT_BONUS_XP : 0);
}

/** Keadaan tembok dari jumlah semua batu. */
export function wallProgress(totalStones: number) {
  const placed = Math.max(0, totalStones);
  return { totalStones: placed, target: TEMBOK_TARGET, shown: Math.min(placed, TEMBOK_TARGET), done: placed >= TEMBOK_TARGET };
}
