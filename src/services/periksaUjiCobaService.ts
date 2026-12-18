// Daftar periksa sebelum uji coba (tahap 12), hanya untuk Ketua Tim di halaman Panduan.
// Setiap butir dihitung dari database atau pengaturan .env (hanya ada/tidaknya, isinya tidak pernah ditampilkan).
import { and, count, eq, inArray, ne, notInArray, sql } from "drizzle-orm";
import { db } from "../db/db";
import { bankSoalFtb, bankSoalQuiz, bankSoalTts, bankSoalWordSearch, masukan, paketSoalLama, projects, reviewsHistory, users } from "../db/schema";

export type ButirPeriksa = { judul: string; ok: boolean; keterangan: string; saran?: string; info?: boolean };

const TERTAHAN_HARI = 7;
const TARGET_TERBIT = 10;
const n = (rows: { n: number }[]) => Number(rows[0]?.n ?? 0);

export async function periksaUjiCoba(): Promise<ButirPeriksa[]> {
  const hasil: ButirPeriksa[] = [];

  // 1. Akun tim per peran (Pakar "Logos AI" tidak dihitung)
  const peran = await db.select({ role: users.role, n: count() }).from(users)
    .where(and(ne(users.role, "USER"), sql`COALESCE(${users.username}, '') <> 'logos_ai'`)).groupBy(users.role);
  const jumlah = (r: string) => Number(peran.find((p) => p.role === r)?.n ?? 0);
  const kurang = [["PEMBUAT_GAME", "Pembuat Soal"], ["PEMBUAT_MATERI", "Pembuat Materi"], ["PAKAR", "Pakar"]].filter(([r]) => jumlah(r!) === 0).map(([, l]) => l);
  hasil.push({
    judul: "Akun tim lengkap",
    ok: kurang.length === 0,
    keterangan: `${jumlah("PEMBUAT_GAME")} Pembuat Soal, ${jumlah("PEMBUAT_MATERI")} Pembuat Materi, ${jumlah("PAKAR")} Pakar.`,
    saran: kurang.length ? `Belum ada akun ${kurang.join(", ")}. Minta anggota tim mendaftar, lalu ubah perannya.` : undefined,
  });

  // 2. Bank Soal berisi soal untuk keempat gedung
  const bank = {
    Quiz: n(await db.select({ n: count() }).from(bankSoalQuiz)),
    "Fill the Blank": n(await db.select({ n: count() }).from(bankSoalFtb)),
    TTS: n(await db.select({ n: count() }).from(bankSoalTts)),
    "Word Search": n(await db.select({ n: count() }).from(bankSoalWordSearch)),
  };
  const kosong = Object.entries(bank).filter(([, v]) => v === 0).map(([k]) => k);
  hasil.push({
    judul: "Bank Soal terisi untuk semua gedung",
    ok: kosong.length === 0,
    keterangan: Object.entries(bank).map(([k, v]) => `${k} ${v}`).join(" · "),
    saran: kosong.length ? `Bank ${kosong.join(", ")} masih kosong. Jalankan "bun run db:isi-bank-soal" atau terbitkan paket untuk bentuk itu.` : undefined,
  });

  // 3. Paket awal dari soal Bank lama sudah dibuat dan dikirim ke Pakar
  const paketAwal = n(await db.select({ n: sql<number>`COUNT(DISTINCT ${paketSoalLama.paketId})` }).from(paketSoalLama));
  hasil.push({
    judul: "Paket awal sudah dibuat",
    ok: paketAwal > 0,
    keterangan: paketAwal > 0 ? `${paketAwal} paket awal dari soal Bank lama sedang/sudah ditinjau Pakar.` : "Soal Bank lama belum dikelompokkan menjadi paket.",
    saran: paketAwal > 0 ? undefined : 'Jalankan "bun run db:paket-awal" agar Pakar bisa mulai meninjau soal lama.',
  });

  // 4. Rumah Ibadat berisi materi terbit
  const materi = n(await db.select({ n: count() }).from(projects).where(and(eq(projects.type, "MATERI"), eq(projects.status, "PUBLISHED"))));
  hasil.push({
    judul: "Ada materi terbit di Rumah Ibadat",
    ok: materi > 0,
    keterangan: `${materi} materi terbit.`,
    saran: materi > 0 ? undefined : "Tugaskan minimal satu materi supaya pemain bisa membaca gulungan dan menulis jurnal.",
  });

  // 5. Setiap Pembuat punya penugasan
  const pembuat = await db.select({ id: users.id, name: users.name }).from(users).where(inArray(users.role, ["PEMBUAT_GAME", "PEMBUAT_MATERI"]));
  const punya = new Set((await db.select({ id: projects.idPembuat }).from(projects)
    .where(and(notInArray(projects.status, ["PUBLISHED", "UNPUBLISHED"]), sql`${projects.id} NOT IN (SELECT ${paketSoalLama.paketId} FROM ${paketSoalLama})`))).map((p) => p.id));
  const menganggur = pembuat.filter((p) => !punya.has(p.id)).map((p) => p.name);
  hasil.push({
    judul: "Setiap Pembuat sedang mengerjakan penugasan",
    ok: menganggur.length === 0,
    keterangan: menganggur.length ? `Belum ada penugasan aktif: ${menganggur.join(", ")}.` : `${pembuat.length} Pembuat punya penugasan aktif.`,
    saran: menganggur.length ? "Buat penugasan di menu Paket & Materi." : undefined,
  });

  // 6. Tidak ada paket yang tertahan di Pakar atau Ketua lebih dari 7 hari (dihitung dari langkah review terakhir)
  const batas = new Date(Date.now() - TERTAHAN_HARI * 24 * 60 * 60 * 1000);
  const menunggu = await db.select({ id: projects.id, title: projects.title, status: projects.status, terakhir: sql<Date>`MAX(${reviewsHistory.createdAt})` })
    .from(projects).leftJoin(reviewsHistory, eq(reviewsHistory.projectId, projects.id))
    .where(inArray(projects.status, ["REVIEW_PAKAR", "ACCEPTED_PAKAR", "REVIEW_KETUA"]))
    .groupBy(projects.id, projects.title, projects.status);
  const tertahan = menunggu.filter((p) => p.terakhir && new Date(p.terakhir) < batas);
  const diPakar = tertahan.filter((p) => p.status === "REVIEW_PAKAR").length;
  hasil.push({
    judul: `Tidak ada paket tertahan lebih dari ${TERTAHAN_HARI} hari`,
    ok: tertahan.length === 0,
    keterangan: tertahan.length ? `${tertahan.length} paket menunggu lebih dari ${TERTAHAN_HARI} hari (${diPakar} di Pakar, ${tertahan.length - diPakar} di Ketua).` : `${menunggu.length} paket sedang ditinjau, semuanya bergerak.`,
    saran: tertahan.length ? "Ingatkan Pakar lewat Diskusi Proyek, atau selesaikan review akhir di menu Paket & Materi." : undefined,
  });

  // 7. Email pendaftaran bisa dikirim (pengaturan SMTP di .env)
  const smtp = ["SMTP_HOST", "SMTP_USER", "SMTP_PASS"].every((k) => !!process.env[k]);
  hasil.push({
    judul: "Email pendaftaran siap",
    ok: smtp,
    keterangan: smtp ? "Pengaturan email (SMTP) sudah terisi, jadi mahasiswa bisa menerima email verifikasi." : "Pengaturan email (SMTP) di .env belum lengkap.",
    saran: smtp ? undefined : "Isi SMTP_HOST, SMTP_USER, dan SMTP_PASS di file .env, lalu jalankan ulang server.",
  });

  // 8. Masukan dan target (informasi, tidak menghalangi)
  const masukanBaru = n(await db.select({ n: count() }).from(masukan).where(eq(masukan.status, "BARU")));
  hasil.push({
    judul: "Masukan baru",
    ok: masukanBaru === 0, info: true,
    keterangan: masukanBaru ? `${masukanBaru} masukan belum ditinjau.` : "Semua masukan sudah ditinjau.",
    saran: masukanBaru ? "Buka menu Masukan." : undefined,
  });
  const terbit = n(await db.select({ n: count() }).from(projects)
    .where(and(eq(projects.status, "PUBLISHED"), sql`${projects.id} NOT IN (SELECT ${paketSoalLama.paketId} FROM ${paketSoalLama})`,
      sql`NOT EXISTS (SELECT 1 FROM ${reviewsHistory} ra WHERE ra.project_id = ${projects.id} AND ra.status_given = 'MATERI_AWAL')`)));
  hasil.push({
    judul: `Target ${TARGET_TERBIT} paket soal dan materi terbit`,
    ok: terbit >= TARGET_TERBIT, info: true,
    keterangan: `${terbit} dari ${TARGET_TERBIT} terbit (paket awal dan materi awal tidak dihitung).`,
  });
  return hasil;
}
