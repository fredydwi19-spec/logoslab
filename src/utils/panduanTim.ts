// Panduan langkah demi langkah untuk tim (tahap 12). Ditampilkan di /dashboard/panduan sesuai peran yang login.
// Nama tombol ditulis sama persis dengan yang tampil di dashboard masing-masing.
export type PeranTim = "PEMBUAT_GAME" | "PEMBUAT_MATERI" | "PAKAR" | "KETUA_TIM";
export type LangkahPanduan = { judul: string; isi: string[] };
export type PanduanPeran = { peran: PeranTim; label: string; ringkas: string; langkah: LangkahPanduan[]; tips: string[] };

const ALUR = "Draf → Pakar meninjau → Ketua Tim menyetujui → Terbit di Logos World";

export const PANDUAN_TIM: Record<PeranTim, PanduanPeran> = {
  PEMBUAT_GAME: {
    peran: "PEMBUAT_GAME",
    label: "Pembuat Soal",
    ringkas: `Kamu mengisi paket soal yang ditugaskan Ketua Tim. Alurnya: ${ALUR}.`,
    langkah: [
      { judul: "Buka paket yang ditugaskan", isi: ["Buka menu Paket Dikerjakan, lalu klik paket berstatus Draf.", "Baca tema, bentuk soal (Quiz, Fill the Blank, TTS, atau Word Search), dan catatan dari Ketua Tim di bagian atas."] },
      { judul: "Tulis soal", isi: ["Klik Tambah butir soal baru, lalu isi pertanyaan, jawaban, dan ayat rujukannya.", "Soal tersimpan otomatis beberapa detik setelah kamu berhenti mengetik. Perhatikan tanda simpan di pojok atas.", "Ikuti Pedoman Soal di samping editor: satu jawaban benar, bahasa sederhana, dan ayat yang bisa dicek."] },
      { judul: "Atau impor dari CSV", isi: ["Klik CSV Template untuk mengunduh contoh, isi di Excel atau Google Sheets, simpan sebagai CSV.", "Klik Import CSV. Periksa daftar pratinjau dulu; baris yang dilewati ditandai oranye beserta alasannya."] },
      { judul: "Coba mainkan", isi: ["Klik Preview untuk melihat soal persis seperti yang dimainkan pemain di gedung Logos World."] },
      { judul: "Kirim ke Pakar", isi: ["Klik KIRIM KE PAKAR. Setelah dikirim, paket tidak bisa diubah sampai ada catatan revisi.", "Kamu mendapat notifikasi saat Pakar atau Ketua Tim memberi keputusan."] },
      { judul: "Kerjakan revisi", isi: ["Kalau statusnya Revisi, baca catatan revisi di bagian atas paket, perbaiki soalnya, lalu kirim lagi.", "Kirim ulang selalu kembali ke Pakar dulu, termasuk revisi dari Ketua Tim."] },
    ],
    tips: ["Pakai Diskusi Proyek untuk bertanya kepada Pakar atau Ketua Tim tentang paket ini.", "Paket yang sudah terbit bisa dilihat di menu Paket Terbit."],
  },
  PEMBUAT_MATERI: {
    peran: "PEMBUAT_MATERI",
    label: "Pembuat Materi",
    ringkas: `Kamu menulis materi bacaan untuk Rumah Ibadat di Logos World. Alurnya: ${ALUR}.`,
    langkah: [
      { judul: "Buka materi yang ditugaskan", isi: ["Buka menu Proyek Saya, lalu klik materi berstatus Draf.", "Baca judul dan catatan dari Ketua Tim."] },
      { judul: "Tulis sub-bab", isi: ["Klik + TAMBAH SUB-BAB, isi judul sub-bab dan isinya. Tulis ayat rujukan di dalam teks.", "Tulisan tersimpan otomatis beberapa detik setelah kamu berhenti mengetik."] },
      { judul: "Lengkapi glosarium", isi: ["Klik + TAMBAH ISTILAH untuk kata yang mungkin asing bagi pembaca, lalu isi artinya.", "Baris yang dibiarkan kosong tidak ikut disimpan."] },
      { judul: "Periksa tampilan", isi: ["Klik Preview untuk membaca materi seperti yang dilihat pemain."] },
      { judul: "Kirim ke Pakar", isi: ["Klik KIRIM KE PAKAR. Minimal satu sub-bab harus berisi teks.", "Setelah dikirim, materi tidak bisa diubah sampai ada catatan revisi."] },
      { judul: "Kerjakan revisi", isi: ["Kalau statusnya Revisi, baca catatan revisi, perbaiki, lalu kirim lagi. Kirim ulang kembali ke Pakar dulu."] },
    ],
    tips: ["Pakai Diskusi Proyek untuk bertanya kepada Pakar atau Ketua Tim.", "Materi yang terbit muncul di Rumah Ibadat dan di menu Materi Belajar pemain."],
  },
  PAKAR: {
    peran: "PAKAR",
    label: "Pakar",
    ringkas: "Kamu memeriksa kebenaran isi paket soal dan materi sebelum diteruskan ke Ketua Tim.",
    langkah: [
      { judul: "Lihat kiriman yang menunggu", isi: ["Buka menu Proyek Dikerjakan. Kiriman yang menunggu tinjauanmu punya tombol REVIEW.", "Kamu juga mendapat notifikasi setiap ada kiriman baru."] },
      { judul: "Periksa isinya", isi: ["Klik REVIEW. Cek setiap soal: jawabannya benar, ayatnya tepat, dan bahasanya mudah dipahami.", "Klik Preview untuk mencoba soal atau membaca materi seperti pemain."] },
      { judul: "Beri keputusan", isi: ["Kalau sudah benar, klik VERIFIKASI & SETUJUI. Paket diteruskan ke Ketua Tim.", "Kalau perlu diperbaiki, tulis catatan yang jelas (soal nomor berapa dan apa yang salah), lalu klik MINTA REVISI. Catatan wajib diisi."] },
      { judul: "Tinjau ulang", isi: ["Paket yang sudah direvisi kembali kepadamu. Periksa apakah catatanmu sudah dikerjakan."] },
    ],
    tips: ["Di Diskusi Proyek, pesan penting bisa dijadikan catatan revisi dengan tombol Jadikan Catatan Revisi.", "Kamu hanya bisa meninjau paket yang ditugaskan kepadamu."],
  },
  KETUA_TIM: {
    peran: "KETUA_TIM",
    label: "Ketua Tim",
    ringkas: `Kamu membagi tugas, memberi keputusan akhir, dan menjaga isi Logos World. Alurnya: ${ALUR}.`,
    langkah: [
      { judul: "Bagi tugas", isi: ["Buka menu Paket & Materi, lalu klik Penugasan Paket Soal Baru atau Penugasan Materi Baru.", "Pilih tema, bentuk soal, Pembuat, dan Pakar. Pembuat dan Pakar mendapat notifikasi."] },
      { judul: "Beri keputusan akhir", isi: ["Paket yang sudah disetujui Pakar menunggu di Paket & Materi dengan tombol REVIEW AKHIR. Buka, lalu klik Preview untuk memeriksa.", "Klik SETUJUI & PUBLISH untuk menerbitkan: soal masuk Bank Soal dan langsung dimainkan di gedung Logos World; materi tampil di Rumah Ibadat.", "Atau tulis catatan lalu klik MINTA REVISI. Revisi kembali ke Pembuat, lalu ke Pakar lagi."] },
      { judul: "Tarik kalau ada kesalahan", isi: ["Pada paket yang sudah terbit, klik Tarik dan tulis alasannya. Soalnya keluar dari Bank Soal dan paket kembali menjadi Draf."] },
      { judul: "Pantau masukan", isi: ["Buka menu Masukan untuk laporan bug dan saran dari pemain dan tim.", "Buka Laporan Obrolan untuk pesan yang dilaporkan pemain."] },
    ],
    tips: ["Daftar periksa di atas dihitung otomatis dari data saat ini. Muat ulang halaman setelah ada perubahan."],
  },
};

export function panduanUntuk(role: string): PanduanPeran | null {
  return Object.hasOwn(PANDUAN_TIM, role) ? PANDUAN_TIM[role as PeranTim] : null;
}
