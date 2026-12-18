// Acara Mingguan Logos World: aturan murni (tanpa database) supaya mudah dites.
// Satu acara per minggu, Senin 00.00 sampai Minggu 23.59 zona aplikasi (bawaan WITA). Paket acara dihitung selesai
// bila pemain menjawab benar ACARA_SOAL_MIN soal berbeda dari paket itu (atau semua soalnya bila paketnya lebih kecil)
// selama minggu acara; setiap paket selesai memberi ACARA_BONUS_XP sekali, dan semua paket selesai memberi lencana acara.
import { DESA_KEYS, MAP_NAMES, isDesaKey } from "../../public/js/kota-desa.js";
import { GEDUNG_LIST, namaTempat } from "./tempatPaket";

export const ACARA_BONUS_XP = 50;
export const ACARA_SOAL_MIN = 5;
export const ACARA_PAKET_MAKS = 6;

export type AcaraInput = { nama: string; tema: string; kebutuhan: string | null; minggu: string; kota: string | null; gedung: string };

const TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

/** Tanggal Senin ("YYYY-MM-DD") dari minggu yang memuat tanggal itu. */
export function seninDari(tanggal: string): string | null {
  if (!TANGGAL.test(tanggal)) return null;
  const d = new Date(`${tanggal}T12:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== tanggal) return null;
  return new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * 86400000).toISOString().slice(0, 10);
}

/** Tanggal ("YYYY-MM-DD") n hari setelah tanggal itu. */
export function tambahHari(tanggal: string, n: number): string {
  return new Date(new Date(`${tanggal}T12:00:00Z`).getTime() + n * 86400000).toISOString().slice(0, 10);
}

/** Awal dan akhir minggu acara sebagai waktu nyata; offset = selisih zona aplikasi, mis. "+08:00". */
export function rentangMinggu(senin: string, offset: string): { mulai: Date; selesai: Date } {
  return { mulai: new Date(`${senin}T00:00:00${offset}`), selesai: new Date(`${tambahHari(senin, 7)}T00:00:00${offset}`) };
}

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

/** "6–12 April 2027" atau "29 Maret – 4 April 2027". */
export function labelMinggu(senin: string): string {
  const [y1, m1, d1] = senin.split("-").map(Number) as [number, number, number];
  const [y2, m2, d2] = tambahHari(senin, 6).split("-").map(Number) as [number, number, number];
  if (y1 !== y2) return `${d1} ${BULAN[m1 - 1]} ${y1} – ${d2} ${BULAN[m2 - 1]} ${y2}`;
  if (m1 !== m2) return `${d1} ${BULAN[m1 - 1]} – ${d2} ${BULAN[m2 - 1]} ${y2}`;
  return `${d1}–${d2} ${BULAN[m2 - 1]} ${y2}`;
}

/** Status acara terhadap Senin minggu ini. */
export function statusAcara(minggu: string, seninIni: string): "AKAN" | "BERLANGSUNG" | "SELESAI" {
  return minggu > seninIni ? "AKAN" : minggu === seninIni ? "BERLANGSUNG" : "SELESAI";
}

/** Jumlah soal benar yang dibutuhkan untuk menyelesaikan satu paket acara. */
export const targetPaket = (totalSoal: number) => Math.max(1, Math.min(ACARA_SOAL_MIN, totalSoal));

/** Pilihan tempat acara: setiap gedung permainan di setiap kota (bukan Rumah Ibadat). value = "kota:gedung". */
export const TEMPAT_ACARA: { value: string; kota: string | null; gedung: string; label: string; bentuk: string }[] = [
  ...GEDUNG_LIST.filter((g) => g.di === "yerusalem" && g.bentuk !== "MATERI")
    .map((g) => ({ value: `yerusalem:${g.key}`, kota: null, gedung: g.key, label: `${g.nama} · Kota Yerusalem`, bentuk: g.bentuk })),
  ...DESA_KEYS.flatMap((k: string) => GEDUNG_LIST.filter((g) => g.di === "sekitar")
    .map((g) => ({ value: `${k}:${g.key}`, kota: k, gedung: g.key, label: `${g.nama} · Kota ${MAP_NAMES[k]}`, bentuk: g.bentuk }))),
];

/** "Penjaga Gerbang di Kota Yerusalem" */
export function tempatAcara(kota: string | null, gedung: string): string {
  const g = GEDUNG_LIST.find((x) => x.key === gedung);
  return `${g?.nama ?? gedung} di Kota ${namaTempat(kota)}`;
}

/** Bentuk soal gedung acara (QUIZ, CROSSWORD, ...). */
export const bentukGedung = (gedung: string) => GEDUNG_LIST.find((g) => g.key === gedung)?.bentuk ?? null;

/** Membaca formulir acara. Mengembalikan { data } atau { error }. */
export function bacaAcara(form: Record<string, unknown>): { data: AcaraInput } | { error: string } {
  const teks = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim();
  const nama = teks(form.nama), tema = teks(form.tema);
  const kebutuhan = String(form.kebutuhan ?? "").trim().replace(/\r\n/g, "\n");
  if (nama.length < 3 || nama.length > 80) return { error: "Nama acara harus 3 sampai 80 huruf." };
  if (tema.length < 3 || tema.length > 160) return { error: "Tema acara harus 3 sampai 160 huruf." };
  if (kebutuhan.length > 500) return { error: "Catatan untuk tim paling banyak 500 huruf." };
  const minggu = seninDari(teks(form.minggu));
  if (!minggu) return { error: "Pilih tanggal di minggu acara." };
  const tempat = TEMPAT_ACARA.find((t) => t.value === teks(form.tempat));
  if (!tempat || (tempat.kota && !isDesaKey(tempat.kota))) return { error: "Pilih gedung tempat acara." };
  return { data: { nama, tema, kebutuhan: kebutuhan || null, minggu, kota: tempat.kota, gedung: tempat.gedung } };
}

/** Daftar id paket dari kolom JSON acara_mingguan.paket. */
export function bacaDaftarPaket(json: string | null | undefined): number[] {
  try {
    const list = JSON.parse(json || "[]");
    return Array.isArray(list) ? [...new Set(list.map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, ACARA_PAKET_MAKS) : [];
  } catch { return []; }
}

export function lencanaAcaraText(nama: string): string {
  return `Selamat! Kamu menyelesaikan semua paket acara "${nama}" dan mendapat lencana acara. Lihat di Koleksi Lencana dashboard-mu.`;
}
