import { db } from "../db/db";
import { projects, users, reviewsHistory, achievements, materiReadProgress, userScores } from "../db/schema";
import { eq, and, sql, gte } from "drizzle-orm";
import { weekStart } from "../utils/timezone";
import { TRIAL_TARGETS, targetPercent, publishedPerMonth, averageDays } from "../utils/trialTargets";

/**
 * Pantauan target uji coba (docs/PRD.md bagian 07). Semua angka dihitung dari data yang tercatat:
 * - Konten terbit: proyek berstatus PUBLISHED.
 * - Pemain terdaftar: akun role USER.
 * - Pemain aktif per minggu (Senin 00.00 WITA): pemain role USER yang menyelesaikan minimal satu level game
 *   (level_attempts.finished_at) atau membaca materi sampai tuntas (selesai atau minimal 80%), seperti misi harian.
 * - Tanggal terbit: persetujuan pertama Ketua Tim (reviews_history ACCEPT oleh KETUA_TIM).
 * - Persetujuan Pakar: ada catatan ACCEPT dari akun Pakar di reviews_history.
 */
// Hasil min()/max() kolom waktu datang sebagai teks "YYYY-MM-DD HH:MM:SS" dalam UTC (tanpa tanda zona)
function fromDbUtc(value: unknown): Date {
  if (value instanceof Date) return value;
  return new Date(String(value).replace(" ", "T") + "Z");
}

export async function getTrialTargets(now = new Date()) {
  const published = await db.select({ type: projects.type, n: sql<number>`count(*)` }).from(projects)
    .where(eq(projects.status, "PUBLISHED")).groupBy(projects.type);
  const games = Number(published.find((r) => r.type === "GAME")?.n ?? 0);
  const materi = Number(published.find((r) => r.type === "MATERI")?.n ?? 0);

  const thisWeek = weekStart(now);
  const lastWeek = new Date(thisWeek.getTime() - 7 * 86400000);
  const [players] = await db.select({
    n: sql<number>`count(*)`,
    fresh: sql<number>`sum(case when ${users.createdAt} >= ${thisWeek} then 1 else 0 end)`
  }).from(users).where(eq(users.role, "USER"));

  const activeBetween = async (from: Date, to: Date) => {
    const [rows]: any = await db.execute(sql`
      SELECT COUNT(DISTINCT t.user_id) AS n FROM (
        SELECT la.user_id FROM level_attempts la
        WHERE la.user_id IS NOT NULL AND la.finished_at >= ${from} AND la.finished_at < ${to}
        UNION
        SELECT mp.user_id FROM materi_read_progress mp
        WHERE mp.updated_at >= ${from} AND mp.updated_at < ${to}
          AND (mp.is_completed = 1 OR GREATEST(COALESCE(mp.scroll_percentage, 0), COALESCE(mp.video_watched_percentage, 0)) >= 80)
      ) t INNER JOIN users u ON u.id = t.user_id
      WHERE u.role = 'USER'`);
    return Number(rows?.[0]?.n ?? 0);
  };
  const activeThisWeek = await activeBetween(thisWeek, now);
  const activeLastWeek = await activeBetween(lastWeek, thisWeek);

  // Tanggal terbit pertama setiap proyek (persetujuan pertama Ketua Tim)
  const publishRows = await db.select({
    projectId: reviewsHistory.projectId,
    publishedAt: sql<Date>`min(${reviewsHistory.createdAt})`.mapWith(fromDbUtc),
    createdAt: projects.createdAt
  }).from(reviewsHistory)
    .innerJoin(users, eq(users.id, reviewsHistory.reviewerId))
    .innerJoin(projects, eq(projects.id, reviewsHistory.projectId))
    .where(and(eq(reviewsHistory.statusGiven, "ACCEPT"), eq(users.role, "KETUA_TIM")))
    .groupBy(reviewsHistory.projectId, projects.createdAt);
  const withDate = new Set(publishRows.map((r) => r.projectId));

  // Konten terbit yang tidak punya catatan persetujuan Pakar
  const [noPakarRows]: any = await db.execute(sql`
    SELECT p.id, p.title FROM projects p
    WHERE p.status = 'PUBLISHED' AND NOT EXISTS (
      SELECT 1 FROM reviews_history rh INNER JOIN users u ON u.id = rh.reviewer_id
      WHERE rh.project_id = p.id AND rh.status_given = 'ACCEPT' AND u.role = 'PAKAR'
    ) ORDER BY p.id DESC`);
  const noPakar = (noPakarRows ?? []) as { id: number; title: string }[];
  const [publishedIds]: any = await db.execute(sql`SELECT id FROM projects WHERE status = 'PUBLISHED'`);
  const undated = ((publishedIds ?? []) as { id: number }[]).filter((r) => !withDate.has(Number(r.id))).length;

  const totalPublished = games + materi;
  const playerCount = Number(players?.n ?? 0);
  return {
    deadlineLabel: TRIAL_TARGETS.deadlineLabel,
    published: { value: totalPublished, target: TRIAL_TARGETS.published, percent: targetPercent(totalPublished, TRIAL_TARGETS.published), games, materi },
    players: { value: playerCount, target: TRIAL_TARGETS.players, percent: targetPercent(playerCount, TRIAL_TARGETS.players), newThisWeek: Number(players?.fresh ?? 0) },
    weeklyActive: { value: activeThisWeek, target: TRIAL_TARGETS.weeklyActive, percent: targetPercent(activeThisWeek, TRIAL_TARGETS.weeklyActive), lastWeek: activeLastWeek },
    withoutPakar: { count: noPakar.length, items: noPakar.slice(0, 10).map((r) => ({ id: Number(r.id), title: String(r.title) })) },
    perMonth: publishedPerMonth(publishRows.map((r) => r.publishedAt), now),
    averageDays: averageDays(publishRows.filter((r) => r.createdAt).map((r) => ({ createdAt: r.createdAt as Date, publishedAt: r.publishedAt }))),
    averageBasis: publishRows.length,
    undated
  };
}

/**
 * Mengambil seluruh metrik KPI untuk dashboard Ketua Tim.
 * Endpoint: GET /api/dashboard/kpi-summary
 * Akses: KETUA_TIM only.
 */
export async function getDashboardKpiSummary() {
  // === TOP ROW: KPI Cards ===

  // 1. Total Proyek Berjalan (aktif dari pembuat_materi & pembuat_game, status bukan PUBLISHED/UNPUBLISHED)
  const activeStatuses = ["DRAFT", "REVIEW_PAKAR", "REVISI_PAKAR", "ACCEPTED_PAKAR", "REVIEW_KETUA", "REVISI_KETUA"];
  const activeProjectsResult = await db
    .select({ count: sql<number>`count(*)` })
    .from(projects)
    .where(
      sql`${projects.status} IN ('DRAFT','REVIEW_PAKAR','REVISI_PAKAR','ACCEPTED_PAKAR','REVIEW_KETUA','REVISI_KETUA')`
    );
  const totalActiveProjects = Number(activeProjectsResult[0]?.count ?? 0);

  // 2. Log Revisi Kritis: Proyek berstatus REVISI_PAKAR atau REVISI_KETUA yang belum direspons
  //    (revisi dikirim pakar/ketua, pembuat belum submit ulang)
  const criticalRevisionResult = await db
    .select({ count: sql<number>`count(*)` })
    .from(projects)
    .where(
      sql`${projects.status} IN ('REVISI_PAKAR','REVISI_KETUA')`
    );
  const criticalRevisionCount = Number(criticalRevisionResult[0]?.count ?? 0);

  // 3. Total Pengguna terdaftar
  const totalUsersResult = await db
    .select({ count: sql<number>`count(*)` })
    .from(users);
  const totalUsers = Number(totalUsersResult[0]?.count ?? 0);

  // 4. Live User Online (proxy: user yang punya record progress diperbarui dalam 15 menit terakhir)
  const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);
  const liveUsersResult = await db
    .select({ count: sql<number>`count(DISTINCT ${materiReadProgress.userId})` })
    .from(materiReadProgress)
    .where(gte(materiReadProgress.updatedAt, fifteenMinutesAgo));
  const liveUsers = Number(liveUsersResult[0]?.count ?? 0);

  // === MIDDLE ROW: Spider Chart 5 Sumbu ===

  // Sumbu 1: Content Velocity — rata-rata proyek diselesaikan dalam 30 hari terakhir
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const recentPublishedResult = await db
    .select({ count: sql<number>`count(*)` })
    .from(projects)
    .where(
      and(
        eq(projects.status, "PUBLISHED"),
        gte(projects.updatedAt, thirtyDaysAgo)
      )
    );
  const recentPublishedCount = Number(recentPublishedResult[0]?.count ?? 0);
  // Normalisasi ke skala 0-100: asumsi target 10 proyek/bulan = 100%
  const contentVelocityScore = Math.min(100, Math.round((recentPublishedCount / 10) * 100));

  // Sumbu 2: Expert Responsiveness — persentase proyek REVIEW_PAKAR yang direspons dalam 7 hari
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const pakarReviewedRecentlyResult = await db
    .select({ count: sql<number>`count(*)` })
    .from(reviewsHistory)
    .where(
      and(
        sql`${reviewsHistory.statusGiven} IN ('ACCEPT','REVISI')`,
        gte(reviewsHistory.createdAt, sevenDaysAgo)
      )
    );
  const pakarReviewedRecently = Number(pakarReviewedRecentlyResult[0]?.count ?? 0);
  const pendingReviewResult = await db
    .select({ count: sql<number>`count(*)` })
    .from(projects)
    .where(eq(projects.status, "REVIEW_PAKAR"));
  const pendingReview = Number(pendingReviewResult[0]?.count ?? 0);
  const totalReviewBase = pakarReviewedRecently + pendingReview;
  const expertResponsivenessScore = totalReviewBase > 0
    ? Math.min(100, Math.round((pakarReviewedRecently / totalReviewBase) * 100))
    : 100;

  // Sumbu 3: User Engagement — persentase user yang punya progress materi (isCompleted atau scrollPercentage > 50%)
  const engagedUsersResult = await db
    .select({ count: sql<number>`count(DISTINCT ${materiReadProgress.userId})` })
    .from(materiReadProgress)
    .where(
      sql`${materiReadProgress.scrollPercentage} > 50 OR ${materiReadProgress.isCompleted} = 1`
    );
  const engagedUsers = Number(engagedUsersResult[0]?.count ?? 0);
  const userEngagementScore = totalUsers > 0
    ? Math.min(100, Math.round((engagedUsers / totalUsers) * 100))
    : 0;

  // Sumbu 4: Passing Rate — persentase user yang klaim achievement GAME_SELESAI
  const achievementUsersResult = await db
    .select({ count: sql<number>`count(DISTINCT ${achievements.userId})` })
    .from(achievements)
    .where(eq(achievements.achievementType, "GAME_SELESAI"));
  const achievementUsers = Number(achievementUsersResult[0]?.count ?? 0);
  const passingRateScore = totalUsers > 0
    ? Math.min(100, Math.round((achievementUsers / totalUsers) * 100))
    : 0;

  // Sumbu 5: Category Coverage — persentase kategori teologi yang sudah punya proyek published
  const theologyCategories = [
    "Biblical Knowledge",
    "Eksegesis & Hermeneutik",
    "Biblical Theory",
    "Homiletika",
    "Apologetika",
  ];
  const publishedCategoryResult = await db
    .select({ category: projects.category })
    .from(projects)
    .where(eq(projects.status, "PUBLISHED"));
  const coveredCategories = new Set(
    publishedCategoryResult
      .flatMap(r => (r.category ? r.category.split(",").map(c => c.trim()) : []))
      .filter(c => theologyCategories.includes(c))
  );
  const categoryCoverageScore = Math.round(
    (coveredCategories.size / theologyCategories.length) * 100
  );

  // === MIDDLE ROW: Funnel Chart (konversi aktivitas user) ===
  // Stage 1: Membuka Materi (punya record di materiReadProgress)
  const openedMateriResult = await db
    .select({ count: sql<number>`count(DISTINCT ${materiReadProgress.userId})` })
    .from(materiReadProgress);
  const openedMateri = Number(openedMateriResult[0]?.count ?? 0);

  // Stage 2: Lolos Scroll Tracker (scrollPercentage >= 80 atau isCompleted)
  const passedScrollResult = await db
    .select({ count: sql<number>`count(DISTINCT ${materiReadProgress.userId})` })
    .from(materiReadProgress)
    .where(
      sql`${materiReadProgress.scrollPercentage} >= 80 OR ${materiReadProgress.isCompleted} = 1`
    );
  const passedScroll = Number(passedScrollResult[0]?.count ?? 0);

  // Stage 3: Mencoba Kuis (punya record di userScores)
  const triedQuizResult = await db
    .select({ count: sql<number>`count(DISTINCT ${userScores.userId})` })
    .from(userScores);
  const triedQuiz = Number(triedQuizResult[0]?.count ?? 0);

  // Stage 4: Klaim Achievement (punya record achievement)
  const claimedAchievementResult = await db
    .select({ count: sql<number>`count(DISTINCT ${achievements.userId})` })
    .from(achievements);
  const claimedAchievement = Number(claimedAchievementResult[0]?.count ?? 0);

  const funnelData = [
    { label: "Membuka Materi", value: openedMateri, color: "#1A237E" },
    { label: "Lolos Scroll Tracker", value: passedScroll, color: "#1565C0" },
    { label: "Mencoba Kuis", value: triedQuiz, color: "#FFC107" },
    { label: "Klaim Achievement", value: claimedAchievement, color: "#FF5722" },
  ];

  // === BOTTOM ROW: Heatmap Aktivitas 7 Hari Terakhir ===
  // Hitung jumlah aktivitas (update progress) per hari selama 7 hari terakhir
  const heatmapData: { date: string; count: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);
    dayStart.setDate(dayStart.getDate() - i);
    const dayEnd = new Date(dayStart);
    dayEnd.setHours(23, 59, 59, 999);

    const dayResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(materiReadProgress)
      .where(
        sql`${materiReadProgress.updatedAt} BETWEEN ${dayStart} AND ${dayEnd}`
      );

    heatmapData.push({
      date: dayStart.toLocaleDateString("en-CA"), // YYYY-MM-DD menurut zona aplikasi (toISOString memakai UTC = sehari lebih awal)
      count: Number(dayResult[0]?.count ?? 0),
    });
  }

  return {
    kpiCards: {
      totalActiveProjects,
      criticalRevisionCount,
      totalUsers,
      liveUsers,
    },
    spiderChart: {
      labels: [
        "Content Velocity",
        "Expert Responsiveness",
        "User Engagement",
        "Passing Rate",
        "Category Coverage",
      ],
      data: [
        contentVelocityScore,
        expertResponsivenessScore,
        userEngagementScore,
        passingRateScore,
        categoryCoverageScore,
      ],
    },
    funnelChart: funnelData,
    heatmap: heatmapData,
    trial: await getTrialTargets(),
  };
}
