// Peta Logos World: Yerusalem zaman Yesus. Dipakai bersama oleh browser (kota-logos.js) dan server
// (misi harian "kunjungi tempat" dicek dari posisi pemain di src/routes/kotaLive.ts). Arah: -z = utara, +x = timur.
// Satuan = meter di dalam game. Kota dibuat lebih kecil dari aslinya (sekitar 1/4) supaya bisa dijelajahi,
// tetapi susunan bukit, lembah, dan letak tempat mengikuti Yerusalem abad pertama:
// - Bukit Bait Allah (Gunung Moria) di sisi timur kota, di atas pelataran batu yang ditinggikan Herodes.
// - Kota Atas di bukit barat, lebih tinggi dari pelataran Bait Allah.
// - Lembah Tiropeon (tempat pasar) memisahkan kedua bukit, menurun ke selatan sampai Kolam Siloam.
// - Kota Daud di punggung bukit sempit di selatan Bait Allah.
// - Lembah Kidron di timur kota, lalu Bukit Zaitun (paling tinggi) di seberangnya.
// - Kolam Betesda di utara Bait Allah, dekat Gerbang Domba (Yohanes 5:2).

export const WORLD = 200; // batas dunia: lingkaran berjari-jari 200 dari pasar kota

// Pelataran Bait Allah (persegi panjang yang ditinggikan, tembok penahan di sekelilingnya)
export const TEMPLE = { x: 55, z: -40, w: 70, d: 100, h: 16 };

// Tembok kota (titik-titik sudut, searah jarum jam). Sisi timur pelataran Bait Allah sekaligus menjadi tembok kota.
export const WALL = [
  [-100, -80], [-45, -128], [20, -140], [62, -136], [90, -118], [90, 10], [82, 40], [76, 90], [52, 128],
  [18, 134], [-22, 112], [-72, 90], [-104, 40], [-110, -20]
];

// Gerbang kota: titik di tembok, nama dari kitab Nehemia
export const GATES = [
  { x: 90, z: -40, name: 'Gerbang Timur', sub: 'Menuju Bukit Zaitun' },
  { x: 41, z: -138, name: 'Gerbang Domba', sub: 'Nehemia 3:1' },
  { x: 79, z: 65, name: 'Gerbang Air', sub: 'Nehemia 3:26' },
  { x: -47, z: 101, name: 'Gerbang Lembah', sub: 'Nehemia 2:13' }
];
export const GATE_HALF = 3.4; // setengah lebar celah gerbang

// Pasar kota di dasar Lembah Tiropeon (titik awal pemain)
export const PLAZA = { x: -5, z: 0, r: 13 };

// Empat kawasan rumah game/materi
export const REGIONS = [
  { name: 'Kolam Betesda', x: 28, z: -116, verse: 'Tempat Yesus menyembuhkan orang lumpuh (Yohanes 5)' },
  { name: 'Pasar Domba', x: -32, z: -100, verse: 'Domba untuk persembahan di Bait Allah' },
  { name: 'Kota Daud', x: 50, z: 62, verse: 'Kota tua Raja Daud dan Kolam Siloam (Yohanes 9)' },
  { name: 'Kota Atas', x: -62, z: 22, verse: 'Tempat tinggal para imam dan pemuka kota' }
];
export const SILOAM = { x: 32, z: 112 }; // Kolam Siloam di ujung selatan Kota Daud
export const GETHSEMANE = { x: 135, z: -28 }; // Taman Getsemani di kaki Bukit Zaitun
export const PASTURE = { x: -30, z: 168 }; // Padang Gembala di selatan kota, di seberang Lembah Hinom
// Bangunan sejarah (hiasan, tidak bisa dimasuki), sejak 18 Des 2026:
// - Benteng Antonia: markas tentara Romawi di sudut barat laut pelataran Bait Allah (Kisah Para Rasul 21:34-37).
// - Istana Herodes: di tepi barat Kota Atas, dengan tiga menara di sisi utara (Hipikus, Fasael, Mariamne).
// - Golgota dan kubur di taman: di luar tembok barat laut (Yohanes 19:17, 41-42).
// x0..x1, z0..z1 = batas denah persegi panjang
export const ANTONIA = { x0: 2, x1: 30, z0: -104, z1: -90 };
export const HERODES = { x0: -88, x1: -60, z0: -44, z1: -22 };
export const GOLGOTA = { x: -70, z: -146 };
export const KUBUR = { x: -92, z: -130 };
const inRect = (r, x, z, m = 0) => x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m;
// Rumah Ibadat (sinagoge) di selatan pasar, di tepi jalan ke Kota Daud: tempat gulungan kitab (materi) dibaca (Lukas 4:16-20)
export const IBADAT = { x: 12, z: 33, faceX: 22, faceZ: 26 };
// Halaman Para Penyalin: lapangan datar antara Pasar Kota dan Pasar Domba. Di tengahnya berdiri Rumah Penyalin, ruang
// kerja para penyalin gulungan (26 x 26 m, pintu di sisi timur, atap berlubang di tengah supaya terang). Di dalamnya:
// lantai huruf permainan "Gulungan Rusak" (Word Search berjalan kaki) di tengah ruangan, gulungan rusak besar di
// dinding barat, dan meja kepala penyalin (hiasan). half = setengah lebar, h = tinggi dinding, door = setengah lebar pintu.
// Lingkaran Ahli Taurat (permainan TTS): serambi beratap di sisi tenggara pelataran Bait Allah, tempat para ahli Taurat
// duduk melingkar dan bertukar pemahaman (Lukas 2:46-47). r = jari-jari lingkaran tempat mereka berdiri.
export const SCHOLARS = { x: 79, z: -12, r: 3.6 };
export const PENYALIN = { x: -46, z: -66, r: 22 };
export const SCRIBE_HALL = { x: -49, z: -66, half: 13, h: 7.5, t: 0.5, door: 1.8 };
export const LETTER_FLOOR = { x: -48.4, z: -66, tile: 1.6 }; // pusat lantai; satu kotak huruf 1,6 m
// Tembok Nehemia (permainan Fill the Blank): 10 bagian tembok kota yang runtuh, dibangun kembali bersama bagian demi
// bagian (Nehemia 3). Setiap bagian = celah selebar 2 x BREACH_HALF meter di garis WALL: [nomor sisi WALL, posisi 0-1
// di sisi itu], urut searah jarum jam mulai dari tembok barat dekat Kota Atas. Tempat dipilih yang jauh dari gerbang,
// menara sudut, dan pelataran Bait Allah, dengan tanah yang landai.
export const BREACH_HALF = 8;
const BREACH_SPOTS = [[12, 0.5333], [13, 0.5], [0, 0.28], [0, 0.72], [1, 0.27], [1, 0.73], [7, 0.5], [9, 0.5], [11, 0.28], [11, 0.72]];
export const BREACHES = BREACH_SPOTS.map(([i, t], n) => {
  const p = WALL[i], q = WALL[(i + 1) % WALL.length];
  return { n: n + 1, x: p[0] + (q[0] - p[0]) * t, z: p[1] + (q[1] - p[1]) * t, half: BREACH_HALF };
});
// Halaman kerja bagian pertama (diratakan, ada jalan dari Kota Atas)
export const NEHEMIA_YARD = { x: -97, z: 8, r: 9 };

// Tangga naik ke pelataran Bait Allah: dari (x1, z1) di tepi pelataran turun ke (x2, z2), selebar w
export const STAIRS = [
  { name: 'barat', x1: TEMPLE.x - TEMPLE.w / 2, z1: -30, x2: 4, z2: -30, w: 7 },
  { name: 'selatan', x1: 55, z1: TEMPLE.z + TEMPLE.d / 2, x2: 55, z2: 30, w: 16 },
  { name: 'utara', x1: 55, z1: TEMPLE.z - TEMPLE.d / 2, x2: 55, z2: -106, w: 9 },
  { name: 'timur', x1: TEMPLE.x + TEMPLE.w / 2, z1: -40, x2: 118, z2: -40, w: 7 }
];

// ---------- Bentuk tanah ----------
const bump = (dx, dz, r) => Math.exp(-(dx * dx + dz * dz) / (r * r));
// Jarak titik ke garis (x1, z1)-(x2, z2) beserta posisi relatifnya (0 = ujung pertama, 1 = ujung kedua)
function toSegment(x, z, x1, z1, x2, z2) {
  const dx = x2 - x1, dz = z2 - z1, len2 = dx * dx + dz * dz;
  const t = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / len2));
  return { d: Math.hypot(x - (x1 + dx * t), z - (z1 + dz * t)), t };
}
function toLine(x, z, pts) {
  let best = { d: Infinity, t: 0 };
  for (let i = 1; i < pts.length; i++) {
    const s = toSegment(x, z, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
    if (s.d < best.d) best = s;
  }
  return best;
}
const HINNOM = [[-130, -60], [-118, 60], [-70, 120], [-10, 142], [50, 150], [100, 128]];
// Tinggi tanah alami (tanpa pelataran dan tangga); juga dipakai untuk menggambar permukaan tanah
function naturalHeight(x, z) {
  let h = 5;
  h += 13 * bump(x + 62, z - 18, 62);                     // bukit barat: Kota Atas
  h += 6 * bump(x - 10, z + 125, 70);                     // dataran utara (Bezeta, Betesda)
  const ridge = toSegment(x, z, 55, -90, 48, 120);        // punggung bukit timur: Bukit Bait Allah dan Kota Daud
  h += (8 - 6 * ridge.t) * Math.exp(-((ridge.d / 30) ** 2));
  const tyr = toSegment(x, z, 2, -70, 26, 125);           // Lembah Tiropeon, makin dalam ke selatan
  h -= (2 + 5 * tyr.t) * Math.exp(-((tyr.d / 16) ** 2));
  h -= 11 * Math.exp(-(((x - 110) / (x < 110 ? 12 : 22)) ** 2)); // Lembah Kidron (sisi timur lebih landai: kaki Bukit Zaitun)
  h -= 9 * Math.exp(-((toLine(x, z, HINNOM).d / 15) ** 2)); // Lembah Hinom (barat dan selatan)
  // Bukit Zaitun: naik landai dari Lembah Kidron sampai puncak sekitar x = 210, lalu turun pelan ke timur
  const up = Math.max(0, Math.min(1, (x - 140) / 70)), down = Math.max(0, Math.min(1, (x - 210) / 80));
  h += 26 * up * up * (3 - 2 * up) * (1 - 0.4 * down) * Math.exp(-(((z + 30) / 150) ** 2));
  const r = Math.hypot(x, z);
  if (r > 200) h += Math.min(1, (r - 200) / 120) ** 2 * (16 + 7 * Math.sin(Math.atan2(z, x) * 3 + 1)); // perbukitan jauh
  h += 0.7 * Math.sin(x * 0.071) * Math.sin(z * 0.053);   // tanah sedikit bergelombang
  return h;
}
// Tempat datar (pasar, kawasan, kolam, taman): tanah diratakan dengan peralihan halus selebar blend meter di tepinya
const FLATS = [
  { x: PLAZA.x, z: PLAZA.z, r: PLAZA.r + 3 },
  ...REGIONS.map((g) => ({ x: g.x, z: g.z, r: 19 })),
  { x: SILOAM.x, z: SILOAM.z, r: 7 },
  { x: PASTURE.x, z: PASTURE.z, r: 10 },
  { x: IBADAT.x, z: IBADAT.z, r: 10 },
  { x: PENYALIN.x, z: PENYALIN.z, r: PENYALIN.r },
  { x: NEHEMIA_YARD.x, z: NEHEMIA_YARD.z, r: NEHEMIA_YARD.r },
  { x: GETHSEMANE.x, z: GETHSEMANE.z, r: 11, blend: 20, h: 3.5, g: 0.12 } // Taman Getsemani: teras landai (miring ±7° ke timur) di kaki Bukit Zaitun
].map((f) => ({ blend: 10, h: naturalHeight(f.x, f.z), ...f }));
export function groundHeight(x, z) {
  let h = naturalHeight(x, z);
  for (const f of FLATS) {
    const d = Math.hypot(x - f.x, z - f.z);
    if (d < f.r + f.blend) {
      const k = d <= f.r ? 1 : 1 - (d - f.r) / f.blend;
      const target = f.h + (f.g || 0) * (x - f.x); // g: kemiringan teras ke arah timur (0 = datar)
      h += (target - h) * k * k * (3 - 2 * k);
    }
  }
  return h;
}
export function onTemple(x, z) {
  return Math.abs(x - TEMPLE.x) <= TEMPLE.w / 2 && Math.abs(z - TEMPLE.z) <= TEMPLE.d / 2;
}
// Tangga di titik ini (jika ada): t = 0 di tepi pelataran, 1 di kaki tangga
export function stairAt(x, z) {
  for (const s of STAIRS) {
    const seg = toSegment(x, z, s.x1, s.z1, s.x2, s.z2);
    const along = (s.x2 - s.x1) * (x - s.x1) + (s.z2 - s.z1) * (z - s.z1);
    if (seg.d <= s.w / 2 && along >= 0 && seg.t < 1) return { stair: s, t: seg.t };
  }
  return null;
}
export const stairBottom = (s) => groundHeight(s.x2, s.z2);
// Tinggi tempat kaki berpijak: tanah, pelataran Bait Allah, atau anak tangga
export function heightAt(x, z) {
  if (onTemple(x, z)) return TEMPLE.h;
  const st = stairAt(x, z);
  const g = groundHeight(x, z);
  if (st) return Math.max(g, TEMPLE.h + (stairBottom(st.stair) - TEMPLE.h) * st.t);
  return g;
}

// Apakah titik berada di dalam tembok kota
export function insideWall(x, z) {
  let inside = false;
  for (let i = 0, j = WALL.length - 1; i < WALL.length; j = i++) {
    const [xi, zi] = WALL[i], [xj, zj] = WALL[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

// Nama tempat di titik (x, z) beserta keterangan singkatnya
export function placeName(x, z) {
  if (Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r + 3) return { name: 'Pasar Kota', verse: 'Pusat keramaian Yerusalem, di Lembah Tiropeon' };
  if (Math.abs(x - TEMPLE.x) < TEMPLE.w / 2 + 2 && Math.abs(z - TEMPLE.z) < TEMPLE.d / 2 + 2) return { name: 'Bait Allah', verse: 'Rumah-Ku akan disebut rumah doa (Matius 21:13)' };
  if (Math.hypot(x - GOLGOTA.x, z - GOLGOTA.z) < 14) return { name: 'Golgota', verse: 'Tempat Yesus disalibkan (Yohanes 19:17-18)' };
  if (Math.hypot(x - KUBUR.x, z - KUBUR.z) < 12) return { name: 'Kubur di Taman', verse: 'Ia tidak ada di sini, sebab Ia telah bangkit (Matius 28:6)' };
  if (inRect(ANTONIA, x, z, 3)) return { name: 'Benteng Antonia', verse: 'Markas tentara Romawi; Paulus dibawa ke sini (Kisah Para Rasul 21:34)' };
  if (inRect(HERODES, x, z, 3)) return { name: 'Istana Herodes', verse: 'Istana raja; banyak ahli menduga Pilatus mengadili Yesus di sini (Markus 15:16)' };
  if (!insideWall(x, z)) {
    if (x > 95) return { name: 'Bukit Zaitun', verse: 'Taman Getsemani, tempat Yesus berdoa (Matius 26:36)' };
    return { name: 'Padang Gembala', verse: 'Tuhan adalah gembalaku (Mazmur 23:1)' };
  }
  if (Math.hypot(x - IBADAT.x, z - IBADAT.z) < 13) return { name: 'Rumah Ibadat', verse: 'Yesus membuka gulungan kitab dan membacanya (Lukas 4:16-20)' };
  if (Math.hypot(x - NEHEMIA_YARD.x, z - NEHEMIA_YARD.z) < NEHEMIA_YARD.r + 3 || BREACHES.some((b) => Math.hypot(x - b.x, z - b.z) < 13))
    return { name: 'Tembok Nehemia', verse: 'Seluruh bangsa bekerja dengan segenap hati (Nehemia 4:6)' };
  if (Math.hypot(x - PENYALIN.x, z - PENYALIN.z) < PENYALIN.r + 2) return { name: 'Halaman Para Penyalin', verse: 'Setiap ahli Taurat yang menerima pelajaran dari hal Kerajaan Sorga... (Matius 13:52)' };
  const reg = REGIONS.find((g) => Math.hypot(g.x - x, g.z - z) < 22);
  if (reg) return { name: reg.name, verse: reg.verse };
  if (Math.hypot(x - SILOAM.x, z - SILOAM.z) < 12) return { name: 'Kota Daud', verse: 'Kolam Siloam: "Pergilah, basuhlah dirimu" (Yohanes 9:7)' };
  return { name: 'Jalan Kota', verse: '' };
}

// Tempat yang bisa menjadi misi harian "kunjungi", dengan petunjuk arah dari pasar kota
export const VISIT_PLACES = [
  { name: 'Kolam Betesda', hint: 'di utara Bait Allah, dekat Gerbang Domba' },
  { name: 'Pasar Domba', hint: 'di utara kota' },
  { name: 'Kota Daud', hint: 'di selatan Bait Allah, menurun ke Kolam Siloam' },
  { name: 'Kota Atas', hint: 'di bukit barat kota' },
  { name: 'Bait Allah', hint: 'di timur kota, naik tangga ke pelataran' },
  { name: 'Bukit Zaitun', hint: 'di luar Gerbang Timur, seberang Lembah Kidron' },
  { name: 'Padang Gembala', hint: 'di luar Gerbang Lembah (barat daya)' }
];
