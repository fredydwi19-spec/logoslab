// Tes paket awal (tahap 8): pengelompokan soal Bank lama per tema, dan pencocokan soal lama saat paket awal terbit
import { describe, it, expect } from "bun:test";
import { petaPaketAwal } from "../db/seed/paketAwalPb";
import { cocokkanSoalLama } from "../utils/paketAwal";
import { checkAndBuildCrossword } from "../utils/crosswordRules";
import { ttsPbMudah, ttsPbSedang, ttsPbSulit } from "../db/seed/ttsPb";

describe("petaPaketAwal", () => {
  const peta = petaPaketAwal();

  it("memasukkan setiap soal lama ke tepat satu tema", () => {
    expect(peta.quiz.size).toBe(400);
    expect(peta.ftb.size).toBe(200);
    expect(peta.tts.size).toBe(200);
    expect(peta.ws.size).toBe(21);
  });

  it("menyusun setiap paket TTS menjadi satu teka-teki bertingkat sama (3-20 soal)", () => {
    const kelompok = new Map<string, { items: { clue: string; answer: string; explanation: string }[]; tingkat: Set<string> }>();
    const isi = (tingkat: string, list: readonly (readonly [string, string, string])[]) => list.forEach(([clue, answer, verse]) => {
      const judul = peta.tts.get(answer)!;
      if (!kelompok.has(judul)) kelompok.set(judul, { items: [], tingkat: new Set() });
      kelompok.get(judul)!.items.push({ clue, answer, explanation: verse });
      kelompok.get(judul)!.tingkat.add(tingkat);
    });
    isi("MUDAH", ttsPbMudah); isi("SEDANG", ttsPbSedang); isi("SULIT", ttsPbSulit);
    expect(kelompok.size).toBe(16);
    for (const [judul, k] of kelompok) {
      expect(k.tingkat.size, judul).toBe(1);
      expect(checkAndBuildCrossword(k.items).ok, judul).toBe(true);
    }
  });
});

describe("cocokkanSoalLama", () => {
  const kunci = (x: { q: string }) => x.q;

  it("memperbarui soal lama yang masih ada, menambah soal baru, dan menghapus soal yang dikeluarkan", () => {
    const hasil = cocokkanSoalLama(
      [{ q: "a", v: 1 }, { q: "baru", v: 2 }, { q: "c", v: 3 }],
      [{ id: 10, kunci: "a" }, { id: 11, kunci: "b" }, { id: 12, kunci: "c" }],
      kunci,
    );
    expect(hasil.perbarui).toEqual([{ id: 10, nilai: { q: "a", v: 1 } }, { id: 12, nilai: { q: "c", v: 3 } }]);
    expect(hasil.tambah).toEqual([{ q: "baru", v: 2 }]);
    expect(hasil.hapus).toEqual([11]);
  });

  it("memakai setiap soal lama paling banyak sekali", () => {
    const hasil = cocokkanSoalLama([{ q: "a" }, { q: "a" }], [{ id: 1, kunci: "a" }], kunci);
    expect(hasil.perbarui.map((p) => p.id)).toEqual([1]);
    expect(hasil.tambah).toEqual([{ q: "a" }]);
    expect(hasil.hapus).toEqual([]);
  });

  it("menyalin semua isi sebagai soal baru bila paket bukan paket awal", () => {
    const hasil = cocokkanSoalLama([{ q: "a" }], [], kunci);
    expect(hasil).toEqual({ perbarui: [], tambah: [{ q: "a" }], hapus: [] });
  });
});
