// Misi harian Logos World: aturan murni (tanpa database) supaya mudah dites.
// Setiap hari (menurut zona waktu aplikasi) semua pemain mendapat tiga misi yang sama.
import { APP_TIME_ZONE } from "./timezone";
import { VISIT_PLACES } from "../../public/js/kota-tempat.js";
import { WALKERS, MERCHANTS, PRIESTS, SHEPHERD } from "../../public/js/kota-warga.js";

export type MissionKey = "BICARA" | "KUNJUNGI" | "KEGIATAN";
export type ActivityKind = "LEVEL" | "MATERI" | "JURNAL";
export type Mission = {
  key: MissionKey;
  title: string;
  hint: string;
  target: number;
  place?: string;          // hanya untuk KUNJUNGI
  activity?: ActivityKind; // hanya untuk KEGIATAN
};

export const MISSION_XP = 30;   // XP setiap misi selesai
export const MISSION_BONUS_XP = 60; // XP tambahan bila ketiga misi selesai di hari yang sama
export const BONUS_KEY = "BONUS";
export const MISSION_KEYS: MissionKey[] = ["BICARA", "KUNJUNGI", "KEGIATAN"];

// Nama semua warga yang bisa diajak bicara (dipakai server untuk menolak nama palsu)
export const TALKABLE_NAMES: ReadonlySet<string> = new Set(
  [...WALKERS, ...MERCHANTS, ...PRIESTS, SHEPHERD].map((w) => w.name),
);

// Tanggal hari ini menurut zona aplikasi, bentuk "YYYY-MM-DD"
export function missionDay(at = new Date()): string {
  return at.toLocaleDateString("en-CA", { timeZone: APP_TIME_ZONE });
}

// Angka acak yang tetap untuk teks yang sama (hash FNV-1a), supaya misi sama untuk semua pemain
function seed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const ACTIVITIES: Record<ActivityKind, { title: string; hint: string }> = {
  LEVEL: { title: "Selesaikan 1 permainan di gedung Kota", hint: "Main sampai selesai di Penjaga Gerbang, Tembok Nehemia, Lingkaran Ahli Taurat, Gulungan Rusak, atau Arena Duel." },
  MATERI: { title: "Baca 1 materi", hint: "Masuk ke bangunan materi lalu baca sampai hampir habis (paling sedikit 80%)." },
  JURNAL: { title: "Tulis 1 jurnal refleksi", hint: "Baca materi di Rumah Ibadat, lalu tulis refleksimu (minimal 50 huruf) di bagian akhir materi." },
};

// Tiga misi untuk satu hari. hasMateri = false bila belum ada materi terbit: misi baca dan misi jurnal
// (jurnal hanya bisa ditulis dari materi) diganti "selesaikan 1 permainan" supaya misi tetap bisa diselesaikan.
export function missionsForDay(day: string, hasMateri = true): Mission[] {
  const s = seed(`misi-${day}`);
  const talkTarget = 2 + (s % 2); // 2 atau 3 warga
  const place = VISIT_PLACES[(s >>> 3) % VISIT_PLACES.length]!;
  const kinds: ActivityKind[] = ["LEVEL", "MATERI", "JURNAL"];
  let activity = kinds[(s >>> 7) % kinds.length]!;
  if ((activity === "MATERI" || activity === "JURNAL") && !hasMateri) activity = "LEVEL";
  return [
    { key: "BICARA", title: `Bicara dengan ${talkTarget} warga`, hint: "Dekati warga kota lalu tekan E atau tombol Bicara. Setiap warga dihitung sekali.", target: talkTarget },
    { key: "KUNJUNGI", title: `Kunjungi ${place.name}`, hint: `${place.name} ada ${place.hint}.`, target: 1, place: place.name },
    { key: "KEGIATAN", title: ACTIVITIES[activity].title, hint: ACTIVITIES[activity].hint, target: 1, activity },
  ];
}

// Daftar nama warga yang sudah diajak bicara: tambahkan nama baru bila sah dan belum ada
export function addTalk(seen: string[], name: unknown): string[] | null {
  if (typeof name !== "string" || !TALKABLE_NAMES.has(name) || seen.includes(name)) return null;
  return [...seen, name];
}

// Pengingat misi: dikirim mulai jam ini (zona aplikasi), sekali sehari untuk pemain yang belum menyelesaikan semua misi
export const REMINDER_HOUR = 16;
export const REMINDER_KEY = "PENGINGAT"; // penanda "sudah diingatkan" di daily_missions (xp 0)

// Isi notifikasi pengingat; null bila tidak ada misi tersisa
export function reminderText(remaining: number): string | null {
  if (remaining <= 0) return null;
  const xp = remaining * MISSION_XP + MISSION_BONUS_XP;
  return `Masih ada ${remaining} misi hari ini di Logos World (+${xp} XP termasuk bonus). Selesaikan sebelum pukul 00.00 WITA, misinya berganti besok!`;
}
