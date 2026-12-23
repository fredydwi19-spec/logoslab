import { beforeEach, describe, expect, test } from "bun:test";
import { bacaSinkron, peranSunting, rencanaSinkron, versiDaftar } from "../utils/suntingBersama";
import { _resetSuntingBersama, catatHadir, daftarHadir, naikkanVersi, soalDipegangLain, versiIsi } from "../services/suntingBersama";
// @ts-ignore modul browser tanpa tipe
import { gabungDaftar, gabungSoal, hitungPerubahan, jejak, pasangNomor } from "../../public/js/sunting-bersama.js";

const quiz = (id: number | null, question: string, extra: Record<string, unknown> = {}) =>
  ({ ...(id ? { id } : {}), question, optionA: "a", optionB: "b", optionC: "c", optionD: "d", correctAnswer: "A", difficulty: "MUDAH", explanation: "", level: 1, ...extra });
const sinkron = (list: any[]) => Object.fromEntries(list.map((q) => [q.id, jejak("QUIZ", q)]));

describe("Menulis Bersama: hak menulis", () => {
  test("Pembuat utama dan rekan boleh, yang lain tidak", () => {
    expect(peranSunting({ idPembuat: 1 }, { id: 1, role: "PEMBUAT_GAME" }, false)).toBe("PEMBUAT");
    expect(peranSunting({ idPembuat: 1 }, { id: 2, role: "PEMBUAT_GAME" }, true)).toBe("REKAN");
    expect(peranSunting({ idPembuat: 1 }, { id: 2, role: "PEMBUAT_GAME" }, false)).toBeNull();
    expect(peranSunting({ idPembuat: 1 }, { id: 3, role: "PAKAR" }, true)).toBeNull();
    expect(peranSunting({ idPembuat: 1 }, { id: 4, role: "KETUA_TIM" }, false)).toBeNull();
  });
});

describe("Menulis Bersama: isi permintaan simpan", () => {
  test("soal lama pakai id, soal baru pakai penanda", () => {
    const r = bacaSinkron({ ubah: [{ id: 5, question: "x" }, { tmp: "baru-1", question: "y" }], hapus: [7, 7] });
    expect("error" in r).toBe(false);
    if (!("error" in r)) {
      expect(r.ubah[0]).toEqual({ id: 5, tmp: null, data: { question: "x" } });
      expect(r.ubah[1]!.tmp).toBe("baru-1");
      expect(r.hapus).toEqual([7]);
    }
  });
  test("data rusak ditolak", () => {
    expect("error" in bacaSinkron({ ubah: [{ question: "tanpa penanda" }] })).toBe(true);
    expect("error" in bacaSinkron({ ubah: [{ id: -1 }] })).toBe(true);
    expect("error" in bacaSinkron({ ubah: "bukan daftar" })).toBe(true);
    expect("error" in bacaSinkron({ hapus: ["x"] })).toBe(true);
    expect("error" in bacaSinkron({ ubah: [{ tmp: "<script>" }] })).toBe(true);
  });
});

describe("Menulis Bersama: rencana simpan", () => {
  const ada = [{ id: 1, level: 1 }, { id: 2, level: 1 }, { id: 3, level: 1 }];
  test("perbarui, tambah, hapus", () => {
    const r = rencanaSinkron(ada, 1, { ubah: [{ id: 1, tmp: null, data: {} }, { id: null, tmp: "b", data: {} }], hapus: [3] }, new Map());
    expect(r.perbarui.map((u) => u.id)).toEqual([1]);
    expect(r.tambah.map((u) => u.tmp)).toEqual(["b"]);
    expect(r.hapus).toEqual([3]);
    expect(r.total).toBe(3);
  });
  test("soal yang dipegang orang lain ditolak", () => {
    const r = rencanaSinkron(ada, 1, { ubah: [{ id: 2, tmp: null, data: {} }], hapus: [2] }, new Map([[2, "Rekan"]]));
    expect(r.perbarui).toEqual([]);
    expect(r.hapus).toEqual([]);
    expect(r.ditolak).toEqual([2, 2]);
  });
  test("soal yang sudah dihapus orang lain ditambahkan ulang supaya tulisan tidak hilang", () => {
    const r = rencanaSinkron(ada, 1, { ubah: [{ id: 99, tmp: null, data: {} }], hapus: [98] }, new Map());
    expect(r.tambah.map((u) => u.id)).toEqual([99]);
    expect(r.hapus).toEqual([]);
  });
  test("soal di level yang sudah terbit tidak bisa diubah", () => {
    const r = rencanaSinkron([{ id: 1, level: 1 }, { id: 2, level: 2 }], 2, { ubah: [{ id: 1, tmp: null, data: {} }, { id: 2, tmp: null, data: {} }], hapus: [] }, new Map());
    expect(r.perbarui.map((u) => u.id)).toEqual([2]);
    expect(r.ditolak).toEqual([1]);
  });
  test("versi daftar berubah bila isinya berubah", () => {
    expect(versiDaftar('[{"answer":"PAULUS"}]')).not.toBe(versiDaftar('[{"answer":"PETRUS"}]'));
    expect(versiDaftar(null)).toBe("kosong");
  });
});

describe("Menulis Bersama: kehadiran dan kunci soal", () => {
  beforeEach(() => _resetSuntingBersama());
  test("yang lebih dulu memegang soal menang", async () => {
    catatHadir(1, { id: 10, name: "Ani" }, 5);
    await Bun.sleep(5);
    catatHadir(1, { id: 20, name: "Budi" }, 5);
    expect(soalDipegangLain(1, 10).has(5)).toBe(false); // Ani lebih dulu
    expect(soalDipegangLain(1, 20).get(5)).toBe("Ani");
    catatHadir(1, { id: 10, name: "Ani" }, 5); // kabar berikutnya tidak mengubah "sejak"
    expect(soalDipegangLain(1, 20).get(5)).toBe("Ani");
    expect(daftarHadir(1).length).toBe(2);
  });
  test("melepas soal membuka kunci; versi naik saat disimpan", () => {
    catatHadir(2, { id: 10, name: "Ani" }, 7);
    catatHadir(2, { id: 10, name: "Ani" }, null);
    expect(soalDipegangLain(2, 20).size).toBe(0);
    const awal = versiIsi(2).versi;
    expect(naikkanVersi(2, "Ani")).toBeGreaterThan(awal);
    expect(versiIsi(2).oleh).toBe("Ani");
  });
});

describe("Menulis Bersama: penggabungan di editor", () => {
  test("hanya soal yang berubah dan soal baru yang dikirim", () => {
    const server = [quiz(1, "Siapa?"), quiz(2, "Di mana?")];
    const lokal = server.map((q) => ({ ...q }));
    const t = sinkron(server);
    lokal[1]!.question = "Di mana Saulus?";
    lokal.push(quiz(null, "Baru") as any);
    const { ubah, hapus } = hitungPerubahan("QUIZ", lokal, t, new Set([9]));
    expect(ubah.map((u: any) => u.id ?? u.tmp?.slice(0, 5))).toEqual([2, "baru-"]);
    expect(hapus).toEqual([9]);
    expect(ubah[0].level).toBeUndefined();
  });
  test("perubahan orang lain masuk, tulisanku yang belum tersimpan tetap", () => {
    const awal = [quiz(1, "A"), quiz(2, "B"), quiz(3, "C")];
    const t = sinkron(awal);
    const lokal = awal.map((q) => ({ ...q }));
    const objekSatu = lokal[0];
    lokal[1]!.question = "B versi saya";
    lokal.push(quiz(null, "Baru saya") as any);
    const server = [quiz(1, "A versi rekan"), quiz(2, "B versi rekan"), quiz(4, "D dari rekan")]; // soal 3 dihapus rekan
    const g = gabungSoal("QUIZ", lokal, server, t, new Set());
    expect(g.soal.map((q: any) => q.question)).toEqual(["A versi rekan", "B versi saya", "D dari rekan", "Baru saya"]);
    expect(g.soal[0]).toBe(objekSatu); // objek yang sama (kotak isian tidak dibuat ulang)
    expect(g.tersinkron[4]).toBe(jejak("QUIZ", server[2]));
  });
  test("soal yang kuhapus tapi belum terkirim tidak muncul lagi; soal yang kuubah tapi dihapus rekan tetap ada", () => {
    const awal = [quiz(1, "A"), quiz(2, "B")];
    const t = sinkron(awal);
    const lokal = [{ ...awal[1]!, question: "B diubah" }];
    const g = gabungSoal("QUIZ", lokal, [quiz(1, "A")], t, new Set([1]));
    expect(g.soal.map((q: any) => q.question)).toEqual(["B diubah"]);
  });
  test("nomor dari server dipasang untuk soal baru dan soal yang ditambahkan ulang", () => {
    const lokal: any[] = [{ _tmp: "baru-x", question: "baru" }, { id: 7, question: "lama" }];
    pasangNomor(lokal, { "baru-x": 11, "id-7": 12 });
    expect(lokal.map((q) => q.id)).toEqual([11, 12]);
    expect(lokal[0]._tmp).toBeUndefined();
  });
  test("daftar TTS digabung menurut jawaban, isianku menang", () => {
    const lain = [{ answer: "PAULUS", clue: "rekan" }, { answer: "BARNABAS", clue: "rekan" }];
    const saya = [{ answer: "paulus", clue: "saya" }, { answer: "DAMSYIK", clue: "saya" }];
    expect(gabungDaftar(lain, saya, (x: any) => x.answer).map((x: any) => x.answer + ":" + x.clue)).toEqual(["paulus:saya", "DAMSYIK:saya", "BARNABAS:rekan"]);
  });
});
