import { describe, expect, it } from "bun:test";
import {
  ACARA_PAKET_MAKS, TEMPAT_ACARA, bacaAcara, bacaDaftarPaket, labelMinggu, rentangMinggu, seninDari, statusAcara, targetPaket, tempatAcara,
} from "../utils/acaraMingguan";

describe("Acara Mingguan: aturan murni", () => {
  it("tanggal mana pun dibulatkan ke Senin minggunya", () => {
    expect(seninDari("2026-12-18")).toBe("2026-12-14"); // Jumat
    expect(seninDari("2026-12-14")).toBe("2026-12-14"); // Senin
    expect(seninDari("2026-12-20")).toBe("2026-12-14"); // Minggu
    expect(seninDari("2027-01-01")).toBe("2026-12-28"); // lintas tahun
    expect(seninDari("2026-02-30")).toBeNull();
    expect(seninDari("besok")).toBeNull();
  });

  it("minggu acara berlangsung Senin 00.00 sampai Senin berikutnya 00.00 WITA", () => {
    const { mulai, selesai } = rentangMinggu("2026-12-14", "+08:00");
    expect(mulai.toISOString()).toBe("2026-12-13T16:00:00.000Z");
    expect(selesai.toISOString()).toBe("2026-12-20T16:00:00.000Z");
  });

  it("label minggu dalam Bahasa Indonesia", () => {
    expect(labelMinggu("2026-12-14")).toBe("14–20 Desember 2026");
    expect(labelMinggu("2027-03-29")).toBe("29 Maret – 4 April 2027");
    expect(labelMinggu("2026-12-28")).toBe("28 Desember 2026 – 3 Januari 2027");
  });

  it("status acara mengikuti Senin minggu ini", () => {
    expect(statusAcara("2026-12-21", "2026-12-14")).toBe("AKAN");
    expect(statusAcara("2026-12-14", "2026-12-14")).toBe("BERLANGSUNG");
    expect(statusAcara("2026-12-07", "2026-12-14")).toBe("SELESAI");
  });

  it("paket selesai bila 5 soal benar, atau semua soal bila paketnya lebih kecil", () => {
    expect(targetPaket(20)).toBe(5);
    expect(targetPaket(3)).toBe(3);
    expect(targetPaket(0)).toBe(1);
  });

  it("pilihan tempat: gedung permainan di setiap kota, tanpa Rumah Ibadat", () => {
    expect(TEMPAT_ACARA.some((t) => t.gedung === "rumah-ibadat")).toBe(false);
    expect(TEMPAT_ACARA.find((t) => t.value === "yerusalem:tembok-nehemia")?.kota).toBeNull();
    expect(TEMPAT_ACARA.find((t) => t.value === "betania:rumah-belajar")?.kota).toBe("betania");
    expect(TEMPAT_ACARA.some((t) => t.value === "betania:tembok-nehemia")).toBe(false);
    expect(tempatAcara("betania", "diskusi-warga")).toBe("Diskusi Warga di Kota Betania");
  });

  it("formulir acara dibaca dan diperiksa", () => {
    const ok = bacaAcara({ nama: "  Minggu   Paskah ", tema: "Kebangkitan Yesus", kebutuhan: "", minggu: "2026-12-24", tempat: "betania:rumah-belajar" });
    expect(ok).toEqual({ data: { nama: "Minggu Paskah", tema: "Kebangkitan Yesus", kebutuhan: null, minggu: "2026-12-21", kota: "betania", gedung: "rumah-belajar" } });
    expect("error" in bacaAcara({ nama: "ab", tema: "Tema", minggu: "2026-12-24", tempat: "yerusalem:arena-duel" })).toBe(true);
    expect("error" in bacaAcara({ nama: "Acara", tema: "Tema", minggu: "", tempat: "yerusalem:arena-duel" })).toBe(true);
    expect("error" in bacaAcara({ nama: "Acara", tema: "Tema", minggu: "2026-12-24", tempat: "yerusalem:rumah-ibadat" })).toBe(true);
    expect("error" in bacaAcara({ nama: "Acara", tema: "Tema", minggu: "2026-12-24", tempat: "emaus:tembok-nehemia" })).toBe(true);
  });

  it("daftar paket dari JSON: angka unik, paling banyak " + ACARA_PAKET_MAKS, () => {
    expect(bacaDaftarPaket("[3, 3, \"5\", -1, \"x\"]")).toEqual([3, 5]);
    expect(bacaDaftarPaket("rusak")).toEqual([]);
    expect(bacaDaftarPaket(null)).toEqual([]);
    expect(bacaDaftarPaket(JSON.stringify([1, 2, 3, 4, 5, 6, 7, 8])).length).toBe(ACARA_PAKET_MAKS);
  });
});
