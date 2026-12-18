// Aturan Arena Duel (Quiz satu lawan satu di Logos World). Fungsi murni supaya bisa dites.
export const DUEL_SIZE = 10;     // soal per duel (paket kecil: semua soalnya, minimal 3)
export const DUEL_WIN_XP = 100;  // XP untuk pemenang

export type DuelScore = { correct: number; timeSec: number };

/** Pemenang: jawaban benar terbanyak; kalau sama, waktu menjawab paling singkat; kalau sama juga, seri (null). */
export function duelWinner(challenger: DuelScore, opponent: DuelScore): "challenger" | "opponent" | null {
  if (challenger.correct !== opponent.correct) return challenger.correct > opponent.correct ? "challenger" : "opponent";
  if (challenger.timeSec !== opponent.timeSec) return challenger.timeSec < opponent.timeSec ? "challenger" : "opponent";
  return null;
}
