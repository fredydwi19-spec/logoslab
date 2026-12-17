// Grafik kemampuan pemain (tahap 11): data dari catatan jawaban_soal milik pemain yang login.
// Tema = judul Paket Soal asal soal. Soal lama tanpa paket_id memakai paket awal yang memuatnya (paket_soal_lama), bila ada.
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "../db/db";
import { jawabanSoal, paketSoalLama, projects } from "../db/schema";
import { ringkasKemampuan, type BarisJawaban, type BentukKemampuan, type Kemampuan } from "../utils/kemampuan";

const GAME_TYPE: Record<BentukKemampuan, string> = { QUIZ: "QUIZ", FTB: "FILL_THE_BLANK", TTS: "CROSSWORD", WS: "WORD_SEARCH" };

export async function kemampuanPemain(userId: number): Promise<Kemampuan> {
  const rows = await db.select({
    bentuk: jawabanSoal.bentuk, paketId: jawabanSoal.paketId, soalId: jawabanSoal.soalId,
    dijawab: sql<number>`COUNT(*)`, benar: sql<number>`SUM(${jawabanSoal.benar})`,
  }).from(jawabanSoal).where(eq(jawabanSoal.userId, userId))
    .groupBy(jawabanSoal.bentuk, jawabanSoal.paketId, jawabanSoal.soalId);

  // Judul paket yang tercatat langsung di jawaban
  const paketIds = [...new Set(rows.map((r) => r.paketId).filter((id): id is number => id != null))];
  const judul = new Map<number, string>(paketIds.length
    ? (await db.select({ id: projects.id, title: projects.title }).from(projects).where(inArray(projects.id, paketIds))).map((p) => [p.id, p.title])
    : []);

  // Soal lama: cari paket awal yang memuat soal itu (bentuk soal paket harus sama)
  const soalLama = [...new Set(rows.filter((r) => r.paketId == null).map((r) => r.soalId))];
  const paketAwal = new Map<string, string>();
  if (soalLama.length) {
    const links = await db.select({ soalId: paketSoalLama.soalId, gameType: projects.gameType, title: projects.title })
      .from(paketSoalLama).innerJoin(projects, eq(projects.id, paketSoalLama.paketId))
      .where(and(inArray(paketSoalLama.soalId, soalLama)));
    for (const l of links) paketAwal.set(`${l.gameType}|${l.soalId}`, l.title);
  }

  const baris: BarisJawaban[] = rows.map((r) => ({
    bentuk: r.bentuk,
    tema: r.paketId != null ? judul.get(r.paketId) ?? null : paketAwal.get(`${GAME_TYPE[r.bentuk]}|${r.soalId}`) ?? null,
    dijawab: Number(r.dijawab),
    benar: Number(r.benar ?? 0),
  }));
  return ringkasKemampuan(baris);
}
