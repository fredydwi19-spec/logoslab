// Rumah Belajar (Quiz) di kota-kota sekitar Yerusalem: /api/kota/desa/belajar/*. Soal dari Paket Soal Quiz terbit
// yang projects.kota = kota itu (src/utils/paketKota.ts, paketDesa). Lingkaran diskusi (TTS) kota itu memakai
// /api/kota/gulungan/* dengan paketId paket TTS kotanya. Sesi disimpan di memori server; kunci jawaban baru dikirim
// setelah pemain menjawab. XP hanya untuk putaran pertama yang selesai setiap hari di setiap kota (lihat rumahBelajar.ts).
import { Elysia } from "elysia";
import { jwt } from "@elysiajs/jwt";
import { and, eq, gte, sql } from "drizzle-orm";
import { db } from "../db/db";
import { xpLogs } from "../db/schema";
import { addXp } from "../services/xpService";
import { recordActivity } from "../services/streakService";
import { selesaiBelajarAcara } from "../services/acaraService";
import { paketDesa } from "../utils/paketKota";
import { soalUntukPilihan, type SoalQuizKota } from "../utils/kotaQuiz";
import { dayStart } from "../utils/timezone";
import { BELAJAR_SOAL, belajarXp, belajarBintang, belajarLabel } from "../utils/rumahBelajar";
import { isDesaKey, MAP_NAMES } from "../../public/js/kota-desa.js";

const SESSION_TTL_MS = 2 * 60 * 60 * 1000;
const LETTERS = ["A", "B", "C", "D"];

type BelajarSession = { id: string; userId: number; createdAt: number; kota: string; paketId: number; soal: SoalQuizKota[]; answers: Map<number, string> };
const sessions = new Map<string, BelajarSession>();

function sweep() {
  const now = Date.now();
  for (const [id, s] of sessions) if (now - s.createdAt > SESSION_TTL_MS) sessions.delete(id);
}
function openSession(body: unknown, userId: number) {
  const s = sessions.get(String((body as any)?.sessionId ?? ""));
  if (!s || s.userId !== userId || Date.now() - s.createdAt > SESSION_TTL_MS) return null;
  return s;
}
async function sudahXpHariIni(userId: number, label: string) {
  const [row] = await db.select({ n: sql<number>`COUNT(*)` }).from(xpLogs)
    .where(and(eq(xpLogs.userId, userId), eq(xpLogs.label, label), gte(xpLogs.createdAt, dayStart())));
  return Number(row?.n ?? 0) > 0;
}

export const kotaDesaRoutes = new Elysia({ prefix: "/api/kota/desa" })
  .use(jwt({ name: "jwt", secret: process.env.JWT_SECRET! }))
  .derive(async ({ jwt, cookie }) => {
    const payload = cookie.auth?.value ? await jwt.verify(cookie.auth.value as string) : null;
    return { user: payload ? { id: Number((payload as any).id) } : null };
  })
  .onBeforeHandle(({ user, set }) => {
    if (!user) { set.status = 401; return { error: "Silakan masuk akun untuk belajar di Rumah Belajar." }; }
  })
  // Mulai: soal acak dari paket Quiz kota ini, tanpa kunci jawaban
  .post("/belajar/mulai", async ({ body, user, set }) => {
    const kota = String((body as any)?.kota ?? "");
    if (!isDesaKey(kota)) { set.status = 400; return { error: "Kota tidak dikenal." }; }
    // Paket pilihan pemain (harus paket Quiz terbit untuk kota ini); tanpa pilihan = paket terbaru
    const daftar = (await paketDesa(kota)).quiz;
    if (!daftar.length) { set.status = 404; return { error: "Soal Rumah Belajar kota ini masih ditinjau Pakar. Datanglah lagi nanti." }; }
    const dipilih = Number((body as any)?.paketId ?? 0);
    const paket = dipilih ? daftar.find((p) => p.paketId === dipilih) : daftar[0];
    if (!paket) { set.status = 404; return { error: "Paket ini tidak dipakai di kota ini atau sudah ditarik." }; }
    const hasil = await soalUntukPilihan({ paketId: paket.paketId }, BELAJAR_SOAL);
    if ("error" in hasil) { set.status = hasil.status; return { error: hasil.error }; }
    sweep();
    for (const [id, s] of sessions) if (s.userId === user!.id) sessions.delete(id);
    const s: BelajarSession = { id: crypto.randomUUID(), userId: user!.id, createdAt: Date.now(), kota, paketId: paket.paketId, soal: hasil.soal, answers: new Map() };
    sessions.set(s.id, s);
    const xpTersedia = !(await sudahXpHariIni(user!.id, belajarLabel(MAP_NAMES[kota]!)));
    return { success: true, sessionId: s.id, paket: hasil.paket, xpTersedia, questions: s.soal.map((q) => q.publicQuestion) };
  })
  // Jawaban pertama untuk satu soal dikunci; balasan membawa kunci dan penjelasannya
  .post("/belajar/jawab", ({ body, user, set }) => {
    const s = openSession(body, user!.id);
    if (!s) { set.status = 404; return { error: "Pelajaran tidak ditemukan atau sudah berakhir. Mulai lagi dari Rumah Belajar." }; }
    const q = s.soal.find((x) => x.id === Number((body as any)?.questionId));
    if (!q) { set.status = 404; return { error: "Soal tidak ditemukan." }; }
    if (!s.answers.has(q.id)) {
      const a = String((body as any)?.answer ?? "");
      s.answers.set(q.id, LETTERS.includes(a) ? a : "");
    }
    return { success: true, isCorrect: s.answers.get(q.id) === q.correct, correctAnswer: q.correct, explanation: q.explanation };
  })
  // Selesai: soal yang belum dijawab dihitung salah
  .post("/belajar/selesai", async ({ body, user, set }) => {
    const s = openSession(body, user!.id);
    if (!s) { set.status = 404; return { error: "Pelajaran tidak ditemukan atau sudah berakhir. Mulai lagi dari Rumah Belajar." }; }
    sessions.delete(s.id);
    const total = s.soal.length;
    const benar = s.soal.filter((q) => s.answers.get(q.id) === q.correct).length;
    const label = belajarLabel(MAP_NAMES[s.kota]!);
    const xp = await db.transaction(async (tx) => {
      const [row] = await tx.select({ n: sql<number>`COUNT(*)` }).from(xpLogs)
        .where(and(eq(xpLogs.userId, user!.id), eq(xpLogs.label, label), gte(xpLogs.createdAt, dayStart())));
      const amount = belajarXp(benar, total, Number(row?.n ?? 0) > 0);
      await addXp(tx, user!.id, amount, "GAME", label);
      return amount;
    });
    await recordActivity(user!.id);
    await selesaiBelajarAcara(user!.id, s.paketId, benar);
    return { success: true, benar, total, bintang: belajarBintang(benar, total), xp };
  });
