// Data kerja sama tim dari riwayat review: ringkasan di dashboard Ketua, Pembuat, Pakar, dan unduhan CSV
// untuk penelitian. Aturan hitung ada di src/utils/kolaborasi.ts (dites).
import { db } from "../db/db";
import { projects, users, reviewsHistory, projectChats, bankSoalQuiz, bankSoalFtb, bankSoalTts, bankSoalWordSearch } from "../db/schema";
import { asc, eq, sql, isNotNull, isNull, and } from "drizzle-orm";
import { alias } from "drizzle-orm/mysql-core";
import { APP_TIME_ZONE } from "../utils/timezone";
import { statistikPerBentuk, soalTeratas, type BentukSoal } from "./jawabanSoalService";
import {
  ringkasKolaborasi, jenisLangkah, rataRata, teksLama, buatCsv, LABEL_LANGKAH, STATUS_KONTEN_AWAL,
  type RingkasanKolaborasi, type LangkahReview,
} from "../utils/kolaborasi";

export const BENTUK_SOAL: Record<string, string> = {
  QUIZ: "Quiz", FILL_THE_BLANK: "Fill the Blank", CROSSWORD: "TTS", WORD_SEARCH: "Word Search",
};
const LABEL_STATUS: Record<string, string> = {
  DRAFT: "Draf", REVIEW_PAKAR: "Review Pakar", REVISI_PAKAR: "Revisi dari Pakar", ACCEPTED_PAKAR: "Disetujui Pakar",
  REVIEW_KETUA: "Review Ketua", REVISI_KETUA: "Revisi dari Ketua", PUBLISHED: "Terbit", UNPUBLISHED: "Ditarik",
};

type Langkah = LangkahReview & { userId: number; name: string; feedback: string };
export type DataProyek = {
  id: number; title: string; type: "GAME" | "MATERI"; bentuk: string; status: string; createdAt: Date | null;
  idPembuat: number; pembuat: string; idPakar: number | null; pakar: string; diskusi: number;
  paketAwal: boolean; // paket awal dari soal Bank lama (bun run db:paket-awal) atau draf materi awal (bun run db:materi-awal): tidak ada tahap penyusunan oleh tim
  langkah: Langkah[]; ringkasan: RingkasanKolaborasi;
};

// Waktu dalam zona aplikasi (WITA), "YYYY-MM-DD HH:MM", untuk CSV
export function waktuLokal(at: Date | null): string {
  if (!at) return "";
  return at.toLocaleString("sv-SE", { timeZone: APP_TIME_ZONE, hour12: false }).slice(0, 16);
}

// Semua paket/materi beserta riwayat reviewnya (filter opsional per Pembuat atau Pakar)
export async function muatKolaborasi(filter: { idPembuat?: number; idPakar?: number; type?: "GAME" | "MATERI" } = {}): Promise<DataProyek[]> {
  const pembuat = alias(users, "pembuat");
  const pakar = alias(users, "pakar");
  const conds = [];
  if (filter.idPembuat) conds.push(eq(projects.idPembuat, filter.idPembuat));
  if (filter.idPakar) conds.push(eq(projects.idPakar, filter.idPakar));
  if (filter.type) conds.push(eq(projects.type, filter.type));
  const rows = await db.select({
    id: projects.id, title: projects.title, type: projects.type, gameType: projects.gameType, materiType: projects.materiType,
    status: projects.status, createdAt: projects.createdAt, idPembuat: projects.idPembuat, idPakar: projects.idPakar,
    pembuat: pembuat.name, pakar: pakar.name,
  }).from(projects)
    .leftJoin(pembuat, eq(pembuat.id, projects.idPembuat))
    .leftJoin(pakar, eq(pakar.id, projects.idPakar))
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(asc(projects.id));
  if (!rows.length) return [];

  const ids = rows.map((r) => r.id);
  const history = await db.select({
    projectId: reviewsHistory.projectId, at: reviewsHistory.createdAt, statusGiven: reviewsHistory.statusGiven,
    feedback: reviewsHistory.feedback, userId: reviewsHistory.reviewerId, role: users.role, name: users.name,
  }).from(reviewsHistory)
    .innerJoin(users, eq(users.id, reviewsHistory.reviewerId))
    .where(sql`${reviewsHistory.projectId} IN ${ids}`)
    .orderBy(asc(reviewsHistory.createdAt), asc(reviewsHistory.id));
  const chats = await db.select({ projectId: projectChats.projectId, n: sql<number>`count(*)` }).from(projectChats)
    .where(sql`${projectChats.projectId} IN ${ids}`).groupBy(projectChats.projectId);

  return rows.map((p) => {
    const langkah: Langkah[] = history.filter((h) => h.projectId === p.id && h.at)
      .map((h) => ({ at: h.at as Date, role: h.role, statusGiven: h.statusGiven, userId: h.userId, name: h.name, feedback: h.feedback }));
    return {
      id: p.id, title: p.title, type: p.type, status: p.status, createdAt: p.createdAt,
      bentuk: p.type === "GAME" ? (BENTUK_SOAL[p.gameType ?? ""] ?? "-") : `Materi ${p.materiType === "VIDEO" ? "Video" : "Teks"}`,
      idPembuat: p.idPembuat, pembuat: p.pembuat ?? "-", idPakar: p.idPakar, pakar: p.pakar ?? "-",
      diskusi: Number(chats.find((c) => c.projectId === p.id)?.n ?? 0),
      paketAwal: langkah.some((l) => STATUS_KONTEN_AWAL.includes(l.statusGiven)),
      langkah, ringkasan: ringkasKolaborasi(p.createdAt, langkah),
    };
  });
}

// Rata-rata tahap kerja dari sekumpulan paket/materi
// Paket awal tidak punya tahap penyusunan, jadi tidak ikut rata-rata penyusunan dan lama sampai terbit
function rataTahap(data: DataProyek[]) {
  const s = data.map((d) => d.ringkasan);
  const baru = data.filter((d) => !d.paketAwal).map((d) => d.ringkasan);
  const per = (total: (r: RingkasanKolaborasi) => number, count: (r: RingkasanKolaborasi) => number) => {
    const n = s.reduce((a, r) => a + count(r), 0);
    return n ? Math.round((s.reduce((a, r) => a + total(r), 0) / n) * 10) / 10 : null;
  };
  const terbit = s.filter((r) => r.terbitPertama);
  const terbitBaru = baru.filter((r) => r.terbitPertama);
  return {
    penyusunanJam: rataRata(baru.filter((r) => r.penyusunanJam !== null).map((r) => r.penyusunanJam!)),
    reviewPakarJam: per((r) => r.reviewPakarJam, (r) => r.putaranPakar),
    perbaikanJam: per((r) => r.perbaikanJam, (r) => r.putaranPerbaikan),
    reviewKetuaJam: per((r) => r.reviewKetuaJam, (r) => r.putaranKetua),
    hariSampaiTerbit: rataRata(terbitBaru.filter((r) => r.hariSampaiTerbit !== null).map((r) => r.hariSampaiTerbit!)),
    revisiPerTerbit: rataRata(terbit.map((r) => r.revisiPakar + r.revisiKetua)),
    jumlahTerbit: terbit.length,
  };
}

// Soal terbit di Bank per bentuk (dari Paket Soal) dan soal lama yang belum dikelompokkan, ditambah jawaban pemain
// (catatan jawaban_soal; untuk Pembuat/Pakar hanya jawaban atas soal dari paket miliknya/tinjauannya)
const BENTUK_JAWABAN: Record<string, BentukSoal> = { QUIZ: "QUIZ", FILL_THE_BLANK: "FTB", CROSSWORD: "TTS", WORD_SEARCH: "WS" };
async function soalBank(filter: { createdBy?: number; reviewedBy?: number } = {}) {
  const jawaban = await statistikPerBentuk(filter.createdBy ? { idPembuat: filter.createdBy } : filter.reviewedBy ? { idPakar: filter.reviewedBy } : {});
  const tables = [
    { bentuk: "QUIZ", table: bankSoalQuiz, satuan: "soal" },
    { bentuk: "FILL_THE_BLANK", table: bankSoalFtb, satuan: "soal" },
    { bentuk: "CROSSWORD", table: bankSoalTts, satuan: "soal" },
    { bentuk: "WORD_SEARCH", table: bankSoalWordSearch, satuan: "tema" },
  ] as const;
  const out = [];
  for (const { bentuk, table, satuan } of tables) {
    const t = table as any;
    const own = filter.createdBy ? eq(t.createdBy, filter.createdBy) : filter.reviewedBy ? eq(t.reviewedBy, filter.reviewedBy) : undefined;
    const [terbit] = await db.select({ n: sql<number>`count(*)` }).from(t).where(and(isNotNull(t.paketId), own));
    const [lama] = filter.createdBy || filter.reviewedBy ? [{ n: 0 }] : await db.select({ n: sql<number>`count(*)` }).from(t).where(isNull(t.paketId));
    const j = jawaban.find((x) => x.bentuk === BENTUK_JAWABAN[bentuk])!;
    out.push({ bentuk, label: BENTUK_SOAL[bentuk], satuan, terbit: Number(terbit?.n ?? 0), lama: Number(lama?.n ?? 0), dijawab: j.dijawab, persenBenar: j.persenBenar, pemain: j.pemain });
  }
  return out;
}

// Bagian "Kolaborasi Tim" di dashboard Ketua
export async function ringkasanKolaborasiKetua(now = new Date()) {
  const data = await muatKolaborasi();
  const kelompok = (type: "GAME" | "MATERI") => {
    const list = data.filter((d) => d.type === type);
    const hitung = (...st: string[]) => list.filter((d) => st.includes(d.status)).length;
    return {
      total: list.length,
      draf: hitung("DRAFT"),
      reviewPakar: hitung("REVIEW_PAKAR"),
      revisi: hitung("REVISI_PAKAR", "REVISI_KETUA"),
      menungguKetua: hitung("ACCEPTED_PAKAR", "REVIEW_KETUA"),
      terbit: hitung("PUBLISHED"),
      ditarik: hitung("UNPUBLISHED"),
      paketAwal: list.filter((d) => d.paketAwal).length,
      paketAwalTerbit: list.filter((d) => d.paketAwal && d.status === "PUBLISHED").length,
    };
  };

  // Kontribusi per anggota tim (Pembuat dan Pakar), aktif = punya langkah review dalam 30 hari terakhir
  const sejak = now.getTime() - 30 * 86400000;
  const team = await db.select({ id: users.id, name: users.name, role: users.role }).from(users)
    .where(sql`${users.role} IN ('PEMBUAT_GAME','PEMBUAT_MATERI','PAKAR')`).orderBy(asc(users.name));
  const anggota = team.map((u) => {
    const sebagaiPembuat = data.filter((d) => d.idPembuat === u.id);
    const sebagaiPakar = data.filter((d) => d.idPakar === u.id);
    const aksi30 = data.reduce((n, d) => n + d.langkah.filter((l) => l.at.getTime() >= sejak && l.userId === u.id).length, 0);
    const pakarRounds = sebagaiPakar.reduce((n, d) => n + d.ringkasan.putaranPakar, 0);
    return {
      name: u.name,
      role: u.role,
      ditugaskan: u.role === "PAKAR" ? sebagaiPakar.length : sebagaiPembuat.length,
      terbit: (u.role === "PAKAR" ? sebagaiPakar : sebagaiPembuat).filter((d) => d.status === "PUBLISHED").length,
      kirim: sebagaiPembuat.reduce((n, d) => n + d.ringkasan.kirim, 0),
      revisiDiterima: sebagaiPembuat.reduce((n, d) => n + d.ringkasan.revisiPakar + d.ringkasan.revisiKetua, 0),
      keputusanPakar: pakarRounds,
      revisiDiberikan: sebagaiPakar.reduce((n, d) => n + d.ringkasan.revisiPakar, 0),
      rataReviewPakar: pakarRounds ? teksLama(sebagaiPakar.reduce((n, d) => n + d.ringkasan.reviewPakarJam, 0) / pakarRounds) : "–",
      aksi30,
    };
  });

  const rata = rataTahap(data);
  return {
    paket: kelompok("GAME"),
    materi: kelompok("MATERI"),
    soal: await soalBank(),
    kontributorAktif: anggota.filter((a) => a.aksi30 > 0).length,
    jumlahAnggota: anggota.length,
    anggota,
    tahap: {
      penyusunan: teksLama(rata.penyusunanJam),
      reviewPakar: teksLama(rata.reviewPakarJam),
      perbaikan: teksLama(rata.perbaikanJam),
      reviewKetua: teksLama(rata.reviewKetuaJam),
      hariSampaiTerbit: rata.hariSampaiTerbit,
      revisiPerTerbit: rata.revisiPerTerbit,
      jumlahTerbit: rata.jumlahTerbit,
    },
  };
}

// Kartu KPI dashboard Pembuat Soal / Pembuat Materi (dari riwayat review, bukan kolom yang tidak pernah diisi)
export async function kinerjaPembuat(userId: number, type: "GAME" | "MATERI") {
  const data = await muatKolaborasi({ idPembuat: userId, type });
  const terbit = data.filter((d) => d.ringkasan.hariSampaiTerbit !== null);
  const rata = rataTahap(data);
  return {
    total: data.length,
    aktif: data.filter((d) => d.status !== "PUBLISHED").length,
    terbit: data.filter((d) => d.status === "PUBLISHED").length,
    avgCompletionTimeFormatted: rata.hariSampaiTerbit === null ? "Belum ada yang terbit" : teksLama(rata.hariSampaiTerbit * 24),
    avgRevisionCount: data.length ? (data.reduce((n, d) => n + d.ringkasan.revisiPakar + d.ringkasan.revisiKetua, 0) / data.length).toFixed(1) : "0",
    speedRanked: terbit
      .map((d) => ({ id: d.id, title: d.title, durationMins: Math.round(d.ringkasan.hariSampaiTerbit! * 1440), durationFormatted: teksLama(d.ringkasan.hariSampaiTerbit! * 24) }))
      .sort((a, b) => a.durationMins - b.durationMins),
    soal: type === "GAME" ? await soalBank({ createdBy: userId }) : [],
    soalTeratas: type === "GAME" ? await soalTeratas({ idPembuat: userId }) : [],
  };
}

// Kartu KPI dashboard Pakar
export async function kinerjaPakar(userId: number) {
  const data = await muatKolaborasi({ idPakar: userId });
  const rounds = data.reduce((n, d) => n + d.ringkasan.putaranPakar, 0);
  const total = data.reduce((n, d) => n + d.ringkasan.reviewPakarJam, 0);
  return {
    avgReviewTimeFormatted: rounds ? teksLama(total / rounds) : "Belum ada review",
    avgRevisionPerProject: data.length ? (data.reduce((n, d) => n + d.ringkasan.revisiPakar, 0) / data.length).toFixed(1) : "0",
    speedRanked: data.filter((d) => d.ringkasan.putaranPakar > 0)
      .map((d) => {
        const hours = d.ringkasan.reviewPakarJam / d.ringkasan.putaranPakar;
        return { id: d.id, title: d.title, durationMins: Math.round(hours * 60), durationFormatted: teksLama(hours) };
      })
      .sort((a, b) => a.durationMins - b.durationMins),
    soal: await soalBank({ reviewedBy: userId }),
    soalTeratas: await soalTeratas({ idPakar: userId }),
  };
}

// CSV 1: satu baris per paket/materi (siapa menyusun, berapa kali revisi, lama tiap tahap)
export async function csvPaket(): Promise<string> {
  const data = await muatKolaborasi();
  const header = [
    "id", "judul", "jenis", "bentuk", "asal", "status", "pembuat", "pakar", "dibuat", "dikirim_pertama", "terbit_pertama",
    "jumlah_kirim", "revisi_pakar", "revisi_ketua", "ditarik", "jumlah_pesan_diskusi",
    "jam_penyusunan", "jam_review_pakar", "putaran_review_pakar", "jam_perbaikan", "putaran_perbaikan",
    "jam_review_ketua", "putaran_review_ketua", "hari_sampai_terbit",
  ];
  const rows = data.map((d) => {
    const r = d.ringkasan;
    return [
      d.id, d.title, d.type === "GAME" ? "Paket Soal" : "Materi", d.bentuk, d.paketAwal ? (d.type === "GAME" ? "Paket awal (soal lama)" : "Materi awal (draf)") : "Baru", LABEL_STATUS[d.status] ?? d.status, d.pembuat, d.pakar,
      waktuLokal(d.createdAt), waktuLokal(r.dikirimPertama), waktuLokal(r.terbitPertama),
      r.kirim, r.revisiPakar, r.revisiKetua, r.ditarik, d.diskusi,
      r.penyusunanJam, r.reviewPakarJam, r.putaranPakar, r.perbaikanJam, r.putaranPerbaikan,
      r.reviewKetuaJam, r.putaranKetua, r.hariSampaiTerbit,
    ];
  });
  return buatCsv(header, rows);
}

// CSV 2: satu baris per langkah review (urut per paket), termasuk catatan Pakar/Ketua
export async function csvRiwayat(): Promise<string> {
  const data = await muatKolaborasi();
  const header = ["paket_id", "judul", "bentuk", "urutan", "waktu", "langkah", "oleh", "peran", "jam_sejak_langkah_sebelumnya", "catatan"];
  const PERAN: Record<string, string> = { PEMBUAT_GAME: "Pembuat Soal", PEMBUAT_MATERI: "Pembuat Materi", PAKAR: "Pakar", KETUA_TIM: "Ketua Tim" };
  const rows: (string | number | null)[][] = [];
  for (const d of data) {
    let prev = d.createdAt;
    d.langkah.forEach((l, i) => {
      const gap = prev ? Math.round(((l.at.getTime() - prev.getTime()) / 3600000) * 10) / 10 : null;
      const jenis = jenisLangkah(l.role, l.statusGiven);
      // Peran menurut langkahnya: keputusan terbit/revisi/tarik selain dari Pakar hanya bisa dibuat Ketua Tim
      const peran = jenis === "TERBIT" || jenis === "REVISI_KETUA" || jenis === "DITARIK" ? "Ketua Tim" : (PERAN[l.role] ?? l.role);
      rows.push([d.id, d.title, d.bentuk, i + 1, waktuLokal(l.at), LABEL_LANGKAH[jenis], l.name, peran, gap, l.feedback]);
      prev = l.at;
    });
  }
  return buatCsv(header, rows);
}
