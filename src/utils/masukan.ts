// Aturan formulir Masukan & lapor bug (dipakai server; batas yang sama ditulis di formulir browser).
export const JENIS_MASUKAN = {
  BUG: { label: "Ada yang rusak", icon: "bi-bug-fill" },
  SARAN: { label: "Saran", icon: "bi-lightbulb-fill" },
  SOAL: { label: "Soal keliru", icon: "bi-question-octagon-fill" },
} as const;
export type JenisMasukan = keyof typeof JENIS_MASUKAN;
export const PESAN_MIN = 10;
export const PESAN_MAX = 1000;
export const BATAS_HARIAN = 10; // paling banyak masukan per orang dalam 24 jam

// Alamat halaman asal: hanya jalur di situs ini ("/kota", "/dashboard/user?tab=x"), tanpa domain, paling panjang 255.
export function bersihkanHalaman(value: unknown): string {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text.startsWith("/") || text.startsWith("//") || /[\s\\\u0000-\u001f]/.test(text)) return "/";
  return text.slice(0, 255);
}

export type HasilPeriksa =
  | { ok: true; data: { jenis: JenisMasukan; pesan: string; halaman: string } }
  | { ok: false; error: string };

export function periksaMasukan(body: unknown): HasilPeriksa {
  const b = (body ?? {}) as Record<string, unknown>;
  const jenis = typeof b.jenis === "string" ? b.jenis.toUpperCase() : "";
  if (!(jenis in JENIS_MASUKAN)) return { ok: false, error: "Pilih jenis masukan." };
  const pesan = typeof b.pesan === "string" ? b.pesan.replace(/\r\n/g, "\n").trim() : "";
  if (pesan.length < PESAN_MIN) return { ok: false, error: `Tulis masukan paling sedikit ${PESAN_MIN} huruf.` };
  if (pesan.length > PESAN_MAX) return { ok: false, error: `Masukan paling panjang ${PESAN_MAX} huruf.` };
  return { ok: true, data: { jenis: jenis as JenisMasukan, pesan, halaman: bersihkanHalaman(b.halaman) } };
}
