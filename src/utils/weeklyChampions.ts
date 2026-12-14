// Juara mingguan: aturan murni (tanpa database) supaya mudah dites.
import { APP_TIME_ZONE, appUtcOffset, weekStart } from "./timezone";

export const CHAMPION_COUNT = 3;
const DAY_MS = 86400000;

// Minggu lalu (Senin 00.00 sampai Senin berikutnya 00.00 zona aplikasi) dilihat dari waktu "now"
export function lastWeek(now = new Date()) {
  const end = weekStart(now);
  const start = weekStart(new Date(end.getTime() - DAY_MS));
  return { start, end, key: weekKey(start), label: weekLabel(start) };
}

// Kunci minggu = tanggal Senin di zona aplikasi, "YYYY-MM-DD"
export function weekKey(start: Date): string {
  return start.toLocaleDateString("en-CA", { timeZone: APP_TIME_ZONE });
}

// Nama minggu untuk pemain, misalnya "7–13 Des 2026" atau "28 Des 2026 – 3 Jan 2027"
export function weekLabel(start: Date): string {
  const last = new Date(start.getTime() + 6 * DAY_MS + 12 * 3600000);
  const f = (d: Date, opts: Intl.DateTimeFormatOptions) => d.toLocaleDateString("id-ID", { ...opts, timeZone: APP_TIME_ZONE });
  if (f(start, { year: "numeric" }) !== f(last, { year: "numeric" })) {
    return `${f(start, { day: "numeric", month: "short", year: "numeric" })} – ${f(last, { day: "numeric", month: "short", year: "numeric" })}`;
  }
  if (f(start, { month: "short" }) !== f(last, { month: "short" })) {
    return `${f(start, { day: "numeric", month: "short" })} – ${f(last, { day: "numeric", month: "short", year: "numeric" })}`;
  }
  return `${f(start, { day: "numeric" })}–${f(last, { day: "numeric", month: "short", year: "numeric" })}`;
}

// Nama minggu dari kuncinya ("YYYY-MM-DD" hari Senin)
export function weekLabelFromKey(key: string): string {
  return weekLabel(new Date(`${key}T00:00:00${appUtcOffset()}`));
}

// Isi notifikasi untuk juara
export function championText(rank: number, label: string, xp: number): string {
  return `Selamat! Kamu Juara ${rank} minggu lalu (${label}) dengan +${xp} XP. Lencana "Juara Minggu" sudah ada di Koleksi Lencana dashboard-mu. Pertahankan minggu ini!`;
}
