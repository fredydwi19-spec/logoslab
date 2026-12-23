// Studio Paket tahap 4: Penugasan Cerdas. Membaca data dari database untuk aturan murni di src/utils/penugasan.ts:
// keahlian Pembuat Soal per kelompok kitab, saran penulis di Kanvas Rancangan, jadwal mundur dan pengingatnya,
// serta daftar paket yang sedang "Butuh bantuan" (mode keroyok).
import { and, asc, count, eq, inArray, ne, notInArray } from "drizzle-orm";
import { db } from "../db/db";
import {
  gameCrossword, gameFillTheBlank, gameWordSearch, notifications, paketRekan, pengingatJadwal, projects, questionBank,
  rancanganCabang, rancanganPaket, rancanganSlot, reviewsHistory, users,
} from "../db/schema";
import {
  KELOMPOK_KITAB, STATUS_AKTIF, STATUS_LOLOS, jadwalMundur, kelompokKitab, namaKelompok, penanggungTahap, rekapKeahlian,
  saranPenulis, skorKeahlian, LABEL_TAHAP, type CatatanKeahlian, type Calon, type DataPaketKeahlian,
} from "../utils/penugasan";
import { APP_TIME_ZONE } from "../utils/timezone";

// ---------- Keahlian dari data ----------
const CACHE_MS = 5 * 60_000;
let cacheKeahlian: { at: number; data: CatatanKeahlian } | null = null;
export function clearKeahlian() { cacheKeahlian = null; }

const teksJson = (json: string | null, ambil: (x: any) => unknown[]): string[] => {
  try { const arr = JSON.parse(json ?? "[]"); return Array.isArray(arr) ? arr.flatMap((x) => ambil(x).map((v) => String(v ?? ""))) : []; }
  catch { return []; }
};

/** Rekap keahlian semua penulis dari paket yang sudah lolos Pakar (disimpan sebentar di memori). */
export async function catatanKeahlian(): Promise<CatatanKeahlian> {
  if (cacheKeahlian && Date.now() - cacheKeahlian.at < CACHE_MS) return cacheKeahlian.data;
  const paket = await db.select({ id: projects.id, idPembuat: projects.idPembuat }).from(projects)
    .where(and(eq(projects.type, "GAME"), inArray(projects.status, [...STATUS_LOLOS])));
  const ids = paket.map((p) => p.id);
  const data: DataPaketKeahlian[] = [];
  if (ids.length) {
    const revisi = new Map((await db.select({ id: reviewsHistory.projectId, n: count() }).from(reviewsHistory)
      .where(and(inArray(reviewsHistory.projectId, ids), eq(reviewsHistory.statusGiven, "REVISI"))).groupBy(reviewsHistory.projectId))
      .map((r) => [r.id, Number(r.n)]));
    const teks = new Map<number, string[]>(ids.map((id) => [id, []]));
    const tambah = (id: number, t: string[]) => teks.get(id)?.push(...t);
    for (const r of await db.select({ id: questionBank.projectId, t: questionBank.explanation }).from(questionBank).where(inArray(questionBank.projectId, ids))) tambah(r.id, [r.t ?? ""]);
    for (const r of await db.select({ id: gameFillTheBlank.projectId, t: gameFillTheBlank.answers }).from(gameFillTheBlank).where(inArray(gameFillTheBlank.projectId, ids)))
      tambah(r.id, [teksJson(r.t, (x) => [x?.explanation]).join(" ")]);
    for (const r of await db.select({ id: gameCrossword.projectId, t: gameCrossword.clues }).from(gameCrossword).where(inArray(gameCrossword.projectId, ids)))
      tambah(r.id, teksJson(r.t, (x) => [`${x?.clue ?? ""} ${x?.explanation ?? ""}`]));
    for (const r of await db.select({ id: gameWordSearch.projectId, t: gameWordSearch.words }).from(gameWordSearch).where(inArray(gameWordSearch.projectId, ids)))
      tambah(r.id, teksJson(r.t, (x) => [x?.explanation]));
    for (const p of paket) data.push({ penulis: p.idPembuat, revisi: revisi.get(p.id) ?? 0, teksSoal: teks.get(p.id) ?? [] });

    // Rekan yang menulis slot di kanvas paket yang lolos ikut dihitung (rujukan = kitab dan pasal bagian Alkitab-nya)
    const slot = await db.select({ projectId: rancanganCabang.projectId, kitab: rancanganCabang.kitab, pasal: rancanganCabang.pasalAwal, oleh: rancanganSlot.diambilOleh })
      .from(rancanganSlot).innerJoin(rancanganCabang, eq(rancanganCabang.id, rancanganSlot.cabangId))
      .where(and(inArray(rancanganCabang.projectId, ids), inArray(rancanganSlot.status, ["DRAF_SIAP", "DIMASUKKAN"])));
    const pembuat = new Map(paket.map((p) => [p.id, p.idPembuat]));
    const perRekan = new Map<string, DataPaketKeahlian>();
    for (const s of slot) {
      if (!s.oleh || s.oleh === pembuat.get(s.projectId)) continue;
      const kunci = `${s.projectId}|${s.oleh}`;
      const d = perRekan.get(kunci) ?? { penulis: s.oleh, revisi: revisi.get(s.projectId) ?? 0, teksSoal: [] };
      d.teksSoal.push(`${s.kitab} ${s.pasal}`);
      perRekan.set(kunci, d);
    }
    data.push(...perRekan.values());
  }
  const hasil = rekapKeahlian(data);
  cacheKeahlian = { at: Date.now(), data: hasil };
  return hasil;
}

/** Semua Pembuat Soal beserta bebannya: paket aktif sebagai Pembuat utama + slot yang sedang diambil tapi belum ditulis. */
export async function calonPenulis(): Promise<Calon[]> {
  const orang = await db.select({ id: users.id, name: users.name }).from(users).where(eq(users.role, "PEMBUAT_GAME")).orderBy(asc(users.name));
  if (!orang.length) return [];
  const beban = new Map<number, number>();
  for (const r of await db.select({ id: projects.idPembuat, n: count() }).from(projects)
    .where(and(eq(projects.type, "GAME"), inArray(projects.status, [...STATUS_AKTIF]))).groupBy(projects.idPembuat)) beban.set(r.id, Number(r.n));
  for (const r of await db.select({ id: rancanganSlot.diambilOleh, n: count() }).from(rancanganSlot)
    .where(eq(rancanganSlot.status, "DIAMBIL")).groupBy(rancanganSlot.diambilOleh)) if (r.id) beban.set(r.id, (beban.get(r.id) ?? 0) + Number(r.n));
  return orang.map((o) => ({ ...o, beban: beban.get(o.id) ?? 0 }));
}

/** Saran penulis untuk setiap bagian Alkitab di kanvas (kunci = id bagian). diTim = sudah Pembuat utama atau rekan. */
export async function saranKanvas(cabang: { id: number; kitab: string }[], tim: Set<number>) {
  if (!cabang.length) return {};
  const [calon, catatan] = await Promise.all([calonPenulis(), catatanKeahlian()]);
  const hasil: Record<number, { kelompok: string; daftar: (ReturnType<typeof saranPenulis>[number] & { diTim: boolean })[] }> = {};
  for (const c of cabang) {
    const k = kelompokKitab(c.kitab);
    if (!k) continue;
    hasil[c.id] = { kelompok: namaKelompok(k), daftar: saranPenulis(k, calon, catatan).map((s) => ({ ...s, diTim: tim.has(s.id) })) };
  }
  return hasil;
}

/** Tabel keahlian tim untuk Ketua dan Pembuat utama: skor dan jumlah soal per kelompok kitab. */
export async function keahlianTim() {
  const [calon, catatan] = await Promise.all([calonPenulis(), catatanKeahlian()]);
  return {
    kelompok: KELOMPOK_KITAB.map((k) => ({ kunci: k.kunci, nama: k.nama, singkat: ({ INJIL: "Injil", KISAH: "Kisah", PAULUS: "Paulus", UMUM: "Umum", WAHYU: "Wahyu" } as const)[k.kunci] })),
    orang: calon.map((c) => ({
      id: c.id, name: c.name, beban: c.beban,
      nilai: Object.fromEntries(KELOMPOK_KITAB.map((k) => {
        const d = catatan.get(c.id)?.get(k.kunci);
        return [k.kunci, { soal: d?.soal ?? 0, skor: skorKeahlian(d) }];
      })),
    })),
  };
}

// ---------- Jadwal mundur ----------
const tanggal = (d: Date) => d.toLocaleDateString("id-ID", { timeZone: APP_TIME_ZONE, day: "numeric", month: "short", year: "numeric" });

async function pakaiKanvas(projectId: number) {
  const [r] = await db.select({ n: count() }).from(rancanganCabang).where(eq(rancanganCabang.projectId, projectId));
  return Number(r?.n ?? 0) > 0;
}

/** Jadwal mundur sebuah paket untuk Kanvas Rancangan; null bila paket belum punya tenggat. */
export async function jadwalPaket(projectId: number, statusRancangan: string | null, now = new Date()) {
  const [p] = await db.select({ status: projects.status, createdAt: projects.createdAt, deadline: projects.deadline }).from(projects).where(eq(projects.id, projectId));
  if (!p?.deadline) return null;
  const langkah = jadwalMundur({
    mulai: p.createdAt ?? now, tenggat: p.deadline, status: p.status, statusRancangan, pakaiKanvas: await pakaiKanvas(projectId), now,
  });
  return { tenggat: p.deadline, terbit: p.status === "PUBLISHED", langkah };
}

/**
 * Pengingat jadwal (dipanggil berkala dari index.tsx): untuk setiap Paket Soal yang belum terbit dan tahap sekarangnya
 * melewati batas, kirim pemberitahuan sekali per paket + tahap + putaran ke pemegang tahap itu dan ke Ketua Tim.
 */
export async function kirimPengingatJadwal(now = new Date()): Promise<number> {
  const paket = await db.select({
    id: projects.id, title: projects.title, status: projects.status, createdAt: projects.createdAt, deadline: projects.deadline,
    idPembuat: projects.idPembuat, idPakar: projects.idPakar,
  }).from(projects).where(and(eq(projects.type, "GAME"), notInArray(projects.status, ["PUBLISHED", "UNPUBLISHED"])));
  if (!paket.length) return 0;
  const ketua = (await db.select({ id: users.id }).from(users).where(eq(users.role, "KETUA_TIM"))).map((u) => u.id);
  const nama = new Map((await db.select({ id: users.id, name: users.name }).from(users)).map((u) => [u.id, u.name]));
  let terkirim = 0;
  for (const p of paket) {
    if (!p.deadline) continue;
    const [rancangan] = await db.select({ status: rancanganPaket.status }).from(rancanganPaket).where(eq(rancanganPaket.projectId, p.id));
    const kanvas = await pakaiKanvas(p.id);
    const statusRancangan = rancangan?.status ?? null;
    const kini = jadwalMundur({ mulai: p.createdAt ?? now, tenggat: p.deadline, status: p.status, statusRancangan, pakaiKanvas: kanvas, now })
      .find((l) => l.keadaan === "SEKARANG");
    if (!kini?.terlambat) continue;
    const [riwayat] = await db.select({ n: count() }).from(reviewsHistory).where(eq(reviewsHistory.projectId, p.id));
    const putaran = Number(riwayat?.n ?? 0);
    const rekan = (await db.select({ id: paketRekan.userId }).from(paketRekan).where(eq(paketRekan.projectId, p.id))).map((r) => r.id);
    const pemegang = penanggungTahap(kini.tahap, { idPembuat: p.idPembuat, idPakar: p.idPakar, rekan, statusRancangan });
    // Pemegang tahap (Ketua termasuk bila tahap ini dipegang Ketua) dan Ketua Tim lain sebagai pemantau
    const pemegangIds = new Set(pemegang.ketua ? [...pemegang.orang, ...ketua] : pemegang.orang);
    const namaPemegang = pemegang.orang.map((id) => nama.get(id)).filter(Boolean).join(", ") || "Ketua Tim";
    const batas = tanggal(kini.batas), tenggat = tanggal(p.deadline);
    const tahap = LABEL_TAHAP[kini.tahap];
    const penerima = [...new Set([...pemegangIds, ...ketua])].map((userId) => ({
      userId, projectId: p.id,
      message: pemegangIds.has(userId)
        ? `Jadwal paket "${p.title}": tahap "${tahap}" seharusnya selesai ${batas} (tenggat paket ${tenggat}). Kamu memegang tahap ini; lihat jadwalnya di Kanvas Rancangan.`
        : `Paket "${p.title}" tertinggal jadwal di tahap "${tahap}" (batas ${batas}, dipegang ${namaPemegang}). Buka Kanvas Rancangan untuk melihat jadwal atau tekan "Butuh bantuan".`,
    }));
    if (!penerima.length) continue;
    const ok = await db.transaction(async (tx) => {
      const [res] = await tx.insert(pengingatJadwal).ignore().values({ projectId: p.id, tahap: kini.tahap, putaran });
      if (res.affectedRows !== 1) return false; // sudah diingatkan untuk tahap dan putaran ini
      await tx.insert(notifications).values(penerima);
      return true;
    });
    if (ok) terkirim++;
  }
  return terkirim;
}

// ---------- Mode keroyok ----------
/** Paket yang sedang "Butuh bantuan" dan masih punya slot kosong, untuk dashboard Pembuat Soal di luar timnya. */
export async function paketButuhBantuan(userId: number) {
  const rows = await db.select({ id: projects.id, title: projects.title, gameType: projects.gameType, deadline: projects.deadline, idPembuat: projects.idPembuat, sejak: rancanganPaket.bantuanSejak })
    .from(rancanganPaket).innerJoin(projects, eq(projects.id, rancanganPaket.projectId))
    .where(and(eq(rancanganPaket.butuhBantuan, true), eq(rancanganPaket.status, "DISETUJUI"), ne(projects.status, "PUBLISHED"), ne(projects.idPembuat, userId)));
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const rekanSaya = new Set((await db.select({ id: paketRekan.projectId }).from(paketRekan).where(and(eq(paketRekan.userId, userId), inArray(paketRekan.projectId, ids)))).map((r) => r.id));
  const kosong = new Map((await db.select({ id: rancanganCabang.projectId, n: count() }).from(rancanganSlot)
    .innerJoin(rancanganCabang, eq(rancanganCabang.id, rancanganSlot.cabangId))
    .where(and(inArray(rancanganCabang.projectId, ids), eq(rancanganSlot.status, "KOSONG"))).groupBy(rancanganCabang.projectId)).map((r) => [r.id, Number(r.n)]));
  return rows.filter((r) => !rekanSaya.has(r.id) && (kosong.get(r.id) ?? 0) > 0)
    .map((r) => ({ id: r.id, title: r.title, gameType: r.gameType, deadline: r.deadline, kosong: kosong.get(r.id) ?? 0 }));
}
