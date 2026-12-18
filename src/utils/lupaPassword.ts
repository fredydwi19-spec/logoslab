// Lupa password (tahap 14): aturan token, password baru, dan batas permintaan email.
// Token asli hanya dikirim lewat email; database menyimpan hash SHA-256-nya, sehingga orang yang bisa
// membaca database tetap tidak bisa memakai token itu.

export const MASA_BERLAKU_MENIT = 60;
export const PANJANG_PASSWORD_MIN = 8;
export const PANJANG_PASSWORD_MAX = 72; // bcrypt hanya membaca 72 byte pertama

// Balasan yang sama untuk email terdaftar maupun tidak, supaya orang lain tidak bisa mengecek email siapa yang terdaftar
export const PESAN_TERKIRIM = "Kalau email itu terdaftar, tautan untuk membuat password baru sudah kami kirim. Cek kotak masuk dan folder spam. Tautan berlaku 1 jam.";

export function buatToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Buffer.from(bytes).toString("base64url");
}

export function hashToken(token: string): string {
  return new Bun.CryptoHasher("sha256").update(token).digest("hex");
}

// Token wajar: 43 huruf base64url (32 byte). Selain itu langsung ditolak tanpa membuka database.
export function bentukTokenBenar(token: unknown): token is string {
  return typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token);
}

export function rapikanEmail(email: unknown): string {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

export function emailWajar(email: string): boolean {
  return email.length <= 255 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function periksaPasswordBaru(password: unknown, konfirmasi: unknown): { ok: true } | { ok: false; error: string } {
  if (typeof password !== "string" || password.length < PANJANG_PASSWORD_MIN) {
    return { ok: false, error: `Password baru minimal ${PANJANG_PASSWORD_MIN} karakter.` };
  }
  if (new TextEncoder().encode(password).length > PANJANG_PASSWORD_MAX) {
    return { ok: false, error: "Password baru terlalu panjang." };
  }
  if (password !== konfirmasi) return { ok: false, error: "Konfirmasi password tidak cocok." };
  return { ok: true };
}

// Batas permintaan email (reset password dan verifikasi), disimpan di memori server (hilang saat server restart):
// per email 3 kali per jam (supaya kotak masuk orang tidak dibanjiri), per alamat IP 10 kali per jam.
export const MAKS_PER_EMAIL = 3;
export const MAKS_PER_IP = 10;
const JENDELA_MS = 60 * 60 * 1000;
const catatan = new Map<string, number[]>();

// `jenis` memisahkan hitungan per fitur: "reset" (Lupa password) dan "verifikasi" (kirim ulang email verifikasi, tahap 19).
export function bolehMinta(email: string, ip: string, now = Date.now(), jenis = "reset"): boolean {
  const kunci: [string, number][] = [[`${jenis}:email:${email}`, MAKS_PER_EMAIL], [`${jenis}:ip:${ip}`, MAKS_PER_IP]];
  const segar = kunci.map(([k]) => (catatan.get(k) ?? []).filter((t) => now - t < JENDELA_MS));
  const boleh = kunci.every(([, maks], i) => segar[i]!.length < maks);
  if (boleh) kunci.forEach(([k], i) => catatan.set(k, [...segar[i]!, now]));
  if (catatan.size > 10000) {
    for (const [k, daftar] of catatan) if (daftar.every((t) => now - t >= JENDELA_MS)) catatan.delete(k);
  }
  return boleh;
}

export function kosongkanBatasPermintaan(): void {
  catatan.clear();
}

// Ganti password dari Pengaturan Profil (tahap 17): password lama wajib diisi, password baru mengikuti aturan
// yang sama dengan Lupa password dan harus berbeda dari password lama.
export function periksaGantiPassword(body: unknown): { ok: true; lama: string; baru: string } | { ok: false; error: string } {
  const { passwordLama, passwordBaru, konfirmasi } = (body ?? {}) as Record<string, unknown>;
  if (typeof passwordLama !== "string" || passwordLama === "") return { ok: false, error: "Masukkan password lamamu." };
  const cek = periksaPasswordBaru(passwordBaru, konfirmasi);
  if (!cek.ok) return cek;
  if (passwordBaru === passwordLama) return { ok: false, error: "Password baru harus berbeda dari password lama." };
  return { ok: true, lama: passwordLama, baru: passwordBaru as string };
}

// Password saat mendaftar (tahap 18): aturan panjang sama dengan Lupa password dan Ganti password.
// Konfirmasi password dicek di browser (formulir daftar).
export function periksaPasswordDaftar(password: unknown): { ok: true } | { ok: false; error: string } {
  if (typeof password !== "string" || password.length < PANJANG_PASSWORD_MIN) {
    return { ok: false, error: `Password minimal ${PANJANG_PASSWORD_MIN} karakter.` };
  }
  if (new TextEncoder().encode(password).length > PANJANG_PASSWORD_MAX) {
    return { ok: false, error: `Password terlalu panjang (maksimal ${PANJANG_PASSWORD_MAX} karakter).` };
  }
  return { ok: true };
}

// Kirim ulang email verifikasi (tahap 19): balasan sama untuk akun yang ada, tidak ada, atau sudah aktif
export const PESAN_VERIFIKASI_TERKIRIM = "Kalau akun dengan email itu ada dan belum aktif, email verifikasi baru sudah kami kirim. Cek kotak masuk dan folder spam. Tautan berlaku 24 jam.";
