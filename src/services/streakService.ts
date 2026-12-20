import { eq, sql } from "drizzle-orm";
import { db } from "../db/db";
import { notifications, users } from "../db/schema";
import { appUtcOffset } from "../utils/timezone";
import { hitungStreak, streakTampil, teksLiburBaru, teksLiburDipakai, type KeadaanStreak } from "../utils/streak";

// Hari beruntun (streak) pemain dan hari libur (sejak 21 Des 2026). Aktivitas = menyelesaikan permainan, materi, atau jurnal.
// Aturannya ada di src/utils/streak.ts. Database memakai UTC, jadi "hari ini" dihitung dengan mengubah jam ke zona
// aplikasi (WITA) lebih dulu (lihat ARCHITECTURE.md §07 soal waktu). CONVERT_TZ dengan angka (+08:00) tidak butuh tabel zona waktu MySQL.
const localDate = (value: unknown) => sql`DATE(CONVERT_TZ(${value}, '+00:00', ${appUtcOffset()}))`;
const today = () => localDate(sql`NOW()`);
// Selisih hari antara aktivitas terakhir dan hari ini (null = belum pernah aktif)
const jeda = () => sql<number | null>`DATEDIFF(${today()}, ${localDate(users.lastActiveAt)})`;

const keadaan = (row: { streak: number | null; hariLibur: number | null; jeda: number | null } | undefined): KeadaanStreak => ({
  streak: Number(row?.streak ?? 0),
  hariLibur: Number(row?.hariLibur ?? 0),
  jeda: row?.jeda === null || row?.jeda === undefined ? null : Number(row.jeda),
});

// Catat aktivitas hari ini. Baris pemain dikunci selama dihitung supaya dua aktivitas bersamaan tidak memakai hari libur dua kali.
export async function recordActivity(userId: number): Promise<void> {
  await db.transaction(async (tx) => {
    const [row] = await tx.select({ streak: users.currentStreak, hariLibur: users.hariLibur, jeda: jeda() })
      .from(users).where(eq(users.id, userId)).for("update");
    if (!row) return;
    const hasil = hitungStreak(keadaan(row));
    await tx.update(users).set({ currentStreak: hasil.streak, hariLibur: hasil.hariLibur, lastActiveAt: sql`NOW()` }).where(eq(users.id, userId));
    if (hasil.liburDipakai) await tx.insert(notifications).values({ userId, message: teksLiburDipakai(hasil.liburDipakai, hasil.streak, hasil.hariLibur) });
    if (hasil.liburBaru) await tx.insert(notifications).values({ userId, message: teksLiburBaru(hasil.streak, hasil.hariLibur) });
  });
}

async function bacaStreak(userId: number) {
  const [row] = await db.select({ streak: users.currentStreak, hariLibur: users.hariLibur, jeda: jeda() }).from(users).where(eq(users.id, userId));
  const k = keadaan(row);
  return { ...streakTampil(k), hariLibur: k.hariLibur };
}

// Streak yang ditampilkan: putus (0) bila hari yang bolos lebih banyak dari hari libur yang dimiliki.
export async function currentStreak(userId: number): Promise<number> {
  return (await bacaStreak(userId)).streak;
}

// Streak untuk dashboard dan kotak pribadi di halaman depan: aktif hari ini, hari libur, dan
// terlindungi (sempat bolos, tetapi hari libur akan menjaga streak bila pemain bermain hari ini).
export async function streakHariIni(userId: number): Promise<{ streak: number; aktifHariIni: boolean; terlindungi: boolean; hariLibur: number }> {
  return bacaStreak(userId);
}
