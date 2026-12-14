import { Elysia } from "elysia";
import { db } from "../db/db";
import { users, projects, userScores, materiReadProgress, achievements, xpLogs } from "../db/schema";
import { eq, and, desc, sql, inArray } from "drizzle-orm";
import { buildCatalogInfo } from "./levels";
import { currentStreak } from "../services/streakService";
import { getMissions } from "../services/dailyMissionService";
import { weekStart } from "../utils/timezone";
import { championBadges, lastWeekChampions } from "../services/weeklyChampionService";
import { awardGameBadge } from "../services/badgeService";
import { kotaBadgeList } from "../services/kotaBadgeService";
import { jwt } from "@elysiajs/jwt";

const XP_PAGE = 10; // jumlah baris riwayat XP per halaman

// Riwayat XP pemain, terbaru dulu; baris AWAL (XP sebelum riwayat dicatat) selalu paling bawah.
// offset = jumlah baris yang sudah tampil.
async function xpHistoryPage(userId: number, offset: number) {
  const rows = await db.select({ id: xpLogs.id, amount: xpLogs.amount, source: xpLogs.source, label: xpLogs.label, createdAt: xpLogs.createdAt })
    .from(xpLogs).where(eq(xpLogs.userId, userId))
    .orderBy(sql`${xpLogs.source} = 'AWAL'`, desc(xpLogs.createdAt), desc(xpLogs.id))
    .limit(XP_PAGE + 1).offset(offset);
  return { items: rows.slice(0, XP_PAGE), hasMore: rows.length > XP_PAGE };
}

async function userIdFrom(jwt: any, cookie: any): Promise<number | null> {
  const value = cookie.auth?.value;
  if (!value) return null;
  const payload: any = await jwt.verify(value as string);
  return payload ? Number(payload.id) : null;
}

export const userDashboardRoutes = new Elysia({ prefix: "/api/user" })
  .use(
    jwt({
      name: "jwt",
      secret: process.env.JWT_SECRET!,
    })
  )
  .get("/dashboard", async ({ jwt, cookie }) => {
    const auth = cookie.auth;
    if (!auth?.value) {
      return new Response("Unauthorized", { status: 401 });
    }
    const payload: any = await jwt.verify(auth.value as string);
    if (!payload) {
      return new Response("Unauthorized", { status: 401 });
    }
    
    const userId = Number(payload.id);

    // 0. Misi harian Kota Logos. Dimuat paling awal: kegiatan belajar yang sudah dilakukan hari ini
    //    langsung dicatat (dan XP-nya masuk) sebelum Total XP dan riwayat XP dihitung di bawah.
    const missions = await getMissions(userId).catch((err) => {
      console.error("Misi harian gagal dimuat:", err);
      return null;
    });

    // 1. totalPlayed
    const [scoresCount] = await db.select({ count: sql<number>`count(*)` }).from(userScores).where(eq(userScores.userId, userId));
    const [materiCount] = await db.select({ count: sql<number>`count(*)` }).from(materiReadProgress).where(eq(materiReadProgress.userId, userId));
    const totalPlayed = Number(scoresCount?.count ?? 0) + Number(materiCount?.count ?? 0);

    // 2. completedCount = game yang semua level terbitnya sudah lulus (sama dengan label "Selesai" di katalog)
    //    + materi yang selesai dibaca. Bukan jumlah lencana pencapaian.
    const playedGameIds = (await db.selectDistinct({ projectId: userScores.projectId }).from(userScores).where(eq(userScores.userId, userId))).map(r => r.projectId);
    const playedGames = playedGameIds.length
      ? await db.select().from(projects).where(and(inArray(projects.id, playedGameIds), eq(projects.type, "GAME"), eq(projects.status, "PUBLISHED")))
      : [];
    const catalog = await buildCatalogInfo(playedGames, userId);
    const completedGameIds = [...catalog.entries()].filter(([, info]) => info.levelCount > 0 && info.passedLevels >= info.levelCount).map(([id]) => id);
    const completedGames = completedGameIds.length;
    // Lencana Tamat Game untuk game yang sudah lulus semua levelnya (juga yang lulus sebelum lencana ini ada)
    const missingBadge = playedGames.filter(g => completedGameIds.includes(g.id));
    if (missingBadge.length) {
      const owned = new Set((await db.select({ projectId: achievements.projectId }).from(achievements)
        .where(and(eq(achievements.userId, userId), eq(achievements.achievementType, "GAME_SELESAI")))).map(r => r.projectId));
      for (const game of missingBadge.filter(g => !owned.has(g.id))) {
        await awardGameBadge(userId, game).catch((err) => console.error("Lencana Tamat Game gagal:", err));
      }
    }
    const [completedMateri] = await db.select({ count: sql<number>`count(*)` }).from(materiReadProgress)
      .where(and(eq(materiReadProgress.userId, userId), eq(materiReadProgress.isCompleted, true)));
    const completedCount = completedGames + Number(completedMateri?.count ?? 0);

    // 3. totalXp & dailyStreak
    const [userData] = await db.select({ totalXp: users.totalXp }).from(users).where(eq(users.id, userId));
    const totalXp = userData?.totalXp || 0;
    const dailyStreak = await currentStreak(userId);

    // 4. resumeProject
    const [resumeData] = await db.select({
      projectId: materiReadProgress.projectId,
      scrollPercentage: materiReadProgress.scrollPercentage,
      videoWatchedPercentage: materiReadProgress.videoWatchedPercentage,
      title: projects.title,
      type: projects.type
    })
    .from(materiReadProgress)
    .innerJoin(projects, eq(materiReadProgress.projectId, projects.id))
    .where(and(eq(materiReadProgress.userId, userId), eq(materiReadProgress.isCompleted, false)))
    .orderBy(desc(materiReadProgress.updatedAt))
    .limit(1);

    // 5. recommendedProjects
    const recommendedProjects = await db.select({
      id: projects.id,
      title: projects.title,
      type: projects.type,
      category: projects.category,
      thumbnailUrl: projects.thumbnailUrl
    })
    .from(projects)
    .where(eq(projects.status, "PUBLISHED"))
    .limit(4);

    // 6. leaderboard (hanya pemain, bukan akun tim)
    const leaderboardRows = await db.select({
      id: users.id,
      name: users.name,
      avatarUrl: users.avatarUrl,
      totalXp: users.totalXp
    })
    .from(users)
    .where(eq(users.role, "USER"))
    .orderBy(desc(users.totalXp))
    .limit(5);
    const leaderboard = leaderboardRows.map(({ id, ...r }) => ({ ...r, me: id === userId }));

    // 6b. leaderboard minggu ini: XP dari riwayat sejak Senin 00.00 WITA (baris AWAL tidak dihitung)
    const since = weekStart();
    const weekXp = sql<number>`SUM(${xpLogs.amount})`;
    const weeklyRows = await db.select({ userId: users.id, name: users.name, avatarUrl: users.avatarUrl, totalXp: weekXp })
      .from(xpLogs)
      .innerJoin(users, eq(xpLogs.userId, users.id))
      .where(and(eq(users.role, "USER"), sql`${xpLogs.createdAt} >= ${since}`, sql`${xpLogs.source} <> 'AWAL'`))
      .groupBy(users.id, users.name, users.avatarUrl)
      .orderBy(desc(weekXp), users.id)
      .limit(5);
    const weeklyLeaderboard = weeklyRows.map((r) => ({ name: r.name, avatarUrl: r.avatarUrl, totalXp: Number(r.totalXp), me: r.userId === userId }));
    // Posisi pemain sendiri minggu ini (juga bila di luar 5 besar)
    const [mine] = await db.select({ xp: weekXp }).from(xpLogs)
      .where(and(eq(xpLogs.userId, userId), sql`${xpLogs.createdAt} >= ${since}`, sql`${xpLogs.source} <> 'AWAL'`));
    const myWeekXp = Number(mine?.xp ?? 0);
    let myWeekRank: number | null = null;
    if (myWeekXp > 0) {
      const [ahead]: any = await db.execute(sql`
        SELECT COUNT(*) AS n FROM (
          SELECT x.user_id FROM xp_logs x INNER JOIN users u ON u.id = x.user_id
          WHERE u.role = 'USER' AND x.created_at >= ${since} AND x.source <> 'AWAL'
          GROUP BY x.user_id HAVING SUM(x.amount) > ${myWeekXp}
        ) t`);
      myWeekRank = Number(ahead?.[0]?.n ?? 0) + 1;
    }

    // 7. unlockedBadges (terbaru dulu) beserta judul materi/game-nya untuk nama lencana yang ramah
    const unlockedBadges = await db.select({
      id: achievements.id,
      achievementType: achievements.achievementType,
      projectTitle: projects.title,
      claimedAt: achievements.claimedAt
    })
    .from(achievements)
    .leftJoin(projects, eq(projects.id, achievements.projectId))
    .where(eq(achievements.userId, userId))
    .orderBy(desc(achievements.claimedAt), desc(achievements.id));

    // 8. Riwayat XP: jumlah per sumber + 10 baris terbaru
    const xpBySource = await db.select({ source: xpLogs.source, total: sql<number>`SUM(${xpLogs.amount})` })
      .from(xpLogs).where(eq(xpLogs.userId, userId)).groupBy(xpLogs.source);
    const xpHistory = {
      bySource: xpBySource.map((r) => ({ source: r.source, total: Number(r.total) }))
        .sort((a, b) => Number(a.source === "AWAL") - Number(b.source === "AWAL") || b.total - a.total),
      ...(await xpHistoryPage(userId, 0)),
    };

    return {
      missions: missions ? { ...missions.state, finished: missions.finished } : null,
      xpHistory,
      stats: {
        totalPlayed,
        completedCount,
        totalXp,
        dailyStreak
      },
      resumeProject: resumeData || null,
      recommendedProjects,
      leaderboard,
      weeklyLeaderboard,
      // sinceLabel dibuat di server supaya mengikuti zona aplikasi (WITA), bukan zona perangkat pemain
      myWeek: { xp: myWeekXp, rank: myWeekRank, sinceLabel: since.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "short" }) },
      unlockedBadges,
      championBadges: await championBadges(userId),
      lastWeek: await lastWeekChampions(userId),
      kotaBadges: await kotaBadgeList(userId)
    };
  })
  // Halaman berikutnya riwayat XP (tombol "Tampilkan lebih banyak"); hanya riwayat milik pemain yang login
  .get("/xp-history", async ({ jwt, cookie, query }) => {
    const userId = await userIdFrom(jwt, cookie);
    if (!userId) return new Response("Unauthorized", { status: 401 });
    const offset = Math.min(10000, Math.max(0, Math.floor(Number((query as any).offset) || 0)));
    return xpHistoryPage(userId, offset);
  });
