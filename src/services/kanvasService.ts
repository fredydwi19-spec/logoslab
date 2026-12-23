// Studio Paket tahap 1: membaca Kanvas Rancangan sebuah paket dan Peta Cakupan Alkitab.
// Aturan murni ada di src/utils/kanvas.ts; rute dan pemeriksaan hak akses di src/routes/kanvas.ts.
import { and, asc, eq, inArray, ne } from "drizzle-orm";
import { db } from "../db/db";
import { bankSoalFtb, bankSoalQuiz, bankSoalTts, bankSoalWordSearch, paketRekan, projects, rancanganCabang, rancanganPaket, rancanganSlot, users } from "../db/schema";
import { KITAB_PB, bacaRujukan, izinKanvas, peranKanvas, tingkatUntuk, type StatusRancangan } from "../utils/kanvas";
import { peranSunting } from "../utils/suntingBersama";
import { gedungPaket } from "../utils/tempatPaket";
import { jadwalPaket, keahlianTim, saranKanvas } from "./penugasanService";

export async function rekanPaket(projectId: number) {
  return db.select({ id: users.id, name: users.name }).from(paketRekan).innerJoin(users, eq(users.id, paketRekan.userId))
    .where(eq(paketRekan.projectId, projectId)).orderBy(asc(users.name));
}

/** Paket GAME beserta peran dan izin pengguna di kanvasnya; null bila paket tidak ada, bukan GAME, atau tidak boleh dibuka. */
export async function aksesKanvas(projectId: number, user: { id: number; role: string }) {
  const [project] = await db.select({
    id: projects.id, title: projects.title, description: projects.description, type: projects.type, gameType: projects.gameType,
    status: projects.status, idPembuat: projects.idPembuat, idPakar: projects.idPakar, kota: projects.kota, gedung: projects.gedung,
  }).from(projects).where(eq(projects.id, projectId));
  if (!project || project.type !== "GAME") return null;
  const rekan = await rekanPaket(projectId);
  const [rancangan] = await db.select().from(rancanganPaket).where(eq(rancanganPaket.projectId, projectId));
  const status: StatusRancangan = rancangan?.status ?? "DRAF";
  // Mode keroyok hanya berlaku selama rancangan disetujui dan paket belum terbit
  const butuhBantuan = !!rancangan?.butuhBantuan && status === "DISETUJUI" && project.status !== "PUBLISHED";
  const peran = peranKanvas(project, user, new Set(rekan.map((r) => r.id)), butuhBantuan);
  if (!peran) return null;
  return { project, rekan, peran, rancangan: rancangan ?? null, status, butuhBantuan, izin: izinKanvas(peran, status, butuhBantuan) };
}

/** Rancangan dibuat saat pertama kali dibutuhkan (satu per paket). */
export async function pastikanRancangan(projectId: number) {
  await db.insert(rancanganPaket).ignore().values({ projectId });
}

/** Seluruh isi kanvas untuk browser. */
export async function isiKanvas(akses: NonNullable<Awaited<ReturnType<typeof aksesKanvas>>>, userId: number) {
  const { project } = akses;
  const cabang = await db.select().from(rancanganCabang).where(eq(rancanganCabang.projectId, project.id)).orderBy(asc(rancanganCabang.urutan), asc(rancanganCabang.id));
  const slot = cabang.length ? await db.select().from(rancanganSlot).where(inArray(rancanganSlot.cabangId, cabang.map((c) => c.id))).orderBy(asc(rancanganSlot.id)) : [];
  const orangIds = [...new Set([project.idPembuat, project.idPakar, akses.rancangan?.ditinjauOleh, ...slot.map((s) => s.diambilOleh)].filter((v): v is number => !!v))];
  const nama = new Map((orangIds.length ? await db.select({ id: users.id, name: users.name }).from(users).where(inArray(users.id, orangIds)) : []).map((u) => [u.id, u.name]));
  // Calon rekan: Pembuat Soal lain (bukan Pembuat utama dan bukan yang sudah menjadi rekan)
  const kandidat = akses.izin.undangRekan
    ? (await db.select({ id: users.id, name: users.name }).from(users).where(and(eq(users.role, "PEMBUAT_GAME"), ne(users.id, project.idPembuat))).orderBy(asc(users.name)))
        .filter((u) => !akses.rekan.some((r) => r.id === u.id))
    : [];
  // Draf soal hanya terlihat oleh penulisnya, Pembuat utama, Pakar, dan Ketua (rekan lain melihat status saja)
  const lihatDraf = (s: typeof slot[number]) => (akses.peran !== "REKAN" && akses.peran !== "RELAWAN") || s.diambilOleh === userId;
  return {
    project: {
      id: project.id, title: project.title, description: project.description, gameType: project.gameType, status: project.status,
      tempat: gedungPaket(project.gameType, project.kota, project.gedung), pembuat: nama.get(project.idPembuat) ?? "-", pakar: project.idPakar ? nama.get(project.idPakar) ?? "-" : null,
    },
    saya: { id: userId, peran: akses.peran },
    rancangan: {
      status: akses.status, catatan: akses.rancangan?.catatan ?? null,
      peninjau: akses.rancangan?.ditinjauOleh ? nama.get(akses.rancangan.ditinjauOleh) ?? null : null, ditinjauAt: akses.rancangan?.ditinjauAt ?? null,
    },
    izin: akses.izin,
    bantuan: { aktif: akses.butuhBantuan, sejak: akses.butuhBantuan ? akses.rancangan?.bantuanSejak ?? null : null },
    tingkat: tingkatUntuk(project.gameType),
    rekan: akses.rekan,
    kandidatRekan: kandidat,
    // Penugasan Cerdas (tahap 42): jadwal mundur untuk semua anggota; saran penulis untuk Ketua dan Pembuat utama;
    // tabel keahlian seluruh Pembuat Soal hanya untuk Ketua Tim
    jadwal: await jadwalPaket(project.id, akses.rancangan?.status ?? null),
    saran: akses.izin.lihatKeahlian ? await saranKanvas(cabang, new Set([project.idPembuat, ...akses.rekan.map((r) => r.id)])) : {},
    keahlian: akses.peran === "KETUA" ? await keahlianTim() : null,
    cabang: cabang.map((c) => ({
      id: c.id, kitab: c.kitab, pasalAwal: c.pasalAwal, pasalAkhir: c.pasalAkhir, judul: c.judul,
      slot: slot.filter((s) => s.cabangId === c.id).map((s) => ({
        id: s.id, tingkat: s.tingkat, fokus: s.fokus, status: s.status, diambilOleh: s.diambilOleh,
        namaPengambil: s.diambilOleh ? nama.get(s.diambilOleh) ?? "-" : null,
        ...(lihatDraf(s) ? { drafSoal: s.drafSoal, drafJawaban: s.drafJawaban, drafRujukan: s.drafRujukan } : {}),
      })),
    })),
  };
}

// ---------- Peta Cakupan Alkitab ----------
const CACHE_MS = 5 * 60_000;
let cacheBank: { at: number; hitung: Map<string, number> } | null = null;
export function clearCakupan() { cacheBank = null; }

/** Jumlah soal Bank per kitab + pasal, dari rujukan ayat di penjelasan soal (disimpan sebentar di memori). */
async function hitungBank(): Promise<Map<string, number>> {
  if (cacheBank && Date.now() - cacheBank.at < CACHE_MS) return cacheBank.hitung;
  const teksSoal: string[] = [];
  (await db.select({ t: bankSoalQuiz.explanation }).from(bankSoalQuiz)).forEach((r) => teksSoal.push(r.t ?? ""));
  (await db.select({ t: bankSoalTts.explanation }).from(bankSoalTts)).forEach((r) => teksSoal.push(r.t ?? ""));
  (await db.select({ t: bankSoalFtb.answers }).from(bankSoalFtb)).forEach((r) => teksSoal.push(r.t ?? ""));
  (await db.select({ t: bankSoalWordSearch.words }).from(bankSoalWordSearch)).forEach((r) => teksSoal.push(r.t ?? ""));
  const hitung = new Map<string, number>();
  for (const t of teksSoal) {
    // Satu soal dihitung sekali per pasal walau pasal itu disebut beberapa kali
    for (const k of new Set(bacaRujukan(t).map((r) => `${r.kitab}|${r.pasal}`))) hitung.set(k, (hitung.get(k) ?? 0) + 1);
  }
  cacheBank = { at: Date.now(), hitung };
  return hitung;
}

/** Peta cakupan: per kitab dan pasal, jumlah soal di Bank dan jumlah slot yang direncanakan di semua kanvas. */
export async function petaCakupan() {
  const bank = await hitungBank();
  const rencana = new Map<string, number>();
  const rows = await db.select({ kitab: rancanganCabang.kitab, awal: rancanganCabang.pasalAwal, akhir: rancanganCabang.pasalAkhir, slot: rancanganSlot.id })
    .from(rancanganCabang).innerJoin(rancanganSlot, eq(rancanganSlot.cabangId, rancanganCabang.id));
  for (const r of rows) for (let p = r.awal; p <= r.akhir; p++) rencana.set(`${r.kitab}|${p}`, (rencana.get(`${r.kitab}|${p}`) ?? 0) + 1);
  return KITAB_PB.map((k) => ({
    kitab: k.nama,
    pasal: Array.from({ length: k.pasal }, (_, i) => ({ n: bank.get(`${k.nama}|${i + 1}`) ?? 0, rencana: rencana.get(`${k.nama}|${i + 1}`) ?? 0 })),
  }));
}

/** Paket tempat seorang Pembuat Soal menjadi rekan (untuk dashboard-nya). */
export async function paketSebagaiRekan(userId: number) {
  return db.select({ id: projects.id, title: projects.title, gameType: projects.gameType, pembuat: users.name })
    .from(paketRekan).innerJoin(projects, eq(projects.id, paketRekan.projectId)).innerJoin(users, eq(users.id, projects.idPembuat))
    .where(eq(paketRekan.userId, userId)).orderBy(asc(projects.title));
}

/** Apakah pengguna diundang sebagai rekan di paket ini (Studio Paket tahap 2: boleh menulis di editor). */
export async function adalahRekan(projectId: number, userId: number) {
  const [r] = await db.select({ id: paketRekan.id }).from(paketRekan).where(and(eq(paketRekan.projectId, projectId), eq(paketRekan.userId, userId)));
  return !!r;
}

/**
 * Hak menyimpan isi Paket Soal TTS/Word Search (aturan sama dengan editor Quiz/FTB): hanya Pembuat utama atau rekan,
 * role dibaca dari database (bukan dari token), dan paket harus GAME dengan bentuk soal yang sesuai.
 */
export async function aksesMenulisPaket(projectId: number, userId: number, gameType: "CROSSWORD" | "WORD_SEARCH") {
  const [me] = await db.select({ id: users.id, role: users.role }).from(users).where(eq(users.id, userId));
  if (!me) return { status: 401, error: "Unauthorized" } as const;
  const [project] = await db.select().from(projects).where(eq(projects.id, projectId));
  if (!project) return { status: 404, error: "Project Not Found" } as const;
  if (project.type !== "GAME" || project.gameType !== gameType) return { status: 400, error: "Bentuk soal paket ini tidak sesuai." } as const;
  const peran = peranSunting(project, me, project.idPembuat !== me.id && await adalahRekan(projectId, me.id));
  if (!peran) return { status: 403, error: "Hanya Pembuat utama atau rekan paket ini yang bisa menyimpan soalnya." } as const;
  return { project, me } as const;
}
