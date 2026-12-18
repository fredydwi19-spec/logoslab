// Arena Duel di Logos World (sejak 17 Des 2026): /api/duels/*. Wajib login.
// Penantang memilih tema (Paket Soal Quiz terbit) atau tingkat soal Bank, menjawab 10 soal (20 detik per soal),
// lalu mendapat tautan /kota?duel=<id>. Lawan yang membuka tautan menjawab soal yang sama dengan urutan yang sama.
// Pemenang: jawaban benar terbanyak; kalau sama, waktu menjawab paling singkat; kalau sama juga, seri. Pemenang +100 XP.
// Sesi menjawab disimpan di memori server; kunci jawaban dan waktu dicek di server. Duel tersimpan di tabel quiz_duels.
import { Elysia } from "elysia";
import { jwt } from "@elysiajs/jwt";
import { db } from "../db/db";
import { users, quizDuels } from "../db/schema";
import { eq, or, desc, and, inArray } from "drizzle-orm";
import { addXp } from "../services/xpService";
import { recordActivity } from "../services/streakService";
import { readPilihan, soalUntukPilihan, soalDariId, type SoalQuizKota } from "../utils/kotaQuiz";
import { ANSWER_SEC, isLate } from "../utils/gerbang";
import { duelWinner, DUEL_SIZE, DUEL_WIN_XP } from "../utils/duel";
import { catatJawaban } from "../services/jawabanSoalService";

const SESSION_TTL_MS = 2 * 60 * 60 * 1000;

type DuelSession = {
  id: string; userId: number; createdAt: number;
  duelId: string | null;            // diisi bila sesi ini menjawab tantangan orang lain
  title: string; paketId: number | null; soal: SoalQuizKota[];
  index: number; shown: boolean; askedAt: number; correct: number; timeMs: number; finished: boolean;
};
const sessions = new Map<string, DuelSession>();

function sweep() {
  const now = Date.now();
  for (const [id, s] of sessions) if (now - s.createdAt > SESSION_TTL_MS) sessions.delete(id);
}

function question(s: DuelSession) {
  const q = s.soal[s.index]!.publicQuestion;
  if (!s.shown) { s.shown = true; s.askedAt = Date.now(); }
  const timeLeft = Math.max(0, Math.ceil(ANSWER_SEC - (Date.now() - s.askedAt) / 1000));
  return { number: s.index + 1, total: s.soal.length, timeLimit: ANSWER_SEC, timeLeft, question: q.question,
    options: { A: q.optionA, B: q.optionB, C: q.optionC, D: q.optionD }, sumber: q.sumber };
}

function openSession(body: unknown, userId: number) {
  const s = sessions.get(String((body as any)?.sessionId ?? ""));
  if (!s || s.userId !== userId || s.finished || Date.now() - s.createdAt > SESSION_TTL_MS) return null;
  return s;
}

// Ringkasan duel untuk pemain (nama, bukan username). questionIds tidak dikirim.
async function duelInfo(id: string, userId: number) {
  const [d] = await db.select().from(quizDuels).where(eq(quizDuels.id, id));
  if (!d) return null;
  const ids = [d.challengerId, d.opponentId].filter((v): v is number => !!v);
  const names = new Map((await db.select({ id: users.id, name: users.name }).from(users).where(inArray(users.id, ids))).map((u) => [u.id, u.name]));
  return {
    id: d.id, title: d.title, status: d.status, total: (JSON.parse(d.questionIds) as number[]).length,
    challenger: { name: names.get(d.challengerId) ?? "Pemain", correct: d.challengerScore ?? 0, timeSec: d.challengerTimeSec ?? 0 },
    opponent: d.opponentId ? { name: names.get(d.opponentId) ?? "Pemain", correct: d.opponentScore ?? 0, timeSec: d.opponentTimeSec ?? 0 } : null,
    winner: d.winnerId === null ? null : d.winnerId === d.challengerId ? "challenger" : "opponent",
    mine: d.challengerId === userId, played: d.opponentId === userId,
  };
}

export const quizDuelsRoutes = new Elysia({ prefix: "/api/duels" })
  .use(jwt({ name: "jwt", secret: process.env.JWT_SECRET! }))
  .derive(async ({ jwt, cookie }) => {
    const payload = cookie.auth?.value ? await jwt.verify(cookie.auth.value as string) : null;
    return { user: payload ? { id: Number((payload as any).id) } : null };
  })
  .onBeforeHandle(({ user, set }) => {
    if (!user) { set.status = 401; return { error: "Masuk akun dulu untuk berduel." }; }
  })
  // Riwayat duel milik pemain (sebagai penantang atau lawan), terbaru dulu
  .get("/my-duels", async ({ user }) => {
    const rows = await db.select().from(quizDuels)
      .where(or(eq(quizDuels.challengerId, user!.id), eq(quizDuels.opponentId, user!.id)))
      .orderBy(desc(quizDuels.createdAt)).limit(50);
    const ids = [...new Set(rows.flatMap((d) => [d.challengerId, d.opponentId]).filter((v): v is number => !!v))];
    const names = new Map((ids.length ? await db.select({ id: users.id, name: users.name }).from(users).where(inArray(users.id, ids)) : []).map((u) => [u.id, u.name]));
    return {
      success: true,
      data: rows.map((d) => ({
        id: d.id, status: d.status, quizTitle: d.title, createdAt: d.createdAt,
        total: (JSON.parse(d.questionIds) as number[]).length,
        mine: d.challengerId === user!.id,
        challengerName: names.get(d.challengerId) ?? "Pemain", opponentName: d.opponentId ? names.get(d.opponentId) ?? "Pemain" : null,
        challengerScore: d.challengerScore, opponentScore: d.opponentScore,
        result: d.status !== "COMPLETED" ? "WAITING" : d.winnerId === null ? "SERI" : d.winnerId === user!.id ? "MENANG" : "KALAH",
      })),
    };
  })
  .get("/:id", async ({ params, user, set }) => {
    const info = await duelInfo(params.id, user!.id);
    if (!info) { set.status = 404; return { error: "Duel tidak ditemukan." }; }
    return { success: true, data: info };
  })
  // Mulai menjawab: { duelId } = menerima tantangan; { paketId } atau { tingkat } = membuat tantangan baru
  .post("/mulai", async ({ body, user, set }) => {
    const duelId = String((body as any)?.duelId ?? "");
    let soal: SoalQuizKota[], title: string, paketId: number | null = null;
    if (duelId) {
      const [d] = await db.select().from(quizDuels).where(eq(quizDuels.id, duelId));
      if (!d) { set.status = 404; return { error: "Duel tidak ditemukan." }; }
      if (d.challengerId === user!.id) { set.status = 400; return { error: "Ini tantanganmu sendiri. Bagikan tautannya kepada teman." }; }
      if (d.status === "COMPLETED") { set.status = 409; return { error: "Duel ini sudah selesai dimainkan." }; }
      const ids = JSON.parse(d.questionIds) as number[];
      soal = await soalDariId(ids);
      if (soal.length !== ids.length) { set.status = 410; return { error: "Sebagian soal duel ini sudah ditarik dari Bank Soal, jadi duel tidak bisa dimainkan lagi." }; }
      title = d.title;
    } else {
      const pilihan = readPilihan(body);
      if (!pilihan) { set.status = 400; return { error: "Pilih tema atau tingkat soal dulu." }; }
      const hasil = await soalUntukPilihan(pilihan, DUEL_SIZE);
      if ("error" in hasil) { set.status = hasil.status; return { error: hasil.error }; }
      soal = hasil.soal; title = hasil.title; paketId = hasil.paket?.paketId ?? null;
    }
    sweep();
    for (const [id, s] of sessions) if (s.userId === user!.id) sessions.delete(id);
    const s: DuelSession = {
      id: crypto.randomUUID(), userId: user!.id, createdAt: Date.now(), duelId: duelId || null, title, paketId, soal,
      index: 0, shown: false, askedAt: 0, correct: 0, timeMs: 0, finished: false,
    };
    sessions.set(s.id, s);
    return { success: true, sessionId: s.id, title, role: duelId ? "lawan" : "penantang", question: question(s) };
  })
  // Soal yang sedang berjalan (dipanggil setelah pemain selesai membaca penjelasan soal sebelumnya)
  .post("/soal", ({ body, user, set }) => {
    const s = openSession(body, user!.id);
    if (!s) { set.status = 404; return { error: "Duel tidak ditemukan atau sudah berakhir. Mulai lagi dari Arena Duel." }; }
    return { success: true, question: question(s) };
  })
  // Menjawab soal yang sedang berjalan (sekali saja). Jawaban setelah 20 detik dihitung salah.
  .post("/jawab", async ({ body, user, set }) => {
    const s = openSession(body, user!.id);
    if (!s) { set.status = 404; return { error: "Duel tidak ditemukan atau sudah berakhir. Mulai lagi dari Arena Duel." }; }
    if (!s.shown || Number((body as any)?.nomor) !== s.index + 1) { set.status = 400; return { error: "Soal ini sudah dijawab." }; }
    const q = s.soal[s.index]!;
    const now = Date.now();
    const timeUp = isLate(s.askedAt, now);
    const picked = String((body as any)?.jawaban ?? "").toUpperCase();
    const correct = !timeUp && picked === q.correct;
    if (correct) s.correct++;
    void catatJawaban([{ userId: user!.id, bentuk: "QUIZ", soalId: q.id, gedung: "DUEL", benar: correct, detik: Math.min(now - s.askedAt, ANSWER_SEC * 1000) / 1000 }]);
    s.timeMs += Math.min(now - s.askedAt, ANSWER_SEC * 1000);
    const feedback = { correct, timeUp, answer: q.correct, explanation: q.explanation };
    s.index++;
    s.shown = false;
    if (s.index < s.soal.length) return { success: true, ...feedback, score: s.correct, done: false };
    s.finished = true;
    sessions.delete(s.id);
    const timeSec = Math.round(s.timeMs / 1000);

    if (!s.duelId) {
      const id = crypto.randomUUID();
      await db.insert(quizDuels).values({
        id, challengerId: user!.id, title: s.title, paketId: s.paketId, questionIds: JSON.stringify(s.soal.map((x) => x.id)),
        challengerScore: s.correct, challengerTimeSec: timeSec, status: "WAITING_OPPONENT",
      });
      await recordActivity(user!.id);
      return { success: true, ...feedback, score: s.correct, done: true, result: { role: "penantang", duelId: id, correct: s.correct, total: s.soal.length, timeSec } };
    }

    // Lawan selesai: duel ditutup sekali saja (pemain lain yang menyelesaikan lebih dulu membuat kiriman ini ditolak)
    const done = await db.transaction(async (tx) => {
      const [d] = await tx.select().from(quizDuels).where(eq(quizDuels.id, s.duelId!));
      if (!d || d.status !== "WAITING_OPPONENT") return null;
      const win = duelWinner({ correct: d.challengerScore ?? 0, timeSec: d.challengerTimeSec ?? 0 }, { correct: s.correct, timeSec });
      const winnerId = win === "challenger" ? d.challengerId : win === "opponent" ? user!.id : null;
      const [res] = await tx.update(quizDuels).set({ opponentId: user!.id, opponentScore: s.correct, opponentTimeSec: timeSec, status: "COMPLETED", winnerId })
        .where(and(eq(quizDuels.id, d.id), eq(quizDuels.status, "WAITING_OPPONENT")));
      if (!res.affectedRows) return null;
      if (winnerId) await addXp(tx, winnerId, DUEL_WIN_XP, "DUEL", `Menang Duel: ${d.title}`);
      return { winnerId };
    });
    if (!done) { set.status = 409; return { error: "Duel ini sudah diselesaikan pemain lain lebih dulu." }; }
    await recordActivity(user!.id);
    return {
      success: true, ...feedback, score: s.correct, done: true,
      result: { role: "lawan", correct: s.correct, total: s.soal.length, timeSec, xp: done.winnerId === user!.id ? DUEL_WIN_XP : 0, duel: await duelInfo(s.duelId, user!.id) },
    };
  });
