// Paket Soal → Bank Soal. Saat Ketua menerbitkan paket, isinya disalin ke tabel Bank sesuai bentuk soalnya,
// bertanda paket asal (paket_id), penyusun (created_by = Pembuat Soal), dan peninjau (reviewed_by = Pakar).
// Saat paket ditarik atau dihapus, semua soal Bank bertanda paket itu dihapus. Gedung Kota Logos membaca Bank.
import { db } from "../db/db";
import { projects, questionBank, gameFillTheBlank, gameWordSearch, gameCrossword, bankSoalQuiz, bankSoalFtb, bankSoalTts, bankSoalWordSearch } from "../db/schema";
import { eq } from "drizzle-orm";
import { clearPaketKota } from "./paketKota";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Paket = typeof projects.$inferSelect;
type Blank = { word: string; explanation: string };

// Tingkat paket TTS / Word Search (EASY/MEDIUM/HARD) → tingkat Bank (MUDAH/SEDANG/SULIT)
export const BANK_LEVEL = { EASY: "MUDAH", MEDIUM: "SEDANG", HARD: "SULIT" } as const;

const isLetter = (ch: string | undefined) => !!ch && /[\p{L}]/u.test(ch);

/**
 * Mengubah soal Fill the Blank editor (kalimat biasa + daftar kata rumpang) ke format Bank:
 * kata rumpang diberi kurung siku di kalimat, berurutan sesuai letaknya, mis. "lahir di [Betlehem]".
 * Null jika ada kata rumpang yang tidak ditemukan utuh di kalimat.
 */
export function toBankFtb(fullText: string, answers: Blank[]): { fullText: string; answers: Blank[] } | null {
  const text = String(fullText ?? "").replace(/[\[\]]/g, "");
  const lower = text.toLowerCase();
  const found: { start: number; end: number; explanation: string }[] = [];
  for (const a of answers) {
    const word = String(a?.word ?? "").trim().toLowerCase();
    if (!word) return null;
    let i = lower.indexOf(word), hit = -1;
    while (i !== -1) {
      const end = i + word.length;
      const whole = !isLetter(lower[i - 1]) && !isLetter(lower[end]);
      const free = !found.some(f => i < f.end && end > f.start);
      if (whole && free) { hit = i; break; }
      i = lower.indexOf(word, i + 1);
    }
    if (hit === -1) return null;
    found.push({ start: hit, end: hit + word.length, explanation: String(a?.explanation ?? "").trim() });
  }
  found.sort((a, b) => a.start - b.start);
  let out = "", last = 0;
  for (const f of found) { out += text.slice(last, f.start) + "[" + text.slice(f.start, f.end) + "]"; last = f.end; }
  out += text.slice(last);
  return { fullText: out, answers: found.map(f => ({ word: text.slice(f.start, f.end), explanation: f.explanation })) };
}

const parseList = (raw: string): any[] => { try { const v = JSON.parse(raw); return Array.isArray(v) ? v : []; } catch { return []; } };

/** Menghapus semua soal Bank yang berasal dari paket ini (dipakai saat tarik, hapus, dan sebelum terbit ulang). */
export async function removePaketFromBank(tx: Tx, paketId: number) {
  clearPaketKota();
  await tx.delete(bankSoalQuiz).where(eq(bankSoalQuiz.paketId, paketId));
  await tx.delete(bankSoalFtb).where(eq(bankSoalFtb.paketId, paketId));
  await tx.delete(bankSoalTts).where(eq(bankSoalTts.paketId, paketId));
  await tx.delete(bankSoalWordSearch).where(eq(bankSoalWordSearch.paketId, paketId));
}

/** Menyalin isi paket yang terbit ke Bank Soal. Mengembalikan jumlah soal (Word Search: jumlah tema) yang masuk. */
export async function copyPaketToBank(tx: Tx, paket: Paket): Promise<number> {
  await removePaketFromBank(tx, paket.id);
  const mark = { paketId: paket.id, createdBy: paket.idPembuat, reviewedBy: paket.idPakar ?? null };

  if (paket.gameType === "QUIZ") {
    const rows = await tx.select().from(questionBank).where(eq(questionBank.projectId, paket.id)).orderBy(questionBank.level, questionBank.id);
    if (!rows.length) return 0;
    await tx.insert(bankSoalQuiz).values(rows.map(q => ({
      question: q.question, optionA: q.optionA, optionB: q.optionB, optionC: q.optionC, optionD: q.optionD,
      correctAnswer: q.correctAnswer, difficulty: q.difficulty, explanation: q.explanation ?? "", ...mark,
    })));
    return rows.length;
  }

  if (paket.gameType === "FILL_THE_BLANK") {
    const rows = await tx.select().from(gameFillTheBlank).where(eq(gameFillTheBlank.projectId, paket.id)).orderBy(gameFillTheBlank.level, gameFillTheBlank.id);
    const values = rows.flatMap(r => {
      const bank = toBankFtb(r.fullText, parseList(r.answers));
      return bank ? [{ fullText: bank.fullText, answers: JSON.stringify(bank.answers), difficulty: r.difficulty, ...mark }] : [];
    });
    if (values.length) await tx.insert(bankSoalFtb).values(values);
    return values.length;
  }

  if (paket.gameType === "CROSSWORD") {
    const rows = await tx.select().from(gameCrossword).where(eq(gameCrossword.projectId, paket.id)).orderBy(gameCrossword.level);
    const values = rows.flatMap(r => parseList(r.clues).map((c: any) => ({
      clue: String(c?.clue ?? "").trim(), answer: String(c?.answer ?? "").trim().toUpperCase(),
      difficulty: BANK_LEVEL[r.difficulty], explanation: String(c?.explanation ?? "").trim(), ...mark,
    }))).filter(v => v.clue && v.answer);
    if (values.length) await tx.insert(bankSoalTts).values(values);
    return values.length;
  }

  if (paket.gameType === "WORD_SEARCH") {
    const rows = await tx.select().from(gameWordSearch).where(eq(gameWordSearch.projectId, paket.id)).orderBy(gameWordSearch.level);
    const values = rows.filter(r => parseList(r.words).length).map(r => ({
      theme: paket.title.slice(0, 255), description: paket.description ?? null,
      difficulty: BANK_LEVEL[r.difficulty], words: r.words, ...mark,
    }));
    if (values.length) await tx.insert(bankSoalWordSearch).values(values);
    return values.length;
  }
  return 0;
}
