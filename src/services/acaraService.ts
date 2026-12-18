// Acara Mingguan Logos World (tahap 36): membaca acara minggu ini, mencatat paket acara yang diselesaikan pemain,
// memberi bonus XP, dan lencana acara. Aturan murni ada di src/utils/acaraMingguan.ts.
// Kemajuan dicek setiap kali jawaban soal dicatat (catatJawaban) dan saat Rumah Belajar selesai.
import { and, asc, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { db } from "../db/db";
import { acaraLencana, acaraMingguan, acaraSelesai, jawabanSoal, notifications } from "../db/schema";
import { addXp } from "./xpService";
import { APP_TIME_ZONE, appUtcOffset } from "../utils/timezone";
import { paketKota, type BentukKota, type PaketPilihan } from "../utils/paketKota";
import { paketDiGedung } from "../utils/tempatPaket";
import {
  ACARA_BONUS_XP, bacaDaftarPaket, bentukGedung, labelMinggu, lencanaAcaraText, rentangMinggu, seninDari, targetPaket, tempatAcara,
} from "../utils/acaraMingguan";

const KUNCI_BENTUK: Record<string, BentukKota> = { QUIZ: "quiz", CROSSWORD: "tts", FILL_THE_BLANK: "ftb", WORD_SEARCH: "word-search" };

export type PaketAcara = { paketId: number; judul: string; total: number; target: number };
export type Acara = {
  id: number; nama: string; tema: string; kebutuhan: string | null; minggu: string; label: string;
  kota: string | null; gedung: string; tempat: string; paket: PaketAcara[]; mulai: Date; selesai: Date;
};

/** Senin minggu ini ("YYYY-MM-DD") di zona aplikasi. */
export function seninIni(at = new Date()): string {
  return seninDari(at.toLocaleDateString("en-CA", { timeZone: APP_TIME_ZONE }))!;
}

/** Paket terbit yang dimainkan di gedung acara (pilihan untuk Ketua Tim). */
export async function paketUntukTempat(kota: string | null, gedung: string): Promise<PaketPilihan[]> {
  const kunci = KUNCI_BENTUK[bentukGedung(gedung) ?? ""];
  if (!kunci) return [];
  return (await paketKota())[kunci].filter((p) => paketDiGedung(p, kota, gedung));
}

/** Melengkapi baris acara: nama tempat, rentang waktu, dan paket yang masih terbit (paket yang ditarik tidak ikut). */
export async function lengkapiAcara(row: typeof acaraMingguan.$inferSelect): Promise<Acara> {
  const ids = bacaDaftarPaket(row.paket);
  const tersedia = await paketUntukTempat(row.kota, row.gedung);
  const paket = ids.flatMap((id) => {
    const p = tersedia.find((x) => x.paketId === id);
    return p ? [{ paketId: p.paketId, judul: p.paket, total: p.total, target: targetPaket(p.total) }] : [];
  });
  const { mulai, selesai } = rentangMinggu(row.minggu, appUtcOffset());
  return {
    id: row.id, nama: row.nama, tema: row.tema, kebutuhan: row.kebutuhan, minggu: row.minggu, label: labelMinggu(row.minggu),
    kota: row.kota, gedung: row.gedung, tempat: tempatAcara(row.kota, row.gedung), paket, mulai, selesai,
  };
}

let cache: { at: number; senin: string; acara: Acara | null } | null = null;
export function clearAcaraCache() { cache = null; }

/** Acara yang sedang berlangsung minggu ini, atau null. Disimpan sebentar di memori. */
export async function acaraAktif(): Promise<Acara | null> {
  const senin = seninIni();
  if (cache && cache.senin === senin && Date.now() - cache.at < 30_000) return cache.acara;
  const [row] = await db.select().from(acaraMingguan).where(eq(acaraMingguan.minggu, senin));
  const acara = row ? await lengkapiAcara(row) : null;
  cache = { at: Date.now(), senin, acara };
  return acara;
}

/** Semua acara (terbaru di atas) untuk dashboard tim. */
export async function daftarAcara(): Promise<Acara[]> {
  const rows = await db.select().from(acaraMingguan).orderBy(desc(acaraMingguan.minggu)).limit(60);
  return Promise.all(rows.map(lengkapiAcara));
}

/** Acara yang akan datang atau sedang berlangsung (untuk target Pembuat Soal dan Pakar). */
export async function acaraMendatang(): Promise<Acara[]> {
  const rows = await db.select().from(acaraMingguan).where(gte(acaraMingguan.minggu, seninIni())).orderBy(asc(acaraMingguan.minggu)).limit(6);
  return Promise.all(rows.map(lengkapiAcara));
}

/** Catat satu paket acara selesai: bonus XP sekali, lalu lencana bila semua paket acara sudah selesai. */
async function tandaiPaket(userId: number, acara: Acara, paket: PaketAcara) {
  await db.transaction(async (tx) => {
    const [res] = await tx.insert(acaraSelesai).ignore().values({ acaraId: acara.id, userId, paketId: paket.paketId, xp: ACARA_BONUS_XP });
    if (res.affectedRows !== 1) return;
    await addXp(tx, userId, ACARA_BONUS_XP, "GAME", `Acara ${acara.nama} · ${paket.judul}`);
    const selesai = await tx.select({ paketId: acaraSelesai.paketId }).from(acaraSelesai)
      .where(and(eq(acaraSelesai.acaraId, acara.id), eq(acaraSelesai.userId, userId)));
    const done = new Set(selesai.map((s) => s.paketId));
    if (!acara.paket.every((p) => done.has(p.paketId))) return;
    const [lencana] = await tx.insert(acaraLencana).ignore().values({ acaraId: acara.id, userId });
    if (lencana.affectedRows === 1) await tx.insert(notifications).values({ userId, message: lencanaAcaraText(acara.nama) });
  });
}

/** Dipanggil setelah jawaban soal dicatat: paket acara yang soal benarnya sudah cukup ditandai selesai. */
export async function periksaAcara(userId: number): Promise<void> {
  try {
    const acara = await acaraAktif();
    if (!acara || !acara.paket.length) return;
    const done = new Set((await db.select({ paketId: acaraSelesai.paketId }).from(acaraSelesai)
      .where(and(eq(acaraSelesai.acaraId, acara.id), eq(acaraSelesai.userId, userId)))).map((r) => r.paketId));
    const sisa = acara.paket.filter((p) => !done.has(p.paketId));
    if (!sisa.length) return;
    const rows = await db.select({ paketId: jawabanSoal.paketId, n: sql<number>`COUNT(DISTINCT ${jawabanSoal.soalId})` }).from(jawabanSoal)
      .where(and(eq(jawabanSoal.userId, userId), eq(jawabanSoal.benar, true), inArray(jawabanSoal.paketId, sisa.map((p) => p.paketId)),
        gte(jawabanSoal.createdAt, acara.mulai), lt(jawabanSoal.createdAt, acara.selesai)))
      .groupBy(jawabanSoal.paketId);
    for (const p of sisa) {
      const n = Number(rows.find((r) => r.paketId === p.paketId)?.n ?? 0);
      if (n >= p.target) await tandaiPaket(userId, acara, p);
    }
  } catch (err: any) {
    console.error("Kemajuan acara gagal diperiksa:", err?.message ?? err);
  }
}

/** Rumah Belajar (tidak tercatat di jawaban_soal): paket acara selesai bila jawaban benarnya cukup. */
export async function selesaiBelajarAcara(userId: number, paketId: number | null | undefined, benar: number): Promise<void> {
  try {
    const acara = await acaraAktif();
    const paket = acara?.paket.find((p) => p.paketId === paketId);
    if (acara && paket && benar >= paket.target) await tandaiPaket(userId, acara, paket);
  } catch (err: any) {
    console.error("Kemajuan acara gagal dicatat:", err?.message ?? err);
  }
}

/** Data acara minggu ini untuk Logos World: paket dan kemajuan pemain (null = tamu). */
export async function acaraUntukPemain(userId: number | null) {
  const acara = await acaraAktif();
  if (!acara || !acara.paket.length) return null;
  const done = userId ? new Set((await db.select({ paketId: acaraSelesai.paketId }).from(acaraSelesai)
    .where(and(eq(acaraSelesai.acaraId, acara.id), eq(acaraSelesai.userId, userId)))).map((r) => r.paketId)) : new Set<number>();
  return {
    nama: acara.nama, tema: acara.tema, label: acara.label, kota: acara.kota, gedung: acara.gedung, tempat: acara.tempat,
    selesaiMs: acara.selesai.getTime(), bonusXp: ACARA_BONUS_XP,
    paket: acara.paket.map((p) => ({ judul: p.judul, target: p.target, selesai: done.has(p.paketId) })),
  };
}

/** Lencana acara milik seorang pemain (Koleksi Lencana di dashboard). */
export async function lencanaAcaraList(userId: number) {
  return db.select({ nama: acaraMingguan.nama, minggu: acaraMingguan.minggu, createdAt: acaraLencana.createdAt })
    .from(acaraLencana).innerJoin(acaraMingguan, eq(acaraMingguan.id, acaraLencana.acaraId))
    .where(eq(acaraLencana.userId, userId)).orderBy(desc(acaraLencana.createdAt));
}

/** Jumlah pemain yang menyelesaikan paket dan mendapat lencana, per acara (dashboard Ketua). */
export async function statistikAcara(ids: number[]) {
  if (!ids.length) return new Map<number, { pemain: number; lencana: number }>();
  const pemain = await db.select({ id: acaraSelesai.acaraId, n: sql<number>`COUNT(DISTINCT ${acaraSelesai.userId})` }).from(acaraSelesai)
    .where(inArray(acaraSelesai.acaraId, ids)).groupBy(acaraSelesai.acaraId);
  const lencana = await db.select({ id: acaraLencana.acaraId, n: sql<number>`COUNT(*)` }).from(acaraLencana)
    .where(inArray(acaraLencana.acaraId, ids)).groupBy(acaraLencana.acaraId);
  return new Map(ids.map((id) => [id, {
    pemain: Number(pemain.find((r) => r.id === id)?.n ?? 0), lencana: Number(lencana.find((r) => r.id === id)?.n ?? 0),
  }]));
}
