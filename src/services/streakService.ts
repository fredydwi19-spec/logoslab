import { eq, sql } from "drizzle-orm";
import { db } from "../db/db";
import { users } from "../db/schema";
import { appUtcOffset } from "../utils/timezone";

// Hari beruntun (streak) pemain. Aktivitas = menyelesaikan level game, menyelesaikan materi, atau menulis jurnal.
// Database memakai UTC, jadi "hari ini" dihitung dengan mengubah jam ke zona aplikasi (WITA) lebih dulu
// (lihat ARCHITECTURE.md §07 soal waktu). CONVERT_TZ dengan angka (+08:00) tidak butuh tabel zona waktu MySQL.
const localDate = (value: unknown) => sql`DATE(CONVERT_TZ(${value}, '+00:00', ${appUtcOffset()}))`;
const today = () => localDate(sql`NOW()`);

// Catat aktivitas hari ini: aktif lagi di hari yang sama = tetap, kemarin aktif = +1, bolong = mulai dari 1.
// current_streak diisi lebih dulu dari last_active_at, jadi CASE masih membaca tanggal aktivitas sebelumnya.
export async function recordActivity(userId: number): Promise<void> {
  await db.update(users).set({
    currentStreak: sql`CASE
      WHEN ${localDate(users.lastActiveAt)} = ${today()} AND ${users.currentStreak} > 0 THEN ${users.currentStreak}
      WHEN ${localDate(users.lastActiveAt)} = ${today()} - INTERVAL 1 DAY THEN COALESCE(${users.currentStreak}, 0) + 1
      ELSE 1 END`,
    lastActiveAt: sql`NOW()`,
  }).where(eq(users.id, userId));
}

// Streak yang ditampilkan: jika kemarin dan hari ini tidak ada aktivitas, streak sudah putus (0).
export async function currentStreak(userId: number): Promise<number> {
  const [row] = await db.select({
    streak: sql<number>`CASE WHEN ${localDate(users.lastActiveAt)} >= ${today()} - INTERVAL 1 DAY THEN COALESCE(${users.currentStreak}, 0) ELSE 0 END`,
  }).from(users).where(eq(users.id, userId));
  return Number(row?.streak ?? 0);
}

// Streak untuk kotak pribadi di halaman depan, beserta apakah pemain sudah aktif hari ini
// (belum aktif = streak akan putus besok jika hari ini tidak bermain).
export async function streakHariIni(userId: number): Promise<{ streak: number; aktifHariIni: boolean }> {
  const [row] = await db.select({
    streak: sql<number>`CASE WHEN ${localDate(users.lastActiveAt)} >= ${today()} - INTERVAL 1 DAY THEN COALESCE(${users.currentStreak}, 0) ELSE 0 END`,
    aktif: sql<number>`${localDate(users.lastActiveAt)} = ${today()}`,
  }).from(users).where(eq(users.id, userId));
  const streak = Number(row?.streak ?? 0);
  return { streak, aktifHariIni: streak > 0 && Number(row?.aktif ?? 0) === 1 };
}
