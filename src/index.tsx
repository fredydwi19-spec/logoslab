import { GradasiEmas } from "./views/components/OrnamenAlkitab";
import "./utils/timezone"; // zona waktu aplikasi (WITA) harus diatur paling awal
import { Elysia, t } from "elysia";
import { staticPlugin } from "@elysiajs/static";
import { jwt } from "@elysiajs/jwt";
import { userRoutes } from "./routes/users";
import { isProjectTeam } from "./utils/level";
import { sameOrigin } from "./utils/sameOrigin";
import { authRoutes } from "./routes/auth";
import { projectRoutes } from "./routes/projects";
import { wordSearchRoutes } from "./routes/word_search";
import { crosswordRoutes } from "./routes/crossword";
import { materiRoutes } from "./routes/materi";
import { aiRoutes } from "./routes/ai";
import { dashboardRoutes } from "./routes/dashboard";
import { bankSoalRoutes } from "./routes/bank_soal";
import { bankSoalUiRoutes } from "./routes/bank_soal_ui";
import { chatRoutes, projectChatRoutes } from "./routes/chat";
import { userDashboardRoutes } from "./routes/userDashboard";
import { quizDuelsRoutes } from "./routes/quizDuels";
import { journalsRoutes } from "./routes/journals";
import { sendMissionReminders } from "./services/dailyMissionService";
import { awardWeeklyChampions } from "./services/weeklyChampionService";
import { kotaLiveRoutes } from "./routes/kotaLive";
import { tanggaLiveRoutes, tanggaRoomTitle } from "./routes/tanggaLive";
import { isRoomCode } from "./utils/tangga";
import { pool } from "./db/db";
import { Layout } from "./views/layouts/Layout";
import { Navbar } from "./views/components/Navbar";
import { ProfilePage } from "./views/pages/EditProfile";
import { LandingPage } from "./views/pages/LandingPage";
import { ringkasanPemain } from "./services/ringkasanPemainService";
import { db } from "./db/db";
import { users, projects, notifications, materiContents, materialSections, materialGlossary, materialAccessLogs, materiReadProgress, bankSoalQuiz, bankSoalFtb, bankSoalTts, bankSoalWordSearch, gerbangAttempts, quizDuels, tembokRounds, kotaGameResults } from "./db/schema";
import { contohToken } from "./utils/contohSoal";
import { kinerjaPembuat, kinerjaPakar } from "./services/kolaborasiService";
import { sumberOf } from "./utils/paketKota";
import { KetuaTimDashboard } from "./views/components/KetuaTimDashboard";
import { PembuatGameDashboard } from "./views/components/PembuatGameDashboard";
import { PembuatMateriDashboard } from "./views/components/PembuatMateriDashboard";
import { PakarDashboard } from "./views/components/PakarDashboard";
import { UserDashboard } from "./views/components/UserDashboard";
import { KetuaTimAllProjects } from "./views/components/KetuaTimAllProjects";
import { MateriViewer, MateriViewerScript } from "./views/components/MateriViewer";
import { DuelHubPage } from "./views/pages/DuelHubPage";
import { MenaraPantauGame } from "./views/pages/MenaraPantauPage";
import { KotaLogosPage } from "./views/pages/KotaLogosPage";
import { isDesaKey, MAP_NAMES } from "../public/js/kota-desa.js";
import { KamusKataView } from "./views/pages/KamusKataPage";
import { kotaGameRoutes } from "./routes/kotaGames";
import { menaraPantauRoutes } from "./routes/menaraPantau";
import { kotaDesaRoutes } from "./routes/kotaDesa";
import { paketDesa } from "./utils/paketKota";
import { UserGamesPage } from "./views/pages/UserGamesPage";
import { UserMaterialsPage } from "./views/pages/UserMaterialsPage";
import { UserJournalPage } from "./views/pages/UserJournalPage";
import { eq, inArray, and, desc, sql, ne, isNotNull } from "drizzle-orm";
import { escapeHtml, FAVICON_TAGS } from "./utils/html";
import { seoRoutes } from "./routes/seo";
import { chatReportRoutes } from "./routes/chatReports";
import { masukanApiRoutes, masukanDashboardRoutes } from "./routes/masukan";
import { acaraApiRoutes, acaraDashboardRoutes } from "./routes/acara";
import { kanvasRoutes } from "./routes/kanvas";
import { suntingBersamaRoutes } from "./routes/suntingBersama";
import { ujiMainRoutes } from "./routes/ujiMain";
import { aksesUji } from "./services/ujiMainService";
import { DaftarButuhBantuan, DaftarPaketRekan } from "./views/components/KanvasRancangan";
import { paketSebagaiRekan } from "./services/kanvasService";
import { kirimPengingatJadwal, paketButuhBantuan } from "./services/penugasanService";
import { koleksiRoutes } from "./routes/koleksi";
import { TargetAcara } from "./views/components/KetuaAcara";
import { acaraMendatang, seninIni } from "./services/acaraService";
import { panduanTimRoutes } from "./routes/panduanTim";
import { akunRoutes } from "./routes/akun";
import { lupaPasswordRoutes } from "./routes/lupaPassword";
import { balasanHalamanError, inginHalaman } from "./views/pages/HalamanErrorPage";
import { sesiMasihBerlaku } from "./services/sesiService";
import { authCookieOptions } from "./utils/authCookie";

// Header keamanan untuk semua balasan (halaman, API, file statis):
// - nosniff: browser tidak menebak jenis file (file unggahan tidak dijalankan sebagai skrip)
// - SAMEORIGIN / frame-ancestors: halaman hanya boleh dimuat dalam iframe situs ini sendiri (cegah clickjacking)
// - Referrer-Policy: alamat lengkap halaman tidak dikirim ke situs lain
// - Permissions-Policy: kamera, mikrofon, dan lokasi tidak dipakai
// - HSTS hanya jika SITE_URL memakai https (browser selalu memakai HTTPS untuk situs ini)
const METODE_UBAH = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "SAMEORIGIN",
  "Content-Security-Policy": "frame-ancestors 'self'",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  ...((process.env.SITE_URL ?? "").trim().startsWith("https://")
    ? { "Strict-Transport-Security": "max-age=15552000" }
    : {}),
};

// Batas WebSocket (Logos World bersama, Menara Pantau bersama): pesan maks. 4 KB, sambungan diam 2 menit diputus
// Kerangka halaman permainan Logos World yang berdiri sendiri (latar navy, Tailwind + Alpine)
function kotaGamePage(title: string, body: string) {
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">${FAVICON_TAGS}
  <title>${escapeHtml(title)} - Logos World</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script src="/public/js/tailwind-config.js?v=3"></script>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css">
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=Poppins:wght@600;700;800;900&display=swap">
  <style>.font-poppins{font-family:Poppins,sans-serif}body{font-family:Inter,system-ui,sans-serif}</style>
  <script defer src="https://cdn.jsdelivr.net/npm/alpinejs@3.x.x/dist/cdn.min.js"></script>
</head>
<body class="bg-primary-dark font-sans antialiased h-[100dvh] flex flex-col">
  ${GradasiEmas()}
  <main class="flex-1 min-h-0">${body}</main>
</body>
</html>`;
}

// Kerangka halaman Menara Pantau (main sendiri dan ruang bersama): sama seperti halaman permainan Kota, judul tab apa adanya
function menaraPage(title: string, body: string) {
  return kotaGamePage(title, body).replace(`<title>${escapeHtml(title)} - Logos World</title>`, `<title>${escapeHtml(title)}</title>`);
}

const app = new Elysia({ websocket: { maxPayloadLength: 4096, idleTimeout: 120 } })
  .onRequest(({ request, set }) => {
    Object.assign(set.headers, SECURITY_HEADERS);
    // Pengaman CSRF pusat: setiap permintaan yang mengubah data (POST/PUT/PATCH/DELETE) wajib datang dari halaman
    // situs ini sendiri (header Origin = host situs atau SITE_URL). Lapisan tambahan di atas cookie sameSite "lax";
    // berlaku untuk semua rute, termasuk rute lama dan rute baru nanti.
    if (METODE_UBAH.has(request.method) && !sameOrigin(request)) {
      return new Response(JSON.stringify({ error: "Ditolak: permintaan tidak berasal dari situs ini." }), {
        status: 403, headers: { ...SECURITY_HEADERS, "Content-Type": "application/json; charset=utf-8" },
      });
    }
  })
  .use(staticPlugin({
    assets: "public",
    prefix: "/public"
  }))
  .use(
    jwt({
      name: "jwt",
      secret: process.env.JWT_SECRET!,
    })
  )
  // Pemeriksaan pusat tanda login (tahap 16): tanda login dari sebelum password diganti atau sebelum
  // "Keluar dari semua perangkat" dihapus dari browser. Halaman dimuat ulang sebagai tamu; API dibalas 401.
  .onBeforeHandle({ as: "global" }, async ({ jwt, cookie, request, set }) => {
    const token = cookie.auth?.value;
    if (!token) return;
    const payload = await jwt.verify(String(token));
    if (!payload || await sesiMasihBerlaku(payload as any)) return;
    cookie.auth!.remove();
    if (inginHalaman(request)) {
      const url = new URL(request.url);
      set.status = 302;
      set.headers["Location"] = url.pathname + url.search;
      return "";
    }
    set.status = 401;
    return { error: "Sesi login sudah berakhir. Silakan masuk lagi.", code: "SESI_BERAKHIR" };
  })
  .get("/", async ({ jwt, cookie: { auth } }) => {
    let user: any = null;
    if (auth?.value) {
      const payload: any = await jwt.verify(auth.value as string);
      if (payload) {
        const [userData] = await db.select().from(users).where(eq(users.id, payload.id));
        user = userData;
      }
    }

    // Materi terbit untuk halaman depan (terbaru lebih dulu). Permainan ada di gedung-gedung Kota (GEDUNG_KOTA).
    const publicMaterials = await db.select().from(projects)
      .where(and(eq(projects.status, "PUBLISHED"), eq(projects.type, "MATERI")))
      .orderBy(desc(projects.id)).limit(4);

    // Statistik halaman depan: semua angka diambil dari database (permainan yang selesai di gedung Kota)
    const [playerRow] = await db.select({ total: sql<number>`count(*)` }).from(users).where(eq(users.role, "USER"));
    const count = async (table: any, where?: any) => Number((await db.select({ n: sql<number>`count(*)` }).from(table).where(where))[0]?.n ?? 0);
    const playsByType = [
      { gameType: "QUIZ", total: await count(gerbangAttempts) + await count(quizDuels) + await count(quizDuels, isNotNull(quizDuels.opponentId)) },
      { gameType: "FILL_THE_BLANK", total: await count(tembokRounds) },
      { gameType: "CROSSWORD", total: await count(kotaGameResults, eq(kotaGameResults.game, "GULUNGAN")) },
      { gameType: "WORD_SEARCH", total: await count(kotaGameResults, eq(kotaGameResults.game, "LANTAI")) },
    ].filter((r) => r.total > 0).sort((a, b) => b.total - a.total);
    const stats = {
      players: Number(playerRow?.total ?? 0),
      plays: playsByType.reduce((sum, r) => sum + r.total, 0),
      soalBank: await count(bankSoalQuiz) + await count(bankSoalFtb) + await count(bankSoalTts) + await count(bankSoalWordSearch),
      paketTerbit: await count(projects, and(eq(projects.type, "GAME"), eq(projects.status, "PUBLISHED"))),
    };

    // Contoh soal di hero: satu soal Quiz Mudah acak dari Bank Soal, tanpa kunci jawaban (dicek lewat /api/kota/contoh/jawab)
    const [demoQuestion] = await db.select().from(bankSoalQuiz).where(eq(bankSoalQuiz.difficulty, "MUDAH")).orderBy(sql`RAND()`).limit(1);
    const demo = demoQuestion
      ? {
          id: demoQuestion.id, token: contohToken(demoQuestion.id), sumber: await sumberOf(demoQuestion.paketId),
          question: { question: demoQuestion.question, optionA: demoQuestion.optionA, optionB: demoQuestion.optionB, optionC: demoQuestion.optionC, optionD: demoQuestion.optionD },
        }
      : null;

    // Kotak pribadi untuk pemain yang sudah login (XP, streak, misi, gedung terakhir)
    const pemain = user?.role === "USER" ? await ringkasanPemain(user.id) : null;

    const html = LandingPage({ materials: publicMaterials, user, stats, demo, pemain });
    
    return new Response(html, {
      headers: { "Content-Type": "text/html; charset=utf-8" }
    });
  })
  .onError(({ code, error, set, request }) => {
    if (code === 'NOT_FOUND') {
      set.status = 404;
      // Dibuka di browser: halaman "tidak ditemukan"; API dan file tetap JSON
      if (inginHalaman(request)) return balasanHalamanError(404);
      return {
        status: 404,
        error: "Resource not found",
        code: "NOT_FOUND"
      };
    }

    // Detail error hanya dicatat di log server; browser hanya menerima pesan umum
    // agar isi kode, query, dan lokasi file tidak bocor (OWASP: mode produksi).
    // Penolakan biasa (data salah 422/400, belum login 401, akses ditolak 403) cukup satu baris;
    // rincian lengkap hanya untuk error server sungguhan (500).
    const where = `${request.method} ${new URL(request.url).pathname}`;
    if (code === 'VALIDATION' || code === 'PARSE') {
      set.status = code === 'VALIDATION' ? 422 : 400;
      console.warn(`[Ditolak ${set.status}] ${where}`);
      return {
        status: set.status,
        error: "Data yang dikirim tidak lengkap atau tidak sesuai.",
        code: code
      };
    }
    // Route yang sudah mengatur status 4xx lalu melempar error (contoh: 401 di materi.ts)
    // tetap memakai status itu, bukan 500.
    const presetStatus = Number(set.status);
    if (presetStatus === 401 || presetStatus === 403) {
      console.warn(`[Ditolak ${presetStatus}] ${where}`);
      return {
        status: presetStatus,
        error: presetStatus === 401 ? "Silakan login terlebih dahulu." : "Akses ditolak.",
        code: presetStatus === 401 ? "UNAUTHORIZED" : "FORBIDDEN"
      };
    }
    console.error(`[Error ${code}] ${where}:`, error);
    set.status = 500;
    if (inginHalaman(request)) return balasanHalamanError(500);
    return {
      status: 500,
      error: "Terjadi kesalahan di server. Silakan coba lagi.",
      code: "INTERNAL_ERROR"
    };
  })
  .use(userRoutes)
  .use(authRoutes)
  .use(projectRoutes)
  .use(wordSearchRoutes)
  .use(crosswordRoutes)
  .use(materiRoutes)
  .use(aiRoutes)
  .use(bankSoalRoutes)
  .use(bankSoalUiRoutes)
  .use(dashboardRoutes)
  .use(chatRoutes)
  .use(projectChatRoutes)
  .use(userDashboardRoutes)
  .use(quizDuelsRoutes)
  .use(journalsRoutes)
  .use(kotaGameRoutes)
  .use(menaraPantauRoutes)
  .use(kotaDesaRoutes)
  .use(kotaLiveRoutes)
  .use(tanggaLiveRoutes)
  .use(seoRoutes)
  .use(chatReportRoutes)
  .use(masukanApiRoutes)
  .use(masukanDashboardRoutes)
  // Acara Mingguan (API) dan Kanvas Rancangan digabung dalam satu .use supaya rantai tipe Elysia tidak terlalu panjang
  .use(new Elysia().use(acaraApiRoutes).use(kanvasRoutes).use(suntingBersamaRoutes).use(ujiMainRoutes))
  .use(koleksiRoutes)
  .use(acaraDashboardRoutes)
  .use(panduanTimRoutes)
  .use(akunRoutes)
  .use(lupaPasswordRoutes)
  .group("/dashboard", (app) =>
    app
      .onBeforeHandle(async ({ jwt, cookie, set, request }) => {
        // Belum masuk: buka jendela Masuk, lalu kembali ke halaman dashboard yang tadi dibuka (tahap 20)
        const url = new URL(request.url);
        const keMasuk = () => Response.redirect("/?auth=masuk&kembali=" + encodeURIComponent(url.pathname + url.search), 302);
        const auth = cookie.auth;
        if (!auth?.value) {
          return keMasuk();
        }
        const payload = await jwt.verify(auth.value as string);
        if (!payload) {
          return keMasuk();
        }

        // Security: Prevent browser back to dashboard after logout
        set.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, proxy-revalidate";
        set.headers["Pragma"] = "no-cache";
        set.headers["Expires"] = "0";
      })
      .derive(async ({ jwt, cookie }) => {
        const auth = cookie.auth;
        const payload = auth?.value ? await jwt.verify(auth.value as string) : null;
        return { user: payload ? { ...payload } : null };
      })
      // Alamat lama: halaman Pengaturan Profil kini di /profile (lengkap dengan kerangka dashboard)
      .get("/profil", ({ set }) => {
        set.status = 302;
        set.headers["Location"] = "/profile";
        return "";
      })
      .get("/duels", async ({ user }) => {
        if (!user) return Response.redirect("/", 302);
        
        const username = ((user as any).name || (user as any).username) as string;
        const userRole = (user as any).role as string;
        const userId = Number((user as any).id);
        const userNotifications = await db.select().from(notifications).where(eq(notifications.userId, userId)).orderBy(desc(notifications.createdAt));
        
        const htmlResponse = Layout({
          title: "Arena Duel",
          username,
          role: userRole,
          children: DuelHubPage(),
          notifications: userNotifications,
          currentPage: "Arena Duel",
          email: (user as any).email,
          avatarUrl: (user as any).avatarUrl || (user as any).profilePicture
        });

        return new Response(htmlResponse, {
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate"
          }
        });
      })
      .get("/journal", async ({ user }) => {
        if (!user) return Response.redirect("/", 302);
        
        const username = ((user as any).name || (user as any).username) as string;
        const userRole = (user as any).role as string;
        const userId = Number((user as any).id);
        const userNotifications = await db.select().from(notifications).where(eq(notifications.userId, userId)).orderBy(desc(notifications.createdAt));

        const htmlResponse = Layout({
          title: "Jurnal Saya",
          username,
          role: userRole,
          children: UserJournalPage(),
          notifications: userNotifications,
          currentPage: "Jurnal Saya",
          email: (user as any).email,
          avatarUrl: (user as any).avatarUrl || (user as any).profilePicture
        });

        return new Response(htmlResponse, {
          headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" }
        });
      })
      .get("/games", async ({ user }) => {
        if (!user) return Response.redirect("/", 302);
        
        const username = ((user as any).name || (user as any).username) as string;
        const userRole = (user as any).role as string;
        const userId = Number((user as any).id);
        const userNotifications = await db.select().from(notifications).where(eq(notifications.userId, userId)).orderBy(desc(notifications.createdAt));
        
        const htmlResponse = Layout({
          title: "Gedung Permainan",
          username,
          role: userRole,
          children: UserGamesPage(),
          notifications: userNotifications,
          currentPage: "Gedung Permainan",
          email: (user as any).email,
          avatarUrl: (user as any).avatarUrl || (user as any).profilePicture
        });

        return new Response(htmlResponse, {
          headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" }
        });
      })
      .get("/materials", async ({ user }) => {
        if (!user) return Response.redirect("/", 302);
        
        const username = ((user as any).name || (user as any).username) as string;
        const userRole = (user as any).role as string;
        const userId = Number((user as any).id);
        const userNotifications = await db.select().from(notifications).where(eq(notifications.userId, userId)).orderBy(desc(notifications.createdAt));
        
        const materials = await db.select().from(projects).where(and(eq(projects.status, "PUBLISHED"), eq(projects.type, "MATERI")));

        const htmlResponse = Layout({
          title: "Materi Belajar",
          username,
          role: userRole,
          children: UserMaterialsPage({ materials }),
          notifications: userNotifications,
          currentPage: "Materi Belajar",
          email: (user as any).email,
          avatarUrl: (user as any).avatarUrl || (user as any).profilePicture
        });

        return new Response(htmlResponse, {
          headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" }
        });
      })
      .get("/projects", async ({ user }) => {
        if (!user || (user as any).role !== "KETUA_TIM") {
          return Response.redirect("/", 302);
        }
        
        const username = ((user as any).name || (user as any).username) as string;
        const projectSelectFields = {
          id: projects.id,
          title: projects.title,
          description: projects.description,
          instructions: projects.instructions,
          gameType: projects.gameType,
          materiType: projects.materiType,
          type: projects.type,
          status: projects.status,
          publishedLevelCount: projects.publishedLevelCount,
          levelReviewStatus: projects.levelReviewStatus,
          kota: projects.kota,
          gedung: projects.gedung,
          revisionCount: projects.revisionCount,
          deadline: projects.deadline,
          idPembuat: projects.idPembuat,
          idPakar: projects.idPakar,
          createdAt: projects.createdAt,
          updatedAt: projects.updatedAt
        };

        const allProjectsData = await db.select(projectSelectFields).from(projects);
        console.log("LOG KETUA TIM - JUMLAH PROYEK DITEMUKAN:", allProjectsData.length);
        const pembuatGamesData = await db.select().from(users).where(eq(users.role, "PEMBUAT_GAME"));
        const pembuatMaterisData = await db.select().from(users).where(eq(users.role, "PEMBUAT_MATERI"));
        // Akun sistem Logos AI (peran PAKAR) tidak bisa mereview, jadi tidak ditawarkan sebagai PIC Pakar
        const pakarData = await db.select().from(users).where(and(eq(users.role, "PAKAR"), ne(users.username, "logos_ai")));
        
        const dashboardContent = KetuaTimAllProjects({ allProjects: allProjectsData, pembuatGames: pembuatGamesData, pembuatMateris: pembuatMaterisData, pakars: pakarData });
        const userId = Number((user as any).id);
        const userNotifications = await db.select().from(notifications).where(eq(notifications.userId, userId)).orderBy(desc(notifications.createdAt));

        const htmlResponse = Layout({
          title: "Semua Proyek",
          username,
          role: "KETUA_TIM",
          children: dashboardContent,
          notifications: userNotifications,
          currentPage: "Manajemen Proyek Game — Ketua Tim",
          email: (user as any).email,
          avatarUrl: (user as any).avatarUrl || (user as any).profilePicture
        });

        return new Response(htmlResponse, {
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate"
          }
        });
      })
      .get("/:role", async ({ params, user }) => {
        if (!user || !(user as any).role) return "Unauthorized";

        const userRole = (user as any).role as string;
        const username = ((user as any).name || (user as any).username) as string;
        const userId = Number((user as any).id);
        const rolePath = userRole.toLowerCase().split('_')[0];

        if (params.role !== rolePath) {
          return Response.redirect(`/dashboard/${rolePath}`);
        }

        let allProjectsData: any[] = [];
        let pembuatGamesData: any[] = [];
        let pembuatMaterisData: any[] = [];
        let pakarData: any[] = [];
        let myProjectsData: any[] = [];
        let publishedProjectsData: any[] = [];
        let allUsersData: any[] = [];
        let analyticsData: any = null;

        const projectSelectFields = {
          id: projects.id,
          title: projects.title,
          description: projects.description,
          instructions: projects.instructions,
          gameType: projects.gameType,
          materiType: projects.materiType,
          type: projects.type,
          status: projects.status,
          publishedLevelCount: projects.publishedLevelCount,
          levelReviewStatus: projects.levelReviewStatus,
          kota: projects.kota,
          gedung: projects.gedung,
          revisionCount: projects.revisionCount,
          deadline: projects.deadline,
          idPembuat: projects.idPembuat,
          idPakar: projects.idPakar,
          createdAt: projects.createdAt,
          updatedAt: projects.updatedAt
        };

        if (userRole === "KETUA_TIM") {
          allProjectsData = await db.select(projectSelectFields).from(projects);
          pembuatGamesData = await db.select().from(users).where(eq(users.role, "PEMBUAT_GAME"));
          pembuatMaterisData = await db.select().from(users).where(eq(users.role, "PEMBUAT_MATERI"));
          pakarData = await db.select().from(users).where(eq(users.role, "PAKAR"));
        } else if (userRole === "PEMBUAT_GAME" || userRole === "PEMBUAT_MATERI") {
          myProjectsData = await db.select(projectSelectFields).from(projects).where(
            eq(projects.idPembuat, userId)
          );
          // Menulis Bersama (Studio Paket tahap 2): paket tempat Pembuat Soal diundang sebagai rekan ikut tampil, ditandai sebagaiRekan
          if (userRole === "PEMBUAT_GAME") {
            const idRekan = (await paketSebagaiRekan(userId)).map((p) => p.id);
            if (idRekan.length) {
              const paketRekanData = await db.select(projectSelectFields).from(projects).where(inArray(projects.id, idRekan));
              myProjectsData = [...myProjectsData, ...paketRekanData.map((p) => ({ ...p, sebagaiRekan: true }))];
            }
          }
          // Semua Proyek Saya: hanya yang sudah PUBLISHED oleh Ketua Tim
          publishedProjectsData = await db.select(projectSelectFields).from(projects).where(
            and(eq(projects.idPembuat, userId), eq(projects.status, "PUBLISHED"))
          );
          allUsersData = await db.select({ id: users.id, name: users.name, role: users.role }).from(users);
          
          if (userRole === "PEMBUAT_GAME") {
            const allPublishedGames = await db.select({ count: sql<number>`count(*)` }).from(projects).where(and(eq(projects.type, "GAME"), eq(projects.status, "PUBLISHED")));
            const allPublishedMaterials = await db.select({ count: sql<number>`count(*)` }).from(projects).where(and(eq(projects.type, "MATERI"), eq(projects.status, "PUBLISHED")));
            
            // Angka kinerja dari riwayat review (src/services/kolaborasiService.ts)
            const kinerja = await kinerjaPembuat(userId, "GAME");
            analyticsData = {
              globalStats: {
                totalPublishedGames: allPublishedGames[0]?.count || 0,
                totalPublishedMaterials: allPublishedMaterials[0]?.count || 0,
                myPublishedGames: kinerja.terbit
              },
              creatorKpi: {
                totalAssignedGames: kinerja.total,
                activeGamesCount: kinerja.aktif,
                avgCompletionTimeFormatted: kinerja.avgCompletionTimeFormatted,
                avgRevisionCount: kinerja.avgRevisionCount,
                speedRankedProjects: kinerja.speedRanked
              },
              soalSaya: kinerja.soal,
              soalTeratas: kinerja.soalTeratas
            };
          } else if (userRole === "PEMBUAT_MATERI") {
            const allPublishedGames = await db.select({ count: sql<number>`count(*)` }).from(projects).where(and(eq(projects.type, "GAME"), eq(projects.status, "PUBLISHED")));
            const allPublishedMaterials = await db.select({ count: sql<number>`count(*)` }).from(projects).where(and(eq(projects.type, "MATERI"), eq(projects.status, "PUBLISHED")));
            
            // Angka kinerja dari riwayat review (src/services/kolaborasiService.ts)
            const kinerja = await kinerjaPembuat(userId, "MATERI");

            const topAccessedRes = await db.select({ 
              title: projects.title, 
              accessCount: sql<number>`count(${materialAccessLogs.id})` 
            }).from(materialAccessLogs)
              .innerJoin(projects, eq(materialAccessLogs.projectId, projects.id))
              .where(eq(projects.idPembuat, userId))
              .groupBy(projects.id)
              .orderBy(desc(sql`count(${materialAccessLogs.id})`))
              .limit(5);

            analyticsData = {
              globalStats: {
                totalPublishedGames: allPublishedGames[0]?.count || 0,
                totalPublishedMaterials: allPublishedMaterials[0]?.count || 0,
                myPublishedMaterials: kinerja.terbit
              },
              creatorKpi: {
                totalAssignedMaterials: kinerja.total,
                activeMaterialsCount: kinerja.aktif,
                avgCompletionTimeFormatted: kinerja.avgCompletionTimeFormatted,
                avgRevisionCount: kinerja.avgRevisionCount,
                speedRankedMaterials: kinerja.speedRanked
              },
              popularityStats: {
                topAccessedMaterials: topAccessedRes
              }
            };
          }

        } else if (userRole === "PAKAR") {
          myProjectsData = await db.select(projectSelectFields).from(projects).where(
            eq(projects.idPakar, userId)
          );
          // Semua Proyek Saya: hanya yang sudah PUBLISHED oleh Ketua Tim dan pernah di-review pakar ini
          publishedProjectsData = await db.select(projectSelectFields).from(projects).where(
            and(eq(projects.idPakar, userId), eq(projects.status, "PUBLISHED"))
          );
          allUsersData = await db.select({ id: users.id, name: users.name, role: users.role }).from(users);

          const pakarProjects = await db.select().from(projects).where(eq(projects.idPakar, userId));
          // Paket/materi yang sedang menunggu keputusan Pakar ini (bukan yang sedang direvisi Pembuat)
          const pendingReviewsCount = pakarProjects.filter(p => p.status === "REVIEW_PAKAR").length;
          const completedReviewsCount = pakarProjects.filter(p => !["DRAFT", "REVIEW_PAKAR", "REVISI_PAKAR"].includes(p.status)).length;
          const approvedCount = pakarProjects.filter(p => ["ACCEPTED_PAKAR", "REVIEW_KETUA", "REVISI_KETUA", "PUBLISHED"].includes(p.status)).length;
          const approvalRatePercentage = pakarProjects.length > 0 ? Math.round((approvedCount / pakarProjects.length) * 100) : 0;

          // Lama review dan revisi dari riwayat review (src/services/kolaborasiService.ts)
          const kinerja = await kinerjaPakar(userId);

          const allPublishedGames = await db.select({ count: sql<number>`count(*)` }).from(projects).where(and(eq(projects.type, "GAME"), eq(projects.status, "PUBLISHED")));
          const allPublishedMaterials = await db.select({ count: sql<number>`count(*)` }).from(projects).where(and(eq(projects.type, "MATERI"), eq(projects.status, "PUBLISHED")));

          const topAccessedRes = await db.select({ 
            title: projects.title, 
            accessCount: sql<number>`count(${materialAccessLogs.id})` 
          }).from(materialAccessLogs)
            .innerJoin(projects, eq(materialAccessLogs.projectId, projects.id))
            .where(eq(projects.idPakar, userId))
            .groupBy(projects.id)
            .orderBy(desc(sql`count(${materialAccessLogs.id})`))
            .limit(5);

          analyticsData = {
            globalMetrics: {
              totalPublishedGames: allPublishedGames[0]?.count || 0,
              totalPublishedMaterials: allPublishedMaterials[0]?.count || 0
            },
            reviewerKpi: {
              totalAssignedReviews: pakarProjects.length,
              pendingReviewsCount,
              completedReviewsCount,
              avgReviewTimeFormatted: kinerja.avgReviewTimeFormatted,
              avgRevisionPerProject: kinerja.avgRevisionPerProject,
              approvalRatePercentage,
              speedRankedReviews: kinerja.speedRanked
            },
            soalDitinjau: kinerja.soal,
            soalTeratas: kinerja.soalTeratas,
            popularityMetrics: {
              topAccessedMaterials: topAccessedRes
            }
          };

        } else if (userRole === "USER") {
          allProjectsData = await db.select(projectSelectFields).from(projects).where(eq(projects.status, "PUBLISHED"));
        }


        // Acara Mingguan: target paket untuk Pembuat Soal dan Pakar
        const acaraHtml = userRole === "PEMBUAT_GAME" || userRole === "PAKAR" ? TargetAcara(await acaraMendatang(), seninIni()) : "";
        // Kanvas Rancangan: paket tempat Pembuat Soal diundang sebagai rekan
        const rekanHtml = userRole === "PEMBUAT_GAME" ? DaftarPaketRekan(await paketSebagaiRekan(userId)) : "";
        // Penugasan Cerdas (mode keroyok): paket yang sedang butuh bantuan dan masih punya slot kosong
        const bantuanHtml = userRole === "PEMBUAT_GAME" ? DaftarButuhBantuan(await paketButuhBantuan(userId)) : "";

        const renderContent = () => {
          switch (userRole) {
            case "KETUA_TIM":
              return KetuaTimDashboard();

            case "PEMBUAT_GAME":
              return PembuatGameDashboard({ myProjects: myProjectsData, publishedProjects: publishedProjectsData, allUsers: allUsersData, analytics: analyticsData, acaraHtml: [bantuanHtml, rekanHtml, acaraHtml].filter(Boolean).join('<div class="h-6"></div>') });


            case "PEMBUAT_MATERI":
              return PembuatMateriDashboard({ myProjects: myProjectsData, publishedProjects: publishedProjectsData, allUsers: allUsersData, analytics: analyticsData });

            case "PAKAR":
              return PakarDashboard({ myProjects: myProjectsData, publishedProjects: publishedProjectsData, allUsers: allUsersData, analytics: analyticsData, acaraHtml });


            case "USER":
              return UserDashboard({ username });

            default:
              return '<div class="p-8 text-center text-slate-500">Halaman Dashboard belum dikonfigurasi.</div>';
          }
        };

        const dashboardContent = renderContent();

        // Derive currentPage label for the AI widget from role
        const pageContextMap: Record<string, string> = {
          KETUA_TIM: 'Manajemen Proyek Game — Ketua Tim',
          PEMBUAT_GAME: 'Proyek Saya — Pembuat Soal',
          PEMBUAT_MATERI: 'Workspace Konten — Pembuat Materi',
          PAKAR: 'Review Proyek — Pakar',
          USER: 'Dashboard Member',
        };
        const aiCurrentPage = pageContextMap[userRole] || "Dashboard";

        const userNotifications = await db.select().from(notifications).where(eq(notifications.userId, userId)).orderBy(desc(notifications.createdAt));

        const htmlResponse = Layout({
          title: "Dashboard",
          username,
          role: userRole,
          children: dashboardContent,
          notifications: userNotifications,
          currentPage: aiCurrentPage,
          email: (user as any).email,
          avatarUrl: (user as any).avatarUrl || (user as any).profilePicture
        });

        return new Response(htmlResponse, {
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate"
          }
        });
      })
  )
  .post("/profile/update", async ({ body, cookie, jwt }) => {
    const auth = cookie.auth;
    if (!auth?.value) return new Response("Unauthorized", { status: 401 });
    const payload: any = await jwt.verify(auth.value as string);
    if (!payload) return new Response("Unauthorized", { status: 401 });
    
    const { name, profile_picture } = body as any;
    let avatarUrl = payload.avatarUrl;
    
    if (profile_picture && profile_picture.size > 0) {
      // Hanya gambar JPG/PNG/WebP maksimal 2 MB; nama file dibuat ulang agar tidak bisa menyisipkan file berbahaya
      const allowedTypes: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
      const extension = allowedTypes[profile_picture.type];
      if (!extension) {
        return new Response(JSON.stringify({ error: "Foto profil harus berformat JPG, PNG, atau WebP." }), { status: 400 });
      }
      if (profile_picture.size > 2 * 1024 * 1024) {
        return new Response(JSON.stringify({ error: "Ukuran foto profil maksimal 2 MB." }), { status: 400 });
      }
      const fileName = `avatar-${payload.id}-${Date.now()}.${extension}`;
      const path = `./public/uploads/avatars/${fileName}`;
      await Bun.write(path, profile_picture);
      avatarUrl = `/public/uploads/avatars/${fileName}`;
    }
    
    await db.update(users)
      .set({ 
        name, 
        ...(avatarUrl !== payload.avatarUrl ? { avatarUrl } : {})
      })
      .where(eq(users.id, payload.id));
      
    const newToken = await jwt.sign({ ...payload, name, avatarUrl });
    // Atribut cookie sama dengan saat login (httpOnly, sameSite, secure)
    cookie.auth!.set(authCookieOptions(newToken));
      
    return { success: true };
  })
  .get("/materi/:id", async ({ params, jwt, cookie, set }) => {
    // Auth check
    const auth = cookie.auth;
    let user = null;
    if (auth?.value) {
      const payload = await jwt.verify(auth.value as string);
      if (payload) user = payload;
    }

    // Fetch project and contents
    const projectId = Number(params.id);
    const [project] = await db.select().from(projects).where(eq(projects.id, projectId));
    if (!project || project.type !== "MATERI") {
      return balasanHalamanError(404, "Materi ini tidak ada atau belum diterbitkan. Cari materi lain di Rumah Ibadat, Logos World.");
    }
    // Materi yang belum terbit hanya boleh dibuka akun tim (peran dicek dari database); pemain dan tamu mendapat 404
    if (project.status !== "PUBLISHED") {
      // Materi draf hanya untuk tim materi itu (Ketua Tim, Pembuat, Pakar-nya), sama dengan API isi materi;
      // role dibaca dari database
      const [viewer] = user ? await db.select({ id: users.id, role: users.role }).from(users).where(eq(users.id, Number((user as any).id))) : [];
      if (!viewer || !isProjectTeam(viewer, project)) {
        return balasanHalamanError(404, "Materi ini tidak ada atau belum diterbitkan. Cari materi lain di Rumah Ibadat, Logos World.");
      }
    }
    const contents = await db.select().from(materiContents).where(eq(materiContents.projectId, projectId)).orderBy(materiContents.sortOrder);

    // Fetch sections and glossary for MANUAL materi
    const sections = project.materiType === 'MANUAL'
      ? await db.select().from(materialSections).where(eq(materialSections.projectId, projectId)).orderBy(materialSections.sortOrder)
      : [];
    const glossary = project.materiType === 'MANUAL'
      ? await db.select().from(materialGlossary).where(eq(materialGlossary.projectId, projectId))
      : [];

    // Attach sections and glossary to project object for Alpine
    const projectWithSections = { ...project, materialSections: sections, materialGlossary: glossary };

    const pageHtml = `
      <!DOCTYPE html>
      <html lang="id">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">${FAVICON_TAGS}
        <title>${escapeHtml(project.title)} - Logos Lab</title>
        <script src="https://cdn.tailwindcss.com"></script>
        <script src="/public/js/tailwind-config.js?v=3"></script>
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css">
        <script defer src="https://cdn.jsdelivr.net/npm/alpinejs@3.x.x/dist/cdn.min.js"></script>
      </head>
      <body class="bg-page font-sans antialiased h-screen flex flex-col">
        <!-- Bilah atas: logo ke beranda di kiri, tombol masuk/profil di kanan -->
        <div class="bg-white border-b border-primary-soft px-4 md:px-6 py-2 flex items-center justify-between gap-3 shrink-0">
          <a href="/" class="flex items-center gap-2 font-black text-primary text-lg"><img src="/public/assets/logo.png" alt="" class="h-8 w-8">Logos LAB</a>
          ${Navbar({ user })}
        </div>
        <main class="flex-1 overflow-hidden">
          ${MateriViewer({ projectVar: 'activeMateri', contentVar: 'materiContents' })}
        </main>
        
        <script>
          window.activeMateri = ${JSON.stringify({ ...project, materialSections: sections, materialGlossary: glossary }).replace(/</g, '\\u003c')};
          window.materiContents = ${JSON.stringify(contents).replace(/</g, '\\u003c')};
        </script>
        ${MateriViewerScript()}
      </body>
      </html>
    `;

    return new Response(pageHtml, {
      headers: { "Content-Type": "text/html; charset=utf-8" }
    });
  })
  // Halaman main per proyek dihapus (17 Des 2026): semua permainan ada di gedung-gedung Logos World
  .get("/play/:id", ({ set }) => {
    set.status = 302;
    set.headers["Location"] = "/kota";
    return "";
  })
  // Logos World: dunia 3D untuk menjelajah dan masuk ke game/materi yang sudah terbit. Terbuka untuk semua;
  // aturan masuk (misalnya wajib login untuk Menara Pantau) tetap dicek di halaman game masing-masing.
  .get("/kota", async ({ jwt, cookie }) => {
    const payload = cookie.auth?.value ? await jwt.verify(cookie.auth.value as string) : null;
    let playerName = "Tamu";
    let userId: number | null = null;
    let panduanSelesai = false; // panduan pemain baru sudah pernah dilihat (users.has_onboarded)
    if (payload) {
      const [me] = await db.select({ id: users.id, name: users.name, panduan: users.hasOnboarded }).from(users).where(eq(users.id, Number((payload as any).id)));
      if (me) { userId = me.id; playerName = me.name || playerName; panduanSelesai = !!me.panduan; }
    }
    // Materi terbit = gulungan di Rumah Ibadat. Gedung permainan mengambil soal sendiri dari Bank Soal (/api/kota/*).
    const published = await db.select().from(projects).where(and(eq(projects.status, "PUBLISHED"), eq(projects.type, "MATERI"))).orderBy(projects.id);
    // Kemajuan baca pemain per materi (hanya jika login)
    const readRows = userId
      ? await db.select().from(materiReadProgress).where(eq(materiReadProgress.userId, userId))
      : [];
    const places = published.map((p) => {
      const rows = readRows.filter((r) => r.projectId === p.id);
      const done = rows.some((r) => r.isCompleted);
      const percent = done ? 100 : Math.max(0, ...rows.map((r) => Math.max(r.scrollPercentage ?? 0, r.videoWatchedPercentage ?? 0)));
      return { id: p.id, title: p.title, kind: "MATERI", progress: userId ? { done: done ? 1 : 0, total: 1, percent } : null };
    });
    return new Response(KotaLogosPage({ places, playerName, loggedIn: userId !== null, panduanSelesai }), { headers: { "Content-Type": "text/html; charset=utf-8" } });
  })
  // TTS kini dimainkan langsung di Kota (Lingkaran Ahli Taurat, public/js/kota-alim.js); alamat lama diarahkan ke Kota
  .get("/kota/gulungan", ({ set }) => {
    set.status = 302;
    set.headers["Location"] = "/kota";
    return "";
  })
  // Kamus Kata: kata yang dikumpulkan pemain dari permainan Kota. Wajib login.
  .get("/kota/kamus", async ({ jwt, cookie, set }) => {
    const payload = cookie.auth?.value ? await jwt.verify(cookie.auth.value as string) : null;
    if (!payload) {
      set.status = 302;
      set.headers["Location"] = "/?auth=masuk&kembali=" + encodeURIComponent("/kota/kamus");
      return "";
    }
    return new Response(kotaGamePage("Kamus Kata", KamusKataView()), { headers: { "Content-Type": "text/html; charset=utf-8" } });
  })
  // Menara Pantau: Quiz bertingkat melawan bot (soal dari Bank Soal Quiz: per tema paket atau per tingkat). Wajib login.
  .get("/kota/menara", async ({ jwt, cookie, set }) => {
    const payload = cookie.auth?.value ? await jwt.verify(cookie.auth.value as string) : null;
    if (!payload) {
      set.status = 302;
      set.headers["Location"] = "/?auth=masuk&kembali=" + encodeURIComponent("/kota/menara");
      return "";
    }
    return new Response(menaraPage("Menara Pantau - Logos Lab", MenaraPantauGame({ title: "Menara Pantau" })), { headers: { "Content-Type": "text/html; charset=utf-8" } });
  })
  // Alamat lama Menara Pantau per proyek Quiz diarahkan ke Menara Pantau di Kota
  .get("/play/:id/tangga", ({ set }) => {
    set.status = 302;
    set.headers["Location"] = "/kota/menara";
    return "";
  })
  // Menara Pantau bersama: halaman ruang dengan kode (dibagikan tuan rumah). Wajib login.
  .get("/tangga/:code", async ({ params, jwt, cookie, set }) => {
    const code = String(params.code || "").toUpperCase();
    if (!isRoomCode(code)) {
      return balasanHalamanError(404, "Kode ruang Menara Pantau ini tidak valid. Minta tautan baru kepada tuan rumah, atau buat ruang sendiri di Menara Pantau.");
    }
    const payload = cookie.auth?.value ? await jwt.verify(cookie.auth.value as string) : null;
    if (!payload) {
      set.status = 302;
      set.headers["Location"] = "/?auth=masuk&kembali=" + encodeURIComponent(`/tangga/${code}`);
      return "";
    }
    const title = tanggaRoomTitle(code) ?? "Ruang bersama";
    return new Response(menaraPage(`Ruang Menara Pantau ${code} - Logos Lab`, MenaraPantauGame({ title, roomCode: code })), { headers: { "Content-Type": "text/html; charset=utf-8" } });
  })
  // Uji Main Bersama (Studio Paket tahap 3): ruang Menara Pantau khusus tim untuk paket Quiz draf. Wajib login dan anggota tim.
  .get("/uji-main/:id", async ({ params, jwt, cookie, set }) => {
    const payload = cookie.auth?.value ? await jwt.verify(cookie.auth.value as string) : null;
    if (!payload) {
      set.status = 302;
      set.headers["Location"] = "/?auth=masuk&kembali=" + encodeURIComponent(`/uji-main/${Number(params.id) || ""}`);
      return "";
    }
    const akses = await aksesUji(Number(params.id), Number((payload as any).id));
    if (!akses) return balasanHalamanError(404, "Uji main hanya untuk tim paket ini (Ketua Tim, Pembuat Soal, rekan, dan Pakar paket).");
    if (akses.project.gameType !== "QUIZ") return balasanHalamanError(404, "Uji main di Menara Pantau saat ini hanya untuk paket Quiz.");
    const title = "Uji Main · " + akses.project.title;
    return new Response(menaraPage(`${title} - Logos Lab`, MenaraPantauGame({ title, uji: { projectId: akses.project.id } })), { headers: { "Content-Type": "text/html; charset=utf-8" } });
  })
  // Kota-kota sekitar Yerusalem (Betania, Betfage, Betlehem, Emaus, Yerikho): peta sendiri dengan mesin Logos World yang sama.
  // Terbuka untuk tamu seperti /kota. Kunci kota dicek terhadap daftar tetap di public/js/kota-desa.js.
  .get("/kota/:desa", async ({ params, jwt, cookie }) => {
    const key = String(params.desa || "").toLowerCase();
    if (!isDesaKey(key)) return balasanHalamanError(404, "Kota ini tidak ada di peta Logos World.");
    const payload = cookie.auth?.value ? await jwt.verify(cookie.auth.value as string) : null;
    let playerName = "Tamu";
    let userId: number | null = null;
    if (payload) {
      const [me] = await db.select({ id: users.id, name: users.name }).from(users).where(eq(users.id, Number((payload as any).id)));
      if (me) { userId = me.id; playerName = me.name || playerName; }
    }
    // Paket Soal terbit untuk gedung kota ini (Rumah Belajar = Quiz, lingkaran diskusi = TTS); null = masih ditinjau
    const paket = await paketDesa(key).catch(() => ({ quiz: [], tts: [] }));
    return new Response(KotaLogosPage({ places: [], playerName, loggedIn: userId !== null, panduanSelesai: true, kota: key, kotaName: MAP_NAMES[key], desaPaket: paket }), { headers: { "Content-Type": "text/html; charset=utf-8" } });
  })
  // Tautan tantangan duel: dibuka di Arena Duel di dalam Logos World (kota-duel.js membaca ?duel=)
  .get("/duel/:id", ({ params, set }) => {
    const id = /^[0-9a-f-]{36}$/i.test(params.id) ? params.id : "";
    set.status = 302;
    set.headers["Location"] = id ? "/kota?duel=" + id : "/kota";
    return "";
  })
  .group("/profile", (app) =>
    app
      .onBeforeHandle(async ({ jwt, cookie, set }) => {
        const auth = cookie.auth;
        if (!auth?.value) return Response.redirect("/", 302);
        const payload = await jwt.verify(auth.value as string);
        if (!payload) return Response.redirect("/", 302);

        set.headers["Cache-Control"] = "no-store";
      })
      .get("/", async ({ jwt, cookie }) => {
        const payload: any = await jwt.verify(cookie.auth!.value as string);
        const [user] = await db.select().from(users).where(eq(users.id, payload.id));
        
        if (!user) {
          return Response.redirect("/", 302);
        }

        const userNotifications = await db.select().from(notifications).where(eq(notifications.userId, payload.id)).orderBy(desc(notifications.createdAt));

        const htmlResponse = Layout({
          title: "Pengaturan Profil",
          username: user.name || user.username || "",
          role: user.role || "USER",
          children: ProfilePage({ user }),
          notifications: userNotifications,
          currentPage: "Pengaturan Profil",
          email: user.email,
          avatarUrl: user.avatarUrl || user.profilePicture || undefined
        });

        return new Response(htmlResponse, {
          headers: { "Content-Type": "text/html; charset=utf-8" }
        });
      })
  )
  .listen(Number(process.env.PORT) || 8000);

console.log(`🚀 Logos LAB Server is running at localhost:${Number(process.env.PORT) || 8000}`);

// Pengingat misi harian Logos World: dicek setiap 15 menit, terkirim mulai pukul 16.00 WITA (sekali sehari per pemain)
const runMissionReminders = () => sendMissionReminders()
  .then(count => { if (count > 0) console.log(`🔔 ${count} pengingat misi harian dikirim`); })
  .catch(err => console.error("Gagal mengirim pengingat misi:", err));
setTimeout(runMissionReminders, 60 * 1000);
setInterval(runMissionReminders, 15 * 60 * 1000);

// Juara mingguan: setiap Senin 3 besar XP minggu lalu dicatat dan diberi notifikasi (aman dicek berulang)
const runWeeklyChampions = () => awardWeeklyChampions()
  .then(count => { if (count > 0) console.log(`🏆 ${count} juara mingguan ditetapkan`); })
  .catch(err => console.error("Gagal menetapkan juara mingguan:", err));
setTimeout(runWeeklyChampions, 90 * 1000);
setInterval(runWeeklyChampions, 15 * 60 * 1000);

// Jadwal mundur Paket Soal: paket yang tertinggal di tahapnya diingatkan sekali per tahap (dicek setiap 15 menit)
const runPengingatJadwal = () => kirimPengingatJadwal()
  .then(count => { if (count > 0) console.log(`📅 ${count} pengingat jadwal paket dikirim`); })
  .catch(err => console.error("Gagal mengirim pengingat jadwal:", err));
setTimeout(runPengingatJadwal, 2 * 60 * 1000);
setInterval(runPengingatJadwal, 15 * 60 * 1000);
