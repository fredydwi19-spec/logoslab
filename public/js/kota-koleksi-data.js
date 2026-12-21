// Koleksi Gulungan (tahap 38): potongan gulungan yang tersebar di Yerusalem dan lima kota sekitarnya.
// Satu gulungan = satu ayat Alkitab (TB) yang dipotong menjadi beberapa bagian; setiap potongan ditaruh dekat
// sebuah patokan (x, z = titik patokan; r = jari-jari tempat itu, potongan dicari mulai dari tepinya).
// Dipakai bersama oleh server (src/routes/koleksi.ts: daftar kunci yang sah) dan browser (kota-koleksi.js).
// Teks ayat adalah konten belajar: mohon diperiksa Pakar sebelum diubah. Kunci potongan jangan diganti
// setelah dipakai pemain (kemajuan tersimpan per kunci).
export const KOLEKSI = [
  {
    kunci: 'kasih', judul: 'Kasih Allah', rujukan: 'Yohanes 3:16',
    potongan: [
      { kunci: 'kasih-1', peta: 'yerusalem', x: 28, z: -116, r: 12, petunjuk: 'Dekat Kolam Betesda, Yerusalem', teks: 'Karena begitu besar kasih Allah akan dunia ini,' },
      { kunci: 'kasih-2', peta: 'yerusalem', x: -62, z: 22, r: 8, petunjuk: 'Di Kota Atas, Yerusalem', teks: 'sehingga Ia telah mengaruniakan Anak-Nya yang tunggal,' },
      { kunci: 'kasih-3', peta: 'yerusalem', x: 50, z: 62, r: 8, petunjuk: 'Di Kota Daud, Yerusalem', teks: 'supaya setiap orang yang percaya kepada-Nya tidak binasa,' },
      { kunci: 'kasih-4', peta: 'yerusalem', x: 32, z: 112, r: 10, petunjuk: 'Dekat Kolam Siloam, Yerusalem', teks: 'melainkan beroleh hidup yang kekal.' },
    ],
  },
  {
    kunci: 'jalan', judul: 'Jalan, Kebenaran, dan Hidup', rujukan: 'Yohanes 14:6',
    potongan: [
      { kunci: 'jalan-1', peta: 'betania', x: 0, z: 0, r: 12, petunjuk: 'Dekat alun-alun Betania', teks: 'Kata Yesus kepadanya:' },
      { kunci: 'jalan-2', peta: 'betfage', x: 0, z: 0, r: 12, petunjuk: 'Dekat alun-alun Betfage', teks: '"Akulah jalan dan kebenaran dan hidup.' },
      { kunci: 'jalan-3', peta: 'betlehem', x: 0, z: 0, r: 14, petunjuk: 'Dekat alun-alun Betlehem', teks: 'Tidak ada seorangpun' },
      { kunci: 'jalan-4', peta: 'emaus', x: 0, z: 0, r: 12, petunjuk: 'Dekat alun-alun Emaus', teks: 'yang datang kepada Bapa,' },
      { kunci: 'jalan-5', peta: 'yerikho', x: 0, z: 0, r: 15, petunjuk: 'Dekat alun-alun Yerikho', teks: 'kalau tidak melalui Aku."' },
    ],
  },
  {
    kunci: 'betlehem', judul: 'Kelahiran Juruselamat', rujukan: 'Lukas 2:11',
    potongan: [
      { kunci: 'betlehem-1', peta: 'betlehem', x: 40, z: 18, r: 10, petunjuk: 'Dekat Tempat Yesus Dilahirkan, Betlehem', teks: 'Hari ini telah lahir bagimu Juruselamat,' },
      { kunci: 'betlehem-2', peta: 'betlehem', x: 80, z: 44, r: 16, petunjuk: 'Di tepi Padang Gembala Betlehem', teks: 'yaitu Kristus, Tuhan,' },
      { kunci: 'betlehem-3', peta: 'betlehem', x: -15, z: -27, r: 7, petunjuk: 'Dekat Sumur Dekat Pintu Gerbang, Betlehem', teks: 'di kota Daud.' },
    ],
  },
  {
    kunci: 'betania', judul: 'Kebangkitan dan Hidup', rujukan: 'Yohanes 11:25',
    potongan: [
      { kunci: 'betania-1', peta: 'betania', x: 34, z: -38, r: 11, petunjuk: 'Dekat Kubur Lazarus, Betania', teks: 'Jawab Yesus: "Akulah kebangkitan dan hidup;' },
      { kunci: 'betania-2', peta: 'betania', x: -16, z: -13, r: 10, petunjuk: 'Dekat Rumah Marta dan Maria, Betania', teks: 'barangsiapa percaya kepada-Ku,' },
      { kunci: 'betania-3', peta: 'betania', x: 17, z: 12, r: 9, petunjuk: 'Dekat Rumah Simon si Kusta, Betania', teks: 'ia akan hidup walaupun ia sudah mati,"' },
    ],
  },
  {
    kunci: 'betfage', judul: 'Hosana', rujukan: 'Matius 21:9',
    potongan: [
      { kunci: 'betfage-1', peta: 'betfage', x: -16, z: -6, r: 8, petunjuk: 'Dekat Tambatan Keledai, Betfage', teks: '"Hosana bagi Anak Daud,' },
      { kunci: 'betfage-2', peta: 'betfage', x: -62, z: 6, r: 12, petunjuk: 'Di Jalan Hosana, Betfage', teks: 'diberkatilah Dia yang datang dalam nama Tuhan,' },
      { kunci: 'betfage-3', peta: 'betfage', x: 44, z: -31, r: 9, petunjuk: 'Dekat Pohon Ara yang Tidak Berbuah, Betfage', teks: 'hosana di tempat yang mahatinggi!"' },
    ],
  },
  {
    kunci: 'emaus', judul: 'Hati yang Berkobar', rujukan: 'Lukas 24:32',
    potongan: [
      { kunci: 'emaus-1', peta: 'emaus', x: 76, z: -8, r: 12, petunjuk: 'Di Jalan ke Emaus', teks: 'Kata mereka seorang kepada yang lain: "Bukankah hati kita berkobar-kobar,' },
      { kunci: 'emaus-2', peta: 'emaus', x: -16, z: -13, r: 9, petunjuk: 'Dekat Rumah di Emaus', teks: 'ketika Ia berbicara dengan kita di tengah jalan' },
      { kunci: 'emaus-3', peta: 'emaus', x: -30, z: 20, r: 6, petunjuk: 'Di perkampungan Emaus, barat daya alun-alun', teks: 'dan ketika Ia menerangkan Kitab Suci kepada kita?"' },
    ],
  },
  {
    kunci: 'yerikho', judul: 'Mencari yang Hilang', rujukan: 'Lukas 19:10',
    potongan: [
      { kunci: 'yerikho-1', peta: 'yerikho', x: 26, z: -16, r: 8, petunjuk: 'Dekat Pohon Ara Zakheus, Yerikho', teks: 'Sebab Anak Manusia datang' },
      { kunci: 'yerikho-2', peta: 'yerikho', x: 44, z: -30, r: 9, petunjuk: 'Dekat Rumah Zakheus, Yerikho', teks: 'untuk mencari dan menyelamatkan' },
      { kunci: 'yerikho-3', peta: 'yerikho', x: -76, z: 9, r: 9, petunjuk: 'Dekat Tempat Bartimeus Mengemis, Yerikho', teks: 'yang hilang.' },
    ],
  },
];

export const KOLEKSI_XP = 50; // XP saat satu gulungan lengkap
export const SEMUA_POTONGAN = KOLEKSI.flatMap((g) => g.potongan.map((p) => ({ ...p, gulungan: g.kunci })));
export const KUNCI_POTONGAN = new Set(SEMUA_POTONGAN.map((p) => p.kunci));
export const gulunganDari = (kunciPotongan) => KOLEKSI.find((g) => g.potongan.some((p) => p.kunci === kunciPotongan)) || null;
