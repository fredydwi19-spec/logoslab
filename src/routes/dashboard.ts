import { Elysia } from "elysia";
import { jwt } from "@elysiajs/jwt";
import { getDashboardKpiSummary } from "../services/dashboardService";
import { csvPaket, csvRiwayat } from "../services/kolaborasiService";
import { csvStatistikSoal, csvJawaban } from "../services/jawabanSoalService";
import { APP_TIME_ZONE } from "../utils/timezone";

export const dashboardRoutes = new Elysia({ prefix: "/api/dashboard" })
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
  /**
   * GET /api/dashboard/kpi-summary
   * Menyuplai semua data statistik KPI Cards, Spider Chart, Funnel Chart, dan Heatmap.
   * Akses: KETUA_TIM only.
   */
  .get("/kpi-summary", async ({ user }) => {
    // RBAC Guard: hanya ketua_tim yang boleh mengakses
    if (!user || user.role !== "KETUA_TIM") {
      return new Response(
        JSON.stringify({ error: "Forbidden: Akses hanya untuk Ketua Tim" }),
        { status: 403 }
      );
    }

    try {
      const summary = await getDashboardKpiSummary();
      return { success: true, data: summary };
    } catch (err: any) {
      console.error("[dashboard/kpi-summary] Error:", err.message);
      return new Response(
        JSON.stringify({ error: "Gagal mengambil data KPI" }),
        { status: 500 }
      );
    }
  })
  /**
   * GET /api/dashboard/kolaborasi.csv?jenis=paket|riwayat|soal|jawaban
   * Unduh data penelitian: per paket/materi, per langkah review (dengan catatan Pakar/Ketua),
   * per soal (berapa kali dijawab dan persen benar), atau setiap jawaban pemain (pemain disamarkan dengan kode).
   * Akses: KETUA_TIM only.
   */
  .get("/kolaborasi.csv", async ({ user, query }) => {
    if (!user || user.role !== "KETUA_TIM") {
      return new Response(JSON.stringify({ error: "Forbidden: Akses hanya untuk Ketua Tim" }), { status: 403 });
    }
    const JENIS = { paket: csvPaket, riwayat: csvRiwayat, soal: csvStatistikSoal, jawaban: csvJawaban } as const;
    const jenis = (Object.keys(JENIS) as (keyof typeof JENIS)[]).find((k) => k === query.jenis) ?? "paket";
    try {
      const body = await JENIS[jenis]();
      const tanggal = new Date().toLocaleDateString("en-CA", { timeZone: APP_TIME_ZONE });
      return new Response(body, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="kolaborasi-${jenis}-${tanggal}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    } catch (err: any) {
      console.error("[dashboard/kolaborasi.csv] Error:", err.message);
      return new Response(JSON.stringify({ error: "Gagal menyusun data kolaborasi" }), { status: 500 });
    }
  });
