import { describe, expect, test } from "bun:test";
import { BUKU_PANDUAN, PANDUAN_TIM, babUntukPeran, panduanUntuk } from "../utils/panduanTim";
import { PanduanTim, tombolPanduan } from "../views/components/PanduanTim";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { FOTO_PANDUAN, dataFotoPanduan, fotoUntukBab } from "../utils/panduanFoto";

describe("panduan tim", () => {
  test("setiap peran tim punya panduan berisi langkah", () => {
    for (const role of ["PEMBUAT_GAME", "PEMBUAT_MATERI", "PAKAR", "KETUA_TIM"]) {
      const p = panduanUntuk(role);
      expect(p).not.toBeNull();
      expect(p!.langkah.length).toBeGreaterThan(2);
      p!.langkah.forEach((l) => expect(l.isi.length).toBeGreaterThan(0));
    }
  });

  test("pemain biasa dan peran tak dikenal tidak punya panduan tim", () => {
    expect(panduanUntuk("USER")).toBeNull();
    expect(panduanUntuk("toString")).toBeNull();
  });

  test("nama tombol sama dengan yang tampil di dashboard", () => {
    const teks = (r: keyof typeof PANDUAN_TIM) => JSON.stringify(PANDUAN_TIM[r]);
    expect(teks("PEMBUAT_GAME")).toContain("KIRIM KE PAKAR");
    expect(teks("PEMBUAT_MATERI")).toContain("KIRIM KE PAKAR");
    expect(teks("PAKAR")).toContain("VERIFIKASI & SETUJUI");
    expect(teks("KETUA_TIM")).toContain("SETUJUI & PUBLISH");
  });

  test("halaman meng-escape isi dan menampilkan daftar periksa hanya bila ada", () => {
    const tanpa = PanduanTim({ panduan: PANDUAN_TIM.PAKAR, periksa: null });
    expect(tanpa).not.toContain("Daftar periksa sebelum uji coba");
    const dengan = PanduanTim({
      panduan: PANDUAN_TIM.KETUA_TIM,
      periksa: [
        { judul: "Akun", ok: true, keterangan: "<script>x</script>" },
        { judul: "Materi", ok: false, keterangan: "0", saran: "Tugaskan" },
        { judul: "Masukan", ok: false, info: true, keterangan: "2" },
      ],
    });
    expect(dengan).toContain("1 dari 2 siap");
    expect(dengan).not.toContain("<script>x</script>");
    expect(dengan).toContain("&lt;script&gt;");
  });

  test("buku panduan: id bab unik, dan setiap tombol ? menuju bab yang ada", () => {
    const ids = BUKU_PANDUAN.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
    const dir = "src/views/components";
    const tujuan = readdirSync(dir).flatMap((f) => [...readFileSync(`${dir}/${f}`, "utf8").matchAll(/tombolPanduan\("([a-z-]+)"/g)].map((m) => m[1]!));
    expect(tujuan.length).toBeGreaterThan(8);
    for (const t of tujuan) expect(ids).toContain(t);
  });

  test("bab peran ditandai Peranmu dan semua bab tampil untuk setiap peran", () => {
    expect(babUntukPeran("PAKAR")).toBe("pakar");
    expect(babUntukPeran("USER")).toBe("gambaran");
    const html = PanduanTim({ panduan: PANDUAN_TIM.PAKAR, periksa: null });
    for (const b of BUKU_PANDUAN) expect(html).toContain(`id="${b.id}"`);
    expect(html.match(/>Peranmu</g)?.length).toBe(1);
    expect(html).toContain('href="#pakar"');
  });

  test("teks tebal dibuat setelah escape, dan tombol ? aman", () => {
    const html = PanduanTim({ panduan: PANDUAN_TIM.KETUA_TIM, periksa: null });
    expect(html).toContain("<b class=\"font-bold text-slate-800\">SETUJUI &amp; PUBLISH</b>");
    expect(html).not.toContain("**");
    const t = tombolPanduan("kanvas", 'a"><script>', { teks: "<i>x</i>" });
    expect(t).toContain('href="/dashboard/panduan#kanvas"');
    expect(t).not.toContain("<script>");
    expect(t).not.toContain("<i>x</i>");
  });
});

describe("screenshot buku panduan", () => {
  test("setiap foto menuju bab yang ada, punya resep, file gambar, dan penanda yang lengkap", () => {
    const resep = readFileSync("src/alat/fotoPanduan.ts", "utf8");
    const data = dataFotoPanduan();
    const ids = BUKU_PANDUAN.map((b) => b.id);
    for (const f of FOTO_PANDUAN) {
      expect(ids).toContain(f.bab);
      expect(resep.includes(`"${f.id}": async`) || resep.includes(`  ${f.id}: async`)).toBe(true);
      const d = data[f.id];
      expect(d).toBeDefined();
      expect(existsSync(`public/assets/panduan/${f.id}.webp`)).toBe(true);
      expect(d!.penanda.length).toBe(f.penanda.length);
      for (const t of d!.penanda) { expect(t.x).toBeGreaterThanOrEqual(0); expect(t.x).toBeLessThanOrEqual(100); expect(t.y).toBeGreaterThanOrEqual(0); expect(t.y).toBeLessThanOrEqual(100); }
    }
  });

  test("foto tampil di babnya dengan penanda bernomor", () => {
    const html = PanduanTim({ panduan: PANDUAN_TIM.PAKAR, periksa: null });
    for (const f of FOTO_PANDUAN) expect(html).toContain(`/public/assets/panduan/${f.id}.webp`);
    const kanvas = html.slice(html.indexOf('id="kanvas"'), html.indexOf('id="menulis-bersama"'));
    expect(kanvas).toContain("kanvas.webp");
    expect(kanvas).toContain('loading="lazy"');
    expect(fotoUntukBab("kanvas")[0]!.penanda.length).toBe(4);
  });
});
