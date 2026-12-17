import { Elysia } from "elysia";
import { jwt } from "@elysiajs/jwt";
import { and, count, desc, eq, gte } from "drizzle-orm";
import { alias } from "drizzle-orm/mysql-core";
import { db } from "../db/db";
import { masukan, notifications, users } from "../db/schema";
import { Layout } from "../views/layouts/Layout";
import { KetuaMasukan, type MasukanRow, type MasukanTab } from "../views/components/KetuaMasukan";
import { sameOrigin } from "../utils/sameOrigin";
import { BATAS_HARIAN, periksaMasukan } from "../utils/masukan";

// Masukan & lapor bug (tahap 10). Semua pengguna yang login boleh mengirim; hanya Ketua Tim yang boleh membaca dan meninjau.
const STATUSES = ["BARU", "SELESAI", "DIABAIKAN"] as const;
type Status = (typeof STATUSES)[number];
const isStatus = (v: unknown): v is Status => typeof v === "string" && (STATUSES as readonly string[]).includes(v);
const tabOf = (v: unknown): MasukanTab => (isStatus(v) || v === "SEMUA" ? (v as MasukanTab) : "BARU");

// Kirim masukan: POST /api/masukan { jenis, pesan, halaman } (JSON)
export const masukanApiRoutes = new Elysia({ prefix: "/api/masukan" })
  .use(jwt({ name: "jwt", secret: process.env.JWT_SECRET! }))
  .post("/", async ({ jwt, cookie, body, request, set }) => {
    if (!sameOrigin(request)) { set.status = 403; return { error: "Ditolak." }; }
    const payload = cookie.auth?.value ? await jwt.verify(String(cookie.auth.value)) : null;
    const [me] = payload ? await db.select({ id: users.id }).from(users).where(eq(users.id, Number((payload as any).id))) : [];
    if (!me) { set.status = 401; return { error: "Masuk akun dulu untuk mengirim masukan." }; }
    const hasil = periksaMasukan(body);
    if (!hasil.ok) { set.status = 400; return { error: hasil.error }; }
    const sehariLalu = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const [hari] = await db.select({ n: count() }).from(masukan).where(and(eq(masukan.userId, me.id), gte(masukan.createdAt, sehariLalu)));
    if (Number(hari?.n ?? 0) >= BATAS_HARIAN) { set.status = 429; return { error: `Kamu sudah mengirim ${BATAS_HARIAN} masukan hari ini. Coba lagi besok, ya.` }; }
    await db.insert(masukan).values({ userId: me.id, ...hasil.data });
    return { success: true };
  });

// Halaman Ketua: /dashboard/masukan
export const masukanDashboardRoutes = new Elysia({ prefix: "/dashboard/masukan" })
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
    const pengirim = alias(users, "pengirim");
    const peninjau = alias(users, "peninjau");
    const rows: MasukanRow[] = await db
      .select({
        id: masukan.id, jenis: masukan.jenis, pesan: masukan.pesan, halaman: masukan.halaman, status: masukan.status,
        createdAt: masukan.createdAt, reviewedAt: masukan.reviewedAt,
        pengirimNama: pengirim.name, pengirimPeran: pengirim.role, peninjauNama: peninjau.name,
      })
      .from(masukan)
      .innerJoin(pengirim, eq(pengirim.id, masukan.userId))
      .leftJoin(peninjau, eq(peninjau.id, masukan.reviewedBy))
      .where(tab === "SEMUA" ? undefined : eq(masukan.status, tab))
      .orderBy(desc(masukan.createdAt))
      .limit(200);
    const counts = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<Status, number>;
    (await db.select({ status: masukan.status, total: count() }).from(masukan).groupBy(masukan.status))
      .forEach((c) => { counts[c.status] = Number(c.total); });

    const userNotifications = await db.select().from(notifications).where(eq(notifications.userId, me!.id)).orderBy(desc(notifications.createdAt));
    const html = Layout({
      title: "Masukan",
      username: me!.name,
      role: "KETUA_TIM",
      children: KetuaMasukan({ rows, tab, counts }),
      notifications: userNotifications,
      currentPage: "Masukan — Ketua Tim",
      email: me!.email,
      avatarUrl: me!.avatarUrl || me!.profilePicture || undefined,
    });
    return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
  })
  // Ubah status: SELESAI (sudah ditindaklanjuti), DIABAIKAN (tidak perlu tindakan), BARU (buka lagi)
  .post("/:id", async ({ me, params, body, request, set }) => {
    if (!sameOrigin(request)) { set.status = 403; return "Ditolak"; }
    const form = (body ?? {}) as Record<string, unknown>;
    const id = Number(params.id);
    const status = form.status;
    const back = "/dashboard/masukan?status=" + tabOf(form.kembali);
    if (!Number.isInteger(id) || !isStatus(status)) return Response.redirect(back, 303);
    await db.update(masukan)
      .set(status === "BARU" ? { status, reviewedBy: null, reviewedAt: null } : { status, reviewedBy: me!.id, reviewedAt: new Date() })
      .where(eq(masukan.id, id));
    return Response.redirect(back, 303);
  });
