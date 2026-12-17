// Tes aturan formulir Masukan & lapor bug
import { describe, it, expect } from "bun:test";
import { periksaMasukan, bersihkanHalaman, PESAN_MAX } from "../utils/masukan";

describe("periksaMasukan", () => {
  it("menerima isian yang benar dan merapikan pesan", () => {
    const r = periksaMasukan({ jenis: "bug", pesan: "  Tombol Masuk tidak muncul di HP.\r\nSudah dicoba 2 kali.  ", halaman: "/kota" });
    expect(r).toEqual({ ok: true, data: { jenis: "BUG", pesan: "Tombol Masuk tidak muncul di HP.\nSudah dicoba 2 kali.", halaman: "/kota" } });
  });

  it("menolak jenis yang tidak dikenal, pesan terlalu pendek atau terlalu panjang", () => {
    expect(periksaMasukan({ jenis: "LAIN", pesan: "Pesan cukup panjang" }).ok).toBe(false);
    expect(periksaMasukan({ jenis: "SARAN", pesan: "pendek" }).ok).toBe(false);
    expect(periksaMasukan({ jenis: "SARAN", pesan: "a".repeat(PESAN_MAX + 1) }).ok).toBe(false);
    expect(periksaMasukan(null).ok).toBe(false);
  });
});

describe("bersihkanHalaman", () => {
  it("hanya menerima jalur di situs ini", () => {
    expect(bersihkanHalaman("/dashboard/user?tab=x")).toBe("/dashboard/user?tab=x");
    expect(bersihkanHalaman("https://contoh.com/a")).toBe("/");
    expect(bersihkanHalaman("//contoh.com")).toBe("/");
    expect(bersihkanHalaman("/a b")).toBe("/");
    expect(bersihkanHalaman(42)).toBe("/");
    expect(bersihkanHalaman("/" + "x".repeat(400))).toHaveLength(255);
  });
});
