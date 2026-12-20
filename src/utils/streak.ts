// Hari beruntun (streak) dan hari libur: aturan murni (tanpa database) supaya mudah dites.
// Setiap kali streak mencapai kelipatan LIBUR_SETIAP hari, pemain mendapat 1 hari libur (paling banyak HARI_LIBUR_MAKS).
// Hari libur terpakai otomatis saat pemain kembali setelah bolos: setiap hari yang bolos memakai 1 hari libur.
// Streak tidak putus, tetapi hari yang bolos tidak ikut dihitung (streak hanya bertambah 1 untuk hari ini).
export const LIBUR_SETIAP = 7;
export const HARI_LIBUR_MAKS = 2;

/** jeda = selisih hari (zona aplikasi) antara aktivitas terakhir dan hari ini; null = belum pernah aktif. */
export type KeadaanStreak = { streak: number; hariLibur: number; jeda: number | null };
export type HasilStreak = { streak: number; hariLibur: number; liburDipakai: number; liburBaru: boolean };

/** Streak baru saat pemain beraktivitas hari ini. */
export function hitungStreak({ streak, hariLibur, jeda }: KeadaanStreak): HasilStreak {
  const libur = Math.max(0, Math.min(HARI_LIBUR_MAKS, hariLibur));
  const bolos = jeda === null ? Infinity : jeda - 1;
  let baru = 1, sisa = libur, dipakai = 0;
  if (jeda === 0 && streak > 0) baru = streak;
  else if (jeda === 1) baru = streak + 1;
  else if (streak > 0 && bolos >= 1 && bolos <= libur) { baru = streak + 1; dipakai = bolos; sisa = libur - bolos; }
  const liburBaru = baru > streak && baru % LIBUR_SETIAP === 0 && sisa < HARI_LIBUR_MAKS;
  return { streak: baru, hariLibur: sisa + (liburBaru ? 1 : 0), liburDipakai: dipakai, liburBaru };
}

/** Streak yang ditampilkan: tetap hidup selama hari yang bolos masih bisa ditutup hari libur. */
export function streakTampil({ streak, hariLibur, jeda }: KeadaanStreak): { streak: number; aktifHariIni: boolean; terlindungi: boolean } {
  if (jeda === null || streak <= 0 || jeda > 1 + Math.max(0, hariLibur)) return { streak: 0, aktifHariIni: false, terlindungi: false };
  return { streak, aktifHariIni: jeda === 0, terlindungi: jeda >= 2 };
}

export function teksLiburBaru(streak: number, hariLibur: number): string {
  return `Hebat, ${streak} hari beruntun! Kamu mendapat 1 hari libur (sekarang ${hariLibur}). Kalau suatu hari lupa bermain, hari libur terpakai otomatis dan streak-mu tidak putus.`;
}

export function teksLiburDipakai(dipakai: number, streak: number, sisa: number): string {
  return `Kamu sempat tidak bermain ${dipakai} hari, jadi ${dipakai} hari libur terpakai. Streak-mu tetap berlanjut: ${streak} hari. Sisa hari libur: ${sisa}.`;
}
