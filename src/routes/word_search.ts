import { Elysia, t } from "elysia";
import { users } from "../db/schema";
import { adalahRekan } from "../services/kanvasService";
import { naikkanVersi, versiIsi } from "../services/suntingBersama";
import { versiDaftar } from "../utils/suntingBersama";
import { db } from "../db/db";
import { projects, gameWordSearch, notifications, reviewsHistory } from "../db/schema";
import { eq, and } from "drizzle-orm";
import { jwt } from "@elysiajs/jwt";
import { toLevel, firstEditableLevel, isProjectTeam } from "../utils/level";
import { checkWordList } from "../utils/wordSearchBank";
import { buildWordSearchGrid } from "../../public/js/puzzle-grid.js";

const POINTS_PER_ITEM: Record<string, number> = { EASY: 10, MEDIUM: 20, HARD: 50 };

export const wordSearchRoutes = new Elysia({ prefix: "/api/word-search" })
  .use(
    jwt({
      name: "jwt",
      secret: process.env.JWT_SECRET!,
    })
  )
  .onBeforeHandle(async ({ jwt, cookie, request }) => {
    const url = new URL(request.url);
    const path = url.pathname;
    
    // Allow public access to gameplay routes
    if (request.method === "GET" && path.match(/^\/api\/word-search\/\d+$/)) return;

    const auth = cookie.auth;
    if (!auth?.value) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
    }
    const payload = await jwt.verify(auth.value as string);
    if (!payload) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
    }
  })
  .derive(async ({ jwt, cookie }) => {
    const auth = cookie.auth;
    const payload = auth?.value ? await jwt.verify(auth.value as string) : null;
    return { user: payload as any };
  })
  // Get Word Search Details (?level=N, bawaan Level 1)
  .get("/:projectId", async ({ params: { projectId }, query, user }) => {
    const pid = Number(projectId);
    const [project] = await db.select().from(projects).where(eq(projects.id, pid));
    if (!project) return new Response(JSON.stringify({ error: "Project Not Found" }), { status: 404 });

    // removed invalid arguments[0] usage
    // Selain anggota tim proyek, hanya game terbit dan level yang sudah terbit yang bisa diambil
    // Rekan paket (Studio Paket tahap 2) ikut dihitung anggota tim
    const isTeam = isProjectTeam(user, project) || (user?.role === "PEMBUAT_GAME" && await adalahRekan(pid, Number(user.id)));
    if (!isTeam && project.status !== "PUBLISHED") {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
    }

    const level = toLevel(query.level);
    const savedLevels = await db.select({ level: gameWordSearch.level }).from(gameWordSearch).where(eq(gameWordSearch.projectId, pid));
    const levelCount = isTeam ? Math.max(0, ...savedLevels.map(r => r.level)) : project.publishedLevelCount;
    if (!isTeam && level > project.publishedLevelCount) return { success: true, data: null, levelCount };

    const [gameData] = await db.select().from(gameWordSearch)
      .where(and(eq(gameWordSearch.projectId, pid), eq(gameWordSearch.level, level)));

    if (!gameData) return { success: true, data: null, levelCount, ...(isTeam ? { versi: versiDaftar(null) } : {}) };

    return {
      success: true,
      levelCount,
      ...(isTeam ? { versi: versiDaftar(gameData.words) } : {}),
      data: {
        ...gameData,
        words: JSON.parse(gameData.words),
        gridData: JSON.parse(gameData.gridData)
      }
    };
  })
  // Save/Update Questions
  .post("/:projectId/questions", async ({ params: { projectId }, body, user }) => {
    if (user.role !== "PEMBUAT_GAME" && user.role !== "KETUA_TIM") {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
    }

    const pid = Number(projectId);
    // Tim hanya mengirim daftar kata dan tingkat; grid disusun server (sama dengan pratinjau di editor)
    const { words, difficulty } = body as any;
    if (!(difficulty in POINTS_PER_ITEM)) {
      return new Response(JSON.stringify({ error: "Tingkat kesulitan tidak valid" }), { status: 400 });
    }
    const check = checkWordList(words);
    if (!check.ok) return new Response(JSON.stringify({ error: check.error }), { status: 400 });
    const built = buildWordSearchGrid(check.words.map(w => w.word), difficulty);
    if (built.error !== undefined) return new Response(JSON.stringify({ error: built.error }), { status: 400 });

    // Check project status
    const [project] = await db.select().from(projects).where(eq(projects.id, pid));
    if (!project) return new Response(JSON.stringify({ error: "Project Not Found" }), { status: 404 });
    
    // Otoritas check
    // Pembuat utama atau rekan paket (Studio Paket tahap 2)
    if (user.role === "PEMBUAT_GAME" && project.idPembuat !== user.id && !(await adalahRekan(pid, Number(user.id)))) {
        return new Response(JSON.stringify({ error: "Forbidden: Not your project" }), { status: 403 });
    }

    const minLevel = firstEditableLevel(project);
    if (minLevel === null) {
      return new Response(JSON.stringify({ error: "Project is read-only in current status" }), { status: 403 });
    }

    // Simpan (upsert) daftar paket
    const level = 1; // Paket Soal tanpa level: satu daftar per paket
    if (level < minLevel) {
        return new Response(JSON.stringify({ error: `Level ${level} sudah terbit dan dikunci.` }), { status: 403 });
    }
    const levelFilter = and(eq(gameWordSearch.projectId, pid), eq(gameWordSearch.level, level));
    const [existing] = await db.select().from(gameWordSearch).where(levelFilter);
    // Menulis Bersama: tolak bila daftar sudah disimpan orang lain sejak editor ini memuatnya (editor lalu menggabungkan)
    const versiDasar = (body as any).versiDasar;
    if (typeof versiDasar === "string" && versiDasar !== versiDaftar(existing?.words)) {
        return new Response(JSON.stringify({ error: "Daftar ini baru saja disimpan " + (versiIsi(pid).oleh ?? "anggota tim lain") + ".", konflik: true }), { status: 409 });
    }

    const values = {
        projectId: pid,
        level,
        words: JSON.stringify(check.words),
        gridSize: built.gridSize,
        difficulty,
        score: check.words.length * POINTS_PER_ITEM[difficulty]!,
        gridData: JSON.stringify(built.gridData)
    };

    if (existing) {
        await db.update(gameWordSearch).set(values).where(levelFilter);
    } else {
        await db.insert(gameWordSearch).values(values);
    }
    const [penyimpan] = await db.select({ name: users.name }).from(users).where(eq(users.id, Number(user.id)));
    naikkanVersi(pid, penyimpan?.name ?? "anggota tim");

    return { success: true, versi: versiDaftar(values.words), message: "Word Search questions saved", gridSize: built.gridSize, gridData: built.gridData };
  })
  // Submit Gameplay
  .post("/:projectId/submit", async ({ params: { projectId }, body }) => {
    const pid = Number(projectId);
    const { foundWordsCount, totalWords, difficulty } = body as any;

    const [project] = await db.select().from(projects).where(eq(projects.id, pid));
    if (!project) return new Response(JSON.stringify({ error: "Project Not Found" }), { status: 404 });

    // Scoring logic (Simplified)
    const pointsPerWord = difficulty === "EASY" ? 10 : difficulty === "MEDIUM" ? 20 : 50;
    const scoreEarned = foundWordsCount * pointsPerWord;

    // TODO: Integrate with user_scores table
    return { 
      success: true, 
      scoreEarned,
      message: `Selamat! Anda menemukan ${foundWordsCount}/${totalWords} kata.`
    };
  });
