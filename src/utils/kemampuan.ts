// Grafik kemampuan pemain (tahap 11): ringkasan jawaban per bentuk soal dan per tema dari catatan jawaban_soal.
// Fungsi di sini tidak memakai database supaya mudah dites; pengambilan data ada di src/services/kemampuanService.ts.

export const BENTUK_KEMAMPUAN = [
  { bentuk: "QUIZ", label: "Quiz", gedung: "Penjaga Gerbang", ke: "GERBANG" },
  { bentuk: "FTB", label: "Fill the Blank", gedung: "Tembok Nehemia", ke: "TEMBOK" },
  { bentuk: "TTS", label: "Teka-Teki Silang", gedung: "Lingkaran Ahli Taurat", ke: "ALIM" },
  { bentuk: "WS", label: "Word Search", gedung: "Gulungan Rusak", ke: "LANTAI" },
] as const;
export type BentukKemampuan = (typeof BENTUK_KEMAMPUAN)[number]["bentuk"];

export const MIN_GRAFIK = 10; // grafik tampil setelah pemain menjawab sebanyak ini
export const MIN_BENTUK = 5;  // persen per bentuk/tema baru dinilai setelah sebanyak ini jawaban
export const JUMLAH_TEMA = 3; // tema terkuat dan terlemah yang ditampilkan
export const BATAS_KUAT = 70;  // persen benar minimal untuk "tema terkuat" (sama dengan label hijau statistik soal); di bawahnya "perlu dilatih"

// Satu baris = sekelompok jawaban (bentuk + tema yang sama). tema null = soal lama yang belum masuk paket.
export type BarisJawaban = { bentuk: BentukKemampuan; tema: string | null; dijawab: number; benar: number };

export type KemampuanBentuk = { bentuk: BentukKemampuan; label: string; gedung: string; ke: string; dijawab: number; benar: number; persen: number | null };
export type KemampuanTema = { tema: string; label: string; dijawab: number; persen: number };
export type Kemampuan = {
  total: number;
  cukup: boolean;
  perBentuk: KemampuanBentuk[];
  temaKuat: KemampuanTema[];
  temaLemah: KemampuanTema[];
  saran: { bentuk: BentukKemampuan; gedung: string; ke: string; alasan: "BELUM" | "LEMAH" } | null;
};

const persen = (benar: number, dijawab: number) => Math.round((benar * 100) / dijawab);

export function ringkasKemampuan(baris: BarisJawaban[]): Kemampuan {
  const perBentuk: KemampuanBentuk[] = BENTUK_KEMAMPUAN.map((b) => {
    const rows = baris.filter((r) => r.bentuk === b.bentuk);
    const dijawab = rows.reduce((n, r) => n + r.dijawab, 0);
    const benar = rows.reduce((n, r) => n + r.benar, 0);
    return { ...b, dijawab, benar, persen: dijawab > 0 ? persen(benar, dijawab) : null };
  });
  const total = perBentuk.reduce((n, b) => n + b.dijawab, 0);

  // Tema: gabungkan per (bentuk, judul paket); hanya tema dengan cukup jawaban yang dinilai
  const temaMap = new Map<string, KemampuanTema & { benar: number }>();
  for (const r of baris) {
    if (!r.tema) continue;
    const key = `${r.bentuk}|${r.tema}`;
    const label = BENTUK_KEMAMPUAN.find((b) => b.bentuk === r.bentuk)!.label;
    const t = temaMap.get(key) ?? { tema: r.tema, label, dijawab: 0, benar: 0, persen: 0 };
    t.dijawab += r.dijawab; t.benar += r.benar;
    temaMap.set(key, t);
  }
  const tema = [...temaMap.values()].filter((t) => t.dijawab >= MIN_BENTUK)
    .map(({ benar, ...t }) => ({ ...t, persen: persen(benar, t.dijawab) }));
  const temaKuat = tema.filter((t) => t.persen >= BATAS_KUAT)
    .sort((a, b) => b.persen - a.persen || b.dijawab - a.dijawab || a.tema.localeCompare(b.tema)).slice(0, JUMLAH_TEMA);
  const temaLemah = tema.filter((t) => t.persen < BATAS_KUAT)
    .sort((a, b) => a.persen - b.persen || b.dijawab - a.dijawab || a.tema.localeCompare(b.tema)).slice(0, JUMLAH_TEMA);

  // Saran: bentuk yang belum pernah dicoba lebih dulu, lalu bentuk dengan persen benar terendah
  const belum = perBentuk.find((b) => b.dijawab === 0);
  const dinilai = perBentuk.filter((b) => b.dijawab >= MIN_BENTUK).sort((a, b) => (a.persen ?? 0) - (b.persen ?? 0));
  const lemah = dinilai[0];
  const saran = total < MIN_GRAFIK ? null
    : belum ? { bentuk: belum.bentuk, gedung: belum.gedung, ke: belum.ke, alasan: "BELUM" as const }
    : lemah ? { bentuk: lemah.bentuk, gedung: lemah.gedung, ke: lemah.ke, alasan: "LEMAH" as const }
    : null;

  return { total, cukup: total >= MIN_GRAFIK, perBentuk, temaKuat, temaLemah, saran };
}
