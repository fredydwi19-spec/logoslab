// Gedung permainan Kota Logos yang mengambil soal langsung dari Bank Soal (bukan dari proyek tim):
// - Gulungan Rusak (TTS) di Rumah Penyalin Gulungan: /api/kota/gulungan/*
// - Kamus Kata: kata yang sudah dikumpulkan pemain: /api/kota/kamus
// Sesi permainan disimpan di memori server (hilang jika server dimulai ulang; permainan cukup dimulai lagi).
// Kunci jawaban dan kata rahasia tidak pernah dikirim ke browser sebelum terjawab atau permainan selesai.
import { Elysia } from "elysia";
import { jwt } from "@elysiajs/jwt";
import { and, desc, eq, gte, gt, inArray, sql } from "drizzle-orm";
import { db } from "../db/db";
import { bankSoalTts, kamusKata, kotaGameResults } from "../db/schema";
import { addXp } from "../services/xpService";
import { recordActivity } from "../services/streakService";
import {
  makeGulungan, publicGulungan, clueCells, maxScore, starsFor, type BankLevel, type GulunganPuzzle,
  HINT_COST, MAX_HINTS, SECRET_BASE, SECRET_PER_EMPTY, WRONG_SECRET_COST, MAX_SECRET_GUESSES,
} from "../utils/gulungan";
import { cleanAnswer } from "../../public/js/puzzle-grid.js";

export const KAMUS_XP_PER_WORD = 5;   // XP untuk setiap kata baru di Kamus Kata
export const COMPLETE_BONUS_XP = 10;  // gulungan pulih sempurna (semua soal + kata rahasia)
export const BONUS_PER_DAY = 5;       // bonus penyelesaian paling banyak 5 kali per 24 jam
const SESSION_TTL_MS = 2 * 60 * 60 * 1000;
const LEVELS: BankLevel[] = ["MUDAH", "SEDANG", "SULIT"];
const LEVEL_NAME: Record<BankLevel, string> = { MUDAH: "Mudah", SEDANG: "Sedang", SULIT: "Sulit" };

type GulunganSession = {
  id: string; userId: number; createdAt: number; puzzle: GulunganPuzzle;
  solved: Set<number>; revealed: Set<string>; hints: number; secretGuesses: number;
  secretSolved: boolean; secretBonus: number; penalty: number; finished: boolean;
};
const gulunganSessions = new Map<string, GulunganSession>();

function sweepSessions() {
  const now = Date.now();
  for (const [id, s] of gulunganSessions) if (now - s.createdAt > SESSION_TTL_MS) gulunganSessions.delete(id);
}

function sessionScore(s: GulunganSession) {
  const clues = s.puzzle.clues.reduce((sum, c, i) => sum + (s.solved.has(i) ? c.points : 0), 0);
  return Math.max(0, clues + s.secretBonus - s.penalty);
}

// Kotak yang sudah diketahui pemain: dari jawaban benar dan bantuan
function knownCells(s: GulunganSession) {
  const known = new Set(s.revealed);
  s.puzzle.clues.forEach((c, i) => { if (s.solved.has(i)) clueCells(c).forEach(([r, k]) => known.add(r + "," + k)); });
  return known;
}

function sessionState(s: GulunganSession) {
  return {
    score: sessionScore(s),
    hintsLeft: MAX_HINTS - s.hints,
    secretGuessesLeft: MAX_SECRET_GUESSES - s.secretGuesses,
    secretSolved: s.secretSolved,
    solvedCount: s.solved.size,
  };
}

/** Menambah kata ke Kamus Kata (kata yang sudah ada dilewati). Mengembalikan kata yang benar-benar baru. */
export async function addToKamus(tx: Parameters<Parameters<typeof db.transaction>[0]>[0], userId: number,
  entries: { word: string; explanation: string; source: "TTS" | "WORD_SEARCH"; sourceTitle: string }[]) {
  if (!entries.length) return [] as string[];
  const words = [...new Set(entries.map(e => e.word))];
  const existing = new Set((await tx.select({ word: kamusKata.word }).from(kamusKata)
    .where(and(eq(kamusKata.userId, userId), inArray(kamusKata.word, words)))).map(r => r.word));
  const fresh = entries.filter((e, i) => !existing.has(e.word) && entries.findIndex(x => x.word === e.word) === i);
  if (fresh.length) {
    await tx.insert(kamusKata).values(fresh.map(e => ({ userId, word: e.word, explanation: e.explanation, source: e.source, sourceTitle: e.sourceTitle.slice(0, 255) })))
      .onDuplicateKeyUpdate({ set: { word: sql`${kamusKata.word}` } });
  }
  return fresh.map(e => e.word);
}

export const kotaGameRoutes = new Elysia({ prefix: "/api/kota" })
  .use(jwt({ name: "jwt", secret: process.env.JWT_SECRET! }))
  .derive(async ({ jwt, cookie }) => {
    const payload = cookie.auth?.value ? await jwt.verify(cookie.auth.value as string) : null;
    return { user: payload ? { id: Number((payload as any).id) } : null };
  })
  .onBeforeHandle(({ user, set }) => {
    if (!user) { set.status = 401; return { error: "Masuk dulu untuk bermain di gedung ini." }; }
  })

  // ---------- Gulungan Rusak ----------
  .post("/gulungan/mulai", async ({ body, user, set }) => {
    const level = String((body as any)?.tingkat ?? "").toUpperCase() as BankLevel;
    if (!LEVELS.includes(level)) { set.status = 400; return { error: "Tingkat tidak valid" }; }
    const bank = await db.select({ id: bankSoalTts.id, clue: bankSoalTts.clue, answer: bankSoalTts.answer, difficulty: bankSoalTts.difficulty, explanation: bankSoalTts.explanation }).from(bankSoalTts);
    const puzzle = makeGulungan(bank.map(b => ({ ...b, answer: cleanAnswer(b.answer) })), level);
    if (!puzzle) { set.status = 503; return { error: "Bank Soal TTS belum cukup untuk menyusun gulungan tingkat ini." }; }
    sweepSessions();
    // Satu pemain hanya punya satu gulungan yang sedang dikerjakan
    for (const [id, s] of gulunganSessions) if (s.userId === user!.id) gulunganSessions.delete(id);
    const session: GulunganSession = {
      id: crypto.randomUUID(), userId: user!.id, createdAt: Date.now(), puzzle,
      solved: new Set(), revealed: new Set(), hints: 0, secretGuesses: 0, secretSolved: false, secretBonus: 0, penalty: 0, finished: false,
    };
    gulunganSessions.set(session.id, session);
    return { success: true, sessionId: session.id, puzzle: publicGulungan(puzzle), state: sessionState(session) };
  })

  .post("/gulungan/jawab", ({ body, user, set }) => {
    const s = openSession(body, user!.id, set);
    if ("error" in s) return s;
    const index = Number((body as any).clueIndex);
    const clue = s.puzzle.clues[index];
    if (!clue) { set.status = 400; return { error: "Soal tidak ditemukan" }; }
    const correct = cleanAnswer((body as any).answer) === clue.answer;
    if (correct) s.solved.add(index);
    return {
      success: true, correct,
      ...(correct ? { answer: clue.answer, explanation: clue.explanation } : {}),
      state: sessionState(s),
    };
  })

  // Tanya Ahli Taurat: membuka satu huruf yang belum diketahui pada soal pilihan
  .post("/gulungan/bantuan", ({ body, user, set }) => {
    const s = openSession(body, user!.id, set);
    if ("error" in s) return s;
    if (s.hints >= MAX_HINTS) { set.status = 400; return { error: "Bantuan Ahli Taurat sudah habis." }; }
    const clue = s.puzzle.clues[Number((body as any).clueIndex)];
    if (!clue) { set.status = 400; return { error: "Soal tidak ditemukan" }; }
    const known = knownCells(s);
    const target = clueCells(clue).find(([r, c]) => !known.has(r + "," + c));
    if (!target) { set.status = 400; return { error: "Semua huruf soal ini sudah terbuka." }; }
    const [r, c] = target;
    s.revealed.add(r + "," + c);
    s.hints++;
    s.penalty += HINT_COST;
    return { success: true, row: r, col: c, letter: s.puzzle.grid[r]![c]!.letter, state: sessionState(s) };
  })

  .post("/gulungan/rahasia", ({ body, user, set }) => {
    const s = openSession(body, user!.id, set);
    if ("error" in s) return s;
    if (s.secretSolved) return { success: true, correct: true, state: sessionState(s) };
    if (s.secretGuesses >= MAX_SECRET_GUESSES) { set.status = 400; return { error: "Kesempatan menebak kata rahasia sudah habis." }; }
    const correct = cleanAnswer((body as any).guess) === s.puzzle.secret.word;
    if (correct) {
      const known = knownCells(s);
      const empty = s.puzzle.secret.cells.filter(([r, c]) => !known.has(r + "," + c)).length;
      s.secretSolved = true;
      s.secretBonus = SECRET_BASE + SECRET_PER_EMPTY * empty;
      return { success: true, correct, word: s.puzzle.secret.word, explanation: s.puzzle.secret.explanation, bonus: s.secretBonus, state: sessionState(s) };
    }
    s.secretGuesses++;
    s.penalty += WRONG_SECRET_COST;
    return { success: true, correct, state: sessionState(s) };
  })

  // Selesai: simpan hasil, masukkan kata ke Kamus Kata, beri XP, lalu buka semua jawaban
  .post("/gulungan/selesai", async ({ body, user, set }) => {
    const s = openSession(body, user!.id, set);
    if ("error" in s) return s;
    s.finished = true;
    gulunganSessions.delete(s.id);
    const p = s.puzzle;
    const score = sessionScore(s);
    const max = maxScore(p);
    const stars = starsFor(score, max);
    const perfect = s.solved.size === p.clues.length && s.secretSolved;
    const title = `Gulungan ${LEVEL_NAME[p.level]}`;
    const entries = p.clues.filter((_, i) => s.solved.has(i))
      .map(c => ({ word: c.answer, explanation: c.explanation, source: "TTS" as const, sourceTitle: c.clue }));
    if (s.secretSolved) entries.push({ word: p.secret.word, explanation: p.secret.explanation, source: "TTS", sourceTitle: p.secret.clue });

    const result = await db.transaction(async (tx) => {
      const newWords = await addToKamus(tx, user!.id, entries);
      let bonusXp = 0;
      if (perfect) {
        const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const [row] = await tx.select({ n: sql<number>`COUNT(*)` }).from(kotaGameResults)
          .where(and(eq(kotaGameResults.userId, user!.id), gte(kotaGameResults.createdAt, since), gt(kotaGameResults.bonusXp, 0)));
        if (Number(row?.n ?? 0) < BONUS_PER_DAY) bonusXp = COMPLETE_BONUS_XP;
      }
      const xp = newWords.length * KAMUS_XP_PER_WORD + bonusXp;
      await tx.insert(kotaGameResults).values({
        userId: user!.id, game: "GULUNGAN", title, difficulty: p.level, score, maxScore: max, stars,
        wordsFound: s.solved.size, wordsTotal: p.clues.length, secretWord: p.secret.word, secretSolved: s.secretSolved, xp, bonusXp,
      });
      await addXp(tx, user!.id, xp, "GAME", `Gulungan Rusak · ${LEVEL_NAME[p.level]}`);
      return { newWords, xp, bonusXp };
    });
    await recordActivity(user!.id);
    return {
      success: true, score, maxScore: max, stars, perfect,
      xp: result.xp, bonusXp: result.bonusXp, newWords: result.newWords,
      clues: p.clues.map((c, i) => ({ number: c.number, direction: c.direction, clue: c.clue, answer: c.answer, explanation: c.explanation, solved: s.solved.has(i) })),
      grid: p.grid.map(row => row.map(cell => cell.letter)),
      secret: { word: p.secret.word, clue: p.secret.clue, explanation: p.secret.explanation, solved: s.secretSolved },
    };
  })

  // ---------- Kamus Kata ----------
  .get("/kamus", async ({ user }) => {
    const words = await db.select({ word: kamusKata.word, explanation: kamusKata.explanation, source: kamusKata.source, sourceTitle: kamusKata.sourceTitle, createdAt: kamusKata.createdAt })
      .from(kamusKata).where(eq(kamusKata.userId, user!.id)).orderBy(kamusKata.word);
    const results = await db.select().from(kotaGameResults).where(eq(kotaGameResults.userId, user!.id)).orderBy(desc(kotaGameResults.createdAt)).limit(30);
    const [counts] = await db.select({
      gulungan: sql<number>`SUM(${kotaGameResults.game} = 'GULUNGAN' AND ${kotaGameResults.secretSolved} = 1 AND ${kotaGameResults.wordsFound} = ${kotaGameResults.wordsTotal})`,
      lantai: sql<number>`SUM(${kotaGameResults.game} = 'LANTAI' AND ${kotaGameResults.wordsFound} = ${kotaGameResults.wordsTotal})`,
    }).from(kotaGameResults).where(eq(kotaGameResults.userId, user!.id));
    return {
      success: true, words,
      recent: results.map(r => ({ game: r.game, title: r.title, difficulty: r.difficulty, score: r.score, maxScore: r.maxScore, stars: r.stars, wordsFound: r.wordsFound, wordsTotal: r.wordsTotal, secretWord: r.secretSolved ? r.secretWord : null, xp: r.xp, createdAt: r.createdAt })),
      restoredScrolls: Number(counts?.gulungan ?? 0),
      clearedFloors: Number(counts?.lantai ?? 0),
    };
  });

function openSession(body: unknown, userId: number, set: { status?: number | string }) {
  const s = gulunganSessions.get(String((body as any)?.sessionId ?? ""));
  if (!s || s.userId !== userId || s.finished || Date.now() - s.createdAt > SESSION_TTL_MS) {
    set.status = 404;
    return { error: "Gulungan tidak ditemukan atau sudah berakhir. Mulai gulungan baru." } as const;
  }
  return s;
}
