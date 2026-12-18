// Lencana Logos World: aturan murni (tanpa database) supaya mudah dites.
import { VISIT_PLACES } from "../../public/js/kota-tempat.js";
import { TALKABLE_NAMES } from "./dailyMissions";

export type DiscoveryKind = "WARGA" | "TEMPAT";
export type KotaBadge = "SAHABAT_WARGA" | "PEZIARAH";

// Nama sah yang bisa dicatat untuk tiap jenis (nama lain dari browser ditolak)
export const PLACE_NAMES: ReadonlySet<string> = new Set(VISIT_PLACES.map((p) => p.name));
export const DISCOVERY_NAMES: Record<DiscoveryKind, ReadonlySet<string>> = { WARGA: TALKABLE_NAMES, TEMPAT: PLACE_NAMES };

export const KOTA_BADGES: Record<KotaBadge, { kind: DiscoveryKind; title: string; detail: string }> = {
  SAHABAT_WARGA: { kind: "WARGA", title: "Sahabat Warga", detail: "bicara dengan semua warga Logos World" },
  PEZIARAH: { kind: "TEMPAT", title: "Peziarah", detail: "mengunjungi semua tempat di Logos World" },
};

export const badgeForKind = (kind: DiscoveryKind): KotaBadge => (kind === "WARGA" ? "SAHABAT_WARGA" : "PEZIARAH");

// Lencana diberikan bila semua nama sah dari jenis itu sudah tercatat
export function badgeEarned(kind: DiscoveryKind, seen: Iterable<string>): boolean {
  const names = DISCOVERY_NAMES[kind];
  let count = 0;
  for (const n of new Set(seen)) if (names.has(n)) count++;
  return count >= names.size;
}

export function kotaBadgeText(badge: KotaBadge): string {
  const b = KOTA_BADGES[badge];
  return `Selamat! Kamu sudah ${b.detail} dan mendapat lencana "${b.title}". Lihat di Koleksi Lencana dashboard-mu.`;
}
