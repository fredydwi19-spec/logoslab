// Aturan permainan "Penjaga Gerbang" (Quiz di keempat gerbang Logos World).
// Di setiap gerbang seorang penjaga menguji pemain dengan 5 soal Quiz dari Bank Soal, satu per satu, 20 detik per soal.
// Lulus (minimal 4 benar) = cap gerbang di surat jalan. Keempat cap = lencana "Peziarah Gerbang".
// Fungsi di sini murni (tanpa database) supaya bisa dites.

export type GateKey = "DOMBA" | "LEMBAH" | "AIR" | "TIMUR";
export type QuizLevel = "MUDAH" | "SEDANG" | "SULIT" | "BONUS";

export const QUIZ_SIZE = 5;          // soal per percobaan
export const PASS_MIN = 4;           // jawaban benar minimal untuk lulus
export const ANSWER_SEC = 20;        // waktu menjawab satu soal
export const LATE_GRACE_MS = 2000;   // jawaban yang tiba sesaat setelah waktu habis (jeda jaringan) masih diterima
export const DAILY_ATTEMPTS = 3;     // percobaan per gerbang per hari (WITA)
export const XP_PER_CORRECT = 2;
export const STAMP_XP = 25;          // cap pertama di sebuah gerbang
export const ALL_STAMPS_XP = 50;     // tambahan saat cap keempat didapat (lencana Peziarah Gerbang)

// Urutan = urutan di surat jalan (dari yang paling mudah). name harus sama dengan GATES di public/js/kota-tempat.js.
export const GATE_INFO: Record<GateKey, { name: string; level: QuizLevel; levelName: string; verse: string; guard: string; intro: string }> = {
  DOMBA: { name: "Gerbang Domba", level: "MUDAH", levelName: "Mudah", verse: "Nehemia 3:1", guard: "Penjaga Gerbang Domba",
    intro: "Di gerbang inilah domba-domba dibawa masuk ke Bait Allah. Jawab pertanyaan dasar ini dulu, peziarah." },
  LEMBAH: { name: "Gerbang Lembah", level: "SEDANG", levelName: "Sedang", verse: "Nehemia 2:13", guard: "Penjaga Gerbang Lembah",
    intro: "Lewat gerbang ini Nehemia keluar malam-malam memeriksa tembok yang runtuh. Tunjukkan bahwa kamu teliti." },
  AIR: { name: "Gerbang Air", level: "SULIT", levelName: "Sulit", verse: "Nehemia 8:1", guard: "Penjaga Gerbang Air",
    intro: "Di lapangan depan gerbang ini Ezra membacakan kitab Taurat kepada seluruh bangsa. Hanya yang paham firman boleh lewat." },
  TIMUR: { name: "Gerbang Timur", level: "BONUS", levelName: "Bonus", verse: "Nehemia 3:29", guard: "Penjaga Gerbang Timur",
    intro: "Gerbang terakhir, menghadap Bukit Zaitun. Soal-soal di sini paling menantang." },
};
export const GATE_KEYS = Object.keys(GATE_INFO) as GateKey[];
export const isGateKey = (v: unknown): v is GateKey => typeof v === "string" && Object.hasOwn(GATE_INFO, v);

export type BankQuiz = {
  id: number; question: string; optionA: string; optionB: string; optionC: string; optionD: string;
  correctAnswer: "A" | "B" | "C" | "D"; difficulty: QuizLevel; explanation: string | null; paketId?: number | null;
};

/** 5 soal acak dari tingkat gerbang itu. */
export function pickQuiz(bank: BankQuiz[], level: QuizLevel, rand: () => number = Math.random): BankQuiz[] {
  const pool = bank.filter((b) => b.difficulty === level && b.question.trim());
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  return pool.slice(0, QUIZ_SIZE);
}

export const PAKET_PRACTICE_SIZE = 10; // "Latihan tema": paling banyak 10 soal dari satu Paket Soal
export const PAKET_MIN = 3;            // paket di bawah 3 soal belum bisa dimainkan per tema

/** Latihan tema: soal satu Paket Soal (semua tingkat), diacak, paling banyak 10. */
export function pickPaketQuiz(bank: BankQuiz[], rand: () => number = Math.random): BankQuiz[] {
  const pool = bank.filter((b) => b.question.trim());
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  return pool.slice(0, PAKET_PRACTICE_SIZE);
}
export const attemptsLeft = (attemptsToday: number) => Math.max(0, DAILY_ATTEMPTS - attemptsToday);
export const hasPassed = (correct: number) => correct >= PASS_MIN;

/** Jawaban dianggap terlambat bila tiba lebih dari 20 detik (+ jeda) setelah soal ditampilkan. */
export const isLate = (askedAt: number, now: number) => now - askedAt > ANSWER_SEC * 1000 + LATE_GRACE_MS;

/** XP satu percobaan: 2 per jawaban benar, +25 untuk cap pertama di gerbang itu, +50 bila cap itu melengkapi keempatnya. */
export function attemptXp(correct: number, firstStamp: boolean, completesAll: boolean) {
  return correct * XP_PER_CORRECT + (firstStamp ? STAMP_XP : 0) + (firstStamp && completesAll ? ALL_STAMPS_XP : 0);
}

export const GERBANG_BADGE_TEXT = 'Selamat! Kamu sudah mendapat cap di keempat gerbang Logos World dan mendapat lencana "Peziarah Gerbang". Lihat di Koleksi Lencana dashboard-mu.';
