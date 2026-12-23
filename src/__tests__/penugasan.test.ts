import { describe, expect, test } from "bun:test";
import {
  jadwalMundur, kelompokDalamTeks, kelompokKitab, penanggungTahap, rekapKeahlian, saranPenulis, skorKeahlian, tahapSekarang,
} from "../utils/penugasan";
import { izinKanvas, peranKanvas } from "../utils/kanvas";

describe("Penugasan Cerdas: kelompok kitab", () => {
  test("kitab masuk kelompok yang benar", () => {
    expect(kelompokKitab("Lukas")).toBe("INJIL");
    expect(kelompokKitab("Kisah Para Rasul")).toBe("KISAH");
    expect(kelompokKitab("Filemon")).toBe("PAULUS");
    expect(kelompokKitab("1 Yohanes")).toBe("UMUM");
    expect(kelompokKitab("Wahyu")).toBe("WAHYU");
    expect(kelompokKitab("Kejadian")).toBeNull();
  });
  test("satu soal dihitung sekali per kelompok", () => {
    expect([...kelompokDalamTeks("Lihat Matius 5:3 dan Lukas 6:20; juga Roma 12:1")].sort()).toEqual(["INJIL", "PAULUS"]);
    expect(kelompokDalamTeks("tanpa rujukan").size).toBe(0);
  });
});

describe("Penugasan Cerdas: keahlian dari data", () => {
  const catatan = rekapKeahlian([
    { penulis: 1, revisi: 0, teksSoal: ["(Matius 1:1)", "(Markus 2:3)", "(Roma 1:1)"] },
    { penulis: 1, revisi: 2, teksSoal: ["(Yohanes 3:16)"] },
    { penulis: 2, revisi: 0, teksSoal: ["(Roma 5:1)", "(Galatia 2:20)", "(Efesus 2:8)"] },
    { penulis: 3, revisi: 0, teksSoal: ["tanpa rujukan"] },
  ]);
  test("rekap soal, paket, dan revisi per kelompok", () => {
    expect(catatan.get(1)!.get("INJIL")).toEqual({ soal: 3, paket: 2, revisi: 2 });
    expect(catatan.get(1)!.get("PAULUS")).toEqual({ soal: 1, paket: 1, revisi: 0 });
    expect(catatan.get(2)!.get("PAULUS")).toEqual({ soal: 3, paket: 1, revisi: 0 });
    expect(catatan.has(3)).toBe(false);
  });
  test("skor turun bila sering direvisi", () => {
    expect(skorKeahlian({ soal: 3, paket: 1, revisi: 0 })).toBe(3);
    expect(skorKeahlian({ soal: 3, paket: 2, revisi: 2 })).toBe(1.5);
    expect(skorKeahlian(undefined)).toBe(0);
  });
  test("saran: skor tertinggi dulu, lalu yang lebih luang", () => {
    const calon = [{ id: 1, name: "Ani", beban: 2 }, { id: 2, name: "Budi", beban: 0 }, { id: 3, name: "Citra", beban: 0 }];
    const paulus = saranPenulis("PAULUS", calon, catatan);
    expect(paulus.map((s) => s.id)).toEqual([2, 1]); // Citra tidak punya data, tidak ikut bila ada yang berdata
    expect(paulus[0]!.alasan).toContain("3 soal Surat Paulus lolos Pakar");
    expect(paulus[0]!.alasan).toContain("sedang luang");
    expect(paulus[1]!.alasan).toContain("2 tugas aktif");
  });
  test("saran tanpa data: yang paling luang disarankan", () => {
    const calon = [{ id: 1, name: "Ani", beban: 2 }, { id: 3, name: "Citra", beban: 0 }, { id: 4, name: "Dedi", beban: 1 }];
    const wahyu = saranPenulis("WAHYU", calon, catatan);
    expect(wahyu.map((s) => s.id)).toEqual([3, 4, 1]);
    expect(wahyu[0]!.alasan).toContain("Belum ada soal Wahyu yang lolos");
  });
});

describe("Penugasan Cerdas: jadwal mundur", () => {
  const mulai = new Date("2026-12-01T00:00:00Z"), tenggat = new Date("2026-12-11T00:00:00Z");
  test("tahap sekarang mengikuti status paket", () => {
    expect(tahapSekarang("DRAFT", "DRAF", true)).toBe("RANCANGAN");
    expect(tahapSekarang("DRAFT", "DISETUJUI", true)).toBe("PENULISAN");
    expect(tahapSekarang("DRAFT", null, false)).toBe("PENULISAN");
    expect(tahapSekarang("REVISI_PAKAR", "DISETUJUI", true)).toBe("PENULISAN");
    expect(tahapSekarang("REVIEW_PAKAR", null, false)).toBe("PAKAR");
    expect(tahapSekarang("ACCEPTED_PAKAR", null, false)).toBe("KETUA");
    expect(tahapSekarang("PUBLISHED", null, false)).toBeNull();
  });
  test("batas dihitung mundur dari tenggat", () => {
    const j = jadwalMundur({ mulai, tenggat, status: "DRAFT", statusRancangan: "DRAF", pakaiKanvas: true, now: new Date("2026-12-02T00:00:00Z") });
    expect(j.map((l) => l.tahap)).toEqual(["RANCANGAN", "PENULISAN", "PAKAR", "KETUA"]);
    expect(j.map((l) => l.batas.toISOString().slice(0, 10))).toEqual(["2026-12-03", "2026-12-07", "2026-12-09", "2026-12-11"]);
    expect(j.map((l) => l.keadaan)).toEqual(["SEKARANG", "NANTI", "NANTI", "NANTI"]);
    expect(j.some((l) => l.terlambat)).toBe(false);
  });
  test("tanpa kanvas tidak ada tahap rancangan; tertinggal bila melewati batas", () => {
    const j = jadwalMundur({ mulai, tenggat, status: "DRAFT", statusRancangan: null, pakaiKanvas: false, now: new Date("2026-12-08T00:00:00Z") });
    expect(j.map((l) => l.tahap)).toEqual(["PENULISAN", "PAKAR", "KETUA"]);
    expect(j[0]).toMatchObject({ keadaan: "SEKARANG", terlambat: true });
  });
  test("tahap sebelumnya selesai, paket terbit = semua selesai", () => {
    const j = jadwalMundur({ mulai, tenggat, status: "REVIEW_PAKAR", statusRancangan: "DISETUJUI", pakaiKanvas: true, now: new Date("2026-12-08T00:00:00Z") });
    expect(j.map((l) => l.keadaan)).toEqual(["SELESAI", "SELESAI", "SEKARANG", "NANTI"]);
    expect(j[2]!.terlambat).toBe(false);
    const t = jadwalMundur({ mulai, tenggat, status: "PUBLISHED", statusRancangan: null, pakaiKanvas: false, now: new Date("2027-01-01T00:00:00Z") });
    expect(t.every((l) => l.keadaan === "SELESAI" && !l.terlambat)).toBe(true);
  });
  test("pemegang tahap", () => {
    const p = { idPembuat: 10, idPakar: 20, rekan: [30, 31], statusRancangan: "DRAF" };
    expect(penanggungTahap("RANCANGAN", p)).toEqual({ orang: [10], ketua: false });
    expect(penanggungTahap("RANCANGAN", { ...p, statusRancangan: "DIAJUKAN" })).toEqual({ orang: [20], ketua: false });
    expect(penanggungTahap("PENULISAN", p)).toEqual({ orang: [10, 30, 31], ketua: false });
    expect(penanggungTahap("PAKAR", { ...p, idPakar: null })).toEqual({ orang: [], ketua: true });
    expect(penanggungTahap("KETUA", p)).toEqual({ orang: [], ketua: true });
  });
});

describe("Penugasan Cerdas: mode keroyok", () => {
  const paket = { idPembuat: 10, idPakar: 20 };
  test("Pembuat Soal di luar tim menjadi relawan hanya saat butuh bantuan", () => {
    expect(peranKanvas(paket, { id: 40, role: "PEMBUAT_GAME" }, new Set())).toBeNull();
    expect(peranKanvas(paket, { id: 40, role: "PEMBUAT_GAME" }, new Set(), true)).toBe("RELAWAN");
    expect(peranKanvas(paket, { id: 41, role: "PAKAR" }, new Set(), true)).toBeNull();
    expect(peranKanvas(paket, { id: 42, role: "USER" }, new Set(), true)).toBeNull();
  });
  test("relawan hanya boleh mengambil slot", () => {
    const iz = izinKanvas("RELAWAN", "DISETUJUI", true);
    expect(iz.ambilSlot).toBe(true);
    expect(Object.entries(iz).filter(([k, v]) => k !== "ambilSlot" && v)).toEqual([]);
    expect(izinKanvas("RELAWAN", "DISETUJUI", false).ambilSlot).toBe(false);
    expect(izinKanvas("RELAWAN", "DRAF", true).ambilSlot).toBe(false);
  });
  test("hanya Ketua yang mengatur bantuan, setelah rancangan disetujui", () => {
    expect(izinKanvas("KETUA", "DISETUJUI").aturBantuan).toBe(true);
    expect(izinKanvas("KETUA", "DRAF").aturBantuan).toBe(false);
    expect(izinKanvas("PEMBUAT", "DISETUJUI").aturBantuan).toBe(false);
    expect(izinKanvas("PEMBUAT", "DISETUJUI").lihatKeahlian).toBe(true);
    expect(izinKanvas("REKAN", "DISETUJUI").lihatKeahlian).toBe(false);
    expect(izinKanvas("PAKAR", "DISETUJUI").lihatKeahlian).toBe(false);
  });
});
