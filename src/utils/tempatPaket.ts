// Tempat dipakainya sebuah Paket Soal (projects.kota): null = Yerusalem (semua gedung sesuai bentuk soal),
// atau salah satu kota sekitar Yerusalem. Kota sekitar hanya punya gedung Quiz (Rumah Belajar) dan TTS (Diskusi
// Warga), jadi Fill the Blank dan Word Search selalu di Yerusalem. Dipakai server (validasi) dan dashboard tim (label).
import { DESA_KEYS, MAP_NAMES, isDesaKey } from "../../public/js/kota-desa.js";

export const BENTUK_KOTA_SEKITAR = ["QUIZ", "CROSSWORD"] as const;

// Gedung yang memainkan setiap bentuk soal
const GEDUNG_YERUSALEM: Record<string, string> = {
  QUIZ: "Penjaga Gerbang, Menara Pantau, dan Arena Duel",
  CROSSWORD: "Lingkaran Ahli Taurat",
  FILL_THE_BLANK: "Tembok Nehemia",
  WORD_SEARCH: "Gulungan Rusak",
};
const GEDUNG_KOTA: Record<string, string> = { QUIZ: "Rumah Belajar", CROSSWORD: "Diskusi Warga" };

/** Pilihan "Dipakai di" untuk formulir ('' = Yerusalem). */
export const PILIHAN_TEMPAT: { value: string; label: string }[] = [
  { value: "", label: "Yerusalem (semua gedung)" },
  ...DESA_KEYS.map((k) => ({ value: k, label: "Kota " + MAP_NAMES[k] })),
];

/** Nama tempat untuk label: "Yerusalem" atau nama kota. */
export function namaTempat(kota: string | null | undefined): string {
  return kota && isDesaKey(kota) ? MAP_NAMES[kota]! : "Yerusalem";
}

/** Kalimat gedung tempat paket dimainkan, mis. "Rumah Belajar di Betania". */
export function gedungPaket(gameType: string | null | undefined, kota: string | null | undefined): string {
  if (!gameType) return "";
  if (kota && isDesaKey(kota)) return `${GEDUNG_KOTA[gameType] ?? "-"} di ${MAP_NAMES[kota]}`;
  return `${GEDUNG_YERUSALEM[gameType] ?? "-"} di Yerusalem`;
}

/**
 * Membaca pilihan tempat dari formulir: '' / null = Yerusalem (null). Kota hanya boleh untuk Quiz dan TTS.
 * Mengembalikan { kota } atau { error }.
 */
export function bacaTempat(value: unknown, gameType: string | null | undefined): { kota: string | null } | { error: string } {
  const v = String(value ?? "").trim().toLowerCase();
  if (!v || v === "yerusalem") return { kota: null };
  if (!isDesaKey(v)) return { error: "Tempat paket tidak dikenal." };
  if (!BENTUK_KOTA_SEKITAR.includes(gameType as any)) return { error: "Kota sekitar Yerusalem hanya punya gedung Quiz dan TTS. Paket Fill the Blank dan Word Search selalu dipakai di Yerusalem." };
  return { kota: v };
}

/** Data untuk browser (dashboard tim): pilihan dan nama gedung. */
export const TEMPAT_UNTUK_BROWSER = { pilihan: PILIHAN_TEMPAT, gedungYerusalem: GEDUNG_YERUSALEM, gedungKota: GEDUNG_KOTA, nama: MAP_NAMES, bentukKota: BENTUK_KOTA_SEKITAR };
