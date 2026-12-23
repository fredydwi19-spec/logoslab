// Studio Paket tahap 3 (Uji Main Bersama): aturan murni untuk sesi uji main dan laporannya (mudah dites).
// Tim memainkan paket Quiz draf di ruang Menara Pantau khusus tim: tanpa bot, nyawa tidak berkurang, semua soal dimainkan
// berurutan dengan pilihan A–D sesuai urutan di editor (tidak diacak), supaya laporan mudah dicocokkan dengan editor.

export const UJI_MAKS_SOAL = 30;
export const UJI_MIN_SOAL = 3;
export const CATATAN_MAKS = 300;
const HURUF = ["A", "B", "C", "D"] as const;

export type SoalUji = { id: number; question: string; optionA: string; optionB: string; optionC: string; optionD: string; correctAnswer: string; explanation: string };

/** Catatan 🚩 dari anggota tim: dirapikan, 3–300 huruf; null bila tidak sah. */
export function bacaCatatan(v: unknown): string | null {
  const t = String(v ?? "").replace(/\s+/g, " ").trim();
  return t.length >= 3 && t.length <= CATATAN_MAKS ? t : null;
}

/** Salinan soal untuk sesi (urutan editor, paling banyak UJI_MAKS_SOAL). */
export function salinSoal(rows: { id: number; question: string; optionA: string; optionB: string; optionC: string; optionD: string; correctAnswer: string; explanation: string | null }[]): SoalUji[] {
  return rows.slice(0, UJI_MAKS_SOAL).map((r) => ({
    id: r.id, question: r.question, optionA: r.optionA, optionB: r.optionB, optionC: r.optionC, optionD: r.optionD,
    correctAnswer: r.correctAnswer, explanation: r.explanation ?? "",
  }));
}

/** Soal seperti yang dikirim ke pemain (tanpa kunci jawaban). */
export function soalPublik(q: SoalUji) {
  return { id: q.id, question: q.question, optionA: q.optionA, optionB: q.optionB, optionC: q.optionC, optionD: q.optionD, sumber: null };
}

export type Label = { kode: "SULIT" | "MUDAH" | "PENGECOH" | "HABIS"; teks: string };
export type RingkasanSoal = {
  no: number; soal: SoalUji; pemain: number; benar: number; persen: number | null; rataDetik: number | null;
  sebaran: Record<"A" | "B" | "C" | "D" | "KOSONG", number>; label: Label[];
  catatan: { nama: string; catatan: string }[];
};

/**
 * Ringkasan per soal: berapa yang benar, rata-rata waktu menjawab, sebaran pilihan, catatan, dan label bantuan:
 * - "Banyak yang salah": ≤ 50% benar; - "Terlalu mudah?": semua benar dan rata-rata < 4 detik;
 * - "Pengecoh kuat": satu pilihan salah dipilih ≥ 40% pemain; - "Banyak yang kehabisan waktu": ≥ 40% tidak memilih.
 * Label baru diberikan bila minimal 2 orang menjawab.
 */
export function ringkasSoal(
  soal: SoalUji[],
  jawaban: { soalId: number; pilihan: string; benar: boolean; waktuMs: number | null }[],
  catatan: { soalId: number; nama: string; catatan: string }[],
): RingkasanSoal[] {
  return soal.map((q, i) => {
    const js = jawaban.filter((j) => j.soalId === q.id);
    const sebaran = { A: 0, B: 0, C: 0, D: 0, KOSONG: 0 };
    for (const j of js) {
      if ((HURUF as readonly string[]).includes(j.pilihan)) sebaran[j.pilihan as "A"]++; else sebaran.KOSONG++;
    }
    const benar = js.filter((j) => j.benar).length;
    const waktu = js.map((j) => j.waktuMs).filter((w): w is number => typeof w === "number" && w >= 0);
    const rataMs = waktu.length ? waktu.reduce((a, b) => a + b, 0) / waktu.length : null;
    const n = js.length;
    const persen = n ? Math.round((100 * benar) / n) : null;
    const label: Label[] = [];
    if (n >= 2 && persen !== null) {
      if (persen <= 50) label.push({ kode: "SULIT", teks: "Banyak yang salah" });
      if (persen === 100 && rataMs !== null && rataMs < 4000) label.push({ kode: "MUDAH", teks: "Terlalu mudah?" });
      for (const h of HURUF) {
        if (h !== q.correctAnswer && sebaran[h] / n >= 0.4) label.push({ kode: "PENGECOH", teks: `Pengecoh kuat: pilihan ${h}` });
      }
      if (sebaran.KOSONG / n >= 0.4) label.push({ kode: "HABIS", teks: "Banyak yang kehabisan waktu" });
    }
    return {
      no: i + 1, soal: q, pemain: n, benar, persen, rataDetik: rataMs === null ? null : Math.round(rataMs / 100) / 10, sebaran, label,
      catatan: catatan.filter((c) => c.soalId === q.id).map(({ nama, catatan }) => ({ nama, catatan })),
    };
  });
}
