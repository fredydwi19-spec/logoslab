// Tes ringkasan kolaborasi (riwayat review -> lama tiap tahap, jumlah revisi) dan isi CSV
import { describe, it, expect } from "bun:test";
import { ringkasKolaborasi, jenisLangkah, rataRata, teksLama, selCsv, buatCsv } from "../utils/kolaborasi";

const t0 = new Date("2026-12-01T00:00:00Z");
const at = (hours: number) => new Date(t0.getTime() + hours * 3600000);

describe("jenisLangkah", () => {
  it("membedakan langkah dari peran dan keputusan", () => {
    expect(jenisLangkah("PEMBUAT_GAME", "SUBMITTED")).toBe("KIRIM");
    expect(jenisLangkah("PEMBUAT_MATERI", "")).toBe("KIRIM");
    expect(jenisLangkah("PAKAR", "ACCEPT")).toBe("SETUJU_PAKAR");
    expect(jenisLangkah("PAKAR", "REVISI")).toBe("REVISI_PAKAR");
    expect(jenisLangkah("KETUA_TIM", "ACCEPT")).toBe("TERBIT");
    expect(jenisLangkah("KETUA_TIM", "REVISI")).toBe("REVISI_KETUA");
    expect(jenisLangkah("KETUA_TIM", "UNPUBLISH")).toBe("DITARIK");
    expect(jenisLangkah("PEMBUAT_GAME", "ACCEPT")).toBe("KIRIM"); // status dari browser Pembuat tidak dipercaya
    expect(jenisLangkah("PAKAR", "SUBMITTED")).toBe("LAIN");
    expect(jenisLangkah("KETUA_TIM", "SUBMITTED")).toBe("LAIN");
    expect(jenisLangkah("KETUA_TIM", "PAKET_AWAL")).toBe("KIRIM"); // paket awal dari soal Bank lama
    expect(jenisLangkah("KETUA_TIM", "MATERI_AWAL")).toBe("KIRIM"); // draf materi awal (db:materi-awal)
  });
});

describe("ringkasKolaborasi", () => {
  it("menghitung lama tiap tahap dan revisi", () => {
    const r = ringkasKolaborasi(t0, [
      { at: at(10), role: "PEMBUAT_GAME", statusGiven: "SUBMITTED" },   // penyusunan 10 jam
      { at: at(14), role: "PAKAR", statusGiven: "REVISI" },             // review Pakar 4 jam
      { at: at(20), role: "PEMBUAT_GAME", statusGiven: "SUBMITTED" },   // perbaikan 6 jam
      { at: at(22), role: "PAKAR", statusGiven: "ACCEPT" },             // review Pakar 2 jam
      { at: at(30), role: "KETUA_TIM", statusGiven: "REVISI" },         // review Ketua 8 jam
      { at: at(31), role: "PEMBUAT_GAME", statusGiven: "SUBMITTED" },   // perbaikan 1 jam
      { at: at(33), role: "PAKAR", statusGiven: "ACCEPT" },             // review Pakar 2 jam
      { at: at(48), role: "KETUA_TIM", statusGiven: "ACCEPT" },         // review Ketua 15 jam, terbit
    ]);
    expect(r.kirim).toBe(3);
    expect(r.revisiPakar).toBe(1);
    expect(r.revisiKetua).toBe(1);
    expect(r.penyusunanJam).toBe(10);
    expect(r.reviewPakarJam).toBe(8);
    expect(r.putaranPakar).toBe(3);
    expect(r.perbaikanJam).toBe(7);
    expect(r.putaranPerbaikan).toBe(2);
    expect(r.reviewKetuaJam).toBe(23);
    expect(r.putaranKetua).toBe(2);
    expect(r.terbitPertama?.getTime()).toBe(at(48).getTime());
    expect(r.hariSampaiTerbit).toBe(2);
  });

  it("paket yang belum dikirim tidak punya lama tahap", () => {
    const r = ringkasKolaborasi(t0, []);
    expect(r.kirim).toBe(0);
    expect(r.penyusunanJam).toBeNull();
    expect(r.hariSampaiTerbit).toBeNull();
    expect(r.reviewPakarJam).toBe(0);
  });

  it("paket yang sedang menunggu Pakar belum dihitung sebagai satu putaran review", () => {
    const r = ringkasKolaborasi(t0, [{ at: at(5), role: "PEMBUAT_GAME", statusGiven: "SUBMITTED" }]);
    expect(r.putaranPakar).toBe(0);
    expect(r.penyusunanJam).toBe(5);
  });

  it("terbit pertama tetap dipakai walau ditarik lalu terbit lagi", () => {
    const r = ringkasKolaborasi(t0, [
      { at: at(1), role: "PEMBUAT_GAME", statusGiven: "SUBMITTED" },
      { at: at(2), role: "PAKAR", statusGiven: "ACCEPT" },
      { at: at(24), role: "KETUA_TIM", statusGiven: "ACCEPT" },
      { at: at(30), role: "KETUA_TIM", statusGiven: "UNPUBLISH" },
    ]);
    expect(r.ditarik).toBe(1);
    expect(r.hariSampaiTerbit).toBe(1);
  });
});

describe("rataRata dan teksLama", () => {
  it("rata-rata satu angka di belakang koma", () => {
    expect(rataRata([])).toBeNull();
    expect(rataRata([1, 2, 2])).toBe(1.7);
  });
  it("lama dalam kata-kata", () => {
    expect(teksLama(null)).toBe("–");
    expect(teksLama(0.4)).toBe("< 1 jam");
    expect(teksLama(5)).toBe("5 jam");
    expect(teksLama(48)).toBe("2 hari");
    expect(teksLama(50.2)).toBe("2 hari 2 jam");
  });
});

describe("CSV", () => {
  it("memberi tanda kutip bila ada koma, kutip, atau baris baru", () => {
    expect(selCsv("biasa")).toBe("biasa");
    expect(selCsv("a, b")).toBe('"a, b"');
    expect(selCsv('kata "x"')).toBe('"kata ""x"""');
    expect(selCsv("baris\nbaru")).toBe('"baris\nbaru"');
    expect(selCsv(null)).toBe("");
    expect(selCsv(2.5)).toBe("2.5");
  });
  it("menetralkan teks yang bisa dibaca sebagai rumus spreadsheet", () => {
    expect(selCsv("=HYPERLINK(\"x\")")).toBe("\"'=HYPERLINK(\"\"x\"\")\"");
    expect(selCsv("+62")).toBe("'+62");
    expect(selCsv("-1")).toBe("'-1");
    expect(selCsv("@a")).toBe("'@a");
    expect(selCsv(-1)).toBe("-1");
  });
  it("file diawali BOM dan memakai baris CRLF", () => {
    const csv = buatCsv(["a", "b"], [[1, "x"]]);
    expect(csv.startsWith("﻿a,b\r\n1,x\r\n")).toBe(true);
  });
});
