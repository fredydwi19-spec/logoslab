// Tes penyusun grid otomatis Word Search & TTS (public/js/puzzle-grid.js) dan aturan simpan TTS (src/utils/crosswordRules.ts).
import { describe, it, expect } from "bun:test";
import { buildWordSearchGrid, buildCrossword } from "../../public/js/puzzle-grid.js";
import { checkAndBuildCrossword } from "../utils/crosswordRules";
import { ttsPbMudah, ttsPbSedang, ttsPbSulit } from "../db/seed/ttsPb";
import { wordSearchPbMudah, wordSearchPbSedang, wordSearchPbSulit } from "../db/seed/wordSearchPb";

// Mencari kata di grid ke arah yang diizinkan
function findWord(grid: string[][], word: string, dirs: [number, number][]) {
  const n = grid.length;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) for (const [dr, dc] of dirs) {
    let ok = true;
    for (let i = 0; i < word.length && ok; i++) ok = grid[r + dr * i]?.[c + dc * i] === word[i];
    if (ok) return true;
  }
  return false;
}

describe("buildWordSearchGrid", () => {
  const themes = [...wordSearchPbMudah, ...wordSearchPbSedang, ...wordSearchPbSulit];

  it("semua tema bank muat di ketiga tingkat dan setiap kata bisa ditemukan sesuai arah tingkatnya", () => {
    const dirs = { EASY: [[0, 1], [1, 0]], MEDIUM: [[0, 1], [1, 0], [0, -1], [-1, 0]], HARD: [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]] } as const;
    for (const t of themes) for (const level of ["EASY", "MEDIUM", "HARD"] as const) {
      const words = t.words.map(w => w[0]);
      const r = buildWordSearchGrid(words, level);
      expect(r.error).toBeUndefined();
      expect(r.gridData!.length).toBe(r.gridSize!);
      expect(r.gridData!.every(row => row.length === r.gridSize && row.every(ch => /^[A-Z]$/.test(ch)))).toBe(true);
      for (const w of words) expect(findWord(r.gridData!, w, dirs[level] as unknown as [number, number][])).toBe(true);
    }
  });

  it("hasil selalu sama untuk kata yang sama, berapa pun urutannya", () => {
    const words = themes[0]!.words.map(w => w[0]);
    expect(JSON.stringify(buildWordSearchGrid(words, "HARD"))).toBe(JSON.stringify(buildWordSearchGrid([...words].reverse(), "HARD")));
  });
});

describe("buildCrossword", () => {
  const all = [...ttsPbMudah, ...ttsPbSedang, ...ttsPbSulit].map(([clue, answer]) => ({ clue, answer }));

  it("menyusun TTS dari soal bank: huruf di grid cocok, nomor urut, dan tidak ada kata yang menempel sejajar", () => {
    for (let k = 0; k < 30; k++) {
      const items = [...new Map(Array.from({ length: 5 + (k % 10) }, (_, i) => all[(k * 41 + i * 13) % all.length]!).map(it => [it.answer, it])).values()];
      const r = buildCrossword(items);
      expect(r.unplaced).toEqual([]);
      expect(r.clues.length).toBe(items.length);
      const g = r.gridData;
      for (const c of r.clues) {
        const [dr, dc] = c.direction === "ACROSS" ? [0, 1] : [1, 0];
        expect(g[c.startRow]![c.startCol]!.number).toBe(c.number);
        for (let i = 0; i < c.answer.length; i++) expect(g[c.startRow + dr * i]![c.startCol + dc * i]!.letter).toBe(c.answer[i]!);
        // kotak sebelum awal dan sesudah akhir kata harus hitam/di luar grid
        const before = g[c.startRow - dr]?.[c.startCol - dc], after = g[c.startRow + dr * c.answer.length]?.[c.startCol + dc * c.answer.length];
        expect(!before || before.isBlack).toBe(true);
        expect(!after || after.isBlack).toBe(true);
      }
      // Setiap rangkaian huruf mendatar/menurun sepanjang 2+ harus sebuah jawaban (tidak ada kata "liar")
      const answers = new Set(r.clues.map(c => c.direction + c.startRow + "," + c.startCol + c.answer));
      for (let row = 0; row < g.length; row++) for (let col = 0; col < g.length; col++) for (const dir of ["ACROSS", "DOWN"] as const) {
        const [dr, dc] = dir === "ACROSS" ? [0, 1] : [1, 0];
        const prev = g[row - dr]?.[col - dc];
        if (g[row]![col]!.isBlack || (prev && !prev.isBlack)) continue;
        let word = "";
        for (let i = 0; g[row + dr * i]?.[col + dc * i] && !g[row + dr * i]![col + dc * i]!.isBlack; i++) word += g[row + dr * i]![col + dc * i]!.letter;
        if (word.length >= 2) expect(answers.has(dir + row + "," + col + word)).toBe(true);
      }
    }
  });

  it("hasil sama walau urutan soal berbeda", () => {
    const items = all.slice(0, 8);
    expect(JSON.stringify(buildCrossword(items).gridData)).toBe(JSON.stringify(buildCrossword([...items].reverse()).gridData));
  });
});

describe("checkAndBuildCrossword", () => {
  const ok = [{ clue: "Ibu Yesus", answer: "Maria" }, { clue: "Rasul", answer: "PAULUS" }, { clue: "Murid", answer: "PETRUS" }];

  it("menerima 3 soal yang bisa disilangkan dan merapikan jawaban", () => {
    const r = checkAndBuildCrossword(ok);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.clues.map(c => c.answer).sort()).toEqual(["MARIA", "PAULUS", "PETRUS"]);
  });

  it("menolak soal kurang/lebih, tanpa petunjuk, angka, jawaban kembar, dan jawaban yang tidak bisa disilangkan", () => {
    expect(checkAndBuildCrossword(ok.slice(0, 2)).ok).toBe(false);
    expect(checkAndBuildCrossword(Array.from({ length: 21 }, (_, i) => ({ clue: "x", answer: "AB" + "CDEFGHIJKLMNOPQRSTUVWXYZ"[i] }))).ok).toBe(false);
    expect(checkAndBuildCrossword([...ok, { clue: "", answer: "SIMON" }]).ok).toBe(false);
    expect(checkAndBuildCrossword([...ok, { clue: "x", answer: "SIMON2" }]).ok).toBe(false);
    expect(checkAndBuildCrossword([...ok, { clue: "x", answer: "maria" }]).ok).toBe(false);
    const r = checkAndBuildCrossword([...ok, { clue: "x", answer: "XYZ" }]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain("XYZ");
    expect(checkAndBuildCrossword("bukan daftar").ok).toBe(false);
  });
});
