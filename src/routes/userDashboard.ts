import { Elysia } from "elysia";
import { db } from "../db/db";
import { users, projects, userScores, materiReadProgress, achievements } from "../db/schema";
import { eq, and, desc, sql, inArray } from "drizzle-orm";
import { buildCatalogInfo } from "./levels";
import { currentStreak } from "../services/streakService";
import { jwt } from "@elysiajs/jwt";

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
    const completedGames = [...catalog.values()].filter(info => info.levelCount > 0 && info.passedLevels >= info.levelCount).length;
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
    const leaderboard = await db.select({
      name: users.name,
      avatarUrl: users.avatarUrl,
      totalXp: users.totalXp
    })
    .from(users)
    .where(eq(users.role, "USER"))
    .orderBy(desc(users.totalXp))
    .limit(5);

    // 7. unlockedBadges
    const unlockedBadges = await db.select({
      achievementType: achievements.achievementType,
      claimedAt: achievements.claimedAt
    })
    .from(achievements)
    .where(eq(achievements.userId, userId));

    return {
      stats: {
        totalPlayed,
        completedCount,
        totalXp,
        dailyStreak
      },
      resumeProject: resumeData || null,
      recommendedProjects,
      leaderboard,
      unlockedBadges
    };
  });
