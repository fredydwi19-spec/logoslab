import { Elysia } from "elysia";
import { jwt } from "@elysiajs/jwt";
import { desc, eq } from "drizzle-orm";
import { db } from "../db/db";
import { notifications, users } from "../db/schema";
import { Layout } from "../views/layouts/Layout";
import { PanduanTim } from "../views/components/PanduanTim";
import { panduanUntuk } from "../utils/panduanTim";
import { periksaUjiCoba } from "../services/periksaUjiCobaService";

// Halaman Panduan tim (tahap 12): /dashboard/panduan. Peran dicek dari database; pemain biasa diarahkan ke dashboard-nya.
export const panduanTimRoutes = new Elysia({ prefix: "/dashboard/panduan" })
  .use(jwt({ name: "jwt", secret: process.env.JWT_SECRET! }))
  .get("/", async ({ jwt, cookie, set }) => {
    const token = cookie.auth?.value;
    const payload = token ? await jwt.verify(String(token)) : null;
    const [me] = payload
      ? await db.select({ id: users.id, name: users.name, role: users.role, email: users.email, avatarUrl: users.avatarUrl, profilePicture: users.profilePicture })
          .from(users).where(eq(users.id, Number((payload as any).id)))
      : [];
    if (!me) return Response.redirect("/", 302);
    const panduan = panduanUntuk(me.role);
    if (!panduan) return Response.redirect("/dashboard/user", 302);
    set.headers["Cache-Control"] = "no-store";

    const periksa = me.role === "KETUA_TIM" ? await periksaUjiCoba() : null;
    const userNotifications = await db.select().from(notifications).where(eq(notifications.userId, me.id)).orderBy(desc(notifications.createdAt));
    const html = Layout({
      title: "Panduan",
      username: me.name,
      role: me.role,
      children: PanduanTim({ panduan, periksa }),
      notifications: userNotifications,
      currentPage: "Panduan — " + panduan.label,
      email: me.email,
      avatarUrl: me.avatarUrl || me.profilePicture || undefined,
    });
    return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
  });
