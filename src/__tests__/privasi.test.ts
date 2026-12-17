import { describe, expect, test } from "bun:test";
import { DATA_PEMAIN, DATA_TIM, KOLOM_PROFIL_UNDUH, KONFIRMASI_HAPUS, namaFileUnduhan, periksaPermintaanHapus } from "../utils/privasi";

describe("privasi: hapus akun", () => {
  test("wajib mengetik kalimat konfirmasi (huruf besar/kecil dan spasi tepi tidak masalah)", () => {
    expect(periksaPermintaanHapus({}, false).ok).toBe(false);
    expect(periksaPermintaanHapus({ konfirmasi: "hapus" }, false).ok).toBe(false);
    expect(periksaPermintaanHapus({ konfirmasi: "  hapus akun " }, false).ok).toBe(true);
    expect(periksaPermintaanHapus({ konfirmasi: KONFIRMASI_HAPUS }, false).ok).toBe(true);
  });

  test("akun berpassword wajib mengisi password; akun Google tidak", () => {
    expect(periksaPermintaanHapus({ konfirmasi: KONFIRMASI_HAPUS }, true).ok).toBe(false);
    expect(periksaPermintaanHapus({ konfirmasi: KONFIRMASI_HAPUS, password: "" }, true).ok).toBe(false);
    expect(periksaPermintaanHapus({ konfirmasi: KONFIRMASI_HAPUS, password: "rahasia" }, true).ok).toBe(true);
    expect(periksaPermintaanHapus(null, true).ok).toBe(false);
  });
});

describe("privasi: daftar data", () => {
  test("data pribadi utama ikut diunduh dan dihapus", () => {
    const unduh = DATA_PEMAIN.filter((d) => d.unduh).map((d) => d.tabel);
    for (const t of ["user_journals", "xp_logs", "kota_game_results", "jawaban_soal", "masukan", "quiz_duels"]) expect(unduh).toContain(t);
  });

  test("token verifikasi dan laporan tentang pemain tidak ikut diunduh, tetapi ikut dihapus", () => {
    const token = DATA_PEMAIN.find((d) => d.tabel === "verification_tokens")!;
    expect(token.unduh).toBe(false);
    const dilaporkan = DATA_PEMAIN.find((d) => d.tabel === "chat_reports" && d.kolom === "reported_user_id")!;
    expect(dilaporkan.unduh).toBe(false);
  });

  test("profil unduhan tidak berisi password atau id Google", () => {
    expect(KOLOM_PROFIL_UNDUH as readonly string[]).not.toContain("password");
    expect(KOLOM_PROFIL_UNDUH as readonly string[]).not.toContain("googleId");
  });

  test("karya tim tidak termasuk data yang dihapus bersama akun pemain", () => {
    const pemain = new Set(DATA_PEMAIN.map((d) => d.tabel + "." + d.kolom));
    for (const d of DATA_TIM) expect(pemain.has(d.tabel + "." + d.kolom)).toBe(false);
  });

  test("nama tabel dan kolom hanya huruf kecil dan garis bawah (aman disisipkan ke SQL)", () => {
    for (const d of [...DATA_PEMAIN, ...DATA_TIM]) {
      expect(d.tabel).toMatch(/^[a-z_]+$/);
      expect(d.kolom).toMatch(/^[a-z_]+$/);
    }
  });

  test("nama file unduhan memakai tanggal di zona aplikasi (WITA)", () => {
    expect(namaFileUnduhan(new Date("2026-12-18T10:00:00Z"))).toBe("data-logoslab-2026-12-18.json");
    // 17 Des pukul 17.30 UTC = 18 Des pukul 01.30 WITA
    expect(namaFileUnduhan(new Date("2026-12-17T17:30:00Z"))).toBe("data-logoslab-2026-12-18.json");
  });
});
