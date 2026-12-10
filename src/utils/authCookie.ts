// Pengaturan cookie login `auth` (JWT). Dipakai di semua tempat yang membuat/memperbarui cookie ini
// (login, login Google, simpan profil) agar atributnya selalu sama.
// - httpOnly: token tidak bisa dibaca JavaScript di browser (aman dari pencurian lewat XSS)
// - sameSite "lax": cookie tidak ikut terkirim pada form/permintaan dari situs lain (cegah CSRF),
//   tetapi tetap terkirim saat pengguna membuka link biasa atau kembali dari login Google
// - secure: hanya dikirim lewat HTTPS. Aktif jika SITE_URL di .env diawali https:// (server produksi);
//   di laptop (http://localhost) tidak aktif agar login tetap bisa dicoba
export const AUTH_COOKIE_MAX_AGE = 7 * 86400; // 7 hari

export function authCookieOptions(token: string) {
  return {
    value: token,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: (process.env.SITE_URL ?? "").trim().startsWith("https://"),
    maxAge: AUTH_COOKIE_MAX_AGE,
    path: "/",
  };
}
