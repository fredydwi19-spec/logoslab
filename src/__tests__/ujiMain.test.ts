import { describe, expect, test } from "bun:test";
import { bacaCatatan, ringkasSoal, salinSoal, soalPublik, UJI_MAKS_SOAL, type SoalUji } from "../utils/ujiMain";

const soal = (id: number, benar = "A"): SoalUji => ({ id, question: "Soal " + id, optionA: "a", optionB: "b", optionC: "c", optionD: "d", correctAnswer: benar, explanation: "" });
const j = (soalId: number, pilihan: string, benar: boolean, waktuMs: number | null = 5000) => ({ soalId, pilihan, benar, waktuMs });

describe("Uji Main: catatan dan soal", () => {
  test("catatan dirapikan, 3-300 huruf", () => {
    expect(bacaCatatan("  pilihan   B juga benar ")).toBe("pilihan B juga benar");
    expect(bacaCatatan("ok")).toBeNull();
    expect(bacaCatatan("x".repeat(301))).toBeNull();
    expect(bacaCatatan(null)).toBeNull();
  });
  test("salinan soal dibatasi dan soal publik tanpa kunci jawaban", () => {
    const rows = Array.from({ length: 40 }, (_, i) => ({ ...soal(i + 1), explanation: null }));
    expect(salinSoal(rows).length).toBe(UJI_MAKS_SOAL);
    const p = soalPublik(soal(1)) as Record<string, unknown>;
    expect(p.correctAnswer).toBeUndefined();
    expect(p.explanation).toBeUndefined();
  });
});

describe("Uji Main: ringkasan per soal", () => {
  test("persen benar, rata-rata waktu, sebaran, catatan", () => {
    const [r] = ringkasSoal([soal(1)], [j(1, "A", true, 3000), j(1, "B", false, 7000), j(1, "B", false, 5000), j(1, "", false, null), j(1, "", false, null)], [{ soalId: 1, nama: "Ani", catatan: "B ambigu" }]);
    expect(r!.pemain).toBe(5);
    expect(r!.persen).toBe(20);
    expect(r!.rataDetik).toBe(5);
    expect(r!.sebaran).toEqual({ A: 1, B: 2, C: 0, D: 0, KOSONG: 2 });
    expect(r!.catatan).toEqual([{ nama: "Ani", catatan: "B ambigu" }]);
    expect(r!.label.map((l) => l.kode)).toEqual(["SULIT", "PENGECOH", "HABIS"]);
  });
  test("terlalu mudah: semua benar dan cepat", () => {
    const [r] = ringkasSoal([soal(1)], [j(1, "A", true, 2000), j(1, "A", true, 3000)], []);
    expect(r!.label.map((l) => l.kode)).toEqual(["MUDAH"]);
  });
  test("tanpa label bila baru satu orang atau hasil wajar", () => {
    expect(ringkasSoal([soal(1)], [j(1, "B", false)], [])[0]!.label).toEqual([]);
    expect(ringkasSoal([soal(1)], [j(1, "A", true, 6000), j(1, "A", true, 6000), j(1, "C", false)], [])[0]!.label).toEqual([]);
  });
  test("soal tanpa jawaban: persen kosong, nomor urut", () => {
    const r = ringkasSoal([soal(1), soal(2)], [j(1, "A", true)], []);
    expect(r[1]!.persen).toBeNull();
    expect(r.map((x) => x.no)).toEqual([1, 2]);
  });
});
