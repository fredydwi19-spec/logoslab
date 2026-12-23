// Buku Panduan tim (tahap 12, diperluas 23 Des 2026): /dashboard/panduan, untuk Pembuat Soal, Pembuat Materi, Pakar,
// dan Ketua Tim. Semua bab bisa dibaca semua peran; bab peran yang login ditandai "Peranmu" dan disarankan lebih dulu.
// Nama tombol dan menu ditulis sama persis dengan yang tampil di layar. Teks **tebal** ditandai dengan dua bintang.
// Halaman lain menautkan ke bab tertentu lewat /dashboard/panduan#<id bab> (tombol "?" dari tombolPanduan()).
import { GEDUNG_LIST, NAMA_BENTUK } from "./tempatPaket";

export type PeranTim = "PEMBUAT_GAME" | "PEMBUAT_MATERI" | "PAKAR" | "KETUA_TIM";
export type LangkahPanduan = { judul: string; isi: string[] };
export type PanduanPeran = { peran: PeranTim; label: string; ringkas: string; langkah: LangkahPanduan[]; tips: string[] };

const ALUR = "Draf → Pakar meninjau → Ketua Tim menyetujui → Terbit di Logos World";

// ---------- Langkah kerja per peran ----------
export const PANDUAN_TIM: Record<PeranTim, PanduanPeran> = {
  PEMBUAT_GAME: {
    peran: "PEMBUAT_GAME",
    label: "Pembuat Soal",
    ringkas: `Kamu mengisi paket soal yang ditugaskan Ketua Tim, sendiri atau bersama rekan. Alurnya: ${ALUR}.`,
    langkah: [
      { judul: "Buka paket yang ditugaskan", isi: ["Buka menu **Paket Dikerjakan**, lalu klik paket berstatus **Draf**.", "Baca tema, bentuk soal (Quiz, Fill the Blank, TTS, atau Word Search), tenggat, dan catatan dari Ketua Tim di bagian atas."] },
      { judul: "Rancang dulu di Kanvas (dianjurkan)", isi: ["Klik ikon **Kanvas Rancangan** di daftar paket. Susun bagian Alkitab dan slot soal, lalu klik **Ajukan rancangan**.", "Setelah Pakar atau Ketua menyetujui, kamu dan rekan mengambil slot dan menulis drafnya. Lihat bab Kanvas Rancangan."] },
      { judul: "Tulis soal di editor", isi: ["Quiz dan Fill the Blank: klik **Tambah butir soal baru**, isi pertanyaan, jawaban, dan ayat rujukan. Soal tersimpan otomatis.", "TTS dan Word Search: isi daftar soal atau kata, lalu klik **SIMPAN KE CLOUD**. Kotak huruf disusun otomatis.", "Ikuti kotak **Pedoman Soal** di samping editor. Bila ada rekan, kalian bisa menulis bersamaan (lihat bab Menulis Bersama)."] },
      { judul: "Atau impor dari CSV", isi: ["Klik **CSV Template** untuk mengunduh contoh, isi di Excel atau Google Sheets, simpan sebagai CSV.", "Klik **Import CSV**. Periksa daftar pratinjau dulu; baris yang dilewati ditandai oranye beserta alasannya."] },
      { judul: "Coba mainkan", isi: ["Klik **Preview** untuk melihat soal seperti yang dimainkan pemain.", "Untuk Quiz, ajak tim mencoba bersama lewat tombol **Uji main** di pita atas editor (lihat bab Uji Main Bersama)."] },
      { judul: "Kirim ke Pakar", isi: ["Klik **KIRIM KE PAKAR** di bawah editor. TTS dan Word Search harus disimpan dulu.", "Setelah dikirim, paket tidak bisa diubah sampai ada catatan revisi. Kamu mendapat notifikasi saat Pakar atau Ketua Tim memberi keputusan.", "Hanya Pembuat utama yang mengirim; rekan tidak melihat tombol ini."] },
      { judul: "Kerjakan revisi", isi: ["Kalau statusnya **Revisi dari Pakar** atau **Revisi dari Ketua**, baca catatan revisi di bagian atas paket, perbaiki, lalu kirim lagi.", "Kirim ulang selalu kembali ke Pakar dulu, termasuk revisi dari Ketua Tim."] },
    ],
    tips: ["Pakai **Diskusi Proyek** untuk bertanya kepada Pakar atau Ketua Tim tentang paket ini.", "Paket yang sudah terbit bisa dilihat di menu **Paket Terbit**.", "Paket tempat kamu diundang sebagai rekan muncul di kartu **Paket sebagai rekan** di dashboard; paket yang minta bantuan muncul di kartu **Paket butuh bantuan**."],
  },
  PEMBUAT_MATERI: {
    peran: "PEMBUAT_MATERI",
    label: "Pembuat Materi",
    ringkas: `Kamu menulis materi bacaan untuk Rumah Ibadat di Logos World. Alurnya: ${ALUR}.`,
    langkah: [
      { judul: "Buka materi yang ditugaskan", isi: ["Buka menu **Proyek Saya**, lalu klik materi berstatus **Draf**.", "Baca judul dan catatan dari Ketua Tim."] },
      { judul: "Tulis sub-bab", isi: ["Klik **+ TAMBAH SUB-BAB**, isi judul sub-bab dan isinya. Tulis ayat rujukan di dalam teks.", "Tulisan tersimpan otomatis beberapa detik setelah kamu berhenti mengetik."] },
      { judul: "Lengkapi glosarium", isi: ["Klik **+ TAMBAH ISTILAH** untuk kata yang mungkin asing bagi pembaca, lalu isi artinya.", "Baris yang dibiarkan kosong tidak ikut disimpan."] },
      { judul: "Periksa tampilan", isi: ["Klik **Preview** untuk membaca materi seperti yang dilihat pemain."] },
      { judul: "Kirim ke Pakar", isi: ["Klik **KIRIM KE PAKAR**. Minimal satu sub-bab harus berisi teks.", "Setelah dikirim, materi tidak bisa diubah sampai ada catatan revisi."] },
      { judul: "Kerjakan revisi", isi: ["Kalau statusnya **Revisi dari Pakar** atau **Revisi dari Ketua**, baca catatan revisi, perbaiki, lalu kirim lagi. Kirim ulang kembali ke Pakar dulu."] },
    ],
    tips: ["Pakai **Diskusi Proyek** untuk bertanya kepada Pakar atau Ketua Tim.", "Materi yang terbit muncul di Rumah Ibadat (Logos World) dan di menu **Materi Belajar** pemain.", "Materi yang belum terbit hanya bisa dibuka kamu, Pakar materi itu, dan Ketua Tim.", "Langkah di atas untuk jenis materi **Materi Teks Manual (Sub-Bab + Glosarium)**. Untuk jenis Teks (PDF/PPT/Gambar) atau Video, unggah filenya di kotak **Pilih file atau tarik ke sini**."],
  },
  PAKAR: {
    peran: "PAKAR",
    label: "Pakar",
    ringkas: "Kamu memeriksa kebenaran isi paket soal dan materi sebelum diteruskan ke Ketua Tim, dan menyetujui rancangan paket di Kanvas.",
    langkah: [
      { judul: "Lihat kiriman yang menunggu", isi: ["Buka menu **Proyek Dikerjakan**. Kiriman yang menunggu tinjauanmu punya tombol **REVIEW**.", "Kamu juga mendapat notifikasi setiap ada kiriman baru atau rancangan yang diajukan."] },
      { judul: "Setujui rancangan di Kanvas", isi: ["Bila Pembuat mengajukan rancangan, buka ikon **Kanvas Rancangan** di daftar paket.", "Periksa bagian Alkitab dan slot soalnya, lalu klik **Setujui rancangan**, atau tulis catatan dan klik **Perlu diubah**."] },
      { judul: "Periksa isinya", isi: ["Klik **REVIEW**. Cek setiap soal: jawabannya benar, ayatnya tepat, dan bahasanya mudah dipahami.", "Klik **Preview** untuk mencoba soal atau membaca materi seperti pemain. Untuk Quiz, kamu juga bisa ikut **Uji Main Bersama**."] },
      { judul: "Beri keputusan", isi: ["Kalau sudah benar, klik **VERIFIKASI & SETUJUI**. Paket diteruskan ke Ketua Tim.", "Kalau perlu diperbaiki, tulis catatan yang jelas (soal nomor berapa dan apa yang salah), lalu klik **MINTA REVISI**. Catatan wajib diisi."] },
      { judul: "Tinjau ulang", isi: ["Paket yang sudah direvisi kembali kepadamu. Periksa apakah catatanmu sudah dikerjakan."] },
    ],
    tips: ["Di Diskusi Proyek, pesan penting bisa dijadikan catatan revisi dengan tombol **Jadikan Catatan Revisi**.", "Kamu hanya bisa meninjau paket yang ditugaskan kepadamu.", "Bila tinjauanmu melewati batas jadwal, kamu mendapat pemberitahuan pengingat (lihat bab Penugasan Cerdas)."],
  },
  KETUA_TIM: {
    peran: "KETUA_TIM",
    label: "Ketua Tim",
    ringkas: `Kamu membagi tugas, memberi keputusan akhir, dan menjaga isi Logos World. Alurnya: ${ALUR}.`,
    langkah: [
      { judul: "Bagi tugas", isi: ["Buka menu **Paket & Materi**, lalu klik **+ TUGASKAN PAKET SOAL** atau **+ TUGASKAN MATERI**.", "Isi tema, bentuk soal, **Tempat Paket** (kota dan gedung), Pembuat, Pakar, dan tenggat. Tenggat dipakai untuk jadwal mundur.", "Pembuat dan Pakar mendapat notifikasi. Di Kanvas Rancangan kamu bisa melihat **Keahlian tim** dan saran penulis."] },
      { judul: "Pantau jadwal dan minta bantuan", isi: ["Kanvas setiap paket menampilkan **Jadwal mundur**. Kamu mendapat pemberitahuan bila sebuah paket tertinggal.", "Bila paket mendesak, klik **Butuh bantuan** di Kanvas agar Pembuat Soal lain bisa mengambil slot kosong."] },
      { judul: "Beri keputusan akhir", isi: ["Paket yang sudah disetujui Pakar menunggu di **Paket & Materi** dengan tombol **REVIEW AKHIR**. Buka, lalu klik **Preview** untuk memeriksa.", "Klik **SETUJUI & PUBLISH** untuk menerbitkan: soal masuk Bank Soal dan langsung dimainkan di gedung Logos World; materi tampil di Rumah Ibadat.", "Atau tulis catatan lalu klik **MINTA REVISI**. Revisi kembali ke Pembuat, lalu ke Pakar lagi."] },
      { judul: "Tarik kalau ada kesalahan", isi: ["Pada paket yang sudah terbit, klik **Tarik** dan tulis alasannya. Soalnya keluar dari Bank Soal dan paket kembali menjadi **Draf**."] },
      { judul: "Buat Acara Mingguan", isi: ["Buka menu **Acara Mingguan** untuk membuat acara satu minggu di satu gedung (lihat bab Acara Mingguan)."] },
      { judul: "Pantau masukan", isi: ["Buka menu **Masukan** untuk laporan bug dan saran dari pemain dan tim.", "Buka **Laporan Obrolan** untuk pesan yang dilaporkan pemain."] },
    ],
    tips: ["Ketua Tim melihat kartu pemeriksaan sebelum uji coba di bagian atas Buku Panduan ini. Kartu itu dihitung otomatis dari data saat ini; muat ulang halaman setelah ada perubahan.", "Tempat paket (kota dan gedung) bisa diubah kapan saja lewat tombol **Tempat** di daftar paket, juga setelah terbit."],
  },
};

export function panduanUntuk(role: string): PanduanPeran | null {
  return Object.hasOwn(PANDUAN_TIM, role) ? PANDUAN_TIM[role as PeranTim] : null;
}

// ---------- Buku Panduan: bab-bab ----------
export type BlokPanduan =
  | { jenis: "teks"; isi: string }
  | { jenis: "alur"; judul?: string; butir: { ikon: string; judul: string; isi: string }[] }
  | { jenis: "langkah"; judul?: string; butir: LangkahPanduan[] }
  | { jenis: "poin"; judul?: string; butir: string[] }
  | { jenis: "tabel"; judul?: string; kolom: string[]; baris: string[][] }
  | { jenis: "catatan"; isi: string }
  | { jenis: "tanya"; butir: { t: string; j: string }[] };

export type KelompokBab = "Mulai di sini" | "Langkah per peran" | "Studio Paket" | "Logos World" | "Bantuan";
export type BabPanduan = { id: string; kelompok: KelompokBab; judul: string; ikon: string; ringkas: string; peran?: PeranTim; blok: BlokPanduan[] };

const babPeran = (peran: PeranTim, id: string, ikon: string): BabPanduan => {
  const p = PANDUAN_TIM[peran];
  return {
    id, kelompok: "Langkah per peran", judul: p.label, ikon, ringkas: p.ringkas, peran,
    blok: [{ jenis: "langkah", butir: p.langkah }, { jenis: "poin", judul: "Tips", butir: p.tips }],
  };
};

const daftarGedung = (di: "yerusalem" | "sekitar") => GEDUNG_LIST.filter((g) => g.di === di).map((g) => [g.nama, NAMA_BENTUK[g.bentuk] ?? g.bentuk]);

export const BUKU_PANDUAN: BabPanduan[] = [
  {
    id: "gambaran", kelompok: "Mulai di sini", judul: "Gambaran besar", ikon: "bi-map",
    ringkas: "Logos LAB adalah dapur tim: di sini soal dan materi disusun, diperiksa, lalu diterbitkan ke Logos World, dunia 3D tempat mahasiswa bermain dan belajar.",
    blok: [
      {
        jenis: "alur", judul: "Perjalanan sebuah Paket Soal", butir: [
          { ikon: "bi-person-plus", judul: "1. Ketua Tim menugaskan", isi: "Tema, bentuk soal, tempat (kota dan gedung), Pembuat Soal, Pakar, dan tenggat." },
          { ikon: "bi-diagram-3", judul: "2. Rancangan (pilihan)", isi: "Pembuat menyusun bagian Alkitab dan slot soal di Kanvas Rancangan; Pakar atau Ketua menyetujui." },
          { ikon: "bi-pencil-square", judul: "3. Menulis", isi: "Pembuat Soal dan rekan menulis soal di editor, mengikuti Pedoman Soal, lalu menguji main bersama." },
          { ikon: "bi-search", judul: "4. Pakar memeriksa", isi: "Pakar memeriksa kebenaran isi: menyetujui atau meminta revisi dengan catatan." },
          { ikon: "bi-patch-check", judul: "5. Ketua menerbitkan", isi: "Ketua Tim memberi keputusan akhir: SETUJUI & PUBLISH atau MINTA REVISI." },
          { ikon: "bi-buildings", judul: "6. Dimainkan", isi: "Soal masuk Bank Soal dan langsung dimainkan di gedung Logos World. Pemain mendapat XP." },
        ],
      },
      { jenis: "teks", isi: "Materi bacaan berjalan dengan alur yang sama (Pembuat Materi → Pakar → Ketua Tim), lalu tampil di Rumah Ibadat dan di menu **Materi Belajar** pemain." },
      {
        jenis: "tabel", judul: "Siapa mengerjakan apa", kolom: ["Peran", "Tugas utama", "Menu utama"], baris: [
          ["Ketua Tim", "Membagi tugas, review akhir dan menerbitkan, membuat Acara Mingguan, menjaga masukan dan obrolan", "Paket & Materi, Acara Mingguan, Laporan Obrolan, Masukan, Bank Soal"],
          ["Pembuat Soal", "Menulis Paket Soal (Quiz, Fill the Blank, TTS, Word Search), sendiri atau bersama rekan", "Paket Dikerjakan, Paket Terbit, Bank Soal"],
          ["Pembuat Materi", "Menulis materi bacaan untuk Rumah Ibadat", "Proyek Saya"],
          ["Pakar", "Memeriksa kebenaran isi dan menyetujui rancangan", "Proyek Dikerjakan, Proyek Terbit"],
          ["Pemain (mahasiswa)", "Bermain dan belajar di Logos World", "Pencapaian Saya, Jurnal Saya, Gedung Permainan, Materi Belajar, Arena Duel"],
        ],
      },
      { jenis: "catatan", isi: "Setiap pengguna hanya bisa melihat dan mengubah yang menjadi tugasnya. Paket yang belum terbit hanya terbuka untuk timnya (Pembuat, rekan, Pakar paket itu, dan Ketua Tim)." },
    ],
  },
  babPeran("PEMBUAT_GAME", "pembuat-soal", "bi-ui-checks"),
  babPeran("PEMBUAT_MATERI", "pembuat-materi", "bi-book"),
  babPeran("PAKAR", "pakar", "bi-clipboard-check"),
  babPeran("KETUA_TIM", "ketua", "bi-person-badge"),
  {
    id: "kanvas", kelompok: "Studio Paket", judul: "Kanvas Rancangan", ikon: "bi-diagram-3",
    ringkas: "Papan untuk merancang kerangka paket sebelum menulis: bagian Alkitab mana yang diangkat dan soal apa saja yang dibutuhkan. Bisa dipakai untuk semua bentuk soal.",
    blok: [
      {
        jenis: "langkah", judul: "Cara memakai", butir: [
          { judul: "Buka Kanvas", isi: ["Klik ikon **Kanvas Rancangan** di daftar paket (Ketua, Pembuat Soal, atau Pakar), atau tombol **Kanvas** di pita editor."] },
          { judul: "Susun kerangka", isi: ["Pembuat utama atau Ketua mengisi **Tambah bagian Alkitab**: kitab, pasal, dan judul (paling banyak 12 bagian).", "Di setiap bagian, tambahkan slot soal: tingkat (MUDAH, SEDANG, SULIT; Quiz juga BONUS) dan fokusnya, misalnya \"tokoh: Ananias\" (paling banyak 40 slot)."] },
          { judul: "Ajukan", isi: ["Klik **Ajukan rancangan**. Pakar paket (atau Ketua bila belum ada Pakar) mendapat pemberitahuan.", "Peninjau memilih **Setujui rancangan** atau **Perlu diubah** dengan catatan. Selama ditinjau, kerangka terkunci."] },
          { judul: "Bagi dan tulis", isi: ["Setelah disetujui, Pembuat utama dan rekan menekan **Ambil** pada slot, lalu **Tulis draf** (soal, jawaban, rujukan ayat). Satu slot hanya bisa diambil satu orang.", "Pembuat utama menyalin draf ke editor paket, lalu menekan **Sudah di editor**. Slot yang tidak jadi dikerjakan bisa di-**Lepas**."] },
          { judul: "Ubah lagi bila perlu", isi: ["Pembuat utama atau Ketua bisa menekan **Buka kembali untuk diubah**. Rancangan perlu diajukan dan disetujui lagi."] },
        ],
      },
      {
        jenis: "poin", judul: "Bagian lain di Kanvas", butir: [
          "**Rekan paket**: Ketua atau Pembuat utama mengundang Pembuat Soal lain. Rekan bisa mengambil slot, menulis di editor, ikut diskusi, dan uji main, tetapi tidak mengirim paket ke Pakar.",
          "**Peta Cakupan Alkitab**: kotak per pasal Perjanjian Baru. Makin gelap = makin banyak soal di Bank Soal; garis oranye = pasal yang sedang direncanakan. Klik pasal untuk mengisi formulir bagian baru. Pakai ini untuk mencari pasal yang belum punya soal.",
          "**Progres menulis**: jumlah slot kosong, sedang ditulis, draf siap, dan sudah di editor.",
          "Draf seorang rekan hanya terlihat oleh penulisnya, Pembuat utama, Pakar, dan Ketua. Kanvas dimuat ulang otomatis setiap 15 detik.",
        ],
      },
    ],
  },
  {
    id: "menulis-bersama", kelompok: "Studio Paket", judul: "Menulis Bersama", ikon: "bi-people",
    ringkas: "Pembuat utama dan rekan bisa membuka editor paket yang sama pada waktu yang sama tanpa saling menimpa.",
    blok: [
      {
        jenis: "poin", butir: [
          "Pita **Menulis bersama** di atas editor menunjukkan siapa saja yang sedang membuka paket dan soal nomor berapa yang sedang mereka tulis.",
          "Soal yang sedang ditulis orang lain diberi tanda **Sedang ditulis** disertai namanya dan tidak bisa kamu ubah sampai ia pindah soal.",
          "Quiz dan Fill the Blank: setiap soal disimpan sendiri-sendiri, dan perubahan orang lain muncul di layarmu dalam beberapa detik.",
          "TTS dan Word Search: satu daftar disimpan sekaligus. Bila orang lain menyimpan lebih dulu, daftarmu digabung dengan daftarnya; periksa hasilnya lalu tekan **SIMPAN KE CLOUD** lagi.",
          "Hanya Pembuat utama yang bisa menekan **KIRIM KE PAKAR**.",
        ],
      },
      { jenis: "catatan", isi: "Rekan ditambahkan lewat Kanvas Rancangan (bagian Rekan paket), atau otomatis ketika seorang Pembuat Soal mengambil slot pada paket yang sedang \"Butuh bantuan\"." },
    ],
  },
  {
    id: "uji-main", kelompok: "Studio Paket", judul: "Uji Main Bersama", ikon: "bi-clipboard2-check",
    ringkas: "Tim memainkan soal draf Quiz bersama di Menara Pantau, menandai soal yang janggal, lalu membaca laporan per soal.",
    blok: [
      {
        jenis: "langkah", butir: [
          { judul: "Buka ruang uji", isi: ["Klik **Uji main** di pita atas editor Quiz, atau **Uji main & laporan** di Kanvas, lalu **Mulai uji main bersama**.", "Anggota tim lain (Pembuat, rekan, Pakar, Ketua) mendapat pemberitahuan berisi kode ruang. Orang di luar tim tidak bisa masuk."] },
          { judul: "Main bersama", isi: ["Tuan rumah menekan **Mulai Uji Main**. Semua soal draf dimainkan berurutan, pilihan A–D sama dengan di editor, tanpa bot, dan nyawa tidak berkurang.", "Uji main tidak menambah XP dan tidak memengaruhi statistik Bank Soal. Paket perlu 3 sampai 30 soal."] },
          { judul: "Tandai soal yang janggal", isi: ["Tekan **Tandai soal**, tulis catatan singkat (3–300 huruf), lalu kirim. Catatan bisa untuk soal yang sedang atau sudah keluar."] },
          { judul: "Baca laporan", isi: ["Setelah selesai, klik **Lihat Laporan Uji Main**. Per soal tampil: berapa orang memilih tiap pilihan, persen benar, rata-rata waktu, dan catatan tim.", "Centang **Hanya soal yang perlu dicek** untuk melihat soal berlabel saja. Perbaiki soalnya di editor paket."] },
        ],
      },
      {
        jenis: "tabel", judul: "Arti label di laporan (muncul bila pemain 2 orang atau lebih)", kolom: ["Label", "Artinya"], baris: [
          ["Banyak yang salah", "50% pemain atau kurang menjawab benar. Periksa kunci, bahasa, atau tingkat soalnya."],
          ["Terlalu mudah?", "Semua benar dengan rata-rata di bawah 4 detik. Mungkin cocok dijadikan MUDAH atau dibuat lebih menantang."],
          ["Pengecoh kuat", "Satu pilihan salah dipilih 40% pemain atau lebih. Pastikan pilihan itu memang salah."],
          ["Banyak yang kehabisan waktu", "40% pemain atau lebih tidak memilih. Soal mungkin terlalu panjang."],
        ],
      },
    ],
  },
  {
    id: "penugasan-cerdas", kelompok: "Studio Paket", judul: "Penugasan Cerdas", ikon: "bi-stars",
    ringkas: "Bantuan otomatis di Kanvas: saran penulis berdasarkan data, jadwal mundur dari tenggat, dan mode \"Butuh bantuan\".",
    blok: [
      {
        jenis: "poin", judul: "Saran penulis dan Keahlian tim", butir: [
          "Setiap bagian Alkitab di Kanvas punya **Saran penulis** (terlihat oleh Ketua dan Pembuat utama). Kitabnya digolongkan ke Injil, Kisah Para Rasul, Surat Paulus, Surat umum, atau Wahyu.",
          "Yang disarankan lebih dulu: Pembuat Soal yang paling banyak punya soal kelompok itu di paket yang lolos Pakar, dan yang paketnya jarang direvisi. Bila sama kuat, yang sedang luang didahulukan. Alasannya selalu ditulis.",
          "Tombol **Undang** mengundang orang itu sebagai rekan untuk bagian tersebut.",
          "Ketua Tim juga melihat tabel **Keahlian tim**: jumlah soal setiap Pembuat Soal per kelompok kitab, dan kolom **Tugas** (0 = sedang luang).",
          "Bila belum ada data (belum ada paket Pembuat Soal yang lolos Pakar), yang paling luang yang disarankan.",
        ],
      },
      {
        jenis: "tabel", judul: "Jadwal mundur", kolom: ["Tahap", "Batas (dari rentang mulai → tenggat)"], baris: [
          ["Rancangan disetujui (hanya bila Kanvas dipakai)", "20%"],
          ["Soal ditulis & dikirim ke Pakar", "60%"],
          ["Tinjauan Pakar selesai", "85%"],
          ["Tinjauan Ketua & terbit", "Tenggat paket"],
        ],
      },
      { jenis: "teks", isi: "Contoh: paket dibuat 1 Desember dengan tenggat 11 Desember. Batas rancangan 3 Desember, penulisan 7 Desember, tinjauan Pakar 9 Desember, terbit 11 Desember. Tahap yang lewat batas ditandai merah. Pemegang tahap itu dan Ketua Tim mendapat **satu** pemberitahuan pengingat; setelah revisi, tahap yang sama bisa diingatkan lagi." },
      {
        jenis: "poin", judul: "Mode \"Butuh bantuan\"", butir: [
          "Ketua Tim menekan **Butuh bantuan** di Kanvas, setelah rancangan disetujui dan masih ada slot kosong.",
          "Semua Pembuat Soal lain mendapat pemberitahuan dan kartu **Paket butuh bantuan** di dashboard. Mereka bisa membuka Kanvas sebagai relawan, hanya untuk mengambil slot kosong.",
          "Siapa pun yang mengambil slot otomatis menjadi rekan paket, dan Pembuat utama diberi tahu.",
          "Ketua menutupnya dengan **Tutup permintaan bantuan**. **Buka kembali untuk diubah** juga menutupnya.",
        ],
      },
    ],
  },
  {
    id: "pedoman-soal", kelompok: "Studio Paket", judul: "Bentuk soal & Pedoman Soal", ikon: "bi-list-check",
    ringkas: "Setiap paket berisi satu bentuk soal. Editor memeriksa Pedoman Soal; paket tidak bisa dikirim bila aturan wajibnya belum dipenuhi.",
    blok: [
      {
        jenis: "tabel", kolom: ["Bentuk soal", "Isi satu paket", "Hal penting"], baris: [
          ["Quiz", "Pertanyaan pilihan ganda A–D (tingkat MUDAH, SEDANG, SULIT, BONUS)", "Satu jawaban benar; penjelasan dengan rujukan ayat. Bisa dimainkan per tema bila minimal 3 soal; satu ronde penuh memakai 10 soal."],
          ["Fill the Blank", "Kalimat dengan kata rumpang", "Setiap kata rumpang punya penjelasan, sebaiknya dengan rujukan ayat."],
          ["TTS (Teka-Teki Silang)", "3–20 petunjuk dengan jawaban satu kata (3–12 huruf)", "Petunjuk paling panjang 120 huruf; penjelasan wajib (tampil di Kamus Kata pemain). Kotak disusun otomatis."],
          ["Word Search", "8–12 kata (3–12 huruf)", "Penjelasan sebaiknya menyebut rujukan ayat. Grid disusun otomatis."],
        ],
      },
      { jenis: "catatan", isi: "Kotak **Pedoman Soal** di samping editor menampilkan hal yang wajib diperbaiki (merah) dan saran (oranye). Server memeriksa aturan yang sama saat paket dikirim." },
    ],
  },
  {
    id: "logos-world", kelompok: "Logos World", judul: "Logos World (sisi pemain)", ikon: "bi-buildings",
    ringkas: "Dunia 3D bertema Yerusalem zaman Alkitab dan lima kota sekitarnya. Soal yang terbit dimainkan di gedung-gedung di sini, jadi beginilah pemain bertemu soal buatan tim.",
    blok: [
      { jenis: "tabel", judul: "Gedung di Kota Yerusalem", kolom: ["Gedung", "Bentuk soal"], baris: daftarGedung("yerusalem") },
      { jenis: "tabel", judul: "Gedung di setiap kota sekitar (Betania, Betfage, Betlehem, Emaus, Yerikho)", kolom: ["Gedung", "Bentuk soal"], baris: daftarGedung("sekitar") },
      { jenis: "teks", isi: "Ketua Tim memilih **Tempat Paket** untuk setiap paket: kota, dan bila perlu satu gedung tertentu. Tanpa pilihan gedung, paket dipakai di semua gedung bentuk soal itu di kota tersebut. Di kota sekitar hanya ada Quiz dan TTS." },
      {
        jenis: "poin", judul: "Yang membuat pemain kembali", butir: [
          "**XP**: didapat dari permainan, Jurnal, Arena Duel, misi harian, Acara Mingguan, dan Koleksi Gulungan. Ada leaderboard mingguan dan juara mingguan setiap Senin.",
          "**Hari beruntun**: bertambah bila pemain bermain setiap hari. Setiap kelipatan 7 hari, pemain mendapat 1 **hari libur** (paling banyak 2) yang menjaga streak saat bolos sehari.",
          "**Misi harian**: tiga tugas yang sama untuk semua pemain, berganti pukul 00.00 WITA.",
          "**Koleksi Gulungan**: 24 potongan ayat tersebar di Yerusalem dan kota sekitar; gulungan lengkap memberi XP.",
          "**Arena Duel** dan **Menara Pantau**: bermain bersama atau saling menantang dengan soal Quiz.",
        ],
      },
      { jenis: "catatan", isi: "Pemain tidak pernah menerima kunci jawaban sebelum menjawab. Jawaban pemain dicatat per soal, dan Pembuat Soal bisa melihat **Soal Saya di Bank Soal** di dashboard." },
    ],
  },
  {
    id: "acara-mingguan", kelompok: "Logos World", judul: "Acara Mingguan", ikon: "bi-calendar-event",
    ringkas: "Satu acara setiap minggu (Senin 00.00 sampai Minggu 23.59 WITA) di satu gedung permainan, dengan bonus XP untuk pemain.",
    blok: [
      {
        jenis: "langkah", butir: [
          { judul: "Ketua membuat acara", isi: ["Buka menu **Acara Mingguan**, isi nama, tema, minggu, gedung, dan catatan untuk tim, pilih paket terbit untuk gedung itu (paling banyak 6), lalu klik **Buat acara**.", "Minggu dan gedung terkunci setelah acara dimulai; acara yang belum dimulai bisa dihapus dengan **Hapus acara**."] },
          { judul: "Tim menyiapkan paket", isi: ["Pembuat Soal dan Pakar mendapat pemberitahuan, dan dashboard mereka menampilkan kartu **Acara Mingguan Logos World** beserta catatan kebutuhan paketnya."] },
          { judul: "Pemain bermain", isi: ["Pemain melihat tombol acara oranye di Logos World. Setiap paket acara yang diselesaikan memberi +50 XP sekali, dan semua paket selesai memberi lencana acara."] },
        ],
      },
      { jenis: "catatan", isi: "Agar paket siap tepat waktu untuk sebuah acara, isi tenggat paket sebelum minggu acara dimulai. Jadwal mundur di Kanvas akan menghitung batas tiap tahapnya." },
    ],
  },
  {
    id: "istilah", kelompok: "Bantuan", judul: "Kamus istilah & status", ikon: "bi-journal-bookmark",
    ringkas: "Arti status yang tampil di daftar paket dan istilah yang sering dipakai.",
    blok: [
      {
        jenis: "tabel", judul: "Status paket dan materi", kolom: ["Status", "Artinya", "Yang bisa bertindak"], baris: [
          ["Draf", "Sedang ditulis (juga setelah ditarik dari publikasi)", "Pembuat (dan rekan)"],
          ["Ditinjau Pakar", "Sudah dikirim, menunggu pemeriksaan Pakar", "Pakar"],
          ["Revisi dari Pakar", "Pakar meminta perbaikan; baca catatan revisinya", "Pembuat"],
          ["Disetujui Pakar", "Disetujui Pakar, menunggu keputusan akhir", "Ketua Tim"],
          ["Ditinjau Ketua", "Sedang ditinjau Ketua Tim", "Ketua Tim"],
          ["Revisi dari Ketua", "Ketua meminta perbaikan; setelah diperbaiki kembali ke Pakar", "Pembuat"],
          ["Terbit", "Soal di Bank Soal dan dimainkan di Logos World", "Ketua Tim (bisa Tarik)"],
          ["Tidak terbit", "Status lama untuk paket yang pernah diturunkan; kini Tarik mengembalikan paket ke Draf", "Ketua Tim"],
        ],
      },
      {
        jenis: "tabel", judul: "Istilah", kolom: ["Istilah", "Artinya"], baris: [
          ["Paket Soal", "Satu tema dengan satu bentuk soal, dikerjakan satu Pembuat utama"],
          ["Pembuat utama", "Pembuat Soal yang ditugaskan Ketua; satu-satunya yang mengirim paket ke Pakar"],
          ["Rekan", "Pembuat Soal lain yang ikut menulis di paket"],
          ["Bank Soal", "Kumpulan soal dari paket yang sudah terbit; sumber soal semua gedung"],
          ["Slot", "Satu soal yang direncanakan di Kanvas (tingkat + fokus)"],
          ["Tempat Paket", "Kota dan gedung tempat paket dimainkan"],
          ["Tenggat", "Tanggal paket seharusnya terbit; dasar jadwal mundur"],
          ["Tarik", "Menurunkan paket terbit; soalnya keluar dari Bank Soal dan paket kembali menjadi Draf"],
          ["Logos World", "Dunia 3D tempat pemain bermain (dulu Kota Logos)"],
          ["Menara Pantau", "Gedung permainan Quiz bersama (dulu Tangga Yakub); juga tempat Uji Main Bersama"],
        ],
      },
    ],
  },
  {
    id: "tanya-jawab", kelompok: "Bantuan", judul: "Tanya jawab", ikon: "bi-question-circle",
    ringkas: "Jawaban untuk masalah yang sering ditemui.",
    blok: [
      {
        jenis: "tanya", butir: [
          { t: "Kenapa saya tidak bisa mengubah soal?", j: "Paket hanya bisa diubah saat berstatus Draf, Revisi dari Pakar, atau Revisi dari Ketua. Bila paket sedang ditinjau atau sudah terbit, editor terkunci. Bila ada tanda \"Sedang ditulis [nama]\", tunggu rekanmu pindah soal." },
          { t: "Kenapa tombol KIRIM KE PAKAR tidak muncul?", j: "Tombol hanya untuk Pembuat utama, dan hanya saat paket bisa diubah. Rekan tidak melihat tombol ini. Untuk TTS dan Word Search, simpan dulu dengan SIMPAN KE CLOUD." },
          { t: "Paket ditolak saat dikirim, kenapa?", j: "Biasanya karena Pedoman Soal belum terpenuhi (misalnya jumlah soal atau penjelasan kosong) atau paket belum punya Pakar. Pesan penolakan menyebut soal mana yang perlu diperbaiki." },
          { t: "Kenapa Kanvas tidak bisa dibuka?", j: "Kanvas hanya untuk tim paket itu: Ketua, Pembuat utama, Pakar, dan rekan. Pembuat Soal lain hanya bisa masuk saat paket sedang \"Butuh bantuan\"." },
          { t: "Kenapa saran penulis menulis \"belum ada data\"?", j: "Saran dihitung dari paket Pembuat Soal yang sudah lolos Pakar. Selama belum ada, yang paling luang yang disarankan." },
          { t: "Kenapa Uji main tidak tersedia untuk paket saya?", j: "Uji Main Bersama hanya untuk paket Quiz dengan 3 sampai 30 soal." },
          { t: "Soal saya sudah terbit tapi belum terlihat di gedung?", j: "Periksa Tempat Paket: paket hanya dimainkan di kota dan gedung yang dipilih Ketua. Daftar paket gedung juga diperbarui berkala; coba muat ulang Logos World." },
          { t: "Saya menemukan masalah atau punya usul.", j: "Klik ikon megafon (Masukan) di bagian atas halaman. Laporan masuk ke Ketua Tim." },
        ],
      },
    ],
  },
];

/** Bab yang disarankan dibaca lebih dulu oleh sebuah peran. */
export function babUntukPeran(role: string): string {
  return BUKU_PANDUAN.find((b) => b.peran === role)?.id ?? "gambaran";
}
