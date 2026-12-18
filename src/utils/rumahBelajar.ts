// Aturan Rumah Belajar (Quiz) di kota-kota sekitar Yerusalem: dipakai src/routes/kotaDesa.ts dan tes.
export const BELAJAR_SOAL = 10;        // soal per putaran (diambil acak dari paket Quiz kota itu)
export const BELAJAR_XP_BENAR = 2;     // XP per jawaban benar
export const BELAJAR_BONUS_SEMPURNA = 10; // semua benar
// XP hanya untuk putaran pertama yang diselesaikan setiap hari di setiap kota; putaran berikutnya latihan.

/** XP satu putaran: 2 per jawaban benar, +10 bila semua benar. 0 bila hari ini sudah mendapat XP di kota ini. */
export function belajarXp(benar: number, total: number, sudahHariIni: boolean): number {
  if (sudahHariIni || total <= 0) return 0;
  const b = Math.max(0, Math.min(benar, total));
  return b * BELAJAR_XP_BENAR + (b === total ? BELAJAR_BONUS_SEMPURNA : 0);
}

/** Bintang 0-3 dari persentase jawaban benar (≥50% satu, ≥80% dua, semua benar tiga). */
export function belajarBintang(benar: number, total: number): number {
  if (total <= 0) return 0;
  if (benar >= total) return 3;
  const p = benar / total;
  return p >= 0.8 ? 2 : p >= 0.5 ? 1 : 0;
}

/** Label riwayat XP (juga dipakai untuk memeriksa apakah XP hari ini sudah diambil). */
export const belajarLabel = (namaKota: string) => `Rumah Belajar ${namaKota}`;
