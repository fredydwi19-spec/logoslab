// Tes impor CSV soal: teks berkoma dalam tanda kutip, titik koma dari Excel, judul kolom, dan template
import { describe, it, expect } from "bun:test";
import { bacaCsv, tulisCsv, templateCsv, soalDariCsv } from "../../public/js/csv-soal.js";

describe("bacaCsv", () => {
  it("tidak memotong koma di dalam tanda kutip, dan membaca kutip ganda serta baris baru di dalam kutipan", () => {
    expect(bacaCsv('a,b\r\n"Yesus berkata, ""Ikutlah Aku""",x\n"dua\nbaris",y\n')).toEqual([
      ["a", "b"], ['Yesus berkata, "Ikutlah Aku"', "x"], ["dua\nbaris", "y"],
    ]);
  });

  it("mengenali titik koma (Excel berbahasa Indonesia), BOM, dan melewati baris kosong", () => {
    expect(bacaCsv("﻿a;b\n\n1,5;2\n")).toEqual([["a", "b"], ["1,5", "2"]]);
  });

  it("tulisCsv dan bacaCsv saling cocok", () => {
    const rows = [["judul", "isi"], ['Kata "kasih", sabar; murah hati', "baris\nbaru"]];
    expect(bacaCsv(tulisCsv(rows))).toEqual(rows);
  });
});

describe("soalDariCsv", () => {
  it("membaca template sendiri", () => {
    const quiz = soalDariCsv("QUIZ", templateCsv("QUIZ"));
    expect(quiz.soal).toHaveLength(1);
    expect(quiz.soal[0].question).toBe('Siapa yang berkata, "Lihatlah Anak domba Allah"?');
    expect(quiz.soal[0].optionA).toBe("Yohanes Pembaptis");
    const ftb = soalDariCsv("FILL_THE_BLANK", templateCsv("FILL_THE_BLANK"));
    expect(ftb.soal[0]).toMatchObject({ fullText: "Pada mulanya adalah Firman; Firman itu bersama-sama dengan Allah.", difficulty: "MUDAH" });
    expect(ftb.soal[0].answers).toEqual([{ word: "Firman", explanation: "Lihat Yohanes 1:1." }]);
  });

  it("mencocokkan kolom dari judulnya (urutan bebas) dan melaporkan baris yang dilewati", () => {
    const csv = 'difficulty;fullText;word1;explanation1;word2;explanation2;word3;explanation3\nsulit;Kasih itu sabar, kasih itu murah hati;sabar;1 Korintus 13:4;murah;1 Korintus 13:4;hati;x\nmudah;;;;;;;\n';
    const r = soalDariCsv("FILL_THE_BLANK", csv);
    expect(r.soal).toHaveLength(1);
    expect(r.soal[0].difficulty).toBe("SULIT");
    expect(r.soal[0].answers.map((a: any) => a.word)).toEqual(["sabar", "murah", "hati"]);
    expect(r.dilewati).toEqual([{ baris: 2, alasan: "kalimat kosong" }]);
  });

  it("tanpa judul yang dikenal: kolom dibaca menurut urutan template (baris pertama tetap dianggap judul)", () => {
    const r = soalDariCsv("QUIZ", "soal,a,b,c,d,kunci,tingkat,penjelasan\nQ1?,w,x,y,z,c,bonus,Matius 1:1\n");
    expect(r.soal[0]).toMatchObject({ question: "Q1?", correctAnswer: "C", difficulty: "BONUS", explanation: "Matius 1:1" });
  });
});
