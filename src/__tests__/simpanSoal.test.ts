// Tes pemeriksaan soal Quiz / Fill the Blank sebelum disimpan dari editor (soal lama tidak boleh hilang karena isian salah)
import { describe, it, expect } from "bun:test";
import { soalSimpanError } from "../utils/simpanSoal";

const quiz = (over: Record<string, unknown> = {}) => ({ question: "Q", optionA: "a", optionB: "b", optionC: "c", optionD: "d", correctAnswer: "A", difficulty: "MUDAH", ...over });
const ftb = (over: Record<string, unknown> = {}) => ({ fullText: "Yesus lahir di Betlehem", answers: [{ word: "Betlehem", explanation: "" }], difficulty: "SEDANG", ...over });

describe("soalSimpanError", () => {
  it("menerima tingkat yang dikenal (huruf kecil dan spasi di tepi diabaikan)", () => {
    expect(soalSimpanError("QUIZ", [quiz(), quiz({ difficulty: " bonus " }), quiz({ correctAnswer: "d" })])).toBeNull();
    expect(soalSimpanError("FILL_THE_BLANK", [ftb(), ftb({ difficulty: "sulit" })])).toBeNull();
    expect(soalSimpanError("QUIZ", [])).toBeNull();
  });

  it("menolak tingkat dan jawaban yang tidak dikenal", () => {
    expect(soalSimpanError("QUIZ", [quiz(), quiz({ difficulty: "EASY" })])).toContain("Soal 2");
    expect(soalSimpanError("FILL_THE_BLANK", [ftb({ difficulty: "BONUS" })])).toContain("tingkat");
    expect(soalSimpanError("QUIZ", [quiz({ correctAnswer: "E" })])).toContain("A, B, C, atau D");
    expect(soalSimpanError("QUIZ", [quiz({ optionC: "x".repeat(256) })])).toContain("255");
    expect(soalSimpanError("FILL_THE_BLANK", [ftb({ answers: "Betlehem" })])).toContain("kata rumpang");
    expect(soalSimpanError("QUIZ", [null])).toContain("tidak valid");
  });
});
