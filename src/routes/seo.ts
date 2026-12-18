import { Elysia } from "elysia";
import { and, eq } from "drizzle-orm";
import { db } from "../db/db";
import { projects } from "../db/schema";
import { escapeHtml } from "../utils/html";

// Alamat utama website untuk sitemap & robots.txt. Di server produksi isi SITE_URL di .env
// (contoh: https://logoslab.com); tanpa itu dipakai alamat dari permintaan yang masuk.
function siteUrl(request: Request): string {
  const fromEnv = process.env.SITE_URL?.trim().replace(/\/+$/, "");
  return fromEnv || new URL(request.url).origin;
}

export const seoRoutes = new Elysia()
  .get("/robots.txt", ({ request }) => {
    const body = [
      "User-agent: *",
      "Disallow: /dashboard",
      "Disallow: /profile",
      "Disallow: /api",
      "",
      `Sitemap: ${siteUrl(request)}/sitemap.xml`,
      "",
    ].join("\n");
    return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
  })
  // Hanya halaman publik: halaman depan, Logos World, dan materi terbit (/materi/:id). Permainan ada di dalam Kota.
  .get("/sitemap.xml", async ({ request }) => {
    const base = siteUrl(request);
    const published = await db
      .select({ id: projects.id, type: projects.type, updatedAt: projects.updatedAt })
      .from(projects)
      .where(and(eq(projects.status, "PUBLISHED"), eq(projects.type, "MATERI")))
      .orderBy(projects.id);

    const entries = [
      `  <url><loc>${escapeHtml(base)}/</loc></url>`,
      `  <url><loc>${escapeHtml(base)}/kota</loc></url>`,
      `  <url><loc>${escapeHtml(base)}/privasi</loc></url>`,
      ...published.map((p) => {
        const path = `/materi/${p.id}`;
        const lastmod = p.updatedAt ? `<lastmod>${new Date(p.updatedAt).toISOString().slice(0, 10)}</lastmod>` : "";
        return `  <url><loc>${escapeHtml(base + path)}</loc>${lastmod}</url>`;
      }),
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join("\n")}\n</urlset>\n`;
    return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
  })
  // Browser dan mesin pencari mencari favicon di alamat paling atas
  .get("/favicon.ico", () => new Response(Bun.file(new URL("../../public/favicon.ico", import.meta.url)), {
    headers: { "Content-Type": "image/x-icon", "Cache-Control": "public, max-age=604800" },
  }));
