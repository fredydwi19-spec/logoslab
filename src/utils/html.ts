// Escape teks dari pengguna/database sebelum dimasukkan ke HTML yang disusun sebagai teks (${...}).
// Tampilan SSR di src/views tidak meng-escape otomatis (lihat AGENTS.md bagian 06).
export function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);
}

// Tag favicon untuk setiap <head> (file ada di public/, /favicon.ico disajikan oleh src/routes/seo.ts)
export const FAVICON_TAGS = `<link rel="icon" href="/favicon.ico" sizes="48x48"><link rel="icon" type="image/png" sizes="192x192" href="/public/favicon.png"><link rel="apple-touch-icon" href="/public/apple-touch-icon.png">`;
