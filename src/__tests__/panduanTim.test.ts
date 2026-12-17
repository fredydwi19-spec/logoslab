import { describe, expect, test } from "bun:test";
import { PANDUAN_TIM, panduanUntuk } from "../utils/panduanTim";
import { PanduanTim } from "../views/components/PanduanTim";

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
    expect(tanpa).not.toContain("Daftar periksa");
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
});
