import { beforeEach, describe, expect, test } from "bun:test";
import {
  MAKS_PER_EMAIL, MAKS_PER_IP, bentukTokenBenar, bolehMinta, buatToken, emailWajar, hashToken,
  kosongkanBatasPermintaan, periksaGantiPassword, periksaPasswordDaftar, periksaPasswordBaru, rapikanEmail,
} from "../utils/lupaPassword";
import { DATA_PEMAIN } from "../utils/privasi";

describe("lupa password: token", () => {
  test("token acak, 43 huruf base64url, dan selalu berbeda", () => {
    const a = buatToken();
    const b = buatToken();
    expect(a).not.toBe(b);
    expect(bentukTokenBenar(a)).toBe(true);
  });

  test("yang disimpan hanya hash SHA-256 (64 huruf hex), bukan token aslinya", () => {
    const token = buatToken();
    const hash = hashToken(token);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toContain(token);
    expect(hashToken(token)).toBe(hash);
  });

  test("bentuk token aneh ditolak sebelum membuka database", () => {
    for (const t of [undefined, null, 123, "", "pendek", "a".repeat(44), "a".repeat(42) + "!", "' OR 1=1 --"]) {
      expect(bentukTokenBenar(t)).toBe(false);
    }
  });
});

describe("lupa password: password baru", () => {
  test("minimal 8 karakter dan konfirmasi harus sama", () => {
    expect(periksaPasswordBaru("1234567", "1234567").ok).toBe(false);
    expect(periksaPasswordBaru("12345678", "12345679").ok).toBe(false);
    expect(periksaPasswordBaru(undefined, undefined).ok).toBe(false);
    expect(periksaPasswordBaru("rahasia123", "rahasia123").ok).toBe(true);
  });

  test("lebih dari 72 byte ditolak (bcrypt mengabaikan sisanya)", () => {
    expect(periksaPasswordBaru("a".repeat(72), "a".repeat(72)).ok).toBe(true);
    expect(periksaPasswordBaru("a".repeat(73), "a".repeat(73)).ok).toBe(false);
  });
});

describe("lupa password: email dan batas permintaan", () => {
  beforeEach(() => kosongkanBatasPermintaan());

  test("email dirapikan dan dicek bentuknya", () => {
    expect(rapikanEmail("  Budi@Contoh.ID ")).toBe("budi@contoh.id");
    expect(rapikanEmail(42)).toBe("");
    expect(emailWajar("budi@contoh.id")).toBe(true);
    expect(emailWajar("budi")).toBe(false);
    expect(emailWajar("budi @contoh.id")).toBe(false);
  });

  test(`per email paling banyak ${MAKS_PER_EMAIL} kali per jam`, () => {
    const now = 1_000_000;
    for (let i = 0; i < MAKS_PER_EMAIL; i++) expect(bolehMinta("a@b.id", `ip${i}`, now)).toBe(true);
    expect(bolehMinta("a@b.id", "ip-lain", now)).toBe(false);
    expect(bolehMinta("a@b.id", "ip-lain", now + 60 * 60 * 1000)).toBe(true);
  });

  test(`per alamat IP paling banyak ${MAKS_PER_IP} kali per jam`, () => {
    const now = 2_000_000;
    for (let i = 0; i < MAKS_PER_IP; i++) expect(bolehMinta(`u${i}@b.id`, "1.2.3.4", now)).toBe(true);
    expect(bolehMinta("baru@b.id", "1.2.3.4", now)).toBe(false);
    expect(bolehMinta("baru@b.id", "5.6.7.8", now)).toBe(true);
  });
});

test("token lupa password ikut terhapus saat akun dihapus, tetapi tidak ikut diunduh", () => {
  const baris = DATA_PEMAIN.find((d) => d.tabel === "password_reset_tokens");
  expect(baris?.unduh).toBe(false);
});

describe("ganti password dari profil", () => {
  test("password lama wajib, password baru minimal 8 karakter, sama dengan konfirmasi, dan berbeda dari yang lama", () => {
    expect(periksaGantiPassword({ passwordBaru: "rahasiaBaru1", konfirmasi: "rahasiaBaru1" }).ok).toBe(false);
    expect(periksaGantiPassword({ passwordLama: "lama1234", passwordBaru: "pendek", konfirmasi: "pendek" }).ok).toBe(false);
    expect(periksaGantiPassword({ passwordLama: "lama1234", passwordBaru: "rahasiaBaru1", konfirmasi: "rahasiaBaru2" }).ok).toBe(false);
    expect(periksaGantiPassword({ passwordLama: "sama12345", passwordBaru: "sama12345", konfirmasi: "sama12345" }).ok).toBe(false);
    expect(periksaGantiPassword(null).ok).toBe(false);
    const ok = periksaGantiPassword({ passwordLama: "lama1234", passwordBaru: "rahasiaBaru1", konfirmasi: "rahasiaBaru1" });
    expect(ok).toEqual({ ok: true, lama: "lama1234", baru: "rahasiaBaru1" });
  });
});

describe("password saat daftar", () => {
  test("minimal 8 karakter dan paling banyak 72 byte", () => {
    expect(periksaPasswordDaftar("a").ok).toBe(false);
    expect(periksaPasswordDaftar("1234567").ok).toBe(false);
    expect(periksaPasswordDaftar(undefined).ok).toBe(false);
    expect(periksaPasswordDaftar("12345678").ok).toBe(true);
    expect(periksaPasswordDaftar("a".repeat(73)).ok).toBe(false);
  });
});
