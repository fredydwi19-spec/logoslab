// Tempat dipakainya sebuah Paket Soal: kota (projects.kota: null = Kota Yerusalem, atau salah satu kota sekitar)
// dan gedung (projects.gedung: null = semua gedung bentuk soal itu di kota itu, atau satu gedung dari GEDUNG_LIST).
// Setiap gedung hanya memainkan satu bentuk soal, jadi pilihan gedung mengikuti kota dan bentuk soal paket.
// Dipakai server (validasi), daftar paket di gedung Logos World, dan dashboard tim (label, formulir, Peta Isi Kota).
// Untuk menambah gedung baru: tambahkan satu baris di GEDUNG_LIST, lalu minta modul gedungnya memakai kuncinya.
import { DESA_KEYS, MAP_NAMES, isDesaKey } from "../../public/js/kota-desa.js";

export const BENTUK_KOTA_SEKITAR = ["QUIZ", "CROSSWORD"] as const;

export type Gedung = {
  key: string;
  nama: string;
  /** "yerusalem" = hanya di Kota Yerusalem; "sekitar" = ada di setiap kota sekitar */
  di: "yerusalem" | "sekitar";
  /** bentuk soal (gameType) atau MATERI */
  bentuk: string;
};

export const GEDUNG_LIST: Gedung[] = [
  { key: "penjaga-gerbang", nama: "Penjaga Gerbang", di: "yerusalem", bentuk: "QUIZ" },
  { key: "menara-pantau", nama: "Menara Pantau", di: "yerusalem", bentuk: "QUIZ" },
  { key: "arena-duel", nama: "Arena Duel", di: "yerusalem", bentuk: "QUIZ" },
  { key: "ahli-taurat", nama: "Lingkaran Ahli Taurat", di: "yerusalem", bentuk: "CROSSWORD" },
  { key: "tembok-nehemia", nama: "Tembok Nehemia", di: "yerusalem", bentuk: "FILL_THE_BLANK" },
  { key: "gulungan-rusak", nama: "Gulungan Rusak", di: "yerusalem", bentuk: "WORD_SEARCH" },
  { key: "rumah-ibadat", nama: "Rumah Ibadat", di: "yerusalem", bentuk: "MATERI" },
  { key: "rumah-belajar", nama: "Rumah Belajar", di: "sekitar", bentuk: "QUIZ" },
  { key: "diskusi-warga", nama: "Diskusi Warga", di: "sekitar", bentuk: "CROSSWORD" },
];

export const NAMA_BENTUK: Record<string, string> = { QUIZ: "Quiz", CROSSWORD: "TTS", FILL_THE_BLANK: "Fill the Blank", WORD_SEARCH: "Word Search", MATERI: "Materi" };

/** Gedung di satu kota (null/'' = Yerusalem) untuk satu bentuk soal. */
export function gedungUntuk(kota: string | null | undefined, bentuk: string | null | undefined): Gedung[] {
  const di = kota && isDesaKey(kota) ? "sekitar" : "yerusalem";
  return GEDUNG_LIST.filter((g) => g.di === di && g.bentuk === bentuk);
}

/** Pilihan "Kota" untuk formulir ('' = Yerusalem). */
export const PILIHAN_TEMPAT: { value: string; label: string }[] = [
  { value: "", label: "Kota Yerusalem" },
  ...DESA_KEYS.map((k) => ({ value: k, label: "Kota " + MAP_NAMES[k] })),
];

/** Nama tempat untuk label: "Yerusalem" atau nama kota. */
export function namaTempat(kota: string | null | undefined): string {
  return kota && isDesaKey(kota) ? MAP_NAMES[kota]! : "Yerusalem";
}

/** Nama gedung tempat paket dimainkan, mis. "Penjaga Gerbang" atau "Penjaga Gerbang, Menara Pantau, dan Arena Duel". */
export function namaGedung(gameType: string | null | undefined, kota: string | null | undefined, gedung: string | null | undefined): string {
  const list = gedungUntuk(kota, gameType);
  const pilih = gedung ? list.filter((g) => g.key === gedung) : list;
  const names = pilih.map((g) => g.nama);
  if (!names.length) return "-";
  return names.length === 1 ? names[0]! : names.slice(0, -1).join(", ") + ", dan " + names[names.length - 1];
}

/** Kalimat gedung tempat paket dimainkan, mis. "Rumah Belajar di Kota Betania". */
export function gedungPaket(gameType: string | null | undefined, kota: string | null | undefined, gedung?: string | null): string {
  if (!gameType) return "";
  return `${namaGedung(gameType, kota, gedung)} di Kota ${namaTempat(kota)}`;
}

/**
 * Apakah paket (kota, gedung) dimainkan di gedung `key` kota `kota`.
 * Paket tanpa pilihan gedung (null) dimainkan di semua gedung bentuk soalnya di kotanya.
 */
export function paketDiGedung(p: { kota: string | null; gedung: string | null }, kota: string | null, key: string): boolean {
  if ((p.kota || null) !== (kota || null)) return false;
  return !p.gedung || p.gedung === key;
}

/**
 * Membaca pilihan tempat dari formulir: kota ('' / null = Yerusalem) dan gedung ('' / null = semua gedung bentuk
 * soal itu di kota itu). Kota sekitar hanya untuk Quiz dan TTS; gedung harus ada di kota itu dan cocok dengan bentuk soal.
 * Mengembalikan { kota, gedung } atau { error }.
 */
export function bacaTempat(value: unknown, gameType: string | null | undefined, gedungValue?: unknown): { kota: string | null; gedung: string | null } | { error: string } {
  const v = String(value ?? "").trim().toLowerCase();
  let kota: string | null = null;
  if (v && v !== "yerusalem") {
    if (!isDesaKey(v)) return { error: "Tempat paket tidak dikenal." };
    if (!BENTUK_KOTA_SEKITAR.includes(gameType as any)) return { error: "Kota sekitar Yerusalem hanya punya gedung Quiz dan TTS. Paket Fill the Blank dan Word Search selalu dipakai di Kota Yerusalem." };
    kota = v;
  }
  const g = String(gedungValue ?? "").trim().toLowerCase();
  if (!g) return { kota, gedung: null };
  if (!gedungUntuk(kota, gameType).some((x) => x.key === g)) return { error: `Gedung itu tidak memainkan ${NAMA_BENTUK[gameType ?? ""] ?? "bentuk soal ini"} di Kota ${namaTempat(kota)}.` };
  return { kota, gedung: g };
}

/** Data untuk browser (dashboard tim): pilihan kota, daftar gedung, dan nama. */
export const TEMPAT_UNTUK_BROWSER = { pilihan: PILIHAN_TEMPAT, gedung: GEDUNG_LIST, nama: MAP_NAMES, bentukKota: BENTUK_KOTA_SEKITAR, namaBentuk: NAMA_BENTUK };
