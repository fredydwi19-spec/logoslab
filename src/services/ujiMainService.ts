// Studio Paket tahap 3 (Uji Main Bersama): akses tim, soal draf, penyimpanan sesi, dan laporan.
// Ruang mainnya ada di src/routes/tanggaLive.ts (Menara Pantau bersama); halaman laporan di src/routes/ujiMain.ts.
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "../db/db";
import { notifications, projects, questionBank, ujiMainCatatan, ujiMainJawaban, ujiMainSesi, users } from "../db/schema";
import { adalahRekan, rekanPaket } from "./kanvasService";
import { ringkasSoal, salinSoal, type SoalUji, UJI_MIN_SOAL } from "../utils/ujiMain";

/** Paket GAME yang boleh diuji pengguna ini: Ketua Tim, Pembuat utama, Pakar paket, atau rekan. Null = tidak boleh. */
export async function aksesUji(projectId: number, userId: number) {
  if (!Number.isInteger(projectId) || projectId <= 0) return null;
  const [me] = await db.select({ id: users.id, role: users.role, name: users.name }).from(users).where(eq(users.id, userId));
  const [project] = await db.select({ id: projects.id, title: projects.title, type: projects.type, gameType: projects.gameType, idPembuat: projects.idPembuat, idPakar: projects.idPakar })
    .from(projects).where(eq(projects.id, projectId));
  if (!me || !project || project.type !== "GAME") return null;
  const tim = me.role === "KETUA_TIM" || project.idPembuat === me.id || project.idPakar === me.id || (me.role === "PEMBUAT_GAME" && await adalahRekan(projectId, me.id));
  return tim ? { me, project } : null;
}

/** Soal draf paket Quiz untuk diuji (urutan editor). */
export async function soalUji(projectId: number): Promise<{ soal: SoalUji[] } | { error: string }> {
  const rows = await db.select().from(questionBank).where(eq(questionBank.projectId, projectId)).orderBy(asc(questionBank.level), asc(questionBank.id));
  if (rows.length < UJI_MIN_SOAL) return { error: `Paket ini baru punya ${rows.length} soal. Uji main butuh minimal ${UJI_MIN_SOAL} soal.` };
  return { soal: salinSoal(rows) };
}

export async function buatSesi(projectId: number, userId: number, kodeRuang: string, soal: SoalUji[]) {
  const [res] = await db.insert(ujiMainSesi).values({ projectId, dibuatOleh: userId, kodeRuang, soalJson: JSON.stringify(soal) });
  return Number((res as any).insertId);
}

export async function catatJawabanUji(sesiId: number, rows: { userId: number; soalId: number; pilihan: string; benar: boolean; waktuMs: number | null }[]) {
  if (rows.length) await db.insert(ujiMainJawaban).ignore().values(rows.map((r) => ({ sesiId, ...r })));
}

export async function simpanCatatanUji(sesiId: number, userId: number, soalId: number, catatan: string) {
  await db.insert(ujiMainCatatan).values({ sesiId, userId, soalId, catatan });
}

export async function selesaiSesi(sesiId: number) {
  await db.update(ujiMainSesi).set({ selesaiAt: new Date() }).where(eq(ujiMainSesi.id, sesiId));
}

const UNDANG_JEDA_MS = 10 * 60_000;
const undangTerakhir = new Map<number, number>();

/** Beri tahu anggota tim lain bahwa ruang uji main dibuka (paling sering sekali per 10 menit per paket). */
export async function undangTimUji(projectId: number, judul: string, olehId: number, olehNama: string, kode: string) {
  const now = Date.now();
  if (now - (undangTerakhir.get(projectId) ?? 0) < UNDANG_JEDA_MS) return;
  undangTerakhir.set(projectId, now);
  const [p] = await db.select({ idPembuat: projects.idPembuat, idPakar: projects.idPakar }).from(projects).where(eq(projects.id, projectId));
  if (!p) return;
  const penerima = new Set<number>([p.idPembuat, ...(p.idPakar ? [p.idPakar] : []), ...(await rekanPaket(projectId)).map((r) => r.id)]);
  penerima.delete(olehId);
  if (penerima.size) await db.insert(notifications).values([...penerima].map((userId) => ({
    userId, projectId, message: `${olehNama} membuka Uji Main Bersama paket "${judul}" di Menara Pantau. Gabung dengan kode ruang ${kode} (Menara Pantau → Gabung ruang teman).`,
  })));
}

/** Laporan uji main: daftar sesi dan ringkasan per soal untuk sesi terpilih (bawaan: sesi terbaru). */
export async function laporanUji(projectId: number, sesiId: number | null) {
  const sesi = await db.select({ id: ujiMainSesi.id, kode: ujiMainSesi.kodeRuang, createdAt: ujiMainSesi.createdAt, selesaiAt: ujiMainSesi.selesaiAt, oleh: users.name })
    .from(ujiMainSesi).leftJoin(users, eq(users.id, ujiMainSesi.dibuatOleh))
    .where(eq(ujiMainSesi.projectId, projectId)).orderBy(desc(ujiMainSesi.id)).limit(20);
  if (!sesi.length) return { sesi: [], pilihan: null, ringkasan: [], pemain: [] as string[] };
  const pemainPerSesi = new Map((await db.select({ sesiId: ujiMainJawaban.sesiId, n: sql<number>`COUNT(DISTINCT ${ujiMainJawaban.userId})` })
    .from(ujiMainJawaban).where(inArray(ujiMainJawaban.sesiId, sesi.map((s) => s.id))).groupBy(ujiMainJawaban.sesiId)).map((r) => [r.sesiId, Number(r.n)]));
  const pilihan = sesi.find((s) => s.id === sesiId) ?? sesi[0]!;
  const [baris] = await db.select({ soalJson: ujiMainSesi.soalJson }).from(ujiMainSesi).where(and(eq(ujiMainSesi.id, pilihan.id), eq(ujiMainSesi.projectId, projectId)));
  let soal: SoalUji[] = [];
  try { soal = JSON.parse(baris?.soalJson ?? "[]"); } catch { soal = []; }
  const jawaban = await db.select({ soalId: ujiMainJawaban.soalId, pilihan: ujiMainJawaban.pilihan, benar: ujiMainJawaban.benar, waktuMs: ujiMainJawaban.waktuMs, nama: users.name })
    .from(ujiMainJawaban).innerJoin(users, eq(users.id, ujiMainJawaban.userId)).where(eq(ujiMainJawaban.sesiId, pilihan.id));
  const catatan = await db.select({ soalId: ujiMainCatatan.soalId, nama: users.name, catatan: ujiMainCatatan.catatan })
    .from(ujiMainCatatan).innerJoin(users, eq(users.id, ujiMainCatatan.userId)).where(eq(ujiMainCatatan.sesiId, pilihan.id)).orderBy(asc(ujiMainCatatan.id));
  return {
    sesi: sesi.map((s) => ({ ...s, pemain: pemainPerSesi.get(s.id) ?? 0 })),
    pilihan,
    ringkasan: ringkasSoal(soal, jawaban, catatan),
    pemain: [...new Set(jawaban.map((j) => j.nama))].sort(),
  };
}
