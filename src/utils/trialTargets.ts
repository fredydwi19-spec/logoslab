// Target uji coba (docs/PRD.md bagian 07 "Ukuran Keberhasilan"), dipantau Ketua Tim di dashboard.
// Fungsi di sini tidak menyentuh database supaya mudah dites.
import { APP_TIME_ZONE } from "./timezone";

export const TRIAL_TARGETS = {
  published: 10,     // Paket Soal dan materi berstatus PUBLISHED (lewat alur review), tanpa paket awal dari soal Bank lama
  players: 100,      // akun Pengguna (role USER) terdaftar
  weeklyActive: 30,  // pemain yang menyelesaikan minimal satu permainan di gedung Kota atau satu materi dalam seminggu
  deadlineLabel: "Februari 2027" // awal semester genap 2027
};

// Persen kemajuan menuju target (0-100, dibulatkan)
export function targetPercent(value: number, target: number): number {
  if (target <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((value / target) * 100)));
}

// Kunci bulan "YYYY-MM" menurut zona aplikasi
export function monthKey(at: Date): string {
  return at.toLocaleDateString("en-CA", { timeZone: APP_TIME_ZONE }).slice(0, 7);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
export function monthLabel(key: string): string {
  const [year, month] = key.split("-").map(Number);
  return `${MONTHS[(month ?? 1) - 1]} ${year}`;
}

// Jumlah proyek terbit per bulan untuk `count` bulan terakhir (termasuk bulan ini), dari yang terlama
export function publishedPerMonth(publishDates: Date[], now: Date, count = 6): { key: string; label: string; count: number }[] {
  const keys: string[] = [];
  const [year, month] = monthKey(now).split("-").map(Number) as [number, number];
  for (let i = count - 1; i >= 0; i--) {
    const total = year * 12 + (month - 1) - i;
    keys.push(`${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`);
  }
  const counts = new Map(keys.map((k) => [k, 0]));
  publishDates.forEach((d) => { const k = monthKey(d); if (counts.has(k)) counts.set(k, counts.get(k)! + 1); });
  return keys.map((key) => ({ key, label: monthLabel(key), count: counts.get(key)! }));
}

// Rata-rata hari dari dibuat sampai pertama kali terbit (1 angka di belakang koma); null jika belum ada data
export function averageDays(pairs: { createdAt: Date; publishedAt: Date }[]): number | null {
  const spans = pairs.map((p) => (p.publishedAt.getTime() - p.createdAt.getTime()) / 86400000).filter((d) => d >= 0);
  if (!spans.length) return null;
  return Math.round((spans.reduce((a, b) => a + b, 0) / spans.length) * 10) / 10;
}
