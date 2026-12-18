// Tahap 22: membuat MATERI AWAL Rumah Ibadat (draf materi manual Perjanjian Baru) dan mengirimnya ke Pakar.
// Isi materi ada di src/db/seed/materiAwalPb.ts (disusun dengan bantuan AI, wajib ditinjau Pakar).
// Pembuat = Pembuat Materi pertama (dia yang memperbaiki bila Pakar meminta revisi), Pakar = Pakar pertama
// (bukan akun sistem Logos AI), status langsung "Di Pakar". Riwayat ditulis atas nama Ketua dengan penanda
// MATERI_AWAL, sehingga tidak dihitung sebagai karya Pembuat di data kolaborasi dan target uji coba.
//
// Cara pakai (dari folder proyek):
//   bun run db:materi-awal          → membuat materi awal (judul yang sudah ada dilewati, jadi aman dijalankan ulang)
//   bun run db:materi-awal --cek    → hanya menampilkan rencana, tidak menyentuh database
//   bun run db:materi-awal --pakar=14 --pembuat=7  → memilih Pakar / Pembuat Materi lain (id pengguna)
import { db, pool } from "../db";
import { users, projects, materialSections, materialGlossary, reviewsHistory, notifications } from "../schema";
import { and, asc, eq, ne } from "drizzle-orm";
import { MATERI_AWAL } from "./materiAwalPb";

const PETUNJUK = "Draf materi awal Rumah Ibadat yang disusun dengan bantuan AI. Pakar: periksa ketepatan isi, kutipan, dan rujukan ayat, serta kesesuaian bahasa untuk mahasiswa. Pembuat Materi: bila Pakar meminta revisi, perbaiki sub-bab dan glosarium lalu kirim ulang.";

const cekSaja = process.argv.includes("--cek");
const angkaArg = (nama: string) => Number(process.argv.find(a => a.startsWith(`--${nama}=`))?.split("=")[1] ?? 0);
const pakarArg = angkaArg("pakar");
const pembuatArg = angkaArg("pembuat");

try {
  // Pemeriksaan isi sebelum menyentuh database
  const masalah: string[] = [];
  for (const m of MATERI_AWAL) {
    if (!m.judul.trim() || m.judul.length > 255) masalah.push(`Judul tidak valid: "${m.judul}"`);
    if (m.bagian.length < 2) masalah.push(`"${m.judul}": minimal 2 sub-bab.`);
    for (const b of m.bagian) if (!b.judul.trim() || !b.isi.trim() || b.judul.length > 255) masalah.push(`"${m.judul}": sub-bab "${b.judul}" kosong atau judulnya terlalu panjang.`);
    const isiSemua = m.bagian.map(b => b.isi).join("\n").toLowerCase();
    for (const g of m.glosarium) {
      if (!isiSemua.includes(g.kata.toLowerCase())) masalah.push(`"${m.judul}": istilah glosarium "${g.kata}" tidak muncul di isi materi.`);
      if (!/^[\p{L}\s-]+$/u.test(g.kata)) masalah.push(`"${m.judul}": istilah "${g.kata}" hanya boleh berisi huruf, spasi, dan tanda hubung.`);
    }
  }

  const sudahAda = new Set((await db.select({ title: projects.title }).from(projects).where(eq(projects.type, "MATERI"))).map(r => r.title));
  const baru = MATERI_AWAL.filter(m => !sudahAda.has(m.judul));

  console.log(`Materi awal: ${MATERI_AWAL.length} draf, ${MATERI_AWAL.length - baru.length} sudah ada (dilewati).`);
  for (const m of baru) console.log(`  - ${m.judul} (${m.bagian.length} sub-bab, ${m.glosarium.length} istilah)`);

  if (masalah.length) {
    console.error(`\n❌ Ada masalah, tidak ada yang dibuat:\n  - ${masalah.join("\n  - ")}`);
    process.exitCode = 1;
  } else if (!baru.length) {
    console.log("\nTidak ada materi awal baru yang perlu dibuat.");
  } else if (cekSaja) {
    console.log(`\n(--cek) ${baru.length} materi akan dibuat. Database tidak diubah.`);
  } else {
    const [ketua] = await db.select({ id: users.id, name: users.name }).from(users).where(eq(users.role, "KETUA_TIM")).orderBy(asc(users.id)).limit(1);
    const [pakar] = await db.select({ id: users.id, name: users.name }).from(users)
      .where(pakarArg ? and(eq(users.id, pakarArg), eq(users.role, "PAKAR")) : and(eq(users.role, "PAKAR"), ne(users.username, "logos_ai")))
      .orderBy(asc(users.id)).limit(1);
    const [pembuat] = await db.select({ id: users.id, name: users.name }).from(users)
      .where(pembuatArg ? and(eq(users.id, pembuatArg), eq(users.role, "PEMBUAT_MATERI")) : eq(users.role, "PEMBUAT_MATERI"))
      .orderBy(asc(users.id)).limit(1);
    if (!ketua || !pakar || !pembuat) throw new Error(!ketua ? "Akun Ketua Tim tidak ditemukan." : !pakar ? "Akun Pakar tidak ditemukan." : "Akun Pembuat Materi tidak ditemukan.");

    const dibuat = await db.transaction(async (tx) => {
      for (const m of baru) {
        const [r]: any = await tx.insert(projects).values({
          title: m.judul, description: m.deskripsi, instructions: PETUNJUK,
          type: "MATERI", materiType: "MANUAL", status: "REVIEW_PAKAR", idPembuat: pembuat.id, idPakar: pakar.id,
        });
        const projectId = Number(r.insertId);
        await tx.insert(materialSections).values(m.bagian.map((b, i) => ({ projectId, subTitle: b.judul, content: b.isi, sortOrder: i })));
        if (m.glosarium.length) await tx.insert(materialGlossary).values(m.glosarium.map(g => ({ projectId, word: g.kata, definition: g.arti })));
        await tx.insert(reviewsHistory).values({ projectId, reviewerId: ketua.id, statusGiven: "MATERI_AWAL", feedback: "Draf materi awal (disusun dengan bantuan AI) dikirim ke Pakar untuk ditinjau." });
      }
      await tx.insert(notifications).values([
        { userId: pakar.id, message: `Ketua Tim mengirim ${baru.length} draf materi awal Rumah Ibadat untuk Anda tinjau. Draf disusun dengan bantuan AI, jadi mohon periksa ketepatan isi dan rujukan ayat. Lihat Antrean Review Proyek di dashboard Pakar.` },
        { userId: pembuat.id, message: `Ketua Tim menugaskan ${baru.length} draf materi awal Rumah Ibadat kepada Anda. Saat ini draf sedang ditinjau Pakar; bila Pakar meminta revisi, perbaikannya Anda kerjakan di Proyek Saya.` },
      ]);
      return baru.length;
    });
    console.log(`\n✅ ${dibuat} materi awal dibuat (Pembuat Materi: ${pembuat.name}, Pakar: ${pakar.name}) dan dikirim ke Pakar.`);
  }
} catch (error) {
  console.error("❌ Gagal membuat materi awal (tidak ada yang berubah):", (error as Error).message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
