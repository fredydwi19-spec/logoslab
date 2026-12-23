import { describe, expect, test } from "bun:test";
import { KITAB_PB, bacaCabang, bacaDraf, bacaRujukan, bacaSlot, izinKanvas, peranKanvas, tingkatUntuk } from "../utils/kanvas";

describe("Kanvas Rancangan: daftar kitab", () => {
  test("27 kitab Perjanjian Baru dengan 260 pasal", () => {
    expect(KITAB_PB.length).toBe(27);
    expect(KITAB_PB.reduce((a, k) => a + k.pasal, 0)).toBe(260);
  });
});

describe("Kanvas Rancangan: membaca rujukan ayat", () => {
  test("rujukan biasa dan beberapa sekaligus", () => {
    expect(bacaRujukan("Malaikat Gabriel (Lukas 1:26-31).")).toEqual([{ kitab: "Lukas", pasal: 1 }]);
    expect(bacaRujukan("(1 Yohanes 4:8) dan Yohanes 3:16; Kisah Para Rasul 9:3")).toEqual([
      { kitab: "1 Yohanes", pasal: 4 }, { kitab: "Yohanes", pasal: 3 }, { kitab: "Kisah Para Rasul", pasal: 9 },
    ]);
  });
  test("pasal di luar jangkauan dan teks kosong diabaikan", () => {
    expect(bacaRujukan("Yohanes 99:1")).toEqual([]);
    expect(bacaRujukan("Filemon 2:1")).toEqual([]);
    expect(bacaRujukan(null)).toEqual([]);
    expect(bacaRujukan("Tidak ada rujukan di sini")).toEqual([]);
  });
});

describe("Kanvas Rancangan: isian", () => {
  test("tingkat Quiz punya BONUS, bentuk lain tidak", () => {
    expect(tingkatUntuk("QUIZ")).toContain("BONUS");
    expect(tingkatUntuk("CROSSWORD")).not.toContain("BONUS");
  });
  test("bagian Alkitab", () => {
    expect(bacaCabang({ kitab: "Kisah Para Rasul", pasalAwal: 9, pasalAkhir: 9, judul: "Pertobatan Saulus" })).toEqual({ data: { kitab: "Kisah Para Rasul", pasalAwal: 9, pasalAkhir: 9, judul: "Pertobatan Saulus" } });
    expect("error" in bacaCabang({ kitab: "Kejadian", pasalAwal: 1, judul: "Penciptaan" })).toBe(true);
    expect("error" in bacaCabang({ kitab: "Galatia", pasalAwal: 7, judul: "Buah Roh" })).toBe(true);
    expect("error" in bacaCabang({ kitab: "Galatia", pasalAwal: 5, pasalAkhir: 4, judul: "Buah Roh" })).toBe(true);
    expect("error" in bacaCabang({ kitab: "Galatia", pasalAwal: 5, judul: "ab" })).toBe(true);
  });
  test("slot dan draf", () => {
    expect(bacaSlot({ tingkat: "sulit", fokus: "tokoh: Ananias" }, "QUIZ")).toEqual({ data: { tingkat: "SULIT", fokus: "tokoh: Ananias" } });
    expect("error" in bacaSlot({ tingkat: "BONUS", fokus: "tokoh: Ananias" }, "CROSSWORD")).toBe(true);
    expect(bacaDraf({ drafSoal: "Siapa yang menumpangkan tangan atas Saulus?", drafJawaban: " Ananias ", drafRujukan: "" }))
      .toEqual({ data: { drafSoal: "Siapa yang menumpangkan tangan atas Saulus?", drafJawaban: "Ananias", drafRujukan: null } });
    expect("error" in bacaDraf({ drafSoal: "abc" })).toBe(true);
  });
});

describe("Kanvas Rancangan: hak akses", () => {
  const paket = { idPembuat: 10, idPakar: 20 };
  const rekan = new Set([30]);
  test("peran ditentukan dari paket dan daftar rekan", () => {
    expect(peranKanvas(paket, { id: 1, role: "KETUA_TIM" }, rekan)).toBe("KETUA");
    expect(peranKanvas(paket, { id: 10, role: "PEMBUAT_GAME" }, rekan)).toBe("PEMBUAT");
    expect(peranKanvas(paket, { id: 20, role: "PAKAR" }, rekan)).toBe("PAKAR");
    expect(peranKanvas(paket, { id: 30, role: "PEMBUAT_GAME" }, rekan)).toBe("REKAN");
    expect(peranKanvas(paket, { id: 31, role: "PEMBUAT_GAME" }, rekan)).toBeNull();
    expect(peranKanvas(paket, { id: 21, role: "PAKAR" }, rekan)).toBeNull();
    expect(peranKanvas(paket, { id: 30, role: "USER" }, rekan)).toBeNull();
  });
  test("struktur hanya diubah Pembuat utama/Ketua saat disusun", () => {
    expect(izinKanvas("PEMBUAT", "DRAF").ubahStruktur).toBe(true);
    expect(izinKanvas("PEMBUAT", "PERLU_DIUBAH").ubahStruktur).toBe(true);
    expect(izinKanvas("PEMBUAT", "DIAJUKAN").ubahStruktur).toBe(false);
    expect(izinKanvas("PEMBUAT", "DISETUJUI").ubahStruktur).toBe(false);
    expect(izinKanvas("REKAN", "DRAF").ubahStruktur).toBe(false);
    expect(izinKanvas("PAKAR", "DRAF").ubahStruktur).toBe(false);
  });
  test("tinjauan oleh Pakar atau Ketua, slot diambil setelah disetujui", () => {
    expect(izinKanvas("PAKAR", "DIAJUKAN").tinjau).toBe(true);
    expect(izinKanvas("KETUA", "DIAJUKAN").tinjau).toBe(true);
    expect(izinKanvas("PEMBUAT", "DIAJUKAN").tinjau).toBe(false);
    expect(izinKanvas("REKAN", "DISETUJUI").ambilSlot).toBe(true);
    expect(izinKanvas("REKAN", "DRAF").ambilSlot).toBe(false);
    expect(izinKanvas("PAKAR", "DISETUJUI").ambilSlot).toBe(false);
    expect(izinKanvas("REKAN", "DISETUJUI").tandaiDimasukkan).toBe(false);
    expect(izinKanvas("REKAN", "DISETUJUI").undangRekan).toBe(false);
    expect(izinKanvas(null, "DISETUJUI")).toEqual({ ubahStruktur: false, ajukan: false, tinjau: false, bukaLagi: false, ambilSlot: false, tandaiDimasukkan: false, undangRekan: false, aturBantuan: false, lihatKeahlian: false });
  });
});
