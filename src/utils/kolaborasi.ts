// Data kolaborasi tim (bahan penelitian): ringkasan alur kerja satu paket/materi dari riwayat review
// (reviews_history). Fungsi di sini tidak menyentuh database supaya mudah dites.
//
// Setiap baris riwayat ditulis oleh POST /api/projects/:id/review (dan /unpublish):
// - Pembuat mengirim (ke Pakar)                 -> KIRIM
// - Pakar ACCEPT / REVISI                        -> SETUJU_PAKAR / REVISI_PAKAR
// - Ketua ACCEPT (terbit) / REVISI / UNPUBLISH   -> TERBIT / REVISI_KETUA / DITARIK
// - Paket awal dari soal Bank lama (bun run db:paket-awal) dan draf materi awal (bun run db:materi-awal),
//   ditulis atas nama Ketua -> KIRIM

export type JenisLangkah = "KIRIM" | "SETUJU_PAKAR" | "REVISI_PAKAR" | "TERBIT" | "REVISI_KETUA" | "DITARIK" | "LAIN";

export const LABEL_LANGKAH: Record<JenisLangkah, string> = {
  KIRIM: "Dikirim Pembuat",
  SETUJU_PAKAR: "Disetujui Pakar",
  REVISI_PAKAR: "Revisi dari Pakar",
  TERBIT: "Diterbitkan Ketua",
  REVISI_KETUA: "Revisi dari Ketua",
  DITARIK: "Ditarik Ketua",
  LAIN: "Lainnya",
};

// Penanda riwayat konten awal: bukan karya baru tim, jadi tidak dihitung untuk target uji coba dan rata-rata penyusunan
export const STATUS_KONTEN_AWAL = ["PAKET_AWAL", "MATERI_AWAL"];

export type LangkahReview = { at: Date; role: string; statusGiven: string };

export function jenisLangkah(role: string, statusGiven: string): JenisLangkah {
  if (STATUS_KONTEN_AWAL.includes(statusGiven)) return "KIRIM";
  // Isi status dari Pembuat dikirim browser, jadi langkah Pembuat selalu dianggap "kirim"
  if (role === "PEMBUAT_GAME" || role === "PEMBUAT_MATERI") return "KIRIM";
  if (role === "PAKAR") return statusGiven === "ACCEPT" ? "SETUJU_PAKAR" : statusGiven === "REVISI" ? "REVISI_PAKAR" : "LAIN";
  // Selain Pembuat dan Pakar, hanya Ketua Tim yang bisa menulis riwayat review (dicek di rute review/unpublish)
  if (statusGiven === "ACCEPT") return "TERBIT";
  if (statusGiven === "REVISI") return "REVISI_KETUA";
  if (statusGiven === "UNPUBLISH") return "DITARIK";
  return "LAIN";
}

const HOUR = 3600000;
const jam = (ms: number) => Math.round((ms / HOUR) * 10) / 10;

export type RingkasanKolaborasi = {
  kirim: number;            // berapa kali Pembuat mengirim (pertama + setelah revisi)
  revisiPakar: number;
  revisiKetua: number;
  ditarik: number;
  dikirimPertama: Date | null;
  terbitPertama: Date | null;
  penyusunanJam: number | null;   // dibuat -> kiriman pertama
  reviewPakarJam: number;         // total waktu menunggu keputusan Pakar
  putaranPakar: number;           // jumlah keputusan Pakar atas sebuah kiriman
  reviewKetuaJam: number;         // total waktu menunggu keputusan Ketua setelah Pakar setuju
  putaranKetua: number;
  perbaikanJam: number;           // total waktu Pembuat memperbaiki (revisi -> kirim lagi)
  putaranPerbaikan: number;
  hariSampaiTerbit: number | null; // dibuat -> terbit pertama (hari, 1 angka di belakang koma)
};

// Langkah harus urut dari yang terlama. createdAt = saat Ketua membuat penugasan.
export function ringkasKolaborasi(createdAt: Date | null, langkah: LangkahReview[]): RingkasanKolaborasi {
  const r: RingkasanKolaborasi = {
    kirim: 0, revisiPakar: 0, revisiKetua: 0, ditarik: 0, dikirimPertama: null, terbitPertama: null,
    penyusunanJam: null, reviewPakarJam: 0, putaranPakar: 0, reviewKetuaJam: 0, putaranKetua: 0,
    perbaikanJam: 0, putaranPerbaikan: 0, hariSampaiTerbit: null,
  };
  let tungguPakar: Date | null = null;
  let tungguKetua: Date | null = null;
  let tungguPerbaikan: Date | null = null;
  let pakarMs = 0, ketuaMs = 0, perbaikanMs = 0;
  for (const l of langkah) {
    const t = l.at.getTime();
    switch (jenisLangkah(l.role, l.statusGiven)) {
      case "KIRIM":
        r.kirim++;
        if (!r.dikirimPertama) {
          r.dikirimPertama = l.at;
          if (createdAt && t >= createdAt.getTime()) r.penyusunanJam = jam(t - createdAt.getTime());
        }
        if (tungguPerbaikan) { perbaikanMs += t - tungguPerbaikan.getTime(); r.putaranPerbaikan++; tungguPerbaikan = null; }
        tungguPakar = l.at;
        break;
      case "SETUJU_PAKAR":
      case "REVISI_PAKAR": {
        if (tungguPakar) { pakarMs += t - tungguPakar.getTime(); r.putaranPakar++; tungguPakar = null; }
        if (jenisLangkah(l.role, l.statusGiven) === "SETUJU_PAKAR") tungguKetua = l.at;
        else { r.revisiPakar++; tungguPerbaikan = l.at; }
        break;
      }
      case "TERBIT":
      case "REVISI_KETUA": {
        if (tungguKetua) { ketuaMs += t - tungguKetua.getTime(); r.putaranKetua++; tungguKetua = null; }
        if (jenisLangkah(l.role, l.statusGiven) === "TERBIT") {
          if (!r.terbitPertama) r.terbitPertama = l.at;
        } else { r.revisiKetua++; tungguPerbaikan = l.at; }
        break;
      }
      case "DITARIK":
        r.ditarik++;
        break;
    }
  }
  r.reviewPakarJam = jam(pakarMs);
  r.reviewKetuaJam = jam(ketuaMs);
  r.perbaikanJam = jam(perbaikanMs);
  if (createdAt && r.terbitPertama && r.terbitPertama.getTime() >= createdAt.getTime()) {
    r.hariSampaiTerbit = Math.round(((r.terbitPertama.getTime() - createdAt.getTime()) / 86400000) * 10) / 10;
  }
  return r;
}

// Rata-rata (1 angka di belakang koma); null jika tidak ada data
export function rataRata(values: number[]): number | null {
  if (!values.length) return null;
  return Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10;
}

// Lama dalam jam -> teks "2 hari 3 jam" / "5 jam" / "< 1 jam"
export function teksLama(hours: number | null): string {
  if (hours === null) return "–";
  if (hours < 1) return "< 1 jam";
  const total = Math.round(hours);
  const days = Math.floor(total / 24), rest = total % 24;
  if (!days) return `${rest} jam`;
  return rest ? `${days} hari ${rest} jam` : `${days} hari`;
}

// Satu sel CSV: diberi tanda kutip bila perlu. Teks yang diawali = + - @ (atau tab/enter) diberi tanda petik
// di depan supaya tidak dijalankan sebagai rumus saat dibuka di Excel/Spreadsheet (CSV injection).
export function selCsv(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

// Seluruh isi file CSV (pemisah koma, baris CRLF, diawali BOM agar huruf terbaca benar di Excel)
export function buatCsv(header: string[], rows: (string | number | null | undefined)[][]): string {
  return "﻿" + [header, ...rows].map((row) => row.map(selCsv).join(",")).join("\r\n") + "\r\n";
}
