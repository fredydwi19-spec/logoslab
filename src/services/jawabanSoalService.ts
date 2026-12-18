// Catatan jawaban per soal Bank di gedung Kota (tabel jawaban_soal, tahap 7b).
// Dipanggil dari rute permainan. Pencatatan tidak boleh mengganggu permainan: kalau gagal, hanya ditulis ke log server.
import { db } from "../db/db";
import { jawabanSoal, jawabanSoal as js, bankSoalQuiz, bankSoalFtb, bankSoalTts, bankSoalWordSearch, projects, users } from "../db/schema";
import { sql, eq, inArray, desc } from "drizzle-orm";
import { alias } from "drizzle-orm/mysql-core";
import { createHmac } from "node:crypto";
import { buatCsv } from "../utils/kolaborasi";
import { periksaAcara } from "./acaraService";

export type BentukSoal = "QUIZ" | "FTB" | "TTS" | "WS";
export type GedungSoal = "GERBANG" | "MENARA" | "DUEL" | "TEMBOK" | "AHLI_TAURAT" | "GULUNGAN_RUSAK";
export type JawabanBaru = { userId: number; bentuk: BentukSoal; soalId: number; gedung: GedungSoal; benar: boolean; detik?: number | null; kata?: string | null };

export const BANK_TABLE = { QUIZ: bankSoalQuiz, FTB: bankSoalFtb, TTS: bankSoalTts, WS: bankSoalWordSearch } as const;

// Paket asal disalin dari Bank saat itu juga (subquery), supaya catatan tetap tahu paketnya walau paket nanti ditarik
export async function catatJawaban(rows: JawabanBaru[]): Promise<void> {
  const valid = rows.filter((r) => Number.isInteger(r.userId) && r.userId > 0 && Number.isInteger(r.soalId) && r.soalId > 0);
  if (!valid.length) return;
  try {
    await db.insert(jawabanSoal).values(valid.map((r) => {
      const t = BANK_TABLE[r.bentuk] as any;
      return {
        userId: r.userId, bentuk: r.bentuk, soalId: r.soalId, gedung: r.gedung, benar: r.benar,
        detik: r.detik === undefined || r.detik === null ? null : Math.max(0, Math.round(r.detik)),
        kata: r.kata ? r.kata.slice(0, 40) : null,
        paketId: sql`(SELECT ${t.paketId} FROM ${t} WHERE ${t.id} = ${r.soalId})`,
      };
    }));
  } catch (err: any) {
    console.error("Catatan jawaban soal gagal disimpan:", err?.message ?? err);
    return;
  }
  // Acara Mingguan: paket acara yang soal benarnya sudah cukup ditandai selesai (bonus XP, lencana)
  for (const userId of new Set(valid.map((r) => r.userId))) await periksaAcara(userId);
}

// ---------- Statistik soal (dashboard dan unduhan) ----------

export const LABEL_BENTUK: Record<BentukSoal, string> = { QUIZ: "Quiz", FTB: "Fill the Blank", TTS: "TTS", WS: "Word Search" };
const LABEL_GEDUNG: Record<GedungSoal, string> = {
  GERBANG: "Penjaga Gerbang", MENARA: "Menara Pantau", DUEL: "Arena Duel", TEMBOK: "Tembok Nehemia",
  AHLI_TAURAT: "Lingkaran Ahli Taurat", GULUNGAN_RUSAK: "Gulungan Rusak",
};
const persen = (benar: number, total: number) => (total > 0 ? Math.round((benar / total) * 100) : null);

// Teks singkat soal Bank (pertanyaan Quiz, kalimat FTB, petunjuk TTS, tema Word Search); soal yang sudah keluar dari Bank tidak ada
async function teksSoal(bentuk: BentukSoal, ids: number[]): Promise<Map<number, { teks: string; tingkat: string }>> {
  if (!ids.length) return new Map();
  const t = BANK_TABLE[bentuk] as any;
  const col = bentuk === "QUIZ" ? t.question : bentuk === "FTB" ? t.fullText : bentuk === "TTS" ? t.clue : t.theme;
  const rows = await db.select({ id: t.id, teks: col, tingkat: t.difficulty }).from(t).where(inArray(t.id, ids));
  return new Map(rows.map((r: any) => [Number(r.id), { teks: String(r.teks ?? ""), tingkat: String(r.tingkat ?? "") }]));
}

// Filter catatan menurut Paket Soal milik Pembuat (projects.id_pembuat) atau yang ditinjau Pakar (projects.id_pakar)
function filterPaket(filter: { idPembuat?: number; idPakar?: number }) {
  if (filter.idPembuat) return sql`${js.paketId} IN (SELECT ${projects.id} FROM ${projects} WHERE ${projects.idPembuat} = ${filter.idPembuat})`;
  if (filter.idPakar) return sql`${js.paketId} IN (SELECT ${projects.id} FROM ${projects} WHERE ${projects.idPakar} = ${filter.idPakar})`;
  return undefined;
}

// Jumlah jawaban per bentuk soal: dijawab, persen benar, pemain berbeda
export async function statistikPerBentuk(filter: { idPembuat?: number; idPakar?: number } = {}) {
  const rows = await db.select({
    bentuk: js.bentuk, n: sql<number>`count(*)`, benar: sql<number>`sum(${js.benar})`, pemain: sql<number>`count(distinct ${js.userId})`,
  }).from(js).where(filterPaket(filter)).groupBy(js.bentuk);
  return (["QUIZ", "FTB", "TTS", "WS"] as BentukSoal[]).map((b) => {
    const r = rows.find((x) => x.bentuk === b);
    const n = Number(r?.n ?? 0);
    return { bentuk: b, dijawab: n, persenBenar: persen(Number(r?.benar ?? 0), n), pemain: Number(r?.pemain ?? 0) };
  });
}

// Soal yang paling sering dijawab (dengan persen benar) untuk dashboard Pembuat/Pakar
export async function soalTeratas(filter: { idPembuat?: number; idPakar?: number }, limit = 10) {
  const rows = await db.select({
    bentuk: js.bentuk, soalId: js.soalId, n: sql<number>`count(*)`, benar: sql<number>`sum(${js.benar})`,
  }).from(js).where(filterPaket(filter)).groupBy(js.bentuk, js.soalId).orderBy(desc(sql`count(*)`)).limit(limit);
  const texts = new Map<string, { teks: string; tingkat: string }>();
  for (const b of ["QUIZ", "FTB", "TTS", "WS"] as BentukSoal[]) {
    const m = await teksSoal(b, rows.filter((r) => r.bentuk === b).map((r) => Number(r.soalId)));
    m.forEach((v, id) => texts.set(b + ":" + id, v));
  }
  return rows.map((r) => {
    const n = Number(r.n);
    const info = texts.get(r.bentuk + ":" + r.soalId);
    return {
      bentuk: LABEL_BENTUK[r.bentuk as BentukSoal], teks: info?.teks || "(soal sudah keluar dari Bank)", tingkat: info?.tingkat ?? "",
      dijawab: n, persenBenar: persen(Number(r.benar ?? 0), n),
    };
  });
}

// Kode pemain untuk unduhan penelitian: tetap sama untuk pemain yang sama, tetapi bukan id/nama/email asli
export function kodePemain(userId: number): string {
  return "P-" + createHmac("sha256", process.env.JWT_SECRET!).update("pemain:" + userId).digest("hex").slice(0, 10);
}

// CSV 3: satu baris per soal yang pernah dijawab (tingkat kesukaran soal dari jawaban pemain)
export async function csvStatistikSoal(): Promise<string> {
  const rows = await db.select({
    bentuk: js.bentuk, soalId: js.soalId, paketId: sql<number>`max(${js.paketId})`, n: sql<number>`count(*)`,
    benar: sql<number>`sum(${js.benar})`, pemain: sql<number>`count(distinct ${js.userId})`, detik: sql<number>`avg(${js.detik})`,
  }).from(js).groupBy(js.bentuk, js.soalId).orderBy(js.bentuk, js.soalId);
  const paketIds = [...new Set(rows.map((r) => Number(r.paketId)).filter(Boolean))];
  const pembuat = alias(users, "pembuat"), pakar = alias(users, "pakar");
  const paketInfo = paketIds.length ? await db.select({ id: projects.id, title: projects.title, pembuat: pembuat.name, pakar: pakar.name })
    .from(projects).leftJoin(pembuat, eq(pembuat.id, projects.idPembuat)).leftJoin(pakar, eq(pakar.id, projects.idPakar))
    .where(inArray(projects.id, paketIds)) : [];
  const texts = new Map<string, { teks: string; tingkat: string }>();
  for (const b of ["QUIZ", "FTB", "TTS", "WS"] as BentukSoal[]) {
    const m = await teksSoal(b, rows.filter((r) => r.bentuk === b).map((r) => Number(r.soalId)));
    m.forEach((v, id) => texts.set(b + ":" + id, v));
  }
  const header = ["bentuk", "soal_id", "teks_soal", "tingkat", "paket_id", "paket", "penyusun", "peninjau", "dijawab", "benar", "persen_benar", "pemain_berbeda", "rata_detik"];
  return buatCsv(header, rows.map((r) => {
    const p = paketInfo.find((x) => x.id === Number(r.paketId));
    const info = texts.get(r.bentuk + ":" + r.soalId);
    const n = Number(r.n);
    return [
      LABEL_BENTUK[r.bentuk as BentukSoal], Number(r.soalId), info?.teks ?? "(soal sudah keluar dari Bank)", info?.tingkat ?? "",
      r.paketId ? Number(r.paketId) : null, p?.title ?? (r.paketId ? "" : "Soal lama"), p?.pembuat ?? "", p?.pakar ?? "",
      n, Number(r.benar ?? 0), persen(Number(r.benar ?? 0), n), Number(r.pemain), r.detik === null ? null : Math.round(Number(r.detik) * 10) / 10,
    ];
  }));
}

// CSV 4: setiap jawaban (pemain disamarkan dengan kode), untuk analisis butir soal
export async function csvJawaban(): Promise<string> {
  const { waktuLokal } = await import("./kolaborasiService"); // dimuat saat dipakai (kolaborasiService juga memakai file ini)
  const rows = await db.select().from(js).orderBy(js.createdAt, js.id);
  const header = ["waktu", "kode_pemain", "gedung", "bentuk", "soal_id", "kata", "paket_id", "benar", "detik"];
  return buatCsv(header, rows.map((r) => [
    waktuLokal(r.createdAt), kodePemain(r.userId), LABEL_GEDUNG[r.gedung as GedungSoal], LABEL_BENTUK[r.bentuk as BentukSoal],
    r.soalId, r.kata, r.paketId, r.benar ? 1 : 0, r.detik,
  ]));
}
