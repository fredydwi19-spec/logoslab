// Juara mingguan: setiap Senin (dicek berkala dari src/index.tsx) 3 pemain dengan XP terbanyak minggu lalu
// dicatat di weekly_champions dan mendapat notifikasi. Kunci unik (minggu, peringkat) dan (minggu, pemain)
// menjamin penetapan hanya sekali, juga bila server dijalankan ulang atau ada lebih dari satu proses.
import { and, asc, desc, eq, gte, lt, ne, sql } from "drizzle-orm";
import { db } from "../db/db";
import { notifications, users, weeklyChampions, xpLogs } from "../db/schema";
import { CHAMPION_COUNT, championText, lastWeek, weekLabelFromKey } from "../utils/weeklyChampions";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

// Tetapkan juara untuk satu minggu di dalam transaksi tx. Mengembalikan jumlah juara baru.
export async function awardChampionsFor(tx: Tx, week: ReturnType<typeof lastWeek>): Promise<number> {
  const [done] = await tx.select({ id: weeklyChampions.id }).from(weeklyChampions).where(eq(weeklyChampions.weekStart, week.key)).limit(1);
  if (done) return 0;
  const total = sql<number>`SUM(${xpLogs.amount})`;
  // Seri: yang lebih dulu mencapai jumlah itu (XP terakhirnya lebih awal) berada di atas
  const top = await tx.select({ userId: users.id, xp: total })
    .from(xpLogs).innerJoin(users, eq(users.id, xpLogs.userId))
    .where(and(eq(users.role, "USER"), ne(xpLogs.source, "AWAL"), gte(xpLogs.createdAt, week.start), lt(xpLogs.createdAt, week.end)))
    .groupBy(users.id)
    .having(sql`SUM(${xpLogs.amount}) > 0`)
    .orderBy(desc(total), asc(sql`MAX(${xpLogs.createdAt})`), asc(users.id))
    .limit(CHAMPION_COUNT);
  let awarded = 0;
  for (const [i, row] of top.entries()) {
    const xp = Number(row.xp);
    const [res] = await tx.insert(weeklyChampions).ignore().values({ weekStart: week.key, rank: i + 1, userId: row.userId, xp });
    if (res.affectedRows !== 1) continue;
    await tx.insert(notifications).values({ userId: row.userId, message: championText(i + 1, week.label, xp) });
    awarded++;
  }
  return awarded;
}

// Dijalankan berkala: tetapkan juara minggu lalu bila belum
export async function awardWeeklyChampions(now = new Date()): Promise<number> {
  const week = lastWeek(now);
  return db.transaction((tx) => awardChampionsFor(tx, week));
}

// Lencana juara milik seorang pemain, terbaru dulu (untuk Koleksi Lencana di dashboard)
export async function championBadges(userId: number) {
  const rows = await db.select({ weekStart: weeklyChampions.weekStart, rank: weeklyChampions.rank, xp: weeklyChampions.xp })
    .from(weeklyChampions).where(eq(weeklyChampions.userId, userId)).orderBy(desc(weeklyChampions.weekStart));
  return rows.map((r) => ({ rank: r.rank, xp: r.xp, weekLabel: weekLabelFromKey(r.weekStart) }));
}

// Juara minggu lalu (untuk ditampilkan di leaderboard semua pemain): nama tampilan, peringkat, XP, dan
// penanda milik pemain yang login. Tanpa id pengguna. exec = db atau transaksi (untuk uji).
export async function lastWeekChampions(userId: number, now = new Date(), exec: Pick<typeof db, "select"> = db) {
  const week = lastWeek(now);
  const rows = await exec.select({ rank: weeklyChampions.rank, xp: weeklyChampions.xp, userId: weeklyChampions.userId, name: users.name })
    .from(weeklyChampions).innerJoin(users, eq(users.id, weeklyChampions.userId))
    .where(eq(weeklyChampions.weekStart, week.key)).orderBy(asc(weeklyChampions.rank));
  return { weekLabel: week.label, champions: rows.map((r) => ({ rank: r.rank, xp: r.xp, name: r.name, me: r.userId === userId })) };
}
