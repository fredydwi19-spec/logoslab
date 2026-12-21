import { describe, expect, it } from "bun:test";
import { KOLEKSI, SEMUA_POTONGAN, KUNCI_POTONGAN, gulunganDari } from "../../public/js/kota-koleksi-data.js";
import { DESA_KEYS } from "../../public/js/kota-desa.js";
import { ringkasKoleksi, TOTAL_POTONGAN } from "../utils/koleksi";

describe("Koleksi Gulungan", () => {
  it("kunci potongan unik dan setiap potongan berada di peta yang ada", () => {
    expect(KUNCI_POTONGAN.size).toBe(SEMUA_POTONGAN.length);
    const peta = new Set(["yerusalem", ...DESA_KEYS]);
    for (const p of SEMUA_POTONGAN) {
      expect(peta.has(p.peta)).toBe(true);
      expect(p.kunci.length).toBeLessThanOrEqual(30); // kolom koleksi_potongan.kunci
      expect(p.teks.trim().length).toBeGreaterThan(0);
      expect(p.petunjuk.trim().length).toBeGreaterThan(0);
    }
  });

  it("setiap peta punya potongan, dan gulungan Jalan tersebar di kelima kota sekitar", () => {
    for (const m of ["yerusalem", ...DESA_KEYS]) expect(SEMUA_POTONGAN.some((p) => p.peta === m)).toBe(true);
    const jalan = KOLEKSI.find((g) => g.kunci === "jalan")!;
    expect(new Set(jalan.potongan.map((p) => p.peta))).toEqual(new Set(DESA_KEYS));
  });

  it("gulunganDari menemukan gulungan sebuah potongan", () => {
    expect(gulunganDari("betania-2")?.kunci).toBe("betania");
    expect(gulunganDari("palsu")).toBeNull();
  });

  it("ringkasan kemajuan: gulungan lengkap dan semua lengkap; kunci asing diabaikan", () => {
    expect(ringkasKoleksi([])).toEqual({ potongan: 0, total: TOTAL_POTONGAN, lengkap: [], semuaLengkap: false });
    const r = ringkasKoleksi(["betania-1", "betania-2", "betania-3", "jalan-1", "palsu"]);
    expect(r.potongan).toBe(4);
    expect(r.lengkap).toEqual(["betania"]);
    expect(ringkasKoleksi(SEMUA_POTONGAN.map((p) => p.kunci)).semuaLengkap).toBe(true);
  });
});
