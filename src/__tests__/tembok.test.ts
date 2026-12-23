// Tes permainan Tembok Nehemia (src/utils/tembok.ts) dan API /api/kota/tembok.
// Tes API butuh server yang sedang berjalan (bun run dev); tes ini tidak mengubah isi database.
import { describe, it, expect } from "bun:test";
import { parseFtb, pickRound, pickPaketRound, mainLevel, publicQuestion, checkBlanks, stonesFor, roundXp, roundsLeft, wallProgress, ROUND_SIZE, TEMBOK_TARGET, STONES_PER_SECTION, TEMBOK_SECTIONS, DAILY_ROUNDS, type BankFtb } from "../utils/tembok";

const row = (id: number, fullText: string, words: string[], difficulty: BankFtb["difficulty"] = "MUDAH"): BankFtb =>
  ({ id, fullText, difficulty, answers: JSON.stringify(words.map((word) => ({ word, explanation: "Lihat ayat." }))) });

describe("parseFtb", () => {
  it("memecah kalimat menjadi potongan teks dan bagian kosong", () => {
    const q = parseFtb(row(1, "Yesus lahir di [Betlehem] di tanah [Yudea].", ["Betlehem", "Yudea"]))!;
    expect(q.segments).toEqual(["Yesus lahir di ", " di tanah ", "."]);
    expect(q.blanks.map((b) => b.word)).toEqual(["Betlehem", "Yudea"]);
  });
  it("menolak data yang tidak cocok", () => {
    expect(parseFtb(row(1, "Tanpa kurung.", ["Kata"]))).toBeNull();
    expect(parseFtb(row(1, "Satu [Kata] saja.", ["Kata", "Lebih"]))).toBeNull();
    expect(parseFtb(row(1, "Satu [Kata] saja.", ["Lain"]))).toBeNull();
    expect(parseFtb({ ...row(1, "Satu [Kata].", ["Kata"]), answers: "bukan json" })).toBeNull();
  });
});

describe("ronde", () => {
  const bank = Array.from({ length: 30 }, (_, i) => row(i + 1, `Kalimat ${i} [Kata${i}].`, [`Kata${i}`], i % 2 ? "SULIT" : "MUDAH"));
  it("mengambil 10 soal dari tingkat yang dipilih tanpa kembar", () => {
    const qs = pickRound(bank, "SULIT");
    expect(qs.length).toBe(ROUND_SIZE);
    expect(new Set(qs.map((q) => q.id)).size).toBe(ROUND_SIZE);
    expect(qs.every((q) => q.id % 2 === 0)).toBe(true); // id genap = indeks ganjil = SULIT
  });
  it("versi untuk browser tidak membawa kata jawaban", () => {
    const text = JSON.stringify(publicQuestion(parseFtb(row(1, "Ibu Yesus bernama [Maria].", ["Maria"]))!));
    expect(text).not.toContain("Maria");
    expect(text).toContain('"length":5');
  });
  it("jawaban dicek tanpa membedakan huruf besar/kecil dan spasi di tepi; semua bagian harus benar", () => {
    const q = parseFtb(row(1, "[Petrus] dan [Andreas].", ["Petrus", "Andreas"]))!;
    expect(checkBlanks(q, [" petrus ", "ANDREAS"]).correct).toBe(true);
    expect(checkBlanks(q, ["Petrus", "Yohanes"]).correct).toBe(false);
    expect(checkBlanks(q, "bukan larik").correct).toBe(false);
  });
});

describe("batu dan XP", () => {
  it("batu sesuai tingkat, +1 setiap 3 benar berturut-turut", () => {
    expect([1, 2, 3, 4, 5, 6].map((n) => stonesFor("MUDAH", n))).toEqual([1, 1, 2, 1, 1, 2]);
    expect(stonesFor("SULIT", 3)).toBe(4);
  });
  it("XP 2 per jawaban benar + 10 untuk ronde sempurna; ronde latihan tanpa XP", () => {
    expect(roundXp(7, 10, true)).toBe(14);
    expect(roundXp(10, 10, true)).toBe(30);
    expect(roundXp(10, 10, false)).toBe(0);
  });
  it("hanya 3 ronde per hari yang memasang batu", () => {
    expect(DAILY_ROUNDS).toBe(3);
    expect([0, 1, 2, 3, 4].map(roundsLeft)).toEqual([3, 2, 1, 0, 0]);
  });
  it("tembok dibangun 10 bagian x 3000 batu", () => {
    expect(TEMBOK_SECTIONS * STONES_PER_SECTION).toBe(TEMBOK_TARGET);
    expect(wallProgress(0)).toMatchObject({ section: 1, inSection: 0, done: false });
    expect(wallProgress(2999)).toMatchObject({ section: 1, inSection: 2999 });
    expect(wallProgress(3000)).toMatchObject({ section: 2, inSection: 0 });
    expect(wallProgress(7250)).toMatchObject({ section: 3, inSection: 1250 });
    expect(wallProgress(TEMBOK_TARGET + 50)).toMatchObject({ section: TEMBOK_SECTIONS, inSection: STONES_PER_SECTION, done: true });
  });
});

describe("API Tembok Nehemia", () => {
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

  it("papan terbuka untuk tamu dan tidak memuat username", async () => {
    const res = await fetch(BASE_URL + "/api/kota/tembok/papan");
    expect(res.status).toBe(200);
    const json = await res.json() as any;
    expect(json.target).toBe(TEMBOK_TARGET);
    expect(JSON.stringify(json)).not.toContain("username");
  });

  it("mulai, jawab, dan selesai wajib login", async () => {
    expect((await post("/api/kota/tembok/mulai", { tingkat: "MUDAH" })).status).toBe(401);
    expect((await post("/api/kota/tembok/jawab", { sessionId: "x" })).status).toBe(401);
    expect((await post("/api/kota/tembok/selesai", { sessionId: "x" })).status).toBe(401);
    expect((await fetch(BASE_URL + "/api/kota/tembok/saya")).status).toBe(401);
  });

  it("soal dikirim tanpa jawaban; satu soal hanya bisa dijawab sekali", async () => {
    const cookie = await cookieFor("USER");
    expect((await post("/api/kota/tembok/mulai", { tingkat: "SANGAT" }, cookie)).status).toBe(400);
    const res = await post("/api/kota/tembok/mulai", { tingkat: "MUDAH" }, cookie);
    if (res.status === 503) return; // bank kosong di database uji
    const start = await res.json() as any;
    expect(JSON.stringify(start)).not.toContain('"word"');
    expect(typeof start.counted).toBe("boolean");
    const wrong = await (await post("/api/kota/tembok/jawab", { sessionId: start.sessionId, index: 0, answers: ["QQQQ"] }, cookie)).json() as any;
    expect(wrong.correct).toBe(false);
    expect(wrong.stones).toBe(0);
    expect((await post("/api/kota/tembok/jawab", { sessionId: start.sessionId, index: 0, answers: ["QQQQ"] }, cookie)).status).toBe(400);
    expect((await post("/api/kota/tembok/jawab", { sessionId: start.sessionId, index: 99, answers: ["X"] }, cookie)).status).toBe(400);
    expect((await post("/api/kota/tembok/jawab", { sessionId: "salah", index: 1, answers: ["X"] }, cookie)).status).toBe(404);
  });
});

describe("pickPaketRound dan mainLevel (bangun per tema)", () => {
  it("mengambil semua soal paket yang sah (paling banyak 10) dan menyimpan tingkat tiap soal", () => {
    const paket = [row(1, "A [Satu].", ["Satu"], "MUDAH"), row(2, "B [Dua].", ["Dua"], "SULIT"), row(3, "C [Tiga].", ["Tiga"], "SULIT"), row(4, "Rusak.", ["X"])];
    const round = pickPaketRound(paket);
    expect(round.map((q) => q.id).sort()).toEqual([1, 2, 3]);
    expect(round.find((q) => q.id === 2)!.level).toBe("SULIT");
    expect(mainLevel(round)).toBe("SULIT");
    expect(pickPaketRound(Array.from({ length: 15 }, (_, i) => row(i + 1, "A [Kata].", ["Kata"]))).length).toBe(ROUND_SIZE);
    expect(mainLevel([])).toBe("MUDAH");
  });
});
