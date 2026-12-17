// Tahap 8: membuat PAKET AWAL dari soal Bank lama (yang belum punya paket) dan mengirimnya ke Pakar.
// Pengelompokan per tema ada di src/db/seed/paketAwalPb.ts. Penyusun = Ketua Tim, Pakar = Pakar pertama
// (bukan akun sistem Logos AI), status langsung "Di Pakar". Selama ditinjau, soal lama tetap dimainkan di gedung.
//
// Cara pakai (dari folder proyek):
//   bun run db:paket-awal          → membuat paket awal (soal yang sudah masuk paket awal dilewati, jadi aman dijalankan ulang)
//   bun run db:paket-awal --cek    → hanya menampilkan rencana paket, tidak menyentuh database
//   bun run db:paket-awal --pakar=14  → memilih Pakar lain (id pengguna)
import { db, pool } from "../db";
import { users, projects, questionBank, gameFillTheBlank, gameCrossword, gameWordSearch, bankSoalQuiz, bankSoalFtb, bankSoalTts, bankSoalWordSearch, paketSoalLama, reviewsHistory, notifications } from "../schema";
import { and, asc, eq, isNull, ne } from "drizzle-orm";
import { petaPaketAwal } from "./paketAwalPb";
import { normTeks, kunciFtb } from "../../utils/paketAwal";
import { checkAndBuildCrossword } from "../../utils/crosswordRules";
import { checkWordList } from "../../utils/wordSearchBank";
import { buildWordSearchGrid } from "../../../public/js/puzzle-grid.js";

type GameType = "QUIZ" | "FILL_THE_BLANK" | "CROSSWORD" | "WORD_SEARCH";
type Paket = { judul: string; gameType: GameType; soal: any[] };

const SKOR: Record<string, number> = { MUDAH: 10, SEDANG: 20, SULIT: 50, BONUS: 30 };
const KE_PAKET = { MUDAH: "EASY", SEDANG: "MEDIUM", SULIT: "HARD" } as const;
const POIN_PAKET = { EASY: 10, MEDIUM: 20, HARD: 50 } as const;
const PETUNJUK = "Paket awal dari soal Bank lama (dibuat sebelum alur Paket Soal). Periksa ketepatan isi, pilihan jawaban, dan ayat rujukan. Selama paket ini ditinjau, soalnya tetap dimainkan di gedung Kota sebagai soal lama.";
const LABEL: Record<GameType, string> = { QUIZ: "Quiz", FILL_THE_BLANK: "Fill the Blank", CROSSWORD: "TTS", WORD_SEARCH: "Word Search" };

const cekSaja = process.argv.includes("--cek");
const pakarArg = Number(process.argv.find(a => a.startsWith("--pakar="))?.split("=")[1] ?? 0);

try {
  const peta = petaPaketAwal();
  const sudah = new Set((await db.select({ id: paketSoalLama.soalId, gameType: projects.gameType }).from(paketSoalLama)
    .innerJoin(projects, eq(projects.id, paketSoalLama.paketId))).map(r => `${r.gameType}:${r.id}`));

  // Soal lama (paket_id kosong) yang belum masuk paket awal, dikelompokkan menurut judul paket
  const paket = new Map<string, Paket>();
  const tidakDikenal: string[] = [];
  const kelompokkan = (gameType: GameType, rows: any[], judulDari: (r: any) => string | undefined, nama: (r: any) => string) => {
    for (const r of rows) {
      if (sudah.has(`${gameType}:${r.id}`)) continue;
      const judul = judulDari(r);
      if (!judul) { tidakDikenal.push(`${LABEL[gameType]} #${r.id}: ${nama(r).slice(0, 60)}`); continue; }
      const key = `${gameType}:${judul}`;
      if (!paket.has(key)) paket.set(key, { judul, gameType, soal: [] });
      paket.get(key)!.soal.push(r);
    }
  };
  kelompokkan("QUIZ", await db.select().from(bankSoalQuiz).where(isNull(bankSoalQuiz.paketId)).orderBy(asc(bankSoalQuiz.id)),
    r => peta.quiz.get(normTeks(r.question)), r => r.question);
  kelompokkan("FILL_THE_BLANK", await db.select().from(bankSoalFtb).where(isNull(bankSoalFtb.paketId)).orderBy(asc(bankSoalFtb.id)),
    r => peta.ftb.get(kunciFtb(r.fullText)), r => r.fullText);
  kelompokkan("CROSSWORD", await db.select().from(bankSoalTts).where(isNull(bankSoalTts.paketId)).orderBy(asc(bankSoalTts.id)),
    r => peta.tts.get(String(r.answer).toUpperCase()), r => r.answer);
  kelompokkan("WORD_SEARCH", await db.select().from(bankSoalWordSearch).where(isNull(bankSoalWordSearch.paketId)).orderBy(asc(bankSoalWordSearch.id)),
    r => peta.ws.get(normTeks(r.theme)), r => r.theme);

  // Isi editor setiap paket, sekaligus diperiksa (TTS harus bisa disusun menjadi teka-teki, Word Search 8-12 kata)
  const masalah: string[] = [];
  const isi = [...paket.values()].map(p => {
    if (p.gameType === "QUIZ") {
      return { p, quiz: p.soal.map(q => ({
        question: q.question, optionA: q.optionA, optionB: q.optionB, optionC: q.optionC, optionD: q.optionD,
        correctAnswer: q.correctAnswer, difficulty: q.difficulty, score: SKOR[q.difficulty]!, explanation: q.explanation ?? "", level: 1,
      })) };
    }
    if (p.gameType === "FILL_THE_BLANK") {
      return { p, ftb: p.soal.map(f => ({
        fullText: String(f.fullText).replace(/[\[\]]/g, ""), answers: f.answers, difficulty: f.difficulty, score: SKOR[f.difficulty]!, level: 1,
      })) };
    }
    if (p.gameType === "CROSSWORD") {
      const tingkat = new Set(p.soal.map(t => t.difficulty));
      if (tingkat.size !== 1) masalah.push(`TTS "${p.judul}": tingkat soal tidak sama (${[...tingkat].join(", ")})`);
      const layout = checkAndBuildCrossword(p.soal.map(t => ({ clue: t.clue, answer: t.answer, explanation: t.explanation ?? "" })));
      if (!layout.ok) { masalah.push(`TTS "${p.judul}": ${layout.error}`); return { p }; }
      const difficulty = KE_PAKET[p.soal[0].difficulty as keyof typeof KE_PAKET];
      return { p, tts: { clues: JSON.stringify(layout.clues), gridSize: layout.gridSize, gridData: JSON.stringify(layout.gridData), difficulty, score: layout.clues.length * POIN_PAKET[difficulty], level: 1 } };
    }
    const tema = p.soal[0];
    const words = (() => { try { return JSON.parse(tema.words); } catch { return null; } })();
    const check = checkWordList(words);
    if (!check.ok) { masalah.push(`Word Search "${p.judul}": ${check.error}`); return { p }; }
    const difficulty = KE_PAKET[tema.difficulty as keyof typeof KE_PAKET];
    const built = buildWordSearchGrid(check.words.map(w => w.word), difficulty);
    if (built.error !== undefined) { masalah.push(`Word Search "${p.judul}": ${built.error}`); return { p }; }
    return { p, ws: { words: JSON.stringify(check.words), gridSize: built.gridSize, gridData: JSON.stringify(built.gridData), difficulty, score: check.words.length * POIN_PAKET[difficulty], level: 1, description: tema.description } };
  });

  const urutan: GameType[] = ["QUIZ", "FILL_THE_BLANK", "CROSSWORD", "WORD_SEARCH"];
  for (const g of urutan) {
    const daftar = isi.filter(x => x.p.gameType === g);
    if (!daftar.length) continue;
    console.log(`\n${LABEL[g]}: ${daftar.length} paket, ${daftar.reduce((n, x) => n + x.p.soal.length, 0)} ${g === "WORD_SEARCH" ? "tema" : "soal"}`);
    for (const x of daftar) console.log(`  - ${x.p.judul} (${g === "WORD_SEARCH" ? JSON.parse(x.p.soal[0].words).length + " kata" : x.p.soal.length + " soal"})`);
  }
  if (tidakDikenal.length) console.log(`\nℹ️  ${tidakDikenal.length} soal lama tidak ada di daftar tema, jadi tidak dimasukkan ke paket awal:\n  - ${tidakDikenal.slice(0, 20).join("\n  - ")}`);
  if (masalah.length) {
    console.error(`\n❌ Ada masalah, tidak ada yang dibuat:\n  - ${masalah.join("\n  - ")}`);
    process.exitCode = 1;
  } else if (!isi.length) {
    console.log("\nTidak ada soal lama yang perlu dibuatkan paket awal.");
  } else if (cekSaja) {
    console.log(`\n(--cek) ${isi.length} paket akan dibuat. Database tidak diubah.`);
  } else {
    const [ketua] = await db.select({ id: users.id, name: users.name }).from(users).where(eq(users.role, "KETUA_TIM")).orderBy(asc(users.id)).limit(1);
    const [pakar] = await db.select({ id: users.id, name: users.name }).from(users)
      .where(pakarArg ? and(eq(users.id, pakarArg), eq(users.role, "PAKAR")) : and(eq(users.role, "PAKAR"), ne(users.username, "logos_ai")))
      .orderBy(asc(users.id)).limit(1);
    if (!ketua || !pakar) throw new Error(!ketua ? "Akun Ketua Tim tidak ditemukan." : "Akun Pakar tidak ditemukan.");

    const dibuat = await db.transaction(async (tx) => {
      for (const x of isi) {
        const [r]: any = await tx.insert(projects).values({
          title: x.p.judul, description: x.ws?.description ?? null, instructions: PETUNJUK,
          type: "GAME", gameType: x.p.gameType, status: "REVIEW_PAKAR", idPembuat: ketua.id, idPakar: pakar.id,
        });
        const projectId = Number(r.insertId);
        if (x.quiz) await tx.insert(questionBank).values(x.quiz.map(q => ({ ...q, projectId })));
        if (x.ftb) await tx.insert(gameFillTheBlank).values(x.ftb.map(f => ({ ...f, projectId })));
        if (x.tts) await tx.insert(gameCrossword).values({ ...x.tts, projectId });
        if (x.ws) { const { description, ...ws } = x.ws; await tx.insert(gameWordSearch).values({ ...ws, projectId }); }
        await tx.insert(paketSoalLama).values(x.p.soal.map(s => ({ paketId: projectId, soalId: s.id })));
        await tx.insert(reviewsHistory).values({ projectId, reviewerId: ketua.id, statusGiven: "PAKET_AWAL", feedback: "Paket awal dari soal Bank lama dikirim ke Pakar." });
      }
      await tx.insert(notifications).values({
        userId: pakar.id,
        message: `Ketua Tim mengirim ${isi.length} paket awal dari soal Bank lama untuk Anda tinjau (tema per bentuk soal, berisi soal lama yang selama ini sudah dimainkan). Lihat Antrean Review Proyek di dashboard Pakar.`,
      });
      return isi.length;
    });
    console.log(`\n✅ ${dibuat} paket awal dibuat (penyusun: ${ketua.name}, Pakar: ${pakar.name}) dan dikirim ke Pakar.`);
  }
} catch (error) {
  console.error("❌ Gagal membuat paket awal (tidak ada yang berubah):", (error as Error).message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
