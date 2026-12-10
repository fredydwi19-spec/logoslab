// Batas percobaan login (cegah tebak password berulang-ulang). Disimpan di memori server:
// cukup untuk satu server; hitungan ikut hilang saat server restart.
//
// - Per akun + alamat IP: 5 kali gagal dalam 15 menit → login dari IP itu ke akun itu dikunci 15 menit.
// - Per alamat IP saja: 20 kali gagal dalam 15 menit → semua login dari IP itu dikunci 15 menit
//   (cegah satu IP mencoba banyak akun). Akun tidak dikunci untuk semua orang, agar orang lain
//   tidak bisa sengaja mengunci akun milik pengguna lain.

export const MAX_FAILS_PER_ACCOUNT = 5;
export const MAX_FAILS_PER_IP = 20;
export const WINDOW_MS = 15 * 60 * 1000;

type Entry = { fails: number; firstFailAt: number; lockedUntil: number };
const entries = new Map<string, Entry>();

const accountKey = (identifier: string, ip: string) => `akun:${identifier.trim().toLowerCase()}|${ip}`;
const ipKey = (ip: string) => `ip:${ip}`;

function fresh(key: string, now: number): Entry | undefined {
  const entry = entries.get(key);
  if (!entry) return undefined;
  // Hitungan lama (lewat dari jendela waktu dan tidak sedang terkunci) dibuang
  if (entry.lockedUntil <= now && now - entry.firstFailAt > WINDOW_MS) {
    entries.delete(key);
    return undefined;
  }
  return entry;
}

// Sisa detik terkunci (0 = boleh mencoba login)
export function lockedSeconds(identifier: string, ip: string, now = Date.now()): number {
  const until = Math.max(fresh(accountKey(identifier, ip), now)?.lockedUntil ?? 0, fresh(ipKey(ip), now)?.lockedUntil ?? 0);
  return until > now ? Math.ceil((until - now) / 1000) : 0;
}

export function recordFailure(identifier: string, ip: string, now = Date.now()): void {
  for (const [key, max] of [[accountKey(identifier, ip), MAX_FAILS_PER_ACCOUNT], [ipKey(ip), MAX_FAILS_PER_IP]] as const) {
    const entry = fresh(key, now) ?? { fails: 0, firstFailAt: now, lockedUntil: 0 };
    entry.fails++;
    if (entry.fails >= max) {
      entry.lockedUntil = now + WINDOW_MS;
      entry.fails = 0;
      entry.firstFailAt = now;
    }
    entries.set(key, entry);
  }
  // Bersihkan data lama sesekali agar memori tidak terus bertambah
  if (entries.size > 10000) for (const key of [...entries.keys()]) fresh(key, now);
}

// Login berhasil: hitungan gagal untuk akun + IP ini dihapus (hitungan per IP tetap)
export function recordSuccess(identifier: string, ip: string): void {
  entries.delete(accountKey(identifier, ip));
}

// Alamat IP pengunjung. Di belakang Nginx (TRUST_PROXY=true di .env) memakai nilai TERAKHIR header
// X-Forwarded-For, yaitu yang ditambahkan Nginx (nilai sebelumnya bisa diisi sembarangan oleh pengirim).
// Tanpa proxy, header itu diabaikan karena bisa dipalsukan.
export function clientIp(request: Request, socketIp: string | undefined): string {
  if (process.env.TRUST_PROXY === "true") {
    const forwarded = request.headers.get("x-forwarded-for")?.split(",").pop()?.trim();
    if (forwarded) return forwarded;
  }
  return socketIp || "unknown";
}

// Hanya untuk tes
export function resetLoginLimiter(): void {
  entries.clear();
}
