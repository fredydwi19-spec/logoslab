// Studio Paket tahap 3: halaman Laporan Uji Main (/dashboard/uji-main/:id). Ruang mainnya: /uji-main/:id (index.tsx)
// dan WebSocket Menara Pantau (tanggaLive.ts). Akses tim dicek dari database lewat aksesUji().
import { Elysia } from "elysia";
import { jwt } from "@elysiajs/jwt";
import { desc, eq } from "drizzle-orm";
import { db } from "../db/db";
import { notifications, users } from "../db/schema";
import { Layout } from "../views/layouts/Layout";
import { UjiMainLaporan } from "../views/components/UjiMainLaporan";
import { aksesUji, laporanUji } from "../services/ujiMainService";

export const ujiMainRoutes = new Elysia()
  .use(jwt({ name: "jwt", secret: process.env.JWT_SECRET! }))
  .get("/dashboard/uji-main/:id", async ({ jwt, cookie, params, query, set }) => {
    const payload = cookie.auth?.value ? await jwt.verify(String(cookie.auth.value)) : null;
    if (!payload) return Response.redirect("/", 302);
    const akses = await aksesUji(Number(params.id), Number((payload as any).id));
    const role = String((payload as any).role ?? "USER");
    if (!akses) return Response.redirect("/dashboard/" + role.toLowerCase().split("_")[0], 302);
    const [me] = await db.select({ email: users.email, avatarUrl: users.avatarUrl, profilePicture: users.profilePicture }).from(users).where(eq(users.id, akses.me.id));
    const sesiId = Number(query.sesi);
    const laporan = await laporanUji(akses.project.id, Number.isInteger(sesiId) && sesiId > 0 ? sesiId : null);
    set.headers["Cache-Control"] = "no-store";
    const html = Layout({
      title: "Laporan Uji Main",
      username: akses.me.name,
      role: akses.me.role,
      children: UjiMainLaporan({ project: akses.project, laporan, bolehMain: akses.project.gameType === "QUIZ", kembali: "/dashboard/" + akses.me.role.toLowerCase().split("_")[0] }),
      notifications: await db.select().from(notifications).where(eq(notifications.userId, akses.me.id)).orderBy(desc(notifications.createdAt)),
      currentPage: "Laporan Uji Main Paket Soal",
      email: me?.email ?? "",
      avatarUrl: me?.avatarUrl || me?.profilePicture || undefined,
    });
    return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
  });
