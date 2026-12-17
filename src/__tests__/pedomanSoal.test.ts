import { describe, expect, test } from "bun:test";
import { checkPaket, describeIssue, hasAyat, PEDOMAN } from "../../public/js/pedoman-soal.js";

const quiz = (over: Record<string, unknown> = {}) => ({
  question: "Di kota mana Yesus lahir?", optionA: "Betlehem", optionB: "Nazaret", optionC: "Yerusalem", optionD: "Kapernaum",
  correctAnswer: "A", difficulty: "MUDAH", explanation: "Matius 2:1", ...over,
});
const words = (n: number) => Array.from({ length: n }, (_, i) => ({ word: "KATA" + "ABCDEFGHIJKL"[i], explanation: "Efesus 6:" + (i + 10) }));

describe("hasAyat", () => {
  test("mengenali rujukan ayat", () => {
    expect(hasAyat("Lihat Matius 3:13-17.")).toBe(true);
    expect(hasAyat("1 Korintus 13:4")).toBe(true);
    expect(hasAyat("Kisah Para Rasul 2:1")).toBe(true);
    expect(hasAyat("PB terdiri dari 27 kitab")).toBe(false);
  });
});

describe("checkPaket", () => {
  test("setiap bentuk soal punya pedoman", () => {
    for (const t of ["QUIZ", "FILL_THE_BLANK", "CROSSWORD", "WORD_SEARCH"] as const) expect(PEDOMAN[t].length).toBeGreaterThan(0);
    expect(checkPaket("LAIN", []).errors.length).toBe(1);
  });

  test("Quiz yang benar lolos tanpa saran", () => {
    expect(checkPaket("QUIZ", Array.from({ length: 10 }, (_, i) => quiz({ question: "Soal " + i })))).toEqual({ errors: [], tips: [] });
  });

  test("saran jumlah soal: minimal 3 untuk dimainkan per tema, 10 untuk satu ronde penuh", () => {
    const tipsUmum = (n: number, gt = "QUIZ") => checkPaket(gt, Array.from({ length: n }, (_, i) =>
      gt === "QUIZ" ? quiz({ question: "Soal " + i }) : { fullText: "Yesus lahir di Betlehem " + i, answers: [{ word: "Betlehem", explanation: "Matius 2:1" }] },
    )).tips.filter((t) => t.no === 0);
    expect(tipsUmum(2)[0]!.text).toContain("minimal 3 soal");
    expect(tipsUmum(5)[0]!.text).toContain("10 soal");
    expect(tipsUmum(10)).toEqual([]);
    expect(tipsUmum(2, "FILL_THE_BLANK")[0]!.text).toContain("minimal 3 soal");
    expect(checkPaket("CROSSWORD", []).tips.filter((t) => t.no === 0)).toEqual([]);
  });

  test("Quiz: galat dan saran", () => {
    expect(checkPaket("QUIZ", []).errors.length).toBe(1);
    expect(checkPaket("QUIZ", [quiz({ question: "" })]).errors[0]!.text).toContain("Pertanyaan");
    expect(checkPaket("QUIZ", [quiz({ question: "x".repeat(201) })]).errors.length).toBe(1);
    expect(checkPaket("QUIZ", [quiz({ optionD: "" })]).errors.length).toBe(1);
    expect(checkPaket("QUIZ", [quiz({ optionB: "betlehem" })]).errors[0]!.text).toContain("kembar");
    expect(checkPaket("QUIZ", [quiz({ correctAnswer: "E" })]).errors.length).toBe(1);
    expect(checkPaket("QUIZ", [quiz({ explanation: " " })]).errors.length).toBe(1);
    const r = checkPaket("QUIZ", [quiz({ explanation: "Yesus lahir di Betlehem." })]);
    expect(r.errors).toEqual([]);
    expect(r.tips.filter((t) => t.no > 0)).toEqual([{ no: 1, text: "Penjelasan belum menyebut rujukan ayat." }]);
  });

  test("Fill the Blank: kata rumpang harus satu kata yang muncul utuh", () => {
    const ok = { fullText: "Yesus lahir di kota Betlehem di tanah Yudea.", answers: [{ word: "Betlehem", explanation: "Matius 2:1" }] };
    expect(checkPaket("FILL_THE_BLANK", [ok]).errors).toEqual([]);
    expect(checkPaket("FILL_THE_BLANK", [{ ...ok, fullText: "kota [Betlehem]" }]).errors).toEqual([]);
    expect(checkPaket("FILL_THE_BLANK", [{ ...ok, answers: [] }]).errors.length).toBe(1);
    expect(checkPaket("FILL_THE_BLANK", [{ ...ok, answers: [{ word: "Betle", explanation: "Matius 2:1" }] }]).errors[0]!.text).toContain("tidak muncul utuh");
    expect(checkPaket("FILL_THE_BLANK", [{ ...ok, answers: [{ word: "kota Betlehem", explanation: "Matius 2:1" }] }]).errors[0]!.text).toContain("satu kata");
    expect(checkPaket("FILL_THE_BLANK", [{ ...ok, answers: [{ word: "Betlehem", explanation: "" }] }]).errors.length).toBe(1);
    const empat = ["Yesus", "lahir", "kota", "Betlehem"].map(word => ({ word, explanation: "Matius 2:1" }));
    expect(checkPaket("FILL_THE_BLANK", [{ ...ok, answers: empat }]).errors.length).toBe(1);
  });

  test("TTS: 3-20 soal, jawaban 3-12 huruf, tanpa kembar", () => {
    const ok = ["PETRUS", "YOHANES", "SIMON"].map(answer => ({ clue: "Murid Yesus", answer, explanation: "Matius 10:2" }));
    expect(checkPaket("CROSSWORD", ok)).toEqual({ errors: [], tips: [] });
    expect(checkPaket("CROSSWORD", ok.slice(0, 2)).errors[0]).toEqual({ no: 0, text: "Paket TTS harus berisi 3-20 soal (sekarang 2)." });
    expect(checkPaket("CROSSWORD", [...ok, { clue: "x", answer: "AB", explanation: "Matius 1:1" }]).errors.length).toBe(1);
    expect(checkPaket("CROSSWORD", [...ok, { clue: "x", answer: "PETRUS", explanation: "Matius 1:1" }]).errors[0]!.text).toContain("dua kali");
    expect(checkPaket("CROSSWORD", [...ok, { clue: "x", answer: "PETRUS2", explanation: "Matius 1:1" }]).errors.length).toBe(1);
    expect(checkPaket("CROSSWORD", [...ok, { clue: "", answer: "MARIA", explanation: "" }]).errors.length).toBe(2);
    expect(checkPaket("CROSSWORD", [{ clue: "", answer: "", explanation: "" }, ...ok]).errors).toEqual([]); // baris kosong diabaikan
  });

  test("Word Search: 8-12 kata, huruf saja, penjelasan wajib", () => {
    expect(checkPaket("WORD_SEARCH", words(8))).toEqual({ errors: [], tips: [] });
    expect(checkPaket("WORD_SEARCH", words(7)).errors[0]!.no).toBe(0);
    expect(checkPaket("WORD_SEARCH", words(13)).errors[0]!.no).toBe(0);
    expect(checkPaket("WORD_SEARCH", [...words(8), { word: "Anak Domba", explanation: "Yohanes 1:29" }]).errors).toEqual([]);
    expect(checkPaket("WORD_SEARCH", [...words(8), { word: "KATAA", explanation: "x" }]).errors[0]!.text).toContain("dua kali");
    expect(checkPaket("WORD_SEARCH", [...words(8), { word: "IMAN", explanation: "" }]).errors.length).toBe(1);
    expect(checkPaket("WORD_SEARCH", [...words(8), { word: "IMAN", explanation: "Percaya" }]).tips).toEqual([{ no: 9, text: "Penjelasan belum menyebut rujukan ayat (IMAN)." }]);
  });

  test("describeIssue menyebut nomor soal atau kata", () => {
    expect(describeIssue("QUIZ", { no: 3, text: "Penjelasan belum diisi." })).toBe("Soal 3: Penjelasan belum diisi.");
    expect(describeIssue("WORD_SEARCH", { no: 2, text: "x" })).toBe("Kata 2: x");
    expect(describeIssue("QUIZ", { no: 0, text: "Paket belum berisi soal." })).toBe("Paket belum berisi soal.");
  });
});
