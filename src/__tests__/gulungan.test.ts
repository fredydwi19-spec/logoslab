// Tes permainan TTS Lingkaran Ahli Taurat (src/utils/gulungan.ts) dan hak akses API /api/kota.
// Tes API butuh server yang sedang berjalan (bun run dev); tes ini tidak mengubah isi database.
import { describe, it, expect } from "bun:test";
import { makeGulungan, makeGulunganPaket, publicGulungan, clueCells, maxScore, starsFor, GULUNGAN_MIX, type BankTts, type BankLevel } from "../utils/gulungan";
import { ttsPbMudah, ttsPbSedang, ttsPbSulit } from "../db/seed/ttsPb";

let id = 0;
const bank: BankTts[] = ([["MUDAH", ttsPbMudah], ["SEDANG", ttsPbSedang], ["SULIT", ttsPbSulit]] as const)
  .flatMap(([difficulty, list]) => list.map(([clue, answer, verse]) => ({ id: ++id, clue, answer, difficulty: difficulty as BankLevel, explanation: `Lihat ${verse}.` })));

describe("makeGulungan", () => {
  it("menyusun gulungan untuk setiap tingkat dengan jumlah soal sesuai komposisi", () => {
    for (const level of ["MUDAH", "SEDANG", "SULIT"] as const) {
      for (let k = 0; k < 15; k++) {
        const p = makeGulungan(bank, level)!;
        expect(p).not.toBeNull();
        const want = Object.values(GULUNGAN_MIX[level]).reduce((a, b) => a + (b ?? 0), 0);
        expect(p.clues.length).toBe(want);
        // huruf di grid cocok dengan jawaban
        for (const c of p.clues) clueCells(c).forEach(([r, col], i) => expect(p.grid[r]![col]!.letter).toBe(c.answer[i]!));
        // kata rahasia: bukan salah satu jawaban, satu kotak berbeda per huruf, hurufnya cocok
        expect(p.clues.some(c => c.answer === p.secret.word)).toBe(false);
        expect(new Set(p.secret.cells.map(([r, c]) => r + "," + c)).size).toBe(p.secret.word.length);
        p.secret.cells.forEach(([r, c], i) => expect(p.grid[r]![c]!.letter).toBe(p.secret.word[i]!));
      }
    }
  });

  it("mengembalikan null bila bank tidak cukup", () => {
    expect(makeGulungan(bank.filter(b => b.difficulty !== "SULIT"), "SULIT")).toBeNull();
  });

  it("tampilan pemain tidak membocorkan jawaban maupun kata rahasia", () => {
    const p = makeGulungan(bank, "SEDANG")!;
    const shown = JSON.stringify(publicGulungan(p));
    expect(shown).not.toContain('"answer"');
    expect(shown).not.toContain('"letter"');
    expect(shown).not.toContain('"explanation"');
    expect(shown).not.toContain(`"${p.secret.word}"`);
    expect(publicGulungan(p).grid.flat().filter(c => c.slot).length).toBe(p.secret.word.length);
  });

  it("bintang dan nilai penuh", () => {
    const p = makeGulungan(bank, "MUDAH")!;
    expect(maxScore(p)).toBe(p.clues.reduce((s, c) => s + c.points, 0) + 30);
    expect(starsFor(0, 100)).toBe(0);
    expect(starsFor(50, 100)).toBe(1);
    expect(starsFor(60, 100)).toBe(2);
    expect(starsFor(95, 100)).toBe(3);
  });
});

describe("API Kota (Lingkaran Ahli Taurat & Kamus Kata)", () => {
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

  it("tanpa login ditolak", async () => {
    expect((await post("/api/kota/gulungan/mulai", { tingkat: "MUDAH" })).status).toBe(401);
    expect((await fetch(BASE_URL + "/api/kota/kamus")).status).toBe(401);
  });

  it("alamat lama /kota/gulungan dialihkan ke Logos World (TTS kini di Lingkaran Ahli Taurat)", async () => {
    const res = await fetch(BASE_URL + "/kota/gulungan", { redirect: "manual" });
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/kota");
  });

  it("mulai gulungan tidak mengirim kunci, dan jawaban salah dibalas tanpa jawaban benar", async () => {
    const cookie = await cookieFor("USER");
    expect((await post("/api/kota/gulungan/mulai", { tingkat: "SANGAT" }, cookie)).status).toBe(400);
    const res = await post("/api/kota/gulungan/mulai", { tingkat: "MUDAH" }, cookie);
    expect(res.status).toBe(200);
    const json = await res.json() as any;
    const text = JSON.stringify(json);
    expect(text).not.toContain('"answer"');
    expect(text).not.toContain('"letter"');
    const wrong = await (await post("/api/kota/gulungan/jawab", { sessionId: json.sessionId, clueIndex: 0, answer: "QQQQ" }, cookie)).json() as any;
    expect(wrong.correct).toBe(false);
    expect(wrong.answer).toBeUndefined();
    // sesi yang tidak dikenal ditolak
    expect((await post("/api/kota/gulungan/jawab", { sessionId: "salah", clueIndex: 0, answer: "X" }, cookie)).status).toBe(404);
  });
});

describe("makeGulunganPaket (main per tema)", () => {
  const paket = bank.filter(b => b.difficulty === "SEDANG").slice(0, 4).map(b => ({ ...b, paketId: 99 }));
  it("memakai semua pertanyaan paket, tingkat terbanyak, dan kata rahasia dari Bank", () => {
    for (let k = 0; k < 10; k++) {
      const p = makeGulunganPaket(paket, bank)!;
      expect(p).not.toBeNull();
      expect(p.level).toBe("SEDANG");
      expect(p.clues.map(c => c.answer).sort()).toEqual(paket.map(b => b.answer).sort());
      expect(p.clues.every(c => c.paketId === 99)).toBe(true);
      expect(p.clues.some(c => c.answer === p.secret.word)).toBe(false);
      expect(publicGulungan(p).clues.some((c: any) => "paketId" in c)).toBe(false);
    }
  });
  it("menolak paket di bawah 3 pertanyaan", () => {
    expect(makeGulunganPaket(paket.slice(0, 2), bank)).toBeNull();
  });
});
