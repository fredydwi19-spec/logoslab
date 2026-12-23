// Tes aturan Arena Duel (src/utils/duel.ts) dan hak akses API /api/duels.
// Tes API butuh server yang sedang berjalan (bun run dev); tes ini tidak mengubah isi database.
import { describe, it, expect } from "bun:test";
import { duelWinner, DUEL_SIZE, DUEL_WIN_XP } from "../utils/duel";

describe("duelWinner", () => {
  it("benar terbanyak menang, lalu waktu tersingkat, lalu seri", () => {
    expect(duelWinner({ correct: 7, timeSec: 90 }, { correct: 6, timeSec: 30 })).toBe("challenger");
    expect(duelWinner({ correct: 5, timeSec: 40 }, { correct: 8, timeSec: 100 })).toBe("opponent");
    expect(duelWinner({ correct: 6, timeSec: 50 }, { correct: 6, timeSec: 45 })).toBe("opponent");
    expect(duelWinner({ correct: 6, timeSec: 44 }, { correct: 6, timeSec: 45 })).toBe("challenger");
    expect(duelWinner({ correct: 6, timeSec: 45 }, { correct: 6, timeSec: 45 })).toBeNull();
  });
  it("aturan dasar", () => {
    expect(DUEL_SIZE).toBe(10);
    expect(DUEL_WIN_XP).toBe(100);
  });
});

const BASE = "http://localhost:8000";
const serverUp = await fetch(BASE + "/").then(() => true).catch(() => false);

describe.skipIf(!serverUp)("API /api/duels", () => {
  it("wajib login", async () => {
    for (const [method, path] of [["GET", "/api/duels/my-duels"], ["POST", "/api/duels/mulai"], ["POST", "/api/duels/jawab"]]) {
      const res = await fetch(BASE + path, { method, headers: { "Content-Type": "application/json", Origin: BASE }, body: method === "POST" ? "{}" : undefined });
      expect(res.status).toBe(401);
    }
  });
  it("rute duel lama sudah tidak ada", async () => {
    expect((await fetch(BASE + "/api/duels/create", { method: "POST" })).status).not.toBe(200);
  });
  it("tautan /duel/<id> diarahkan ke Arena Duel di Kota", async () => {
    const id = "00000000-0000-4000-8000-000000000000";
    const res = await fetch(BASE + "/duel/" + id, { redirect: "manual" });
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/kota?duel=" + id);
    expect((await fetch(BASE + "/duel/%3Cscript%3E", { redirect: "manual" })).headers.get("location")).toBe("/kota");
  });
});
