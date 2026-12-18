// Tahap 28: membuat Paket Soal untuk gedung permainan kota-kota sekitar Yerusalem dan mengirimnya ke Pakar.
// Per kota dua paket (soalnya di src/db/seed/soalKotaSekitar.ts, disusun dengan bantuan AI, wajib ditinjau Pakar):
//   - Quiz untuk Rumah Belajar kota itu
//   - TTS untuk lingkaran diskusi warga kota itu
// Paket ditandai projects.kota = kunci kota, sehingga gedungnya memakai paket ini setelah terbit. Penyusun = Ketua Tim,
// Pakar = Pakar pertama (bukan akun sistem Logos AI), status langsung "Di Pakar". Riwayat ditulis dengan penanda
// PAKET_AWAL, sehingga tidak dihitung sebagai karya tim di data kolaborasi.
//
// Cara pakai (dari folder proyek):
//   bun run db:paket-kota          → membuat paket (kota yang sudah punya paket Quiz/TTS dilewati, jadi aman dijalankan ulang)
//   bun run db:paket-kota --cek    → hanya menampilkan rencana dan memeriksa soal, tidak menyentuh database
//   bun run db:paket-kota --pakar=14  → memilih Pakar lain (id pengguna)
import { db, pool } from "../db";
import { users, projects, questionBank, gameCrossword, reviewsHistory, notifications } from "../schema";
import { and, asc, eq, isNotNull, ne } from "drizzle-orm";
import { SOAL_KOTA_SEKITAR } from "./soalKotaSekitar";
import { checkAndBuildCrossword } from "../../utils/crosswordRules";
import { DESA_KEYS, MAP_NAMES } from "../../../public/js/kota-desa.js";

const SKOR: Record<string, number> = { MUDAH: 10, SEDANG: 20, SULIT: 50 };
const PETUNJUK = "Paket soal untuk gedung permainan di kota sekitar Yerusalem, disusun dengan bantuan AI. Pakar: periksa ketepatan isi, pilihan jawaban, dan rujukan ayat (Terjemahan Baru). Setelah terbit, paket ini otomatis dipakai gedung di kota tersebut.";

const cekSaja = process.argv.includes("--cek");
const pakarArg = Number(process.argv.find(a => a.startsWith("--pakar="))?.split("=")[1] ?? 0);

type Rencana = { kota: string; gameType: "QUIZ" | "CROSSWORD"; judul: string; deskripsi: string; jumlah: number; quiz?: any[]; tts?: any };

try {
  const masalah: string[] = [];
  const sudah = new Set((await db.select({ kota: projects.kota, gameType: projects.gameType }).from(projects).where(isNotNull(projects.kota)))
    .map(r => `${r.kota}:${r.gameType}`));
  const rencana: Rencana[] = [];

  for (const kota of DESA_KEYS) {
    const isi = SOAL_KOTA_SEKITAR[kota];
    const nama = MAP_NAMES[kota];
    // Quiz: empat pilihan terisi, kunci A-D, tidak ada pilihan kembar
    isi.quiz.forEach((q, i) => {
      const opsi = [q.a, q.b, q.c, q.d].map(o => o.trim());
      if (!q.q.trim() || opsi.some(o => !o)) masalah.push(`${nama} Quiz #${i + 1}: pertanyaan atau pilihan kosong`);
      if (new Set(opsi.map(o => o.toLowerCase())).size !== 4) masalah.push(`${nama} Quiz #${i + 1}: ada pilihan yang sama`);
      if (!q.penjelasan.trim()) masalah.push(`${nama} Quiz #${i + 1}: penjelasan kosong`);
    });
    if (!sudah.has(`${kota}:QUIZ`)) {
      rencana.push({
        kota, gameType: "QUIZ", judul: isi.judulQuiz, deskripsi: `Soal Rumah Belajar ${nama}`, jumlah: isi.quiz.length,
        quiz: isi.quiz.map(q => ({ question: q.q, optionA: q.a, optionB: q.b, optionC: q.c, optionD: q.d, correctAnswer: q.benar, difficulty: q.tingkat, score: SKOR[q.tingkat]!, explanation: q.penjelasan, level: 1 })),
      });
    }
    // TTS: harus bisa disusun menjadi teka-teki silang (satu tingkat: Mudah)
    const layout = checkAndBuildCrossword(isi.tts.map(t => ({ clue: t.petunjuk, answer: t.jawaban, explanation: t.penjelasan })));
    if (!layout.ok) masalah.push(`${nama} TTS: ${layout.error}`);
    else if (!sudah.has(`${kota}:CROSSWORD`)) {
      rencana.push({
        kota, gameType: "CROSSWORD", judul: isi.judulTts, deskripsi: `Soal diskusi warga ${nama}`, jumlah: isi.tts.length,
        tts: { clues: JSON.stringify(layout.clues), gridSize: layout.gridSize, gridData: JSON.stringify(layout.gridData), difficulty: "EASY", score: layout.clues.length * 10, level: 1 },
      });
    }
  }

  console.log(`Paket kota sekitar Yerusalem: ${rencana.length} paket baru.`);
  for (const r of rencana) console.log(`  - [${MAP_NAMES[r.kota]}] ${r.gameType === "QUIZ" ? "Quiz" : "TTS"} "${r.judul}" (${r.jumlah} soal)`);

  if (masalah.length) {
    console.error(`\n❌ Ada masalah, tidak ada yang dibuat:\n  - ${masalah.join("\n  - ")}`);
    process.exitCode = 1;
  } else if (!rencana.length) {
    console.log("\nSemua kota sudah punya paket. Tidak ada yang perlu dibuat.");
  } else if (cekSaja) {
    console.log(`\n(--cek) ${rencana.length} paket akan dibuat. Database tidak diubah.`);
  } else {
    const [ketua] = await db.select({ id: users.id, name: users.name }).from(users).where(eq(users.role, "KETUA_TIM")).orderBy(asc(users.id)).limit(1);
    const [pakar] = await db.select({ id: users.id, name: users.name }).from(users)
      .where(pakarArg ? and(eq(users.id, pakarArg), eq(users.role, "PAKAR")) : and(eq(users.role, "PAKAR"), ne(users.username, "logos_ai")))
      .orderBy(asc(users.id)).limit(1);
    if (!ketua || !pakar) throw new Error(!ketua ? "Akun Ketua Tim tidak ditemukan." : "Akun Pakar tidak ditemukan.");

    await db.transaction(async (tx) => {
      for (const r of rencana) {
        const [res]: any = await tx.insert(projects).values({
          title: r.judul, description: r.deskripsi, instructions: PETUNJUK, kota: r.kota,
          type: "GAME", gameType: r.gameType, status: "REVIEW_PAKAR", idPembuat: ketua.id, idPakar: pakar.id,
        });
        const projectId = Number(res.insertId);
        if (r.quiz) await tx.insert(questionBank).values(r.quiz.map(q => ({ ...q, projectId })));
        if (r.tts) await tx.insert(gameCrossword).values({ ...r.tts, projectId });
        await tx.insert(reviewsHistory).values({ projectId, reviewerId: ketua.id, statusGiven: "PAKET_AWAL", feedback: `Paket soal gedung ${MAP_NAMES[r.kota]} (disusun dengan bantuan AI) dikirim ke Pakar untuk ditinjau.` });
      }
      await tx.insert(notifications).values({
        userId: pakar.id,
        message: `Ketua Tim mengirim ${rencana.length} paket soal untuk gedung permainan di kota-kota sekitar Yerusalem (Betania, Betfage, Betlehem, Emaus, Yerikho). Soal disusun dengan bantuan AI, jadi mohon periksa ketepatan isi dan rujukan ayat. Lihat Antrean Review Proyek di dashboard Pakar.`,
      });
    });
    console.log(`\n✅ ${rencana.length} paket dibuat (penyusun: ${ketua.name}, Pakar: ${pakar.name}) dan dikirim ke Pakar.`);
  }
} catch (error) {
  console.error("❌ Gagal membuat paket kota (tidak ada yang berubah):", (error as Error).message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
