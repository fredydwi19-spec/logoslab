// Kotak pribadi pemain di halaman depan: XP, streak, misi hari ini, dan gedung Kota yang terakhir dimainkan.
// Hanya membaca data milik pemain yang sedang login (userId dari token, bukan dari alamat).
import { and, eq, max, or } from "drizzle-orm";
import { db } from "../db/db";
import { gerbangAttempts, kotaGameResults, quizDuels, tembokRounds, users } from "../db/schema";
import { getMissions } from "./dailyMissionService";
import { streakHariIni } from "./streakService";
import { pilihGedungTerakhir, type GedungTerakhir } from "../utils/ringkasanPemain";

export type RingkasanPemain = {
  xp: number;
  streak: number;
  aktifHariIni: boolean;
  terlindungi: boolean;
  hariLibur: number;
  misiSelesai: number;
  misiTotal: number;
  terakhir: GedungTerakhir | null;
};

const ambilWaktu = (rows: { t: Date | null }[]) => rows[0]?.t ?? null;

export async function ringkasanPemain(userId: number): Promise<RingkasanPemain> {
  const [[user], streak, misi, gerbang, tembok, alim, lantai, duel] = await Promise.all([
    db.select({ xp: users.totalXp }).from(users).where(eq(users.id, userId)),
    streakHariIni(userId),
    getMissions(userId),
    db.select({ t: max(gerbangAttempts.createdAt) }).from(gerbangAttempts).where(eq(gerbangAttempts.userId, userId)),
    db.select({ t: max(tembokRounds.createdAt) }).from(tembokRounds).where(eq(tembokRounds.userId, userId)),
    db.select({ t: max(kotaGameResults.createdAt) }).from(kotaGameResults).where(and(eq(kotaGameResults.userId, userId), eq(kotaGameResults.game, "GULUNGAN"))),
    db.select({ t: max(kotaGameResults.createdAt) }).from(kotaGameResults).where(and(eq(kotaGameResults.userId, userId), eq(kotaGameResults.game, "LANTAI"))),
    db.select({ t: max(quizDuels.createdAt) }).from(quizDuels).where(or(eq(quizDuels.challengerId, userId), eq(quizDuels.opponentId, userId))),
  ]);
  const missions = misi.state.missions;
  return {
    xp: Number(user?.xp ?? 0),
    streak: streak.streak,
    aktifHariIni: streak.aktifHariIni,
    terlindungi: streak.terlindungi,
    hariLibur: streak.hariLibur,
    misiSelesai: missions.filter((m) => m.done).length,
    misiTotal: missions.length,
    terakhir: pilihGedungTerakhir({
      GERBANG: ambilWaktu(gerbang), TEMBOK: ambilWaktu(tembok), ALIM: ambilWaktu(alim), LANTAI: ambilWaktu(lantai), DUEL: ambilWaktu(duel),
    }),
  };
}
