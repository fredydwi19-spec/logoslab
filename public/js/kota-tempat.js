// Tempat-tempat di Kota Logos (Yerusalem). Dipakai bersama oleh browser (kota-logos.js) dan server
// (misi harian "kunjungi tempat" dicek dari posisi pemain di src/routes/kotaLive.ts). Arah: -z = utara, +x = timur.

export const WORLD = 95;   // batas dunia: lingkaran berjari-jari 95
export const WALL_R = 64;  // jari-jari tembok kota
export const TEMPLE = { x: 0, z: -45, w: 38, d: 26 }; // Bait Allah di atas pelataran (utara)

// Empat kawasan di dalam tembok Yerusalem, di sekitar pasar kota
export const REGIONS = [
  { name: 'Kolam Betesda', x: -34, z: -30, verse: 'Tempat Yesus menyembuhkan orang lumpuh (Yohanes 5)' },
  { name: 'Pasar Domba', x: 34, z: -30, verse: 'Domba untuk persembahan di Bait Allah' },
  { name: 'Kota Daud', x: 34, z: 32, verse: 'Kota tua Raja Daud dan Kolam Siloam (Yohanes 9)' },
  { name: 'Kota Atas', x: -34, z: 32, verse: 'Tempat tinggal para imam dan pemuka kota' }
];

// Nama tempat di titik (x, z) beserta keterangan singkatnya
export function placeName(x, z) {
  const r = Math.hypot(x, z);
  if (r < 15) return { name: 'Pasar Kota', verse: 'Pusat keramaian Yerusalem' };
  if (Math.abs(x - TEMPLE.x) < TEMPLE.w / 2 + 2 && z < TEMPLE.z + TEMPLE.d / 2 + 2 && z > TEMPLE.z - TEMPLE.d / 2 - 2) return { name: 'Bait Allah', verse: 'Rumah-Ku akan disebut rumah doa (Matius 21:13)' };
  if (r > WALL_R + 1.5) {
    if (x > 0 && Math.abs(Math.atan2(z, x)) < 0.9) return { name: 'Bukit Zaitun', verse: 'Taman Getsemani, tempat Yesus berdoa (Matius 26:36)' };
    return { name: 'Padang Gembala', verse: 'Tuhan adalah gembalaku (Mazmur 23:1)' };
  }
  const reg = REGIONS.find((g) => Math.hypot(g.x - x, g.z - z) < 21);
  return reg ? { name: reg.name, verse: reg.verse } : { name: 'Jalan Kota', verse: '' };
}

// Tempat yang bisa menjadi misi harian "kunjungi", dengan petunjuk arah dari pasar kota
export const VISIT_PLACES = [
  { name: 'Kolam Betesda', hint: 'di barat laut kota' },
  { name: 'Pasar Domba', hint: 'di timur laut kota' },
  { name: 'Kota Daud', hint: 'di tenggara kota, tempat Kolam Siloam' },
  { name: 'Kota Atas', hint: 'di barat daya kota' },
  { name: 'Bait Allah', hint: 'di utara kota' },
  { name: 'Bukit Zaitun', hint: 'di luar Gerbang Timur' },
  { name: 'Padang Gembala', hint: 'di luar Gerbang Air (selatan)' }
];
