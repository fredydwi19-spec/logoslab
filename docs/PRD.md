# Product Requirements Document (PRD)

> Diisi berdasarkan kode website per 29 Oktober 2026 (branch `main`) dan draf konsep "Website Logos Lab.pdf".
> Setiap fitur yang selesai dikerjakan dicatat sebagai satu commit di GitHub dengan judul fitur tersebut (lihat `AGENTS.md` bagian 10). Daftar fitur di bawah diperbarui di commit yang sama.
> Teks bertanda **[perlu diisi]** belum bisa diketahui dari kode dan harus diputuskan oleh pemilik proyek.

## 01 Gambaran Produk
- **Nama aplikasi:** Logos LAB
- **Tagline:** "Pengetahuan Alkitab & Berpikir Kritis"
- **Deskripsi:** Ruang belajar Alkitab berbasis web untuk generasi muda, lewat game dan materi yang interaktif. Konten diproduksi oleh tim (ketua, pembuat game, pembuat materi, pakar) melalui alur review di dalam website, lalu dipublikasikan untuk dimainkan dan dipelajari pengguna. Bedanya dengan cara lama: belajar tidak lagi lewat teks panjang yang kaku, tetapi lewat aktivitas yang seru dan terukur.
- **Jenis aplikasi:** gabungan keduanya: halaman publik (landing page, bermain game) dan aplikasi internal yang perlu login (dashboard tim dan dashboard pengguna).
- **Bahasa tampilan:** Bahasa Indonesia

## 02 Masalah
- Literasi Alkitab di kalangan generasi muda rendah.
- Metode pembelajaran formal terasa kaku, membosankan, dan sulit dipahami.
- Belum ada wadah tempat pakar, guru, dan mahasiswa bisa bersama-sama menyusun, meninjau, dan menerbitkan konten belajar Alkitab yang akurat secara teologis.

## 03 Tujuan
Pada awal semester genap 2027 (sekitar Februari 2027), 10 game dan materi terbit lewat alur review tim, 100 mahasiswa terdaftar sebagai Pengguna, dan 30 pengguna aktif menyelesaikan minimal satu game atau materi per minggu.

## 04 Pengguna dan Hak Akses
| Peran | Siapa orangnya | Boleh melakukan |
|-------|----------------|-----------------|
| Ketua Tim (`KETUA_TIM`) | koordinator tim konten | membuat proyek dan menugaskan pembuat & pakar; mengubah info proyek selama masih DRAFT; review akhir; publish dan tarik dari publikasi (tombol "Tarik", alasan wajib, proyek kembali menjadi Draf untuk diperbaiki); mengelola Bank Soal; melihat dashboard KPI tim |
| Pembuat Game (`PEMBUAT_GAME`) | mahasiswa/kontributor | mengisi soal dan isi game pada proyek miliknya selama DRAFT atau REVISI; mengirim proyek untuk direview; mengelola Bank Soal |
| Pembuat Materi (`PEMBUAT_MATERI`) | mahasiswa/kontributor/guru | menyusun materi (section teks, glosarium, lampiran PDF maks. 20 MB, PPT maks. 30 MB, gambar maks. 5 MB, video MP4/WebM maks. 100 MB; file disimpan di server, bukan di database) pada proyek miliknya; mengirim untuk direview |
| Pakar (`PAKAR`) | dosen/ahli teologi | meninjau proyek yang ditugaskan kepadanya; menyetujui (ACCEPT) atau meminta revisi beserta feedback |
| Pengguna (`USER`) | siswa/anak muda yang mendaftar | memilih minat, bermain game, membaca materi, mengikuti duel kuis, menulis jurnal refleksi, melihat progres dan pencapaian |
| Pengunjung umum | tanpa login | melihat landing page; membuka game dan materi yang sudah terbit (hasil tidak tersimpan) |

## 05 Fitur Inti (Versi 1 — sudah dibuat)
- **Login & pendaftaran:** daftar dengan email + verifikasi lewat email, atau login dengan Google (semua peran).
- **Manajemen proyek berstatus:** proyek game/materi bergerak dari DRAFT → review Pakar → review Ketua → PUBLISHED, dengan riwayat review dan notifikasi otomatis (Ketua, Pembuat, Pakar). Hanya Pembuat dan Pakar yang ditugaskan di proyek itu yang bisa mengirim atau mereview. Revisi yang diminta Ketua kembali diperiksa Pakar sebelum ke Ketua lagi (10 Des 2026), jadi tidak ada isi yang terbit tanpa dicek Pakar. Proyek tanpa Pakar tidak bisa dikirim.
- **Diskusi Proyek:** komentar per proyek atau per soal, bisa diubah menjadi tugas lalu ditandai selesai. Hanya Ketua serta Pembuat dan Pakar yang ditugaskan di proyek itu yang bisa membuka dan menulis. "Jadikan Catatan Revisi" hanya untuk Pakar dan Ketua. Ketik `@LogosAI` di awal pesan untuk jawaban AI.
- **Halaman depan untuk mahasiswa:** urutan bagian: ajakan bermain ("Coba Main Sekarang" langsung membuka game terbaru tanpa daftar, karena Level 1 bisa dimainkan tanpa login; "Daftar Gratis" untuk menyimpan skor/XP), Cara bermain (3 langkah), Game yang bisa kamu mainkan (maks. 6 game terbit terbaru, tombol "Coba Main" langsung ke `/play/:id`; kartu menampilkan jumlah soal, jumlah level jika lebih dari 1, dan berapa kali dimainkan; kartu di tengah saat game masih sedikit), Materi pembelajaran (hanya materi terbit asli; bagian disembunyikan jika belum ada), statistik, lalu penjelasan pemeriksaan konten oleh Pakar. Pemain yang sudah login diarahkan "Lanjutkan Bermain" ke Jelajah Game; akun tim ke dashboard masing-masing.
- **Quiz lebih seru (10 Des 2026):** penanda jawaban benar beruntun yang makin menonjol (pop-up "Luar biasa!" mulai 5, pemberitahuan saat streak terputus), efek saat menjawab, efek suara yang bisa dimatikan, dan bilah kemajuan "5/30" di HP.
- **Tampilan layar Quiz bertema Alkitab (10 Des 2026):** soal tampil di balon pikiran di samping ilustrasi Alkitab terbuka bercahaya, kotak waktu di kiri atas, tombol jawaban bertumpuk, dan rel nomor soal di tepi kanan (tablet/desktop). Semua fitur Quiz/Fill the Blank tetap ada. Tidak ada tombol "soal sebelumnya" karena jawaban yang sudah dikirim bersifat final.
- **Urutan soal acak (10 Des 2026):** setiap kali level Quiz atau Fill the Blank dimulai (termasuk main ulang), urutan soal diacak, sehingga pemain tidak bisa sekadar menghafal urutan jawaban. Urutan pilihan A–D pada Quiz juga diacak, jadi jawaban yang benar bisa berada di huruf mana saja. Isi soal, isi pilihan, dan skor tidak berubah. Catatan untuk Pembuat: hindari pilihan yang bergantung posisi seperti "Semua jawaban di atas benar" atau "A dan B benar", serta pembahasan yang menyebut huruf ("jawaban C"), karena posisinya akan berpindah.
- **Tangga Yakub, Tahap 1 (10 Des 2026):** mode main baru untuk setiap Quiz yang sudah terbit (tombol "Main Tangga Yakub" di layar "Siap?" Quiz, alamat `/play/:id/tangga`, wajib login). Soal tampil seperti biasa; pemain menjawab dengan berjalan dan melompat ke kotak A–D di lantai menara. Di 5 detik terakhir huruf di kotak bertukar tempat. Saat waktu habis, kotak lain runtuh: pemain di kotak benar naik satu lantai, yang salah (atau tidak di kotak mana pun, atau jatuh ke celah) kehilangan 1 dari 3 nyawa dan tetap di lantai yang sama. Kotak makin kecil di lantai yang lebih tinggi. Menara setinggi 10 lantai (atau sejumlah soal jika kurang dari 10); permainan selesai begitu ada yang sampai puncak, dan yang sampai di ronde yang sama menjadi juara bersama. Tahap 1: pemain melawan 9 bot bernama tokoh Alkitab (Daniel, Rut, Yusuf, …) dengan tingkat kepintaran berbeda. Skor Tangga Yakub tidak disimpan sebagai skor Quiz dan tidak menambah XP. Kendali: tombol panah/spasi di komputer, tombol layar di HP.
- **Kota Logos, Tahap A (10 Des 2026):** dunia 3D bertema Alkitab di alamat `/kota` (tautan "Jelajahi Kota Logos" di beranda), terbuka untuk semua orang. Pemain berjalan dengan tokoh 3D dari alun-alun kota (sumur dan papan "Kota Logos") ke empat wilayah: Betlehem, Nazaret, Danau Galilea, dan Yerusalem. Setiap game dan materi yang sudah terbit menjadi satu gedung (dibagi bergantian ke empat wilayah); warna tenda dan atap menandai jenis game. Tempat kosong diisi rumah "Segera hadir" yang tidak bisa dimasuki. Saat pemain berdiri di depan pintu muncul tombol "Masuk" (atau tombol E) yang membuka halaman game/materi seperti biasa; aturan levelnya tidak berubah. Di utara alun-alun ada Menara Tangga Yakub untuk memilih Quiz yang ingin dimainkan dalam mode Tangga Yakub. Ada juga "Daftar Gedung" untuk langsung masuk atau diantar ke gedung tanpa berjalan. Setelah keluar dari gedung, pemain kembali ke posisi terakhirnya di kota. Kendali: WASD/panah, Shift lari, Spasi lompat, geser mouse untuk memutar kamera (touchpad laptop: klik lalu geser untuk memutar, geser dua jari ke kiri-kanan untuk memutar, ke atas-bawah untuk menaikkan/menurunkan kamera, cubit untuk zoom; roda mouse tetap untuk zoom; ditambahkan 14 Des 2026); di HP joystick layar dan tombol Lompat. Pilihan grafik Ringan/Bagus (HP otomatis Ringan). Tahap A hanya untuk satu pemain.
- **Kota Logos, Tahap B (10 Des 2026):** penanda kemajuan untuk pemain yang login. Papan nama gedung menampilkan kemajuan ("1/3 level lulus", "40% dibaca", "Belum dimainkan", atau "Selesai") dengan batang kemajuan; gedung yang selesai diberi bintang emas berputar di atas atapnya. Di atas layar ada ringkasan "Gedung selesai x/y". Daftar Gedung dan kartu Masuk ikut menampilkan kemajuan. Game dihitung selesai jika semua level yang terbit sudah lulus, materi jika sudah ditandai selesai. Tamu melihat jumlah level dan tautan "Masuk agar kemajuanmu tercatat". Kendali HP: kamera pelan-pelan berputar ke belakang tokoh saat memakai joystick, pemain berhenti saat Daftar Gedung atau Menara terbuka, HP bergetar singkat saat sampai di pintu, dan joystick serta tombol lebih kecil saat HP dimiringkan.
- **Kota Logos, Tahap C bagian 1 (10 Des 2026):** kota bersama. Pemain yang login terlihat oleh semua pengunjung Kota Logos sebagai tokoh berwarna dengan nama tampilannya, dan gerakannya terlihat langsung. Di atas layar tampil "x pemain di kota". Tamu bisa melihat pemain lain tetapi tidak ikut tampil. Satu akun hanya satu tokoh: jika kota dibuka di tab lain, tab lama berhenti tersambung.
- **Tangga Yakub, Tahap 2 / Kota Logos Tahap C bagian 2 (10 Des 2026):** ruang main bersama. Di layar awal Tangga Yakub ada tombol "Buat Ruang" (memakai level yang dipilih; hanya level yang sudah terbuka untuk pembuat ruang) dan kolom "Kode Ruang" untuk bergabung. Ruang punya kode 5 huruf/angka dan alamat `/tangga/<kode>` yang bisa dibagikan; kolom kode juga ada di Menara Tangga Yakub di Kota Logos. Semua wajib login. Satu ruang maksimal 10 pemain; saat tuan rumah menekan "Mulai Mendaki", kursi kosong diisi bot sampai 10. Semua pemain mendapat soal, waktu, dan pertukaran huruf yang sama; tiap pemain melihat lantainya sendiri bersama pemain lain di lantai itu. Server yang menilai: saat waktu habis, kotak tempat tiap pemain berdiri menjadi jawabannya. Pemain yang kehabisan nyawa tetap bisa menonton. Permainan selesai saat ada yang sampai puncak, semua pemain manusia kehabisan nyawa, atau soal habis; setelah itu semua kembali ke ruang tunggu dan bisa main lagi. Orang lain tidak bisa bergabung saat permainan berjalan, tetapi pemain yang tersambung ulang (misalnya muat ulang halaman) kembali ke kursinya. Jika tuan rumah keluar, tuan rumah pindah ke pemain berikutnya. Skor tidak disimpan dan tidak menambah XP. Ruang hilang jika server dijalankan ulang, dan ditutup otomatis setelah 3 jam.
- **Obrolan di Kota Logos dan ruang Tangga Yakub (10 Des 2026):** tombol "Obrolan" di Kota Logos (atau tombol T di keyboard) membuka panel pesan; pesan juga muncul sebagai balon kata di atas tokoh pengirim selama beberapa detik. Di ruang Tangga Yakub, obrolan ada di ruang tunggu dan, saat bermain, lewat tombol obrolan di kanan atas (pesan baru tampil sebentar di pojok arena dan sebagai balon di atas tokoh; ada penanda jumlah pesan belum dibaca). Ada pesan cepat sekali ketuk ("Halo semua!", "Ayo mulai!", "Semangat!", "Hampir saja!", "Selamat!", "Tuhan memberkati"). Hanya pemain yang login yang bisa menulis; tamu di Kota bisa membaca. Aturan: maksimal 120 huruf per pesan, jeda minimal 1,2 detik dan maksimal 5 pesan per 15 detik, tautan diganti "[tautan]", dan kata kasar disensor otomatis (bintang). Pengunjung yang baru datang melihat 20 pesan terakhir (Kota: 30 menit terakhir; ruang: selama ruang ada). Pesan hanya disimpan di memori server dan hilang saat server dijalankan ulang.
- **Laporkan & sembunyikan pemain di obrolan (14 Des 2026):** di obrolan Kota Logos dan ruang Tangga Yakub, setiap pesan pemain lain punya tombol ⋯ dengan pilihan **Laporkan** (pilih alasan: kata kasar/tidak sopan, mengganggu/spam, lainnya) dan **Sembunyikan [nama]**. Laporan hanya untuk pemain yang login; pesan sendiri tidak bisa dilaporkan, satu pesan hanya bisa dilaporkan sekali oleh orang yang sama, dan maksimal 5 laporan per 10 menit. Laporan berisi pesan yang dilaporkan dan hingga 5 pesan sebelumnya; Ketua Tim mendapat notifikasi dan meninjaunya di menu baru **Laporan Obrolan** (tab Baru/Selesai/Diabaikan/Semua, tombol "Tandai selesai", "Abaikan", atau "Buka lagi"; tampil juga berapa kali pemain itu sudah dilaporkan). Sembunyikan berlaku di perangkat itu saja (juga untuk tamu), untuk Kota dan Tangga sekaligus: pesan dan balon kata pemain itu tidak tampil lagi; tautan "Tampilkan lagi" mengembalikannya. Tindak lanjut ditentukan Ketua (lihat larangan mengobrol di bawah).
- **Larangan mengobrol (14 Des 2026):** di halaman Laporan Obrolan, setiap laporan punya tombol "Larang mengobrol" 1 hari, 7 hari, atau Selamanya (dengan konfirmasi). Larangan dari sebuah laporan otomatis menandai laporan itu selesai. Pemain yang dilarang tetap bisa bermain di Kota Logos dan Tangga Yakub, tetapi kolom tulis dan pesan cepatnya dimatikan dengan keterangan sampai kapan; pesan yang dikirim tidak diteruskan server. Pemain mendapat notifikasi saat dilarang dan saat larangan dicabut, dan yang sedang tersambung langsung melihat perubahannya. Di atas daftar laporan ada bagian "Sedang dilarang mengobrol" berisi nama, batas waktu, siapa yang melarang, dan tombol "Cabut larangan". Ketua Tim tidak bisa dilarang. Riwayat larangan disimpan.
- **Kota Logos menjadi Yerusalem zaman Alkitab (14 Des 2026):** dunia 3D diubah dari empat wilayah bentuk sederhana menjadi satu kota Yerusalem semi-realistis. Ada Bait Allah di bagian utara (pelataran bertiang, ruang kudus berhias emas, mezbah dengan api), tembok kota bermenara dengan tiga gerbang (Gerbang Timur, Gerbang Air, Gerbang Lembah), pasar di alun-alun (lapak, peti buah, tempayan, gerobak, sumur), dan empat kawasan: Kolam Betesda (kolam bertiang), Pasar Domba (kandang domba), Kota Daud (Kolam Siloam), dan Kota Atas. Di luar tembok ada Bukit Zaitun/Getsemani dengan pohon zaitun dan Padang Gembala. Gedung game/materi menjadi rumah batu kapur beratap datar dengan pintu kayu dan tenda kain berwarna sesuai jenis game; rumah warga lain mengisi kota. Menara Tangga Yakub tetap ada (pindah ke dekat Bait Allah). Tokoh pemain dan warga memakai jubah, selempang, ikat pinggang, dan kain penutup kepala zaman itu (pria berjanggut). Kota diramaikan warga yang berjalan (perempuan membawa kendi di kepala, seorang menuntun keledai), pedagang, imam berjubah putih, gembala, dan domba. Papan nama tempat menyebut lokasi dan ayat terkait. Semua model dan tekstur memakai aset berlisensi CC0 (bebas dipakai) yang disimpan di server sendiri; daftar sumbernya di `public/assets/kota/SUMBER.md`. Unduhan pertama sekitar 4 MB (sesudahnya dari cache browser). Pilihan grafik Ringan mengurangi jumlah rumah dan warga.
- **Bicara dengan warga Kota Logos (14 Des 2026):** 17 warga Yerusalem bisa diajak bicara: 10 warga yang berjalan, 4 pedagang pasar, 2 imam di Bait Allah, dan gembala di padang (mode grafik Ringan: lebih sedikit). Saat pemain mendekat, kartu di bawah layar menampilkan nama dan pekerjaan warga dengan tombol "Bicara" (atau E). Warga berhenti dan menoleh ke pemain, lalu bercerita singkat tentang kisah Alkitab yang berkaitan dengan tempat atau pekerjaannya (2–3 kalimat, ditampilkan satu per satu dengan tombol "Lanjut"/E), diakhiri ayat rujukannya. Di akhir percakapan warga menyarankan satu rumah game/materi terdekat yang belum selesai, dengan tombol "Antar" dan "Masuk". Bisa dipakai tamu maupun pemain yang login; tidak ada data yang disimpan. Esc atau tombol × menutup percakapan. Teks percakapan ada di `public/js/kota-warga.js` dan sebaiknya diperiksa Pakar.
- **Ajakan daftar di layar hasil (10 Des 2026):** pengunjung yang selesai bermain tanpa login melihat tombol "Daftar gratis" dan "Masuk"; jendela login/daftar di halaman depan terbuka otomatis, dan setelah login pengguna kembali ke game yang tadi dimainkan. Tombol "Masuk / Daftar" di halaman main, materi, dan duel kini juga berfungsi (sebelumnya tidak melakukan apa-apa).
- **Contoh soal di halaman depan (10 Des 2026):** di samping ajakan bermain (di HP: di bawah tombol) tampil kartu "Coba 1 soal" berisi satu soal acak dari Level 1 Quiz terbit terbaru. Pengunjung memilih jawaban, langsung melihat benar/salah dan penjelasannya, lalu tombol "Main lengkap · N soal" ke `/play/:id`. Kartu tidak tampil jika belum ada Quiz terbit.
- **Statistik halaman depan:** "Pemain Terdaftar" (jumlah akun USER), "Total Permainan" (log permainan dari game yang masih ada), dan "Game Paling Sering Dimainkan" (persentase permainan per jenis game). Semua angka diambil langsung dari database tanpa angka tambahan atau angka karangan.
- **Katalog Jelajah Game (`/dashboard/games`, pemain):** kartu bersampul (gambar sampul proyek, atau sampul berwarna dengan ikon khas tiap jenis game), jumlah level dan soal, progres pemain ("1 dari 2 level lulus"), label "Belum dimainkan" / "Selesai", dan tombol "Mainkan" / "Lanjutkan" / "Main Lagi". Game yang sedang dimainkan tampil paling depan. Kotak cari dan tombol filter per jenis game serta "Sedang Dimainkan". Tombol Duel hanya untuk Quiz.
- **Quiz yang lebih hidup (pemutar `/play`):**
  - Quiz & Fill the Blank: layar "Siap?" (jumlah soal, waktu per soal, nilai lulus, tombol Mulai) lalu hitung mundur 3-2-1 sebelum soal pertama. Skor terlihat juga di HP dengan animasi "+poin". Soal dan pilihan lebih besar. Di HP, tombol "Berikutnya" menempel di bawah layar setelah menjawab.
  - Quiz: hitung mundur 30 detik per soal. Waktu habis = jawaban dianggap salah ("Waktu Habis!"). Nilai tetap hanya dari jawaban benar, tanpa bonus kecepatan.
  - Quiz & Fill the Blank: penanda *streak* (jawaban benar beruntun) dan pop-up "Combo xN!" mulai 3 beruntun, animasi jawaban benar/salah (HP bergetar saat salah), progres per soal (hijau benar, merah salah, kuning soal sekarang), dan di layar hasil daftar "Pembahasan soal yang belum tepat" (jawabanmu, jawaban benar, pembahasan) serta streak terbaik.
- **Hari beruntun (streak) pemain:** kartu "Beruntun" di dashboard pemain menghitung hari berturut-turut pemain aktif. Aktif = menyelesaikan level game, menyelesaikan materi, atau menulis Jurnal Refleksi (perlu login). Aktif lagi di hari yang sama tidak menambah; aktif keesokan harinya +1; jika satu hari terlewat, streak putus (tampil 0) dan mulai lagi dari 1 saat aktif.
- **XP pemain:** XP bertambah dari (1) game: sebesar **kenaikan skor terbaik** di suatu level (main pertama dapat skor 500 = +500 XP; main lagi dapat 1000 = +500 XP; mengulang tanpa memecahkan rekor = +0 XP), (2) Jurnal Refleksi +20 XP, hanya sekali per game/materi untuk jurnal pertama yang minimal 50 karakter (jurnal berikutnya tetap tersimpan tanpa XP), (3) menang Quiz Duel +100 XP. Pengunjung tanpa login tidak mendapat XP. Total XP tampil di dashboard pemain dan leaderboard.
- **Layar hasil game:** ikon, lencana persentase, judul ("Kamu Lulus!" / "Permainan Selesai"), dan pesan mengikuti nilai sebenarnya (sempurna, lulus, hampir lulus, belum lulus); 1–3 bintang, konfeti saat lulus, serta label "Rekor baru!" dan "+N XP" untuk pemain login.
- **Kelola data akun (API `/users`):** hanya Ketua Tim. Halaman publik hanya bisa melihat jumlah pengguna.
- **Game Quiz, Fill the Blank, Word Search, Teka-Teki Silang:** editor untuk Pembuat Game, player untuk Pengguna.
- **Bank Soal:** kumpulan soal Quiz/FTB/TTS, impor dari Excel, dan isi otomatis ke proyek game (Ketua, Pembuat Game).
- **Materi:** artikel bersection, glosarium, dan lampiran PDF/PPT/gambar/video/embed (Pembuat Materi), dengan pelacak progres baca (Pengguna).
- **Thumbnail otomatis dengan AI:** membuat gambar sampul proyek dari judulnya (Ketua, Pembuat).
- **Logos AI Assistant:** chat tanya-jawab dengan AI (Google Gemini) (semua peran).
- **Dashboard per peran:** KPI tim untuk Ketua; daftar proyek untuk Pembuat dan Pakar; progres (Dimainkan, Selesai, Total XP, Beruntun), rekomendasi, leaderboard, dan lencana pencapaian untuk Pengguna. Spider chart kemampuan Pengguna belum ada (versi lamanya di branch `arsip/main-agustus` memakai angka karangan, jadi endpoint `/api/dashboard/user-summary` dihapus 10 Des 2026). Kartu atas dashboard Pembuat sesuai bidangnya: Pembuat Game melihat "Game Saya Dipublish" dan "Total Game Dipublish di Platform"; Pembuat Materi melihat "Materi Saya Dipublish" dan "Total Materi Dipublish di Platform". Pakar melihat total game dan total materi seluruh platform. Daftar popularitas juga sesuai bidang: Pembuat Game melihat "Game Saya Paling Sering Dimainkan", Pembuat Materi melihat "Materi Saya Paling Sering Diakses". Leaderboard Top 5 di dashboard Pengguna hanya berisi pemain (role USER), diurutkan dari XP tertinggi.
- **Onboarding minat:** pengguna memilih minat (Biblical Knowledge, Eksegesis & Hermeneutik, Biblical Theory, Homiletika, Apologetika, Lainnya), lalu game yang disarankan menyesuaikan.
- **Quiz Duel:** pengguna menantang pengguna lain mengerjakan quiz yang sama; skor dan waktu dibandingkan.
- **Jurnal Refleksi:** pengguna menulis refleksi pribadi atas quiz atau materi yang sudah diselesaikan.
- **Pencapaian (achievement):** diberikan saat menyelesaikan materi teks, materi video, atau game.

## 05a Fitur Berikutnya (sedang dikembangkan)

Urutan pengerjaan: Sistem Level lebih dulu, lalu tampilan dashboard di HP, lalu Adventure Studi Kasus.

**Progres Sistem Level:**
- [x] Langkah 1: kolom `level` dan nilai minimal lulus di database
- [x] Langkah 2: Ketua mengisi nilai minimal lulus di form proyek game
- [x] Langkah 3: tab level di editor Quiz dan Fill the Blank (termasuk import CSV dengan kolom `level`, Generate Soal ke level aktif, dan cek level kosong sebelum dikirim)
- [x] Langkah 4: satu grid per level di editor Word Search dan TTS (tab level di editor, peringatan jika pindah level sebelum disimpan, draf sementara per level di browser, cek level kosong saat dikirim)
- [x] Langkah 5: terbit bertahap (tambah level baru pada game yang sudah terbit tanpa menarik game)
  - [x] 5a: kolom jumlah level terbit dan status review level baru di database
  - [x] 5b: alur di server (Tambah Level Baru, review level baru, kunci level terbit, sembunyikan level belum terbit)
  - [x] 5c: tampilan (tombol "+ Tambah Level" di tabel proyek Pembuat Game, level terbit bergembok di editor Quiz/FTB/Word Search/TTS, badge "LEVEL BARU: …" dan tombol Review di antrean Pakar & tabel Ketua)
  - Menu sidebar **"Proyek Terbit"** untuk Pembuat Game (`/dashboard/pembuat?tab=projects&view=all`) dan Pakar (`/dashboard/pakar?tab=projects&view=all`) membuka tabel "Proyek Telah Dipublikasikan"; tombol "+ Tambah Level" juga ada di sana.
- [x] Langkah 6: peta level, gembok, skor per level, dan "Segera hadir" untuk pemain
  - [x] 6a: server menghitung dan menyimpan skor per level (Quiz, FTB, Word Search, TTS), gembok dicek di server
  - [x] 6b: halaman `/play` menampilkan peta level (lulus ✓ / terbuka / terkunci 🔒 / "Segera hadir"), hasil per level (persentase, nilai minimal, tombol Level Berikutnya / Ulangi / Peta Level), dan TTS bisa dimainkan. Word Search & TTS punya tombol "Selesai & Lihat Hasil".
  - Pengunjung tanpa login hanya bisa memainkan Level 1; menyimpan skor dan membuka level berikutnya perlu login.
- [x] Langkah 7: Preview per level untuk Pakar, Ketua, dan Simulasi Pembuat (tab level di jendela Preview; level yang belum terbit diberi label "Baru" dan Preview langsung dibuka di level baru tersebut; Word Search & TTS memuat grid sesuai level)
- [x] **Kunci jawaban aman dari pemain:** kunci Quiz, FTB, dan TTS tidak lagi dikirim ke browser pemain. Setiap jawaban dicek ke server; tampilan tetap sama (benar/salah dan penjelasan langsung muncul per soal). Quiz & FTB hanya menghitung jawaban pertama, TTS boleh dicoba lagi sampai benar. Skor level dan skor Quiz Duel dihitung server dari sesi main, bukan dari angka kiriman browser.

- [x] **Tampilan dashboard di HP — sidebar:** sidebar disembunyikan di layar kecil dan dibuka lewat tombol menu ☰.
- [x] **Tampilan dashboard di HP — Semua Proyek:** banner tersusun ke bawah, tabel bisa digeser dengan petunjuk, badge status tidak terpecah.
- [x] **Tampilan dashboard di HP — halaman lain:** 14 halaman semua role diperiksa di lebar 390px (tanpa scroll ke samping). Petunjuk geser ditambahkan di tabel Bank Soal, proyek Pembuat Game/Materi, dan antrean Pakar; label spider chart Ketua tidak lagi terpotong.

- **Sistem Level dalam game:** satu proyek game bisa berisi beberapa level dengan jenis game yang sama (Quiz, Fill the Blank, Word Search, Teka-Teki Silang, dan nanti Adventure).
  - Ketua mengisi nilai minimal lulus level saat membuat proyek (bawaan 70%). Jumlah level per proyek tidak dibatasi.
  - Pembuat Game mengisi soal/grid per level lewat tab "Level 1 | Level 2 | + Tambah Level". Word Search dan TTS: satu grid per level. Import CSV di editor memakai kolom `level` (kosong = level yang sedang dibuka). Level harus berurutan dan tidak boleh kosong saat dikirim ke Pakar.
  - Pakar dan Ketua mereview semua level lewat Preview, lalu memakai fitur revisi proyek yang sudah ada.
  - Pemain melihat peta level; level berikutnya terkunci sampai level sebelumnya lulus dengan nilai minimal. Level yang sudah lulus boleh diulang. Skor dicatat per level.
  - Soal dan grid yang sudah ada otomatis menjadi Level 1; proyek dengan satu level dimainkan seperti biasa.
  - **Terbit bertahap:** game yang sudah terbit bisa ditambah level baru tanpa ditarik dari pemain.
    - Proyek mencatat **jumlah level terbit** (level yang bisa dimainkan) dan **status level baru** (alur review khusus level tambahan: DRAFT → REVIEW_PAKAR → REVISI_PAKAR/ACCEPTED_PAKAR → REVIEW_KETUA/REVISI_KETUA → diterima). Status proyek tetap PUBLISHED selama proses ini.
    - **Pembuat Game** pemilik proyek menekan "Tambah Level Baru" pada game terbitnya; Ketua mendapat notifikasi.
    - Level yang sudah terbit **dikunci** (tidak bisa diedit); Pembuat hanya mengisi level baru, dan Pakar cukup mereview level baru.
    - Setelah Ketua menerima, jumlah level terbit bertambah dan level baru terbuka untuk pemain. Level yang belum terbit tampil "Segera hadir" dan isinya tidak bisa diambil pemain lewat API.
- **Game Adventure Studi Kasus:** cerita bercabang tentang situasi nyata anak muda atau kisah Alkitab. Pemain memilih respons, pilihannya menentukan alur, dan di tengah cerita ada tantangan soal dari Bank Soal Quiz. Cerita berakhir dengan ending, skor, ayat, dan ajakan menulis Jurnal Refleksi.
  - Dikerjakan sebagai proyek GAME biasa (`game_type = ADVENTURE`) dengan alur yang sama: Ketua menugaskan PIC Pembuat Game dan Pakar → Pembuat mengerjakan → Pakar (accept/revisi) → Ketua (accept/revisi) → terbit.
  - Isi game terdiri dari scene dengan 3 jenis: **Cerita** (2–4 pilihan menuju scene lain), **Tantangan** (soal pilihan ganda yang dipilih dari Bank Soal Quiz lalu disalin ke scene, atau ditulis langsung; jawaban benar/salah menuju scene berbeda), dan **Akhir** (ending + nilai 0–100 + ayat + ajakan refleksi).
  - **Nilai level = nilai ending yang dicapai pemain.** Pembuat memberi nilai di tiap ending (misalnya ending terbaik 100, ending kurang tepat 40). Pemain lulus jika nilai ending ≥ nilai minimal lulus dari Ketua, jadi yang dinilai adalah keputusan pemain. Tantangan menentukan cabang cerita.
  - Mendukung Sistem Level dan terbit bertahap: satu level = satu cerita.
  - Versi 1 hanya teks (tanpa gambar per scene).
  - Editor versi 1 berbentuk form: kartu scene dengan dropdown "menuju scene", pemeriksa otomatis (tidak ada jalan buntu, semua scene tercapai, minimal satu ending), peta alur yang bisa dilihat, dan Preview.
  - Pakar dan Ketua mereview dengan mencoba Preview, lalu memakai fitur revisi proyek yang sudah ada (accept/revisi + catatan).
  - **Progres pengerjaan:**
    - [x] Langkah 1: database (tabel scene + jenis game `ADVENTURE`), API simpan/ambil cerita, pemeriksa alur, cek saat Kirim ke Pakar, dan Ketua bisa membuat proyek Adventure
    - [x] Langkah 2: editor form untuk Pembuat Game (kartu scene, dropdown "menuju scene", pilih soal dari Bank Soal, pemeriksa otomatis, peta alur, tab level)
      - Tombol "+ Scene Cerita / + Scene Tantangan / + Scene Akhir"; kode scene dibuat otomatis (S1, S2, ...). Scene pertama otomatis menjadi scene awal dan bisa dipindah lewat pilihan "Scene awal".
      - Pemeriksa alur memeriksa otomatis setiap kali cerita diubah dan menampilkan daftar masalah; "Peta Alur" menampilkan scene per langkah dari scene awal, beserta tujuan tiap pilihan.
      - Perubahan disimpan sementara di browser sampai "Simpan ke Cloud" ditekan (sama seperti editor TTS).
    - [x] Langkah 3: pemain di `/play` (scene per scene dari server, ending, nilai, ayat, ajakan Jurnal Refleksi)
      - Pemain membaca satu scene per layar, memilih respons, menjawab tantangan (langsung tampil benar/salah + penjelasan), dan melihat "Jejak keputusanmu". Di ending tampil nilai ending dan ayat; layar hasil memakai ajakan refleksi ending sebagai pertanyaan Jurnal.
      - Tombol Quiz Duel hanya muncul pada game Quiz.
    - [x] Langkah 4: Preview untuk Pakar, Ketua, dan Simulasi Pembuat
      - Jendela Preview punya tab **Mainkan** (mencoba cerita seperti pemain, dengan kode scene, tujuan pilihan, tombol Mulai Ulang, dan jejak keputusan) dan **Semua Scene** (membaca seluruh isi cerita sekaligus: pilihan dan tujuannya, kunci tantangan, penjelasan, nilai ending, ayat, dan ajakan refleksi). Pakar tidak perlu memainkan setiap cabang satu per satu.
      - Tab level berlaku seperti game lain; game terbit yang sedang menambah level langsung dibuka di level baru.
      - Simulasi Pembuat memakai cerita yang sudah disimpan ke cloud.

## 06 Di Luar Cakupan (belum dibuat sekarang)
- Forum tanya pakar (Expert Insight Forum)
- Usulan tema dari gereja/komunitas (Community Contribution)
- Jajak pendapat (poll) dan kolom komentar publik
- Learning Path yang disarankan sistem
- Galeri video pendek gaya Reels
- Mode baca gelap / soft grey
- Pencarian berdasarkan tema (Smart Search)
- Formulir lapor bug & masukan
- Jenis game baru selain Adventure: Urutkan Peristiwa, Siapa Aku?/Tebak Gambar, Peta Alkitab, Detektif/Escape Room, Eksplorasi Peta
- Editor Adventure berbentuk peta drag & drop (versi 1 memakai editor form)
- Aplikasi mobile Android/iOS

## 07 Ukuran Keberhasilan
Target uji coba sampai awal semester genap 2027 (sekitar Februari 2027). Semua angka diukur dari data yang sudah tercatat di sistem:
- 10 game dan materi berstatus PUBLISHED.
- 100 akun Pengguna (`USER`) terdaftar.
- 30 pengguna menyelesaikan minimal satu game atau materi per minggu.
- Tidak ada konten yang terbit tanpa persetujuan Pakar.
- Dipantau juga: jumlah proyek yang terbit per bulan dan rata-rata waktu dari DRAFT sampai PUBLISHED.

## 08 Batasan dan Ketentuan
- **Data pribadi/rahasia:** ada. Email, password (disimpan dalam bentuk hash), foto profil, skor, dan jurnal refleksi pengguna. Jurnal refleksi bersifat pribadi dan hanya boleh dilihat pemiliknya. Data pengguna tidak boleh tampil di halaman publik selain nama tampilan.
- **Aturan yang wajib diikuti:**
  - Semua konten wajib lolos review Pakar sebelum terbit (akurasi teologis).
  - UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi.
  - Gambar dan materi yang diunggah tidak boleh melanggar hak cipta.
- **Tenggat:** awal semester genap 2027 (sekitar Februari 2027). Website sudah live di server produksi dan dipakai mahasiswa.
