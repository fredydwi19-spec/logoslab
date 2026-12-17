// Soal Quiz dari Bank Soal untuk permainan Kota yang dimainkan per pilihan: Menara Pantau (sendiri & ruang bersama)
// dan Arena Duel. Pilihan = satu Paket Soal Quiz yang terbit (paketId) atau satu tingkat soal Bank (acak).
// Setiap soal disiapkan sekali: urutan pilihan A–D diacak, kunci jawaban diterjemahkan ke huruf yang dilihat pemain,
// dan versi untuk browser (tanpa kunci) membawa keterangan sumber (paket, penyusun, peninjau; null = soal lama).
import { eq, inArray } from "drizzle-orm";
import { db } from "../db/db";
import { bankSoalQuiz } from "../db/schema";
import { arrangeOptions, randomOptionOrder, shuffled, toShownLetter } from "./level";
import { sumberOf, type Sumber } from "./paketKota";
import { PAKET_MIN, type QuizLevel } from "./gerbang";

export const TINGKAT_QUIZ: { key: QuizLevel; name: string }[] = [
  { key: "MUDAH", name: "Mudah" }, { key: "SEDANG", name: "Sedang" }, { key: "SULIT", name: "Sulit" }, { key: "BONUS", name: "Bonus" },
];
export const isTingkatQuiz = (v: unknown): v is QuizLevel => TINGKAT_QUIZ.some((t) => t.key === v);

export type PilihanQuiz = { paketId: number } | { tingkat: QuizLevel };
export type SoalQuizKota = {
  id: number;                    // id baris bank_soal_quiz
  correct: string;               // huruf jawaban benar seperti yang dilihat pemain
  explanation: string;
  publicQuestion: { id: number; question: string; optionA: string; optionB: string; optionC: string; optionD: string; sumber: Sumber | null };
};
type BankRow = typeof bankSoalQuiz.$inferSelect;

/** Membaca pilihan dari body permintaan: { paketId } atau { tingkat }. Null bila tidak sah. */
export function readPilihan(body: unknown): PilihanQuiz | null {
  const paketId = Number((body as any)?.paketId ?? 0);
  if (Number.isInteger(paketId) && paketId > 0) return { paketId };
  const tingkat = String((body as any)?.tingkat ?? "").toUpperCase();
  return isTingkatQuiz(tingkat) ? { tingkat } : null;
}

async function prepare(rows: BankRow[]): Promise<SoalQuizKota[]> {
  return Promise.all(rows.map(async (q) => {
    const order = randomOptionOrder();
    const shown = arrangeOptions(q, order);
    return {
      id: q.id, correct: toShownLetter(q.correctAnswer, order), explanation: q.explanation ?? "",
      publicQuestion: { id: q.id, question: q.question, optionA: shown.optionA, optionB: shown.optionB, optionC: shown.optionC, optionD: shown.optionD, sumber: await sumberOf(q.paketId) },
    };
  }));
}

/**
 * Soal acak untuk satu pilihan, paling banyak `max`. Paket harus punya minimal PAKET_MIN soal.
 * Mengembalikan judul permainan ("Tema: …" atau "Soal Bank · Mudah") atau pesan galat dengan kode status.
 */
export async function soalUntukPilihan(pilihan: PilihanQuiz, max: number): Promise<
  { title: string; paket: Sumber | null; soal: SoalQuizKota[] } | { status: number; error: string }> {
  if ("paketId" in pilihan) {
    const paket = await sumberOf(pilihan.paketId);
    if (!paket) return { status: 404, error: "Paket tema tidak ditemukan atau sudah ditarik." };
    const rows = await db.select().from(bankSoalQuiz).where(eq(bankSoalQuiz.paketId, pilihan.paketId));
    if (rows.length < PAKET_MIN) return { status: 503, error: `Paket tema ini belum cukup soalnya (minimal ${PAKET_MIN}).` };
    return { title: paket.paket, paket, soal: await prepare(shuffled(rows).slice(0, max)) };
  }
  const rows = await db.select().from(bankSoalQuiz).where(eq(bankSoalQuiz.difficulty, pilihan.tingkat));
  if (rows.length < PAKET_MIN) return { status: 503, error: "Bank Soal Quiz belum cukup untuk tingkat ini." };
  const name = TINGKAT_QUIZ.find((t) => t.key === pilihan.tingkat)!.name;
  return { title: "Soal Bank · " + name, paket: null, soal: await prepare(shuffled(rows).slice(0, max)) };
}

/** Soal yang sama persis (urutan sama) untuk lawan duel. Soal yang sudah keluar dari Bank dilewati. */
export async function soalDariId(ids: number[]): Promise<SoalQuizKota[]> {
  if (!ids.length) return [];
  const rows = await db.select().from(bankSoalQuiz).where(inArray(bankSoalQuiz.id, ids));
  const byId = new Map(rows.map((r) => [r.id, r]));
  return prepare(ids.map((id) => byId.get(id)).filter((r): r is BankRow => !!r));
}
