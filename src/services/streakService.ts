import { eq, sql } from "drizzle-orm";
import { db } from "../db/db";
import { users } from "../db/schema";

// Hari beruntun (streak) pemain. Aktivitas = menyelesaikan level game, menyelesaikan materi, atau menulis jurnal.
// Tanggal dihitung di MySQL (CURDATE/NOW) agar sama dengan jam server (lihat ARCHITECTURE.md §07 soal waktu).

// Catat aktivitas hari ini: aktif lagi di hari yang sama = tetap, kemarin aktif = +1, bolong = mulai dari 1.
// current_streak diisi lebih dulu dari last_active_at, jadi CASE masih membaca tanggal aktivitas sebelumnya.
export async function recordActivity(userId: number): Promise<void> {
  await db.update(users).set({
    currentStreak: sql`CASE
      WHEN DATE(${users.lastActiveAt}) = CURDATE() AND ${users.currentStreak} > 0 THEN ${users.currentStreak}
      WHEN DATE(${users.lastActiveAt}) = CURDATE() - INTERVAL 1 DAY THEN COALESCE(${users.currentStreak}, 0) + 1
      ELSE 1 END`,
    lastActiveAt: sql`NOW()`,
  }).where(eq(users.id, userId));
}

// Streak yang ditampilkan: jika kemarin dan hari ini tidak ada aktivitas, streak sudah putus (0).
export async function currentStreak(userId: number): Promise<number> {
  const [row] = await db.select({
    streak: sql<number>`CASE WHEN DATE(${users.lastActiveAt}) >= CURDATE() - INTERVAL 1 DAY THEN COALESCE(${users.currentStreak}, 0) ELSE 0 END`,
  }).from(users).where(eq(users.id, userId));
  return Number(row?.streak ?? 0);
}
