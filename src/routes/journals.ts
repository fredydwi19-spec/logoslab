import { Elysia, t } from "elysia";
import { jwt } from "@elysiajs/jwt";
import { db } from "../db/db";
import { users, userJournals, projects } from "../db/schema";
import { eq, desc, and, sql } from "drizzle-orm";
import { recordActivity } from "../services/streakService";

// Aturan XP Jurnal Refleksi
const JOURNAL_XP = 20;
export const JOURNAL_XP_MIN_LENGTH = 50;
const JOURNAL_MAX_LENGTH = 5000;

export const journalsRoutes = new Elysia({ prefix: "/api/journals" })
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
  .onBeforeHandle(({ user, set }) => {
    if (!user) {
      set.status = 401;
      return { error: "Unauthorized" };
    }
  })
  .post("/create", async ({ body, user, set }) => {
    const data = (body ?? {}) as any;
    const userId = user.id as number;
    const referenceType = data.referenceType;
    const referenceId = Number(data.referenceId);
    const reflectionText = String(data.reflectionText ?? "").trim();
    if (!["QUIZ", "MATERIAL"].includes(referenceType) || !Number.isInteger(referenceId) || !reflectionText) {
      set.status = 400;
      return { error: "Isi refleksi belum lengkap." };
    }
    if (reflectionText.length > JOURNAL_MAX_LENGTH) {
      set.status = 400;
      return { error: `Refleksi terlalu panjang (maksimal ${JOURNAL_MAX_LENGTH} karakter).` };
    }
    // Jurnal hanya untuk game/materi yang sudah terbit; judul diambil dari proyek, bukan dari browser
    const [project] = await db.select({ title: projects.title, status: projects.status }).from(projects).where(eq(projects.id, referenceId));
    if (!project || project.status !== "PUBLISHED") {
      set.status = 404;
      return { error: "Game atau materi tidak ditemukan." };
    }

    // XP hanya sekali per game/materi, untuk jurnal pertama yang minimal JOURNAL_XP_MIN_LENGTH karakter,
    // agar XP tidak bisa dipanen dengan menyimpan banyak jurnal. Menyimpan jurnal tetap selalu boleh.
    const [previous] = await db.select({ id: userJournals.id }).from(userJournals)
      .where(and(
        eq(userJournals.userId, userId),
        eq(userJournals.referenceId, referenceId),
        sql`CHAR_LENGTH(${userJournals.reflectionText}) >= ${JOURNAL_XP_MIN_LENGTH}`,
      )).limit(1);
    const xpEarned = !previous && reflectionText.length >= JOURNAL_XP_MIN_LENGTH ? JOURNAL_XP : 0;

    await db.transaction(async (tx) => {
      await tx.insert(userJournals).values({
        id: crypto.randomUUID(),
        userId,
        referenceType,
        referenceId,
        title: project.title.slice(0, 255),
        reflectionText,
      });
      if (xpEarned > 0) {
        await tx.update(users).set({ totalXp: sql`COALESCE(${users.totalXp}, 0) + ${xpEarned}` }).where(eq(users.id, userId));
      }
    });
    await recordActivity(userId);

    const message = xpEarned > 0
      ? `Jurnal berhasil disimpan! Kamu mendapatkan ${xpEarned} XP.`
      : previous
        ? "Jurnal berhasil disimpan! (XP jurnal hanya diberikan sekali untuk setiap game/materi.)"
        : `Jurnal berhasil disimpan! Tulis minimal ${JOURNAL_XP_MIN_LENGTH} karakter untuk mendapat ${JOURNAL_XP} XP.`;
    return { success: true, xpEarned, message };
  })
  .get("/my-journals", async ({ user }) => {
    const journals = await db.select().from(userJournals)
      .where(eq(userJournals.userId, user.id as number))
      .orderBy(desc(userJournals.createdAt));
    return { success: true, data: journals };
  })
  .delete("/:id", async ({ params, user }) => {
    // Hanya pemilik jurnal yang boleh menghapus
    await db.delete(userJournals)
      .where(and(eq(userJournals.id, params.id), eq(userJournals.userId, user.id as number)));
    return { success: true };
  });
