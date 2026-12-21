// Penjelajahan dan lencana Logos World. Nama warga/tempat dicek dengan daftar sah di src/utils/kotaBadges.ts;
// kunci unik di tabel menjamin setiap nama dan setiap lencana hanya tercatat sekali.
import { and, eq, sql } from "drizzle-orm";
import { db } from "../db/db";
import { gerbangAttempts, koleksiPotongan, kotaBadges, kotaDiscoveries, notifications } from "../db/schema";
import { ringkasKoleksi } from "../utils/koleksi";
import { GATE_KEYS } from "../utils/gerbang";
import { DISCOVERY_NAMES, badgeEarned, badgeForKind, kotaBadgeText, type DiscoveryKind, type KotaBadge } from "../utils/kotaBadges";

export type KotaProgress = { warga: Set<string>; tempat: Set<string>; badges: Set<KotaBadge> };

export async function loadKotaProgress(userId: number): Promise<KotaProgress> {
  const rows = await db.select({ kind: kotaDiscoveries.kind, name: kotaDiscoveries.name }).from(kotaDiscoveries).where(eq(kotaDiscoveries.userId, userId));
  const badges = await db.select({ badge: kotaBadges.badge }).from(kotaBadges).where(eq(kotaBadges.userId, userId));
  return {
    warga: new Set(rows.filter((r) => r.kind === "WARGA").map((r) => r.name)),
    tempat: new Set(rows.filter((r) => r.kind === "TEMPAT").map((r) => r.name)),
    badges: new Set(badges.map((b) => b.badge)),
  };
}

// Ringkasan untuk browser: jumlah tercatat, total, dan lencana yang sudah didapat
export function progressMessage(p: KotaProgress, newBadge: KotaBadge | null = null) {
  return {
    t: "kota-progress",
    warga: { n: [...p.warga].filter((n) => DISCOVERY_NAMES.WARGA.has(n)).length, total: DISCOVERY_NAMES.WARGA.size },
    tempat: { n: [...p.tempat].filter((n) => DISCOVERY_NAMES.TEMPAT.has(n)).length, total: DISCOVERY_NAMES.TEMPAT.size },
    badges: [...p.badges],
    newBadge,
  };
}

// Catat satu warga/tempat. Mengembalikan null bila nama tidak sah atau sudah tercatat;
// selain itu lencana yang baru saja didapat (atau null bila belum).
export async function recordDiscovery(userId: number, kind: DiscoveryKind, name: string, progress: KotaProgress): Promise<{ newBadge: KotaBadge | null } | null> {
  if (!DISCOVERY_NAMES[kind].has(name)) return null;
  const seen = kind === "WARGA" ? progress.warga : progress.tempat;
  if (seen.has(name)) return null;
  seen.add(name); // ditandai dulu supaya pesan beruntun tidak mencatat dua kali
  return db.transaction(async (tx) => {
    await tx.insert(kotaDiscoveries).ignore().values({ userId, kind, name });
    const all = await tx.select({ name: kotaDiscoveries.name }).from(kotaDiscoveries)
      .where(and(eq(kotaDiscoveries.userId, userId), eq(kotaDiscoveries.kind, kind)));
    all.forEach((r) => seen.add(r.name));
    const badge = badgeForKind(kind);
    if (progress.badges.has(badge) || !badgeEarned(kind, all.map((r) => r.name))) return { newBadge: null };
    const [res] = await tx.insert(kotaBadges).ignore().values({ userId, badge });
    progress.badges.add(badge);
    if (res.affectedRows !== 1) return { newBadge: null };
    await tx.insert(notifications).values({ userId, message: kotaBadgeText(badge) });
    return { newBadge: badge };
  }).catch((err) => { seen.delete(name); throw err; });
}

// Lencana Kota milik seorang pemain (untuk Koleksi Lencana di dashboard).
// "Peziarah Gerbang" tidak disimpan sendiri: didapat bila keempat gerbang sudah memberi cap (tanggal = cap terakhir).
export async function kotaBadgeList(userId: number) {
  const list: { badge: KotaBadge | "PEZIARAH_GERBANG" | "PENJAGA_GULUNGAN"; createdAt: Date | null }[] =
    await db.select({ badge: kotaBadges.badge, createdAt: kotaBadges.createdAt }).from(kotaBadges).where(eq(kotaBadges.userId, userId));
  const stamps = await db.select({ gate: gerbangAttempts.gate, at: sql<string>`MIN(${gerbangAttempts.createdAt})` }).from(gerbangAttempts)
    .where(and(eq(gerbangAttempts.userId, userId), eq(gerbangAttempts.passed, true))).groupBy(gerbangAttempts.gate);
  if (stamps.length >= GATE_KEYS.length) list.push({ badge: "PEZIARAH_GERBANG", createdAt: new Date(Math.max(...stamps.map((s) => new Date(s.at).getTime()))) });
  // "Penjaga Gulungan" juga tidak disimpan sendiri: didapat bila semua potongan Koleksi Gulungan sudah diambil (tanggal = potongan terakhir)
  const potongan = await db.select({ kunci: koleksiPotongan.kunci, at: koleksiPotongan.createdAt }).from(koleksiPotongan).where(eq(koleksiPotongan.userId, userId));
  if (ringkasKoleksi(potongan.map((p) => p.kunci)).semuaLengkap) list.push({ badge: "PENJAGA_GULUNGAN", createdAt: new Date(Math.max(...potongan.map((p) => new Date(p.at ?? 0).getTime()))) });
  return list;
}
