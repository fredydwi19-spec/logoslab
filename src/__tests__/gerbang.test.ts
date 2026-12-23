// Tes aturan Penjaga Gerbang (Quiz di keempat gerbang Logos World) dan hak akses API-nya.
// Tes API butuh server lokal berjalan (bun run dev).
import { describe, it, expect } from "bun:test";
import {
  GATE_INFO, GATE_KEYS, isGateKey, pickQuiz, pickPaketQuiz, PAKET_PRACTICE_SIZE, attemptsLeft, hasPassed, isLate, attemptXp,
  QUIZ_SIZE, PASS_MIN, ANSWER_SEC, LATE_GRACE_MS, DAILY_ATTEMPTS, XP_PER_CORRECT, STAMP_XP, ALL_STAMPS_XP, type BankQuiz,
} from "../utils/gerbang";
import { GATES } from "../../public/js/kota-tempat.js";

const soal = (id: number, difficulty: BankQuiz["difficulty"]): BankQuiz => ({
  id, question: `Soal ${id}?`, optionA: "a", optionB: "b", optionC: "c", optionD: "d", correctAnswer: "A", difficulty, explanation: null,
});

describe("gerbang", () => {
  it("keempat gerbang di peta punya aturan, dengan tingkat berbeda", () => {
    expect(GATE_KEYS.length).toBe(4);
    expect(GATES.map((g) => g.name).sort()).toEqual(GATE_KEYS.map((k) => GATE_INFO[k].name).sort());
    expect(new Set(GATE_KEYS.map((k) => GATE_INFO[k].level)).size).toBe(4);
    expect(isGateKey("DOMBA")).toBe(true);
    expect(isGateKey("domba")).toBe(false);
    expect(isGateKey("toString")).toBe(false);
  });

  it("memilih 5 soal acak dari tingkat gerbang saja", () => {
    const bank = [...Array.from({ length: 12 }, (_, i) => soal(i, "MUDAH")), ...Array.from({ length: 12 }, (_, i) => soal(100 + i, "SULIT"))];
    const picked = pickQuiz(bank, "SULIT");
    expect(picked.length).toBe(QUIZ_SIZE);
    expect(picked.every((q) => q.difficulty === "SULIT")).toBe(true);
    expect(new Set(picked.map((q) => q.id)).size).toBe(QUIZ_SIZE);
    expect(pickQuiz(bank.slice(0, 3), "MUDAH").length).toBe(3);
  });

  it("lulus minimal 4 benar; 3 kesempatan per gerbang per hari", () => {
    expect(PASS_MIN).toBe(4);
    expect(hasPassed(3)).toBe(false);
    expect(hasPassed(4)).toBe(true);
    expect(attemptsLeft(0)).toBe(DAILY_ATTEMPTS);
    expect(attemptsLeft(DAILY_ATTEMPTS)).toBe(0);
    expect(attemptsLeft(9)).toBe(0);
  });

  it("jawaban setelah 20 detik (+ jeda jaringan) terlambat", () => {
    expect(isLate(0, ANSWER_SEC * 1000)).toBe(false);
    expect(isLate(0, ANSWER_SEC * 1000 + LATE_GRACE_MS)).toBe(false);
    expect(isLate(0, ANSWER_SEC * 1000 + LATE_GRACE_MS + 1)).toBe(true);
  });

  it("XP: 2 per benar, cap pertama +25, cap keempat +50", () => {
    expect(attemptXp(3, false, false)).toBe(3 * XP_PER_CORRECT);
    expect(attemptXp(4, true, false)).toBe(4 * XP_PER_CORRECT + STAMP_XP);
    expect(attemptXp(5, true, true)).toBe(5 * XP_PER_CORRECT + STAMP_XP + ALL_STAMPS_XP);
    expect(attemptXp(5, false, true)).toBe(5 * XP_PER_CORRECT); // bonus hanya bersama cap baru
  });
});

describe("API Penjaga Gerbang", () => {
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

  it("semua jalur wajib login", async () => {
    expect((await fetch(BASE_URL + "/api/kota/gerbang/saya")).status).toBe(401);
    expect((await post("/api/kota/gerbang/mulai", { gerbang: "DOMBA" })).status).toBe(401);
    expect((await post("/api/kota/gerbang/soal", { sessionId: "x" })).status).toBe(401);
    expect((await post("/api/kota/gerbang/jawab", { sessionId: "x", nomor: 1, jawaban: "A" })).status).toBe(401);
  });

  it("gerbang tak dikenal ditolak; sesi orang lain/asal tidak ditemukan", async () => {
    const cookie = await cookieFor("USER");
    expect((await post("/api/kota/gerbang/mulai", { gerbang: "RAHASIA" }, cookie)).status).toBe(400);
    expect((await post("/api/kota/gerbang/jawab", { sessionId: "salah", nomor: 1, jawaban: "A" }, cookie)).status).toBe(404);
    expect((await post("/api/kota/gerbang/soal", { sessionId: "salah" }, cookie)).status).toBe(404);
  });

  it("surat jalan memuat keempat gerbang tanpa kunci jawaban", async () => {
    const res = await fetch(BASE_URL + "/api/kota/gerbang/saya", { headers: { cookie: await cookieFor("USER") } });
    expect(res.status).toBe(200);
    const json = await res.json() as any;
    expect(json.gates.map((g: any) => g.key)).toEqual(GATE_KEYS);
    expect(json.gates.every((g: any) => g.stamped === false && g.attemptsLeft === DAILY_ATTEMPTS)).toBe(true);
    expect(json.badge).toBe(false);
    expect(JSON.stringify(json)).not.toContain("correctAnswer");
  });
});

describe("pickPaketQuiz (latihan per tema)", () => {
  it("mengambil soal semua tingkat dari paket, paling banyak 10", () => {
    const paket = [soal(1, "MUDAH"), soal(2, "SULIT"), soal(3, "SEDANG")];
    expect(pickPaketQuiz(paket).map((q) => q.id).sort()).toEqual([1, 2, 3]);
    expect(pickPaketQuiz(Array.from({ length: 14 }, (_, i) => soal(i + 1, "MUDAH"))).length).toBe(PAKET_PRACTICE_SIZE);
  });
});
