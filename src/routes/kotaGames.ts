// Gedung permainan Logos World yang mengambil soal langsung dari Bank Soal (bukan dari proyek tim):
// - Lingkaran Ahli Taurat (TTS) di serambi Bait Allah: /api/kota/gulungan/* (nama jalur lama tetap dipakai)
// - Gulungan Rusak (Word Search sambil berjalan, dulu Lantai Huruf) di dalam Rumah Penyalin: /api/kota/lantai/*
// - Tembok Nehemia (Fill the Blank, tembok dibangun bersama) di tembok barat kota: /api/kota/tembok/*
// - Penjaga Gerbang (Quiz, cap di surat jalan) di keempat gerbang kota: /api/kota/gerbang/*
// - Kamus Kata: kata yang sudah dikumpulkan pemain: /api/kota/kamus
// Setiap gedung juga bisa dimainkan "per tema" (satu Paket Soal terbit, body.paketId), dan setiap soal membawa
// keterangan sumber (paket, penyusun, peninjau; null = soal lama) dari src/utils/paketKota.ts.
// Sesi permainan disimpan di memori server (hilang jika server dimulai ulang; permainan cukup dimulai lagi).
// Kunci jawaban dan kata rahasia tidak pernah dikirim ke browser sebelum terjawab atau permainan selesai.
import { Elysia } from "elysia";
import { jwt } from "@elysiajs/jwt";
import { and, desc, eq, gte, gt, inArray, sql } from "drizzle-orm";
import { db } from "../db/db";
import { bankSoalFtb, bankSoalQuiz, bankSoalTts, bankSoalWordSearch, gerbangAttempts, kamusKata, kotaGameResults, notifications, tembokRounds, users } from "../db/schema";
import { addXp } from "../services/xpService";
import { recordActivity } from "../services/streakService";
import {
  makeGulungan, makeGulunganPaket, publicGulungan, clueCells, maxScore, starsFor, type BankLevel, type GulunganPuzzle,
  HINT_COST, MAX_HINTS, SECRET_BASE, SECRET_PER_EMPTY, WRONG_SECRET_COST, MAX_SECRET_GUESSES,
} from "../utils/gulungan";
import { cleanAnswer } from "../../public/js/puzzle-grid.js";
import { makeFloor, publicFloor, matchSegment, lantaiScore, todayThemeIndex, TIME_LIMIT_SEC, type LantaiFloor, type LantaiTheme } from "../utils/lantaiHuruf";
import { missionDay } from "../utils/dailyMissions";
import { weekStart, dayStart } from "../utils/timezone";
import { pickRound, pickPaketRound, mainLevel, publicQuestion, checkBlanks, stonesFor, roundXp, roundsLeft, wallProgress, DAILY_ROUNDS, type FtbQuestion } from "../utils/tembok";
import { paketYerusalem, gedungYerusalem, sumberOf, type Sumber } from "../utils/paketKota";
import { cekContohToken } from "../utils/contohSoal";
import { catatJawaban } from "../services/jawabanSoalService";
import {
  GATE_INFO, GATE_KEYS, isGateKey, pickQuiz, pickPaketQuiz, PAKET_MIN, attemptsLeft, hasPassed, isLate, attemptXp, GERBANG_BADGE_TEXT,
  QUIZ_SIZE, PASS_MIN, ANSWER_SEC, DAILY_ATTEMPTS, type GateKey, type BankQuiz,
} from "../utils/gerbang";
import { arrangeOptions, randomOptionOrder, toShownLetter, toOriginalLetter } from "../utils/level";

export const KAMUS_XP_PER_WORD = 5;   // XP untuk setiap kata baru di Kamus Kata
export const COMPLETE_BONUS_XP = 10;  // permainan tuntas (TTS: semua soal + topik; Word Search: semua kata)
export const BONUS_PER_DAY = 5;       // bonus penyelesaian paling banyak 5 kali per 24 jam
const SESSION_TTL_MS = 2 * 60 * 60 * 1000;
const LEVELS: BankLevel[] = ["MUDAH", "SEDANG", "SULIT"];
const LEVEL_NAME: Record<BankLevel, string> = { MUDAH: "Mudah", SEDANG: "Sedang", SULIT: "Sulit" };

type GulunganSession = {
  id: string; userId: number; createdAt: number; puzzle: GulunganPuzzle; paket: string | null;
  solved: Set<number>; revealed: Set<string>; hints: number; secretGuesses: number;
  secretSolved: boolean; secretBonus: number; penalty: number; finished: boolean;
};
const gulunganSessions = new Map<string, GulunganSession>();

type LantaiSession = {
  id: string; userId: number; createdAt: number; floor: LantaiFloor;
  found: Set<number>; marks: number; finished: boolean;
};
const lantaiSessions = new Map<string, LantaiSession>();
const MAX_MARKS = 300;      // batas tandai per permainan (mencegah menebak semua garis secara otomatis)
const LATE_GRACE_MS = 3000; // tandai yang terkirim sesaat setelah waktu habis masih diterima

type TembokSession = {
  id: string; userId: number; createdAt: number; level: BankLevel; questions: FtbQuestion[]; paket: string | null;
  answered: Map<number, boolean>; streak: number; stones: number; finished: boolean;
  counted: boolean; // false = ronde latihan: jawaban tetap dicek, tetapi tidak memasang batu
};

// Ronde terhitung milik pemain sejak pukul 00.00 WITA hari ini
async function roundsToday(userId: number, tx: Pick<typeof db, "select"> = db) {
  const [row] = await tx.select({ n: sql<number>`COUNT(*)` }).from(tembokRounds)
    .where(and(eq(tembokRounds.userId, userId), eq(tembokRounds.counted, true), gte(tembokRounds.createdAt, dayStart())));
  return Number(row?.n ?? 0);
}
const tembokSessions = new Map<string, TembokSession>();

// Penjaga Gerbang: soal dikirim satu per satu. askedAt = waktu soal yang sedang berjalan pertama kali dikirim
// (batas 20 detik dicek di server; meminta soal yang sama lagi tidak memulai ulang waktunya).
type GerbangSession = {
  id: string; userId: number; createdAt: number; gate: GateKey; attemptId: number;
  latihan: boolean; // "Latihan tema" (satu Paket Soal): tanpa cap, tanpa XP, tidak memakai jatah percobaan
  questions: { q: BankQuiz; order: string; sumber: Sumber | null }[]; index: number; shown: boolean; askedAt: number; correct: number; finished: boolean;
};
const gerbangSessions = new Map<string, GerbangSession>();

function gerbangQuestion(s: GerbangSession) {
  const { q, order, sumber } = s.questions[s.index]!;
  const shown = arrangeOptions(q, order);
  if (!s.shown) { s.shown = true; s.askedAt = Date.now(); }
  const timeLeft = Math.max(0, Math.ceil(ANSWER_SEC - (Date.now() - s.askedAt) / 1000));
  return { number: s.index + 1, total: s.questions.length, timeLimit: ANSWER_SEC, timeLeft, question: q.question,
    options: { A: shown.optionA, B: shown.optionB, C: shown.optionC, D: shown.optionD }, sumber };
}

// Surat jalan seorang pemain: cap tiap gerbang (waktu lulus pertama) dan sisa percobaan hari ini
async function suratJalan(userId: number, tx: Pick<typeof db, "select"> = db) {
  const stamps = await tx.select({ gate: gerbangAttempts.gate, at: sql<Date>`MIN(${gerbangAttempts.createdAt})` }).from(gerbangAttempts)
    .where(and(eq(gerbangAttempts.userId, userId), eq(gerbangAttempts.passed, true))).groupBy(gerbangAttempts.gate);
  const today = await tx.select({ gate: gerbangAttempts.gate, n: sql<number>`COUNT(*)` }).from(gerbangAttempts)
    .where(and(eq(gerbangAttempts.userId, userId), gte(gerbangAttempts.createdAt, dayStart()))).groupBy(gerbangAttempts.gate);
  return GATE_KEYS.map((key) => {
    const st = stamps.find((r) => r.gate === key);
    const used = Number(today.find((r) => r.gate === key)?.n ?? 0);
    return { key, ...GATE_INFO[key], stamped: !!st, stampedAt: st ? new Date(st.at) : null, attemptsLeft: attemptsLeft(used) };
  });
}

// Keadaan tembok bersama + tukang terbaik minggu ini (nama tampilan, bukan username); disimpan sebentar
let tembokCache: { at: number; value: Awaited<ReturnType<typeof loadTembok>> } | null = null;
async function loadTembok() {
  const [sum] = await db.select({ n: sql<number>`COALESCE(SUM(${tembokRounds.stones}), 0)` }).from(tembokRounds);
  const top = await db.select({ name: users.name, stones: sql<number>`SUM(${tembokRounds.stones})` })
    .from(tembokRounds).innerJoin(users, eq(users.id, tembokRounds.userId))
    .where(gte(tembokRounds.createdAt, weekStart()))
    .groupBy(users.id, users.name).having(sql`SUM(${tembokRounds.stones}) > 0`).orderBy(sql`SUM(${tembokRounds.stones}) DESC`).limit(5);
  return { ...wallProgress(Number(sum?.n ?? 0)), topWeek: top.map((t) => ({ name: t.name, stones: Number(t.stones) })) };
}
async function tembokState(fresh = false) {
  if (fresh || !tembokCache || Date.now() - tembokCache.at > 10_000) tembokCache = { at: Date.now(), value: await loadTembok() };
  return tembokCache.value;
}

function sweepSessions() {
  const now = Date.now();
  for (const map of [gulunganSessions, lantaiSessions, tembokSessions, gerbangSessions] as Map<string, { createdAt: number }>[])
    for (const [id, s] of map) if (now - s.createdAt > SESSION_TTL_MS) map.delete(id);
}

// ---------- Gulungan Rusak: tema dari Bank Word Search ----------
async function loadThemes(): Promise<(LantaiTheme & { paketId: number | null })[]> {
  return db.select({ id: bankSoalWordSearch.id, theme: bankSoalWordSearch.theme, description: bankSoalWordSearch.description, difficulty: bankSoalWordSearch.difficulty, words: bankSoalWordSearch.words, paketId: bankSoalWordSearch.paketId })
    .from(bankSoalWordSearch).orderBy(bankSoalWordSearch.id);
}
// Lantai hari ini sama untuk semua pemain; disimpan sebentar supaya tidak disusun ulang di setiap kunjungan Kota
let todayCache: { key: string; at: number; floor: LantaiFloor | null; sumber: Sumber | null; themes: { id: number; theme: string; difficulty: string; count: number; sumber: Sumber | null }[] } | null = null;
async function todayFloor() {
  const day = missionDay();
  if (todayCache && todayCache.key === day && Date.now() - todayCache.at < 5 * 60 * 1000) return todayCache;
  const themes = await loadThemes();
  const start = todayThemeIndex(themes.length, day);
  let floor: LantaiFloor | null = null;
  for (let i = 0; i < themes.length && !floor; i++) floor = makeFloor(themes[(start + i) % themes.length]!);
  const list = await Promise.all(themes.map(async (t) => {
    let count = 0;
    try { count = (JSON.parse(t.words) as unknown[]).length; } catch { /* abaikan */ }
    return { id: t.id, theme: t.theme, difficulty: t.difficulty, count, sumber: await sumberOf(t.paketId) };
  }));
  const todayTheme = floor ? list.find((t) => t.id === floor!.themeId) : undefined;
  todayCache = { key: day, at: Date.now(), floor, sumber: todayTheme?.sumber ?? null, themes: list };
  return todayCache;
}

function lantaiTimeLeft(s: LantaiSession) {
  return TIME_LIMIT_SEC[s.floor.level] - (Date.now() - s.createdAt) / 1000;
}
function lantaiState(s: LantaiSession) {
  const left = Math.max(0, lantaiTimeLeft(s));
  return { found: s.found.size, total: s.floor.words.length, score: lantaiScore(s.floor, s.found.size, left).score, timeLeft: Math.ceil(left) };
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
export async function addToKamus(tx: Tx, userId: number,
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
  // Papan Gulungan Rusak terbuka untuk tamu juga: semua pengunjung Kota melihat huruf lantai hari ini
  // (hanya huruf dan daftar kata; letak kata dan penjelasan tidak dikirim)
  // Papan Tembok Nehemia juga terbuka untuk tamu: tinggi tembok bersama dan tukang terbaik minggu ini
  .get("/tembok/papan", async () => ({ success: true, ...(await tembokState()) }))
  .get("/lantai/papan", async () => {
    const today = await todayFloor();
    return { success: true, today: today.floor ? { ...publicFloor(today.floor), sumber: today.sumber } : null, themes: today.themes };
  })
  // Contoh soal halaman depan (terbuka untuk tamu): hanya soal yang tandanya dibuat server (src/utils/contohSoal.ts)
  .post("/contoh/jawab", async ({ body, set }) => {
    const id = Number((body as any)?.id);
    if (!cekContohToken(id, (body as any)?.token)) { set.status = 400; return { error: "Contoh soal tidak dikenal. Muat ulang halaman." }; }
    const [q] = await db.select().from(bankSoalQuiz).where(eq(bankSoalQuiz.id, id));
    if (!q) { set.status = 404; return { error: "Contoh soal ini sudah tidak ada. Muat ulang halaman." }; }
    const picked = String((body as any)?.jawaban ?? "").toUpperCase();
    return { success: true, isCorrect: picked === q.correctAnswer, correctAnswer: q.correctAnswer, explanation: q.explanation ?? "" };
  })
  .derive(async ({ jwt, cookie }) => {
    const payload = cookie.auth?.value ? await jwt.verify(cookie.auth.value as string) : null;
    return { user: payload ? { id: Number((payload as any).id) } : null };
  })
  .onBeforeHandle(({ user, set }) => {
    if (!user) { set.status = 401; return { error: "Masuk dulu untuk bermain di gedung ini." }; }
  })

  // ---------- Panduan pemain baru: tandai sudah dilihat (hanya akun sendiri, id dari token) ----------
  .post("/panduan/selesai", async ({ user }) => {
    await db.update(users).set({ hasOnboarded: true }).where(eq(users.id, user!.id));
    return { success: true };
  })

  // ---------- Paket Soal terbit per bentuk soal (pilihan "Main per tema") ----------
  // ?gedung=<kunci gedung Yerusalem> = hanya paket untuk gedung itu (src/utils/tempatPaket.ts)
  .get("/paket", async ({ query }) => ({ success: true, minSoal: PAKET_MIN, paket: await paketYerusalem(gedungYerusalem((query as any)?.gedung)) }))

  // ---------- Lingkaran Ahli Taurat (TTS) ----------
  // Mulai: tingkat (soal acak dari seluruh Bank) atau paketId (semua soal satu Paket Soal TTS)
  .post("/gulungan/mulai", async ({ body, user, set }) => {
    const paketId = Number((body as any)?.paketId ?? 0);
    const level = String((body as any)?.tingkat ?? "").toUpperCase() as BankLevel;
    if (!paketId && !LEVELS.includes(level)) { set.status = 400; return { error: "Tingkat tidak valid" }; }
    const bank = (await db.select({ id: bankSoalTts.id, clue: bankSoalTts.clue, answer: bankSoalTts.answer, difficulty: bankSoalTts.difficulty, explanation: bankSoalTts.explanation, paketId: bankSoalTts.paketId }).from(bankSoalTts))
      .map(b => ({ ...b, answer: cleanAnswer(b.answer) }));
    const paket = paketId ? await sumberOf(paketId) : null;
    if (paketId && !paket) { set.status = 404; return { error: "Paket tema tidak ditemukan atau sudah ditarik." }; }
    const puzzle = paketId ? makeGulunganPaket(bank.filter(b => b.paketId === paketId), bank) : makeGulungan(bank, level);
    if (!puzzle) { set.status = 503; return { error: paketId ? "Paket tema ini belum bisa disusun menjadi diskusi. Coba paket lain." : "Bank Soal TTS belum cukup untuk menyusun diskusi tingkat ini." }; }
    sweepSessions();
    // Satu pemain hanya punya satu gulungan yang sedang dikerjakan
    for (const [id, s] of gulunganSessions) if (s.userId === user!.id) gulunganSessions.delete(id);
    const session: GulunganSession = {
      id: crypto.randomUUID(), userId: user!.id, createdAt: Date.now(), puzzle, paket: paket?.paket ?? null,
      solved: new Set(), revealed: new Set(), hints: 0, secretGuesses: 0, secretSolved: false, secretBonus: 0, penalty: 0, finished: false,
    };
    gulunganSessions.set(session.id, session);
    const pub = publicGulungan(puzzle);
    const clues = await Promise.all(pub.clues.map(async (c, i) => ({ ...c, sumber: await sumberOf(puzzle.clues[i]!.paketId) })));
    return { success: true, sessionId: session.id, paket, puzzle: { ...pub, clues }, state: sessionState(session) };
  })

  .post("/gulungan/jawab", ({ body, user, set }) => {
    const s = openSession(gulunganSessions, body, user!.id, set);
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
    const s = openSession(gulunganSessions, body, user!.id, set);
    if ("error" in s) return s;
    if (s.hints >= MAX_HINTS) { set.status = 400; return { error: "Petunjuk sudah habis." }; }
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
    const s = openSession(gulunganSessions, body, user!.id, set);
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
    const s = openSession(gulunganSessions, body, user!.id, set);
    if ("error" in s) return s;
    s.finished = true;
    gulunganSessions.delete(s.id);
    const p = s.puzzle;
    // Catatan jawaban per pertanyaan TTS: benar = terjawab sampai permainan selesai (boleh mencoba berkali-kali)
    void catatJawaban(p.clues.map((c, i) => ({ userId: user!.id, bentuk: "TTS" as const, soalId: c.bankId, gedung: "AHLI_TAURAT" as const, benar: s.solved.has(i) })));
    const score = sessionScore(s);
    const max = maxScore(p);
    const stars = starsFor(score, max);
    const perfect = s.solved.size === p.clues.length && s.secretSolved;
    const title = s.paket ? `Diskusi tema: ${s.paket}` : `Diskusi ${LEVEL_NAME[p.level]}`;
    const entries = p.clues.filter((_, i) => s.solved.has(i))
      .map(c => ({ word: c.answer, explanation: c.explanation, source: "TTS" as const, sourceTitle: c.clue }));
    if (s.secretSolved) entries.push({ word: p.secret.word, explanation: p.secret.explanation, source: "TTS", sourceTitle: p.secret.clue });

    const result = await db.transaction(async (tx) => {
      const newWords = await addToKamus(tx, user!.id, entries);
      let bonusXp = 0;
      if (perfect) bonusXp = await dailyBonus(tx, user!.id);
      const xp = newWords.length * KAMUS_XP_PER_WORD + bonusXp;
      await tx.insert(kotaGameResults).values({
        userId: user!.id, game: "GULUNGAN", title: title.slice(0, 255), difficulty: p.level, score, maxScore: max, stars,
        wordsFound: s.solved.size, wordsTotal: p.clues.length, secretWord: p.secret.word, secretSolved: s.secretSolved, xp, bonusXp,
      });
      await addXp(tx, user!.id, xp, "GAME", `Lingkaran Ahli Taurat · ${s.paket ?? LEVEL_NAME[p.level]}`.slice(0, 255));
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

  // ---------- Gulungan Rusak (Word Search) ----------
  // Mulai: tema pilihan pemain (themeId) atau tema hari ini
  .post("/lantai/mulai", async ({ body, user, set }) => {
    const themeId = Number((body as any)?.themeId ?? 0);
    let floor: LantaiFloor | null;
    let sumber: Sumber | null;
    if (themeId) {
      const [theme] = (await loadThemes()).filter((t) => t.id === themeId);
      if (!theme) { set.status = 404; return { error: "Tema tidak ditemukan." }; }
      floor = makeFloor(theme);
      sumber = await sumberOf(theme.paketId);
    } else ({ floor, sumber } = await todayFloor());
    if (!floor) { set.status = 503; return { error: "Bank Word Search belum berisi tema yang bisa dipakai." }; }
    sweepSessions();
    for (const [id, s] of lantaiSessions) if (s.userId === user!.id) lantaiSessions.delete(id);
    const session: LantaiSession = { id: crypto.randomUUID(), userId: user!.id, createdAt: Date.now(), floor, found: new Set(), marks: 0, finished: false };
    lantaiSessions.set(session.id, session);
    return { success: true, sessionId: session.id, floor: { ...publicFloor(floor), sumber }, state: lantaiState(session) };
  })

  // Tandai: huruf pertama (r1,c1) sampai huruf terakhir (r2,c2)
  .post("/lantai/tandai", ({ body, user, set }) => {
    const s = openSession(lantaiSessions, body, user!.id, set);
    if ("error" in s) return s;
    if (lantaiTimeLeft(s) * 1000 < -LATE_GRACE_MS) { set.status = 400; return { error: "Waktu sudah habis.", state: lantaiState(s) }; }
    if (++s.marks > MAX_MARKS) { set.status = 429; return { error: "Terlalu banyak tanda. Selesaikan permainan ini dulu." }; }
    const b = body as any;
    const { index, cells } = matchSegment(s.floor, s.found, Number(b.r1), Number(b.c1), Number(b.r2), Number(b.c2));
    if (!cells) return { success: true, correct: false, reason: "Huruf pertama dan terakhir harus segaris: mendatar, menurun, atau miring.", state: lantaiState(s) };
    if (index < 0) return { success: true, correct: false, reason: "Bukan kata yang dicari.", state: lantaiState(s) };
    s.found.add(index);
    const w = s.floor.words[index]!;
    return { success: true, correct: true, index, word: w.word, explanation: w.explanation, cells, state: lantaiState(s) };
  })

  .post("/lantai/selesai", async ({ body, user, set }) => {
    const s = openSession(lantaiSessions, body, user!.id, set);
    if ("error" in s) return s;
    s.finished = true;
    lantaiSessions.delete(s.id);
    const f = s.floor;
    // Catatan jawaban Word Search: satu baris per kata dalam tema (soal_id = id tema)
    void catatJawaban(f.words.map((w, i) => ({ userId: user!.id, bentuk: "WS" as const, soalId: f.themeId, gedung: "GULUNGAN_RUSAK" as const, benar: s.found.has(i), kata: w.word })));
    const left = Math.max(0, lantaiTimeLeft(s));
    const { score, timeBonus, maxScore: max } = lantaiScore(f, s.found.size, left);
    const stars = starsFor(s.found.size, f.words.length);
    const perfect = s.found.size === f.words.length;
    const entries = f.words.filter((_, i) => s.found.has(i))
      .map((w) => ({ word: w.word, explanation: w.explanation, source: "WORD_SEARCH" as const, sourceTitle: f.theme }));
    const result = await db.transaction(async (tx) => {
      const newWords = await addToKamus(tx, user!.id, entries);
      let bonusXp = 0;
      if (perfect) bonusXp = await dailyBonus(tx, user!.id);
      const xp = newWords.length * KAMUS_XP_PER_WORD + bonusXp;
      await tx.insert(kotaGameResults).values({
        userId: user!.id, game: "LANTAI", title: f.theme.slice(0, 255), difficulty: f.level, score, maxScore: max, stars,
        wordsFound: s.found.size, wordsTotal: f.words.length, secretWord: null, secretSolved: false, xp, bonusXp,
      });
      await addXp(tx, user!.id, xp, "GAME", `Gulungan Rusak · ${f.theme}`.slice(0, 255));
      return { newWords, xp, bonusXp };
    });
    await recordActivity(user!.id);
    return {
      success: true, score, maxScore: max, timeBonus, stars, perfect,
      xp: result.xp, bonusXp: result.bonusXp, newWords: result.newWords,
      words: f.words.map((w, i) => ({ word: w.word, explanation: w.explanation, cells: w.cells, found: s.found.has(i) })),
    };
  })

  // ---------- Tembok Nehemia ----------
  // Mulai: tingkat (soal acak dari seluruh Bank) atau paketId (soal satu Paket Soal FTB, semua tingkat).
  // Ronde per tema mengikuti aturan biasa (jatah harian, batu per tingkat soal).
  .post("/tembok/mulai", async ({ body, user, set }) => {
    const paketId = Number((body as any)?.paketId ?? 0);
    const tingkat = String((body as any)?.tingkat ?? "").toUpperCase() as BankLevel;
    if (!paketId && !LEVELS.includes(tingkat)) { set.status = 400; return { error: "Tingkat tidak valid" }; }
    const paket = paketId ? await sumberOf(paketId) : null;
    if (paketId && !paket) { set.status = 404; return { error: "Paket tema tidak ditemukan atau sudah ditarik." }; }
    const cols = { id: bankSoalFtb.id, fullText: bankSoalFtb.fullText, answers: bankSoalFtb.answers, difficulty: bankSoalFtb.difficulty, paketId: bankSoalFtb.paketId };
    const questions = paketId
      ? pickPaketRound(await db.select(cols).from(bankSoalFtb).where(eq(bankSoalFtb.paketId, paketId)))
      : pickRound(await db.select(cols).from(bankSoalFtb).where(eq(bankSoalFtb.difficulty, tingkat)), tingkat);
    if (questions.length < PAKET_MIN) { set.status = 503; return { error: paketId ? "Paket tema ini belum cukup soalnya (minimal 3)." : "Bank Soal FTB belum cukup untuk tingkat ini." }; }
    const level = paketId ? mainLevel(questions) : tingkat;
    sweepSessions();
    for (const [id, s] of tembokSessions) if (s.userId === user!.id) tembokSessions.delete(id);
    const left = roundsLeft(await roundsToday(user!.id));
    const session: TembokSession = { id: crypto.randomUUID(), userId: user!.id, createdAt: Date.now(), level, questions, paket: paket?.paket ?? null, answered: new Map(), streak: 0, stones: 0, finished: false, counted: left > 0 };
    tembokSessions.set(session.id, session);
    const shown = await Promise.all(questions.map(async (q) => ({ ...publicQuestion(q), level: q.level, sumber: await sumberOf(q.paketId) })));
    return { success: true, sessionId: session.id, level, paket, counted: session.counted, roundsLeft: left, questions: shown };
  })

  // Jatah ronde hari ini (untuk layar papan)
  .get("/tembok/saya", async ({ user }) => {
    const done = await roundsToday(user!.id);
    return { success: true, roundsToday: done, roundsLeft: roundsLeft(done), dailyRounds: DAILY_ROUNDS };
  })

  // Satu kali jawab per soal; jawaban benar memasang batu (bonus setiap 3 benar berturut-turut)
  .post("/tembok/jawab", ({ body, user, set }) => {
    const s = openSession(tembokSessions, body, user!.id, set);
    if ("error" in s) return s;
    const index = Number((body as any).index);
    const q = s.questions[index];
    if (!q || !Number.isInteger(index)) { set.status = 400; return { error: "Soal tidak ditemukan" }; }
    if (s.answered.has(index)) { set.status = 400; return { error: "Soal ini sudah dijawab." }; }
    const { correct, details } = checkBlanks(q, (body as any).answers);
    s.answered.set(index, correct);
    void catatJawaban([{ userId: user!.id, bentuk: "FTB", soalId: q.id, gedung: "TEMBOK", benar: correct }]);
    s.streak = correct ? s.streak + 1 : 0;
    const stones = correct && s.counted ? stonesFor(q.level, s.streak) : 0;
    s.stones += stones;
    const right = [...s.answered.values()].filter(Boolean).length;
    return { success: true, correct, details, stones, streak: s.streak, state: { answered: s.answered.size, total: s.questions.length, correct: right, stones: s.stones } };
  })

  .post("/tembok/selesai", async ({ body, user, set }) => {
    const s = openSession(tembokSessions, body, user!.id, set);
    if ("error" in s) return s;
    s.finished = true;
    tembokSessions.delete(s.id);
    const correct = [...s.answered.values()].filter(Boolean).length;
    const before = (await tembokState(true)).totalStones;
    const saved = await db.transaction(async (tx) => {
      // Dicek lagi saat selesai: jatah bisa habis oleh ronde lain yang selesai lebih dulu
      const done = await roundsToday(user!.id, tx);
      const counted = s.counted && done < DAILY_ROUNDS;
      const stones = counted ? s.stones : 0;
      const xp = roundXp(correct, s.questions.length, counted);
      await tx.insert(tembokRounds).values({ userId: user!.id, level: s.level, correct, total: s.questions.length, stones, xp, counted });
      if (xp > 0) await addXp(tx, user!.id, xp, "GAME", `Tembok Nehemia · ${s.paket ?? LEVEL_NAME[s.level]}`.slice(0, 255));
      return { counted, stones, xp, roundsLeft: roundsLeft(done + (counted ? 1 : 0)) };
    });
    await recordActivity(user!.id);
    const wall = await tembokState(true);
    const sectionOf = (n: number) => Math.floor(n / wall.perSection);
    return {
      success: true, correct, total: s.questions.length, stones: saved.stones, xp: saved.xp, counted: saved.counted, roundsLeft: saved.roundsLeft,
      sectionFinishedNow: wall.totalStones > before && sectionOf(wall.totalStones) > sectionOf(before) ? sectionOf(wall.totalStones) : 0,
      wallFinishedNow: before < wall.target && wall.totalStones >= wall.target, wall,
    };
  })

  // ---------- Penjaga Gerbang ----------
  .get("/gerbang/saya", async ({ user }) => {
    const gates = await suratJalan(user!.id);
    return { success: true, gates, dailyAttempts: DAILY_ATTEMPTS, quizSize: QUIZ_SIZE, passMin: PASS_MIN, badge: gates.every((g) => g.stamped) };
  })

  // Percobaan dicatat saat dimulai, jadi percobaan yang ditinggalkan di tengah jalan tetap terhitung
  // Latihan tema (body.paketId): soal satu Paket Soal Quiz, tanpa cap, tanpa XP, tidak memakai jatah percobaan
  .post("/gerbang/mulai", async ({ body, user, set }) => {
    const gate = String((body as any)?.gerbang ?? "").toUpperCase();
    if (!isGateKey(gate)) { set.status = 400; return { error: "Gerbang tidak dikenal" }; }
    const info = GATE_INFO[gate];
    const paketId = Number((body as any)?.paketId ?? 0);
    if (paketId) {
      const paket = await sumberOf(paketId);
      if (!paket) { set.status = 404; return { error: "Paket tema tidak ditemukan atau sudah ditarik." }; }
      const picked = pickPaketQuiz(await db.select().from(bankSoalQuiz).where(eq(bankSoalQuiz.paketId, paketId)) as BankQuiz[]);
      if (picked.length < PAKET_MIN) { set.status = 503; return { error: "Paket tema ini belum cukup soalnya (minimal 3)." }; }
      sweepSessions();
      for (const [id, s] of gerbangSessions) if (s.userId === user!.id) gerbangSessions.delete(id);
      const s: GerbangSession = {
        id: crypto.randomUUID(), userId: user!.id, createdAt: Date.now(), gate, attemptId: 0, latihan: true,
        questions: picked.map((q) => ({ q, order: randomOptionOrder(), sumber: paket })), index: 0, shown: false, askedAt: 0, correct: 0, finished: false,
      };
      gerbangSessions.set(s.id, s);
      return { success: true, sessionId: s.id, gate, latihan: true, paket, passMin: PASS_MIN, question: gerbangQuestion(s) };
    }
    const bank = await db.select().from(bankSoalQuiz).where(eq(bankSoalQuiz.difficulty, info.level));
    const picked = pickQuiz(bank as BankQuiz[], info.level);
    if (picked.length < QUIZ_SIZE) { set.status = 503; return { error: "Bank Soal Quiz belum cukup untuk gerbang ini." }; }
    const withSumber = await Promise.all(picked.map(async (q) => ({ q, order: randomOptionOrder(), sumber: await sumberOf(q.paketId) })));
    sweepSessions();
    for (const [id, s] of gerbangSessions) if (s.userId === user!.id) gerbangSessions.delete(id);
    const attemptId = await db.transaction(async (tx) => {
      const [row] = await tx.select({ n: sql<number>`COUNT(*)` }).from(gerbangAttempts)
        .where(and(eq(gerbangAttempts.userId, user!.id), eq(gerbangAttempts.gate, gate), gte(gerbangAttempts.createdAt, dayStart())));
      if (attemptsLeft(Number(row?.n ?? 0)) <= 0) return 0;
      const [res] = await tx.insert(gerbangAttempts).values({ userId: user!.id, gate, total: QUIZ_SIZE });
      return Number(res.insertId);
    });
    if (!attemptId) { set.status = 429; return { error: `Kesempatanmu di ${info.name} hari ini sudah habis (${DAILY_ATTEMPTS} kali). Datang lagi besok.` }; }
    const s: GerbangSession = {
      id: crypto.randomUUID(), userId: user!.id, createdAt: Date.now(), gate, attemptId, latihan: false,
      questions: withSumber, index: 0, shown: false, askedAt: 0, correct: 0, finished: false,
    };
    gerbangSessions.set(s.id, s);
    return { success: true, sessionId: s.id, gate, passMin: PASS_MIN, question: gerbangQuestion(s) };
  })

  // Soal yang sedang berjalan (dipanggil setelah pemain selesai membaca penjelasan soal sebelumnya)
  .post("/gerbang/soal", ({ body, user, set }) => {
    const s = openSession(gerbangSessions, body, user!.id, set);
    if ("error" in s) return s;
    return { success: true, question: gerbangQuestion(s) };
  })

  // Menjawab soal yang sedang berjalan (sekali saja). Jawaban setelah 20 detik dihitung salah.
  // Soal terakhir langsung menutup percobaan: nilai disimpan, cap dan XP diberikan.
  .post("/gerbang/jawab", async ({ body, user, set }) => {
    const s = openSession(gerbangSessions, body, user!.id, set);
    if ("error" in s) return s;
    if (!s.shown || Number((body as any).nomor) !== s.index + 1) { set.status = 400; return { error: "Soal ini sudah dijawab." }; }
    const { q, order } = s.questions[s.index]!;
    const timeUp = isLate(s.askedAt, Date.now());
    const picked = String((body as any).jawaban ?? "").toUpperCase();
    const correct = !timeUp && ["A", "B", "C", "D"].includes(picked) && toOriginalLetter(picked, order) === q.correctAnswer;
    if (correct) s.correct++;
    void catatJawaban([{ userId: user!.id, bentuk: "QUIZ", soalId: q.id, gedung: "GERBANG", benar: correct, detik: Math.min(Date.now() - s.askedAt, ANSWER_SEC * 1000) / 1000 }]);
    const feedback = { correct, timeUp, answer: toShownLetter(q.correctAnswer, order), explanation: q.explanation ?? "" };
    s.index++;
    s.shown = false;
    if (s.index < s.questions.length) return { success: true, ...feedback, score: s.correct, done: false };
    s.finished = true;
    gerbangSessions.delete(s.id);
    if (s.latihan) {
      await recordActivity(user!.id);
      return {
        success: true, ...feedback, score: s.correct, done: true,
        result: { latihan: true, correct: s.correct, total: s.questions.length, passed: false, passMin: PASS_MIN, xp: 0, firstStamp: false, badgeNow: false, gates: await suratJalan(user!.id) },
      };
    }
    const passed = hasPassed(s.correct);
    const result = await db.transaction(async (tx) => {
      const before = await suratJalan(user!.id, tx);
      const firstStamp = passed && !before.find((g) => g.key === s.gate)!.stamped;
      const completesAll = firstStamp && before.filter((g) => g.stamped).length === GATE_KEYS.length - 1;
      const xp = attemptXp(s.correct, firstStamp, completesAll);
      await tx.update(gerbangAttempts).set({ correct: s.correct, passed, xp }).where(eq(gerbangAttempts.id, s.attemptId));
      if (xp > 0) await addXp(tx, user!.id, xp, "GAME", `Penjaga Gerbang · ${GATE_INFO[s.gate].name}`);
      if (completesAll) await tx.insert(notifications).values({ userId: user!.id, message: GERBANG_BADGE_TEXT });
      return { firstStamp, completesAll, xp };
    });
    await recordActivity(user!.id);
    const gates = await suratJalan(user!.id);
    return {
      success: true, ...feedback, score: s.correct, done: true,
      result: { correct: s.correct, total: s.questions.length, passed, passMin: PASS_MIN, xp: result.xp, firstStamp: result.firstStamp, badgeNow: result.completesAll, gates },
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

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

// Bonus penyelesaian (Gulungan dan Lantai bersama) paling banyak BONUS_PER_DAY kali per 24 jam
async function dailyBonus(tx: Tx, userId: number) {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [row] = await tx.select({ n: sql<number>`COUNT(*)` }).from(kotaGameResults)
    .where(and(eq(kotaGameResults.userId, userId), gte(kotaGameResults.createdAt, since), gt(kotaGameResults.bonusXp, 0)));
  return Number(row?.n ?? 0) < BONUS_PER_DAY ? COMPLETE_BONUS_XP : 0;
}

function openSession<T extends { userId: number; finished: boolean; createdAt: number }>(
  map: Map<string, T>, body: unknown, userId: number, set: { status?: number | string }) {
  const s = map.get(String((body as any)?.sessionId ?? ""));
  if (!s || s.userId !== userId || s.finished || Date.now() - s.createdAt > SESSION_TTL_MS) {
    set.status = 404;
    const m = map as Map<string, unknown>;
    const error = m === gulunganSessions ? "Diskusi tidak ditemukan atau sudah berakhir. Mulai diskusi baru di Lingkaran Ahli Taurat."
      : m === gerbangSessions ? "Ujian gerbang tidak ditemukan atau sudah berakhir. Bicara lagi dengan penjaga gerbang."
      : "Permainan tidak ditemukan atau sudah berakhir. Mulai lagi dari papannya.";
    return { error } as const;
  }
  return s;
}
