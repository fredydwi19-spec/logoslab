import { Elysia } from "elysia";
import { jwt } from "@elysiajs/jwt";
import { db } from "../db/db";
import { projects, questionBank, gameFillTheBlank, gameWordSearch, gameCrossword, userScores, levelAttempts, users } from "../db/schema";
import { eq, and, max, isNull, lt, or, sql, inArray } from "drizzle-orm";
import { publicQuizQuestion, publicFtbQuestion, shuffled, randomOptionOrder, arrangeOptions, toOriginalLetter, toShownLetter } from "../utils/level";
import { publicAdventureScene, type AdventureScene } from "../utils/adventure";
import { planBots } from "../utils/tangga";
import { loadAdventureScenes } from "./adventure";
import { recordActivity } from "../services/streakService";
import { addXp } from "../services/xpService";
import { awardGameBadge } from "../services/badgeService";

type Project = typeof projects.$inferSelect;

// Isi satu level game, dipakai untuk menghitung nilai maksimal dan menilai jawaban
export async function loadLevelContent(project: Project, level: number) {
  const byLevel = <T extends typeof questionBank | typeof gameFillTheBlank | typeof gameWordSearch | typeof gameCrossword>(table: T) =>
    and(eq(table.projectId, project.id), eq(table.level, level));

  if (project.gameType === "QUIZ") {
    const questions = await db.select().from(questionBank).where(byLevel(questionBank));
    return { maxScore: questions.reduce((sum, q) => sum + q.score, 0), questions };
  }
  if (project.gameType === "FILL_THE_BLANK") {
    const questions = await db.select().from(gameFillTheBlank).where(byLevel(gameFillTheBlank));
    return { maxScore: questions.reduce((sum, q) => sum + q.score, 0), questions };
  }
  if (project.gameType === "WORD_SEARCH") {
    const [row] = await db.select().from(gameWordSearch).where(byLevel(gameWordSearch));
    return { maxScore: row?.score ?? 0, row };
  }
  if (project.gameType === "CROSSWORD") {
    const [row] = await db.select().from(gameCrossword).where(byLevel(gameCrossword));
    return { maxScore: row?.score ?? 0, row };
  }
  if (project.gameType === "ADVENTURE") {
    // Nilai level Adventure = nilai ending yang dicapai (0-100)
    return { maxScore: 100, scenes: await loadAdventureScenes(project.id, level) };
  }
  return { maxScore: 0 };
}

// Adventure: posisi pemain di cerita disimpan di sesi main (scene sekarang dan jalur yang sudah dilalui)
type AdventureState = { current: string; path: string[] };
const MAX_ADVENTURE_STEPS = 500;

const normalize = (text: unknown) => String(text ?? "").trim().toUpperCase();

// Skor dihitung di server dari jawaban pemain, bukan dari angka yang dikirim browser
function scoreAnswers(project: Project, content: Awaited<ReturnType<typeof loadLevelContent>>, body: any): number {
  if (project.gameType === "QUIZ" && "questions" in content) {
    const answers = body?.answers ?? {};
    return (content.questions as (typeof questionBank.$inferSelect)[])
      .filter(q => normalize(answers[q.id]) === q.correctAnswer)
      .reduce((sum, q) => sum + q.score, 0);
  }
  if (project.gameType === "FILL_THE_BLANK" && "questions" in content) {
    const answers = body?.answers ?? {};
    return (content.questions as (typeof gameFillTheBlank.$inferSelect)[])
      .filter(q => {
        const expected = JSON.parse(q.answers) as { word: string }[];
        const given = Array.isArray(answers[q.id]) ? answers[q.id] : [];
        return expected.length > 0 && expected.every((a, i) => normalize(given[i]) === normalize(a.word));
      })
      .reduce((sum, q) => sum + q.score, 0);
  }
  if (project.gameType === "WORD_SEARCH" && "row" in content && content.row) {
    const row = content.row as typeof gameWordSearch.$inferSelect;
    const words = (JSON.parse(row.words) as { word: string }[]).map(w => normalize(w.word)).filter(Boolean);
    const found = new Set((Array.isArray(body?.foundWords) ? body.foundWords : []).map(normalize));
    const foundCount = words.filter(w => found.has(w)).length;
    return words.length ? Math.round(row.score * foundCount / words.length) : 0;
  }
  if (project.gameType === "CROSSWORD" && "row" in content && content.row) {
    const row = content.row as typeof gameCrossword.$inferSelect;
    const clues = JSON.parse(row.clues) as { answer: string }[];
    const answers = body?.answers ?? {};
    const solvedCount = clues.filter((c, i) => normalize(c.answer) !== "" && normalize(answers[i]) === normalize(c.answer)).length;
    return clues.length ? Math.round(row.score * solvedCount / clues.length) : 0;
  }
  if (project.gameType === "ADVENTURE" && "scenes" in content) {
    const state = body?.answers as AdventureState | undefined;
    const scene = (content.scenes as AdventureScene[]).find(s => s.sceneKey === state?.current);
    return scene?.sceneType === "ENDING" ? Math.max(0, Math.min(100, scene.endingScore ?? 0)) : 0;
  }
  return 0;
}

async function bestScore(userId: number, projectId: number, level: number): Promise<number> {
  const [row] = await db.select({ best: max(userScores.score) }).from(userScores)
    .where(and(eq(userScores.userId, userId), eq(userScores.projectId, projectId), eq(userScores.level, level)));
  return row?.best ?? 0;
}

const isPassed = (score: number, maxScore: number, passPercentage: number) =>
  maxScore > 0 && (score * 100) / maxScore >= passPercentage;

// Ringkasan katalog game untuk satu pemain: jumlah level terbit, jumlah soal, dan level yang sudah lulus.
// Dihitung dengan query gabungan (bukan per game) agar katalog tetap cepat walau game bertambah.
export type CatalogInfo = { levelCount: number; questionCount: number | null; passedLevels: number; played: boolean };

export async function buildCatalogInfo(games: Project[], userId: number): Promise<Map<number, CatalogInfo>> {
  const info = new Map<number, CatalogInfo>();
  if (games.length === 0) return info;
  const ids = games.map(g => g.id);
  const key = (projectId: number, level: number) => projectId + ":" + level;

  // Nilai maksimal per level (jumlah poin soal, atau nilai grid; Adventure selalu 100)
  const maxScores = new Map<string, number>();
  const questionCounts = new Map<string, number>();
  for (const table of [questionBank, gameFillTheBlank]) {
    const rows = await db.select({ projectId: table.projectId, level: table.level, total: sql<number>`sum(${table.score})`, count: sql<number>`count(*)` })
      .from(table).where(inArray(table.projectId, ids)).groupBy(table.projectId, table.level);
    for (const r of rows) { maxScores.set(key(r.projectId, r.level), Number(r.total)); questionCounts.set(key(r.projectId, r.level), Number(r.count)); }
  }
  for (const table of [gameWordSearch, gameCrossword]) {
    const rows = await db.select({ projectId: table.projectId, level: table.level, score: table.score }).from(table).where(inArray(table.projectId, ids));
    for (const r of rows) maxScores.set(key(r.projectId, r.level), r.score);
  }

  // Nilai terbaik pemain per level
  const bestRows = await db.select({ projectId: userScores.projectId, level: userScores.level, best: max(userScores.score) })
    .from(userScores).where(and(eq(userScores.userId, userId), inArray(userScores.projectId, ids))).groupBy(userScores.projectId, userScores.level);
  const best = new Map(bestRows.map(r => [key(r.projectId, r.level), r.best ?? 0]));

  for (const game of games) {
    let passedLevels = 0;
    let questionCount = 0;
    for (let level = 1; level <= game.publishedLevelCount; level++) {
      const maxScore = game.gameType === "ADVENTURE" ? 100 : (maxScores.get(key(game.id, level)) ?? 0);
      if (isPassed(best.get(key(game.id, level)) ?? 0, maxScore, game.passPercentage)) passedLevels++;
      questionCount += questionCounts.get(key(game.id, level)) ?? 0;
    }
    info.set(game.id, {
      levelCount: game.publishedLevelCount,
      questionCount: game.gameType === "QUIZ" || game.gameType === "FILL_THE_BLANK" ? questionCount : null,
      passedLevels,
      played: bestRows.some(r => r.projectId === game.id),
    });
  }
  return info;
}

// Peta level untuk pemain: hanya level yang sudah terbit. Level 1 selalu terbuka; level berikutnya terbuka jika level sebelumnya lulus.
export async function buildProgress(project: Project, userId: number | null) {
  const levels: { level: number; maxScore: number; bestScore: number; percent: number; passed: boolean; unlocked: boolean }[] = [];
  for (let level = 1; level <= project.publishedLevelCount; level++) {
    const { maxScore } = await loadLevelContent(project, level);
    const best = userId ? await bestScore(userId, project.id, level) : 0;
    const previous = levels[level - 2];
    levels.push({
      level,
      maxScore,
      bestScore: best,
      percent: maxScore > 0 ? Math.round((best * 100) / maxScore) : 0,
      passed: isPassed(best, maxScore, project.passPercentage),
      unlocked: level === 1 || (userId !== null && !!previous?.passed),
    });
  }
  return { passPercentage: project.passPercentage, levels, upcoming: !!project.levelReviewStatus, loggedIn: userId !== null };
}

async function loadPublishedGame(projectId: number): Promise<Project | null> {
  const [project] = await db.select().from(projects).where(eq(projects.id, projectId));
  return project && project.type === "GAME" && project.status === "PUBLISHED" ? project : null;
}

// Sesi main yang masih berjalan dan milik pemain ini (pengunjung tanpa login: sesi tanpa user)
async function loadOpenAttempt(attemptId: string, projectId: number, level: number, userId: number | null) {
  const project = await loadPublishedGame(projectId);
  if (!project) return { status: 404, error: "Game tidak ditemukan" } as const;
  const [attempt] = await db.select().from(levelAttempts).where(and(
    eq(levelAttempts.id, attemptId),
    eq(levelAttempts.projectId, projectId),
    eq(levelAttempts.level, level),
    userId === null ? isNull(levelAttempts.userId) : eq(levelAttempts.userId, userId),
  ));
  if (!attempt) return { status: 404, error: "Sesi main tidak ditemukan. Mulai ulang level ini." } as const;
  if (attempt.finishedAt) return { status: 400, error: "Sesi main ini sudah selesai. Mulai ulang level untuk bermain lagi." } as const;
  return { project, attempt };
}

// Sesi main dibuat setiap kali level dimulai. Sesi yang ditinggalkan (belum selesai) dan sesi pengunjung
// yang sudah selesai tidak dipakai lagi setelah 24 jam, jadi dihapus. Sesi pemain login yang selesai tetap disimpan.
const STALE_ATTEMPT_HOURS = 24;

// Batas waktu dihitung dengan NOW() milik MySQL (sambungan database memakai UTC, sama dengan created_at)
export async function cleanupStaleAttempts(): Promise<number> {
  const [result] = await db.delete(levelAttempts).where(and(
    lt(levelAttempts.createdAt, sql`NOW() - INTERVAL ${STALE_ATTEMPT_HOURS} HOUR`),
    or(isNull(levelAttempts.finishedAt), isNull(levelAttempts.userId)),
  ));
  return result.affectedRows;
}

export const levelRoutes = new Elysia({ prefix: "/api/projects" })
  .use(
    jwt({
      name: "jwt",
      secret: process.env.JWT_SECRET!,
    })
  )
  .derive(async ({ jwt, cookie }) => {
    const auth = cookie.auth;
    const payload = auth?.value ? await jwt.verify(auth.value as string) : null;
    return { user: payload as any };
  })
  .get("/:id/progress", async ({ params: { id }, user, set }) => {
    const project = await loadPublishedGame(Number(id));
    if (!project) {
      set.status = 404;
      return { error: "Game tidak ditemukan" };
    }
    return { success: true, data: await buildProgress(project, user?.id ?? null) };
  })
  // Mulai satu level: membuat sesi main dan mengirim soal tanpa kunci jawaban
  .post("/:id/levels/:level/start", async ({ params: { id, level }, body, user, set }) => {
    // Mode Menara Pantau (lawan bot): hanya untuk Quiz dan wajib login. Skornya tidak disimpan sebagai skor Quiz.
    const tangga = (body as any)?.mode === "TANGGA";
    if (tangga && !user) {
      set.status = 401;
      return { error: "Silakan login untuk bermain Menara Pantau." };
    }
    const project = await loadPublishedGame(Number(id));
    if (!project) {
      set.status = 404;
      return { error: "Game tidak ditemukan" };
    }
    const levelNumber = Number(level);
    const progress = await buildProgress(project, user?.id ?? null);
    const target = progress.levels.find(l => l.level === levelNumber);
    if (!target) {
      set.status = 400;
      return { error: `Level ${level} belum terbit.` };
    }
    if (!target.unlocked) {
      set.status = 403;
      return { error: user ? `Level ${levelNumber} masih terkunci. Selesaikan Level ${levelNumber - 1} dengan nilai minimal ${project.passPercentage}%.` : "Silakan login untuk membuka level berikutnya." };
    }

    if (tangga && project.gameType !== "QUIZ") {
      set.status = 400;
      return { error: "Menara Pantau hanya tersedia untuk game Quiz." };
    }

    const content = await loadLevelContent(project, levelNumber);
    // Adventure: sesi dimulai di scene awal; pemain hanya menerima scene yang sedang dibuka
    const startScene = "scenes" in content ? (content.scenes as AdventureScene[]).find(s => s.isStart) : undefined;
    if (project.gameType === "ADVENTURE" && !startScene) {
      set.status = 400;
      return { error: "Cerita level ini belum punya scene awal." };
    }
    // Quiz: urutan pilihan A–D tiap soal juga diacak dan disimpan di sesi (optionOrder) agar jawaban bisa diterjemahkan kembali saat dinilai
    const optionOrder: Record<string, string> = {};
    const initialState: AdventureState | { optionOrder: Record<string, string>; mode?: "TANGGA" } | Record<string, never> =
      startScene ? { current: startScene.sceneKey, path: [startScene.sceneKey] } : project.gameType === "QUIZ" ? (tangga ? { optionOrder, mode: "TANGGA" } : { optionOrder }) : {};

    // Urutan soal diacak setiap kali level dimulai. Jawaban tetap dinilai per ID soal, jadi urutan tidak memengaruhi skor.
    let questions: unknown[] = [];
    if (project.gameType === "QUIZ" && "questions" in content) {
      questions = shuffled(content.questions as (typeof questionBank.$inferSelect)[]).map(q => {
        optionOrder[q.id] = randomOptionOrder();
        return publicQuizQuestion(arrangeOptions(q, optionOrder[q.id]));
      });
    } else if (project.gameType === "FILL_THE_BLANK" && "questions" in content) {
      questions = shuffled(content.questions as (typeof gameFillTheBlank.$inferSelect)[]).map(publicFtbQuestion);
    }

    const attemptId = crypto.randomUUID();
    await db.insert(levelAttempts).values({ id: attemptId, userId: user?.id ?? null, projectId: project.id, level: levelNumber, answers: JSON.stringify(initialState) });

    return { success: true, attemptId, level: levelNumber, maxScore: content.maxScore, questions, scene: startScene ? publicAdventureScene(startScene) : null };
  })
  // Cek satu jawaban. Quiz & FTB: hanya jawaban pertama yang dicatat. TTS: boleh mencoba lagi sampai benar.
  .post("/:id/levels/:level/answer", async ({ params: { id, level }, body, user, set }) => {
    const data = (body ?? {}) as any;
    const session = await loadOpenAttempt(String(data.attemptId ?? ""), Number(id), Number(level), user?.id ?? null);
    if ("error" in session) {
      set.status = session.status;
      return { error: session.error };
    }
    const { project, attempt } = session;
    const content = await loadLevelContent(project, attempt.level);
    const answers = JSON.parse(attempt.answers) as Record<string, unknown>;
    const saveAnswers = () => db.update(levelAttempts).set({ answers: JSON.stringify(answers) }).where(eq(levelAttempts.id, attempt.id));

    if (project.gameType === "QUIZ" && "questions" in content) {
      const question = (content.questions as (typeof questionBank.$inferSelect)[]).find(q => q.id === Number(data.questionId));
      if (!question) {
        set.status = 404;
        return { error: "Soal tidak ditemukan di level ini." };
      }
      // Pemain melihat pilihan yang sudah diacak: huruf yang dikirim diterjemahkan ke huruf asli sebelum disimpan dan dinilai
      const order = (answers.optionOrder as Record<string, string> | undefined)?.[question.id];
      if (!(question.id in answers)) {
        answers[question.id] = toOriginalLetter(normalize(data.answer), order);
        await saveAnswers();
      }
      const isCorrect = answers[question.id] === question.correctAnswer;
      return { success: true, isCorrect, scoreEarned: isCorrect ? question.score : 0, correctAnswer: toShownLetter(question.correctAnswer, order), explanation: question.explanation };
    }

    if (project.gameType === "FILL_THE_BLANK" && "questions" in content) {
      const question = (content.questions as (typeof gameFillTheBlank.$inferSelect)[]).find(q => q.id === Number(data.questionId));
      if (!question) {
        set.status = 404;
        return { error: "Soal tidak ditemukan di level ini." };
      }
      if (!(question.id in answers)) {
        answers[question.id] = (Array.isArray(data.answer) ? data.answer : []).map((a: unknown) => String(a ?? ""));
        await saveAnswers();
      }
      const given = answers[question.id] as string[];
      const expected = JSON.parse(question.answers) as { word: string; explanation: string }[];
      const details = expected.map((a, i) => ({
        isCorrect: normalize(given[i]) === normalize(a.word),
        correctAnswer: a.word,
        explanation: a.explanation,
        userAnswer: given[i] ?? "",
      }));
      const allCorrect = details.length > 0 && details.every(d => d.isCorrect);
      return { success: true, allCorrect, scoreEarned: allCorrect ? question.score : 0, details };
    }

    if (project.gameType === "CROSSWORD" && "row" in content && content.row) {
      const clues = JSON.parse((content.row as typeof gameCrossword.$inferSelect).clues) as { answer: string; explanation?: string }[];
      const clueIndex = Number(data.clueIndex);
      const clue = clues[clueIndex];
      if (!clue) {
        set.status = 404;
        return { error: "Pertanyaan TTS tidak ditemukan di level ini." };
      }
      const isCorrect = normalize(clue.answer) !== "" && normalize(data.answer) === normalize(clue.answer);
      if (!isCorrect) return { success: true, isCorrect: false };
      answers[clueIndex] = normalize(clue.answer);
      await saveAnswers();
      return { success: true, isCorrect: true, answer: clue.answer, explanation: clue.explanation ?? "" };
    }

    if (project.gameType === "ADVENTURE" && "scenes" in content) {
      // Pemain hanya bisa menjawab scene tempat ia berada; tujuan berikutnya ditentukan server
      const scenes = content.scenes as AdventureScene[];
      const state = answers as unknown as AdventureState;
      const scene = scenes.find(s => s.sceneKey === state.current);
      if (!scene || String(data.sceneKey ?? "") !== scene.sceneKey) {
        set.status = 409;
        return { error: "Posisi cerita tidak cocok. Mulai ulang level ini." };
      }
      let nextKey = "";
      let result: { isCorrect: boolean; correctAnswer: string | null; explanation: string } | null = null;
      if (scene.sceneType === "STORY") {
        const choice = scene.choices[Number(data.choiceIndex)];
        if (!choice) {
          set.status = 400;
          return { error: "Pilihan tidak ditemukan." };
        }
        nextKey = choice.next;
      } else if (scene.sceneType === "CHALLENGE") {
        const isCorrect = normalize(data.answer) === scene.correctAnswer;
        result = { isCorrect, correctAnswer: scene.correctAnswer, explanation: scene.explanation };
        nextKey = isCorrect ? scene.nextCorrect : scene.nextWrong;
      } else {
        set.status = 400;
        return { error: "Cerita sudah sampai di akhir." };
      }
      const nextScene = scenes.find(s => s.sceneKey === nextKey);
      if (!nextScene || state.path.length >= MAX_ADVENTURE_STEPS) {
        set.status = 400;
        return { error: "Alur cerita ini rusak. Hubungi tim pembuat." };
      }
      state.current = nextScene.sceneKey;
      state.path.push(nextScene.sceneKey);
      await saveAnswers();
      return { success: true, result, scene: publicAdventureScene(nextScene) };
    }

    set.status = 400;
    return { error: "Jenis game ini tidak memakai cek jawaban per soal." };
  })
  // Menara Pantau: pintu pilihan 9 bot untuk satu soal. Ditentukan server dan disimpan di sesi,
  // jadi meminta ulang selalu memberi hasil yang sama (tidak bisa diulang-ulang untuk menebak kunci).
  .post("/:id/levels/:level/tangga-bots", async ({ params: { id, level }, body, user, set }) => {
    const data = (body ?? {}) as any;
    if (!user) {
      set.status = 401;
      return { error: "Silakan login untuk bermain Menara Pantau." };
    }
    const session = await loadOpenAttempt(String(data.attemptId ?? ""), Number(id), Number(level), user.id);
    if ("error" in session) {
      set.status = session.status;
      return { error: session.error };
    }
    const { attempt } = session;
    const answers = JSON.parse(attempt.answers) as Record<string, any>;
    if (answers.mode !== "TANGGA") {
      set.status = 400;
      return { error: "Sesi ini bukan permainan Menara Pantau." };
    }
    const content = await loadLevelContent(session.project, attempt.level);
    const question = "questions" in content ? (content.questions as (typeof questionBank.$inferSelect)[]).find(q => q.id === Number(data.questionId)) : undefined;
    if (!question) {
      set.status = 404;
      return { error: "Soal tidak ditemukan di level ini." };
    }
    // Pilihan bot baru dibuka setelah pintu pemain tercatat, supaya tidak bisa dipakai untuk menebak jawaban
    if (!(String(question.id) in answers)) {
      set.status = 400;
      return { error: "Pilih pintumu dulu." };
    }
    answers.botPlans ??= {};
    if (!answers.botPlans[question.id]) {
      answers.botPlans[question.id] = planBots(toShownLetter(question.correctAnswer, answers.optionOrder?.[question.id]));
      await db.update(levelAttempts).set({ answers: JSON.stringify(answers) }).where(eq(levelAttempts.id, attempt.id));
    }
    return { success: true, bots: answers.botPlans[question.id] };
  })
  // Akhir level: nilai dihitung dari jawaban yang tercatat di sesi. Pemain yang login skornya disimpan.
  .post("/:id/levels/:level/finish", async ({ params: { id, level }, body, user, set }) => {
    const data = (body ?? {}) as any;
    const session = await loadOpenAttempt(String(data.attemptId ?? ""), Number(id), Number(level), user?.id ?? null);
    if ("error" in session) {
      set.status = session.status;
      return { error: session.error };
    }
    const { project, attempt } = session;
    const answers = JSON.parse(attempt.answers) as Record<string, unknown>;
    if (answers.mode === "TANGGA") {
      set.status = 400;
      return { error: "Permainan Menara Pantau tidak menyimpan skor Quiz." };
    }
    // Word Search: daftar kata memang terlihat oleh pemain, jadi kata yang ditemukan dikirim saat selesai
    const foundWords = Array.isArray(data.foundWords) ? data.foundWords.map((w: unknown) => String(w ?? "")) : [];
    if (project.gameType === "WORD_SEARCH") answers.foundWords = foundWords;

    const content = await loadLevelContent(project, attempt.level);
    if (project.gameType === "ADVENTURE" && "scenes" in content) {
      const current = (content.scenes as AdventureScene[]).find(s => s.sceneKey === (answers as unknown as AdventureState).current);
      if (current?.sceneType !== "ENDING") {
        set.status = 400;
        return { error: "Cerita belum sampai di akhir." };
      }
    }
    const score = scoreAnswers(project, content, { answers, foundWords });
    await db.update(levelAttempts)
      .set({ answers: JSON.stringify(answers), score, finishedAt: sql`NOW()` })
      .where(eq(levelAttempts.id, attempt.id));

    const percent = content.maxScore > 0 ? Math.round((score * 100) / content.maxScore) : 0;
    const passed = isPassed(score, content.maxScore, project.passPercentage);
    const result = { success: true, attemptId: attempt.id, score, maxScore: content.maxScore, percent, passPercentage: project.passPercentage, passed };
    if (!user) return { ...result, needLogin: true };

    const before = await buildProgress(project, user.id);
    const target = before.levels.find(l => l.level === attempt.level);
    // XP = kenaikan skor terbaik di level ini. Mengulang level tanpa memecahkan rekor tidak menambah XP,
    // jadi XP tidak bisa "dipanen" dengan memainkan level yang sama berulang-ulang.
    const previousBest = target?.bestScore ?? 0;
    const xpEarned = Math.max(0, score - previousBest);
    await db.transaction(async (tx) => {
      await tx.insert(userScores).values({ userId: user.id, projectId: project.id, score, level: attempt.level });
      await addXp(tx, user.id, xpEarned, "GAME", `${project.title} · Level ${attempt.level}`);
    });
    await recordActivity(user.id);
    // Lencana Tamat Game: semua level terbit sudah lulus setelah permainan ini
    const allPassed = before.levels.length > 0 && before.levels.every(l => l.passed || (l.level === attempt.level && passed));
    const gameBadge = allPassed ? await awardGameBadge(user.id, project).catch((err) => { console.error("Lencana Tamat Game gagal:", err); return false; }) : false;
    const nextLevel = before.levels.find(l => l.level === attempt.level + 1);
    return {
      ...result,
      previousBest,
      xpEarned,
      bestScore: Math.max(score, previousBest),
      nextLevel: nextLevel && (passed || target?.passed) ? attempt.level + 1 : null,
      isLastLevel: !nextLevel,
      gameBadge,
      upcoming: before.upcoming,
    };
  });
