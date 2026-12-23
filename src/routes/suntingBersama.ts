// Studio Paket tahap 2: Menulis Bersama di editor paket (/api/sunting/:id/...).
// - POST /sinkron : simpan soal Quiz / Fill the Blank per butir (yang berubah saja), bukan seluruh daftar.
// - POST /hadir   : kabar tiap 3 detik dari editor (soal yang sedang ditulis); balasannya daftar yang hadir dan,
//                   bila versi berubah, isi paket terbaru.
// - POST /keluar  : editor ditutup.
// Hak menulis: Pembuat utama dan rekan paket (dicek dari database). Hak kirim ke Pakar tetap hanya Pembuat utama.
import { Elysia } from "elysia";
import { jwt } from "@elysiajs/jwt";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "../db/db";
import { gameCrossword, gameFillTheBlank, gameWordSearch, projects, questionBank, users } from "../db/schema";
import { sameOrigin } from "../utils/sameOrigin";
import { firstEditableLevel } from "../utils/level";
import { soalSimpanError, MAX_SOAL_PAKET } from "../utils/simpanSoal";
import { barisFtb, barisQuiz, bacaSinkron, peranSunting, rencanaSinkron, versiDaftar } from "../utils/suntingBersama";
import { adalahRekan } from "../services/kanvasService";
import { catatHadir, daftarHadir, keluarEditor, naikkanVersi, soalDipegangLain, versiIsi } from "../services/suntingBersama";

const gagal = (set: any, status: number, error: string) => { set.status = status; return { error }; };

async function muatSoal(projectId: number, gameType: string | null) {
  if (gameType === "QUIZ") return db.select().from(questionBank).where(eq(questionBank.projectId, projectId)).orderBy(questionBank.level, questionBank.id);
  if (gameType === "FILL_THE_BLANK") {
    const rows = await db.select().from(gameFillTheBlank).where(eq(gameFillTheBlank.projectId, projectId)).orderBy(gameFillTheBlank.level, gameFillTheBlank.id);
    return rows.map((q) => ({ ...q, answers: (() => { try { return JSON.parse(q.answers); } catch { return []; } })() }));
  }
  return [];
}

/** Penanda versi daftar TTS / Word Search yang tersimpan (untuk editor grid). */
async function versiGrid(projectId: number, gameType: string | null) {
  if (gameType === "CROSSWORD") {
    const [r] = await db.select({ isi: gameCrossword.clues }).from(gameCrossword).where(and(eq(gameCrossword.projectId, projectId), eq(gameCrossword.level, 1)));
    return versiDaftar(r?.isi);
  }
  if (gameType === "WORD_SEARCH") {
    const [r] = await db.select({ isi: gameWordSearch.words }).from(gameWordSearch).where(and(eq(gameWordSearch.projectId, projectId), eq(gameWordSearch.level, 1)));
    return versiDaftar(r?.isi);
  }
  return null;
}

export const suntingBersamaRoutes = new Elysia({ prefix: "/api/sunting" })
  .use(jwt({ name: "jwt", secret: process.env.JWT_SECRET! }))
  .derive(async ({ jwt, cookie, params }) => {
    const token = cookie.auth?.value;
    const payload = token ? await jwt.verify(String(token)) : null;
    const [me] = payload ? await db.select({ id: users.id, name: users.name, role: users.role }).from(users).where(eq(users.id, Number((payload as any).id))) : [];
    return { me: me ?? null };
  })
  // Penjaga bersama: login, asal halaman sama, paket GAME, dan peran menulis (Pembuat utama / rekan)
  .resolve(async ({ me, params, request }) => {
    const projectId = Number((params as any)?.id);
    if (!me || !Number.isInteger(projectId) || !sameOrigin(request)) return { akses: null };
    const [project] = await db.select().from(projects).where(eq(projects.id, projectId));
    if (!project || project.type !== "GAME") return { akses: null };
    const peran = peranSunting(project, me, project.idPembuat !== me.id && await adalahRekan(projectId, me.id));
    return { akses: peran ? { project, peran } : null };
  })

  .post("/:id/hadir", async ({ me, akses, body, set }) => {
    if (!me || !akses) return gagal(set, 403, "Kamu tidak punya akses menulis di paket ini.");
    const { project } = akses;
    const b = (body ?? {}) as Record<string, unknown>;
    catatHadir(project.id, me, b.fokus == null ? null : Number(b.fokus));
    const v = versiIsi(project.id);
    const berubah = Number(b.versi) !== v.versi;
    set.headers["Cache-Control"] = "no-store";
    return {
      success: true,
      saya: me.id,
      hadir: daftarHadir(project.id),
      versi: v.versi,
      oleh: v.oleh,
      ...(berubah ? { soal: await muatSoal(project.id, project.gameType), versiGrid: await versiGrid(project.id, project.gameType) } : {}),
    };
  })

  .post("/:id/keluar", ({ me, akses }) => {
    if (me && akses) keluarEditor(akses.project.id, me.id);
    return { success: true };
  })

  .post("/:id/sinkron", async ({ me, akses, body, set }) => {
    if (!me || !akses) return gagal(set, 403, "Kamu tidak punya akses menulis di paket ini.");
    const { project } = akses;
    if (project.gameType !== "QUIZ" && project.gameType !== "FILL_THE_BLANK") return gagal(set, 400, "Bentuk soal ini disimpan lewat tombol Simpan di editornya.");
    const minLevel = firstEditableLevel(project);
    if (minLevel === null) return gagal(set, 403, "Paket sedang ditinjau atau sudah terbit, jadi tidak bisa diubah.");
    const masukan = bacaSinkron(body);
    if ("error" in masukan) return gagal(set, 400, masukan.error);
    const err = soalSimpanError(project.gameType, masukan.ubah.map((u) => u.data));
    if (err) return gagal(set, 400, err);

    const tabel = project.gameType === "QUIZ" ? questionBank : gameFillTheBlank;
    const baris = project.gameType === "QUIZ" ? barisQuiz : barisFtb;
    const idBaru: Record<string, number> = {};
    let rencana!: ReturnType<typeof rencanaSinkron>;
    // Satu transaksi; baris paket dikunci (FOR UPDATE) agar dua simpanan bersamaan dijalankan bergiliran
    await db.transaction(async (tx) => {
      await tx.select({ id: projects.id }).from(projects).where(eq(projects.id, project.id)).for("update");
      const ada = await tx.select({ id: tabel.id, level: tabel.level }).from(tabel).where(eq(tabel.projectId, project.id));
      rencana = rencanaSinkron(ada, minLevel, masukan, soalDipegangLain(project.id, me.id));
      if (rencana.total > MAX_SOAL_PAKET) return;
      if (rencana.tambah.length && 1 < minLevel) return; // paket lama bertahap: level 1 sudah terbit
      for (const u of rencana.perbarui) await tx.update(tabel).set(baris(u.data as any) as any).where(and(eq(tabel.id, u.id!), eq(tabel.projectId, project.id)));
      for (const u of rencana.tambah) {
        const [res] = await tx.insert(tabel).values({ projectId: project.id, level: 1, ...baris(u.data as any) } as any);
        idBaru[u.tmp ?? `id-${u.id}`] = Number((res as any).insertId);
      }
      if (rencana.hapus.length) await tx.delete(tabel).where(and(eq(tabel.projectId, project.id), inArray(tabel.id, rencana.hapus)));
    });
    if (rencana.total > MAX_SOAL_PAKET) return gagal(set, 400, `Satu paket paling banyak ${MAX_SOAL_PAKET} soal.`);
    if (rencana.tambah.length && 1 < minLevel) return gagal(set, 403, "Soal terbit tidak bisa ditambah.");
    const berubah = rencana.perbarui.length + rencana.tambah.length + rencana.hapus.length > 0;
    const versi = berubah ? naikkanVersi(project.id, me.name) : versiIsi(project.id).versi;
    return { success: true, versi, idBaru, ditolak: rencana.ditolak, soal: await muatSoal(project.id, project.gameType) };
  });

