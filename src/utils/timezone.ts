// Zona waktu aplikasi. Database selalu dipakai dalam UTC (lihat src/db/db.ts); zona ini hanya untuk
// menampilkan jam/tanggal dan menentukan "hari ini" (hari beruntun, grafik harian).
// Bawaan WITA (Asia/Makassar). Ubah lewat APP_TIME_ZONE di .env bila perlu.
export const APP_TIME_ZONE = process.env.APP_TIME_ZONE || "Asia/Makassar";

// Semua toLocaleString/getDate di server ikut zona aplikasi, tidak bergantung pengaturan jam komputer server
process.env.TZ = APP_TIME_ZONE;

// Selisih zona aplikasi dari UTC dalam bentuk "+08:00" (untuk CONVERT_TZ di MySQL)
export function appUtcOffset(at = new Date()): string {
  const part = new Intl.DateTimeFormat("en-US", { timeZone: APP_TIME_ZONE, timeZoneName: "longOffset" })
    .formatToParts(at).find((p) => p.type === "timeZoneName")?.value ?? "GMT";
  const match = /GMT([+-]\d{2}):?(\d{2})?/.exec(part);
  return match ? `${match[1]}:${match[2] ?? "00"}` : "+00:00";
}
