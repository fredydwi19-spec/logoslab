import { Elysia } from "elysia";
import { db } from "../db/db";
import { bankSoalQuiz, bankSoalFtb, bankSoalTts, bankSoalWordSearch, projects, users, reviewsHistory } from "../db/schema";
import { and, eq, inArray, min } from "drizzle-orm";
import { jwt } from "@elysiajs/jwt";

// Bank Soal = katalog soal yang sudah terbit, hanya bisa dibaca. Soal masuk saat Paket Soal diterbitkan Ketua
// dan keluar saat paket ditarik (src/utils/paketBank.ts). Tambah/ubah/hapus/impor langsung di Bank dihapus 17 Des 2026.
// Soal tanpa paket_id = soal lama sebelum alur Paket Soal (belum ditinjau Pakar).

// Hanya KETUA_TIM dan PEMBUAT_GAME (Pembuat Soal) yang boleh membuka Bank Soal
function guardBankSoal(user: any) {
  if (!user || !["KETUA_TIM", "PEMBUAT_GAME"].includes(user.role)) {
    return new Response(JSON.stringify({ error: "Forbidden: Hanya Ketua Tim dan Pembuat Soal yang dapat membuka Bank Soal" }), { status: 403 });
  }
  return null;
}

const TABLES = { quiz: bankSoalQuiz, ftb: bankSoalFtb, tts: bankSoalTts, "word-search": bankSoalWordSearch } as const;
type BankType = keyof typeof TABLES;
const isBankType = (t: string): t is BankType => t in TABLES;

const parseList = (raw: unknown) => { try { const v = JSON.parse(String(raw)); return Array.isArray(v) ? v : []; } catch { return []; } };

// Bentuk satu soal untuk katalog (hanya kolom yang ditampilkan)
function toItem(type: BankType, row: any) {
  const base = { id: row.id, difficulty: row.difficulty };
  if (type === "quiz") return { ...base, question: row.question, options: [row.optionA, row.optionB, row.optionC, row.optionD], correctAnswer: row.correctAnswer, explanation: row.explanation ?? "" };
  if (type === "ftb") return { ...base, fullText: row.fullText, answers: parseList(row.answers) };
  if (type === "tts") return { ...base, clue: row.clue, answer: row.answer, explanation: row.explanation ?? "" };
  return { ...base, theme: row.theme, description: row.description ?? "", words: parseList(row.words) };
}

const countByLevel = (items: { difficulty: string }[]) =>
  items.reduce<Record<string, number>>((acc, it) => { acc[it.difficulty] = (acc[it.difficulty] ?? 0) + 1; return acc; }, {});

export const bankSoalRoutes = new Elysia({ prefix: "/api/bank-soal" })
  .use(jwt({ name: "jwt", secret: process.env.JWT_SECRET! }))
  .onBeforeHandle(async ({ jwt, cookie }) => {
    const auth = cookie.auth;
    if (!auth?.value) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
    const payload = await jwt.verify(auth.value as string);
    if (!payload) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  })
  .derive(async ({ jwt, cookie }) => {
    const auth = cookie.auth;
    const payload = auth?.value ? await jwt.verify(auth.value as string) : null;
    return { user: payload as any };
  })

  // Katalog satu bentuk soal: dikelompokkan per Paket Soal asal (terbaru di atas), lalu kelompok soal lama
  .get("/katalog/:type", async ({ params, user }) => {
    const guard = guardBankSoal(user);
    if (guard) return guard;
    if (!isBankType(params.type)) return new Response(JSON.stringify({ error: "Bentuk soal tidak dikenal" }), { status: 404 });
    const type = params.type;
    const table = TABLES[type];
    const rows: any[] = await db.select().from(table).orderBy(table.id);

    const paketIds = [...new Set(rows.map(r => r.paketId).filter((id): id is number => !!id))];
    const paketRows = paketIds.length
      ? await db.select({ id: projects.id, title: projects.title, description: projects.description }).from(projects).where(inArray(projects.id, paketIds))
      : [];
    // Tanggal terbit = persetujuan pertama Ketua Tim (status ACCEPT) pada paket itu.
    // created_at baris Bank tidak dipakai: soal lama yang dikelompokkan jadi paket awal sudah ada di Bank sebelum paketnya terbit.
    const terbitRows = paketIds.length
      ? await db.select({ projectId: reviewsHistory.projectId, terbit: min(reviewsHistory.createdAt) })
          .from(reviewsHistory).innerJoin(users, eq(users.id, reviewsHistory.reviewerId))
          .where(and(inArray(reviewsHistory.projectId, paketIds), eq(reviewsHistory.statusGiven, "ACCEPT"), eq(users.role, "KETUA_TIM")))
          .groupBy(reviewsHistory.projectId)
      : [];
    const tanggalTerbit = new Map(terbitRows.map(r => [r.projectId, r.terbit]));
    const userIds = [...new Set(rows.flatMap(r => (r.paketId ? [r.createdBy, r.reviewedBy] : [])).filter((id): id is number => !!id))];
    const names = new Map((userIds.length
      ? await db.select({ id: users.id, name: users.name }).from(users).where(inArray(users.id, userIds))
      : []).map(u => [u.id, u.name]));

    const pakets = paketRows.map(p => {
      const own = rows.filter(r => r.paketId === p.id);
      const items = own.map(r => toItem(type, r));
      const first = own[0];
      return {
        id: p.id, title: p.title, description: p.description ?? "",
        penyusun: names.get(first?.createdBy) ?? "-", peninjau: names.get(first?.reviewedBy) ?? "-",
        terbit: tanggalTerbit.get(p.id) ?? first?.createdAt ?? null, total: items.length, counts: countByLevel(items), items,
      };
    }).sort((a, b) => new Date(b.terbit ?? 0).getTime() - new Date(a.terbit ?? 0).getTime());

    const lamaItems = rows.filter(r => !r.paketId).map(r => toItem(type, r));
    return { success: true, type, pakets, lama: { total: lamaItems.length, counts: countByLevel(lamaItems), items: lamaItems } };
  });
