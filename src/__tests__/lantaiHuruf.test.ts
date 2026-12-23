// Tes permainan Gulungan Rusak (Word Search) (src/utils/lantaiHuruf.ts) dan API /api/kota/lantai.
// Tes API butuh server yang sedang berjalan (bun run dev); tes ini tidak mengubah isi database.
import { describe, it, expect } from "bun:test";
import { makeFloor, publicFloor, scrollLine, matchSegment, segmentCells, lantaiScore, todayThemeIndex, findWordCells, WORD_POINTS, TIME_BONUS_MAX, type LantaiTheme } from "../utils/lantaiHuruf";
import { wordSearchPbMudah, wordSearchPbSedang, wordSearchPbSulit } from "../db/seed/wordSearchPb";

let id = 0;
const themes: LantaiTheme[] = ([["MUDAH", wordSearchPbMudah], ["SEDANG", wordSearchPbSedang], ["SULIT", wordSearchPbSulit]] as const)
  .flatMap(([difficulty, list]) => list.map((t) => ({
    id: ++id, theme: t.theme, description: t.description ?? null, difficulty,
    words: JSON.stringify(t.words.map(([word, explanation]) => ({ word, explanation }))),
  })));

describe("makeFloor", () => {
  it("menyusun lantai untuk semua tema bank, muat di halaman (paling besar 15 x 15), dan letak kata benar", () => {
    for (const t of themes) {
      const f = makeFloor(t)!;
      expect(f).not.toBeNull();
      expect(f.gridSize).toBeLessThanOrEqual(15);
      for (const w of f.words) w.cells.forEach(([r, c], i) => expect(f.grid[r]![c]).toBe(w.word[i]!));
    }
  });

  it("tema yang sama selalu menghasilkan lantai yang sama (semua pemain melihat huruf yang sama)", () => {
    expect(JSON.stringify(makeFloor(themes[3]!)!.grid)).toBe(JSON.stringify(makeFloor(themes[3]!)!.grid));
  });

  it("versi untuk browser tidak membawa letak kata dan penjelasan", () => {
    const text = JSON.stringify(publicFloor(makeFloor(themes[0]!)!));
    expect(text).not.toContain('"cells"');
    expect(text).not.toContain('"explanation"');
  });

  it("gulungan rusak: satu baris per kata, kata yang dicari tidak pernah tertulis di baris itu", () => {
    for (const t of themes) {
      const f = makeFloor(t)!;
      const lines = publicFloor(f).lines;
      expect(lines.length).toBe(f.words.length);
      lines.forEach((parts, i) => {
        expect(parts.length).toBeGreaterThanOrEqual(2);
        const word = f.words[i]!.word;
        expect(parts.join(word).toUpperCase()).toContain(word);
        expect(new RegExp(`(?<![\\p{L}])${word}(?![\\p{L}])`, "iu").test(parts.join(" "))).toBe(false);
      });
    }
  });

  it("scrollLine: kata di dalam penjelasan menjadi bagian robek; jika tidak ada, robek di awal", () => {
    expect(scrollLine("PETRUS", "Simon yang diberi nama Petrus, artinya batu karang.")).toEqual(["Simon yang diberi nama ", ", artinya batu karang."]);
    expect(scrollLine("SIMON", "Simon orang Zelot, bukan Simon Petrus.")).toEqual(["", " orang Zelot, bukan ", " Petrus."]);
    expect(scrollLine("ANDREAS", "Saudara Simon Petrus.")).toEqual(["", ": Saudara Simon Petrus."]);
    expect(scrollLine("YAKOBUS", "Yakobusan bukan; Yakobus ya.")).toEqual(["Yakobusan bukan; ", " ya."]);
  });

  it("tema rusak atau kata terlalu sedikit ditolak", () => {
    expect(makeFloor({ ...themes[0]!, words: "bukan json" })).toBeNull();
    expect(makeFloor({ ...themes[0]!, words: JSON.stringify([{ word: "KASIH", explanation: "" }]) })).toBeNull();
  });
});

describe("menandai kata", () => {
  const f = makeFloor(themes[0]!)!;
  const w = f.words[0]!;
  const [a, b] = [w.cells[0]!, w.cells[w.cells.length - 1]!];

  it("huruf pertama sampai terakhir cocok, juga jika ditandai terbalik", () => {
    expect(matchSegment(f, new Set(), a[0], a[1], b[0], b[1]).index).toBe(0);
    expect(matchSegment(f, new Set(), b[0], b[1], a[0], a[1]).index).toBe(0);
  });

  it("kata yang sudah ditemukan tidak dihitung dua kali", () => {
    expect(matchSegment(f, new Set([0]), a[0], a[1], b[0], b[1]).index).toBe(-1);
  });

  it("garis yang tidak lurus atau di luar grid ditolak", () => {
    expect(segmentCells(10, 0, 0, 1, 2)).toBeNull();
    expect(segmentCells(10, 0, 0, 0, 0)).toBeNull();
    expect(segmentCells(10, 0, 0, 0, 10)).toBeNull();
    expect(segmentCells(10, 0, 0, 2.5, 0)).toBeNull();
    expect(segmentCells(10, 3, 3, 0, 0)).toEqual([[3, 3], [2, 2], [1, 1], [0, 0]]);
  });

  it("findWordCells menemukan kata ke segala arah", () => {
    const grid = [["A", "B", "C"], ["D", "E", "F"], ["G", "H", "I"]];
    expect(findWordCells(grid, "IEA")).toEqual([[2, 2], [1, 1], [0, 0]]);
    expect(findWordCells(grid, "XYZ")).toBeNull();
  });
});

describe("skor dan tema hari ini", () => {
  const f = makeFloor(themes[8]!)!; // tema Sedang
  it("bonus waktu hanya jika semua kata ditemukan", () => {
    const all = lantaiScore(f, f.words.length, 360);
    expect(all.score).toBe(f.words.length * WORD_POINTS.SEDANG + TIME_BONUS_MAX);
    expect(all.maxScore).toBe(all.score);
    expect(lantaiScore(f, f.words.length - 1, 360).timeBonus).toBe(0);
    expect(lantaiScore(f, f.words.length, 0).timeBonus).toBe(0);
  });
  it("tema hari ini berganti setiap hari dan selalu dalam jangkauan", () => {
    const a = todayThemeIndex(21, "2026-12-16"), b = todayThemeIndex(21, "2026-12-17");
    expect(b).toBe((a + 1) % 21);
    expect(todayThemeIndex(0, "2026-12-16")).toBe(-1);
  });
});

describe("API Gulungan Rusak (Word Search)", () => {
  const BASE_URL = `http://127.0.0.1:${Number(process.env.PORT) || 8000}`;
  async function cookieFor(role: string) {
    const enc = (d: string | Uint8Array) => Buffer.from(d).toString("base64url");
    const head = enc(JSON.stringify({ alg: "HS256", typ: "JWT" }));
    const body = enc(JSON.stringify({ id: 999999, role, username: "penguji", name: "Penguji", exp: Math.floor(Date.now() / 1000) + 300 }));
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(process.env.JWT_SECRET!), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${head}.${body}`));
    return `auth=${head}.${body}.${enc(new Uint8Array(sig))}`;
  }
  const post = (path: string, body: unknown, cookie?: string) => fetch(BASE_URL + path, {
    method: "POST", headers: { "Content-Type": "application/json", Origin: BASE_URL, ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body),
  });

  it("papan terbuka untuk tamu tanpa letak kata dan penjelasan", async () => {
    const res = await fetch(BASE_URL + "/api/kota/lantai/papan");
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).not.toContain('"cells"');
    expect(text).not.toContain('"explanation"');
  });

  it("mulai, tandai, dan selesai wajib login", async () => {
    expect((await post("/api/kota/lantai/mulai", {})).status).toBe(401);
    expect((await post("/api/kota/lantai/tandai", { sessionId: "x" })).status).toBe(401);
    expect((await post("/api/kota/lantai/selesai", { sessionId: "x" })).status).toBe(401);
  });

  it("tanda yang salah tidak membocorkan kata; sesi asing ditolak", async () => {
    const cookie = await cookieFor("USER");
    expect((await post("/api/kota/lantai/mulai", { themeId: 99999999 }, cookie)).status).toBe(404);
    const start = await (await post("/api/kota/lantai/mulai", {}, cookie)).json() as any;
    if (!start.sessionId) return; // bank kosong di database uji
    expect(JSON.stringify(start)).not.toContain('"cells"');
    const bad = await (await post("/api/kota/lantai/tandai", { sessionId: start.sessionId, r1: 0, c1: 0, r2: 1, c2: 2 }, cookie)).json() as any;
    expect(bad.correct).toBe(false);
    expect(bad.word).toBeUndefined();
    expect((await post("/api/kota/lantai/tandai", { sessionId: "salah", r1: 0, c1: 0, r2: 0, c2: 2 }, cookie)).status).toBe(404);
  });
});
