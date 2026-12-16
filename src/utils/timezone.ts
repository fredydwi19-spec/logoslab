// Zona waktu aplikasi. Database selalu dipakai dalam UTC (lihat src/db/db.ts); zona ini hanya untuk
// menampilkan jam/tanggal dan menentukan "hari ini" (hari beruntun, grafik harian).
// Bawaan WITA (Asia/Makassar). Ubah lewat APP_TIME_ZONE di .env bila perlu.
const DEFAULT_TIME_ZONE = "Asia/Makassar";

// Nama zona yang salah ketik membuat semua fungsi tanggal error, jadi diperiksa sekali saat server menyala
function validTimeZone(name: string | undefined): string {
  if (!name) return DEFAULT_TIME_ZONE;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: name });
    return name;
  } catch {
    console.warn(`⚠️ APP_TIME_ZONE "${name}" tidak dikenal; memakai ${DEFAULT_TIME_ZONE}. Periksa file .env.`);
    return DEFAULT_TIME_ZONE;
  }
}

export const APP_TIME_ZONE = validTimeZone(process.env.APP_TIME_ZONE);

// Semua toLocaleString/getDate di server ikut zona aplikasi, tidak bergantung pengaturan jam komputer server
process.env.TZ = APP_TIME_ZONE;

// Selisih zona aplikasi dari UTC dalam bentuk "+08:00" (untuk CONVERT_TZ di MySQL)
export function appUtcOffset(at = new Date()): string {
  const part = new Intl.DateTimeFormat("en-US", { timeZone: APP_TIME_ZONE, timeZoneName: "longOffset" })
    .formatToParts(at).find((p) => p.type === "timeZoneName")?.value ?? "GMT";
  const match = /GMT([+-]\d{2}):?(\d{2})?/.exec(part);
  return match ? `${match[1]}:${match[2] ?? "00"}` : "+00:00";
}

// Awal minggu ini (Senin pukul 00.00 di zona aplikasi) sebagai waktu UTC, untuk leaderboard mingguan
export function weekStart(at = new Date()): Date {
  const today = at.toLocaleDateString("en-CA", { timeZone: APP_TIME_ZONE }); // "YYYY-MM-DD"
  const noon = new Date(`${today}T12:00:00Z`);
  const daysSinceMonday = (noon.getUTCDay() + 6) % 7;
  const monday = new Date(noon.getTime() - daysSinceMonday * 86400000).toISOString().slice(0, 10);
  return new Date(`${monday}T00:00:00${appUtcOffset(at)}`);
}

// Awal hari ini (pukul 00.00 di zona aplikasi) sebagai waktu UTC, untuk batas harian
export function dayStart(at = new Date()): Date {
  const today = at.toLocaleDateString("en-CA", { timeZone: APP_TIME_ZONE });
  return new Date(`${today}T00:00:00${appUtcOffset(at)}`);
}

// Jam saat ini (0-23) di zona aplikasi
export function appHour(at = new Date()): number {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: APP_TIME_ZONE, hour: "2-digit", hourCycle: "h23" }).format(at));
}
