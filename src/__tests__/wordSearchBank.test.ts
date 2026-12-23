// Tes aturan tema Word Search (src/utils/wordSearchBank.ts) dan hak akses katalog Bank Soal.
// Tes API butuh server yang sedang berjalan (bun run dev); tes ini tidak mengubah isi database.
import { describe, it, expect } from "bun:test";
import { checkWordSearchTheme, cleanWord } from "../utils/wordSearchBank";

const words = (list: string[]) => list.map(word => ({ word, explanation: "Penjelasan " + word }));
const EIGHT = ["PETRUS", "ANDREAS", "YAKOBUS", "YOHANES", "FILIPUS", "TOMAS", "MATIUS", "SIMON"];

describe("checkWordSearchTheme", () => {
  it("menerima tema 8 kata dan merapikan huruf", () => {
    const r = checkWordSearchTheme("Murid Yesus", words(["petrus", ...EIGHT.slice(1)]));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.words[0]).toEqual({ word: "PETRUS", explanation: "Penjelasan petrus" });
  });

  it("baris kosong diabaikan, jumlah kata harus 8-12", () => {
    expect(checkWordSearchTheme("Murid", [...words(EIGHT), { word: "", explanation: "" }]).ok).toBe(true);
    expect(checkWordSearchTheme("Murid", words(EIGHT.slice(0, 7))).ok).toBe(false);
    const thirteen = [...EIGHT, "LUKAS", "MARKUS", "PAULUS", "SILAS", "TITUS"];
    expect(checkWordSearchTheme("Murid", words(thirteen)).ok).toBe(false);
  });

  it("menolak tema kosong, kata kembar, angka, terlalu pendek/panjang, dan tanpa penjelasan", () => {
    expect(checkWordSearchTheme(" ", words(EIGHT)).ok).toBe(false);
    expect(checkWordSearchTheme("Murid", words([...EIGHT.slice(0, 7), "PETRUS"])).ok).toBe(false);
    expect(checkWordSearchTheme("Murid", words([...EIGHT.slice(0, 7), "PETRUS2"])).ok).toBe(false);
    expect(checkWordSearchTheme("Murid", words([...EIGHT.slice(0, 7), "AB"])).ok).toBe(false);
    expect(checkWordSearchTheme("Murid", words([...EIGHT.slice(0, 7), "BARTOLOMEUSXY"])).ok).toBe(false);
    expect(checkWordSearchTheme("Murid", [...words(EIGHT.slice(0, 7)), { word: "SIMON", explanation: " " }]).ok).toBe(false);
    expect(checkWordSearchTheme("Murid", "bukan daftar").ok).toBe(false);
  });

  it("cleanWord membuang spasi dan menjadikan kapital", () => {
    expect(cleanWord("Pondok Daun")).toBe("PONDOKDAUN");
  });
});

describe("API Bank Soal Word Search", () => {
  const BASE_URL = `http://127.0.0.1:${Number(process.env.PORT) || 8000}`;
  async function cookieFor(role: string) {
    const enc = (d: string | Uint8Array) => Buffer.from(d).toString("base64url");
    const head = enc(JSON.stringify({ alg: "HS256", typ: "JWT" }));
    const body = enc(JSON.stringify({ id: 999999, role, username: "penguji", name: "Penguji", exp: Math.floor(Date.now() / 1000) + 300 }));
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(process.env.JWT_SECRET!), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${head}.${body}`));
    return `auth=${head}.${body}.${enc(new Uint8Array(sig))}`;
  }

  it("tanpa login ditolak", async () => {
    const res = await fetch(BASE_URL + "/api/bank-soal/katalog/word-search");
    expect([401, 403]).toContain(res.status);
  });

  it("pemain, Pakar, dan Pembuat Materi tidak boleh membuka katalog Bank Soal", async () => {
    for (const role of ["USER", "PAKAR", "PEMBUAT_MATERI"]) {
      const cookie = await cookieFor(role);
      expect((await fetch(BASE_URL + "/api/bank-soal/katalog/word-search", { headers: { cookie } })).status).toBe(403);
    }
  });

  it("Ketua membaca katalog per paket; Bank tidak bisa diisi langsung", async () => {
    const cookie = await cookieFor("KETUA_TIM");
    const res = await fetch(BASE_URL + "/api/bank-soal/katalog/word-search", { headers: { cookie } });
    expect(res.status).toBe(200);
    const json = (await res.json()) as { pakets: unknown[]; lama: { total: number } };
    expect(Array.isArray(json.pakets)).toBe(true);
    expect(typeof json.lama.total).toBe("number");
    expect((await fetch(BASE_URL + "/api/bank-soal/katalog/lain", { headers: { cookie } })).status).toBe(404);
    const post = await fetch(BASE_URL + "/api/bank-soal/word-search", {
      method: "POST", headers: { cookie, "Content-Type": "application/json", Origin: BASE_URL },
      body: JSON.stringify({ theme: "Coba", difficulty: "MUDAH", words: [] }),
    });
    expect(post.status).toBe(404);
  });
});
