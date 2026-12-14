// Satu-satunya cara menambah XP pemain: menambah users.total_xp sekaligus mencatat riwayatnya di xp_logs.
// Panggil di dalam transaksi yang sama dengan data penyebabnya (skor, jurnal, duel, misi).
import { eq, sql } from "drizzle-orm";
import { db } from "../db/db";
import { users, xpLogs } from "../db/schema";

export type XpSource = "GAME" | "JURNAL" | "DUEL" | "MISI";
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function addXp(tx: Tx, userId: number, amount: number, source: XpSource, label: string) {
  if (!(amount > 0)) return;
  await tx.update(users).set({ totalXp: sql`COALESCE(${users.totalXp}, 0) + ${amount}` }).where(eq(users.id, userId));
  await tx.insert(xpLogs).values({ userId, amount, source, label: label.slice(0, 255) });
}
