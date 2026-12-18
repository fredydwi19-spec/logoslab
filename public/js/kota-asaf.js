// Bank tanya-jawab Asaf, pejabat Rumah Ibadat di Logos World (tokoh rekaan).
// Asaf tidak memakai AI: pertanyaan pemain dicocokkan dengan kata kunci di daftar ini, langsung di browser.
// Isi jawaban mengikuti Alkitab Terjemahan Baru (LAI). Untuk menambah atau mengubah jawaban cukup ubah daftar ASAF_QA.
// t = topik (null = tidak tampil di menu), q = pertanyaan yang tampil di menu, k = kata kunci (huruf kecil, tanpa tanda baca),
// a = jawaban, r = rujukan ayat, dyn = jawaban dibuat dari data kota (misalnya daftar gulungan di lemari).

export const ASAF_TOPICS = [
  { key: 'ibadat', label: 'Rumah Ibadat', icon: 'bi-house-door' },
  { key: 'gulungan', label: 'Gulungan & Kitab', icon: 'bi-book-half' },
  { key: 'yesus', label: 'Kisah Yesus', icon: 'bi-star' },
  { key: 'tokoh', label: 'Tokoh Alkitab', icon: 'bi-people' },
  { key: 'jemaat', label: 'Jemaat Mula-mula', icon: 'bi-globe2' }
];

export const ASAF_GREETING = 'Syalom! Aku Asaf, pejabat rumah ibadat ini. Pilih topik di bawah atau ketik pertanyaanmu tentang rumah ibadat, gulungan kitab, atau isi Alkitab. Lemari gulungan ada di Ruang Gulungan, lantai 2: naiklah lewat tangga batu di sudut kiri dekat pintu.';

export const ASAF_UNKNOWN = 'Maaf, aku belum tahu jawabannya. Aku hanya bisa menjawab tentang rumah ibadat, gulungan kitab, dan isi Alkitab. Coba salah satu pertanyaan ini:';

export const ASAF_QA = [
  // ---------- Sapaan dan bantuan (tidak tampil di menu) ----------
  { id: 'salam', t: null, q: 'Halo, Asaf!', k: ['halo', 'hai', 'hallo', 'syalom', 'shalom', 'salam', 'selamat pagi', 'selamat siang', 'selamat sore', 'selamat malam', 'permisi', 'assalamualaikum'],
    a: 'Syalom! Selamat datang di rumah ibadat. Ada yang ingin kamu ketahui tentang rumah ibadat, gulungan kitab, atau isi Alkitab?' },
  { id: 'terimakasih', t: null, q: 'Terima kasih, Asaf.', k: ['terima kasih', 'makasih', 'trima kasih', 'thanks', 'thank you', 'tengkyu'],
    a: 'Sama-sama! Semoga firman Tuhan menjadi pelita bagi kakimu dan terang bagi jalanmu.', r: 'Mazmur 119:105' },
  { id: 'siapa-asaf', t: null, q: 'Siapa kamu?', k: ['siapa kamu', 'siapa namamu', 'siapa nama kamu', 'kamu siapa', 'siapa anda', 'anda siapa', 'kenalan', 'perkenalkan'],
    a: 'Aku Asaf, pejabat rumah ibadat di Logos World. Tugasku menjaga gulungan kitab, memberikannya kepada orang yang akan membaca, dan menjawab pertanyaan pengunjung. Aku tokoh rekaan di game ini, tetapi tugas pejabat rumah ibadat memang ada dalam Alkitab: Yesus mengembalikan kitab yang dibaca-Nya kepada pejabat rumah ibadat.', r: 'Lukas 4:20' },
  { id: 'asaf-alkitab', t: null, q: 'Apakah Asaf ada di Alkitab?', k: ['asaf', 'nama asaf', 'mazmur asaf'],
    a: 'Ada! Asaf dalam Alkitab adalah seorang Lewi yang diangkat Raja Daud menjadi pemimpin para penyanyi di depan tabut TUHAN. Dua belas mazmur memakai namanya, yaitu Mazmur 50 dan Mazmur 73 sampai 83. Aku hanya meminjam namanya.', r: '1 Tawarikh 16:4-7' },
  { id: 'keluar', t: null, q: 'Bagaimana cara keluar?', k: ['keluar', 'cara keluar', 'pintu keluar', 'pulang'],
    a: 'Pintu keluar ada di tengah dinding depan lantai 1, dekat mejaku. Kalau ingin kembali ke daftar game, tekan tombol Keluar di kiri atas layar.' },
  { id: 'main-game', t: null, q: 'Di mana aku bisa bermain game?', k: ['main game', 'bermain', 'quiz', 'kuis', 'permainan', 'game', 'tts', 'teka teki'],
    a: 'Game ada di gedung-gedung lain di Logos World, dan Quiz bersama teman ada di Menara Pantau. Buka Daftar Gedung di kanan atas untuk melihat semuanya. Di sini, di rumah ibadat, tempatnya membaca gulungan dan bertanya tentang Alkitab.' },

  // ---------- Rumah Ibadat ----------
  { id: 'apa-rumah-ibadat', t: 'ibadat', q: 'Apa itu rumah ibadat?', k: ['apa itu rumah ibadat', 'rumah ibadat itu apa', 'arti rumah ibadat', 'fungsi rumah ibadat', 'sinagoge', 'sinagog', 'synagogue'],
    a: 'Rumah ibadat (sinagoge) adalah tempat orang Yahudi berkumpul, terutama pada hari Sabat, untuk berdoa, mendengarkan pembacaan Taurat dan kitab para nabi, lalu mendengar pengajaran. Rumah ibadat juga menjadi tempat belajar dan berkumpulnya warga kota. Sejak dahulu kitab Musa dibacakan di rumah-rumah ibadat setiap hari Sabat.', r: 'Kisah Para Rasul 15:21' },
  { id: 'arti-sinagoge', t: 'ibadat', q: 'Apa arti kata sinagoge?', k: ['arti sinagoge', 'arti kata sinagoge', 'asal kata sinagoge', 'bahasa yunani'],
    a: 'Sinagoge berasal dari kata Yunani synagoge yang berarti "perkumpulan" atau "tempat berkumpul". Alkitab Terjemahan Baru menyebutnya "rumah ibadat". Jadi rumah ibadat pertama-tama adalah orang-orang yang berkumpul untuk mendengar firman, baru kemudian gedungnya.' },
  { id: 'sabat-ibadat', t: 'ibadat', q: 'Apa yang dilakukan di rumah ibadat pada hari Sabat?', k: ['dilakukan di rumah ibadat', 'kegiatan rumah ibadat', 'ibadah sabat', 'acara sabat', 'urutan ibadah', 'tata ibadah'],
    a: 'Pada hari Sabat orang berdoa bersama, lalu Taurat dan kitab para nabi dibacakan dari gulungan. Sesudah pembacaan, seseorang diminta memberi pengajaran atau nasihat. Itulah yang terjadi ketika Paulus dan Barnabas datang ke rumah ibadat di Antiokhia di Pisidia.', r: 'Kisah Para Rasul 13:14-15' },
  { id: 'kepala-ibadat', t: 'ibadat', q: 'Siapa kepala rumah ibadat?', k: ['kepala rumah ibadat', 'pemimpin rumah ibadat', 'pengurus rumah ibadat'],
    a: 'Kepala rumah ibadat mengatur ibadah: menentukan siapa yang membaca Kitab dan siapa yang memberi pengajaran. Alkitab menyebut beberapa kepala rumah ibadat, misalnya Yairus di Galilea, serta Krispus dan Sostenes di Korintus.', r: 'Markus 5:22; Kisah Para Rasul 18:8, 17' },
  { id: 'pejabat-ibadat', t: 'ibadat', q: 'Apa tugas pejabat rumah ibadat?', k: ['pejabat rumah ibadat', 'tugas pejabat', 'tugas asaf', 'tugasmu', 'pekerjaanmu'],
    a: 'Pejabat rumah ibadat (seperti aku) menyimpan gulungan kitab, memberikannya kepada orang yang akan membaca, lalu menyimpannya kembali sesudah dibaca. Ia juga menjaga ketertiban ibadah. Di Nazaret, sesudah membaca, Yesus menutup kitab dan memberikannya kembali kepada pejabat rumah ibadat.', r: 'Lukas 4:17, 20' },
  { id: 'nazaret', t: 'ibadat', q: 'Ceritakan Yesus di rumah ibadat Nazaret', k: ['nazaret', 'yesus membaca', 'membaca kitab yesaya', 'roh tuhan ada pada ku', 'genaplah nas ini', 'lukas 4'],
    a: 'Pada hari Sabat, menurut kebiasaan-Nya, Yesus masuk ke rumah ibadat di Nazaret dan berdiri untuk membaca. Ia diberi kitab nabi Yesaya dan membaca: "Roh Tuhan ada pada-Ku, oleh sebab Ia telah mengurapi Aku untuk menyampaikan kabar baik kepada orang-orang miskin." Lalu Ia duduk dan berkata, "Pada hari ini genaplah nas ini sewaktu kamu mendengarnya." Orang-orang kemudian marah dan hendak melemparkan-Nya dari tebing, tetapi Ia berjalan lewat di tengah-tengah mereka.', r: 'Lukas 4:16-30' },
  { id: 'kapernaum', t: 'ibadat', q: 'Apa yang terjadi di rumah ibadat Kapernaum?', k: ['kapernaum', 'roh jahat di rumah ibadat', 'kerasukan roh jahat', 'orang yang kerasukan'],
    a: 'Di rumah ibadat Kapernaum, Yesus mengajar dan orang-orang takjub karena Ia mengajar sebagai orang yang berkuasa. Seorang yang kerasukan roh jahat berteriak, lalu Yesus menghardiknya, "Diam, keluarlah dari padanya!" Roh itu pun keluar, dan kabar tentang Yesus tersebar ke seluruh Galilea.', r: 'Markus 1:21-28' },
  { id: 'tangan-mati', t: 'ibadat', q: 'Siapa orang yang mati sebelah tangannya?', k: ['mati sebelah tangannya', 'tangan yang mati', 'tangan lumpuh', 'tangannya sembuh'],
    a: 'Pada hari Sabat di rumah ibadat ada seorang yang mati sebelah tangannya. Yesus bertanya, "Manakah yang diperbolehkan pada hari Sabat, berbuat baik atau berbuat jahat, menyelamatkan nyawa orang atau membunuh orang?" Lalu Ia berkata, "Ulurkanlah tanganmu!" dan tangan orang itu sembuh.', r: 'Markus 3:1-6' },
  { id: 'perempuan-bungkuk', t: 'ibadat', q: 'Siapa perempuan yang bungkuk?', k: ['bungkuk', 'perempuan bungkuk', 'delapan belas tahun', '18 tahun'],
    a: 'Saat Yesus mengajar di rumah ibadat pada hari Sabat, ada seorang perempuan yang sudah delapan belas tahun bungkuk dan tidak dapat berdiri tegak. Yesus meletakkan tangan-Nya atas perempuan itu, dan seketika ia berdiri tegak dan memuliakan Allah. Kepala rumah ibadat gusar karena itu terjadi pada hari Sabat.', r: 'Lukas 13:10-17' },
  { id: 'yairus', t: 'ibadat', q: 'Siapa Yairus?', k: ['yairus', 'talita kum', 'anak kepala rumah ibadat', 'anak perempuan yairus'],
    a: 'Yairus adalah kepala rumah ibadat. Anak perempuannya yang berumur dua belas tahun sakit keras, lalu ia memohon Yesus datang. Di tengah jalan datang kabar bahwa anak itu sudah mati, tetapi Yesus berkata, "Jangan takut, percaya saja!" Yesus memegang tangan anak itu dan berkata, "Talita kum," artinya "Hai anak, Aku berkata kepadamu, bangunlah!" dan anak itu bangun.', r: 'Markus 5:21-43' },
  { id: 'sabat', t: 'ibadat', q: 'Apa itu hari Sabat?', k: ['hari sabat', 'sabat', 'sabtu', 'hari perhentian', 'hari ketujuh'],
    a: 'Sabat adalah hari ketujuh, hari perhentian yang dikuduskan bagi TUHAN, mulai matahari terbenam pada hari Jumat sampai matahari terbenam pada hari Sabtu. Pada hari itu orang berhenti bekerja dan berkumpul untuk beribadah. Yesus mengajarkan, "Hari Sabat diadakan untuk manusia dan bukan manusia untuk hari Sabat."', r: 'Keluaran 20:8-11; Markus 2:27' },
  { id: 'perwira-kapernaum', t: 'ibadat', q: 'Siapa yang membangun rumah ibadat Kapernaum?', k: ['membangun rumah ibadat', 'pembangunan rumah ibadat', 'perwira', 'hamba perwira'],
    a: 'Menurut para tua-tua Yahudi, seorang perwira Romawi di Kapernaum mengasihi bangsa mereka dan dialah yang menanggung pembangunan rumah ibadat mereka. Ketika hambanya sakit, Yesus memuji imannya: "Iman sebesar ini tidak pernah Aku jumpai, sekalipun di antara orang Israel!"', r: 'Lukas 7:1-10' },
  { id: 'tempat-duduk', t: 'ibadat', q: 'Mengapa bangkunya ada di sepanjang dinding?', k: ['bangku', 'tempat duduk', 'duduk di mana', 'bangku batu'],
    a: 'Rumah ibadat abad pertama yang ditemukan para ahli purbakala (misalnya di Gamla dan Magdala) memiliki bangku batu bertingkat di sepanjang dinding. Semua orang duduk menghadap ke tengah, tempat Kitab dibacakan. Yesus mengingatkan agar kita tidak mencari tempat terdepan di rumah ibadat supaya dihormati orang.', r: 'Matius 23:6' },
  { id: 'kursi-musa', t: 'ibadat', q: 'Apa itu kursi Musa?', k: ['kursi musa', 'kursi batu', 'tempat duduk guru'],
    a: 'Kursi Musa adalah tempat duduk guru yang mengajarkan hukum Taurat. Yesus berkata, "Ahli-ahli Taurat dan orang-orang Farisi telah menduduki kursi Musa," lalu mengingatkan agar orang menuruti ajaran yang benar tetapi tidak meniru perbuatan mereka yang tidak sesuai ajarannya. Kursi batu di dinding belakang lantai ini mengingatkan kita akan ayat itu.', r: 'Matius 23:2-3' },
  { id: 'kaki-dian', t: 'ibadat', q: 'Mengapa ada kaki dian bercabang tujuh?', k: ['kaki dian', 'menora', 'menorah', 'pelita', 'lampu', 'bercabang tujuh'],
    a: 'Kaki dian bercabang tujuh (menora) dibuat dari emas untuk Kemah Suci, dan kemudian ada di Bait Allah. Di gedung ini kaki dian menjadi pengingat bahwa firman Tuhan adalah terang: "Firman-Mu itu pelita bagi kakiku dan terang bagi jalanku."', r: 'Keluaran 25:31-37; Mazmur 119:105' },
  { id: 'beda-bait-allah', t: 'ibadat', q: 'Apa bedanya rumah ibadat dengan Bait Allah?', k: ['bait allah', 'beda rumah ibadat', 'perbedaan rumah ibadat', 'bedanya'],
    a: 'Bait Allah hanya ada satu, di Yerusalem. Di sana para imam mempersembahkan korban. Rumah ibadat ada di banyak kota dan desa, bahkan di luar tanah Israel. Di rumah ibadat tidak ada persembahan korban: orang berkumpul untuk berdoa, membaca Kitab, dan belajar. Bait Allah di Yerusalem dihancurkan pada tahun 70 Masehi, sedangkan rumah ibadat terus ada sampai sekarang.' },
  { id: 'yesus-mengajar', t: 'ibadat', q: 'Apakah Yesus sering mengajar di rumah ibadat?', k: ['yesus mengajar di rumah ibadat', 'sering mengajar', 'mengajar dalam rumah rumah ibadat', 'berkeliling di seluruh galilea'],
    a: 'Ya. Yesus berkeliling di seluruh Galilea, mengajar dalam rumah-rumah ibadat, memberitakan Injil Kerajaan Allah, dan melenyapkan segala penyakit. Ketika diadili, Ia berkata, "Aku selalu mengajar di rumah-rumah ibadat dan di Bait Allah."', r: 'Matius 4:23; Yohanes 18:20' },
  { id: 'paulus-ibadat', t: 'ibadat', q: 'Apakah Paulus juga datang ke rumah ibadat?', k: ['paulus di rumah ibadat', 'paulus ke rumah ibadat', 'berea', 'tesalonika', 'menurut kebiasaannya'],
    a: 'Ya. Di setiap kota, Paulus biasanya pergi lebih dulu ke rumah ibadat. Di Tesalonika, menurut kebiasaannya, ia masuk ke rumah ibadat dan tiga hari Sabat berturut-turut membicarakan Kitab Suci. Orang Berea menerima firman dengan segala kerelaan hati dan setiap hari menyelidiki Kitab Suci.', r: 'Kisah Para Rasul 17:1-3, 10-11' },

  // ---------- Gulungan & Kitab ----------
  { id: 'daftar-gulungan', t: 'gulungan', q: 'Gulungan apa saja di lemari?', dyn: 'gulungan', k: ['gulungan apa saja', 'daftar gulungan', 'isi lemari', 'gulungan di lemari', 'materi apa saja', 'daftar materi', 'ada materi apa', 'gulungan yang ada'] },
  { id: 'cara-baca', t: 'gulungan', q: 'Bagaimana cara membaca gulungan di sini?', k: ['cara membaca', 'cara baca', 'baca gulungan', 'membaca gulungan', 'buka gulungan', 'membuka gulungan', 'di mana lemari', 'dimana lemari', 'lemari gulungan', 'baca materi'],
    a: 'Naiklah ke lantai 2 lewat tangga batu di sudut kiri dekat pintu. Di Ruang Gulungan, lemari gulungan ada di dinding belakang. Berdirilah di depannya lalu tekan "Buka" (atau tombol E), kemudian pilih gulungan yang ingin kamu baca. Cara cepat: buka Daftar Gedung, cari Rumah Ibadat, lalu tekan Masuk.' },
  { id: 'lantai-2', t: 'gulungan', q: 'Ada apa di lantai 2?', k: ['lantai 2', 'lantai dua', 'lantai atas', 'naik ke atas', 'tangga', 'ruang gulungan', 'bet midras', 'ruang belajar'],
    a: 'Lantai 2 adalah Ruang Gulungan, tempat lemari gulungan dan meja baca. Pada zaman itu, rumah ibadat sering memiliki ruang belajar tempat orang membaca dan mempelajari Kitab. Sebuah prasasti dari Yerusalem abad pertama (prasasti Teodotus) menyebut rumah ibadat dibangun "untuk membaca hukum Taurat dan mengajarkan perintah-perintah". Tangganya ada di sudut kiri dekat pintu.' },
  { id: 'apa-gulungan', t: 'gulungan', q: 'Apa itu gulungan kitab?', k: ['apa itu gulungan', 'gulungan kitab', 'gulungan itu apa', 'perkamen', 'papirus', 'kertas zaman dulu'],
    a: 'Pada zaman Alkitab, kitab ditulis pada lembaran kulit binatang (perkamen) atau papirus yang disambung memanjang, lalu digulung pada tongkat kayu. Untuk membaca, gulungan dibuka sampai ke bagian yang dicari. Karena itu Lukas menulis bahwa Yesus "membuka kitab itu" dan menemukan nas yang akan dibaca-Nya.', r: 'Lukas 4:17' },
  { id: 'penyalin', t: 'gulungan', q: 'Siapa yang menyalin gulungan kitab?', k: ['menyalin', 'penyalin', 'juru tulis', 'ahli taurat', 'menulis gulungan', 'ezra'],
    a: 'Gulungan disalin dengan tangan oleh juru tulis atau ahli Taurat yang sangat teliti, huruf demi huruf. Salah satu yang terkenal adalah Ezra, "seorang ahli kitab, mahir dalam Taurat Musa." Ezra juga membacakan Taurat di depan seluruh umat dari atas mimbar kayu.', r: 'Ezra 7:6; Nehemia 8:1-8' },
  { id: 'kitab-dibaca', t: 'gulungan', q: 'Kitab apa yang dibaca di rumah ibadat?', k: ['kitab apa yang dibaca', 'yang dibaca di rumah ibadat', 'taurat dan kitab nabi', 'kitab para nabi'],
    a: 'Yang dibaca adalah hukum Taurat (lima kitab Musa) dan kitab para nabi. Setiap Sabat ada bagian Taurat yang dibacakan, lalu bagian dari kitab para nabi, seperti ketika Yesus membaca dari kitab Yesaya.', r: 'Kisah Para Rasul 13:15; Lukas 4:17' },
  { id: 'taurat', t: 'gulungan', q: 'Apa itu Taurat?', k: ['apa itu taurat', 'taurat', 'hukum taurat', 'lima kitab musa', 'kitab musa'],
    a: 'Taurat adalah lima kitab pertama Alkitab: Kejadian, Keluaran, Imamat, Bilangan, dan Ulangan, yang juga disebut kitab-kitab Musa. Isinya kisah penciptaan, para leluhur Israel, keluarnya Israel dari Mesir, dan hukum-hukum Allah, termasuk Sepuluh Firman.', r: 'Yohanes 1:17; Keluaran 20:1-17' },
  { id: 'sepuluh-firman', t: 'gulungan', q: 'Apa isi Sepuluh Firman?', k: ['sepuluh firman', '10 firman', 'sepuluh hukum', '10 hukum', 'hukum taurat musa', 'loh batu'],
    a: 'Sepuluh Firman diberikan Allah kepada Musa di gunung Sinai. Singkatnya: jangan ada allah lain; jangan membuat patung untuk disembah; jangan menyebut nama TUHAN dengan sembarangan; kuduskan hari Sabat; hormati ayah dan ibu; jangan membunuh; jangan berzinah; jangan mencuri; jangan bersaksi dusta; jangan mengingini milik sesamamu.', r: 'Keluaran 20:1-17' },
  { id: 'jumlah-kitab', t: 'gulungan', q: 'Berapa jumlah kitab dalam Alkitab?', k: ['jumlah kitab', 'berapa kitab', 'ada berapa kitab', '66 kitab', 'enam puluh enam'],
    a: 'Alkitab yang dipakai gereja-gereja Protestan berisi 66 kitab: 39 kitab Perjanjian Lama dan 27 kitab Perjanjian Baru. Alkitab Katolik juga memuat beberapa kitab Deuterokanonika, sehingga jumlahnya lebih banyak. Kitab pertama adalah Kejadian, dan yang terakhir adalah Wahyu.' },
  { id: 'perjanjian-baru', t: 'gulungan', q: 'Apa saja isi Perjanjian Baru?', k: ['perjanjian baru', 'isi perjanjian baru', '27 kitab', 'pb'],
    a: 'Perjanjian Baru berisi 27 kitab: empat Injil (Matius, Markus, Lukas, Yohanes) tentang hidup Yesus, Kisah Para Rasul tentang jemaat mula-mula, 21 surat (dari Paulus, Yakobus, Petrus, Yohanes, Yudas, dan surat Ibrani), serta kitab Wahyu.' },
  { id: 'perjanjian-lama', t: 'gulungan', q: 'Apa saja isi Perjanjian Lama?', k: ['perjanjian lama', 'isi perjanjian lama', '39 kitab', 'pl'],
    a: 'Perjanjian Lama berisi 39 kitab: kitab Taurat (Kejadian sampai Ulangan), kitab sejarah (Yosua sampai Ester), kitab puisi dan hikmat (Ayub, Mazmur, Amsal, Pengkhotbah, Kidung Agung), serta kitab para nabi (Yesaya sampai Maleakhi). Inilah Kitab Suci yang dibaca di rumah ibadat pada zaman Yesus.' },
  { id: 'injil', t: 'gulungan', q: 'Siapa penulis keempat Injil?', k: ['penulis injil', 'empat injil', '4 injil', 'keempat injil', 'apa itu injil', 'injil'],
    a: 'Keempat Injil adalah Matius, Markus, Lukas, dan Yohanes. Kata "Injil" berarti kabar baik, yaitu kabar baik tentang Yesus Kristus. Lukas menulis Injilnya setelah menyelidiki segala peristiwa dengan saksama dari asal mulanya.', r: 'Lukas 1:1-4' },
  { id: 'yesaya', t: 'gulungan', q: 'Siapa nabi Yesaya?', k: ['yesaya', 'nabi yesaya', 'kitab yesaya', 'gulungan yesaya'],
    a: 'Yesaya adalah nabi di Yerusalem kira-kira 700 tahun sebelum Yesus. Kitabnya banyak bernubuat tentang Mesias, misalnya tentang seorang anak yang akan lahir dan hamba TUHAN yang menderita. Yesus membaca dari gulungan Yesaya di Nazaret, dan sida-sida dari Etiopia sedang membaca Yesaya ketika Filipus menemuinya.', r: 'Yesaya 9:5; 53:1-12; Kisah Para Rasul 8:28-35' },
  { id: 'laut-mati', t: 'gulungan', q: 'Apa itu Gulungan Laut Mati?', k: ['laut mati', 'gulungan laut mati', 'qumran', 'dead sea'],
    a: 'Gulungan Laut Mati adalah ratusan gulungan kuno yang ditemukan sejak tahun 1947 di gua-gua dekat Qumran, di tepi Laut Mati. Di antaranya ada gulungan kitab Yesaya yang hampir lengkap dan berumur lebih dari dua ribu tahun. Penemuan ini menunjukkan betapa teliti kitab-kitab itu disalin dari generasi ke generasi.' },
  { id: 'ayat-terpendek', t: 'gulungan', q: 'Apa ayat terpendek dan pasal terpanjang?', k: ['ayat terpendek', 'pasal terpanjang', 'kitab terpanjang', 'pasal terpendek', 'paling panjang', 'paling pendek'],
    a: 'Dalam Alkitab bahasa Indonesia, ayat terpendek adalah "Maka menangislah Yesus" (Yohanes 11:35). Pasal terpanjang adalah Mazmur 119 dengan 176 ayat, dan kitab dengan pasal terbanyak adalah Mazmur dengan 150 pasal. Pasal terpendek adalah Mazmur 117 yang hanya dua ayat.', r: 'Yohanes 11:35; Mazmur 117; Mazmur 119' },
  { id: 'manfaat-firman', t: 'gulungan', q: 'Mengapa kita perlu membaca Kitab Suci?', k: ['mengapa membaca alkitab', 'kenapa membaca alkitab', 'manfaat membaca', 'mengapa perlu membaca', 'diilhamkan allah', 'pentingnya alkitab'],
    a: 'Paulus menulis kepada Timotius bahwa segala tulisan yang diilhamkan Allah bermanfaat untuk mengajar, menyatakan kesalahan, memperbaiki kelakuan, dan mendidik orang dalam kebenaran. Pemazmur pun berkata firman Tuhan adalah pelita bagi kaki dan terang bagi jalan kita.', r: '2 Timotius 3:16-17; Mazmur 119:105' },

  // ---------- Kisah Yesus ----------
  { id: 'lahir', t: 'yesus', q: 'Di mana Yesus lahir?', k: ['yesus lahir', 'kelahiran yesus', 'lahir di mana', 'lahir dimana', 'betlehem', 'palungan', 'natal'],
    a: 'Yesus lahir di Betlehem, kota Daud di tanah Yudea, pada zaman Raja Herodes. Yusuf dan Maria datang ke sana karena sensus yang diperintahkan Kaisar Agustus. Karena tidak ada tempat bagi mereka di rumah penginapan, bayi Yesus dibaringkan di dalam palungan.', r: 'Lukas 2:1-7; Matius 2:1' },
  { id: 'nazaret-besar', t: 'yesus', q: 'Di mana Yesus dibesarkan?', k: ['dibesarkan', 'masa kecil yesus', 'yesus kecil', 'tinggal di nazaret', 'orang nazaret'],
    a: 'Yesus dibesarkan di Nazaret, sebuah kota kecil di Galilea, bersama Maria dan Yusuf. Alkitab berkata Yesus makin bertambah besar dan bertambah hikmat-Nya dan besar-Nya, dan makin dikasihi oleh Allah dan manusia.', r: 'Lukas 2:39-40, 51-52' },
  { id: 'dua-belas-tahun', t: 'yesus', q: 'Apa yang terjadi saat Yesus berumur 12 tahun?', k: ['12 tahun', 'dua belas tahun', 'yesus di bait allah', 'yesus hilang', 'rumah bapa ku'],
    a: 'Saat berumur dua belas tahun, Yesus ikut ke Yerusalem untuk hari raya Paskah. Ketika keluarganya pulang, Ia tinggal di Bait Allah. Setelah tiga hari Maria dan Yusuf menemukan-Nya sedang duduk di tengah-tengah alim ulama, mendengarkan dan bertanya. Yesus berkata, "Tidakkah kamu tahu, bahwa Aku harus berada di dalam rumah Bapa-Ku?"', r: 'Lukas 2:41-52' },
  { id: 'baptis', t: 'yesus', q: 'Bagaimana Yesus dibaptis?', k: ['yesus dibaptis', 'pembaptisan yesus', 'sungai yordan', 'burung merpati', 'inilah anak ku yang kukasihi'],
    a: 'Yesus dibaptis oleh Yohanes Pembaptis di sungai Yordan. Sesudah dibaptis, langit terbuka dan Roh Allah turun seperti burung merpati ke atas-Nya, lalu terdengar suara dari sorga: "Inilah Anak-Ku yang Kukasihi, kepada-Nyalah Aku berkenan."', r: 'Matius 3:13-17' },
  { id: 'pencobaan', t: 'yesus', q: 'Bagaimana Yesus dicobai di padang gurun?', k: ['dicobai', 'pencobaan', 'padang gurun', 'empat puluh hari', '40 hari berpuasa', 'iblis mencobai'],
    a: 'Sesudah dibaptis, Yesus berpuasa empat puluh hari di padang gurun, lalu dicobai Iblis tiga kali: mengubah batu menjadi roti, menjatuhkan diri dari bubungan Bait Allah, dan menyembah Iblis untuk mendapat kerajaan dunia. Setiap kali Yesus menjawab dengan firman: "Ada tertulis..."', r: 'Matius 4:1-11' },
  { id: 'dua-belas-murid', t: 'yesus', q: 'Siapa 12 murid Yesus?', k: ['12 murid', 'dua belas murid', 'murid yesus', 'nama murid', '12 rasul', 'dua belas rasul', 'kedua belas murid'],
    a: 'Kedua belas rasul Yesus adalah:\n• Simon Petrus\n• Andreas, saudaranya\n• Yakobus anak Zebedeus\n• Yohanes, saudaranya\n• Filipus\n• Bartolomeus\n• Tomas\n• Matius, pemungut cukai\n• Yakobus anak Alfeus\n• Tadeus\n• Simon orang Zelot\n• Yudas Iskariot, yang kemudian mengkhianati Yesus', r: 'Matius 10:2-4' },
  { id: 'kana', t: 'yesus', q: 'Apa mukjizat pertama Yesus?', k: ['mukjizat pertama', 'air menjadi anggur', 'air jadi anggur', 'kana', 'pesta perkawinan'],
    a: 'Mukjizat pertama Yesus terjadi di pesta perkawinan di Kana, Galilea. Ketika anggur habis, Yesus menyuruh pelayan mengisi tempayan dengan air, lalu air itu menjadi anggur yang sangat baik. Itulah tanda pertama yang dibuat Yesus untuk menyatakan kemuliaan-Nya, dan murid-murid-Nya percaya kepada-Nya.', r: 'Yohanes 2:1-11' },
  { id: 'lima-ribu', t: 'yesus', q: 'Bagaimana Yesus memberi makan 5.000 orang?', k: ['5000 orang', 'lima ribu', 'lima roti', 'dua ikan', '5 roti', 'memberi makan'],
    a: 'Seorang anak membawa lima roti jelai dan dua ikan. Yesus mengucap syukur lalu membagikannya kepada orang banyak, kira-kira lima ribu laki-laki, belum termasuk perempuan dan anak-anak. Semua makan sampai kenyang, dan sisanya dua belas bakul penuh.', r: 'Yohanes 6:1-14; Matius 14:13-21' },
  { id: 'berjalan-air', t: 'yesus', q: 'Kapan Yesus berjalan di atas air?', k: ['berjalan di atas air', 'jalan di atas air', 'petrus tenggelam', 'danau', 'angin ribut', 'badai'],
    a: 'Suatu malam murid-murid berada di perahu yang diombang-ambingkan gelombang. Yesus datang berjalan di atas air. Petrus ikut berjalan di atas air, tetapi ketika merasakan tiupan angin ia takut dan mulai tenggelam. Yesus memegangnya dan berkata, "Hai orang yang kurang percaya, mengapa engkau bimbang?"', r: 'Matius 14:22-33' },
  { id: 'khotbah-bukit', t: 'yesus', q: 'Apa itu Khotbah di Bukit?', k: ['khotbah di bukit', 'khotbah bukit', 'ucapan bahagia', 'berbahagialah', 'garam dunia', 'terang dunia'],
    a: 'Khotbah di Bukit adalah pengajaran Yesus yang dicatat dalam Matius 5 sampai 7. Isinya antara lain ucapan bahagia ("Berbahagialah orang yang lemah lembut..."), "Kamu adalah garam dunia... terang dunia", Doa Bapa Kami, dan perintah untuk mengasihi musuh.', r: 'Matius 5–7' },
  { id: 'bapa-kami', t: 'yesus', q: 'Bagaimana bunyi Doa Bapa Kami?', k: ['doa bapa kami', 'bapa kami', 'cara berdoa', 'ajarlah kami berdoa'],
    a: 'Bapa kami yang di sorga, dikuduskanlah nama-Mu, datanglah Kerajaan-Mu, jadilah kehendak-Mu di bumi seperti di sorga. Berikanlah kami pada hari ini makanan kami yang secukupnya dan ampunilah kami akan kesalahan kami, seperti kami juga mengampuni orang yang bersalah kepada kami; dan janganlah membawa kami ke dalam pencobaan, tetapi lepaskanlah kami dari pada yang jahat. Karena Engkaulah yang empunya Kerajaan dan kuasa dan kemuliaan sampai selama-lamanya. Amin.', r: 'Matius 6:9-13' },
  { id: 'perumpamaan', t: 'yesus', q: 'Apa itu perumpamaan?', k: ['apa itu perumpamaan', 'perumpamaan', 'penabur', 'biji sesawi', 'mengapa yesus memakai perumpamaan'],
    a: 'Perumpamaan adalah cerita sederhana dari kehidupan sehari-hari yang dipakai Yesus untuk mengajar tentang Kerajaan Allah. Contohnya perumpamaan tentang penabur, biji sesawi, domba yang hilang, orang Samaria yang murah hati, dan anak yang hilang.', r: 'Matius 13:1-34' },
  { id: 'samaria', t: 'yesus', q: 'Ceritakan perumpamaan orang Samaria yang murah hati', k: ['samaria', 'orang samaria', 'murah hati', 'siapakah sesamaku', 'sesamaku'],
    a: 'Seorang ahli Taurat bertanya, "Siapakah sesamaku manusia?" Yesus bercerita tentang seorang yang dirampok dan ditinggalkan setengah mati di jalan ke Yerikho. Seorang imam dan seorang Lewi lewat begitu saja, tetapi seorang Samaria berhenti, merawat lukanya, dan membayar penginapannya. Yesus berkata, "Pergilah, dan perbuatlah demikian!"', r: 'Lukas 10:25-37' },
  { id: 'anak-hilang', t: 'yesus', q: 'Ceritakan perumpamaan anak yang hilang', k: ['anak yang hilang', 'anak hilang', 'anak bungsu', 'bapa yang baik'],
    a: 'Anak bungsu meminta warisannya lalu menghabiskannya di negeri jauh, sampai ia menjaga babi dan kelaparan. Ia menyesal dan pulang. Ketika ia masih jauh, ayahnya berlari mendapatkannya, merangkul dan menciumnya, lalu mengadakan pesta: "Anakku ini telah mati dan menjadi hidup kembali, ia telah hilang dan didapat kembali."', r: 'Lukas 15:11-32' },
  { id: 'domba-hilang', t: 'yesus', q: 'Ceritakan perumpamaan domba yang hilang', k: ['domba yang hilang', 'domba hilang', 'seratus domba', '99 domba', 'sembilan puluh sembilan'],
    a: 'Seorang gembala yang mempunyai seratus domba kehilangan seekor. Ia meninggalkan yang sembilan puluh sembilan dan mencari yang hilang sampai menemukannya, lalu memanggulnya dengan gembira. Yesus berkata, akan ada sukacita di sorga karena satu orang berdosa yang bertobat.', r: 'Lukas 15:3-7' },
  { id: 'lazarus', t: 'yesus', q: 'Bagaimana Lazarus dibangkitkan?', k: ['lazarus', 'betania', 'akulah kebangkitan', 'kebangkitan dan hidup'],
    a: 'Lazarus dari Betania, saudara Marta dan Maria, sudah empat hari dikubur ketika Yesus datang. Yesus berkata kepada Marta, "Akulah kebangkitan dan hidup." Yesus menangis, lalu berseru, "Lazarus, marilah ke luar!" dan Lazarus keluar dari kubur dalam keadaan hidup.', r: 'Yohanes 11:1-44' },
  { id: 'zakheus', t: 'yesus', q: 'Siapa Zakheus?', k: ['zakheus', 'pohon ara', 'yerikho', 'pemungut cukai kepala'],
    a: 'Zakheus adalah kepala pemungut cukai yang kaya di Yerikho. Karena badannya pendek, ia memanjat pohon ara untuk melihat Yesus. Yesus memanggilnya dan menumpang di rumahnya. Zakheus bertobat: ia memberikan separuh hartanya kepada orang miskin dan mengembalikan empat kali lipat kepada orang yang pernah diperasnya.', r: 'Lukas 19:1-10' },
  { id: 'masuk-yerusalem', t: 'yesus', q: 'Bagaimana Yesus masuk ke Yerusalem?', k: ['masuk yerusalem', 'masuk ke yerusalem', 'minggu palma', 'daun palem', 'hosana', 'naik keledai'],
    a: 'Menjelang Paskah, Yesus masuk ke Yerusalem dengan menunggang seekor keledai muda. Orang banyak menghamparkan pakaian dan ranting-ranting di jalan, membawa daun-daun palem, dan berseru, "Hosana bagi Anak Daud, diberkatilah Dia yang datang dalam nama Tuhan!" Peristiwa ini dikenang pada Minggu Palma.', r: 'Matius 21:1-11; Yohanes 12:12-15' },
  { id: 'perjamuan', t: 'yesus', q: 'Apa yang terjadi pada Perjamuan Malam Terakhir?', k: ['perjamuan malam', 'perjamuan terakhir', 'perjamuan kudus', 'membasuh kaki', 'roti dan anggur', 'cawan'],
    a: 'Pada malam sebelum disalibkan, Yesus makan Paskah bersama murid-murid-Nya. Ia membasuh kaki mereka sebagai teladan untuk saling melayani. Lalu Ia mengambil roti dan cawan, mengucap syukur, dan berkata, "Inilah tubuh-Ku... perbuatlah ini menjadi peringatan akan Aku."', r: 'Lukas 22:14-20; Yohanes 13:1-15' },
  { id: 'getsemani', t: 'yesus', q: 'Apa yang terjadi di Taman Getsemani?', k: ['getsemani', 'taman getsemani', 'yesus ditangkap', 'yudas mencium'],
    a: 'Sesudah perjamuan, Yesus berdoa di Getsemani: "Ya Bapa-Ku, jikalau sekiranya mungkin, biarlah cawan ini lalu dari pada-Ku, tetapi janganlah seperti yang Kukehendaki, melainkan seperti yang Engkau kehendaki." Kemudian Yudas datang bersama serombongan orang dan menyerahkan Yesus dengan sebuah ciuman.', r: 'Matius 26:36-50' },
  { id: 'salib', t: 'yesus', q: 'Mengapa Yesus disalibkan?', k: ['disalib', 'disalibkan', 'penyaliban', 'salib', 'golgota', 'jumat agung', 'yesus mati', 'sudah selesai'],
    a: 'Yesus diadili, lalu diserahkan oleh Pontius Pilatus untuk disalibkan di Golgota. Alkitab mengajarkan bahwa Yesus mati untuk menebus dosa manusia: "Karena begitu besar kasih Allah akan dunia ini, sehingga Ia telah mengaruniakan Anak-Nya yang tunggal." Sebelum menyerahkan nyawa-Nya, Yesus berkata, "Sudah selesai."', r: 'Yohanes 19:16-30; Yohanes 3:16' },
  { id: 'bangkit', t: 'yesus', q: 'Bagaimana Yesus bangkit?', k: ['yesus bangkit', 'kebangkitan yesus', 'kubur kosong', 'paskah', 'hari ketiga'],
    a: 'Pada hari pertama minggu itu, pagi-pagi benar, Maria Magdalena dan perempuan-perempuan lain datang ke kubur dan mendapati kubur itu kosong. Malaikat berkata, "Ia tidak ada di sini, sebab Ia telah bangkit." Yesus kemudian menampakkan diri kepada Maria Magdalena dan kepada murid-murid-Nya.', r: 'Matius 28:1-10; Yohanes 20:1-18' },
  { id: 'naik-sorga', t: 'yesus', q: 'Bagaimana Yesus naik ke sorga?', k: ['naik ke sorga', 'kenaikan', 'terangkat ke sorga', 'naik ke surga', 'bukit zaitun'],
    a: 'Selama empat puluh hari sesudah bangkit, Yesus berulang-ulang menampakkan diri kepada murid-murid-Nya. Lalu di Bukit Zaitun, dekat Yerusalem, Ia terangkat disaksikan mereka, dan awan menutup-Nya dari pandangan. Dua malaikat berkata bahwa Yesus akan datang kembali dengan cara yang sama.', r: 'Kisah Para Rasul 1:3, 9-12' },
  { id: 'amanat-agung', t: 'yesus', q: 'Apa itu Amanat Agung?', k: ['amanat agung', 'jadikanlah semua bangsa murid', 'pergilah jadikanlah'],
    a: 'Amanat Agung adalah perintah Yesus sebelum naik ke sorga: "Karena itu pergilah, jadikanlah semua bangsa murid-Ku dan baptislah mereka dalam nama Bapa dan Anak dan Roh Kudus, dan ajarlah mereka melakukan segala sesuatu yang telah Kuperintahkan kepadamu. Dan ketahuilah, Aku menyertai kamu senantiasa sampai kepada akhir zaman."', r: 'Matius 28:19-20' },
  { id: 'hukum-utama', t: 'yesus', q: 'Apa hukum yang terutama?', k: ['hukum yang terutama', 'hukum terutama', 'hukum kasih', 'kasihilah sesamamu', 'kasihilah tuhan allahmu'],
    a: 'Yesus berkata, "Kasihilah Tuhan, Allahmu, dengan segenap hatimu dan dengan segenap jiwamu dan dengan segenap akal budimu." Itulah hukum yang terutama dan yang pertama. Hukum yang kedua: "Kasihilah sesamamu manusia seperti dirimu sendiri."', r: 'Matius 22:37-39' },
  { id: 'siapa-yesus', t: 'yesus', q: 'Siapakah Yesus?', k: ['siapa yesus', 'siapakah yesus', 'yesus itu siapa', 'mesias', 'kristus', 'anak allah'],
    a: 'Alkitab memperkenalkan Yesus sebagai Mesias (Kristus), Anak Allah yang hidup, yang datang untuk menyelamatkan manusia. Ketika Yesus bertanya kepada murid-murid-Nya, "Siapakah Aku ini?" Petrus menjawab, "Engkau adalah Mesias, Anak Allah yang hidup!"', r: 'Matius 16:15-16; Yohanes 3:16' },

  // ---------- Tokoh Alkitab ----------
  { id: 'petrus', t: 'tokoh', q: 'Siapa Petrus?', k: ['petrus', 'simon petrus', 'kefas', 'menyangkal yesus', 'menyangkal tiga kali'],
    a: 'Petrus (Simon) adalah nelayan dari Galilea yang dipanggil Yesus menjadi penjala manusia. Yesus menamainya Kefas atau Petrus, artinya batu. Ia pernah menyangkal Yesus tiga kali, tetapi diampuni dan dipulihkan. Pada hari Pentakosta Petrus berkhotbah, dan kira-kira tiga ribu orang bertobat.', r: 'Yohanes 1:42; Lukas 22:54-62; Kisah Para Rasul 2:14-41' },
  { id: 'yohanes-rasul', t: 'tokoh', q: 'Siapa rasul Yohanes?', k: ['rasul yohanes', 'yohanes anak zebedeus', 'murid yang dikasihi', 'anak anak guruh'],
    a: 'Yohanes adalah anak Zebedeus dan saudara Yakobus, nelayan yang dipanggil Yesus. Bersama Petrus dan Yakobus ia termasuk murid yang paling dekat dengan Yesus. Injil Yohanes menyebut dirinya "murid yang dikasihi Yesus". Menurut tradisi gereja, ia menulis Injil Yohanes, tiga surat Yohanes, dan kitab Wahyu.', r: 'Markus 1:19-20; Yohanes 21:20-24' },
  { id: 'paulus', t: 'tokoh', q: 'Siapa Paulus?', k: ['paulus', 'saulus', 'rasul paulus', 'tarsus'],
    a: 'Paulus, yang dulu bernama Saulus dari Tarsus, adalah orang Farisi yang menganiaya jemaat. Dalam perjalanan ke Damsyik ia bertemu Yesus yang bangkit dan bertobat. Ia menjadi rasul bagi bangsa-bangsa lain, melakukan tiga perjalanan pekabaran Injil, dan menulis banyak surat dalam Perjanjian Baru.', r: 'Kisah Para Rasul 9:1-22; Galatia 1:13-16' },
  { id: 'maria', t: 'tokoh', q: 'Siapa Maria ibu Yesus?', k: ['maria ibu yesus', 'ibu yesus', 'malaikat gabriel', 'aku ini adalah hamba tuhan', 'maria'],
    a: 'Maria adalah perempuan muda dari Nazaret yang bertunangan dengan Yusuf. Malaikat Gabriel memberitahukan bahwa ia akan mengandung dari Roh Kudus dan melahirkan Yesus. Maria menjawab, "Sesungguhnya aku ini adalah hamba Tuhan; jadilah padaku menurut perkataanmu itu."', r: 'Lukas 1:26-38' },
  { id: 'yusuf', t: 'tokoh', q: 'Siapa Yusuf suami Maria?', k: ['yusuf suami maria', 'ayah yesus', 'tukang kayu', 'yusuf'],
    a: 'Yusuf adalah tukang kayu dari keturunan Daud, tunangan Maria. Ia seorang yang tulus hati. Melalui mimpi, malaikat Tuhan menyuruhnya mengambil Maria sebagai istrinya dan menamai anak itu Yesus. Yusuf juga membawa keluarganya mengungsi ke Mesir untuk menyelamatkan Yesus dari Herodes.', r: 'Matius 1:18-25; 2:13-15' },
  { id: 'yohanes-pembaptis', t: 'tokoh', q: 'Siapa Yohanes Pembaptis?', k: ['yohanes pembaptis', 'pembaptis', 'anak domba allah', 'zakharia', 'elisabet', 'belalang dan madu'],
    a: 'Yohanes Pembaptis adalah anak imam Zakharia dan Elisabet. Ia berkhotbah di padang gurun Yudea dan membaptis orang di sungai Yordan untuk mempersiapkan jalan bagi Tuhan. Ketika melihat Yesus, ia berkata, "Lihatlah Anak domba Allah, yang menghapus dosa dunia." Ia kemudian dipenggal atas perintah Herodes.', r: 'Lukas 1:5-17; Yohanes 1:29; Markus 6:17-29' },
  { id: 'maria-magdalena', t: 'tokoh', q: 'Siapa Maria Magdalena?', k: ['maria magdalena', 'magdalena', 'magdala'],
    a: 'Maria Magdalena berasal dari Magdala di tepi danau Galilea. Yesus telah membebaskannya dari tujuh roh jahat, lalu ia ikut melayani Yesus. Ia menyaksikan penyaliban, dan pada pagi Paskah ia menjadi orang pertama yang bertemu Yesus yang telah bangkit.', r: 'Lukas 8:2; Yohanes 20:11-18' },
  { id: 'yudas', t: 'tokoh', q: 'Siapa Yudas Iskariot?', k: ['yudas iskariot', 'yudas', 'pengkhianat', 'tiga puluh uang perak', '30 uang perak', 'mengkhianati yesus'],
    a: 'Yudas Iskariot adalah salah satu dari dua belas murid yang memegang kas. Ia setuju menyerahkan Yesus kepada imam-imam kepala dengan bayaran tiga puluh uang perak, lalu menunjukkan Yesus dengan sebuah ciuman di Getsemani. Kemudian ia menyesal, mengembalikan uang itu, dan menggantung diri.', r: 'Matius 26:14-16, 47-50; 27:3-5' },
  { id: 'tomas', t: 'tokoh', q: 'Siapa Tomas?', k: ['tomas', 'thomas', 'ragu ragu', 'tuhanku dan allahku'],
    a: 'Tomas, yang disebut Didimus, adalah salah satu dari dua belas murid. Ia tidak mau percaya Yesus bangkit sebelum melihat bekas paku di tangan-Nya. Delapan hari kemudian Yesus menampakkan diri, dan Tomas berseru, "Ya Tuhanku dan Allahku!" Yesus berkata, "Berbahagialah mereka yang tidak melihat, namun percaya."', r: 'Yohanes 20:24-29' },
  { id: 'matius', t: 'tokoh', q: 'Siapa Matius?', k: ['matius', 'lewi', 'pemungut cukai'],
    a: 'Matius (disebut juga Lewi) adalah pemungut cukai yang sedang duduk di rumah cukai ketika Yesus berkata kepadanya, "Ikutlah Aku." Ia langsung berdiri dan mengikut Yesus, lalu mengadakan perjamuan bersama banyak pemungut cukai dan orang berdosa. Injil pertama memakai namanya.', r: 'Matius 9:9-13; Lukas 5:27-29' },
  { id: 'nikodemus', t: 'tokoh', q: 'Siapa Nikodemus?', k: ['nikodemus', 'dilahirkan kembali', 'lahir baru', 'datang pada waktu malam', 'yohanes 3 16'],
    a: 'Nikodemus adalah orang Farisi dan pemimpin agama Yahudi yang datang kepada Yesus pada waktu malam. Yesus berkata kepadanya bahwa orang harus dilahirkan kembali untuk melihat Kerajaan Allah. Dalam percakapan itulah tercatat ayat terkenal Yohanes 3:16. Kelak Nikodemus ikut menguburkan Yesus.', r: 'Yohanes 3:1-21; 19:39' },
  { id: 'pilatus', t: 'tokoh', q: 'Siapa Pontius Pilatus?', k: ['pilatus', 'pontius pilatus', 'membasuh tangan', 'wali negeri'],
    a: 'Pontius Pilatus adalah wali negeri Romawi di Yudea. Ia tidak menemukan kesalahan pada Yesus, tetapi karena takut pada orang banyak, ia membasuh tangannya dan menyerahkan Yesus untuk disalibkan. Di atas salib ia memasang tulisan "Yesus orang Nazaret, Raja orang Yahudi."', r: 'Matius 27:11-26; Yohanes 19:19' },
  { id: 'stefanus', t: 'tokoh', q: 'Siapa Stefanus?', k: ['stefanus', 'martir pertama', 'dirajam', 'dilempari batu'],
    a: 'Stefanus adalah salah satu dari tujuh orang yang dipilih untuk melayani jemaat di Yerusalem, seorang yang penuh iman dan Roh Kudus. Ia dirajam sampai mati karena kesaksiannya tentang Yesus, sehingga dikenal sebagai martir pertama. Sebelum meninggal ia berdoa, "Tuhan, janganlah tanggungkan dosa ini kepada mereka!"', r: 'Kisah Para Rasul 6:1-8:1' },
  { id: 'barnabas', t: 'tokoh', q: 'Siapa Barnabas?', k: ['barnabas', 'anak penghiburan', 'yusuf barnabas'],
    a: 'Barnabas, artinya "anak penghiburan", adalah seorang Lewi dari Siprus yang menjual ladangnya untuk jemaat. Ia memperkenalkan Paulus kepada para rasul ketika orang lain masih takut kepadanya, lalu menemani Paulus dalam perjalanan pekabaran Injil yang pertama.', r: 'Kisah Para Rasul 4:36-37; 9:26-27; 13:1-3' },
  { id: 'timotius', t: 'tokoh', q: 'Siapa Timotius?', k: ['timotius', 'eunike', 'lois', 'anak rohani'],
    a: 'Timotius adalah pemuda dari Listra yang menjadi rekan sekerja Paulus. Sejak kecil ia mengenal Kitab Suci dari neneknya Lois dan ibunya Eunike. Paulus menulis dua surat kepadanya dan berpesan, "Jangan seorang pun menganggap engkau rendah karena engkau muda."', r: 'Kisah Para Rasul 16:1-3; 2 Timotius 1:5; 1 Timotius 4:12' },
  { id: 'lidia', t: 'tokoh', q: 'Siapa Lidia?', k: ['lidia', 'kain ungu', 'penjual kain', 'tiatira'],
    a: 'Lidia adalah penjual kain ungu dari kota Tiatira yang beribadah kepada Allah. Di tepi sungai di Filipi, ia mendengarkan Paulus, dan Tuhan membuka hatinya. Ia dan seisi rumahnya dibaptis, dan rumahnya menjadi tempat persekutuan jemaat di Filipi.', r: 'Kisah Para Rasul 16:13-15, 40' },
  { id: 'abraham', t: 'tokoh', q: 'Siapa Abraham?', k: ['abraham', 'abram', 'bapa orang beriman', 'ishak', 'sara'],
    a: 'Abraham dipanggil Allah untuk meninggalkan negerinya menuju negeri yang akan ditunjukkan kepadanya, dengan janji, "Olehmu semua kaum di muka bumi akan mendapat berkat." Ia percaya kepada TUHAN, dan dari dia lahir Ishak. Karena imannya, Abraham disebut bapa orang beriman.', r: 'Kejadian 12:1-3; 15:6; Roma 4:11' },
  { id: 'musa', t: 'tokoh', q: 'Siapa Musa?', k: ['musa', 'keluar dari mesir', 'laut teberau', 'gunung sinai', 'semak duri'],
    a: 'Musa adalah pemimpin yang dipakai Allah untuk membawa bangsa Israel keluar dari perbudakan di Mesir. Allah memanggilnya dari semak duri yang menyala, membelah Laut Teberau, dan di gunung Sinai memberikan Sepuluh Firman melalui dia. Lima kitab Taurat disebut kitab-kitab Musa.', r: 'Keluaran 3:1-10; 14:21-22; 20:1-17' },
  { id: 'daud', t: 'tokoh', q: 'Siapa Raja Daud?', k: ['daud', 'raja daud', 'goliat', 'gembala muda', 'anak daud'],
    a: 'Daud adalah gembala muda dari Betlehem yang mengalahkan raksasa Goliat dengan umban dan batu karena percaya kepada TUHAN. Ia kemudian menjadi raja Israel dan menulis banyak mazmur, misalnya Mazmur 23 "TUHAN adalah gembalaku". Yesus lahir dari keturunan Daud, sehingga disebut Anak Daud.', r: '1 Samuel 17; Mazmur 23; Matius 1:1' },

  // ---------- Jemaat Mula-mula ----------
  { id: 'pentakosta', t: 'jemaat', q: 'Apa yang terjadi pada hari Pentakosta?', k: ['pentakosta', 'roh kudus turun', 'lidah lidah api', 'lidah seperti nyala api', 'bahasa lain'],
    a: 'Pada hari Pentakosta, murid-murid berkumpul di Yerusalem. Tiba-tiba turun bunyi seperti tiupan angin keras, dan tampak lidah-lidah seperti nyala api hinggap pada mereka. Mereka dipenuhi Roh Kudus dan berkata-kata dalam bahasa-bahasa lain. Petrus berkhotbah, dan kira-kira tiga ribu orang memberi diri dibaptis.', r: 'Kisah Para Rasul 2:1-41' },
  { id: 'jemaat-pertama', t: 'jemaat', q: 'Bagaimana kehidupan jemaat pertama?', k: ['jemaat pertama', 'jemaat mula mula', 'kehidupan jemaat', 'bertekun', 'memecahkan roti'],
    a: 'Jemaat pertama di Yerusalem bertekun dalam pengajaran rasul-rasul dan dalam persekutuan, memecahkan roti, dan berdoa. Mereka berbagi harta sesuai keperluan masing-masing, berkumpul di Bait Allah, dan makan bersama dengan gembira dan tulus hati. Tiap hari Tuhan menambah jumlah mereka.', r: 'Kisah Para Rasul 2:41-47' },
  { id: 'damsyik', t: 'jemaat', q: 'Bagaimana Saulus bertobat?', k: ['saulus bertobat', 'pertobatan saulus', 'pertobatan paulus', 'damsyik', 'jalan ke damsyik', 'ananias', 'mengapa engkau menganiaya aku'],
    a: 'Saulus sedang dalam perjalanan ke Damsyik untuk menangkap pengikut Yesus. Tiba-tiba cahaya dari langit mengelilinginya dan terdengar suara, "Saulus, Saulus, mengapa engkau menganiaya Aku?" Ia menjadi buta tiga hari, sampai Ananias menumpangkan tangan atasnya. Ia dapat melihat lagi, dibaptis, dan langsung memberitakan Yesus.', r: 'Kisah Para Rasul 9:1-22' },
  { id: 'perjalanan-paulus', t: 'jemaat', q: 'Ke mana saja perjalanan Paulus?', k: ['perjalanan paulus', 'perjalanan pekabaran injil', 'perjalanan misi', 'tiga perjalanan', 'misi paulus'],
    a: 'Paulus melakukan tiga perjalanan pekabaran Injil. Pertama bersama Barnabas ke Siprus dan Galatia. Kedua bersama Silas ke Filipi, Tesalonika, Berea, Atena, dan Korintus. Ketiga, ia lama tinggal di Efesus. Akhirnya ia dibawa sebagai tahanan ke Roma dan tetap memberitakan Injil di sana.', r: 'Kisah Para Rasul 13–14; 15:36–18:22; 18:23–21:17; 27–28' },
  { id: 'penjara-filipi', t: 'jemaat', q: 'Apa yang terjadi pada Paulus dan Silas di penjara?', k: ['paulus dan silas', 'silas', 'penjara filipi', 'paulus dipenjara', 'gempa bumi', 'kepala penjara'],
    a: 'Di Filipi, Paulus dan Silas dipukul dan dipasung di penjara. Tengah malam mereka berdoa dan menyanyikan puji-pujian. Tiba-tiba terjadi gempa bumi, pintu penjara terbuka, dan belenggu terlepas. Kepala penjara bertanya, "Apakah yang harus aku perbuat, supaya aku selamat?" Jawab mereka, "Percayalah kepada Tuhan Yesus Kristus dan engkau akan selamat."', r: 'Kisah Para Rasul 16:22-34' },
  { id: 'kristen', t: 'jemaat', q: 'Di mana murid-murid pertama kali disebut Kristen?', k: ['disebut kristen', 'nama kristen', 'kristen pertama', 'antiokhia', 'kristen'],
    a: 'Di Antiokhia, murid-murid untuk pertama kalinya disebut Kristen. Barnabas dan Paulus mengajar jemaat di sana selama satu tahun penuh, dan dari Antiokhia pula Paulus dan Barnabas diutus untuk perjalanan pekabaran Injil pertama.', r: 'Kisah Para Rasul 11:25-26; 13:1-3' },
  { id: 'kornelius', t: 'jemaat', q: 'Siapa Kornelius?', k: ['kornelius', 'kaisarea', 'injil untuk bangsa lain', 'bangsa bangsa lain'],
    a: 'Kornelius adalah perwira Romawi di Kaisarea yang saleh dan takut akan Allah. Melalui penglihatan, Allah mempertemukannya dengan Petrus. Saat Petrus berkhotbah, Roh Kudus turun atas Kornelius dan seisi rumahnya. Petrus pun mengerti bahwa Allah tidak membedakan orang: Injil juga untuk bangsa-bangsa lain.', r: 'Kisah Para Rasul 10' },
  { id: 'sida-sida', t: 'jemaat', q: 'Siapa sida-sida dari Etiopia?', k: ['sida sida', 'etiopia', 'filipus', 'kereta'],
    a: 'Sida-sida itu adalah pembesar yang mengurus perbendaharaan Ratu Kandake dari Etiopia. Dalam perjalanan pulang dari Yerusalem, ia membaca gulungan kitab Yesaya di keretanya. Filipus bertanya, "Mengertikah tuan apa yang tuan baca itu?" lalu menjelaskan bahwa nas itu tentang Yesus. Sida-sida itu percaya dan dibaptis.', r: 'Kisah Para Rasul 8:26-40' },
  { id: 'kapal-karam', t: 'jemaat', q: 'Bagaimana Paulus mengalami kapal karam?', k: ['kapal karam', 'malta', 'ular beludak', 'paulus ke roma', 'badai di laut'],
    a: 'Sebagai tahanan, Paulus dibawa dengan kapal ke Roma. Badai besar menyerang selama berhari-hari, tetapi Paulus menguatkan semua orang karena malaikat Allah berjanji tidak ada yang akan binasa. Kapal itu karam, dan semua 276 orang selamat sampai ke pulau Malta. Di sana Paulus tidak celaka ketika dipagut ular beludak.', r: 'Kisah Para Rasul 27–28:6' },
  { id: 'surat-paulus', t: 'jemaat', q: 'Apa saja surat-surat Paulus?', k: ['surat paulus', 'surat surat paulus', 'surat kiriman', '13 surat'],
    a: 'Tiga belas surat Perjanjian Baru memakai nama Paulus: Roma, 1 dan 2 Korintus, Galatia, Efesus, Filipi, Kolose, 1 dan 2 Tesalonika, 1 dan 2 Timotius, Titus, dan Filemon. Surat-surat itu ditulis untuk menguatkan, mengajar, dan menegur jemaat-jemaat yang ia layani.' },
  { id: 'buah-roh', t: 'jemaat', q: 'Apa saja buah Roh?', k: ['buah roh', 'galatia 5', 'kasih sukacita damai sejahtera'],
    a: 'Buah Roh ialah kasih, sukacita, damai sejahtera, kesabaran, kemurahan, kebaikan, kesetiaan, kelemahlembutan, dan penguasaan diri. Paulus menulis bahwa tidak ada hukum yang menentang hal-hal itu.', r: 'Galatia 5:22-23' },
  { id: 'kasih', t: 'jemaat', q: 'Apa kata Alkitab tentang kasih?', k: ['tentang kasih', 'kasih itu sabar', '1 korintus 13', 'arti kasih', 'kasih'],
    a: 'Kasih itu sabar; kasih itu murah hati; ia tidak cemburu. Ia tidak memegahkan diri dan tidak sombong. Ia tidak melakukan yang tidak sopan dan tidak mencari keuntungan diri sendiri. Kasih menutupi segala sesuatu, percaya segala sesuatu, mengharapkan segala sesuatu, sabar menanggung segala sesuatu. Yang paling besar di antara iman, pengharapan, dan kasih adalah kasih.', r: '1 Korintus 13:4-7, 13' },
  { id: 'wahyu', t: 'jemaat', q: 'Siapa yang menulis kitab Wahyu?', k: ['kitab wahyu', 'wahyu', 'patmos', 'langit yang baru'],
    a: 'Kitab Wahyu ditulis oleh Yohanes ketika berada di pulau Patmos karena firman Allah dan kesaksian tentang Yesus. Isinya penglihatan tentang kemenangan Kristus, dan ditutup dengan janji langit yang baru dan bumi yang baru, di mana Allah menghapus segala air mata.', r: 'Wahyu 1:9; 21:1-4' }
];

// ---------- Pencocokan pertanyaan ----------
// Kata umum yang tidak dipakai untuk mencocokkan pertanyaan
const STOP = new Set(('apa apakah siapa siapakah yang di ke dari itu ini adalah ialah dan atau dengan untuk bagaimana gimana kenapa mengapa kapan ' +
  'mana saja aku saya kamu kau anda tolong jelaskan ceritakan cerita tentang ada berapa tuh dong sih ya kah lah juga pada oleh sebagai ' +
  'akan sudah telah bisa boleh mau ingin tahu beri berikan tau dia mereka kita kami nya').split(' '));

// Singkatan dan kata gaul yang sering diketik
const SLANG = { aja: 'saja', yg: 'yang', dmn: 'dimana', gmn: 'bagaimana', gimana: 'bagaimana', knp: 'kenapa', sapa: 'siapa', dgn: 'dengan', utk: 'untuk', surga: 'sorga', ibadah: 'ibadat' };
export function normalizeAsk(text) {
  return String(text || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ').split(' ').filter(Boolean)
    .map((w) => SLANG[w] || w)
    .map((w) => (w.length > 5 ? w.replace(/(nya|lah|kah)$/, '') : w)).join(' ');
}
// Selisih satu huruf (salah ketik ringan): sisip, hapus, atau ganti satu huruf
function nearWord(a, b) {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 5) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}
function hasPhrase(words, phrase) {
  const p = normalizeAsk(phrase).split(' ');
  for (let s = 0; s + p.length <= words.length; s++) if (p.every((w, i) => nearWord(words[s + i], w))) return true;
  return false;
}
// Nilai kecocokan satu entri: kata kunci (frasa lebih panjang = nilai lebih besar) + kata penting dari pertanyaannya
function scoreEntry(e, words) {
  let s = 0;
  e.k.forEach((k) => { if (hasPhrase(words, k)) s = Math.max(s, 3 + (k.split(' ').length - 1) * 2); });
  const content = new Set(words.filter((w) => !STOP.has(w)));
  const own = [...new Set(normalizeAsk(e.q).split(' ').filter((w) => !STOP.has(w)))];
  const hit = own.filter((w) => [...content].some((c) => nearWord(c, w))).length;
  s += hit;
  if (own.length && hit === own.length && content.size === own.length) s += 4; // pertanyaan sama persis dengan menu
  return s;
}
// Cari jawaban paling cocok. Hasil null = tidak ada yang cukup cocok.
export function findAsafAnswer(text) {
  const words = normalizeAsk(text).split(' ').filter(Boolean);
  if (!words.length) return null;
  let best = null, bestScore = 0;
  ASAF_QA.forEach((e) => { const s = scoreEntry(e, words); if (s > bestScore) { best = e; bestScore = s; } });
  return bestScore >= 3 ? best : null;
}
// Pertanyaan lain dari topik yang sama (atau dari topik lain bila habis), tanpa yang sudah ditanyakan
export function relatedAsaf(entry, asked = new Set(), count = 3) {
  const pool = ASAF_QA.filter((e) => e.t && e.id !== (entry && entry.id) && !asked.has(e.id));
  const same = entry && entry.t ? pool.filter((e) => e.t === entry.t) : [];
  return [...same, ...pool.filter((e) => !same.includes(e))].slice(0, count);
}
// Jawaban "gulungan apa saja": dibuat dari daftar materi yang terbit
export function scrollListAnswer(materials) {
  if (!materials.length) return 'Lemari gulungan masih kosong. Gulungan baru akan muncul setelah materi buatan tim Logos LAB disetujui Pakar dan Ketua Tim.';
  const list = materials.slice(0, 15).map((m) => '• ' + m.title).join('\n');
  const more = materials.length > 15 ? '\n• dan ' + (materials.length - 15) + ' gulungan lainnya' : '';
  return 'Di lemari Ruang Gulungan (lantai 2) ada ' + materials.length + ' gulungan:\n' + list + more + '\nNaiklah lewat tangga di sudut kiri dekat pintu, lalu tekan "Buka" di depan lemari.';
}
