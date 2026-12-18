// Isi draf MATERI AWAL Rumah Ibadat (tahap 22): 8 materi manual Perjanjian Baru untuk mahasiswa/anak muda.
// Dipakai oleh src/db/seed/buatMateriAwal.ts (bun run db:materi-awal). Draf ini disusun dengan bantuan AI,
// jadi WAJIB ditinjau Pakar (ketepatan isi dan ayat) sebelum terbit. Isi sub-bab berupa teks biasa
// (baris kosong = paragraf baru); kata di glosarium otomatis diberi penjelasan saat disentuh pembaca.

export type MateriAwal = {
  judul: string;
  deskripsi: string;
  bagian: { judul: string; isi: string }[];
  glosarium: { kata: string; arti: string }[];
};

export const MATERI_AWAL: MateriAwal[] = [
  {
    judul: "Kelahiran Yesus: Allah Datang Mendekat",
    deskripsi: "Kisah kelahiran Yesus menurut Injil Lukas dan Matius: perjalanan ke Betlehem, kabar bagi para gembala, dan orang Majus yang mencari Raja. (Lukas 2:1-20; Matius 1:18-2:12)",
    bagian: [
      {
        judul: "Perjalanan ke Betlehem",
        isi: `Lukas membuka kisahnya dengan peristiwa besar dunia: Kaisar Agustus memerintahkan pendaftaran penduduk di seluruh wilayah kekuasaan Romawi (Lukas 2:1-3). Karena perintah itu, Yusuf berangkat dari Nazaret di Galilea ke Betlehem di Yudea, kota Daud, bersama Maria, tunangannya, yang sedang mengandung.

Di Betlehem, saat tiba waktunya, Maria melahirkan anak sulungnya. Ia membungkus bayi itu dengan lampin dan membaringkannya di dalam palungan, karena tidak ada tempat bagi mereka di rumah penginapan (Lukas 2:6-7).

Perhatikan kontrasnya: kaisar yang berkuasa memerintah dari istana, sedangkan Raja yang dijanjikan Allah lahir di tempat yang sederhana. Matius menambahkan bahwa kelahiran ini menggenapi nubuat tentang Imanuel, yang berarti "Allah menyertai kita" (Matius 1:23).`,
      },
      {
        judul: "Kabar Baik bagi Para Gembala",
        isi: `Pada malam itu ada gembala-gembala yang menjaga kawanan ternak di padang dekat Betlehem. Malaikat Tuhan datang dan berkata bahwa telah lahir Juruselamat, yaitu Kristus, Tuhan, di kota Daud (Lukas 2:8-11). Tandanya sederhana: seorang bayi yang dibungkus lampin dan terbaring di dalam palungan.

Lalu sejumlah besar bala tentara sorga memuji Allah: "Kemuliaan bagi Allah di tempat yang mahatinggi dan damai sejahtera di bumi di antara manusia yang berkenan kepada-Nya" (Lukas 2:14).

Para gembala segera pergi, menemukan Maria, Yusuf, dan bayi itu, lalu menceritakan apa yang mereka dengar. Menarik bahwa kabar pertama ini diberikan kepada para gembala, orang biasa yang sedang bekerja, bukan kepada para pemimpin. Maria sendiri menyimpan semua perkara itu di dalam hatinya dan merenungkannya (Lukas 2:19).`,
      },
      {
        judul: "Orang Majus Mencari Raja",
        isi: `Matius mencatat kisah lain: orang-orang Majus dari Timur datang ke Yerusalem dan bertanya, "Di manakah Dia, raja orang Yahudi yang baru dilahirkan itu?" Mereka telah melihat bintang-Nya dan datang untuk menyembah Dia (Matius 2:1-2).

Raja Herodes terkejut. Para imam kepala dan ahli Taurat menunjuk nubuat nabi Mikha bahwa pemimpin umat Allah akan datang dari Betlehem (Matius 2:4-6). Bintang itu menuntun orang Majus sampai ke rumah tempat Anak itu berada. Mereka sujud menyembah dan mempersembahkan emas, kemenyan, dan mur (Matius 2:11). Dalam mimpi mereka diperingatkan agar tidak kembali kepada Herodes.

Berpikir kritis: Matius menyebut orang Majus masuk ke sebuah "rumah", dan Alkitab tidak menyebut jumlah mereka. Gambaran "tiga orang Majus di kandang" lebih banyak berasal dari tradisi. Membaca teks dengan teliti menolong kita membedakan isi Alkitab dari kebiasaan cerita.`,
      },
      {
        judul: "Untuk Direnungkan",
        isi: `Allah tidak datang dengan cara yang dibayangkan banyak orang. Ia hadir sebagai bayi di palungan, diberitakan kepada gembala, dan dicari oleh orang asing dari jauh.

1. Siapa saja dalam kisah ini yang menyambut Yesus, dan siapa yang merasa terancam? Apa yang membedakan sikap mereka?

2. Maria "menyimpan dan merenungkan" peristiwa yang belum ia pahami sepenuhnya. Apa yang sedang perlu kamu renungkan dalam hidupmu sekarang?

3. Nama Imanuel berarti Allah menyertai kita. Di bagian mana dalam minggu ini kamu paling membutuhkan penyertaan itu?`,
      },
    ],
    glosarium: [
      { kata: "Imanuel", arti: "Nama yang berarti \"Allah menyertai kita\", dari nubuat Yesaya 7:14 yang dikutip dalam Matius 1:23." },
      { kata: "palungan", arti: "Tempat makanan ternak. Bayi Yesus dibaringkan di sana karena tidak ada tempat di rumah penginapan (Lukas 2:7)." },
      { kata: "lampin", arti: "Kain pembungkus bayi yang biasa dipakai pada zaman itu." },
      { kata: "Majus", arti: "Orang-orang bijak dari Timur yang mempelajari bintang; mereka datang untuk menyembah Raja yang baru lahir (Matius 2:1-12)." },
      { kata: "kota Daud", arti: "Sebutan untuk Betlehem, kota asal Raja Daud. Mesias dinantikan datang dari keturunan Daud." },
    ],
  },
  {
    judul: "Baptisan dan Pencobaan Yesus",
    deskripsi: "Yohanes Pembaptis menyiapkan jalan, Yesus dibaptis di Sungai Yordan, lalu dicobai Iblis di padang gurun. (Matius 3:1-4:11)",
    bagian: [
      {
        judul: "Yohanes Pembaptis Menyiapkan Jalan",
        isi: `Sebelum Yesus mulai melayani, Yohanes Pembaptis tampil di padang gurun Yudea dan menyerukan: "Bertobatlah, sebab Kerajaan Sorga sudah dekat!" (Matius 3:1-2). Penampilannya mencolok: jubah dari bulu unta, ikat pinggang kulit, dan makanannya belalang serta madu hutan (Matius 3:4).

Banyak orang datang, mengaku dosa, lalu dibaptis di Sungai Yordan. Namun Yohanes tidak ingin menjadi pusat perhatian. Ia berkata bahwa sesudah dia akan datang Seorang yang lebih berkuasa, yang akan membaptis dengan Roh Kudus dan dengan api (Matius 3:11).

Tugas Yohanes jelas: menyiapkan hati orang banyak untuk menyambut Yesus. Pertobatan yang ia serukan bukan sekadar menyesal, melainkan berbalik arah dan menunjukkan buah yang sesuai (Matius 3:8).`,
      },
      {
        judul: "Yesus Dibaptis di Sungai Yordan",
        isi: `Yesus datang dari Galilea ke Sungai Yordan untuk dibaptis oleh Yohanes. Yohanes mencegah-Nya: "Akulah yang perlu dibaptis oleh-Mu, dan Engkau yang datang kepadaku?" Yesus menjawab bahwa hal itu patut dilakukan untuk menggenapkan seluruh kehendak Allah (Matius 3:13-15).

Sesudah dibaptis, langit terbuka, Roh Allah turun seperti burung merpati ke atas-Nya, dan terdengar suara dari sorga: "Inilah Anak-Ku yang Kukasihi, kepada-Nyalah Aku berkenan" (Matius 3:16-17).

Yesus tidak berdosa, tetapi Ia memilih berdiri bersama orang-orang yang datang untuk bertobat. Di peristiwa ini juga tampak Bapa yang berbicara, Anak yang dibaptis, dan Roh yang turun.`,
      },
      {
        judul: "Empat Puluh Hari di Padang Gurun",
        isi: `Sesudah baptisan, Roh membawa Yesus ke padang gurun untuk dicobai Iblis. Ia berpuasa empat puluh hari empat puluh malam, lalu merasa lapar (Matius 4:1-2). Ada tiga pencobaan:

Pertama, mengubah batu menjadi roti. Yesus menjawab dengan Ulangan 8:3: manusia hidup bukan dari roti saja, tetapi dari setiap firman yang keluar dari mulut Allah.

Kedua, menjatuhkan diri dari bubungan Bait Allah supaya malaikat menatang-Nya. Iblis bahkan mengutip Mazmur. Yesus menjawab dengan Ulangan 6:16: jangan mencobai Tuhan, Allahmu.

Ketiga, menyembah Iblis untuk mendapatkan semua kerajaan dunia. Yesus menjawab dengan Ulangan 6:13: sembahlah Tuhan, Allahmu, dan hanya kepada Dia sajalah engkau berbakti. Lalu Iblis meninggalkan-Nya (Matius 4:3-11).

Berpikir kritis: Iblis juga bisa mengutip ayat. Yesus melawannya bukan dengan potongan ayat, melainkan dengan memahami maksud firman Allah secara utuh.`,
      },
      {
        judul: "Untuk Direnungkan",
        isi: `Sebelum melayani banyak orang, Yesus lebih dulu menegaskan siapa diri-Nya di hadapan Bapa dan setia di tengah pencobaan.

1. Pencobaan pertama menyentuh kebutuhan, yang kedua menyentuh keinginan untuk diakui, dan yang ketiga menyentuh kekuasaan. Pencobaan mana yang paling sering kamu hadapi?

2. Yohanes berkata bahwa ia hanya penunjuk jalan bagi Yesus. Bagaimana kamu bisa menunjuk kepada Yesus tanpa menjadikan dirimu pusat perhatian?

3. Ayat apa yang bisa kamu ingat dan pegang saat sedang dicobai minggu ini?`,
      },
    ],
    glosarium: [
      { kata: "Bertobatlah", arti: "Seruan untuk berbalik dari dosa kepada Allah: mengubah pikiran dan arah hidup, bukan hanya merasa menyesal." },
      { kata: "Yordan", arti: "Sungai utama di tanah Israel yang mengalir dari utara ke Laut Mati; tempat Yohanes membaptis." },
      { kata: "Iblis", arti: "Musuh Allah yang mencobai manusia agar tidak taat kepada Allah (Matius 4:1)." },
      { kata: "bubungan Bait Allah", arti: "Bagian tertinggi kompleks Bait Allah di Yerusalem." },
    ],
  },
  {
    judul: "Ucapan Bahagia: Garam dan Terang Dunia",
    deskripsi: "Pembukaan Khotbah di Bukit: siapa yang disebut berbahagia oleh Yesus, dan apa artinya menjadi garam dan terang dunia. (Matius 5:1-16)",
    bagian: [
      {
        judul: "Khotbah di Bukit",
        isi: `Ketika Yesus melihat orang banyak, Ia naik ke atas bukit, lalu duduk. Murid-murid-Nya datang kepada-Nya, dan Ia mulai mengajar mereka (Matius 5:1-2). Pengajaran yang dicatat dalam Matius 5 sampai 7 ini dikenal sebagai Khotbah di Bukit.

Bagian pembukaannya disebut Ucapan Bahagia. Setiap kalimat dimulai dengan kata "Berbahagialah", lalu menyebut kelompok orang yang sering dianggap lemah atau kalah, dan diakhiri dengan janji Allah bagi mereka.

Ucapan Bahagia bukan daftar syarat untuk masuk sorga, melainkan gambaran tentang orang-orang yang hidup di bawah pemerintahan Allah, yaitu Kerajaan Sorga.`,
      },
      {
        judul: "Siapa yang Disebut Berbahagia?",
        isi: `Yesus menyebut berbahagia (Matius 5:3-12):

- orang yang miskin di hadapan Allah, karena merekalah yang empunya Kerajaan Sorga;
- orang yang berdukacita, karena mereka akan dihibur;
- orang yang lemah lembut, karena mereka akan memiliki bumi;
- orang yang lapar dan haus akan kebenaran, karena mereka akan dipuaskan;
- orang yang murah hatinya, karena mereka akan beroleh kemurahan;
- orang yang suci hatinya, karena mereka akan melihat Allah;
- orang yang membawa damai, karena mereka akan disebut anak-anak Allah;
- orang yang dianiaya oleh sebab kebenaran, karena merekalah yang empunya Kerajaan Sorga.

Lalu Yesus berbicara langsung kepada murid-murid: berbahagialah kamu jika karena Dia kamu dicela dan dianiaya, sebab upahmu besar di sorga.

Berpikir kritis: dunia sering menyebut bahagia orang yang kuat, kaya, dan dipuji. Yesus membalik ukuran itu. Kebahagiaan yang Ia maksud berasal dari hubungan dengan Allah, bukan dari keadaan.`,
      },
      {
        judul: "Garam dan Terang Dunia",
        isi: `Sesudah Ucapan Bahagia, Yesus berkata kepada murid-murid-Nya: "Kamu adalah garam dunia" dan "Kamu adalah terang dunia" (Matius 5:13-14). Perhatikan, Yesus tidak berkata "jadilah", tetapi "kamu adalah". Itu identitas yang sudah diberikan.

Garam memberi rasa dan mengawetkan. Jika garam menjadi tawar, ia tidak berguna lagi. Terang tidak untuk disembunyikan: kota di atas gunung tidak mungkin tersembunyi, dan orang tidak menyalakan pelita lalu menaruhnya di bawah gantang, tetapi di atas kaki dian.

Tujuannya dijelaskan di Matius 5:16: supaya orang melihat perbuatan baik kita dan memuliakan Bapa di sorga. Jadi terang itu menunjuk kepada Allah, bukan kepada diri sendiri.`,
      },
      {
        judul: "Untuk Direnungkan",
        isi: `Ucapan Bahagia mengajak kita melihat hidup dari sudut pandang Allah.

1. Ucapan Bahagia mana yang paling menantang ukuran sukses yang kamu pegang selama ini?

2. Di kampus, kos, atau keluarga, di mana kamu bisa menjadi "garam" yang membuat suasana lebih baik?

3. Apa satu perbuatan baik sederhana yang bisa kamu lakukan minggu ini supaya orang lain melihat kasih Allah?`,
      },
    ],
    glosarium: [
      { kata: "Kerajaan Sorga", arti: "Pemerintahan Allah atas hidup umat-Nya. Matius memakai istilah ini (Injil lain menyebut Kerajaan Allah)." },
      { kata: "miskin di hadapan Allah", arti: "Orang yang sadar dirinya tidak punya apa-apa untuk dibanggakan di hadapan Allah dan bergantung sepenuhnya kepada-Nya." },
      { kata: "lemah lembut", arti: "Rendah hati dan tidak memaksakan kehendak; bukan lemah, tetapi kuat yang terkendali." },
      { kata: "gantang", arti: "Wadah takaran untuk biji-bijian. Menaruh pelita di bawah gantang berarti menutupi cahayanya." },
      { kata: "kaki dian", arti: "Tempat menaruh pelita supaya cahayanya menerangi seluruh rumah." },
    ],
  },
  {
    judul: "Perumpamaan Penabur",
    deskripsi: "Benih yang sama jatuh di empat jenis tanah. Yesus menjelaskan bagaimana firman diterima dan berbuah. (Matius 13:1-23)",
    bagian: [
      {
        judul: "Yesus Mengajar dengan Perumpamaan",
        isi: `Suatu hari Yesus duduk di tepi danau, dan orang banyak berkerumun. Ia naik ke perahu dan mengajar orang banyak yang berdiri di pantai. Ia menyampaikan banyak hal dalam perumpamaan (Matius 13:1-3).

Perumpamaan adalah cerita sederhana dari kehidupan sehari-hari, seperti bertani, menjala ikan, atau mencari barang hilang, yang dipakai untuk menjelaskan kebenaran tentang Kerajaan Sorga.

Murid-murid bertanya mengapa Yesus berbicara dengan perumpamaan. Yesus menjawab bahwa rahasia Kerajaan Sorga diberikan kepada mereka yang mau datang dan mencari tahu, sedangkan orang yang tidak sungguh mendengar tetap tidak mengerti (Matius 13:10-13). Perumpamaan mengundang pendengar untuk merenung dan bertanya lebih jauh.`,
      },
      {
        judul: "Empat Jenis Tanah",
        isi: `Seorang penabur keluar untuk menabur benih (Matius 13:3-8).

Sebagian benih jatuh di pinggir jalan, lalu burung datang dan memakannya.

Sebagian jatuh di tanah yang berbatu-batu. Benih itu cepat tumbuh karena tanahnya tipis, tetapi layu ketika matahari terbit karena tidak berakar.

Sebagian jatuh di tengah semak duri, lalu semak itu tumbuh dan menghimpitnya sampai mati.

Sebagian lagi jatuh di tanah yang baik dan berbuah: ada yang seratus kali lipat, ada yang enam puluh, ada yang tiga puluh.

Yesus menutup dengan kalimat: "Siapa bertelinga, hendaklah ia mendengar!" (Matius 13:9). Benihnya sama; yang berbeda adalah tanahnya.`,
      },
      {
        judul: "Arti Perumpamaan",
        isi: `Yesus sendiri menjelaskan perumpamaan ini (Matius 13:18-23). Benih adalah firman tentang Kerajaan Sorga.

Pinggir jalan: orang yang mendengar tetapi tidak mengerti, lalu si jahat merampas apa yang ditaburkan di hatinya.

Tanah berbatu: orang yang menerima firman dengan gembira, tetapi tidak berakar. Ketika datang penindasan atau penganiayaan karena firman itu, ia segera murtad.

Semak duri: orang yang mendengar firman, tetapi kekhawatiran dunia ini dan tipu daya kekayaan menghimpit firman itu sehingga tidak berbuah.

Tanah yang baik: orang yang mendengar firman dan mengerti, lalu berbuah.

Berpikir kritis: perumpamaan ini tidak hanya mengelompokkan orang lain. Hati yang sama bisa menjadi tanah yang berbeda di masa yang berbeda. Pertanyaannya: tanah seperti apa hatiku hari ini?`,
      },
      {
        judul: "Untuk Direnungkan",
        isi: `Firman Allah ditaburkan dengan murah hati, tetapi kita diajak memperhatikan keadaan hati kita.

1. Hal apa yang paling sering menjadi "semak duri" bagimu: kekhawatiran tentang kuliah, uang, masa depan, atau hal lain?

2. Apa yang bisa membuat firman berakar lebih dalam di hidupmu, misalnya kebiasaan membaca, berdiskusi, atau berdoa?

3. Jika hidupmu berbuah, siapa yang ikut merasakan buahnya?`,
      },
    ],
    glosarium: [
      { kata: "perumpamaan", arti: "Cerita sederhana dari kehidupan sehari-hari yang dipakai Yesus untuk menjelaskan kebenaran tentang Kerajaan Allah." },
      { kata: "penabur", arti: "Petani yang menebarkan benih dengan tangan di ladang." },
      { kata: "murtad", arti: "Meninggalkan iman atau berbalik dari Allah." },
      { kata: "firman", arti: "Perkataan Allah. Dalam perumpamaan ini, firman tentang Kerajaan Sorga digambarkan sebagai benih." },
    ],
  },
  {
    judul: "Lima Roti dan Dua Ikan",
    deskripsi: "Yesus memberi makan lima ribu orang, lalu mengajar bahwa Dialah Roti Hidup. (Yohanes 6:1-15, 26-35)",
    bagian: [
      {
        judul: "Orang Banyak di Tepi Danau",
        isi: `Yesus menyeberang ke seberang danau Galilea, yaitu danau Tiberias. Orang banyak mengikuti Dia karena mereka melihat tanda-tanda yang Ia lakukan pada orang sakit. Yesus naik ke atas gunung dan duduk bersama murid-murid-Nya. Saat itu hari raya Paskah sudah dekat (Yohanes 6:1-4).

Melihat orang banyak berbondong-bondong datang, Yesus bertanya kepada Filipus: "Di manakah kita akan membeli roti, supaya mereka ini dapat makan?" Yohanes mencatat bahwa Yesus bertanya untuk mencobai Filipus, sebab Ia sendiri tahu apa yang akan Ia lakukan (Yohanes 6:5-6).

Filipus menghitung: roti seharga dua ratus dinar pun tidak cukup, meskipun masing-masing hanya mendapat sedikit (Yohanes 6:7). Jawabannya masuk akal, tetapi ia lupa siapa yang sedang bertanya.`,
      },
      {
        judul: "Lima Roti dan Dua Ikan",
        isi: `Andreas datang membawa kabar: "Di sini ada seorang anak, yang mempunyai lima roti jelai dan dua ikan; tetapi apakah artinya itu untuk orang sebanyak ini?" (Yohanes 6:8-9).

Yesus menyuruh orang banyak duduk di rumput. Jumlah laki-laki saja kira-kira lima ribu orang. Yesus mengambil roti itu, mengucap syukur, lalu membagi-bagikannya, demikian juga ikannya, sebanyak yang mereka kehendaki (Yohanes 6:10-11).

Setelah semua kenyang, Yesus menyuruh murid-murid mengumpulkan potongan yang lebih supaya tidak ada yang terbuang. Terkumpul dua belas bakul penuh (Yohanes 6:12-13).

Orang banyak berkata bahwa Yesus adalah nabi yang akan datang ke dunia, dan mereka hendak menjadikan-Nya raja dengan paksa. Yesus justru menyingkir seorang diri ke gunung (Yohanes 6:14-15).`,
      },
      {
        judul: "Akulah Roti Hidup",
        isi: `Keesokan harinya orang banyak mencari Yesus lagi. Yesus berkata bahwa mereka mencari-Nya bukan karena memahami tanda itu, melainkan karena mereka makan roti dan kenyang. Ia mengajak mereka bekerja bukan untuk makanan yang dapat binasa, melainkan untuk makanan yang bertahan sampai hidup yang kekal (Yohanes 6:26-27).

Mereka mengingat manna yang dimakan nenek moyang mereka di padang gurun. Yesus menjelaskan bahwa roti yang sejati datang dari Bapa. Lalu Ia berkata: "Akulah roti hidup; barangsiapa datang kepada-Ku, ia tidak akan lapar lagi, dan barangsiapa percaya kepada-Ku, ia tidak akan haus lagi" (Yohanes 6:35).

Berpikir kritis: Injil Yohanes menyebut mukjizat sebagai "tanda". Tanda selalu menunjuk kepada sesuatu yang lebih besar. Mukjizat roti ini menunjuk kepada Yesus sendiri sebagai pemberi hidup.`,
      },
      {
        judul: "Untuk Direnungkan",
        isi: `Yesus memakai bekal kecil seorang anak untuk memberi makan banyak orang, lalu mengajak mereka mencari Dia lebih dari sekadar roti.

1. Seperti Filipus, kapan terakhir kali kamu hanya menghitung kemampuan sendiri dan lupa melibatkan Tuhan?

2. "Lima roti dan dua ikan" apa yang kamu punya (waktu, kemampuan, barang) yang bisa kamu serahkan untuk dipakai menolong orang lain?

3. Apakah kamu mencari Yesus karena apa yang Ia berikan, atau karena siapa Dia?`,
      },
    ],
    glosarium: [
      { kata: "danau Tiberias", arti: "Nama lain danau Galilea, diambil dari kota Tiberias yang dibangun untuk menghormati Kaisar Tiberius." },
      { kata: "dinar", arti: "Mata uang perak Romawi; satu dinar kira-kira upah sehari seorang pekerja (Matius 20:2)." },
      { kata: "jelai", arti: "Sejenis gandum yang lebih murah; roti jelai biasa dimakan orang sederhana." },
      { kata: "manna", arti: "Makanan dari Allah yang turun setiap pagi bagi bangsa Israel selama di padang gurun (Keluaran 16)." },
      { kata: "Paskah", arti: "Hari raya Yahudi untuk mengenang pembebasan Israel dari perbudakan di Mesir." },
    ],
  },
  {
    judul: "Salib dan Kubur yang Kosong",
    deskripsi: "Penyaliban Yesus di Golgota, kematian-Nya, dan kabar kebangkitan pada hari pertama minggu itu. (Lukas 23:33-24:12)",
    bagian: [
      {
        judul: "Di Tempat yang Bernama Tengkorak",
        isi: `Yesus dibawa ke tempat yang bernama Tengkorak, lalu disalibkan di sana bersama dua orang penjahat, seorang di sebelah kanan dan seorang di sebelah kiri-Nya (Lukas 23:33). Injil Yohanes menyebut tempat itu dalam bahasa Ibrani: Golgota (Yohanes 19:17).

Di atas kepala-Nya ada tulisan: "Inilah raja orang Yahudi" (Lukas 23:38). Para pemimpin, prajurit, dan salah seorang penjahat mengejek Dia: jika Ia Mesias, selamatkanlah diri-Mu.

Penjahat yang lain menegur temannya. Ia mengakui bahwa mereka dihukum karena perbuatan mereka, sedangkan Yesus tidak berbuat salah. Lalu ia berkata, "Yesus, ingatlah akan aku, apabila Engkau datang sebagai Raja." Yesus menjawab, "Sesungguhnya hari ini juga engkau akan ada bersama-sama dengan Aku di dalam Firdaus" (Lukas 23:39-43).`,
      },
      {
        judul: "Tabir Bait Suci Terbelah",
        isi: `Kira-kira jam dua belas, kegelapan meliputi seluruh daerah itu sampai jam tiga, dan matahari tidak bersinar. Tabir Bait Suci terbelah dua (Lukas 23:44-45).

Yesus berseru dengan suara nyaring: "Ya Bapa, ke dalam tangan-Mu Kuserahkan nyawa-Ku." Sesudah berkata demikian, Ia menyerahkan nyawa-Nya (Lukas 23:46).

Kepala pasukan Romawi yang melihat semua itu memuliakan Allah dan berkata, "Sungguh, orang ini adalah orang benar!" Perempuan-perempuan yang mengikuti Yesus dari Galilea melihat semua itu dari jauh (Lukas 23:47-49). Yusuf dari Arimatea kemudian meminta mayat Yesus dan membaringkan-Nya di kubur yang belum pernah dipakai, menjelang hari Sabat (Lukas 23:50-54).

Tabir itu memisahkan ruang mahakudus di Bait Allah. Terbelahnya tabir sering dipahami sebagai tanda bahwa jalan kepada Allah kini terbuka melalui kematian Yesus (bandingkan Ibrani 10:19-20).`,
      },
      {
        judul: "Kubur yang Kosong",
        isi: `Pada hari pertama minggu itu, pagi-pagi benar, para perempuan datang ke kubur membawa rempah-rempah yang telah mereka siapkan. Mereka mendapati batu sudah terguling dan mayat Yesus tidak ada (Lukas 24:1-3).

Dua orang berpakaian berkilau-kilauan berdiri di dekat mereka dan berkata: "Mengapa kamu mencari Dia yang hidup, di antara orang mati? Ia tidak ada di sini, Ia telah bangkit" (Lukas 24:5-6). Mereka diingatkan akan perkataan Yesus di Galilea bahwa Ia harus disalibkan dan bangkit pada hari ketiga.

Maria Magdalena, Yohana, Maria ibu Yakobus, dan perempuan lain menceritakannya kepada para rasul, tetapi para rasul menganggapnya omong kosong. Petrus berlari ke kubur, melihat hanya kain kapan, lalu pulang dengan heran (Lukas 24:10-12).

Berpikir kritis: saksi pertama kebangkitan adalah para perempuan, padahal kesaksian perempuan saat itu sering diremehkan. Injil tetap mencatatnya apa adanya.`,
      },
      {
        judul: "Untuk Direnungkan",
        isi: `Paulus menyebut berita ini sebagai yang terutama: Kristus telah mati karena dosa-dosa kita, dikuburkan, dan dibangkitkan pada hari ketiga, sesuai dengan Kitab Suci (1 Korintus 15:3-4).

1. Penjahat di salib hanya bisa meminta "ingatlah akan aku", dan Yesus menyambutnya. Apa artinya bagimu bahwa kasih Allah tidak bergantung pada masa lalu seseorang?

2. Para rasul awalnya ragu terhadap kabar kebangkitan. Keraguan apa yang kamu miliki, dan dengan siapa kamu bisa membicarakannya?

3. Jika Yesus sungguh bangkit, apa yang berubah dalam caramu memandang kegagalan, penderitaan, atau kematian?`,
      },
    ],
    glosarium: [
      { kata: "Golgota", arti: "Kata Ibrani/Aram yang berarti \"Tengkorak\"; bukit di luar Yerusalem tempat Yesus disalibkan (Yohanes 19:17)." },
      { kata: "Firdaus", arti: "Taman; dipakai untuk menyebut tempat kebahagiaan bersama Allah." },
      { kata: "Tabir Bait Suci", arti: "Tirai tebal di Bait Allah yang memisahkan ruang mahakudus, tempat yang hanya boleh dimasuki imam besar setahun sekali." },
      { kata: "Sabat", arti: "Hari ketujuh (Sabtu), hari perhentian umat Yahudi; dimulai sejak Jumat petang." },
      { kata: "kain kapan", arti: "Kain linen pembungkus jenazah." },
    ],
  },
  {
    judul: "Pentakosta dan Jemaat Mula-mula",
    deskripsi: "Roh Kudus dicurahkan pada hari Pentakosta, Petrus berkhotbah, dan jemaat pertama hidup bersekutu. (Kisah Para Rasul 2)",
    bagian: [
      {
        judul: "Roh Kudus Dicurahkan",
        isi: `Ketika tiba hari Pentakosta, semua murid berkumpul di satu tempat. Tiba-tiba terdengar bunyi dari langit seperti tiupan angin keras yang memenuhi seluruh rumah. Tampak lidah-lidah seperti nyala api yang bertebaran dan hinggap pada mereka masing-masing. Mereka penuh dengan Roh Kudus dan mulai berbicara dalam bahasa-bahasa lain (Kisah Para Rasul 2:1-4).

Saat itu Yerusalem dipenuhi orang Yahudi yang saleh dari berbagai bangsa. Mereka heran karena masing-masing mendengar para murid berbicara dalam bahasa mereka sendiri tentang perbuatan-perbuatan besar Allah (Kisah Para Rasul 2:5-11).

Ada yang bertanya-tanya, "Apa artinya ini?", tetapi ada juga yang mengejek, "Mereka sedang mabuk oleh anggur manis" (Kisah Para Rasul 2:12-13).`,
      },
      {
        judul: "Khotbah Petrus",
        isi: `Petrus berdiri bersama kesebelas rasul dan berbicara dengan suara nyaring. Mereka tidak mabuk, katanya, karena hari baru pukul sembilan pagi. Yang terjadi adalah penggenapan nubuat nabi Yoel bahwa Allah akan mencurahkan Roh-Nya ke atas semua manusia (Kisah Para Rasul 2:14-18).

Petrus lalu memberitakan Yesus dari Nazaret: Ia disalibkan, tetapi Allah membangkitkan-Nya, dan para rasul adalah saksinya (Kisah Para Rasul 2:22-24, 32).

Hati para pendengar sangat terharu, dan mereka bertanya, "Apakah yang harus kami perbuat?" Petrus menjawab: "Bertobatlah dan hendaklah kamu masing-masing memberi dirimu dibaptis dalam nama Yesus Kristus untuk pengampunan dosamu, maka kamu akan menerima karunia Roh Kudus" (Kisah Para Rasul 2:37-38). Pada hari itu kira-kira tiga ribu orang ditambahkan kepada jumlah mereka (Kisah Para Rasul 2:41).

Berpikir kritis: Petrus yang dulu menyangkal Yesus tiga kali kini berani bersaksi di depan banyak orang. Apa yang membuatnya berubah?`,
      },
      {
        judul: "Hidup Jemaat Mula-mula",
        isi: `Kisah Para Rasul 2:41-47 menggambarkan kehidupan jemaat pertama. Mereka bertekun dalam empat hal: pengajaran rasul-rasul, persekutuan, memecahkan roti, dan berdoa (Kisah Para Rasul 2:42).

Mereka juga saling berbagi. Semua orang yang percaya tetap bersatu, dan mereka menjual harta milik lalu membagikannya kepada semua orang sesuai keperluan masing-masing (Kisah Para Rasul 2:44-45).

Setiap hari mereka berkumpul di Bait Allah, memecahkan roti di rumah masing-masing secara bergilir, dan makan bersama dengan gembira dan tulus hati. Mereka disukai semua orang, dan tiap-tiap hari Tuhan menambah jumlah mereka dengan orang yang diselamatkan (Kisah Para Rasul 2:46-47).

Gereja tidak dimulai dari gedung, tetapi dari orang-orang yang diubahkan Roh Kudus dan hidup bersama.`,
      },
      {
        judul: "Untuk Direnungkan",
        isi: `Roh Kudus memampukan murid-murid untuk bersaksi dan membentuk komunitas yang saling peduli.

1. Dari empat hal yang ditekuni jemaat mula-mula (pengajaran, persekutuan, memecahkan roti, doa), mana yang paling perlu kamu kembangkan?

2. Jemaat mula-mula berbagi sesuai keperluan sesama. Bentuk berbagi apa yang realistis kamu lakukan bersama teman-temanmu?

3. Seperti Petrus, apakah ada hal yang dulu membuatmu takut atau gagal, tetapi kini bisa menjadi kesaksian tentang pertolongan Allah?`,
      },
    ],
    glosarium: [
      { kata: "Pentakosta", arti: "Hari raya Yahudi lima puluh hari sesudah Paskah, juga disebut hari raya Tujuh Minggu atau hari raya panen." },
      { kata: "rasul", arti: "Orang yang diutus. Dipakai untuk kedua belas murid yang diutus Yesus menjadi saksi-Nya." },
      { kata: "persekutuan", arti: "Kebersamaan orang percaya yang saling berbagi hidup, iman, dan kebutuhan." },
      { kata: "memecahkan roti", arti: "Makan bersama; dalam jemaat mula-mula juga merujuk pada perjamuan untuk mengenang Yesus." },
    ],
  },
  {
    judul: "Buah Roh: Hidup Dipimpin oleh Roh",
    deskripsi: "Paulus menjelaskan kemerdekaan Kristen, pergumulan antara Roh dan daging, dan sembilan wujud buah Roh. (Galatia 5:13-26)",
    bagian: [
      {
        judul: "Dipanggil untuk Merdeka",
        isi: `Paulus menulis kepada jemaat di Galatia: "Saudara-saudara, memang kamu telah dipanggil untuk merdeka." Namun kemerdekaan itu jangan dipakai sebagai kesempatan untuk hidup dalam dosa. Sebaliknya, layanilah seorang akan yang lain oleh kasih (Galatia 5:13).

Paulus merangkum seluruh hukum Taurat dalam satu firman: "Kasihilah sesamamu manusia seperti dirimu sendiri!" (Galatia 5:14). Ia juga memberi peringatan: jika kamu saling menggigit dan saling menelan, awaslah supaya kamu jangan saling membinasakan (Galatia 5:15).

Berpikir kritis: kemerdekaan dalam Kristus bukan bebas melakukan apa saja, melainkan bebas dari perbudakan dosa supaya bisa mengasihi dan melayani.`,
      },
      {
        judul: "Roh dan Daging",
        isi: `Paulus menasihatkan: "Hiduplah oleh Roh, maka kamu tidak akan menuruti keinginan daging" (Galatia 5:16). Keduanya saling berlawanan (Galatia 5:17).

Yang Paulus maksud dengan daging bukan tubuh jasmani, melainkan kecenderungan manusia yang berpusat pada diri sendiri dan menjauh dari Allah. Ia menyebut contoh perbuatan daging, antara lain percabulan, penyembahan berhala, perseteruan, perselisihan, iri hati, amarah, kepentingan diri sendiri, roh pemecah, kemabukan, dan pesta pora (Galatia 5:19-21).

Perhatikan bahwa daftar itu tidak hanya berisi dosa yang "kelihatan besar". Iri hati, perselisihan, dan kepentingan diri sendiri juga disebut, karena semuanya merusak hubungan dengan Allah dan sesama.`,
      },
      {
        judul: "Sembilan Wujud Buah Roh",
        isi: `Sebaliknya, buah Roh ialah: kasih, sukacita, damai sejahtera, kesabaran, kemurahan, kebaikan, kesetiaan, kelemahlembutan, dan penguasaan diri. Tidak ada hukum yang menentang hal-hal itu (Galatia 5:22-23).

Berpikir kritis: Paulus menulis "buah" (tunggal), bukan "buah-buah". Kesembilan sifat ini bukan pilihan yang boleh diambil sebagian, melainkan satu kesatuan watak yang tumbuh bersama, seperti satu buah dengan banyak rasa.

Buah juga tidak dibuat dengan paksa; buah tumbuh karena pohonnya hidup dan terhubung dengan sumbernya. Karena itu Paulus menutup dengan ajakan: "Jikalau kita hidup oleh Roh, baiklah hidup kita juga dipimpin oleh Roh" (Galatia 5:25), dan jangan gila hormat, saling menantang, atau saling mendengki (Galatia 5:26).`,
      },
      {
        judul: "Untuk Direnungkan",
        isi: `Buah Roh tampak paling jelas dalam hubungan sehari-hari: di rumah, di kelas, di media sosial, dan dalam pelayanan.

1. Dari sembilan wujud buah Roh, mana yang paling terlihat dalam hidupmu, dan mana yang paling perlu bertumbuh?

2. Perbuatan daging seperti iri hati dan perselisihan sering muncul di grup obrolan atau media sosial. Bagaimana kamu bisa "dipimpin oleh Roh" di sana?

3. Siapa satu orang yang perlu merasakan kesabaran atau kemurahanmu minggu ini?`,
      },
    ],
    glosarium: [
      { kata: "daging", arti: "Dalam surat Paulus: kecenderungan manusia yang berpusat pada diri sendiri dan melawan kehendak Allah, bukan tubuh jasmani." },
      { kata: "buah Roh", arti: "Watak yang dihasilkan Roh Kudus dalam diri orang percaya (Galatia 5:22-23)." },
      { kata: "hukum Taurat", arti: "Hukum yang diberikan Allah kepada Israel melalui Musa, tercatat dalam lima kitab pertama Alkitab." },
      { kata: "penguasaan diri", arti: "Kemampuan mengendalikan keinginan dan emosi; disebut terakhir dalam daftar buah Roh." },
    ],
  },
];
