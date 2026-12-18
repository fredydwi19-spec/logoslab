import { GarisHias } from "../components/OrnamenAlkitab";
import { MainLayout } from "../layouts/MainLayout";

// Halaman Kebijakan Privasi (/privasi, tahap 13). Isi tetap (bukan dari pengguna), jadi tidak perlu escape.
// Bila isi berubah, perbarui TANGGAL_BERLAKU; persetujuan pemain dicatat di users.privacy_accepted_at.
export const TANGGAL_BERLAKU = "18 Desember 2026";

const bagian = (judul: string, isi: string) => `
        <section class="bg-white rounded-2xl border border-primary-soft p-5 md:p-7 shadow-sm">
          <h2 class="text-lg md:text-xl font-black text-primary mb-3">${judul}</h2>
          <div class="text-slate-700 leading-relaxed space-y-3 text-[15px]">${isi}</div>
        </section>`;

const daftar = (butir: string[]) => `<ul class="list-disc pl-5 space-y-1.5 m-0">${butir.map((b) => `<li>${b}</li>`).join("")}</ul>`;

export const KebijakanPrivasiPage = ({ loggedIn }: { loggedIn: boolean }) => MainLayout({
  title: "Kebijakan Privasi — Logos LAB",
  children: `
    <header class="bg-white border-b border-primary-soft">
      <div class="max-w-3xl mx-auto px-5 py-3 flex items-center justify-between gap-3">
        <a href="/" class="flex items-center gap-2 font-black text-primary text-lg"><img src="/public/assets/logo.png" alt="" class="h-8 w-8">Logos LAB</a>
        <a href="${loggedIn ? "/profile" : "/"}" class="text-sm font-bold text-primary hover:text-accent">${loggedIn ? "Pengaturan Profil" : "Kembali ke beranda"} <i class="bi bi-arrow-right"></i></a>
      </div>
    </header>
    <section class="latar-sorot text-white">
      <div class="max-w-3xl mx-auto px-5 py-10 md:py-14">
        <p class="text-xs font-black uppercase tracking-widest text-highlight m-0">Data pribadi</p>
        <h1 class="text-3xl md:text-4xl font-black mt-2 mb-2">Kebijakan Privasi</h1>
        <div class="mb-3">${GarisHias("w-40 h-3")}</div>
        <p class="text-white/80 m-0">Berlaku sejak ${TANGGAL_BERLAKU}. Halaman ini menjelaskan data apa yang kami simpan saat kamu memakai Logos LAB, untuk apa, siapa yang bisa melihatnya, dan bagaimana kamu bisa mengunduh atau menghapusnya, sesuai Undang-Undang No. 27 Tahun 2022 tentang Pelindungan Data Pribadi.</p>
      </div>
    </section>
    <main class="max-w-3xl mx-auto px-5 py-8 md:py-10 space-y-5">
      ${bagian("1. Data yang kami simpan", daftar([
        "<b>Akun:</b> nama tampilan, email, nama pengguna, password (disimpan teracak dengan bcrypt, tidak bisa dibaca siapa pun), dan foto profil bila kamu mengunggahnya atau masuk dengan Google.",
        "<b>Kegiatan belajar:</b> hasil permainan di gedung Logos World, jawaban per soal, XP, hari beruntun, misi harian, lencana, duel, kata di Kamus Kata, dan kemajuan membaca materi.",
        "<b>Tulisanmu:</b> jurnal refleksi, masukan atau laporan bug yang kamu kirim, dan laporan pesan obrolan.",
        "<b>Obrolan di Logos World:</b> pesan obrolan tampil langsung kepada pemain lain di kota. 20 pesan terakhir disimpan sementara di memori server (untuk pemain yang baru datang) dan hilang saat server dijalankan ulang; pesan tidak disimpan di database, kecuali pesan yang dilaporkan pemain lain (disimpan untuk ditinjau Ketua Tim).",
        "Kami <b>tidak</b> meminta nomor telepon, alamat, tanggal lahir, atau data keuangan.",
      ]))}
      ${bagian("2. Untuk apa data dipakai", daftar([
        "Menjalankan akunmu: masuk, menyimpan skor, XP, misi, dan kemajuanmu.",
        "Menampilkan papan peringkat dan juara mingguan (hanya nama tampilan dan XP).",
        "Mengirim email verifikasi pendaftaran dan tautan untuk membuat password baru bila kamu lupa password.",
        "Memperbaiki soal dan materi: tim melihat statistik jawaban per soal untuk mengetahui soal yang terlalu sulit atau keliru.",
        "Penelitian pembelajaran oleh tim Logos LAB: data jawaban diunduh dengan <b>nama pemain diganti kode</b>, sehingga tidak bisa dikenali.",
      ]))}
      ${bagian("3. Siapa yang bisa melihat", daftar([
        "<b>Pemain lain</b> hanya melihat nama tampilan, tokoh, dan XP-mu (di kota, papan peringkat, dan duel). Email tidak pernah ditampilkan kepada pemain lain.",
        "<b>Jurnal refleksi</b> bersifat pribadi: hanya kamu yang bisa membacanya.",
        "<b>Tim Logos LAB</b> (Ketua Tim, Pembuat Soal, Pembuat Materi, Pakar) melihat statistik permainan untuk memperbaiki konten. Ketua Tim membaca masukan dan laporan obrolan yang dikirim kepadanya.",
        "Data tidak dijual dan tidak dibagikan kepada pihak lain untuk iklan.",
      ]))}
      ${bagian("4. Layanan pihak lain", daftar([
        "<b>Google</b>, bila kamu memilih masuk dengan akun Google (kami menerima nama, email, dan foto profil Google-mu).",
        "<b>Layanan email</b> untuk mengirim email verifikasi dan tautan lupa password.",
        "<b>Google Gemini</b> memproses pesan yang dikirim kepada asisten Logos AI (dipakai tim saat menyusun soal dan materi). Jangan menuliskan data pribadi di pesan kepada Logos AI.",
        "Tampilan situs memuat huruf, ikon, dan pustaka dari penyedia umum (Google Fonts, jsDelivr, Tailwind) yang menerima alamat IP browsermu seperti saat membuka situs lain.",
      ]))}
      ${bagian("5. Hak kamu", `
        ${daftar([
          "<b>Melihat dan mengunduh data:</b> buka <b>Pengaturan Profil → Data &amp; Privasi → Unduh data saya</b>. Kamu mendapat satu file berisi seluruh data akunmu.",
          "<b>Memperbaiki data:</b> nama tampilan dan foto profil bisa diubah di Pengaturan Profil.",
          "<b>Menghapus akun:</b> buka <b>Pengaturan Profil → Data &amp; Privasi → Hapus akun</b>. Akun dan seluruh datanya (skor, XP, jurnal, duel, masukan) dihapus permanen dan tidak bisa dikembalikan. Akun tim (Pembuat, Pakar, Ketua) dihapus lewat Ketua Tim karena terkait paket soal dan materi.",
          "<b>Menarik persetujuan:</b> sama dengan menghapus akun, karena akun tidak bisa dipakai tanpa menyimpan data di atas.",
        ])}
        <p class="m-0">Untuk pertanyaan lain tentang data pribadimu, kirim pesan lewat tombol <b>Masukan</b> (ikon megafon) setelah masuk akun, atau hubungi Ketua Tim Logos LAB.</p>`)}
      ${bagian("6. Berapa lama data disimpan", `<p class="m-0">Data disimpan selama akunmu aktif. Saat akun dihapus, datanya ikut dihapus dari database. Salinan cadangan server ikut terhapus saat cadangan lama diganti.</p>`)}
      ${bagian("7. Keamanan", `<p class="m-0">Password disimpan teracak, sesi masuk memakai cookie yang tidak bisa dibaca skrip halaman, dan setiap halaman memeriksa hak akses di server. Tidak ada sistem yang benar-benar kebal; bila terjadi kebocoran data, kami akan memberi tahu pengguna yang terdampak.</p>`)}
      ${bagian("8. Perubahan kebijakan", `<p class="m-0">Bila kebijakan ini berubah, tanggal berlaku di atas diperbarui dan perubahan penting diumumkan di situs.</p>`)}
    </main>
    <footer class="bg-primary-dark text-blue-200/70 text-xs text-center py-6">© 2026 Logos LAB · Faith Meets Technology</footer>`,
});
