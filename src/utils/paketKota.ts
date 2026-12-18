// Paket Soal terbit untuk gedung Kota Logos: daftar paket per bentuk soal (pilihan "Main per tema") dan
// keterangan sumber soal ("Disusun oleh … · Ditinjau oleh …"). Dibaca dari tabel Bank Soal (paket_id,
// created_by, reviewed_by) yang diisi src/utils/paketBank.ts saat paket terbit. Disimpan sebentar di memori;
// clearPaketKota() dipanggil saat paket terbit/ditarik/dihapus.
import { db } from "../db/db";
import { bankSoalQuiz, bankSoalFtb, bankSoalTts, bankSoalWordSearch, projects, users } from "../db/schema";
import { and, eq, inArray, isNotNull } from "drizzle-orm";

export type Sumber = { paketId: number; paket: string; penyusun: string; peninjau: string };
export type PaketPilihan = Sumber & { total: number; counts: Record<string, number> };
export type BentukKota = "quiz" | "ftb" | "tts" | "word-search";

const TABLES = { quiz: bankSoalQuiz, ftb: bankSoalFtb, tts: bankSoalTts, "word-search": bankSoalWordSearch } as const;
const CACHE_MS = 60_000;
let cache: { at: number; value: Record<BentukKota, PaketPilihan[]>; byId: Map<number, Sumber> } | null = null;

export function clearPaketKota() { cache = null; }

async function load() {
  const rows: { bentuk: BentukKota; paketId: number; createdBy: number | null; reviewedBy: number | null; difficulty: string }[] = [];
  for (const bentuk of Object.keys(TABLES) as BentukKota[]) {
    const t = TABLES[bentuk];
    const list = await db.select({ paketId: t.paketId, createdBy: t.createdBy, reviewedBy: t.reviewedBy, difficulty: t.difficulty }).from(t).where(isNotNull(t.paketId));
    list.forEach((r) => rows.push({ bentuk, paketId: r.paketId!, createdBy: r.createdBy, reviewedBy: r.reviewedBy, difficulty: r.difficulty }));
  }
  const paketIds = [...new Set(rows.map((r) => r.paketId))];
  const userIds = [...new Set(rows.flatMap((r) => [r.createdBy, r.reviewedBy]).filter((v): v is number => !!v))];
  const titles = new Map((paketIds.length ? await db.select({ id: projects.id, title: projects.title }).from(projects).where(inArray(projects.id, paketIds)) : []).map((p) => [p.id, p.title]));
  const names = new Map((userIds.length ? await db.select({ id: users.id, name: users.name }).from(users).where(inArray(users.id, userIds)) : []).map((u) => [u.id, u.name]));

  const byId = new Map<number, Sumber>();
  const value: Record<BentukKota, PaketPilihan[]> = { quiz: [], ftb: [], tts: [], "word-search": [] };
  for (const r of rows) {
    if (!titles.has(r.paketId)) continue;
    let item = value[r.bentuk].find((p) => p.paketId === r.paketId);
    if (!item) {
      const sumber: Sumber = { paketId: r.paketId, paket: titles.get(r.paketId)!, penyusun: names.get(r.createdBy ?? 0) ?? "-", peninjau: names.get(r.reviewedBy ?? 0) ?? "-" };
      byId.set(r.paketId, sumber);
      item = { ...sumber, total: 0, counts: {} };
      value[r.bentuk].push(item);
    }
    item.total++;
    item.counts[r.difficulty] = (item.counts[r.difficulty] ?? 0) + 1;
  }
  // Paket terbaru di atas (id proyek lebih besar = dibuat lebih baru)
  for (const list of Object.values(value)) list.sort((a, b) => b.paketId - a.paketId);
  return { value, byId };
}

async function get() {
  if (!cache || Date.now() - cache.at > CACHE_MS) cache = { at: Date.now(), ...(await load()) };
  return cache;
}

/** Daftar paket terbit per bentuk soal, untuk pilihan "Main per tema" di gedung. */
export async function paketKota() { return (await get()).value; }

/** Keterangan sumber satu soal Bank: null untuk soal lama (tanpa paket). */
export async function sumberOf(paketId: number | null | undefined): Promise<Sumber | null> {
  if (!paketId) return null;
  return (await get()).byId.get(paketId) ?? null;
}

export type PaketDesa = { quiz: PaketPilihan | null; tts: PaketPilihan | null };

/**
 * Paket Soal terbit untuk gedung satu kota sekitar Yerusalem (projects.kota): Quiz untuk Rumah Belajar dan TTS untuk
 * lingkaran diskusi. Bila ada beberapa paket terbit untuk kota yang sama, yang terbaru dipakai. Null = belum ada yang terbit.
 */
export async function paketDesa(kota: string): Promise<PaketDesa> {
  const rows = await db.select({ id: projects.id }).from(projects)
    .where(and(eq(projects.kota, kota), eq(projects.status, "PUBLISHED"), eq(projects.type, "GAME")));
  const ids = new Set(rows.map((r) => r.id));
  const list = await paketKota();
  return { quiz: list.quiz.find((p) => ids.has(p.paketId)) ?? null, tts: list.tts.find((p) => ids.has(p.paketId)) ?? null };
}
