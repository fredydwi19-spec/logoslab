import { Elysia } from "elysia";
import { jwt } from "@elysiajs/jwt";
import { and, count, desc, eq, gt, inArray, isNull, or } from "drizzle-orm";
import { alias } from "drizzle-orm/mysql-core";
import { db } from "../db/db";
import { chatMutes, chatReports, notifications, users } from "../db/schema";
import { Layout } from "../views/layouts/Layout";
import { KetuaChatReports, type ChatReportRow, type ChatReportTab } from "../views/components/KetuaChatReports";
import { sameOrigin } from "../utils/sameOrigin";
import { getMute, liftMute, muteUser, MUTE_OPTIONS } from "../utils/chatMute";

// Laporan pesan obrolan (Logos World & Menara Pantau): hanya Ketua Tim yang boleh melihat dan meninjau.
const STATUSES = ["BARU", "SELESAI", "DIABAIKAN"] as const;
type Status = (typeof STATUSES)[number];
const isStatus = (v: unknown): v is Status => typeof v === "string" && (STATUSES as readonly string[]).includes(v);
const tabOf = (v: unknown): ChatReportTab => (isStatus(v) || v === "SEMUA" ? (v as ChatReportTab) : "BARU");

export const chatReportRoutes = new Elysia({ prefix: "/dashboard/laporan-obrolan" })
  .use(jwt({ name: "jwt", secret: process.env.JWT_SECRET! }))
  .derive(async ({ jwt, cookie }) => {
    const token = cookie.auth?.value;
    const payload = token ? await jwt.verify(String(token)) : null;
    // Peran dicek dari database, bukan hanya dari token
    const [me] = payload
      ? await db.select({ id: users.id, name: users.name, role: users.role, email: users.email, avatarUrl: users.avatarUrl, profilePicture: users.profilePicture })
          .from(users).where(eq(users.id, Number((payload as any).id)))
      : [];
    return { me: me ?? null };
  })
  .onBeforeHandle(({ me, set }) => {
    if (!me) return Response.redirect("/", 302);
    if (me.role !== "KETUA_TIM") return Response.redirect("/dashboard/" + me.role.toLowerCase().split("_")[0], 302);
    set.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, proxy-revalidate";
  })
  .get("/", async ({ me, query }) => {
    const tab = tabOf(query.status);
    const reporter = alias(users, "reporter");
    const reported = alias(users, "reported");
    const reviewer = alias(users, "reviewer");
    const rows = await db
      .select({
        id: chatReports.id, place: chatReports.place, message: chatReports.message, context: chatReports.context,
        reason: chatReports.reason, status: chatReports.status, createdAt: chatReports.createdAt, reviewedAt: chatReports.reviewedAt,
        reportedUserId: chatReports.reportedUserId,
        reporterName: reporter.name, reportedName: reported.name, reviewerName: reviewer.name,
      })
      .from(chatReports)
      .innerJoin(reporter, eq(reporter.id, chatReports.reporterId))
      .innerJoin(reported, eq(reported.id, chatReports.reportedUserId))
      .leftJoin(reviewer, eq(reviewer.id, chatReports.reviewedBy))
      .where(tab === "SEMUA" ? undefined : eq(chatReports.status, tab))
      .orderBy(desc(chatReports.createdAt))
      .limit(200);

    // Berapa kali setiap pemain yang dilaporkan sudah dilaporkan (semua status)
    const reportedIds = [...new Set(rows.map((r) => r.reportedUserId))];
    const totals = reportedIds.length
      ? await db.select({ userId: chatReports.reportedUserId, total: count() }).from(chatReports)
          .where(inArray(chatReports.reportedUserId, reportedIds)).groupBy(chatReports.reportedUserId)
      : [];
    const totalFor = new Map(totals.map((t) => [t.userId, Number(t.total)]));
    const counts = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<Status, number>;
    (await db.select({ status: chatReports.status, total: count() }).from(chatReports).groupBy(chatReports.status))
      .forEach((c) => { counts[c.status] = Number(c.total); });

    const muteFor = new Map(await Promise.all(reportedIds.map(async (uid) => [uid, await getMute(uid)] as const)));
    const reports: ChatReportRow[] = rows.map((r) => {
      let context: { name: string; text: string }[] = [];
      try { const parsed = JSON.parse(r.context || "[]"); if (Array.isArray(parsed)) context = parsed; } catch { /* konteks rusak: abaikan */ }
      return { ...r, context, reportedTotal: totalFor.get(r.reportedUserId) ?? 1, reportedMute: muteFor.get(r.reportedUserId) ?? null };
    });

    // Pemain yang sedang dilarang mengobrol
    const mutedUser = alias(users, "muted_user");
    const muter = alias(users, "muter");
    const mutes = (await db
      .select({ userId: chatMutes.userId, until: chatMutes.until, createdAt: chatMutes.createdAt, name: mutedUser.name, byName: muter.name })
      .from(chatMutes)
      .innerJoin(mutedUser, eq(mutedUser.id, chatMutes.userId))
      .leftJoin(muter, eq(muter.id, chatMutes.mutedBy))
      .where(and(isNull(chatMutes.liftedAt), or(isNull(chatMutes.until), gt(chatMutes.until, new Date()))))
      .orderBy(desc(chatMutes.createdAt)))
      .map((m) => ({ ...m, until: m.until ? m.until.getTime() : null }));

    const userNotifications = await db.select().from(notifications).where(eq(notifications.userId, me!.id)).orderBy(desc(notifications.createdAt));
    const html = Layout({
      title: "Laporan Obrolan",
      username: me!.name,
      role: "KETUA_TIM",
      children: KetuaChatReports({ reports, tab, counts, mutes }),
      notifications: userNotifications,
      currentPage: "Laporan Obrolan — Ketua Tim",
      email: me!.email,
      avatarUrl: me!.avatarUrl || me!.profilePicture || undefined,
    });
    return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
  })
  // Larang pemain mengobrol (1 hari, 7 hari, atau selamanya). Jika dari sebuah laporan, laporan itu ditandai selesai.
  .post("/larang", async ({ me, body, request, set }) => {
    if (!sameOrigin(request)) { set.status = 403; return "Ditolak"; }
    const form = (body ?? {}) as Record<string, unknown>;
    const back = "/dashboard/laporan-obrolan?status=" + tabOf(form.kembali);
    const userId = Number(form.userId), days = Number(form.days), reportId = Number(form.reportId);
    if (!Number.isInteger(userId) || !MUTE_OPTIONS.some((o) => o.days === days) || userId === me!.id) return Response.redirect(back, 303);
    const [target] = await db.select({ id: users.id, role: users.role }).from(users).where(eq(users.id, userId));
    if (!target || target.role === "KETUA_TIM") return Response.redirect(back, 303);
    // Laporan harus tentang pemain ini (jika disertakan)
    let validReport: number | null = null;
    if (Number.isInteger(reportId) && reportId > 0) {
      const [rep] = await db.select({ id: chatReports.id }).from(chatReports).where(and(eq(chatReports.id, reportId), eq(chatReports.reportedUserId, userId)));
      validReport = rep ? rep.id : null;
    }
    await muteUser({ userId, by: me!.id, days, reportId: validReport });
    return Response.redirect(back, 303);
  })
  // Cabut larangan mengobrol
  .post("/cabut", async ({ me, body, request, set }) => {
    if (!sameOrigin(request)) { set.status = 403; return "Ditolak"; }
    const form = (body ?? {}) as Record<string, unknown>;
    const back = "/dashboard/laporan-obrolan?status=" + tabOf(form.kembali);
    const userId = Number(form.userId);
    if (Number.isInteger(userId)) await liftMute(userId, me!.id);
    return Response.redirect(back, 303);
  })
  // Ubah status laporan: SELESAI (sudah ditindaklanjuti), DIABAIKAN (tidak melanggar), BARU (buka lagi)
  .post("/:id", async ({ me, params, body, request, set }) => {
    if (!sameOrigin(request)) { set.status = 403; return "Ditolak"; }
    const form = (body ?? {}) as Record<string, unknown>;
    const id = Number(params.id);
    const status = form.status;
    const back = "/dashboard/laporan-obrolan?status=" + tabOf(form.kembali);
    if (!Number.isInteger(id) || !isStatus(status)) return Response.redirect(back, 303);
    await db.update(chatReports)
      .set(status === "BARU" ? { status, reviewedBy: null, reviewedAt: null } : { status, reviewedBy: me!.id, reviewedAt: new Date() })
      .where(eq(chatReports.id, id));
    return Response.redirect(back, 303);
  });
