// Screenshot Buku Panduan (23 Des 2026). Daftar foto ini dipakai dua tempat:
//   - halaman /dashboard/panduan menampilkan foto di bab-nya, dengan penanda bernomor dan keterangannya;
//   - perintah `bun run panduan:foto` (src/alat/fotoPanduan.ts) memotret ulang semua foto memakai data contoh.
// File gambar ada di public/assets/panduan/<id>.webp; ukuran dan letak penanda (persen dari lebar/tinggi gambar) ditulis
// perintah itu ke public/assets/panduan/foto.json, jadi penanda selalu pas walau tampilan berubah setelah foto ulang.
import dataFoto from "../../public/assets/panduan/foto.json";

export type FotoPanduan = {
  id: string;
  bab: string;
  /** Keterangan di bawah foto, juga teks alternatif gambar. */
  judul: string;
  /** Penjelasan setiap penanda, berurutan ①②③… (urutannya sama dengan selector di fotoPanduan.ts). */
  penanda: string[];
};

export const FOTO_PANDUAN: FotoPanduan[] = [
  { id: "dashboard-pembuat-soal", bab: "pembuat-soal", judul: "Dashboard Pembuat Soal: daftar paket yang ditugaskan kepadamu.", penanda: ["Status paket saat ini", "Kanvas Rancangan paket", "KERJAKAN untuk membuka editor paket"] },
  { id: "editor-quiz", bab: "pembuat-soal", judul: "Editor Paket Soal Quiz (contoh berisi dua soal).", penanda: ["Pita Menulis bersama", "Kotak Pedoman Soal memeriksa isi paket", "Tambah butir soal baru", "KIRIM KE PAKAR setelah semua siap"] },
  { id: "materi-editor", bab: "pembuat-materi", judul: "Editor materi: sub-bab dan glosarium.", penanda: ["Judul dan isi sub-bab", "+ TAMBAH SUB-BAB", "+ TAMBAH ISTILAH untuk glosarium", "KIRIM KE PAKAR"] },
  { id: "pakar-review", bab: "pakar", judul: "Halaman tinjauan Pakar.", penanda: ["PREVIEW SOAL untuk mencoba isi paket", "Catatan untuk Pembuat (wajib bila minta revisi)", "MINTA REVISI atau VERIFIKASI & SETUJUI"] },
  { id: "ketua-penugasan", bab: "ketua", judul: "Jendela Penugasan Paket Soal Baru.", penanda: ["Judul paket (tema)", "Tempat paket: kota dan gedung", "Pembuat Soal dan Pakar", "Deadline (dasar jadwal mundur)"] },
  { id: "ketua-review-akhir", bab: "ketua", judul: "Review akhir Ketua Tim untuk paket yang sudah disetujui Pakar.", penanda: ["Status paket", "PREVIEW SOAL untuk memeriksa", "MINTA REVISI atau SETUJUI & PUBLISH"] },
  { id: "kanvas", bab: "kanvas", judul: "Kanvas Rancangan paket yang rancangannya sudah disetujui (tampilan Pembuat utama).", penanda: ["Status rancangan", "Jadwal mundur dari tenggat", "Bagian Alkitab", "Ambil slot kosong, lalu tulis drafnya"] },
  { id: "menulis-bersama", bab: "menulis-bersama", judul: "Pita Menulis bersama dan soal yang sedang ditulis rekan.", penanda: ["Anggota tim yang sedang membuka paket", "Soal ini sedang ditulis rekan, jadi dikunci sementara"] },
  { id: "uji-main-laporan", bab: "uji-main", judul: "Laporan Uji Main Bersama.", penanda: ["Ringkasan sesi uji", "Label soal yang perlu dicek", "Sebaran pilihan jawaban tim", "Catatan tim untuk soal ini"] },
  { id: "kanvas-keahlian", bab: "penugasan-cerdas", judul: "Saran penulis dan tabel Keahlian tim di Kanvas (tampilan Ketua Tim).", penanda: ["Saran penulis untuk bagian ini, beserta alasannya", "Keahlian tim per kelompok kitab"] },
  { id: "acara-mingguan", bab: "acara-mingguan", judul: "Mengubah Acara Mingguan dan memilih paketnya (Ketua Tim).", penanda: ["Nama, tema, minggu, dan gedung acara", "Paket terbit yang dipakai acara"] },
];

export type DataFoto = { lebar: number; tinggi: number; penanda: { x: number; y: number }[]; diperbarui: string };
const DATA = dataFoto as Record<string, DataFoto>;

/** Foto untuk satu bab, hanya yang file dan datanya sudah dibuat perintah foto ulang. */
export function fotoUntukBab(bab: string): (FotoPanduan & { data: DataFoto })[] {
  return FOTO_PANDUAN.filter((f) => f.bab === bab && Object.hasOwn(DATA, f.id)).map((f) => ({ ...f, data: DATA[f.id]! }));
}

export function dataFotoPanduan(): Record<string, DataFoto> {
  return DATA;
}
