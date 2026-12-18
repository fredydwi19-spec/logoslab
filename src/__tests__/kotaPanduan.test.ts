// Tes isi panduan pemain baru Logos World
import { describe, it, expect } from "bun:test";
import { langkahPanduan } from "../../public/js/kota-panduan.js";

describe("langkahPanduan", () => {
  it("5 langkah, langkah berjalan menyesuaikan HP atau komputer", () => {
    const hp = langkahPanduan({ loggedIn: true, sentuh: true });
    const pc = langkahPanduan({ loggedIn: true, sentuh: false });
    expect(hp).toHaveLength(5);
    expect(pc).toHaveLength(5);
    expect(hp[1]!.target).toBe("#kota-joy");
    expect(pc[1]!.target).toBe("div.kota-keys");
    expect(pc[1]!.teks).toContain("W A S D");
  });

  it("menyorot tombol Daftar Gedung dan Misi", () => {
    const targets = langkahPanduan({ loggedIn: false, sentuh: false }).map((l) => l.target);
    expect(targets).toContain("#kota-list-open");
    expect(targets).toContain("#kota-missions-open");
  });

  it("tamu diajak masuk akun di langkah misi", () => {
    expect(langkahPanduan({ loggedIn: false, sentuh: true })[4]!.teks).toContain("Masuk akun");
    expect(langkahPanduan({ loggedIn: true, sentuh: true })[4]!.teks).not.toContain("Masuk akun");
  });
});
