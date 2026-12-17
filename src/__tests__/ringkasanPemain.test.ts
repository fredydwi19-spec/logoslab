// Tes bantuan kotak pribadi pemain di halaman depan
import { describe, it, expect } from "bun:test";
import { pilihGedungTerakhir, waktuLalu, GEDUNG_TERCATAT } from "../utils/ringkasanPemain";
import { GEDUNG_KOTA } from "../utils/gedungKota";

describe("pilihGedungTerakhir", () => {
  it("memilih gedung dengan waktu paling akhir", () => {
    const hasil = pilihGedungTerakhir({
      GERBANG: new Date("2026-12-15T10:00:00Z"), TEMBOK: new Date("2026-12-17T08:00:00Z"), DUEL: null, LANTAI: undefined,
    });
    expect(hasil).toEqual({ ke: "TEMBOK", nama: "Tembok Nehemia", waktu: new Date("2026-12-17T08:00:00Z") });
  });

  it("null bila belum pernah bermain", () => {
    expect(pilihGedungTerakhir({})).toBeNull();
  });

  it("nama gedung sama dengan kartu gedung di halaman depan", () => {
    const nama = GEDUNG_KOTA.map((g) => g.name);
    for (const n of Object.values(GEDUNG_TERCATAT)) expect(nama).toContain(n);
  });
});

describe("waktuLalu", () => {
  const now = new Date("2026-12-17T12:00:00Z");
  const lalu = (menit: number) => waktuLalu(new Date(now.getTime() - menit * 60000), now);
  it("menulis waktu dalam bahasa sehari-hari", () => {
    expect(lalu(0)).toBe("baru saja");
    expect(lalu(5)).toBe("5 menit lalu");
    expect(lalu(180)).toBe("3 jam lalu");
    expect(lalu(26 * 60)).toBe("kemarin");
    expect(lalu(4 * 24 * 60)).toBe("4 hari lalu");
    expect(lalu(20 * 24 * 60)).toBe("2 minggu lalu");
    expect(lalu(95 * 24 * 60)).toBe("3 bulan lalu");
  });
});
