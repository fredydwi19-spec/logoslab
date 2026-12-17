// Menara Pantau main sendiri (melawan 9 bot): /api/kota/menara/*. Ruang bersama ada di tanggaLive.ts (WebSocket).
// Soal dari Bank Soal Quiz: satu Paket Soal terbit (paketId) atau satu tingkat soal Bank (tingkat), lihat src/utils/kotaQuiz.ts.
// Sesi disimpan di memori server. Pilihan pintu pertama dikunci; pintu bot baru dibuka setelah pintu pemain tercatat.
// Skor tidak disimpan dan tidak memberi XP.
import { Elysia } from "elysia";
import { jwt } from "@elysiajs/jwt";
import { planBots, isDoor, MAX_TOWER, START_LIVES } from "../utils/tangga";
import { readPilihan, soalUntukPilihan, type SoalQuizKota } from "../utils/kotaQuiz";
import { catatJawaban } from "../services/jawabanSoalService";

export const MENARA_MAX_SOAL = MAX_TOWER + START_LIVES - 1; // cukup untuk sampai puncak walau dua kali salah
const SESSION_TTL_MS = 2 * 60 * 60 * 1000;

type MenaraSession = {
  id: string; userId: number; createdAt: number; soal: SoalQuizKota[];
  answers: Map<number, string>; bots: Map<number, string[]>;
};
const sessions = new Map<string, MenaraSession>();

function sweep() {
  const now = Date.now();
  for (const [id, s] of sessions) if (now - s.createdAt > SESSION_TTL_MS) sessions.delete(id);
}

function openSession(body: unknown, userId: number) {
  const s = sessions.get(String((body as any)?.sessionId ?? ""));
  if (!s || s.userId !== userId || Date.now() - s.createdAt > SESSION_TTL_MS) return null;
  return s;
}

export const menaraPantauRoutes = new Elysia({ prefix: "/api/kota/menara" })
  .use(jwt({ name: "jwt", secret: process.env.JWT_SECRET! }))
  .derive(async ({ jwt, cookie }) => {
    const payload = cookie.auth?.value ? await jwt.verify(cookie.auth.value as string) : null;
    return { user: payload ? { id: Number((payload as any).id) } : null };
  })
  .onBeforeHandle(({ user, set }) => {
    if (!user) { set.status = 401; return { error: "Silakan login untuk bermain Menara Pantau." }; }
  })
  // Mulai: soal diacak dan dikirim tanpa kunci jawaban
  .post("/mulai", async ({ body, user, set }) => {
    const pilihan = readPilihan(body);
    if (!pilihan) { set.status = 400; return { error: "Pilih tema atau tingkat soal dulu." }; }
    const hasil = await soalUntukPilihan(pilihan, MENARA_MAX_SOAL);
    if ("error" in hasil) { set.status = hasil.status; return { error: hasil.error }; }
    sweep();
    for (const [id, s] of sessions) if (s.userId === user!.id) sessions.delete(id);
    const s: MenaraSession = { id: crypto.randomUUID(), userId: user!.id, createdAt: Date.now(), soal: hasil.soal, answers: new Map(), bots: new Map() };
    sessions.set(s.id, s);
    return { success: true, sessionId: s.id, title: hasil.title, paket: hasil.paket, tower: Math.min(MAX_TOWER, s.soal.length), questions: s.soal.map((q) => q.publicQuestion) };
  })
  // Pintu pilihan pemain (pilihan pertama dikunci; '' = tidak memilih sampai waktu habis)
  .post("/jawab", ({ body, user, set }) => {
    const s = openSession(body, user!.id);
    if (!s) { set.status = 404; return { error: "Permainan tidak ditemukan atau sudah berakhir. Mulai lagi dari lobi menara." }; }
    const q = s.soal.find((x) => x.id === Number((body as any)?.questionId));
    if (!q) { set.status = 404; return { error: "Soal tidak ditemukan." }; }
    const door = (body as any)?.answer;
    if (!s.answers.has(q.id)) {
      s.answers.set(q.id, isDoor(door) ? door : "");
      void catatJawaban([{ userId: user!.id, bentuk: "QUIZ", soalId: q.id, gedung: "MENARA", benar: s.answers.get(q.id) === q.correct }]);
    }
    const answer = s.answers.get(q.id)!;
    return { success: true, isCorrect: answer === q.correct, correctAnswer: q.correct, explanation: q.explanation };
  })
  // Pintu pilihan 9 bot untuk satu soal: ditentukan sekali dan disimpan, jadi meminta ulang memberi hasil yang sama
  .post("/bot", ({ body, user, set }) => {
    const s = openSession(body, user!.id);
    if (!s) { set.status = 404; return { error: "Permainan tidak ditemukan atau sudah berakhir. Mulai lagi dari lobi menara." }; }
    const q = s.soal.find((x) => x.id === Number((body as any)?.questionId));
    if (!q) { set.status = 404; return { error: "Soal tidak ditemukan." }; }
    if (!s.answers.has(q.id)) { set.status = 400; return { error: "Pilih pintumu dulu." }; }
    if (!s.bots.has(q.id)) s.bots.set(q.id, planBots(q.correct));
    return { success: true, bots: s.bots.get(q.id) };
  });
