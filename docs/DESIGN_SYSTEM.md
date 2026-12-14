# Design System

> Diisi berdasarkan Brand Guidelines Logos LAB dan kode website per 29 Oktober 2026.
> Selalu tulis warna dalam kode hex. Bagi AI, "biru" bisa berarti seratus warna berbeda.

## 01 Identitas Visual
- **Kesan yang ingin ditampilkan:** profesional, modern, segar, kredibel, tidak kuno
- **Logo:**
  - Logo lengkap: `public/assets/Logo-LogosLAB.png` → dipanggil dengan `/public/assets/Logo-LogosLAB.png` (huruf besar/kecil harus sama persis)
  - Logo ikon: `public/assets/logo.png` → `/public/assets/logo.png`
- **Favicon:** file persegi (48×48, 96×96, 192×192 px) plus favicon.ico. Jangan memakai logo yang tidak persegi. Status: **belum ada**.

## 02 Palet Warna
| Nama | Hex | Dipakai untuk |
|------|-----|---------------|
| Primary | #1A237E | Header, sidebar, judul, elemen utama (Deep Navy) |
| Primary Dark | #121858 | Gradasi dan latar gelap |
| Accent | #FF5722 | Tombol utama (CTA), badge notifikasi (Vibrant Orange) |
| Accent Hover | #E64A19 | Tombol utama saat disorot |
| Highlight | #FFC107 | Penanda progres, garis aksen judul, ikon kuis (Electric Gold) |
| Background | #F5F5F5 | Latar halaman (Soft Grey) |
| Surface | #FFFFFF | Latar kartu dan form |
| Text | #1E293B | Teks utama |
| Muted | #64748B | Teks keterangan |
| Success | #16A34A | Status berhasil/terbit, jawaban benar |
| Warning | #FF5722 | Status perlu revisi |
| Error | #DC2626 | Pesan error, tombol hapus, jawaban salah |

## 03 Tipografi
- **Font judul:** Poppins (cadangan: Montserrat), dimuat dari Google Fonts
- **Font isi:** Inter (cadangan: Roboto, system-ui, sans-serif), dimuat dari Google Fonts
- **H1:** 30px, Bold (Poppins)
- **H2:** 24px, Semibold (Poppins)
- **H3:** 20px, Semibold (Poppins)
- **Isi teks:** 16px, Regular (Inter)
- **Keterangan kecil:** 14px, Regular (Inter). Label sangat kecil (10–12px) hanya untuk badge.
- Font dimuat di `src/views/layouts/Layout.tsx` (dashboard) dan `public/css/style.css` (halaman publik).

## 04 Jarak (Spacing)
Pakai kelipatan 4/8 px: 4, 8, 12, 16, 24, 32, 48, 64 (di Tailwind: `1, 2, 3, 4, 6, 8, 12, 16`).

## 05 Sudut Membulat (Border Radius)
- Input, badge: 8px (`rounded-lg`)
- Tombol: 12px (`rounded-xl`)
- Kartu, modal: 16px (`rounded-2xl`)
- Avatar: bulat penuh (`rounded-full`)

## 06 Komponen
- **Tombol utama:** latar Accent #FF5722, teks putih, radius tombol, hover #E64A19
- **Tombol sekunder:** latar putih, border 1px abu-abu, teks Primary
- **Tombol hapus:** latar Error, wajib ada konfirmasi sebelum menghapus
- **Input:** border 1px abu-abu, border Primary saat fokus, label di atas input, pesan error merah di bawah input
- **Tabel:** header tebal, baris bergaris tipis, bisa digeser ke samping di layar HP (`overflow-x-auto`). Di HP tampilkan petunjuk "Geser tabel ke samping →" di atas tabel (`md:hidden`). Badge di dalam tabel memakai `whitespace-nowrap` agar tidak terpecah dua baris.
- **Judul halaman dashboard:** teks Primary, huruf besar, dengan garis vertikal Highlight #FFC107 di kirinya
- **Badge status proyek:**
  - `DRAFT` = abu-abu (`bg-slate-100 text-slate-600 border-slate-200`)
  - `REVIEW_PAKAR`, `REVIEW_KETUA` = biru (`bg-blue-100 text-blue-800 border-blue-200`)
  - `REVISI_PAKAR`, `REVISI_KETUA` = Warning (`bg-orange-100 text-accent-hover border-orange-200`)
  - `ACCEPTED_PAKAR` = Highlight (`bg-highlight text-primary`)
  - `PUBLISHED` = Success (`bg-green-100 text-green-800 border-green-200`)
  - `UNPUBLISHED` = Error (`bg-red-100 text-red-800 border-red-200`)
  - Kelas di atas dipakai sama persis di tabel proyek Ketua (`KetuaTimAllProjects.tsx`), Pakar, Pembuat Game, dan Pembuat Materi. Badge memakai `whitespace-nowrap` agar tidak terpecah.
  - Game terbit yang sedang menambah level tampil dengan label "LEVEL BARU: <status>" dan warna mengikuti status level baru tersebut (fungsi `statusLabel` dan `workflowStatus` di tiap dashboard).
- **Level terkunci (sudah terbit):** tab level diberi ikon gembok (`bi-lock-fill`) atau tulisan "· terbit", dan di atas editor tampil kotak hijau "Level N sudah terbit dan sedang dimainkan, jadi tidak bisa diubah." Tombol simpan dan tambah soal disembunyikan di level itu.
- **Peta level pemain (`/play`):** kartu per level dalam grid (1 kolom HP, 2 tablet, 3 desktop). Lulus = border hijau + ikon `bi-patch-check-fill` + tombol garis "Main Lagi"; terbuka = border Highlight + ikon `bi-unlock-fill` + tombol Accent "Mainkan"; terkunci = abu-abu transparan + ikon `bi-lock-fill` + syarat membuka; "Segera hadir" = kartu garis putus-putus dengan ikon `bi-hourglass-split`.
- **Tab level di jendela Preview/Simulasi (Pakar, Ketua, Pembuat):** baris tab di bawah judul jendela, hanya muncul jika game punya lebih dari 1 level. Tab aktif berlatar Primary dengan teks Highlight; level yang belum terbit diberi label kecil Accent "Baru".
- **Hasil level:** kotak putih dengan persentase besar (hijau jika lulus, Accent jika belum), nilai minimal lulus, dan tombol Level Berikutnya (Accent) / Ulangi Level (garis Primary) / Peta Level (Primary).
- Halaman di luar dashboard yang memakai ikon (`/play`, `/materi`, `/duel`) wajib memuat CSS Bootstrap Icons sendiri.
- **Editor Adventure (`AdventureEditor.tsx`):** warna jenis scene konsisten di kartu dan peta alur: Cerita = biru (`border-blue-200`, badge `bg-blue-100 text-blue-800`, ikon `bi-book`), Tantangan = Highlight (`border-highlight`, badge `bg-highlight text-primary`, ikon `bi-patch-question`), Akhir = hijau (`border-green-200`, badge `bg-green-100 text-green-800`, ikon `bi-flag`). Kode scene tampil sebagai badge `bg-primary text-highlight`. Kotak pemeriksa alur hijau jika siap dikirim, oranye jika masih ada masalah. Peta alur berupa kolom per langkah yang bisa digeser ke samping di HP.
- **Pemain Adventure (`/play`):** satu kartu scene per layar dengan warna jenis scene yang sama seperti editor. Pilihan Cerita berupa tombol lebar bernomor (hover Highlight); opsi Tantangan memakai pola warna Quiz (hijau benar, merah salah) dan kotak umpan balik bergaris putus-putus dengan tombol Primary "Lanjutkan Cerita". Ending menampilkan nilai besar (hijau jika ≥ nilai minimal, Accent jika belum), ayat dalam kutipan bergaris kiri Highlight, dan tombol Accent "Lihat Hasil & Tulis Refleksi". Di bawah kartu tampil daftar "Jejak keputusanmu".
- **Preview Adventure (`AdventurePreview.tsx`):** dua tab di atas isi Preview: "Mainkan" dan "Semua Scene (n)" (tab aktif `bg-primary text-highlight`, lainnya garis abu-abu), plus tombol garis "Mulai Ulang". Kartu scene memakai warna jenis scene dan badge kode scene yang sama dengan editor; di tab Semua Scene, kunci tantangan ditandai hijau tebal "(kunci)", tujuan Benar hijau dan Salah merah. Isi Preview yang tinggi tidak boleh dipusatkan vertikal (pakai `self-start`) agar bagian atasnya tidak terpotong.
- **Halaman depan (`LandingPage.tsx`):** hero bergradasi `from-primary to-primary-dark` dengan ikon besar transparan sebagai hiasan (tanpa gambar latar dari situs luar); tombol utama Accent "Coba Main Sekarang", tombol kedua bergaris putih "Daftar Gratis"; deretan pil jenis game. Kartu game memakai sampul dan label yang sama dengan katalog Jelajah Game, ditambah chip abu-abu `bg-slate-100` berikon (`bi-list-ol` soal, `bi-layers` level, `bi-play-circle` kali dimainkan); grid kartu memakai `flex flex-wrap justify-center` agar kartu yang sedikit tampil di tengah. Kartu "Cara bermain" berikon kotak Highlight.
  - **Contoh soal di hero:** jika ada Quiz terbit, hero menjadi dua kolom di desktop (teks rata kiri, kartu soal di kanan); di HP kartu di bawah tombol. Kartu putih `rounded-2xl` dengan bingkai `ring-8 ring-white/10`, pil Highlight "Coba 1 soal" (`bi-lightning-charge-fill`), soal teks Primary tebal, 4 pilihan bergaya sama dengan layar Quiz (huruf dalam kotak, hijau benar `anim-pop`, merah salah `anim-shake`, sisanya pudar), lalu kotak umpan balik garis putus-putus dan tombol Accent "Main lengkap · N soal". Halaman depan mematikan *preflight* Tailwind, jadi tombol di sana wajib diberi `bg-white`/warna latar, `border-solid`, dan `font-[inherit]` sendiri.
- **Kartu katalog game (`UserGamesPage.tsx`):** sampul setinggi `h-40`. Tanpa gambar sampul, warnanya mengikuti jenis game: Quiz `bg-primary` + ikon Highlight `bi-patch-question-fill`, Fill the Blank `bg-accent` + ikon putih `bi-input-cursor-text`, Word Search `bg-highlight` + ikon Primary `bi-search`, TTS `bg-primary-dark` + ikon Highlight `bi-grid-3x3-gap-fill`, Adventure `bg-success` + ikon putih `bi-signpost-split-fill` (ikon besar transparan di pojok sebagai hiasan). Label jenis game di kiri bawah sampul, label status di kanan atas ("Belum dimainkan" Accent, "Selesai" hijau). Tombol utama: "Lanjutkan" Accent, "Mainkan"/"Main Lagi" Primary. Filter berupa tombol pil (aktif `bg-primary text-highlight`).
- **Tangga Yakub (`TanggaYakubPage.tsx`):** latar biru tua `from-primary to-primary-dark` seperti layar Quiz. Header: kotak waktu Accent (merah + berdenyut di 5 detik terakhir), judul Highlight dengan ikon `bi-bar-chart-steps`, "Lantai x/10" Highlight, 3 hati `bi-heart-fill` Accent, tombol keluar. Soal dan pilihan A–D di kartu putih (huruf di kotak Highlight; setelah dibuka, pilihan benar bergaris hijau, lainnya pudar). Arena Canvas: kotak jawaban putih bertepi atas Highlight, huruf dalam lingkaran Highlight (hijau saat benar; lingkaran membesar di layar kecil), landasan "MULAI" abu-abu, kotak benar berpendar hijau dan kotak lain jatuh berputar, tangga kecil di pojok kanan atas (anak tangga emas = lantai yang sudah didaki, bintang di puncak). Pemain = tokoh Accent bergaris Highlight dengan nama "Kamu"; bot berwarna lain (nama bot disembunyikan di layar kecil). Pesan tengah berupa pil: hijau (benar), merah (jatuh/runtuh), Highlight (info). Papan posisi di kanan (md+). HP: tombol layar kiri/kanan (kotak putih transparan) dan Lompat (Accent). Lobi dan layar hasil memakai kartu `bg-white/10`; juara memakai `bi-trophy-fill` di lingkaran Highlight. Ruang bersama: di layar awal ada kartu `bg-white/10` "Main bersama teman" (tombol Buat Ruang `bg-white/15` dengan ikon `bi-door-open-fill` Highlight; kolom kode putih huruf Primary tebal berjarak lebar + tombol Gabung Accent); tombol utama menjadi "Main Sendiri". Ruang tunggu: judul kecil Highlight `bi-people-fill`, kartu putih berisi kode ruang besar (Poppins, Primary) dan tautan "Bagikan tautan" Accent, daftar pemain di kartu `bg-white/5` (nama sendiri Highlight + "(kamu)", lencana "Tuan rumah" Highlight), info kursi kosong diisi bot, tombol "Mulai Mendaki" Accent hanya untuk tuan rumah (yang lain melihat "Menunggu tuan rumah memulai…" dengan `bi-hourglass-split`). Di arena, pemain manusia lain memakai warna tokoh seperti bot dan namanya ditampilkan; diri sendiri tetap Accent bergaris Highlight. Layar hasil di ruang: tombol "Kembali ke Ruang" (`bi-people-fill`). Obrolan ruang: di ruang tunggu, kartu `bg-white/5` berjudul kecil "Obrolan ruang" (`bi-chat-dots-fill` Highlight) di bawah daftar pemain; saat bermain, tombol bundar `bi-chat-dots-fill` di header (lencana angka Accent untuk pesan belum dibaca) membuka kotak `bg-primary-dark/95` di bawah arena (HP: selebar arena; layar besar: lebar 20rem di kiri). Pesan baru tampil 5 detik sebagai pil `bg-primary-dark/80` di pojok kiri bawah arena dan sebagai balon putih berteks Primary Dark di atas tokoh pengirim (Canvas).
- **Kota Logos (`KotaLogosPage.tsx`, `public/js/kota-logos.js`):** dunia 3D semi-realistis bertema Yerusalem zaman Alkitab, memakai model dan tekstur CC0 dari `public/assets/kota/` (tanah berbatu, jalan batu, tembok batu, rumah batu kapur krem beratap datar, kayu lapuk). Lingkungan memakai warna alam (pasir, batu kapur, zaitun, air, langit hangat dengan kabut krem); tokoh berpakaian kain alami (linen, wol, cokelat, nila, merah madder, zaitun, putih untuk imam) dengan beberapa warna kulit. Warna palet hanya untuk penanda: tenda kain di depan pintu gedung menurut jenis (Quiz Accent, Isi Kata Highlight, Cari Kata Success, TTS Primary, Petualangan Primary Dark, Materi putih), rumah "Segera hadir" abu-abu tanpa tenda, tokoh pemain berjubah linen dengan selempang dan kain kepala Accent, menara Tangga Yakub bertangga Highlight. Papan nama melayang berupa pil biru tua (wilayah: pil Accent) dengan baris kecil Highlight dan judul putih; papan disembunyikan saat terlalu dekat kamera. HUD: tombol Keluar dan Grafik `bg-primary-dark/80`, nama wilayah di tengah atas, tombol Daftar Gedung Accent, pesan wilayah berupa pil putih, kartu "Masuk" biru tua di bawah dengan tombol Accent `bi-door-open-fill`. HP: joystick lingkaran putih transparan (kiri bawah) dan tombol Lompat Accent bundar (kanan bawah); petunjuk keyboard hanya di perangkat dengan mouse (isi: "Klik + geser / 2 jari: putar kamera · Roda / cubit: zoom"). Pilihan Menara juga berisi kolom "Gabung ruang teman" (kode ruang, tombol Gabung Accent). Daftar Gedung dan pilihan Menara memakai lembar bawah (*bottom sheet*) di HP dan kartu tengah di layar besar. Kemajuan (Tahap B, hanya pemain login): baris kecil papan nama ditambah teks kemajuan (hijau muda bila selesai) dan batang kemajuan di bawah judul (Highlight; hijau bila selesai); bintang emas Highlight berputar di atas gedung yang selesai; pil ringkasan "Gedung selesai x/y" di bawah nama wilayah dengan ikon `bi-star-fill` dan batang Highlight; tamu melihat pil tautan `bi-person-circle` "Masuk agar kemajuanmu tercatat". Di Daftar Gedung: `bi-check-circle-fill` Success (selesai), `bi-circle-half` Highlight (sedang berjalan), `bi-circle` putih pudar (belum). Saat HP dimiringkan (tinggi layar ≤ 500px), joystick dan tombol Lompat dikecilkan dan pil ringkasan disembunyikan. Kota bersama (Tahap C): pemain lain memakai tokoh yang sama dengan jubah kain alami dan selempang/kain kepala berwarna palet (Primary, Success, Primary Dark, Highlight, putih; Accent hanya untuk diri sendiri) dan papan nama abu-abu gelap transparan; pil "x pemain di kota" Success dengan titik putih berdenyut di bawah nama wilayah. Obrolan Kota: tombol "Obrolan" `bg-primary-dark/80` dengan ikon `bi-chat-dots-fill` Highlight di sebelah Daftar Gedung (lencana angka Accent untuk pesan belum dibaca); panel `bg-primary-dark/90` bersudut `rounded-2xl` (HP: di bawah pil atas selebar layar; layar besar: kanan atas lebar 20rem), nama pengirim tebal (diri sendiri "Kamu" Highlight), baris pesan cepat berupa pil `bg-white/10` yang bisa digeser, kolom tulis putih dan tombol kirim Accent `bi-send-fill`, catatan kecil aturan sopan santun; tamu melihat tautan Highlight "Masuk akun untuk ikut mengobrol". Percakapan warga: kartu Masuk yang sama berganti isi menjadi pekerjaan warga (Highlight) + nama, dengan tombol Accent `bi-chat-quote-fill` "Bicara"; panel percakapan di bawah tengah (`bg-primary-dark/95`, `rounded-2xl`, lebar maks. `max-w-md`, di atas joystick) berisi lingkaran ikon `bi-person-fill` Highlight, pekerjaan (huruf kecil kapital Highlight), nama tebal, nomor halaman "1/2" putih pudar, tombol tutup bundar, teks cerita putih, ayat rujukan Highlight dengan `bi-book-half`, tombol "Lanjut"/"Selesai" Accent, dan di halaman akhir kotak saran `bg-white/10` (judul rumah, jenis · kawasan · kemajuan) dengan tombol "Antar" `bi-signpost-2-fill` dan "Masuk" Accent. Balon kata 3D berupa pil putih berekor dengan teks Primary Dark (maks. 2 baris) di atas papan nama tokoh. Awan, putaran bintang, dan denyut titik berhenti bila *reduce motion*. Layar memuat ("Menuju Yerusalem..." dengan baris kemajuan memuat aset) dan layar gagal memakai latar Primary Dark dengan ikon `bi-buildings` / `bi-exclamation-triangle` Highlight.
- **Layar main Quiz/FTB (tema Alkitab):** panggung biru tua `bg-gradient-to-br from-primary to-primary-dark` dengan hiasan tanda tanya putih samar (`text-white/5`). Latar tidak kuning karena Highlight tidak dipakai untuk blok besar. Kiri atas: kotak waktu Accent "30 DTK" (merah `bg-red-600` + `anim-pulse` di 5 detik terakhir; FTB memakai kotak Highlight berikon `bi-input-cursor-text`), di bawah header ada bilah hitung mundur tipis Highlight. Tablet/desktop (`md:`): kolom kiri berisi ilustrasi SVG Alkitab terbuka bercahaya dengan tanda tanya dan pita pembatas Accent (melayang pelan `anim-bob`), kolom kanan berisi pil tingkat kesulitan, soal di dalam balon pikiran putih (`rounded-[2.5rem]`, judul Poppins `font-heading` Primary, titik-titik kecil mengarah ke ilustrasi; di HP berekor segitiga ke bawah), lalu tombol jawaban putih bertumpuk satu kolom (huruf A–D di kotak `bg-primary/10`; dipilih `border-highlight`, benar `border-green-500` + `bi-check-circle-fill`, salah `border-red-500` + `bi-x-circle-fill`). Kartu pembahasan putih dengan garis kiri hijau/merah dan tombol "Soal Berikutnya" Accent; kartu ini otomatis digulir ke layar setelah menjawab. Rel progres vertikal di tepi kanan (`sm:` ke atas): titik per soal (`bg-green-400` benar, `bg-red-400` salah, `bg-white/25` belum) dan soal sekarang berupa lingkaran Highlight bernomor, di bawahnya jumlah benar. Halaman `/play` memuat font Poppins dan Inter. Di HP (`sm:hidden`) rel diganti satu bilah kemajuan Highlight + teks "5/30" + jumlah benar hijau (`bi-check-circle-fill`); ilustrasi disembunyikan agar soal dan jawaban muat. Penanda streak berupa pil Accent dengan ikon `bi-fire` (mulai 2 benar beruntun), membesar sebentar tiap bertambah (`anim-bump`), dan mulai 5 diberi cincin serta cahaya Highlight. Pop-up combo pil Accent satu baris: "Combo xN" (3–4), "Luar biasa! xN" (5–9), "Tak terbendung! xN" (10+). Bilah bawah HP menampilkan baris kecil "N benar beruntun" (Accent) atau "Streak N terputus" (abu-abu, jika streak ≥ 3 putus). Pilihan jawaban mengecil saat ditekan (`active:scale-95`); setelah menjawab, pilihan yang bukan jawaban benar/dipilih dipudarkan (`opacity-50`). Animasi: `anim-correct` (jawaban benar: meletup + cahaya hijau melebar), `anim-shake` (jawaban salah), `anim-pulse` (waktu hampir habis), `anim-bob` (ilustrasi); semuanya dimatikan bila pengguna memilih *reduce motion*. Ikon umpan balik memakai Bootstrap Icons (`bi-check-circle-fill`, `bi-lightbulb-fill`, `bi-alarm-fill`), bukan emoji.
  - **Layar "Siap?" (Quiz & FTB):** sebelum soal pertama, layar penuh `bg-primary` berisi ikon kotak Highlight, judul game, tiga kartu info transparan (`bg-white/10`: jumlah soal, waktu per soal khusus Quiz, nilai minimal lulus) dengan ikon Highlight, tombol Accent "Mulai", lalu hitung mundur 3-2-1 angka besar putih (`anim-count`). Hitung mundur soal baru berjalan setelahnya.
  - **Efek suara:** nada pendek dibuat dengan Web Audio (tanpa file suara): benar, salah, combo, detak hitung mundur 3-2-1 dan 5 detik terakhir, serta nada lulus. Tombol bulat `bi-volume-up-fill`/`bi-volume-mute-fill` di header (sebelah tombol keluar) menyalakan/mematikan suara; pilihannya disimpan di `localStorage` (`logoslab-sound`).
  - **Skor di header** selalu terlihat, juga di HP (label "Skor" di HP, "Skor Saat Ini" di layar lebih besar). Saat dapat poin, teks Highlight "+N" melayang di kiri angka skor (`anim-float`).
  - **Ukuran soal:** teks soal `text-lg` di HP dan `text-2xl` di desktop (setara H2); teks pilihan `text-sm`/`text-base`.
  - **Bilah bawah HP:** setelah menjawab, di HP (`md:hidden`) muncul bilah putih menempel di bawah layar berisi status (ikon + "Tepat!" hijau / "Belum tepat" atau "Waktu habis" merah) dan tombol Primary "Berikutnya"/"Lihat Hasil". Di tablet/desktop tombol tetap di dalam kotak penjelasan.
- **Layar hasil game:** ikon trofi (lulus) atau `bi-arrow-repeat` (belum lulus) dengan lencana persentase Highlight; isi layar hasil bisa digulir di HP. Di bawah ikon ada 3 bintang (`bi-star-fill` Highlight menyala satu per satu dengan `anim-star`, sisanya `bi-star` abu-abu): 1 bintang = lulus, 2 = nilai di tengah antara batas lulus dan 100%, 3 = sempurna. Saat lulus, konfeti CSS (potongan kecil warna Primary, Accent, Highlight, hijau) jatuh sekali di belakang konten. Di kartu hasil, pemain login bisa mendapat pil Highlight "Rekor baru!" (`bi-award-fill`, teks Primary) dan pil Accent "+N XP" (`bi-lightning-charge-fill`); jika tidak memecahkan rekor tampil teks abu-abu "Skor terbaikmu: N". Pengunjung tanpa login melihat kotak `bg-primary` "Skor ini belum tersimpan" (ikon `bi-cloud-slash` Highlight) dengan tombol Accent "Daftar gratis" (`bi-person-plus-fill`) dan tautan Highlight "Sudah punya akun? Masuk". Ikon trofi diberi jarak atas (`mt-8` di HP) agar animasi lompatnya tidak terpotong.
  - **Tombol "Masuk / Daftar" di `Navbar.tsx`** (halaman `/play`, `/materi`, `/duel`) berupa tautan pil Accent ke `/?auth=masuk&kembali=<halaman ini>`. Semua animasi (termasuk konfeti) mati bila pengguna memilih *reduce motion*. Daftar pembahasan soal yang belum tepat memakai kartu bergaris kiri merah.
- **Dashboard pemain (`UserDashboard.tsx`):** 4 kartu statistik dengan kotak ikon Bootstrap Icons: Dimainkan `bi-controller` (`bg-primary/10 text-primary`), Selesai `bi-patch-check-fill` (`bg-green-100 text-green-600`), Total XP `bi-lightning-charge-fill` (`bg-highlight text-primary`), Beruntun `bi-fire` (`bg-accent/10 text-accent`, sama dengan penanda streak Quiz). Leaderboard peringkat 1–3 memakai `bi-trophy-fill` (Highlight, abu-abu, Accent), selanjutnya nomor "#4". Lencana memakai ikon `bi-journal-check` / `bi-camera-video-fill` / `bi-controller` / `bi-trophy-fill`. Menu sidebar pemain: `bi-journal-text` (Jurnal), `bi-controller` (Jelajah Game), `bi-book-half` (Materi), `bi-lightning-charge` (Duel). Emoji hanya boleh di teks sapaan, bukan sebagai ikon.
- **Tombol "Tarik" (tabel Semua Proyek Ketua):** hanya untuk proyek PUBLISHED; tombol garis Accent (latar putih, `border-accent text-accent`, ikon `bi-arrow-down-circle`) di kiri tombol Hapus. Tombol "Edit" hanya tampil untuk proyek DRAFT.
- **Tombol "+ Tambah Level":** tombol garis oranye (latar putih, border dan teks Accent) di kolom Aksi tabel proyek Pembuat Game.
- **Grafik (Chart.js):** di layar di bawah 640px, label panjang dipecah per kata (array) dan ukuran huruf label 10px agar tidak terpotong di tepi grafik (contoh: spider chart di `KetuaTimDashboard.tsx`).
- **Modal dan panel samping:** harus berada di atas sidebar. Sidebar memakai `z-[100]`, jadi modal memakai `z-[150]` ke atas (contoh: form proyek `z-[150]`, Diskusi Proyek `z-[210]`/`z-[220]`).
- **Jawaban Logos AI:** format Markdown sederhana (tebal, miring, poin, judul) ditampilkan rapi; teks di-escape dulu sebelum diubah menjadi HTML.
- **Notifikasi:** pesan sukses/gagal muncul di atas halaman setelah menyimpan. Lonceng notifikasi di header dengan badge Accent.

## 07 Ikon
Bootstrap Icons (`<i class="bi bi-..."></i>`). Pakai itu saja; jangan memakai emoji sebagai ikon tombol atau menu.

## 08 Ukuran Layar (Breakpoints)
- HP: di bawah 640px
- Tablet: 640–1024px
- Desktop: di atas 1024px
- **Sidebar dashboard:** di layar 1024px ke atas selalu tampil di kiri (lebar 192px). Di bawah 1024px tersembunyi dan dibuka lewat tombol ☰ di header, tampil sebagai panel geser dengan latar gelap; ditutup dengan ✕, klik latar, atau tombol Esc. Status buka/tutup disimpan di `mobileNavOpen` pada `<body>` di `Layout.tsx`.
- **Banner halaman di HP:** judul di atas, tombol di bawahnya dengan lebar sama (`flex-col md:flex-row`, tombol `flex-1 md:flex-none`).

## 09 Framework CSS
Tailwind CSS (lewat CDN) + variabel warna di `public/css/style.css`.
- Warna palet sudah terdaftar di `public/js/tailwind-config.js` (dimuat tepat setelah script Tailwind CDN di `Layout.tsx`, `MainLayout.tsx`, dan halaman `/materi`, `/play`, `/duel` di `src/index.tsx`). Pakai nama warnanya, jangan menulis kode hex di class:

| Class | Hex |
|-------|-----|
| `primary` | #1A237E |
| `primary-dark` | #121858 (dipakai untuk efek hover tombol Primary) |
| `accent` | #FF5722 |
| `accent-hover` | #E64A19 |
| `highlight` | #FFC107 |
| `success` | #16A34A |
| `error` | #DC2626 |
| `muted` | #64748B |

  Contoh: `bg-primary`, `text-highlight`, `hover:bg-accent-hover`, `border-highlight/30`, `from-primary`.
- Halaman baru yang memuat Tailwind CDN wajib ikut memuat `/public/js/tailwind-config.js` tepat setelahnya.
- Warna tambahan dari Tailwind bawaan (misalnya `slate`, `blue`, `green-100`) tetap boleh untuk latar lembut dan badge sesuai aturan di §06.

## Aturan
- Jangan memakai warna di luar palet ini.
- Warna Accent dan Highlight hanya untuk elemen interaktif atau penanda, bukan latar blok besar.
- Teks di atas Highlight #FFC107 memakai warna Primary, bukan putih (kontras putih di atas kuning tidak cukup).
- Utamakan tampilan HP. Setiap halaman wajib bisa dipakai di HP.
- Kontras teks harus cukup dibaca (minimal standar WCAG AA).
- Setiap gambar wajib punya teks `alt`.
- Perubahan warna, font, atau komponen dicatat di file ini pada commit yang sama dengan perubahan kodenya (lihat `AGENTS.md` bagian 10).
