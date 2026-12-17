// Tes ringkasan grafik kemampuan pemain
import { describe, it, expect } from "bun:test";
import { ringkasKemampuan, MIN_GRAFIK } from "../utils/kemampuan";

describe("ringkasKemampuan", () => {
  it("menghitung persen benar per bentuk soal; bentuk yang belum dijawab bernilai null", () => {
    const k = ringkasKemampuan([
      { bentuk: "QUIZ", tema: "Mukjizat Yesus", dijawab: 8, benar: 6 },
      { bentuk: "QUIZ", tema: null, dijawab: 2, benar: 2 },
      { bentuk: "FTB", tema: "Perumpamaan Yesus", dijawab: 4, benar: 1 },
    ]);
    expect(k.total).toBe(14);
    expect(k.cukup).toBe(true);
    expect(k.perBentuk.map((b) => [b.bentuk, b.persen])).toEqual([["QUIZ", 80], ["FTB", 25], ["TTS", null], ["WS", null]]);
  });

  it("belum cukup jawaban: grafik belum dinilai dan tanpa saran", () => {
    const k = ringkasKemampuan([{ bentuk: "QUIZ", tema: null, dijawab: MIN_GRAFIK - 1, benar: 3 }]);
    expect(k.cukup).toBe(false);
    expect(k.saran).toBeNull();
  });

  it("saran: bentuk yang belum dicoba lebih dulu, lalu yang paling lemah", () => {
    const belum = ringkasKemampuan([
      { bentuk: "QUIZ", tema: null, dijawab: 10, benar: 9 },
      { bentuk: "FTB", tema: null, dijawab: 10, benar: 2 },
    ]);
    expect(belum.saran).toEqual({ bentuk: "TTS", gedung: "Lingkaran Ahli Taurat", ke: "ALIM", alasan: "BELUM" });
    const lemah = ringkasKemampuan([
      { bentuk: "QUIZ", tema: null, dijawab: 10, benar: 9 },
      { bentuk: "FTB", tema: null, dijawab: 10, benar: 2 },
      { bentuk: "TTS", tema: null, dijawab: 10, benar: 5 },
      { bentuk: "WS", tema: null, dijawab: 3, benar: 0 },
    ]);
    expect(lemah.saran).toEqual({ bentuk: "FTB", gedung: "Tembok Nehemia", ke: "TEMBOK", alasan: "LEMAH" });
  });

  it("tema terkuat (>=70% benar) dan perlu dilatih (<70%); tema dengan sedikit jawaban dilewati", () => {
    const k = ringkasKemampuan([
      { bentuk: "QUIZ", tema: "A", dijawab: 5, benar: 5 },
      { bentuk: "QUIZ", tema: "B", dijawab: 5, benar: 4 },
      { bentuk: "QUIZ", tema: "C", dijawab: 5, benar: 1 },
      { bentuk: "FTB", tema: "D", dijawab: 2, benar: 0 },
    ]);
    expect(k.temaKuat.map((t) => t.tema)).toEqual(["A", "B"]);
    expect(k.temaLemah.map((t) => [t.tema, t.persen, t.label])).toEqual([["C", 20, "Quiz"]]);
    const banyak = ringkasKemampuan(["A", "B", "C", "D", "E"].map((tema) => ({ bentuk: "QUIZ" as const, tema, dijawab: 10, benar: 9 })));
    expect(banyak.temaKuat).toHaveLength(3);
    expect(banyak.temaLemah).toEqual([]);
  });
});
