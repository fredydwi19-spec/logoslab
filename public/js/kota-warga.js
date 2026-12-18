// Percakapan warga Logos World (Yerusalem). Teks ini konten belajar: mohon diperiksa Pakar sebelum diubah.
// Setiap warga: name (nama tampilan), role (pekerjaan), lines (kalimat yang tampil satu per satu), ref (ayat rujukan).
// Kalimat berupa uraian bebas, bukan kutipan persis dari terjemahan tertentu.

// Warga yang berjalan (urutan sama dengan jalur di kota-logos.js)
export const WALKERS = [
  { name: 'Natan', role: 'Peziarah', ref: 'Yohanes 5:1-9',
    lines: ['Aku sedang menuju Kolam Betesda, dekat Pintu Gerbang Domba. Kolam itu punya lima serambi.',
      'Di sana Yesus bertemu seorang yang sudah tiga puluh delapan tahun sakit. Yesus berkata kepadanya: "Bangunlah, angkatlah tilammu dan berjalanlah." Seketika orang itu sembuh.'] },
  { name: 'Rut', role: 'Penjual kain', ref: 'Yohanes 1:29',
    lines: ['Di Pasar Domba orang membeli domba untuk dipersembahkan di Bait Allah.',
      'Yohanes Pembaptis pernah menunjuk kepada Yesus dan berkata: "Lihatlah Anak domba Allah, yang menghapus dosa dunia."'] },
  { name: 'Yonatan', role: 'Tukang batu', ref: '2 Samuel 5:6-7; Yohanes 9:1-7',
    lines: ['Kota Daud adalah bagian tertua Yerusalem. Raja Daud merebut kubu Sion dari orang Yebus.',
      'Di ujung selatannya ada Kolam Siloam. Yesus menyuruh seorang yang buta sejak lahir membasuh mukanya di sana, lalu orang itu dapat melihat.'] },
  { name: 'Tobia', role: 'Juru tulis', ref: 'Matius 26:57-58',
    lines: ['Di Kota Atas tinggal para imam dan orang-orang terpandang.',
      'Pada malam Yesus ditangkap, Ia dibawa ke rumah Imam Besar Kayafas. Petrus mengikuti dari jauh sampai ke halaman rumah itu.'] },
  { name: 'Salome', role: 'Peziarah', ref: 'Lukas 22:39-42; Kisah Para Rasul 1:9-12',
    lines: ['Aku mau ke Bukit Zaitun, di seberang Lembah Kidron, lewat Gerbang Timur.',
      'Di Taman Getsemani Yesus berdoa: "Bukanlah kehendak-Ku, melainkan kehendak-Mulah yang terjadi."',
      'Dari Bukit Zaitun pula Yesus terangkat ke surga, disaksikan murid-murid-Nya.'] },
  { name: 'Asyer', role: 'Pemilik keledai', ref: 'Zakharia 9:9; Matius 21:1-11',
    lines: ['Keledaiku ini kuat membawa barang dari Gerbang Lembah sampai ke pasar.',
      'Nabi Zakharia menubuatkan seorang Raja yang datang dengan lemah lembut, menunggang keledai.',
      'Nubuat itu digenapi ketika Yesus masuk ke Yerusalem. Orang banyak menghamparkan pakaian di jalan dan berseru: "Hosana bagi Anak Daud!"'] },
  { name: 'Eliab', role: 'Penjaga gerbang', ref: 'Nehemia 6:15; 8:1-3',
    lines: ['Tembok dan gerbang kota ini dulu pernah runtuh. Nehemia mengajak rakyat membangunnya kembali, dan pekerjaan itu selesai dalam lima puluh dua hari.',
      'Sesudah itu, di lapangan depan Gerbang Air, Ezra membacakan kitab Taurat kepada seluruh bangsa dari pagi sampai tengah hari.'] },
  { name: 'Debora', role: 'Peziarah', ref: 'Lukas 2:41-52',
    lines: ['Setiap tahun keluarga kami datang ke Yerusalem untuk merayakan Paskah.',
      'Ketika Yesus berumur dua belas tahun, Ia tinggal di Bait Allah. Ia duduk di tengah para alim ulama, mendengarkan mereka dan mengajukan pertanyaan.'] },
  { name: 'Yakin', role: 'Peziarah', ref: 'Mazmur 122:1-2',
    lines: ['Aku bersukacita ketika diajak pergi ke rumah TUHAN!',
      'Itu kata-kata Mazmur 122, salah satu nyanyian ziarah. Para peziarah menyanyikannya sambil berjalan naik ke Yerusalem.'] },
  { name: 'Lewi', role: 'Pedagang rempah', ref: 'Kisah Para Rasul 2:1-11',
    lines: ['Lima puluh hari setelah Paskah, kota ini penuh orang dari banyak bangsa untuk hari raya Pentakosta.',
      'Pada hari itu Roh Kudus turun atas murid-murid Yesus. Orang-orang dari berbagai negeri mendengar mereka memberitakan perbuatan besar Allah dalam bahasa mereka masing-masing.'] }
];

// Pedagang di pasar
export const MERCHANTS = [
  { name: 'Obed', role: 'Pedagang permata', ref: 'Matius 13:45-46',
    lines: ['Yesus pernah bercerita tentang pedagang seperti aku.',
      'Kerajaan Sorga seumpama seorang pedagang yang mencari mutiara yang indah. Setelah menemukan satu mutiara yang sangat berharga, ia menjual seluruh miliknya lalu membeli mutiara itu.'] },
  { name: 'Tirza', role: 'Penjual tempayan', ref: 'Yohanes 4:13-14',
    lines: ['Tempayanku cocok untuk menimba air di sumur.',
      'Yesus pernah berkata kepada seorang perempuan Samaria di tepi sumur: siapa yang minum air yang Ia berikan tidak akan haus lagi, karena air itu menjadi mata air yang memancar sampai kepada hidup yang kekal.'] },
  { name: 'Elkana', role: 'Pedagang minyak', ref: 'Markus 12:41-44',
    lines: ['Di dekat peti persembahan Bait Allah, Yesus memperhatikan orang-orang memberi.',
      'Seorang janda miskin memasukkan dua peser. Kata Yesus, janda itu memberi lebih banyak daripada semua orang, sebab ia memberi dari kekurangannya, seluruh nafkahnya.'] },
  { name: 'Lea', role: 'Penjual roti', ref: 'Yohanes 6:35',
    lines: ['Roti jelai hangat, baru keluar dari tungku!',
      'Yesus berkata: "Akulah roti hidup. Siapa yang datang kepada-Ku tidak akan lapar lagi, dan siapa yang percaya kepada-Ku tidak akan haus lagi."'] }
];

// Imam di pelataran Bait Allah
export const PRIESTS = [
  { name: 'Imam Ezer', role: 'Imam', ref: 'Ezra 6:15; Yohanes 2:19-21',
    lines: ['Bait Allah ini dibangun kembali setelah bangsa kami pulang dari pembuangan, lalu terus diperindah selama puluhan tahun.',
      'Yesus pernah berkata: "Rombak Bait Allah ini, dan dalam tiga hari Aku akan mendirikannya kembali." Yang Ia maksudkan adalah tubuh-Nya sendiri.'] },
  { name: 'Imam Malkia', role: 'Imam', ref: 'Keluaran 29:38-39; Matius 21:12-13',
    lines: ['Di mezbah ini korban dipersembahkan setiap pagi dan setiap petang.',
      'Yesus pernah mengusir para pedagang dan penukar uang dari pelataran ini. Kata-Nya: "Rumah-Ku akan disebut rumah doa."'] }
];

// Gembala di padang luar Gerbang Air
export const SHEPHERD = { name: 'Efraim', role: 'Gembala', ref: 'Lukas 2:8-11; Yohanes 10:11',
  lines: ['Domba-dombaku mengenal suaraku dan mengikuti aku.',
    'Di padang dekat Betlehem, malaikat memberitakan kepada para gembala bahwa Juruselamat telah lahir.',
    'Yesus berkata: "Akulah gembala yang baik. Gembala yang baik memberikan nyawanya bagi domba-dombanya."'] };
