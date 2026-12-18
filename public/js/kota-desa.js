// Peta lima kota di sekitar Yerusalem (Betania, Betfage, Betlehem, Emaus, Yerikho) untuk Logos World.
// Setiap kota adalah peta sendiri (/kota/<kunci>) yang digambar oleh kota-logos.js; berkas ini hanya berisi data
// dan rumus murni (tanpa Three.js) supaya bisa dipakai juga oleh server dan tes.
// Koordinat dalam meter; -z = utara, +x = timur. Jarak antarkota diperpendek (perjalanan ditampilkan sebagai layar singkat).
// Teks kisah dan percakapan adalah konten belajar: uraian bebas berdasarkan Alkitab TB, mohon diperiksa Pakar sebelum diubah.

// ---------- Rumus tanah ----------
const lump = (x, z, cx, cz, r, h) => h * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));
// Tanah = dasar + kemiringan + bukit-bukit + riak kecil; `flats` = teras datar (perkampungan) pada tinggi tanah aslinya
function makeGround({ base = 0, tilt = [0, 0], lumps = [], flats = [], ripple = 1 }) {
  const raw = (x, z) => {
    let h = base + tilt[0] * x + tilt[1] * z + ripple * (0.9 * Math.sin(x * 0.043 + 1.3) * Math.cos(z * 0.05 - 0.4) + 0.45 * Math.sin(x * 0.11 - z * 0.07));
    for (const [cx, cz, r, bh] of lumps) h += lump(x, z, cx, cz, r, bh);
    return h;
  };
  const levels = flats.map((f) => raw(f.x, f.z));
  return (x, z) => {
    let h = raw(x, z);
    flats.forEach((f, i) => {
      const d = Math.hypot(x - f.x, z - f.z);
      if (d < f.r + f.blend) {
        const k = d <= f.r ? 1 : 1 - (d - f.r) / f.blend;
        h += (levels[i] - h) * k * k * (3 - 2 * k);
      }
    });
    return h;
  };
}
const ellipse = (e) => (x, z) => ((x - e.x) / e.rx) ** 2 + ((z - e.z) / e.rz) ** 2 < 1;
// Seberapa "ladang/kebun" sebuah titik (0..1) dari daftar lingkaran [x, z, r]; tepinya melandai 10 m
const fieldsOf = (list) => (x, z) => Math.max(0, ...list.map(([cx, cz, r]) => 1 - Math.min(1, Math.max(0, Math.hypot(x - cx, z - cz) - r) / 10)));

// Arah hadap (heading) dari titik a ke titik b
const facing = (ax, az, bx, bz) => Math.atan2(bx - ax, bz - az);

// ---------- Jarak dan jalan antarkota ----------
// km = jarak sebenarnya (kira-kira), dipakai di layar perjalanan
export const ROUTES = {
  'yerusalem-betfage': { km: 1.5, via: 'lewat puncak Bukit Zaitun' },
  'yerusalem-betania': { km: 3, via: 'lewat lereng Bukit Zaitun (Yohanes 11:18)' },
  'betfage-betania': { km: 1, via: 'menyusuri lereng timur Bukit Zaitun' },
  'betania-yerikho': { km: 22, via: 'jalan menurun yang sunyi melewati padang gurun (Lukas 10:30)' },
  'yerusalem-yerikho': { km: 25, via: 'lewat Betania, lalu menurun ke Lembah Yordan' },
  'yerusalem-betlehem': { km: 9, via: 'jalan ke selatan melewati kubur Rahel' },
  'yerusalem-emaus': { km: 11, via: 'kira-kira tujuh mil ke arah barat (Lukas 24:13)' },
};
export function routeOf(a, b) { return ROUTES[a + '-' + b] || ROUTES[b + '-' + a] || { km: 5, via: '' }; }
// Kecepatan perjalanan zaman itu (km per jam) untuk keterangan waktu tempuh
export const TRAVEL_SPEED = { kaki: 4.5, keledai: 7 };
export function travelTime(km, mode) {
  const minutes = Math.round((km / TRAVEL_SPEED[mode]) * 60 / 5) * 5;
  if (minutes < 60) return Math.max(10, minutes) + ' menit';
  const h = Math.floor(minutes / 60), m = minutes % 60;
  return h + ' jam' + (m ? ' ' + m + ' menit' : '');
}

// Jalan keluar dari Yerusalem ke kota-kota sekitar (dipakai kota-logos.js saat menggambar Yerusalem).
// path = jalan setapak dari jalan yang sudah ada sampai ke titik berangkat (x, z) di tepi peta.
export const YERUSALEM_EXITS = [
  { to: 'betfage', x: 180, z: -62, path: [[176, -36], [180, -48], [181, -64]], arrive: [176, -55], sign: 'Betfage · Betania' },
  { to: 'betania', x: 187, z: -22, path: [[176, -36], [184, -28], [189, -21]], arrive: [180, -26] },
  { to: 'betlehem', x: -27, z: 189, path: [[-30, 168], [-27, 180], [-27, 191]], arrive: [-29, 180] },
  { to: 'emaus', x: -178, z: 74, path: [[-47, 101], [-62, 107], [-110, 100], [-150, 88], [-180, 73]], arrive: [-170, 78] },
];
// Tempat menyewa keledai di Yerusalem: di tepi Pasar Kota, dekat jalan ke Kota Atas
export const YERUSALEM_KELEDAI = { x: -19, z: 14, heading: Math.PI * 0.75 };

// ---------- Kelima kota ----------
const betaniaFields = fieldsOf([[-70, 40, 22], [60, 50, 20], [-40, -70, 16]]);
const betfageFields = fieldsOf([[30, 40, 24], [-50, -50, 18]]);
const betlehemFields = fieldsOf([[75, 45, 32], [-60, 80, 26]]);
const emausFields = fieldsOf([[-50, 40, 26], [50, -50, 22], [40, 60, 18]]);
const yerikhoFields = fieldsOf([[-125, -15, 24], [105, -80, 28], [-95, 100, 24], [105, 90, 24], [60, -122, 22]]);

export const DESA_LIST = {
  betania: {
    key: 'betania', name: 'Betania', sub: 'Desa Marta, Maria, dan Lazarus',
    verse: 'Betania letaknya dekat Yerusalem, kira-kira dua mil jauhnya (Yohanes 11:18)',
    outside: { name: 'Lereng Bukit Zaitun', verse: 'Jalan dari Yerusalem ke Yerikho melewati Betania' },
    world: 145, map: { x0: -150, z0: -110, w: 300, h: 220 },
    ground: makeGround({ base: 24, tilt: [-0.1, 0], lumps: [[-150, -10, 60, 14], [40, -60, 30, 6], [70, 70, 40, -5]], flats: [{ x: 0, z: 0, r: 36, blend: 22 }] }),
    village: ellipse({ x: 0, z: 0, rx: 50, rz: 40 }),
    garden: betaniaFields,
    plaza: { x: 0, z: 0, r: 7 },
    houses: { n: 30, stone: 0.15 },
    paths: {
      barat: [[0, 0], [-30, -4], [-80, -8], [-131, -6]],
      betfage: [[-30, -4], [-60, -42], [-92, -80]],
      timur: [[0, 0], [45, 8], [95, 16], [134, 20]],
      kubur: [[6, -4], [22, -22], [29, -31]],
      simon: [[0, 0], [12, 7]],
    },
    exits: [
      { to: 'yerusalem', x: -131, z: -6, arrive: [-122, -6] },
      { to: 'betfage', x: -93, z: -81, arrive: [-86, -72] },
      { to: 'yerikho', x: 134, z: 20, arrive: [124, 18] },
    ],
    keledai: { x: -24, z: 10, heading: facing(-24, 10, 0, 0) },
    // Suasana kampung (dibangun kota-desa-hias.js): rumah keluarga yang berbagi halaman, tungku roti, tempat
    // pengirikan, alat pemeras zaitun, kandang domba, dan pagar batu di tepi ladang ([x, z, r] = ladang).
    life: {
      courtyards: 3,
      items: [['tungku', -8, -24], ['tungku', 26, 20], ['tungku', -32, 14], ['pengirikan', -42, -30], ['pemeras', -58, 22], ['kandang', 44, 34]],
      fences: [[-70, 40, 22], [60, 50, 20], [-40, -70, 16]],
    },
    // Gedung permainan kota ini (soal dari Paket Soal yang projects.kota = 'betania'): Rumah Belajar (Quiz)
    // dan lingkaran diskusi (TTS). Tokoh di sini warga rekaan, bukan tokoh Alkitab.
    games: {
      belajar: { x: -20, z: 24, teacher: { name: 'Penatua Hilkia', role: 'Tua-tua kampung Betania',
        hello: 'Mari duduk. Banyak hal besar terjadi di kampung kecil kami ini. Apa saja yang engkau ketahui tentangnya?' } },
      diskusi: { x: 14, z: 30, title: 'Diskusi Warga Betania', sub: 'Yohanes 11-12; Lukas 10:38-42', people: [
        { name: 'Yehuda', role: 'Tua-tua kampung', head: true, a: 0, hello: 'Selamat datang di bawah naungan kami. Mari kita kenang bersama apa yang Guru lakukan di Betania.' },
        { name: 'Elisabet', role: 'Tetangga Marta', model: 'wanita', a: 62, hello: 'Aku ikut menangis di depan kubur Lazarus. Coba jawab pertanyaanku.', ask: ['Engkau tahu ini?', 'Coba ingat-ingat:'] },
        { name: 'Asa', role: 'Petani zaitun', a: 128, hello: 'Kebunku di lereng bukit itu. Aku punya pertanyaan untukmu.', ask: ['Bagaimana menurutmu:', 'Tebaklah ini:'] },
        { name: 'Yoel', role: 'Penggembala kambing', a: -62, hello: 'Aku melihat sendiri Lazarus keluar dari kubur!', ask: ['Pertanyaanku begini:', 'Kau tahu jawabannya?'] },
        { name: 'Naomi', role: 'Penenun', model: 'wanita', a: -128, hello: 'Sambil menenun aku suka mendengar cerita tentang Guru.', ask: ['Coba jawab ini:', 'Aku penasaran:'] },
      ] },
    },
    kisah: [
      { key: 'rumahMarta', title: 'Rumah Marta dan Maria', x: -16, z: -13, r: 10, ref: 'Lukas 10:38-42',
        text: ['Ketika Yesus dan murid-murid-Nya dalam perjalanan, Ia tiba di sebuah kampung, dan seorang perempuan bernama Marta menerima Dia di rumahnya.',
          'Marta sibuk sekali melayani, sedangkan Maria, saudaranya, duduk dekat kaki Tuhan dan terus mendengarkan perkataan-Nya. Ketika Marta mengeluh, Yesus menjawabnya dengan lembut.'],
        quote: '"Marta, Marta, engkau kuatir dan menyusahkan diri dengan banyak perkara, tetapi hanya satu saja yang perlu: Maria telah memilih bagian yang terbaik."' },
      { key: 'kuburLazarus', title: 'Kubur Lazarus', x: 34, z: -38, r: 11, ref: 'Yohanes 11:38-44',
        text: ['Lazarus, saudara Marta dan Maria, jatuh sakit lalu meninggal. Ketika Yesus tiba, Lazarus sudah empat hari berada di dalam kubur, sebuah gua yang ditutup dengan batu.',
          'Yesus menyuruh orang mengangkat batu itu, berdoa kepada Bapa, lalu berseru dengan suara keras: "Lazarus, marilah ke luar!" Orang yang telah mati itu keluar, kaki dan tangannya masih terikat kain kapan.'],
        quote: '"Akulah kebangkitan dan hidup; barangsiapa percaya kepada-Ku, ia akan hidup walaupun ia sudah mati." (Yohanes 11:25)' },
      { key: 'rumahSimon', title: 'Rumah Simon si Kusta', x: 17, z: 12, r: 9, ref: 'Markus 14:3-9',
        text: ['Ketika Yesus sedang makan di rumah Simon si kusta di Betania, datanglah seorang perempuan membawa buli-buli pualam berisi minyak narwastu murni yang mahal harganya.',
          'Ia memecahkan buli-buli itu dan mencurahkan minyaknya ke atas kepala Yesus. Beberapa orang menggerutu karena minyak itu mahal, tetapi Yesus membela perempuan itu.'],
        quote: '"Ia telah melakukan suatu perbuatan yang baik pada-Ku." (Markus 14:6)' },
    ],
    people: [
      { name: 'Marta', role: 'Tuan rumah', model: 'wanita', x: -11, z: -6, heading: facing(-11, -6, 0, 0), ref: 'Lukas 10:38-42',
        lines: ['Selamat datang di Betania! Guru sering singgah di rumah kami bila datang ke Yerusalem.',
          'Dulu aku sibuk sekali menyiapkan hidangan dan kesal karena Maria tidak membantuku. Guru mengingatkanku dengan lembut bahwa hanya satu saja yang perlu.'] },
      { name: 'Maria', role: 'Saudara Marta', model: 'wanita', x: -20, z: -5, heading: facing(-20, -5, 0, 0), ref: 'Yohanes 12:1-3',
        lines: ['Aku senang duduk mendengarkan Guru mengajar.',
          'Enam hari sebelum Paskah aku meminyaki kaki Guru dengan minyak narwastu murni, lalu menyekanya dengan rambutku. Seluruh rumah semerbak bau minyak itu.'] },
      { name: 'Lazarus', role: 'Saudara Marta dan Maria', x: 24, z: -24, heading: facing(24, -24, 0, 0), ref: 'Yohanes 11:43-45; 12:9-11',
        lines: ['Aku Lazarus. Aku pernah sakit sampai meninggal, dan empat hari berada di dalam kubur di sana.',
          'Lalu Guru datang dan memanggil namaku. Aku keluar dari kubur dalam keadaan hidup! Karena peristiwa itu banyak orang menjadi percaya kepada-Nya.'] },
    ],
    walkers: [
      { name: 'Yoram', role: 'Pedagang minyak zaitun', path: [[-6, 2], [-30, -3], [-80, -7], [-118, -6]], ref: 'Yohanes 11:18; Lukas 10:30-37',
        lines: ['Jalan ini menuju Yerusalem lewat Bukit Zaitun, kira-kira dua mil jauhnya.',
          'Ke arah timur jalan menurun terus sampai ke Yerikho. Jalan itu sunyi dan berbatu.',
          'Guru pernah bercerita tentang orang Samaria yang murah hati, yang menolong orang yang dirampok di jalan ke Yerikho.'] },
      { name: 'Milka', role: 'Ibu rumah tangga', model: 'wanita', path: [[4, 2], [45, 9], [90, 15]], ref: 'Lukas 24:50-51',
        lines: ['Di dekat Betania inilah Yesus membawa murid-murid-Nya ke luar kota.',
          'Ia mengangkat tangan-Nya dan memberkati mereka. Sementara Ia memberkati, Ia berpisah dari mereka dan terangkat ke surga.'] },
    ],
    trees: { olives: [[-140, -100, -30, 100, 45], [20, -90, 80, -40, 10]], palms: [[-8, 8], [8, -8], [-26, -18]] },
    labels: [[0, -46, 'Betania', 'kawasan'], [-110, 30, 'Lereng Bukit Zaitun', 'alam'], [70, 40, 'Jalan ke Yerikho', 'alam']],
  },

  betfage: {
    key: 'betfage', name: 'Betfage', sub: 'Kampung di Bukit Zaitun',
    verse: 'Mereka telah dekat Yerusalem dan tiba di Betfage yang terletak di Bukit Zaitun (Matius 21:1)',
    outside: { name: 'Puncak Bukit Zaitun', verse: 'Dari sini Yerusalem terlihat di seberang Lembah Kidron' },
    world: 140, map: { x0: -145, z0: -140, w: 290, h: 280 },
    ground: makeGround({ base: 40, tilt: [-0.06, -0.03], lumps: [[-60, 0, 70, 10], [80, 80, 50, -8]], flats: [{ x: 0, z: 0, r: 28, blend: 18 }] }),
    village: ellipse({ x: 0, z: 0, rx: 36, rz: 30 }),
    garden: betfageFields,
    plaza: { x: 0, z: 0, r: 6 },
    houses: { n: 16, stone: 0.1 },
    paths: {
      barat: [[0, 0], [-40, 4], [-90, 8], [-128, 10]],
      betania: [[0, 0], [30, 30], [70, 66], [98, 92]],
      ara: [[0, 0], [24, -16], [40, -28]],
    },
    exits: [
      { to: 'yerusalem', x: -128, z: 10, arrive: [-118, 9] },
      { to: 'betania', x: 97, z: 91, arrive: [88, 82] },
    ],
    keledai: { x: -12, z: 9, heading: facing(-12, 9, 0, 0) },
    life: {
      courtyards: 2,
      items: [['tungku', -20, 12], ['tungku', 16, -12], ['pengirikan', -30, -26], ['pemeras', -46, -36], ['kandang', 44, 12]],
      fences: [[30, 40, 24], [-50, -50, 18]],
    },
    games: {
      belajar: { x: -14, z: 22, teacher: { name: 'Penatua Uzi', role: 'Tua-tua kampung Betfage',
        hello: 'Dari kampung kecil ini Guru memulai perjalanan-Nya masuk ke Yerusalem. Mari kuuji ingatanmu.' } },
      diskusi: { x: 26, z: 4, title: 'Diskusi Warga Betfage', sub: 'Matius 21:1-11; Lukas 19:29-40', people: [
        { name: 'Amasa', role: 'Tua-tua kampung', head: true, a: 0, hello: 'Hari itu jalan kampung kami penuh orang yang bersorak. Duduklah, mari kita bicarakan.' },
        { name: 'Dina', role: 'Penjual buah ara', model: 'wanita', a: 62, hello: 'Pohon-pohon ara di sini sudah berdaun. Aku punya pertanyaan.', ask: ['Coba jawab:', 'Engkau ingat ini?'] },
        { name: 'Elam', role: 'Pemilik keledai', a: 128, hello: 'Keledai muda yang ditunggangi Guru itu ditambat di dekat rumahku.', ask: ['Pertanyaanku:', 'Tebaklah:'] },
        { name: 'Peninna', role: 'Ibu rumah tangga', model: 'wanita', a: -62, hello: 'Aku ikut menghamparkan kain di jalan.', ask: ['Bagaimana menurutmu:', 'Coba ingat:'] },
        { name: 'Bukki', role: 'Pemetik daun palem', a: -128, hello: 'Ranting-ranting yang dipakai orang hari itu banyak yang kupotong sendiri.', ask: ['Kau tahu ini?', 'Jawablah:'] },
      ] },
    },
    kisah: [
      { key: 'tambatan', title: 'Tambatan Keledai', x: -16, z: -6, r: 8, ref: 'Matius 21:1-7',
        text: ['Yesus menyuruh dua orang murid ke kampung yang di depan mereka. Di sana mereka akan menemukan seekor keledai betina tertambat dan anaknya di dekatnya. "Lepaskanlah keledai itu dan bawalah keduanya kepada-Ku."',
          'Jika ada orang yang menegur, mereka cukup berkata: "Tuhan memerlukannya." Hal itu terjadi supaya genaplah firman yang disampaikan oleh nabi.'],
        quote: '"Katakanlah kepada puteri Sion: Lihat, Rajamu datang kepadamu, Ia lemah lembut dan mengendarai seekor keledai." (Matius 21:5)' },
      { key: 'jalanHosana', title: 'Jalan Hosana', x: -62, z: 6, r: 12, ref: 'Matius 21:8-11',
        text: ['Yesus mengendarai keledai menuju Yerusalem. Orang banyak yang sangat besar jumlahnya menghamparkan pakaiannya di jalan, ada pula yang memotong ranting-ranting dari pohon-pohon dan menyebarkannya di jalan.',
          'Orang banyak yang berjalan di depan dan di belakang Yesus berseru-seru. Ketika Ia masuk ke Yerusalem, gemparlah seluruh kota itu dan orang bertanya: "Siapakah orang ini?"'],
        quote: '"Hosana bagi Anak Daud, diberkatilah Dia yang datang dalam nama Tuhan, hosana di tempat yang mahatinggi!" (Matius 21:9)' },
      { key: 'pohonAra', title: 'Pohon Ara yang Tidak Berbuah', x: 44, z: -31, r: 9, ref: 'Markus 11:12-14, 20-24',
        text: ['Ketika Yesus dan murid-murid-Nya keluar dari Betania, Yesus merasa lapar. Dari jauh Ia melihat pohon ara yang sudah berdaun, tetapi waktu didekati tidak ada buahnya.',
          'Keesokan harinya murid-murid melihat pohon ara itu sudah kering sampai ke akar-akarnya. Yesus memakai peristiwa itu untuk mengajar mereka tentang iman dan doa.'],
        quote: '"Percayalah kepada Allah!" (Markus 11:22)' },
    ],
    people: [
      { name: 'Abner', role: 'Pemilik keledai', x: -12, z: -1, heading: facing(-12, -1, 0, 0), ref: 'Lukas 19:30-35',
        lines: ['Dua orang murid pernah datang dan melepaskan keledai mudaku. Ketika kutanya, mereka menjawab: "Tuhan memerlukannya."',
          'Belum pernah ada orang yang menunggangi keledai itu. Hari itu Guru menungganginya masuk ke Yerusalem.',
          'Keledai-keledaiku yang lain boleh kausewa. Naiklah, perjalanan jadi lebih cepat.'] },
      { name: 'Rahel', role: 'Anak kampung', model: 'wanita', x: -50, z: 10, heading: facing(-50, 10, -60, 6), ref: 'Matius 21:8-9, 15-16',
        lines: ['Aku ikut memotong ranting pohon dan menyebarkannya di jalan!',
          'Kami berseru "Hosana!" Bahkan anak-anak di Bait Allah pun ikut bersorak memuji Dia.'] },
    ],
    walkers: [
      { name: 'Henokh', role: 'Petani ara', path: [[2, -2], [24, -16], [38, -26]], ref: 'Markus 11:12-14, 20-24',
        lines: ['Pohon ara biasanya mulai berbuah ketika daunnya tumbuh. Guru pernah mendekati sebatang pohon ara yang rimbun daunnya, tetapi tidak menemukan buah apa pun.',
          'Keesokan harinya pohon itu sudah kering sampai ke akar-akarnya. Guru mengajar murid-murid untuk percaya kepada Allah ketika berdoa.'] },
    ],
    trees: { olives: [[-135, -130, -40, 130, 40], [50, -120, 130, 40, 25]], palms: [[-56, 16], [-70, -4], [-40, -6]] },
    labels: [[0, -36, 'Betfage', 'kawasan'], [-90, -40, 'Puncak Bukit Zaitun', 'alam'], [-70, 22, 'Jalan Hosana', 'alam']],
  },

  betlehem: {
    key: 'betlehem', name: 'Betlehem', sub: 'Kota Daud',
    verse: 'Di kota Daud telah lahir bagimu Juruselamat (Lukas 2:11)',
    outside: { name: 'Ladang Betlehem', verse: 'Di ladang-ladang ini dulu Rut memungut jelai (Rut 2:3)' },
    world: 145, map: { x0: -150, z0: -145, w: 300, h: 290 },
    ground: makeGround({ base: 18, lumps: [[0, 0, 70, 16], [-90, -40, 50, 8], [80, 50, 40, -12]], flats: [{ x: 0, z: 0, r: 46, blend: 24 }, { x: 78, z: 42, r: 16, blend: 14 }] }),
    village: ellipse({ x: 0, z: -2, rx: 66, rz: 50 }),
    garden: betlehemFields,
    plaza: { x: 0, z: 0, r: 8 },
    houses: { n: 50, stone: 0.3 },
    paths: {
      utara: [[0, 0], [-6, -40], [-16, -90], [-20, -133]],
      gua: [[0, 0], [20, 10], [34, 16]],
      padang: [[34, 16], [60, 30], [76, 40]],
      sumur: [[0, 0], [-14, -24]],
    },
    exits: [{ to: 'yerusalem', x: -20, z: -133, arrive: [-18, -122] }],
    keledai: { x: -16, z: -50, heading: facing(-16, -50, -6, -40) },
    life: {
      courtyards: 4,
      items: [['tungku', -30, -12], ['tungku', 22, 32], ['tungku', -12, 38], ['tungku', 30, -36], ['pengirikan', -48, 44], ['pengirikan', 52, -30],
        ['pemeras', -72, -20], ['kandang', 62, 62], ['kandang', -40, 60]],
      fences: [[75, 45, 32]],
      // Ladang gandum dan jelai di lembah (Rut 2) dan teras batu di lereng bukit
      wheat: [[-60, 80, 40, 24, 0.3], [-98, 52, 30, 18, -0.4], [28, 96, 36, 20, 0.15], [-20, 104, 26, 16, -0.2]],
      terraces: { radii: [70, 80, 90, 100], from: 2.3, to: 4.4 },
      // Herodium: bukit benteng buatan Herodes, terlihat di cakrawala tenggara Betlehem
      herodium: { x: 245, z: 205 },
    },
    games: {
      belajar: { x: -22, z: 16, teacher: { name: 'Penatua Isai', role: 'Tua-tua kota Betlehem',
        hello: 'Betlehem memang kecil di antara kota-kota Yehuda, tetapi dari sinilah Raja itu lahir. Mari kuuji pengetahuanmu.' } },
      diskusi: { x: 14, z: -26, title: 'Diskusi Warga Betlehem', sub: 'Matius 2; Lukas 2:1-20', people: [
        { name: 'Matan', role: 'Tua-tua kota', head: true, a: 0, hello: 'Malam itu para gembala datang berlari ke kota. Mari kita bicarakan apa yang terjadi.' },
        { name: 'Ada', role: 'Pemilik penginapan', model: 'wanita', a: 62, hello: 'Penginapan kami penuh sesak waktu pendaftaran itu.', ask: ['Coba jawab:', 'Engkau tahu ini?'] },
        { name: 'Zimri', role: 'Gembala', a: 128, hello: 'Aku ada di padang malam itu dan melihat terang malaikat.', ask: ['Pertanyaanku:', 'Tebaklah:'] },
        { name: 'Serah', role: 'Penjual roti', model: 'wanita', a: -62, hello: 'Betlehem artinya rumah roti. Mari belajar bersama.', ask: ['Bagaimana menurutmu:', 'Coba ingat:'] },
        { name: 'Heled', role: 'Tukang kayu', a: -128, hello: 'Palungan di gua itu aku yang membuatnya.', ask: ['Kau tahu jawabannya?', 'Jawablah:'] },
      ] },
    },
    kisah: [
      { key: 'guaKelahiran', title: 'Tempat Yesus Dilahirkan', x: 40, z: 18, r: 10, ref: 'Lukas 2:1-7',
        text: ['Kaisar Agustus memerintahkan pendaftaran penduduk. Yusuf pergi dari Nazaret ke Betlehem, kota Daud, bersama Maria tunangannya yang sedang mengandung.',
          'Ketika mereka di situ, Maria melahirkan anaknya yang sulung, membungkus-Nya dengan lampin dan membaringkan-Nya di dalam palungan, karena tidak ada tempat bagi mereka di rumah penginapan.'],
        quote: '"Hari ini telah lahir bagimu Juruselamat, yaitu Kristus, Tuhan, di kota Daud." (Lukas 2:11)' },
      { key: 'padangGembala', title: 'Padang Gembala Betlehem', x: 80, z: 44, r: 16, ref: 'Lukas 2:8-20',
        text: ['Di daerah itu ada gembala-gembala yang tinggal di padang menjaga kawanan ternak mereka pada waktu malam. Tiba-tiba malaikat Tuhan berdiri di dekat mereka dan kemuliaan Tuhan bersinar meliputi mereka.',
          'Sejumlah besar bala tentara sorga memuji Allah. Para gembala cepat-cepat berangkat dan menjumpai Maria, Yusuf, dan bayi itu, yang sedang berbaring di dalam palungan.'],
        quote: '"Kemuliaan bagi Allah di tempat yang mahatinggi dan damai sejahtera di bumi di antara manusia yang berkenan kepada-Nya." (Lukas 2:14)' },
      { key: 'sumurDaud', title: 'Sumur Dekat Pintu Gerbang', x: -15, z: -27, r: 7, ref: '2 Samuel 23:14-17',
        text: ['Daud lahir dan dibesarkan di Betlehem. Ketika orang Filistin menduduki Betlehem, Daud rindu dan berkata ingin minum air dari sumur Betlehem yang dekat pintu gerbang.',
          'Tiga pahlawannya menerobos perkemahan musuh untuk mengambil air itu. Namun Daud tidak mau meminumnya, melainkan mempersembahkannya kepada Tuhan, karena air itu dibeli dengan nyawa mereka.'],
        quote: '"Sekiranya ada orang yang memberi aku minum air dari sumur Betlehem yang dekat pintu gerbang!" (2 Samuel 23:15)' },
      { key: 'kuburRahel', title: 'Kubur Rahel', x: -30, z: -100, r: 8, ref: 'Kejadian 35:19-20; Matius 2:18',
        text: ['Rahel, istri Yakub, meninggal di jalan ke Efrata, yaitu Betlehem, ketika melahirkan Benyamin. Yakub mendirikan tugu di atas kuburnya.',
          'Berabad-abad kemudian Matius mengutip nubuat Yeremia tentang Rahel yang menangisi anak-anaknya, ketika Herodes membunuh anak-anak di Betlehem.'],
        quote: '"Terdengar suara di Rama, tangis dan ratap yang amat sedih; Rahel menangisi anak-anaknya." (Matius 2:18)' },
    ],
    people: [
      { name: 'Elkana', role: 'Pemilik penginapan', x: 24, z: 6, heading: facing(24, 6, 0, 0), ref: 'Lukas 2:1-7',
        lines: ['Malam itu kota penuh sesak. Semua orang datang untuk didaftarkan menurut perintah Kaisar Agustus.',
          'Tidak ada lagi tempat di rumah penginapan. Seorang ibu muda bernama Maria melahirkan bayinya di tempat hewan, lalu membaringkan-Nya di dalam palungan.'] },
      { name: 'Obed', role: 'Gembala', x: 70, z: 50, heading: facing(70, 50, 80, 44), ref: 'Lukas 2:8-20',
        lines: ['Kami sedang menjaga domba pada waktu malam ketika malaikat Tuhan berdiri di dekat kami. Kami sangat ketakutan.',
          'Malaikat itu berkata: "Jangan takut!" Lalu kami bergegas ke kota dan menemukan bayi itu berbaring di dalam palungan, persis seperti yang dikatakan kepada kami.'] },
    ],
    walkers: [
      { name: 'Naomi', role: 'Penenun', model: 'wanita', path: [[2, -2], [-6, -38], [-15, -88]], ref: 'Rut 2:1-4; Mikha 5:1; Matius 2:6',
        lines: ['Betlehem artinya "rumah roti". Di ladang-ladang sekitar kota ini Rut dulu memungut jelai di ladang Boas.',
          'Dari keturunan mereka lahir Raja Daud. Nabi Mikha menubuatkan bahwa dari Betlehem akan bangkit seorang pemimpin bagi umat Allah.'] },
      { name: 'Melkhior', role: 'Pengembara dari Timur', path: [[4, 4], [20, 10], [34, 15]], ref: 'Matius 2:1-11',
        lines: ['Kami melihat bintang-Nya di Timur dan datang untuk menyembah Dia.',
          'Bintang itu mendahului kami sampai berhenti di atas tempat Anak itu berada. Kami sujud menyembah-Nya dan mempersembahkan emas, kemenyan, dan mur.'] },
    ],
    trees: { olives: [[-140, -60, -60, 130, 30], [60, -130, 140, -20, 20]], palms: [[-8, 10], [10, -8], [44, 6]] },
    labels: [[0, -50, 'Betlehem', 'kawasan'], [80, 66, 'Padang Gembala', 'alam'], [-30, -112, 'Kubur Rahel', 'alam'], [-60, 90, 'Ladang Boas', 'alam']],
    sheep: [[80, 44], [8]],
  },

  emaus: {
    key: 'emaus', name: 'Emaus', sub: 'Kampung tujuh mil dari Yerusalem',
    verse: 'Sebuah kampung bernama Emaus, kira-kira tujuh mil jauhnya dari Yerusalem (Lukas 24:13)',
    outside: { name: 'Jalan ke Emaus', verse: 'Yesus sendiri mendekati mereka dan berjalan bersama-sama dengan mereka (Lukas 24:15)' },
    world: 140, map: { x0: -145, z0: -140, w: 290, h: 280 },
    ground: makeGround({ base: 8, tilt: [0.05, 0], lumps: [[-90, -60, 50, 12], [-70, 90, 50, 10], [90, 60, 40, 6]], flats: [{ x: 0, z: 0, r: 30, blend: 20 }] }),
    village: ellipse({ x: 0, z: 0, rx: 40, rz: 32 }),
    garden: emausFields,
    plaza: { x: 0, z: 0, r: 6 },
    houses: { n: 18, stone: 0.15 },
    paths: {
      timur: [[0, 0], [40, -4], [90, -10], [131, -12]],
      rumah: [[0, 0], [-12, -9]],
      mataAir: [[0, 0], [-20, 18], [-34, 30]],
    },
    exits: [{ to: 'yerusalem', x: 131, z: -12, arrive: [121, -11] }],
    keledai: { x: 14, z: 9, heading: facing(14, 9, 0, 0) },
    life: {
      courtyards: 2,
      items: [['tungku', -26, 10], ['tungku', 14, -16], ['pengirikan', -46, -30], ['pemeras', -34, 48], ['kandang', 50, 30]],
      fences: [[-50, 40, 26], [50, -50, 22], [40, 60, 18]],
    },
    games: {
      belajar: { x: 14, z: 24, teacher: { name: 'Penatua Gaal', role: 'Tua-tua kampung Emaus',
        hello: 'Kleopas sudah menceritakan semuanya kepada kami. Mari kuuji, apakah engkau juga mengingatnya.' } },
      diskusi: { x: 20, z: -26, title: 'Diskusi Warga Emaus', sub: 'Lukas 24:13-35', people: [
        { name: 'Tobia', role: 'Tua-tua kampung', head: true, a: 0, hello: 'Malam itu ada Tamu yang memecahkan roti di kampung kami. Mari kita bicarakan.' },
        { name: 'Hogla', role: 'Penjual roti', model: 'wanita', a: 62, hello: 'Roti yang dipecahkan malam itu dari tungkuku.', ask: ['Coba jawab:', 'Engkau tahu ini?'] },
        { name: 'Ezer', role: 'Petani gandum', a: 128, hello: 'Jalan ke Yerusalem itu kira-kira tujuh mil. Aku sering melewatinya.', ask: ['Pertanyaanku:', 'Tebaklah:'] },
        { name: 'Milka', role: 'Penimba air', model: 'wanita', a: -62, hello: 'Di mata air kami orang suka bercerita.', ask: ['Bagaimana menurutmu:', 'Coba ingat:'] },
        { name: 'Palti', role: 'Penjaga kebun', a: -128, hello: 'Aku melihat mereka berlari kembali ke Yerusalem malam itu juga!', ask: ['Kau tahu ini?', 'Jawablah:'] },
      ] },
    },
    kisah: [
      { key: 'rumahEmaus', title: 'Rumah di Emaus', x: -16, z: -13, r: 9, ref: 'Lukas 24:28-35',
        text: ['Kedua murid mendesak orang asing yang berjalan bersama mereka: "Tinggallah bersama-sama dengan kami, sebab hari telah menjelang malam."',
          'Waktu duduk makan, Ia mengambil roti, mengucap berkat, memecah-mecahkannya, lalu memberikannya kepada mereka. Ketika itu terbukalah mata mereka dan mereka mengenal Dia, tetapi Ia lenyap dari tengah-tengah mereka.'],
        quote: '"Bukankah hati kita berkobar-kobar, ketika Ia berbicara dengan kita di tengah jalan dan ketika Ia menerangkan Kitab Suci kepada kita?" (Lukas 24:32)' },
      { key: 'jalanEmaus', title: 'Jalan ke Emaus', x: 76, z: -8, r: 12, ref: 'Lukas 24:13-27',
        text: ['Pada hari kebangkitan, dua orang murid berjalan ke Emaus sambil bercakap-cakap tentang segala yang telah terjadi. Yesus sendiri mendekati mereka, tetapi mata mereka terhalang sehingga tidak mengenal Dia.',
          'Ia bertanya mengapa mereka sedih, lalu mulai dari kitab-kitab Musa dan segala kitab nabi-nabi Ia menjelaskan apa yang tertulis tentang Dia dalam seluruh Kitab Suci.'],
        quote: '"Bukankah Mesias harus menderita semuanya itu untuk masuk ke dalam kemuliaan-Nya?" (Lukas 24:26)' },
    ],
    people: [
      { name: 'Kleopas', role: 'Murid Yesus', x: -9, z: -4, heading: facing(-9, -4, 0, 0), ref: 'Lukas 24:13-35',
        lines: ['Aku dan temanku berjalan pulang ke Emaus dengan sedih. Kami kira semuanya sudah berakhir di kayu salib.',
          'Seorang asing berjalan bersama kami dan menjelaskan Kitab Suci. Saat Ia memecah-mecahkan roti di rumah ini, terbukalah mata kami: itu Yesus!',
          'Malam itu juga kami kembali ke Yerusalem dan menceritakannya kepada para rasul.'] },
      { name: 'Teman Kleopas', role: 'Murid Yesus', x: -19, z: -4, heading: facing(-19, -4, 0, 0), ref: 'Lukas 24:29-34',
        lines: ['Kami mendesak orang itu: "Tinggallah bersama-sama dengan kami, sebab hari telah menjelang malam."',
          'Hati kami berkobar-kobar ketika Ia berbicara di jalan. Sekarang aku tahu: Tuhan sungguh telah bangkit!'] },
    ],
    walkers: [
      { name: 'Zilpa', role: 'Pembuat roti', model: 'wanita', path: [[3, 3], [40, -3], [80, -9]], ref: 'Yohanes 6:35',
        lines: ['Roti di kampung ini dipanggang setiap pagi di tungku tanah liat.',
          'Yesus pernah berkata: "Akulah roti hidup; barangsiapa datang kepada-Ku, ia tidak akan lapar lagi."'] },
    ],
    trees: { olives: [[-130, -120, -20, -20, 30], [-120, 40, -20, 120, 25], [40, 30, 120, 120, 20]], palms: [[-34, 30], [-28, 36], [8, -10]] },
    labels: [[0, -38, 'Emaus', 'kawasan'], [80, -26, 'Jalan ke Emaus', 'alam'], [-40, 44, 'Mata Air', 'alam']],
    spring: { x: -38, z: 32 },
  },

  yerikho: {
    key: 'yerikho', name: 'Yerikho', sub: 'Kota pohon kurma',
    verse: 'Yerikho, kota pohon korma (Ulangan 34:3)',
    outside: { name: 'Kebun Kurma Yerikho', verse: 'Mata air yang disehatkan Nabi Elisa mengairi kebun-kebun ini (2 Raja-raja 2:21-22)' },
    world: 150, map: { x0: -155, z0: -150, w: 310, h: 300 },
    ground: makeGround({ base: 0, tilt: [0.02, 0], lumps: [[-160, -20, 50, 22], [-130, 80, 40, 10]], flats: [{ x: 0, z: 0, r: 78, blend: 26 }, { x: -80, z: -75, r: 26, blend: 14 }], ripple: 0.5 }),
    village: ellipse({ x: 0, z: 0, rx: 92, rz: 70 }),
    garden: yerikhoFields,
    plaza: { x: 0, z: 0, r: 9 },
    houses: { n: 75, stone: 0.4 },
    paths: {
      barat: [[0, 0], [-40, 2], [-90, 4], [-136, 6]],
      ara: [[0, 0], [16, -14], [24, -20]],
      zakheus: [[24, -20], [38, -26]],
      mataAir: [[0, 0], [10, -40], [16, -80]],
      tell: [[16, -80], [4, -88], [-2, -90]],
      istana: [[-60, 3], [-72, -30], [-78, -56]],
      timur: [[0, 0], [50, 10], [100, 16], [140, 20]],
    },
    exits: [
      { to: 'betania', x: -136, z: 6, arrive: [-126, 5] },
      { to: 'yerusalem', x: -128, z: 30, path: [[-90, 4], [-128, 30]], arrive: [-118, 24] },
    ],
    keledai: { x: -20, z: 12, heading: facing(-20, 12, 0, 0) },
    life: {
      courtyards: 5,
      items: [['tungku', -40, -30], ['tungku', 30, 42], ['tungku', 60, -22], ['tungku', -52, 40], ['tungku', 70, 46], ['pengirikan', 84, 52], ['pengirikan', -60, 60],
        ['kandang', -100, 66]],
      fences: [[-95, 100, 24], [105, 90, 24]],
      // Kebun balsam bertembok (barang dagangan mahal Yerikho) dan pos cukai di jalan timur ke sungai Yordan
      balsam: { x: 10, z: 96, w: 44, d: 22 },
      cukai: { x: 96, z: 22 },
    },
    games: {
      belajar: { x: -24, z: 28, teacher: { name: 'Penatua Akhim', role: 'Tua-tua kota Yerikho',
        hello: 'Kota pohon kurma ini pernah dikunjungi Guru. Mari kuuji apa yang engkau ketahui.' } },
      diskusi: { x: 20, z: 30, title: 'Diskusi Warga Yerikho', sub: 'Lukas 19:1-10; Markus 10:46-52', people: [
        { name: 'Hizkia', role: 'Tua-tua kota', head: true, a: 0, hello: 'Banyak orang di sini berubah sejak Guru lewat. Duduklah bersama kami.' },
        { name: 'Ruhama', role: 'Penjual kurma', model: 'wanita', a: 62, hello: 'Kurma Yerikho paling manis. Aku punya pertanyaan.', ask: ['Coba jawab:', 'Engkau tahu ini?'] },
        { name: 'Gerson', role: 'Bekas pegawai cukai', a: 128, hello: 'Dulu aku bekerja untuk Zakheus. Sekarang ia orang yang lain sama sekali.', ask: ['Pertanyaanku:', 'Tebaklah:'] },
        { name: 'Ester', role: 'Ibu rumah tangga', model: 'wanita', a: -62, hello: 'Aku mendengar Bartimeus berseru-seru di pinggir jalan.', ask: ['Bagaimana menurutmu:', 'Coba ingat:'] },
        { name: 'Libni', role: 'Penjaga mata air', a: -128, hello: 'Mata air kota ini sudah lama menghidupi kami.', ask: ['Kau tahu jawabannya?', 'Jawablah:'] },
      ] },
    },
    kisah: [
      { key: 'pohonZakheus', title: 'Pohon Ara Zakheus', x: 26, z: -16, r: 8, ref: 'Lukas 19:1-4',
        text: ['Yesus masuk ke kota Yerikho dan berjalan terus melintasi kota itu. Di situ ada seorang kepala pemungut cukai yang kaya bernama Zakheus.',
          'Ia ingin melihat orang apakah Yesus itu, tetapi tidak berhasil karena orang banyak dan karena badannya pendek. Maka ia berlari mendahului orang banyak dan memanjat pohon ara.'],
        quote: '"Zakheus, segeralah turun, sebab hari ini Aku harus menumpang di rumahmu." (Lukas 19:5)' },
      { key: 'rumahZakheus', title: 'Rumah Zakheus', x: 44, z: -30, r: 9, ref: 'Lukas 19:5-10',
        text: ['Zakheus segera turun dan menerima Yesus dengan sukacita. Semua orang menggerutu karena Yesus menumpang di rumah orang berdosa.',
          'Zakheus berdiri dan berkata bahwa ia akan memberikan setengah dari miliknya kepada orang miskin, dan mengembalikan empat kali lipat kepada siapa saja yang pernah ia peras.'],
        quote: '"Sebab Anak Manusia datang untuk mencari dan menyelamatkan yang hilang." (Lukas 19:10)' },
      { key: 'tempatBartimeus', title: 'Tempat Bartimeus Mengemis', x: -76, z: 9, r: 9, ref: 'Markus 10:46-52',
        text: ['Ketika Yesus keluar dari Yerikho bersama murid-murid-Nya dan orang banyak, ada seorang pengemis yang buta bernama Bartimeus duduk di pinggir jalan.',
          'Ia berseru dan makin keras berseru walaupun banyak orang menegurnya. Yesus berhenti, memanggilnya, dan berkata: "Pergilah, imanmu telah menyelamatkan engkau!" Seketika itu juga ia melihat lalu mengikuti Yesus.'],
        quote: '"Yesus, Anak Daud, kasihanilah aku!" (Markus 10:47)' },
      { key: 'yerikhoLama', title: 'Reruntuhan Yerikho Lama', x: -14, z: -106, r: 16, ref: 'Yosua 6:1-20; Ibrani 11:30',
        text: ['Di samping mata air ini berdiri bukit reruntuhan Yerikho lama, kota bertembok yang dikepung bangsa Israel setelah menyeberangi sungai Yordan.',
          'Atas perintah Tuhan, mereka mengelilingi kota itu sekali sehari selama enam hari, dan tujuh kali pada hari ketujuh, dengan para imam meniup sangkakala. Ketika bangsa itu bersorak, runtuhlah tembok kota itu. Pada zaman Yesus, kota Yerikho yang baru sudah dibangun di dataran di sebelah selatannya.'],
        quote: '"Karena iman maka runtuhlah tembok-tembok Yerikho, sesudah kota itu dikelilingi tujuh hari lamanya." (Ibrani 11:30)' },
      { key: 'istanaHerodes', title: 'Istana Musim Dingin Herodes', x: -80, z: -78, r: 26, ref: 'Matius 2:19-22',
        text: ['Yerikho hangat pada musim dingin. Karena itu Herodes Agung membangun istana megah di tepi lembah ini: aula bertiang, taman, dan kolam-kolam besar yang airnya dialirkan lewat saluran dari bukit-bukit di barat.',
          'Menurut sejarawan Yosefus, di Yerikholah Herodes jatuh sakit dan meninggal. Itulah Herodes yang dulu membunuh anak-anak di Betlehem. Setelah ia mati, Yusuf membawa Maria dan Yesus pulang dari Mesir.'],
        quote: '"Bangunlah, ambillah Anak itu serta ibu-Nya dan berangkatlah ke tanah Israel, karena mereka yang hendak membunuh Anak itu, sudah mati." (Matius 2:20)' },
      { key: 'mataAirElisa', title: 'Mata Air Elisa', x: 16, z: -86, r: 10, ref: '2 Raja-raja 2:19-22',
        text: ['Penduduk Yerikho berkata kepada Nabi Elisa bahwa letak kota itu baik, tetapi airnya tidak baik dan tanahnya sering menyebabkan keguguran.',
          'Elisa meminta pinggan baru berisi garam, pergi ke mata air, dan melemparkan garam itu ke dalamnya sambil menyampaikan firman Tuhan. Sejak itu air di sana menjadi sehat.'],
        quote: '"Beginilah firman TUHAN: Aku telah menyehatkan air ini." (2 Raja-raja 2:21)' },
    ],
    people: [
      { name: 'Zakheus', role: 'Kepala pemungut cukai', x: 36, z: -20, heading: facing(36, -20, 0, 0), ref: 'Lukas 19:1-10',
        lines: ['Aku Zakheus. Dulu aku kaya karena memungut cukai, tetapi orang membenciku.',
          'Karena badanku pendek, aku memanjat pohon ara itu untuk melihat Yesus. Ia berhenti tepat di bawahnya dan memanggil namaku!',
          'Hari itu keselamatan datang ke rumahku. Aku berjanji memberikan setengah hartaku kepada orang miskin.'] },
      { name: 'Yoab', role: 'Pemungut cukai', x: 96, z: 25, heading: facing(96, 25, 96, 10), ref: 'Lukas 19:2, 8',
        lines: ['Setiap pedagang yang membawa kurma, balsam, dan barang dari seberang sungai Yordan harus membayar cukai di pos ini.',
          'Zakheus kepala kami, para pemungut cukai Yerikho. Sejak Guru menumpang di rumahnya, ia mengembalikan empat kali lipat kepada orang yang pernah diperasnya.'] },
      { name: 'Bartimeus', role: 'Dulu pengemis buta', x: -70, z: 13, heading: facing(-70, 13, -76, 5), ref: 'Markus 10:46-52',
        lines: ['Dulu aku duduk mengemis di pinggir jalan ini. Ketika mendengar Yesus lewat, aku berseru sekuat tenaga.',
          'Yesus bertanya: "Apa yang kaukehendaki supaya Aku perbuat bagimu?" Aku menjawab: "Rabuni, supaya aku dapat melihat!" Seketika aku dapat melihat, lalu aku mengikuti Dia.'] },
    ],
    walkers: [
      { name: 'Gersom', role: 'Penjaga kebun kurma', path: [[4, -4], [10, -40], [14, -74]], ref: 'Ulangan 34:3; 2 Raja-raja 2:19-22',
        lines: ['Yerikho disebut kota pohon kurma. Airnya segar karena mata air yang dulu disehatkan Nabi Elisa.',
          'Dari sini jalan naik terus ke Yerusalem. Orang-orang yang hendak merayakan Paskah berjalan bersama-sama melewati jalan itu.'] },
      { name: 'Debir', role: 'Pedagang balsam', path: [[-4, 4], [-40, 4], [-84, 6]], ref: 'Lukas 10:30-37',
        lines: ['Aku membawa balsam dan minyak ke Yerusalem. Jalan ke sana naik terus melewati padang gurun yang sunyi.',
          'Guru pernah bercerita tentang seorang yang dirampok di jalan ini. Seorang Samaria menolongnya, membalut lukanya, dan membawanya ke penginapan.'] },
    ],
    trees: { olives: [], palms: 'banyak' },
    labels: [[0, -60, 'Yerikho', 'kawasan'], [40, -96, 'Mata Air Elisa', 'alam'], [-14, -132, 'Yerikho Lama', 'alam'], [-80, -112, 'Istana Herodes', 'kawasan'], [10, 118, 'Kebun Balsam', 'alam'], [96, 40, 'Pos Cukai', 'alam'], [-80, 26, 'Jalan ke Yerusalem', 'alam'], [80, 80, 'Kebun Kurma', 'alam']],
  },
};
export const DESA_KEYS = Object.keys(DESA_LIST);
export const isDesaKey = (v) => typeof v === 'string' && Object.hasOwn(DESA_LIST, v);
export const MAP_NAMES = { yerusalem: 'Yerusalem', ...Object.fromEntries(DESA_KEYS.map((k) => [k, DESA_LIST[k].name])) };

// Nama tempat untuk papan di atas layar (tempat kisah, perkampungan, atau luar kampung)
export function desaPlaceName(d, x, z) {
  for (const k of d.kisah) if (Math.hypot(x - k.x, z - k.z) < k.r) return { name: k.title, verse: k.ref };
  if (d.village(x, z)) return { name: d.name, verse: d.verse };
  return d.outside;
}
// Titik kedatangan dari kota lain ([x, z, heading]); tanpa asal = di dekat jalan keluar pertama
export function desaSpawn(d, dari) {
  const ex = d.exits.find((e) => e.to === dari) || d.exits[0];
  const [x, z] = ex.arrive;
  return [x, z, facing(x, z, d.plaza.x, d.plaza.z)];
}
export function yerusalemSpawn(dari) {
  const ex = YERUSALEM_EXITS.find((e) => e.to === dari) || (dari === 'yerikho' ? YERUSALEM_EXITS.find((e) => e.to === 'betania') : null);
  if (!ex) return null;
  const [x, z] = ex.arrive;
  return [x, z, facing(x, z, 0, 0)];
}
