// Paket Soal → Bank Soal. Saat Ketua menerbitkan paket, isinya disalin ke tabel Bank sesuai bentuk soalnya,
// bertanda paket asal (paket_id), penyusun (created_by = Pembuat Soal), dan peninjau (reviewed_by = Pakar).
// Saat paket ditarik atau dihapus, semua soal Bank bertanda paket itu dihapus. Gedung Logos World membaca Bank.
// Paket awal (berisi soal Bank lama, tabel paket_soal_lama): soal lama yang masih ada di paket diperbarui di tempat,
// bukan disalin lagi, sehingga Bank tidak berisi soal ganda dan catatan jawabannya tetap tersambung.
import { db } from "../db/db";
import { projects, questionBank, gameFillTheBlank, gameWordSearch, gameCrossword, bankSoalQuiz, bankSoalFtb, bankSoalTts, bankSoalWordSearch, paketSoalLama } from "../db/schema";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { clearPaketKota } from "./paketKota";
import { cocokkanSoalLama, normTeks, kunciFtb } from "./paketAwal";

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

type BankTable = typeof bankSoalQuiz | typeof bankSoalFtb | typeof bankSoalTts | typeof bankSoalWordSearch;

/** Memasukkan isi paket ke satu tabel Bank. Untuk paket awal, soal lama asalnya diperbarui/dihapus lebih dulu. */
async function masukkanKeBank<T extends Record<string, unknown>>(tx: Tx, table: BankTable, paketId: number, values: T[], kunci: (x: any) => string) {
  const ids = (await tx.select({ id: paketSoalLama.soalId }).from(paketSoalLama).where(eq(paketSoalLama.paketId, paketId))).map(r => r.id);
  const lama = ids.length ? await tx.select().from(table as any).where(and(inArray((table as any).id, ids), isNull((table as any).paketId))) : [];
  const { perbarui, tambah, hapus } = cocokkanSoalLama(values, (lama as any[]).map(r => ({ id: Number(r.id), kunci: kunci(r) })), kunci);
  for (const p of perbarui) await tx.update(table as any).set(p.nilai).where(eq((table as any).id, p.id));
  if (hapus.length) await tx.delete(table as any).where(inArray((table as any).id, hapus));
  if (tambah.length) await tx.insert(table as any).values(tambah);
}

/** Menyalin isi paket yang terbit ke Bank Soal. Mengembalikan jumlah soal (Word Search: jumlah tema) yang masuk. */
export async function copyPaketToBank(tx: Tx, paket: Paket): Promise<number> {
  await removePaketFromBank(tx, paket.id);
  const mark = { paketId: paket.id, createdBy: paket.idPembuat, reviewedBy: paket.idPakar ?? null };

  if (paket.gameType === "QUIZ") {
    const rows = await tx.select().from(questionBank).where(eq(questionBank.projectId, paket.id)).orderBy(questionBank.level, questionBank.id);
    await masukkanKeBank(tx, bankSoalQuiz, paket.id, rows.map(q => ({
      question: q.question, optionA: q.optionA, optionB: q.optionB, optionC: q.optionC, optionD: q.optionD,
      correctAnswer: q.correctAnswer, difficulty: q.difficulty, explanation: q.explanation ?? "", ...mark,
    })), r => normTeks(r.question));
    return rows.length;
  }

  if (paket.gameType === "FILL_THE_BLANK") {
    const rows = await tx.select().from(gameFillTheBlank).where(eq(gameFillTheBlank.projectId, paket.id)).orderBy(gameFillTheBlank.level, gameFillTheBlank.id);
    const values = rows.flatMap(r => {
      const bank = toBankFtb(r.fullText, parseList(r.answers));
      return bank ? [{ fullText: bank.fullText, answers: JSON.stringify(bank.answers), difficulty: r.difficulty, ...mark }] : [];
    });
    await masukkanKeBank(tx, bankSoalFtb, paket.id, values, r => kunciFtb(r.fullText));
    return values.length;
  }

  if (paket.gameType === "CROSSWORD") {
    const rows = await tx.select().from(gameCrossword).where(eq(gameCrossword.projectId, paket.id)).orderBy(gameCrossword.level);
    const values = rows.flatMap(r => parseList(r.clues).map((c: any) => ({
      clue: String(c?.clue ?? "").trim(), answer: String(c?.answer ?? "").trim().toUpperCase(),
      difficulty: BANK_LEVEL[r.difficulty], explanation: String(c?.explanation ?? "").trim(), ...mark,
    }))).filter(v => v.clue && v.answer);
    await masukkanKeBank(tx, bankSoalTts, paket.id, values, r => String(r.answer).toUpperCase());
    return values.length;
  }

  if (paket.gameType === "WORD_SEARCH") {
    const rows = await tx.select().from(gameWordSearch).where(eq(gameWordSearch.projectId, paket.id)).orderBy(gameWordSearch.level);
    const values = rows.filter(r => parseList(r.words).length).map(r => ({
      theme: paket.title.slice(0, 255), description: paket.description ?? null,
      difficulty: BANK_LEVEL[r.difficulty], words: r.words, ...mark,
    }));
    // Satu paket Word Search = satu tema, jadi tema lama asalnya langsung dipasangkan
    await masukkanKeBank(tx, bankSoalWordSearch, paket.id, values, () => "tema");
    return values.length;
  }
  return 0;
}
