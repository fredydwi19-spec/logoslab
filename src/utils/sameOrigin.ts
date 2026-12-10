// Cek bahwa permintaan (terutama sambungan WebSocket) datang dari halaman situs ini sendiri.
// Browser selalu mengirim header Origin saat membuka WebSocket; situs lain tidak bisa memalsukannya.
// Alamat yang diterima: host permintaan itu sendiri (header Host), dan SITE_URL jika diisi.
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return false;
  }
  const allowed = new Set<string>();
  const host = request.headers.get("host");
  if (host) allowed.add(host);
  if (process.env.SITE_URL) {
    try { allowed.add(new URL(process.env.SITE_URL).host); } catch { /* SITE_URL tidak valid: abaikan */ }
  }
  return allowed.has(originHost);
}
