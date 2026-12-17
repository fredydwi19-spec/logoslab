// Tes pengubah soal Fill the Blank paket ke format Bank Soal (kata rumpang dalam kurung siku).
import { describe, expect, test } from "bun:test";
import { toBankFtb, BANK_LEVEL } from "../utils/paketBank";
import { parseFtb } from "../utils/tembok";

describe("toBankFtb", () => {
  test("kata rumpang diberi kurung siku dan bisa dibaca gedung Tembok Nehemia", () => {
    const r = toBankFtb("Yesus lahir di kota Betlehem di tanah Yudea.", [{ word: "Yudea", explanation: "Matius 2:1" }, { word: "betlehem", explanation: "Lukas 2:4" }]);
    expect(r).toEqual({
      fullText: "Yesus lahir di kota [Betlehem] di tanah [Yudea].",
      answers: [{ word: "Betlehem", explanation: "Lukas 2:4" }, { word: "Yudea", explanation: "Matius 2:1" }],
    });
    const q = parseFtb({ id: 1, fullText: r!.fullText, answers: JSON.stringify(r!.answers), difficulty: "MUDAH" });
    expect(q?.blanks.map(b => b.word)).toEqual(["Betlehem", "Yudea"]);
  });

  test("hanya kata utuh, dan kata yang sama dua kali memakai letak berbeda", () => {
    expect(toBankFtb("Anak domba Allah", [{ word: "dom", explanation: "" }])).toBeNull();
    expect(toBankFtb("kasih dan kasih", [{ word: "kasih", explanation: "a" }, { word: "kasih", explanation: "b" }])?.fullText).toBe("[kasih] dan [kasih]");
    expect(toBankFtb("kota [Betlehem]", [{ word: "Betlehem", explanation: "" }])?.fullText).toBe("kota [Betlehem]");
    expect(toBankFtb("teks", [{ word: "", explanation: "" }])).toBeNull();
  });

  test("tingkat paket diubah ke tingkat Bank", () => {
    expect(BANK_LEVEL).toEqual({ EASY: "MUDAH", MEDIUM: "SEDANG", HARD: "SULIT" });
  });
});
