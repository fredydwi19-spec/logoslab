import { describe, expect, it } from "bun:test";
import { HARI_LIBUR_MAKS, hitungStreak, streakTampil } from "../utils/streak";

describe("streak dan hari libur", () => {
  it("aturan lama tetap: hari yang sama tetap, kemarin +1, belum pernah = 1", () => {
    expect(hitungStreak({ streak: 4, hariLibur: 0, jeda: 0 }).streak).toBe(4);
    expect(hitungStreak({ streak: 4, hariLibur: 0, jeda: 1 }).streak).toBe(5);
    expect(hitungStreak({ streak: 0, hariLibur: 0, jeda: null }).streak).toBe(1);
    expect(hitungStreak({ streak: 0, hariLibur: 0, jeda: 0 }).streak).toBe(1);
  });

  it("bolos tanpa hari libur: streak mulai lagi dari 1", () => {
    expect(hitungStreak({ streak: 9, hariLibur: 0, jeda: 2 })).toEqual({ streak: 1, hariLibur: 0, liburDipakai: 0, liburBaru: false });
  });

  it("bolos sehari dengan hari libur: streak berlanjut +1, hari libur berkurang 1", () => {
    expect(hitungStreak({ streak: 9, hariLibur: 1, jeda: 2 })).toEqual({ streak: 10, hariLibur: 0, liburDipakai: 1, liburBaru: false });
  });

  it("bolos dua hari butuh dua hari libur", () => {
    expect(hitungStreak({ streak: 9, hariLibur: 2, jeda: 3 })).toEqual({ streak: 10, hariLibur: 0, liburDipakai: 2, liburBaru: false });
    expect(hitungStreak({ streak: 9, hariLibur: 1, jeda: 3 })).toEqual({ streak: 1, hariLibur: 1, liburDipakai: 0, liburBaru: false });
  });

  it("hari libur didapat di setiap kelipatan 7, paling banyak " + HARI_LIBUR_MAKS, () => {
    expect(hitungStreak({ streak: 6, hariLibur: 0, jeda: 1 })).toEqual({ streak: 7, hariLibur: 1, liburDipakai: 0, liburBaru: true });
    expect(hitungStreak({ streak: 13, hariLibur: 1, jeda: 1 })).toEqual({ streak: 14, hariLibur: 2, liburDipakai: 0, liburBaru: true });
    expect(hitungStreak({ streak: 20, hariLibur: 2, jeda: 1 })).toEqual({ streak: 21, hariLibur: 2, liburDipakai: 0, liburBaru: false });
    // aktif lagi di hari yang sama (streak 7 tetap 7) tidak memberi hari libur kedua
    expect(hitungStreak({ streak: 7, hariLibur: 1, jeda: 0 }).liburBaru).toBe(false);
  });

  it("memakai hari libur lalu sampai kelipatan 7 tetap mendapat hari libur baru", () => {
    expect(hitungStreak({ streak: 13, hariLibur: 1, jeda: 2 })).toEqual({ streak: 14, hariLibur: 1, liburDipakai: 1, liburBaru: true });
  });

  it("tampilan: streak hidup selama hari yang bolos masih tertutup hari libur", () => {
    expect(streakTampil({ streak: 5, hariLibur: 0, jeda: 1 })).toEqual({ streak: 5, aktifHariIni: false, terlindungi: false });
    expect(streakTampil({ streak: 5, hariLibur: 0, jeda: 0 })).toEqual({ streak: 5, aktifHariIni: true, terlindungi: false });
    expect(streakTampil({ streak: 5, hariLibur: 0, jeda: 2 }).streak).toBe(0);
    expect(streakTampil({ streak: 5, hariLibur: 1, jeda: 2 })).toEqual({ streak: 5, aktifHariIni: false, terlindungi: true });
    expect(streakTampil({ streak: 5, hariLibur: 1, jeda: 3 }).streak).toBe(0);
    expect(streakTampil({ streak: 5, hariLibur: 0, jeda: null }).streak).toBe(0);
  });
});
