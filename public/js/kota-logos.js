// Logos World: Yerusalem zaman Alkitab dalam 3D. Pemain berjalan di kota dan masuk rumah untuk membuka game/materi yang sudah terbit.
// Tekstur foto (Poly Haven) dan model tokoh/hewan/pohon/barang (Quaternius dkk.) berlisensi CC0, disimpan di /public/assets/kota
// (daftar sumber: public/assets/kota/SUMBER.md). Rumah, tembok kota, dan Bait Allah dibentuk di sini dari bentuk dasar Three.js.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { makePerson as buildPerson, fitModel as fitGltf, SKINS, TUNICS } from './kota-tokoh.js?v=1'; // tokoh berpakaian zaman Alkitab (dipakai juga Menara Pantau)
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WALKERS, MERCHANTS, PRIESTS, SHEPHERD } from './kota-warga.js?v=1'; // teks percakapan warga
import { ASAF_TOPICS, ASAF_QA, ASAF_GREETING, ASAF_UNKNOWN, findAsafAnswer, relatedAsaf, scrollListAnswer } from './kota-asaf.js?v=1'; // bank tanya-jawab Asaf di Rumah Ibadat
// Peta kota (bentuk tanah, tembok, gerbang, kawasan, nama tempat); dipakai juga server
import { WORLD as Y_WORLD, TEMPLE, WALL, GATES, GATE_HALF, PLAZA, REGIONS, SILOAM, GETHSEMANE, PASTURE, STAIRS, IBADAT, PENYALIN, SCRIBE_HALL, LETTER_FLOOR, BREACHES, NEHEMIA_YARD, ANTONIA, HERODES, GOLGOTA, KUBUR, placeName as yPlaceName, groundHeight as yGround, heightAt as yHeightAt, insideWall as yInsideWall, stairBottom } from './kota-tempat.js?v=10';
import { DESA_LIST, MAP_NAMES, YERUSALEM_EXITS, YERUSALEM_KELEDAI, desaPlaceName, desaSpawn, yerusalemSpawn, routeOf, travelTime } from './kota-desa.js?v=3'; // lima kota di sekitar Yerusalem
import { buildKisah } from './kota-desa-bangun.js?v=3';
import { buildDesaLife, inReserved } from './kota-desa-hias.js?v=1'; // suasana kampung dan bangunan khas kota sekitar
import { createLetterFloor, MAX_SIDE } from './kota-lantai.js?v=12';
import { createNehemiahWall } from './kota-tembok.js?v=12';
import { createGatekeepers } from './kota-gerbang.js?v=8';
import { createScholarCircle } from './kota-alim.js?v=7';
import { createRumahBelajar } from './kota-desa-kuis.js?v=3'; // Rumah Belajar (Quiz) di kota sekitar Yerusalem
import { createDuelArena } from './kota-duel.js?v=2';
import { createPanduan } from './kota-panduan.js?v=1'; // panduan pemain baru (tur 5 langkah)
import { createCuaca } from './kota-cuaca.js?v=5'; // waktu (subuh-malam) dan cuaca
import { createLampu } from './kota-lampu.js?v=1'; // obor dan pelita yang menyala saat gelap
import { createAcara } from './kota-acara.js?v=2';
import { createKoleksi } from './kota-koleksi.js?v=3'; // Koleksi Gulungan: potongan gulungan yang dikumpulkan pemain // Acara Mingguan: penanda gedung acara dan panelnya
import { createSuara } from './kota-suara.js?v=1'; // suara suasana (hujan, angin, guntur, burung, jangkrik)
window.__kotaStarted = true; // tanda untuk halaman: pustaka 3D berhasil dimuat

const data = JSON.parse(document.getElementById('kota-data').textContent);
const $ = (id) => document.getElementById(id);

// ---------- Peta yang dibuka: Yerusalem (/kota) atau salah satu kota sekitar (/kota/<kunci>) ----------
// Kota sekitar memakai mesin yang sama; bagian khusus Yerusalem (Bait Allah, tembok, gedung permainan) hanya dibangun bila YER.
const DESA = data.kota && DESA_LIST[data.kota] ? DESA_LIST[data.kota] : null;
const YER = !DESA;
const MAP_KEY = DESA ? DESA.key : 'yerusalem';
const WORLD = DESA ? DESA.world : Y_WORLD;
const groundHeight = DESA ? DESA.ground : yGround;
const heightAt = DESA ? DESA.ground : yHeightAt;
const insideWall = DESA ? DESA.village : yInsideWall;
const placeName = DESA ? (x, z) => desaPlaceName(DESA, x, z) : yPlaceName;
const CENTER = DESA ? DESA.plaza : PLAZA; // alun-alun / pasar tempat pemain muncul
const fromUrl = new URLSearchParams(location.search).get('dari'); // kota asal perjalanan (tempat pemain tiba)

// ---------- Warna (palet Logos LAB untuk penanda; warna alam untuk lingkungan) ----------
const C = {
  primary: 0x1A237E, primaryDark: 0x121858, accent: 0xFF5722, highlight: 0xFFC107, success: 0x16A34A, white: 0xFFFFFF,
  sand: 0xE9DCB8, sandDark: 0xD8C79C, stone: 0xCDBB92, wall: 0xF3EAD3, grass: 0x9BB96A, olive: 0x6E8B47, trunk: 0x7A5B3A,
  water: 0x4FA3D9, skin: 0xE8B98A, roofDark: 0xB89B6A,
  // Warna kain dan rambut zaman itu (pewarna alami: linen, wol, cokelat, nila, merah kesumba)
  linen: 0xE9DFC8, wool: 0xA79A82, brown: 0x7A5638, indigo: 0x34476B, madder: 0x9A3B2A, olive: 0x6E6A3C, white: 0xF4F0E6,
  hair: 0x2A1E16, sandal: 0x5C4330
};

// Gaya gedung per jenis proyek: warna atap/tenda dan label
const KIND = {
  QUIZ: { color: C.accent, label: 'Quiz', icon: '?' },
  FILL_THE_BLANK: { color: C.highlight, label: 'Isi Kata', icon: '_' },
  WORD_SEARCH: { color: C.success, label: 'Cari Kata', icon: 'Aa' },
  CROSSWORD: { color: C.primary, label: 'TTS', icon: '#' },
  MATERI: { color: C.white, label: 'Materi', icon: '¶' },
  TANGGA: { color: C.highlight, label: 'Menara Pantau', icon: '▲' },
  IBADAT: { color: C.white, label: 'Rumah Ibadat', icon: '¶' },
  RAK: { color: C.white, label: 'Lemari Gulungan', icon: '¶', verb: 'Buka', bi: 'bi-book-half' },
  MEJA: { color: C.white, label: 'Pejabat Rumah Ibadat', icon: '?', verb: 'Bicara', bi: 'bi-chat-quote-fill' },
  BATU: { color: C.success, label: 'Taman Getsemani', icon: '·', verb: 'Baca', bi: 'bi-book-half' },
  ALIM: { color: C.highlight, label: 'Teka-Teki Silang · TTS', icon: '#', verb: 'Gabung', bi: 'bi-people-fill' },
  AHLI: { color: C.highlight, label: 'Lingkaran Ahli Taurat', icon: '?', verb: 'Bicara', bi: 'bi-chat-quote-fill' },
  TEMBOK: { color: C.primary, label: 'Isi Kata · Fill the Blank', icon: '_', verb: 'Bangun', bi: 'bi-bricks' },
  GERBANG: { color: C.accent, label: 'Ujian Quiz · cap surat jalan', icon: '?', verb: 'Hadap', bi: 'bi-shield-check' },
  LANTAI: { color: C.success, label: 'Cari Kata · Word Search', icon: 'Aa', verb: 'Buka', bi: 'bi-grid-3x3-gap-fill' },
  DUEL: { color: C.accent, label: 'Duel Quiz', icon: '?', verb: 'Tantang', bi: 'bi-lightning-charge-fill' },
  TANDAI: { color: C.highlight, label: 'Gulungan Rusak', icon: 'Aa', verb: 'Tandai', bi: 'bi-cursor-fill' },
  BELAJAR: { color: C.accent, label: 'Quiz kisah kota', icon: '?', verb: 'Belajar', bi: 'bi-mortarboard-fill' },
  KISAH: { color: C.highlight, label: 'Tempat kisah', icon: '¶', verb: 'Baca', bi: 'bi-book-half' },
  JALAN: { color: C.success, label: 'Perjalanan ke kota lain', icon: '→', verb: 'Berangkat', bi: 'bi-signpost-split-fill' },
  KELEDAI: { color: C.brown, label: 'Keledai sewaan', icon: '·', verb: 'Naik', bi: 'bi-arrow-up-circle-fill' },
  SOON: { color: C.roofDark, label: 'Segera hadir', icon: '…' }
};

const SLOTS = [[-9, -8], [9, -8], [-11, 6], [11, 6], [0, -13], [0, 12]]; // posisi rumah relatif ke pusat kawasan

// ---------- Elemen tampilan ----------
const ui = {
  loading: $('kota-loading'), error: $('kota-error'), region: $('kota-region'), toast: $('kota-toast'),
  enter: $('kota-enter'), enterTitle: $('kota-enter-title'), enterKind: $('kota-enter-kind'), enterBtn: $('kota-enter-btn'),
  enterIcon: $('kota-enter-icon'), enterLabel: $('kota-enter-label'),
  list: $('kota-list'), listBody: $('kota-list-body'), quality: $('kota-quality'), joy: $('kota-joy'), knob: $('kota-knob'),
  jump: $('kota-jump'), tangga: $('kota-tangga'), ibadat: $('kota-ibadat'), ask: $('kota-ask'), batu: $('kota-batu'), enterProgress: $('kota-enter-progress'), online: $('kota-online'), onlineText: $('kota-online-text')
};

// ---------- Renderer ----------
const prefersLight = localStorage.getItem('kota-grafik') ? localStorage.getItem('kota-grafik') === 'ringan' : window.matchMedia('(pointer: coarse)').matches;
let lightMode = prefersLight;
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: !lightMode });
} catch (e) {
  ui.loading.classList.add('hidden');
  ui.error.classList.remove('hidden');
  throw e;
}
const stage = $('kota-stage');
stage.appendChild(renderer.domElement);
renderer.domElement.setAttribute('aria-label', 'Dunia 3D Logos World');
renderer.domElement.style.touchAction = 'none';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xEADFC6);
scene.fog = new THREE.Fog(0xEADFC6, 120, 430);
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 1100);

const hemi = new THREE.HemisphereLight(0xFFF6E8, 0xB59D74, 1.15);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xFFEBCB, 1.9);
sun.position.set(30, 50, 20);
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 140 });
scene.add(sun, sun.target);

function applyQuality() {
  renderer.setPixelRatio(lightMode ? 1 : Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = !lightMode;
  sun.castShadow = !lightMode;
  // Di HP kata "Grafik:" disembunyikan supaya label lokasi di tengah atas tidak terjepit (tahap 20)
  const mode = lightMode ? 'Ringan' : 'Bagus';
  const kata = document.createElement('span');
  kata.className = 'hidden sm:inline';
  kata.textContent = 'Grafik: ';
  const ikon = document.createElement('i');
  ikon.className = 'bi bi-sliders sm:hidden mr-1';
  ui.quality.replaceChildren(ikon, kata, document.createTextNode(mode));
  ui.quality.setAttribute('aria-label', 'Kualitas grafik: ' + mode + ' (klik untuk mengganti)');
  scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => { m.needsUpdate = true; }); });
  resize();
}
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h, false);
  renderer.domElement.style.width = w + 'px';
  renderer.domElement.style.height = h + 'px';
  camera.aspect = w / Math.max(1, h);
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(stage);

// ---------- Pembantu bentuk ----------
const mats = new Map();
const mat = (color, opts = {}) => {
  const key = color + JSON.stringify(opts);
  if (!mats.has(key)) mats.set(key, new THREE.MeshLambertMaterial({ color, ...opts }));
  return mats.get(key);
};
function mesh(geo, color, x = 0, y = 0, z = 0, opts) {
  const m = new THREE.Mesh(geo, mat(color, opts));
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
const colliders = []; // lingkaran penghalang: { x, z, r }
const solids = []; // bangunan yang tidak boleh ditembus kamera
const signs = []; // papan nama melayang; disembunyikan jika terlalu dekat dengan kamera

// Label melayang (teks digambar di kanvas, jadi judul dari pengguna tidak pernah menjadi HTML)
function label(lines, { bg = 'rgba(18,24,88,0.88)', fg = '#FFFFFF', sub = '#FFC107', width = 512, progress = null } = {}) {
  const cv = document.createElement('canvas');
  cv.width = width; cv.height = 160;
  const g = cv.getContext('2d');
  g.fillStyle = bg;
  roundRect(g, 4, 4, width - 8, 152, 36); g.fill();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // Baris atas mengecil sendiri bila terlalu panjang (misalnya jenis gedung + kemajuan) supaya tidak terpotong
  g.fillStyle = sub;
  let size = 34;
  do { g.font = '800 ' + size + 'px Poppins, Inter, sans-serif'; } while (g.measureText(lines[0]).width > width - 60 && --size > 20);
  g.fillText(fit(g, lines[0], width - 60), width / 2, 50);
  g.fillStyle = fg; g.font = '700 44px Inter, sans-serif';
  g.fillText(fit(g, lines[1] || '', width - 50), width / 2, progress === null ? 108 : 100);
  if (progress !== null) {
    // Batang kemajuan di bawah judul: abu-abu = belum, kuning = sudah, hijau jika selesai semua
    g.fillStyle = 'rgba(255,255,255,0.2)'; roundRect(g, 60, 132, width - 120, 12, 6); g.fill();
    if (progress > 0) { g.fillStyle = progress >= 1 ? '#22C55E' : '#FFC107'; roundRect(g, 60, 132, Math.max(12, (width - 120) * Math.min(1, progress)), 12, 6); g.fill(); }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false }));
  sp.scale.set(width / 80, 2, 1);
  signs.push(sp);
  return sp;
}
function fit(g, text, max) {
  if (g.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && g.measureText(t + '…').width > max) t = t.slice(0, -1);
  return t + '…';
}
function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

// ---------- Tekstur foto (CC0, Poly Haven) ----------
// UV dihitung dari ukuran benda (dalam meter), jadi satu tekstur bisa dipakai di benda besar maupun kecil tanpa melar.
const TEX = '/public/assets/kota/textures/';
const TEX_V = 3; // naikkan setelah mengganti isi file tekstur supaya browser tidak memakai gambar lama
const texLoader = new THREE.TextureLoader();
const texCache = new Map();
function tex(name, color = true) {
  if (!texCache.has(name)) {
    const t = texLoader.load(TEX + name + '.jpg?v=' + TEX_V);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    texCache.set(name, t);
  }
  return texCache.get(name);
}
const surfCache = new Map();
// Bahan bertekstur; normal map (kesan timbul) hanya dimuat di grafik Bagus
// color boleh angka hex atau [r, g, b]; nilai > 1 mencerahkan tekstur (batu kapur Yerusalem berwarna krem pucat)
function surf(name, color = 0xFFFFFF) {
  const key = name + color;
  if (!surfCache.has(key)) {
    const m = new THREE.MeshLambertMaterial({ map: tex(name), normalMap: lightMode ? null : tex(name + '_n', false) });
    if (Array.isArray(color)) m.color.setRGB(color[0], color[1], color[2]); else m.color.setHex(color);
    surfCache.set(key, m);
  }
  return surfCache.get(key);
}
const LIME = [1, 1, 1], LIME2 = [1.04, 1.02, 1], LIME_DIM = [0.86, 0.84, 0.82];
function worldUV(geo, tile = 2.5) {
  const pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i)), nz = Math.abs(nor.getZ(i));
    let u, v;
    if (ny >= nx && ny >= nz) { u = pos.getX(i); v = pos.getZ(i); } else if (nx >= nz) { u = pos.getZ(i); v = pos.getY(i); } else { u = pos.getX(i); v = pos.getY(i); }
    uv.setXY(i, u / tile, v / tile);
  }
  uv.needsUpdate = true;
  return geo;
}
const boxGeo = (w, h, d, tile) => worldUV(new THREE.BoxGeometry(w, h, d), tile);
function solid(geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}

// ---------- Penghalang ----------
// Kotak berputar (rumah, Bait Allah): { x, z, hw, hd, c, s }
const boxes = [];
// opts.lv: hanya menghalangi di lantai itu (Rumah Ibadat 2 lantai); opts.inner: perabot dalam gedung (tidak digambar di peta)
function addBox(x, z, hw, hd, rot = 0, opts = {}) { boxes.push({ x, z, hw, hd, c: Math.cos(rot), s: Math.sin(rot), lv: opts.lv, inner: !!opts.inner }); }
// Garis penghalang (tembok kota, tepi pelataran, sisi tangga): { x1, z1, x2, z2, r }
const lines = [];
function addLine(x1, z1, x2, z2, r = 1.2) { lines.push({ x1, z1, x2, z2, r }); }
// Garis a-b dikurangi celah-celah (gerbang, mulut tangga): celah = [{ x, z, half }] yang terletak di garis itu
function splitLine(a, b, gaps) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len;
  const cuts = gaps.map((g) => ({ t: (g.x - a[0]) * ux + (g.z - a[1]) * uz, off: Math.abs((g.x - a[0]) * uz - (g.z - a[1]) * ux), half: g.half }))
    .filter((c) => c.off < 1 && c.t > -c.half && c.t < len + c.half).sort((p, q) => p.t - q.t);
  const parts = [];
  let from = 0;
  cuts.forEach((c) => { if (c.t - c.half > from) parts.push([from, c.t - c.half]); from = Math.max(from, c.t + c.half); });
  if (from < len) parts.push([from, len]);
  return parts.map(([t1, t2]) => [[a[0] + ux * t1, a[1] + uz * t1], [a[0] + ux * t2, a[1] + uz * t2]]);
}
const GATE_GAPS = GATES.map((g) => ({ x: g.x, z: g.z, half: GATE_HALF }));
const WALL_GAPS = [...GATE_GAPS, ...BREACHES]; // celah tembok: gerbang + 10 bagian runtuh Tembok Nehemia (dibangun di kota-tembok.js)

// ---------- Model 3D (CC0) ----------
const loadingText = $('kota-loading-text');
const MODEL_NAMES = ['pria', 'wanita', 'keledai', 'domba', 'zaitun', 'kurma', 'kendi', 'tempayan', 'peti', 'gerobak', 'lapak'];
const gltfLoader = new GLTFLoader();
let loadedCount = 0;
function loadModel(name) {
  return new Promise((resolve) => {
    const done = (g) => { clearTimeout(timer); loadedCount++; if (loadingText) loadingText.textContent = 'Memuat penduduk dan pepohonan… ' + Math.round(loadedCount * 100 / MODEL_NAMES.length) + '%'; resolve(g); };
    const timer = setTimeout(() => done(null), 30000); // terlalu lama: kota tetap dibuka dengan bentuk sederhana
    gltfLoader.load('/public/assets/kota/models/' + name + '.glb', done, undefined, () => done(null));
  });
}
const models = Object.fromEntries((await Promise.all(MODEL_NAMES.map(loadModel))).map((g, i) => [MODEL_NAMES[i], g]));
if (loadingText) loadingText.textContent = 'Membangun ' + MAP_NAMES[MAP_KEY] + '…';

// Ukuran asli model diubah ke tinggi tertentu (meter); titik bawah tepat di tanah
function fitModel(name, height) {
  return fitGltf(models[name], height);
}
function prop(name, height, x, z, rot = 0, y = heightAt(x, z)) {
  const info = fitModel(name, height);
  if (!info) return null;
  let skinned = false;
  info.g.scene.traverse((o) => { if (o.isSkinnedMesh) skinned = true; });
  const inner = skinned ? SkeletonUtils.clone(info.g.scene) : info.g.scene.clone(true); // model bertulang perlu salinan tulang sendiri
  inner.position.set(-info.center.x, -info.minY, -info.center.z);
  const wrap = new THREE.Group();
  wrap.add(inner); wrap.scale.setScalar(info.scale); wrap.position.set(x, y, z); wrap.rotation.y = rot;
  wrap.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(wrap);
  return wrap;
}
// Banyak salinan satu model (pohon) digambar sekaligus supaya ringan: list = [{ x, y, z, s, r }]
function scatter(name, height, list, tune) {
  const info = fitModel(name, height);
  if (!info || !list.length) return false;
  const parts = [];
  info.g.scene.traverse((o) => { if (o.isMesh) parts.push(o); });
  const shift = new THREE.Matrix4().makeTranslation(-info.center.x, -info.minY, -info.center.z);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  parts.forEach((part) => {
    const material = tune ? tune(part.material.clone()) : part.material;
    const inst = new THREE.InstancedMesh(part.geometry, material, list.length);
    list.forEach((p, i) => {
      q.setFromAxisAngle(up, p.r || 0);
      m.compose(new THREE.Vector3(p.x, p.y ?? heightAt(p.x, p.z), p.z), q, new THREE.Vector3().setScalar(info.scale * (p.s || 1)));
      inst.setMatrixAt(i, m.multiply(shift).multiply(part.matrixWorld));
    });
    inst.castShadow = true; inst.receiveShadow = true;
    inst.computeBoundingSphere();
    scene.add(inst);
  });
  return true;
}

// ---------- Tanah, bukit dan lembah ----------
// Langit (waktu dan cuaca) dibuat oleh kota-cuaca.js; lihat createCuaca di bawah

// Permukaan tanah mengikuti groundHeight (kota-tempat.js). Di bawah pelataran Bait Allah tanah diturunkan
// supaya tidak menembus lantai pelataran.
// Tanah dicampur dari empat tekstur menurut kawasan (takaran per titik di atribut `splat`):
//   bukit di luar tembok = batu (Rocky Terrain) + rumput + tanah; taman (Getsemani, Padang Gembala) = rumput + tanah;
//   dalam kota = batu + rumput + lempeng batu berlumut. Pola acak lembut membuat campurannya berupa petak-petak alami.
const GARDEN = { x0: GETHSEMANE.x - 10, x1: GETHSEMANE.x + 11, z0: GETHSEMANE.z - 11, z1: GETHSEMANE.z + 11 };
const inGarden = (x, z, m = 0) => x > GARDEN.x0 - m && x < GARDEN.x1 + m && z > GARDEN.z0 - m && z < GARDEN.z1 + m;
function hash2(i, j, s) {
  let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
// Derau nilai halus (0..1) dengan ukuran petak `scale` meter
function vnoise(x, z, scale, s) {
  const fx = x / scale, fz = z / scale, i = Math.floor(fx), j = Math.floor(fz);
  const tx = fx - i, tz = fz - j, sx = tx * tx * (3 - 2 * tx), sz = tz * tz * (3 - 2 * tz);
  const a = hash2(i, j, s), b = hash2(i + 1, j, s), c = hash2(i, j + 1, s), d = hash2(i + 1, j + 1, s);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}
// Seberapa "taman" sebuah titik (0..1), dengan tepi yang melandai 6 m
function gardenAmount(x, z) {
  if (DESA) return DESA.garden(x, z); // ladang dan kebun di sekitar kota kecil
  const dx = Math.max(GARDEN.x0 - x, 0, x - GARDEN.x1), dz = Math.max(GARDEN.z0 - z, 0, z - GARDEN.z1);
  const g = 1 - Math.min(1, Math.hypot(dx, dz) / 6);
  const p = 1 - Math.min(1, Math.max(0, Math.hypot(x - PASTURE.x, z - PASTURE.z) - 20) / 8);
  return Math.max(g, p);
}
const GROUND_MIX = { // [batu, rumput, tanah, batu berlumut]
  bukit: [1.0, 0.9, 0.7, 0], taman: [0, 1.6, 0.45, 0], kota: [0.75, 0.45, 0, 1.0]
};
function groundSplat(x, z) {
  const base = insideWall(x, z) ? GROUND_MIX.kota : (() => {
    const g = gardenAmount(x, z);
    return GROUND_MIX.bukit.map((v, k) => v * (1 - g) + GROUND_MIX.taman[k] * g);
  })();
  const w = base.map((v, k) => {
    const n = 0.65 * vnoise(x, z, 24, k + 1) + 0.35 * vnoise(x, z, 9, k + 11);
    const t = Math.min(1, Math.max(0, (n - 0.25) / 0.5));
    return v * (0.08 + t * t * (3 - 2 * t));
  });
  const sum = w[0] + w[1] + w[2] + w[3] || 1;
  return w.map((v) => v / sum);
}
(function terrain() {
  const size = 1000, seg = lightMode ? 125 : 200;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  geo.translate(20, 0, 0);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  const splat = new Float32Array(pos.count * 4), green = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    let h = groundHeight(x, z);
    if (YER && Math.abs(x - TEMPLE.x) < TEMPLE.w / 2 + 0.5 && Math.abs(z - TEMPLE.z) < TEMPLE.d / 2 + 0.5) h = Math.min(h, TEMPLE.h - 1);
    pos.setY(i, h);
    uv.setXY(i, x / 8, z / 8); // satu ulangan tekstur batu = 8 m (tekstur lain diatur di shader)
    splat.set(groundSplat(x, z), i * 4);
    // Kehijauan rumput: taman paling hijau, bukit sedikit, dalam kota hampir kering
    green[i] = insideWall(x, z) ? 0.15 : 0.4 + 0.6 * gardenAmount(x, z);
  }
  geo.setAttribute('splat', new THREE.BufferAttribute(splat, 4));
  geo.setAttribute('hijau', new THREE.BufferAttribute(green, 1));
  geo.computeVertexNormals();
  const material = new THREE.MeshLambertMaterial({ map: tex('tanah-batu') });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.mapGrass = { value: tex('rumput') };
    shader.uniforms.mapDirt = { value: tex('tanah') };
    shader.uniforms.mapMoss = { value: tex('batu-lumut') };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 splat;\nattribute float hijau;\nvarying vec4 vSplat;\nvarying float vHijau;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSplat = splat;\nvHijau = hijau;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vSplat;\nvarying float vHijau;\nuniform sampler2D mapGrass;\nuniform sampler2D mapDirt;\nuniform sampler2D mapMoss;')
      .replace('#include <map_fragment>', `
      #ifdef USE_MAP
        vec2 tu = vMapUv;
        // Batu dicampur dengan dirinya sendiri (2,7x lebih besar, diputar 30 derajat) supaya tidak tampak berulang
        vec4 rock = mix(texture2D(map, tu), texture2D(map, mat2(0.866, -0.5, 0.5, 0.866) * tu * 0.37 + vec2(0.31, 0.17)), 0.45);
        vec4 grass = mix(texture2D(mapGrass, tu * 2.6), texture2D(mapGrass, tu * 0.9 + vec2(0.5)), 0.4);
        grass *= mix(vec4(1.0), vec4(0.6, 1.02, 0.36, 1.0), vHijau);
        vec4 dirt = texture2D(mapDirt, tu * 1.6) * vec4(1.12, 1.07, 1.0, 1.0);
        vec4 moss = texture2D(mapMoss, tu * 2.7);
        vec4 w = vSplat / max(vSplat.x + vSplat.y + vSplat.z + vSplat.w, 0.001);
        diffuseColor *= rock * w.x + grass * w.y + dirt * w.z + moss * w.w;
      #endif`);
  };
  material.customProgramCacheKey = () => 'tanah-campur-6';
  const m = new THREE.Mesh(geo, material);
  m.receiveShadow = true;
  scene.add(m);
})();

// ---------- Jalan setapak ----------
// Jalan berupa pita yang mengikuti naik-turun tanah. Jalur yang sama dipakai warga yang berjalan.
const P0 = [PLAZA.x, PLAZA.z];
const [ST_W, ST_S, ST_N, ST_E] = STAIRS; // tangga barat, selatan, utara, timur ke pelataran Bait Allah
// Arah hadap Rumah Ibadat (ke jalan Kota Daud) dan titik di depan tangga serambinya
const IB_DIR = (() => { const dx = IBADAT.faceX - IBADAT.x, dz = IBADAT.faceZ - IBADAT.z, l = Math.hypot(dx, dz); return [dx / l, dz / l]; })();
const IB_DOOR = [IBADAT.x + IB_DIR[0] * 9.5, IBADAT.z + IB_DIR[1] * 9.5];
const PATHS = DESA ? { ...DESA.paths, ...Object.fromEntries(DESA.exits.filter((e) => e.path).map((e) => ['ke-' + e.to, e.path])) } : {
  atas: [P0, [-30, 12], [-42, 22], [-62, 22]],
  domba: [P0, [-10, -30], [-12, -100], [-32, -100]],
  betesda: [[-12, -100], [0, -112], [8, -116], [28, -116]],
  baitBarat: [P0, [0, -24], [ST_W.x2, ST_W.z2], [ST_W.x1, ST_W.z1], [38, -30]],
  daud: [P0, [18, 20], [32, 40], [30, 62], [50, 62]],
  baitSelatan: [[32, 40], [ST_S.x2, ST_S.z2], [ST_S.x1, ST_S.z1], [55, 2]],
  siloam: [[30, 62], [36, 90], [SILOAM.x, SILOAM.z - 6]],
  baitUtara: [[28, -116], [48, -116], [ST_N.x2, ST_N.z2], [ST_N.x1, ST_N.z1]],
  gerbangDomba: [[48, -116], [41, -138], [45, -168]],
  timur: [[38, -30], [80, -30], [ST_E.x1, ST_E.z1], [ST_E.x2, ST_E.z2], [GETHSEMANE.x, GETHSEMANE.z], [150, -36], [176, -36]],
  air: [[50, 62], [70, 62], [79, 65], [96, 68], [108, 40], [114, -26], [ST_E.x2, ST_E.z2]],
  lembah: [P0, [-20, 40], [-40, 80], [-47, 101], [-46, 130], [PASTURE.x, PASTURE.z]],
  ibadat: [[IBADAT.faceX, IBADAT.faceZ], IB_DOOR],
  penyalin: [[-11.3, -66], [SCRIBE_HALL.x + SCRIBE_HALL.half + 0.4, -66]], // berhenti di pintu Rumah Penyalin
  tembok: [[-62, 22], [-84, 21], [NEHEMIA_YARD.x + 3, NEHEMIA_YARD.z + 2]], // dari Kota Atas ke halaman kerja Tembok Nehemia
  golgota: [[43, -152], [10, -160], [-30, -154], [-55, -136], [KUBUR.x + 9, KUBUR.z - 1]], // dari luar Gerbang Domba ke Golgota dan kubur di taman
  ...Object.fromEntries(YERUSALEM_EXITS.map((e) => ['ke-' + e.to, e.path])) // jalan ke Betfage, Betania, Betlehem, Emaus
};
const ROADS = []; // potongan jalan lurus { x1, z1, x2, z2, w } (rumah hiasan tidak boleh menutupi jalan)
const roadParts = [];
const onStair = (x, z) => YER && STAIRS.some((s) => {
  const dx = s.x2 - s.x1, dz = s.z2 - s.z1, len2 = dx * dx + dz * dz, t = ((x - s.x1) * dx + (z - s.z1) * dz) / len2;
  return t > -0.02 && t < 1.02 && Math.abs((x - s.x1) * dz - (z - s.z1) * dx) / Math.sqrt(len2) < s.w / 2 + 0.5;
});
function road(pts, width = 4) {
  for (let i = 1; i < pts.length; i++) {
    const [x1, z1] = pts[i - 1], [x2, z2] = pts[i];
    ROADS.push({ x1, z1, x2, z2, w: width });
    const len = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.ceil(len / 2));
    const px = -(z2 - z1) / len * width / 2, pz = (x2 - x1) / len * width / 2;
    const v = [], idx = [], uvs = [];
    for (let k = 0; k <= n; k++) {
      const t = k / n, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t;
      [[x - px, z - pz], [x + px, z + pz]].forEach(([vx, vz]) => { v.push(vx, heightAt(vx, vz) + 0.08, vz); uvs.push(vx / 3, vz / 3); });
      if (k) { const b = (k - 1) * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
    }
    if (onStair((x1 + x2) / 2, (z1 + z2) / 2)) continue; // tangga punya anak tangga sendiri
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx); g.computeVertexNormals();
    roadParts.push(g);
  }
}
Object.values(PATHS).forEach((pts) => road(pts));
(function () {
  // Jalan di dalam dan luar kota berupa jalan setapak tanah padat berkerikil (Rocky Trail 02)
  const m = new THREE.Mesh(mergeGeometries(roadParts), surf('setapak', [1.12, 1.08, 1.02]));
  m.receiveShadow = true; scene.add(m);
})();

// Sumur batu berlubang: dinding luar, bibir batu, dinding dalam yang makin gelap ke bawah (kesan dalam),
// air gelap di dasar, dan kerekan kayu dengan tali dan ember. Dipakai alun-alun Yerusalem, alun-alun kota
// sekitar, dan Sumur Daud di Betlehem (lewat ctx.well). rOut = jari-jari luar, h = tinggi bibir dari tanah.
function buildWell(rOut, h) {
  const g = new THREE.Group();
  const rIn = rOut - 0.38;
  const stone = surf('tembok');
  g.add(solid(worldUV(new THREE.CylinderGeometry(rOut, rOut + 0.12, h, 24, 1, true), 1.2), stone, 0, h / 2, 0));
  const inner = worldUV(new THREE.CylinderGeometry(rIn, rIn, h, 24, 6, true), 1.2);
  const pos = inner.attributes.position, col = [];
  for (let i = 0; i < pos.count; i++) {
    const k = (pos.getY(i) + h / 2) / h; // 0 = dasar, 1 = bibir
    const v = 0.015 + 0.6 * Math.pow(k, 2.6);
    col.push(v, v * 0.9, v * 0.78);
  }
  inner.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.add(solid(inner, new THREE.MeshLambertMaterial({ map: stone.map, vertexColors: true, side: THREE.BackSide }), 0, h / 2, 0));
  const rim = new THREE.RingGeometry(rIn, rOut + 0.05, 24, 1); rim.rotateX(-Math.PI / 2);
  g.add(solid(worldUV(rim, 1.2), stone, 0, h, 0));
  const water = new THREE.CircleGeometry(rIn, 24); water.rotateX(-Math.PI / 2);
  g.add(solid(water, new THREE.MeshBasicMaterial({ color: 0x020406 }), 0, 0.12, 0)); // tidak terkena cahaya: dasar sumur gelap
  // Kilau kecil di permukaan air yang jauh di bawah
  const glint = new THREE.CircleGeometry(rIn * 0.35, 16); glint.rotateX(-Math.PI / 2);
  g.add(solid(glint, new THREE.MeshBasicMaterial({ color: 0x1A3442, transparent: true, opacity: 0.35 }), rIn * 0.2, 0.13, -rIn * 0.15));
  // Kerekan: dua tiang, gulungan tali, engkol, tali turun, dan ember tergantung di atas lubang
  const wood = surf('kayu'), px = rOut - 0.15;
  [-px, px].forEach((x) => g.add(solid(boxGeo(0.22, h + 1.5, 0.22, 1), wood, x, (h + 1.5) / 2, 0)));
  const rollY = h + 1.15;
  const roller = new THREE.CylinderGeometry(0.1, 0.1, px * 2 + 0.3, 10); roller.rotateZ(Math.PI / 2);
  g.add(solid(roller, wood, 0, rollY, 0));
  const coil = new THREE.CylinderGeometry(0.16, 0.16, 0.6, 10); coil.rotateZ(Math.PI / 2);
  g.add(solid(coil, mat(0xB59A6A), 0, rollY, 0));
  g.add(solid(boxGeo(0.08, 0.45, 0.08, 1), wood, px + 0.2, rollY - 0.2, 0));
  g.add(solid(boxGeo(0.08, 0.08, 0.3, 1), wood, px + 0.2, rollY - 0.42, 0.11));
  const ropeLen = 0.75;
  g.add(solid(new THREE.CylinderGeometry(0.025, 0.025, ropeLen, 5), mat(0xB59A6A), 0, rollY - 0.16 - ropeLen / 2, 0.14));
  const bucketY = rollY - 0.16 - ropeLen - 0.17;
  g.add(solid(new THREE.CylinderGeometry(0.22, 0.17, 0.34, 12, 1, true), mat(0x7A5534, { side: THREE.DoubleSide }), 0, bucketY, 0.14));
  g.add(solid(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 12), mat(0x3A2614), 0, bucketY - 0.16, 0.14));
  return g;
}

// ---------- Pasar kota ----------
const STALLS = [[-8, -6, 0.9], [8, -6, -0.9], [-9, 6, 2.3], [9, 6, -2.3]].map(([x, z, r]) => [PLAZA.x + x, PLAZA.z + z, r]);
if (YER) {
const PY = groundHeight(PLAZA.x, PLAZA.z);
const plaza = new THREE.Mesh(worldUV(new THREE.CylinderGeometry(PLAZA.r, PLAZA.r, 1, 48), 3), surf('jalan', 0xF2E6D0));
plaza.position.set(PLAZA.x, PY - 0.4, PLAZA.z); plaza.receiveShadow = true; scene.add(plaza);
// Sumur batu di tengah pasar
const well = buildWell(2, 1.1);
well.position.set(PLAZA.x, PY, PLAZA.z);
scene.add(well); solids.push(well);
colliders.push({ x: PLAZA.x, z: PLAZA.z, r: 2.4 });
const cityName = label(['SELAMAT DATANG DI', 'Yerusalem'], { width: 600 });
cityName.position.set(PLAZA.x, PY + 5.4, PLAZA.z);
scene.add(cityName);
// Lapak pedagang, gerobak, tempayan, dan peti di sekeliling pasar
STALLS.forEach(([x, z, r]) => {
  if (prop('lapak', 3.2, x, z, r)) colliders.push({ x, z, r: 1.8 });
  prop('peti', 0.6, x + Math.cos(r) * 1.6, z - Math.sin(r) * 1.6, r);
  prop('tempayan', 0.8, x - Math.cos(r) * 1.7, z + Math.sin(r) * 1.7, r);
});
prop('gerobak', 1.8, PLAZA.x - 4, PLAZA.z + 10.5, 1.2); colliders.push({ x: PLAZA.x - 4, z: PLAZA.z + 10.5, r: 1.4 });
[[3, 2.6], [2.4, 3.1], [-2.7, -2.6]].forEach(([x, z]) => prop('kendi', 0.55, PLAZA.x + x, PLAZA.z + z, x));
}

// ---------- Kemajuan pemain ----------
// place.progress hanya ada jika pemain login: game = level lulus/total, materi = selesai (0/1) + persen baca
function isDone(place) { return !!place.progress && place.progress.total > 0 && place.progress.done >= place.progress.total; }
function progressText(place) {
  const pr = place.progress;
  if (place.kind === 'IBADAT') {
    const n = place.materials.length;
    if (!n) return 'Belum ada gulungan';
    if (!pr) return n + ' gulungan';
    return isDone(place) ? 'Selesai' : pr.done + '/' + n + ' gulungan dibaca';
  }
  if (!pr) return place.levels ? place.levels + ' level' : '';
  if (isDone(place)) return 'Selesai';
  if (place.kind === 'MATERI') return pr.percent > 0 ? pr.percent + '% dibaca' : 'Belum dibaca';
  return pr.done > 0 ? pr.done + '/' + pr.total + ' level lulus' : 'Belum dimainkan';
}
function progressRatio(place) {
  const pr = place.progress;
  if (!pr) return null;
  return place.kind === 'MATERI' ? (isDone(place) ? 1 : pr.percent / 100) : (pr.total ? pr.done / pr.total : 0);
}
// Bintang emas berputar di atas rumah yang sudah selesai
const stars = [];
function starMesh() {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.45 : 1, a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r); else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.25, bevelEnabled: false });
  geo.center();
  return mesh(geo, C.highlight, 0, 0, 0, { emissive: C.highlight, emissiveIntensity: 0.55 });
}

// ---------- Rumah zaman Alkitab ----------
// Gaya rumah tanah liat/bata lumpur Timur Tengah: dinding tebal berplester lumpur kasar yang sedikit mengecil ke atas,
// bingkai jendela berplester halus, ceruk segitiga di atas jendela, ujung balok kayu atap yang menonjol, atap datar.
// Bentuk: 'blok' (satu blok), 'menara' (bagian tengah lebih tinggi dengan deretan jendela atas), 'loteng' (kamar atas
// di atap), 'kubah' (kubah kecil di atap), 'el' (blok kedua lebih rendah di samping, denah huruf L).
// Warna lumpur: oker, pasir, tanah tua, kapur putih; sebagian rumah tetap batu kapur Yerusalem (plester krem).
const MUD_TONES = [[1.0, 0.96, 0.9], [1.1, 1.08, 1.02], [0.88, 0.8, 0.7], [1.24, 1.24, 1.22]];
// Kota Bawah dan Kota Daud (rakyat biasa): rumah tanah liat dan batu kapur sederhana; kubah jarang (baru umum berabad-abad kemudian)
const HOUSE_SHAPES = ['blok', 'menara', 'loteng', 'el'];
// Kota Atas (bukit barat, tempat tinggal imam dan orang kaya): rumah batu kapur bertingkat, sering dengan halaman berpagar
const STONE_SHAPES = ['halaman', 'halaman', 'loteng', 'blok'];
const upperCity = (x, z) => z > -58 && z < 100 && x < 2 + (z + 70) * 0.123 - 14; // barat Lembah Tiropeon
const lighter = (tone) => tone.map((c) => c * 1.02);
const holeMat = mat(0x24190F);
// Sebagian jendela (2 dari 5) berpendar hangat saat gelap, seolah ada pelita di dalam rumah (diatur di update)
const winMat = mat(0x24190F, { emissive: 0xFFA04A, emissiveIntensity: 0 });
let winCount = 0;
function stoneLook(pick) {
  // Batu kapur berplester (dua warna) atau batu potong (rumah orang kaya)
  if (pick < 0.4) return { wall: surf('plester', LIME), trim: surf('plester2', [1.1, 1.08, 1.04]), stone: true };
  if (pick < 0.75) return { wall: surf('plester2', LIME2), trim: surf('plester', [1.06, 1.05, 1.02]), stone: true };
  return { wall: surf('batu-bait', [1.12, 1.07, 1.0]), trim: surf('plester2', [1.1, 1.08, 1.04]), stone: true };
}
function wallLook(pick) {
  // pick 0..1: 0-0.78 lumpur (4 warna), sisanya batu kapur
  if (pick < 0.78) {
    const tone = MUD_TONES[Math.floor(pick / 0.78 * MUD_TONES.length) % MUD_TONES.length];
    return { wall: surf('lumpur', tone), trim: surf('plester2', lighter(tone)) };
  }
  return stoneLook(pick < 0.9 ? 0.2 : 0.6);
}
// Kotak yang mengecil ke atas sebesar `t` meter di tiap sisi
function taperBox(w, h, d, t, tile = 2.2) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) - Math.sign(p.getX(i)) * t); p.setZ(i, p.getZ(i) - Math.sign(p.getZ(i)) * t); }
  geo.computeVertexNormals();
  return worldUV(geo, tile);
}
// Blok dinding lumpur: badan miring, pembatas atap rendah, atap datar. Mengembalikan fungsi letak permukaan depan.
function mudBlock(g, look, w, h, d, x = 0, z = 0, y = 0) {
  const t = look.stone ? 0 : Math.min(0.22, h * 0.035); // dinding batu tegak lurus
  g.add(solid(taperBox(w, h, d, t), look.wall, x, y + h / 2, z));
  const tw = w - 2 * t, td = d - 2 * t, ph = 0.38, pt = 0.24;
  g.add(solid(boxGeo(tw - 0.1, 0.12, td - 0.1, 2.2), look.trim, x, y + h + 0.02, z)); // atap datar
  [[0, td / 2 - pt / 2, tw, pt], [0, -td / 2 + pt / 2, tw, pt], [tw / 2 - pt / 2, 0, pt, td], [-tw / 2 + pt / 2, 0, pt, td]]
    .forEach(([px, pz, sw, sd]) => g.add(solid(boxGeo(sw, ph, sd, 2.2), look.wall, x + px, y + h + ph / 2, z + pz)));
  return (yy) => z + d / 2 - t * (yy - y) / h; // z permukaan depan pada ketinggian yy
}
// Jendela kecil: bingkai plester halus, lubang gelap, kisi kayu (grafik Bagus), dan ceruk segitiga di atasnya
function mudWindow(g, look, x, y, z, size = 0.6, tri = true, rotY = 0) {
  if (rotY) {
    // Jendela di dinding samping/belakang: dibuat menghadap depan lalu diputar
    const s = new THREE.Group(); s.position.set(x, 0, z); s.rotation.y = rotY; g.add(s);
    mudWindow(s, look, 0, y, 0, size, tri); return;
  }
  g.add(solid(boxGeo(size * 1.9, size * 1.55, 0.1, 1.5), look.trim, x, y, z + 0.02));
  g.add(solid(new THREE.BoxGeometry(size, size * 0.85, 0.06), winCount++ % 5 < 2 ? winMat : holeMat, x, y, z + 0.06));
  if (!lightMode) [-size / 4, size / 4].forEach((bx) => g.add(solid(boxGeo(0.05, size * 0.85, 0.05, 1), surf('kayu'), x + bx, y, z + 0.09)));
  if (tri) {
    const m = solid(new THREE.CylinderGeometry(size * 0.36, size * 0.36, 0.08, 3), look.trim, x, y + size * 1.25, z + 0.03);
    m.rotation.x = Math.PI / 2; g.add(m);
  }
}
// Ujung balok kayu atap yang menonjol dari dinding depan
function beamEnds(g, xs, y, z, look) {
  if (look && look.stone) return; // rumah batu: ujung balok tertutup plester
  xs.forEach((bx) => {
    const m = solid(new THREE.CylinderGeometry(0.07, 0.08, 0.55, 6), surf('kayu', 0x9A8A78), bx, y, z + 0.18);
    m.rotation.x = Math.PI / 2 + 0.12; g.add(m);
  });
}
// Rumah lengkap. opts: shape, look, windows (posisi x jendela depan), door (posisi x pintu atau null), stairs
function houseShell(g, w, h, d, opts = {}) {
  const look = opts.look || wallLook(0);
  const shape = opts.shape || 'blok';
  const front = mudBlock(g, look, w, h, d);
  const beams = [];
  for (let bx = -w / 2 + 0.7; bx < w / 2 - 0.5; bx += 1.25) beams.push(bx);
  let windows = opts.windows || [-w / 3, w / 3];
  if (shape === 'menara') {
    // Bagian tengah lebih tinggi dan sedikit maju, dengan pita plester berisi tiga jendela kecil (seperti rumah di foto)
    const tw = w * 0.38, th = h + 1.4, td = d + 0.5;
    const tf = mudBlock(g, look, tw, th, td, 0, 0.1);
    const by = h + 0.55;
    g.add(solid(boxGeo(tw * 0.8, 0.8, 0.1, 1.5), look.trim, 0, by, tf(by) + 0.02));
    [-tw * 0.25, 0, tw * 0.25].forEach((wx) => g.add(solid(new THREE.BoxGeometry(0.28, 0.4, 0.06), holeMat, wx, by + 0.05, tf(by) + 0.07)));
    beamEnds(g, [-tw * 0.3, 0, tw * 0.3], by - 0.55, tf(by - 0.55), look);
    windows = windows.filter((wx) => Math.abs(wx) > tw / 2 + 0.6);
    if (!windows.length) windows = [-(tw / 2 + (w / 2 - tw / 2) / 2), tw / 2 + (w / 2 - tw / 2) / 2];
    beamEnds(g, beams.filter((bx) => Math.abs(bx) > tw / 2 + 0.2), h - 0.45, front(h - 0.45), look);
  } else {
    beamEnds(g, beams, h - 0.45, front(h - 0.45), look);
  }
  if (shape === 'loteng') {
    // Kamar kecil di atap bagian belakang
    const lw = w * 0.45, ld = d * 0.45, lh = 2.1, lx = w / 2 - lw / 2 - 0.35, lz = -d / 2 + ld / 2 + 0.35;
    const lf = mudBlock(g, look, lw, lh, ld, lx, lz, h);
    mudWindow(g, look, lx, h + 1.1, lf(h + 1.1), 0.45, false);
    beamEnds(g, [lx - lw / 4, lx + lw / 4], h + lh - 0.35, lf(h + lh - 0.35), look);
  }
  if (shape === 'kubah') g.add(solid(worldUV(new THREE.SphereGeometry(Math.min(w, d) * 0.3, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), 2), look.trim, -w * 0.12, h + 0.08, -d * 0.08));
  if (shape === 'el') {
    // Blok kedua yang lebih rendah di sisi kanan, sedikit mundur
    const ew = opts.elW, ed = d * 0.7, eh = h * 0.72, ex = w / 2 + ew / 2 - 0.15, ez = -d * 0.15;
    const ef = mudBlock(g, look, ew, eh, ed, ex, ez);
    mudWindow(g, look, ex, eh * 0.55, ef(eh * 0.55), 0.5, !look.stone);
    beamEnds(g, [ex - ew / 4, ex + ew / 4], eh - 0.4, ef(eh - 0.4), look);
  }
  if (shape === 'halaman') {
    // Halaman tengah berpagar tembok di depan rumah (rumah orang kaya di Kota Atas), gerbang di tengah
    const cd = opts.court, wh = 2.4, wt = 0.4, z0 = d / 2, gap = 1.8;
    g.add(solid(boxGeo(w - 0.2, 0.1, cd, 2.5), surf('jalan', 0xEFE4CF), 0, 0.05, z0 + cd / 2)); // lantai batu halaman
    [-1, 1].forEach((sd) => g.add(solid(boxGeo(wt, wh, cd, 2.2), look.wall, sd * (w / 2 - wt / 2), wh / 2, z0 + cd / 2)));
    const half = (w - gap) / 2;
    [-1, 1].forEach((sd) => g.add(solid(boxGeo(half, wh, wt, 2.2), look.wall, sd * (gap / 2 + half / 2), wh / 2, z0 + cd - wt / 2)));
    g.add(solid(boxGeo(gap + 0.8, 0.35, wt + 0.1, 1.5), look.trim, 0, wh + 0.2, z0 + cd - wt / 2)); // ambang gerbang
    g.add(solid(new THREE.BoxGeometry(gap, wh - 0.2, 0.08), mat(0x3A2C20), 0, (wh - 0.2) / 2, z0 + cd - wt - 0.05)); // daun pintu kayu
  }
  const winY = Math.min(h * 0.55, h - 1.3);
  windows.forEach((wx) => mudWindow(g, look, wx, winY, front(winY), opts.winSize || 0.6, !look.stone));
  if (h > 5.2) {
    // Rumah bertingkat: deretan jendela lantai atas
    const upY = h - 1.15;
    [-w / 3, 0, w / 3].forEach((wx) => mudWindow(g, look, wx, upY, front(upY), 0.45, false));
  }
  // Jendela kecil di dinding belakang dan samping kiri supaya rumah tidak tampak polos dari arah lain
  const inset = (yy) => d / 2 - front(yy); // seberapa jauh dinding masuk pada ketinggian yy
  const sideY = winY + 0.3;
  mudWindow(g, look, w * 0.12, sideY, -d / 2 + inset(sideY), 0.42, false, Math.PI);
  if (shape !== 'el') mudWindow(g, look, -w / 2 + inset(sideY), sideY, -d * 0.1, 0.42, false, -Math.PI / 2);
  if (opts.door != null) {
    // Pintu gelap dengan bingkai plester halus
    g.add(solid(boxGeo(1.6, 2.35, 0.1, 1.5), look.trim, opts.door, 1.17, front(1.17) + 0.02));
    g.add(solid(new THREE.BoxGeometry(1.05, 2.0, 0.06), holeMat, opts.door, 1.0, front(1.0) + 0.07));
  }
  if (opts.stairs) {
    // Tangga di sisi kanan menuju atap
    for (let i = 0; i < 6; i++) g.add(solid(boxGeo(0.9, (i + 1) * (h / 6), 0.7, 2.2), look.wall, w / 2 + 0.45, (i + 1) * (h / 12), d / 2 - 0.4 - i * 0.7));
  }
}
const doors = []; // { x, z, yaw, place, region }
const torchSpots = []; // obor dinding di gerbang kota: [x, y, z] (lampu dipasang setelah semua bangunan jadi)
function building(place, x, z, faceX, faceZ, index) {
  const kind = KIND[place.kind] || KIND.SOON;
  const g = new THREE.Group();
  // HIASAN = rumah warga biasa (tanpa papan nama dan pintu masuk)
  const decor = place.kind === 'HIASAN';
  const soon = place.kind === 'SOON' || decor;
  const w = 6, d = 5, h = soon ? 3.6 : 4.4;
  const look = soon && !decor ? { wall: surf('plester', LIME_DIM), trim: surf('plester2', LIME_DIM) } : (place.region === 'Kota Atas' ? stoneLook(((index * 53) % 100) / 100) : wallLook(((index * 37) % 100) / 100));
  const plaster = look.wall;
  houseShell(g, w, h, d, { look, stairs: !soon && index % 3 !== 1 });
  // Pintu kayu dengan ambang batu
  g.add(solid(boxGeo(1.5, 2.3, 0.14, 1.2), surf('kayu', soon && !decor ? 0x8A7A68 : 0xFFFFFF), 0, 1.15, d / 2 + 0.04));
  g.add(solid(boxGeo(2.1, 0.35, 0.3, 1.2), surf('tembok'), 0, 2.45, d / 2 + 0.1));
  if (!soon) {
    // Kain peneduh berwarna jenis game di atas dua tiang kayu
    const cloth = solid(new THREE.BoxGeometry(3.2, 0.06, 1.7), mat(kind.color), 0, 2.85, d / 2 + 0.85);
    cloth.rotation.x = 0.22; g.add(cloth);
    [-1.5, 1.5].forEach((px) => g.add(solid(boxGeo(0.12, 2.7, 0.12, 1), surf('kayu'), px, 1.35, d / 2 + 1.6)));
    // Pelita minyak bercahaya di samping pintu
    g.add(solid(new THREE.SphereGeometry(0.16, 10, 8), mat(C.highlight, { emissive: C.highlight, emissiveIntensity: 0.9 }), 1.05, 2.2, d / 2 + 0.2));
    if (index % 2 === 0) { const jar = prop('tempayan', 0.7, 0, 0, 0); if (jar) { scene.remove(jar); jar.position.set(-1.9, 0, d / 2 + 0.5); g.add(jar); } }
  }
  const y = groundHeight(x, z);
  g.add(solid(boxGeo(w, 4, d, 2.5), plaster, 0, -2, 0)); // fondasi, menutupi tanah yang sedikit miring
  g.position.set(x, y, z);
  g.rotation.y = Math.atan2(faceX - x, faceZ - z);
  scene.add(g); solids.push(g);
  addBox(x, z, w / 2 + (soon ? 0 : 0.5), d / 2, g.rotation.y);
  if (decor) return;
  const extra = soon ? '' : progressText(place);
  const head = kind.label.toUpperCase() + (extra ? ' · ' + extra.toUpperCase() : '');
  const sign = label([head, place.title], soon ? { bg: 'rgba(100,116,139,0.85)', sub: '#E2E8F0' } : { progress: progressRatio(place), sub: isDone(place) ? '#86EFAC' : '#FFC107' });
  sign.position.set(x, y + h + 2.4, z);
  scene.add(sign);
  if (!soon && isDone(place)) {
    const star = starMesh();
    star.position.set(x, y + h + 4.5, z);
    scene.add(star); stars.push(star);
  }
  if (!soon) {
    const dir = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), g.rotation.y);
    // yaw: arah kamera supaya pemain terlihat dari belakang, menghadap pintu
    doors.push({ x: x + dir.x * (d / 2 + 1.6), z: z + dir.z * (d / 2 + 1.6), yaw: Math.atan2(dir.x, dir.z), place, region: place.region });
  }
}

const TOWER = { x: PLAZA.x - 19, z: PLAZA.z - 16 };
// Menara Pantau di barat laut pasar: menara batu dengan anak tangga kayu (soal Quiz dari Bank, dipilih di dalam menara)
function tower() {
  const g = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const s = 4.2 - i * 0.42;
    g.add(solid(boxGeo(s, 1.4, s, 2), surf(i % 2 ? 'batu-bait' : 'tembok'), 0, 0.7 + i * 1.4, 0));
    const a = i * 1.1;
    g.add(solid(boxGeo(1.2, 0.2, 0.6, 1), surf('kayu'), Math.cos(a) * (s / 2 + 0.4), 1.2 + i * 1.4, Math.sin(a) * (s / 2 + 0.4)));
  }
  g.add(mesh(new THREE.OctahedronGeometry(0.8), C.highlight, 0, 11.2, 0, { emissive: C.highlight, emissiveIntensity: 0.6 }));
  const ty = groundHeight(TOWER.x, TOWER.z);
  g.add(solid(boxGeo(4.2, 4, 4.2, 2), surf('tembok'), 0, -2, 0));
  g.position.set(TOWER.x, ty, TOWER.z);
  scene.add(g); solids.push(g);
  colliders.push({ x: TOWER.x, z: TOWER.z, r: 2.8 });
  const sign = label(['MENARA', 'Pantau']);
  sign.position.set(TOWER.x, ty + 13.4, TOWER.z);
  scene.add(sign);
  doors.push({ x: TOWER.x, z: TOWER.z + 3.6, yaw: 0, place: { kind: 'TANGGA', title: 'Menara Pantau' }, region: null });
}

// ---------- Rumah Ibadat (sinagoge) ----------
// Gedung tetap untuk materi: setiap materi terbit menjadi satu gulungan kitab di lemari gulungan (Lukas 4:16-20).
// Luar: aula batu kapur dua lantai beratap datar, serambi bertiang, lambang kaki dian di atas pintu.
// Lantai 1 (aula ibadah): bangku batu bertingkat, mimbar dengan meja baca, kaki dian, kursi Musa, dan meja Asaf dekat pintu.
// Lantai 2 (Ruang Gulungan): lemari gulungan, meja baca panjang, dan rak kecil. Tangga batu di sudut kiri dekat pintu.
const materials = data.places.filter((p) => p.kind === 'MATERI');
// w/d/h = lebar/dalam/tinggi gedung, t = tebal dinding, f2 = tinggi lantai 2 dari lantai 1
const IB = { w: 13, d: 10, h: 7.2, t: 0.4, f2: 3.6, rot: Math.atan2(IB_DIR[0], IB_DIR[1]) };
// Tangga: jalur selebar 1,6 m di sepanjang dinding kiri, naik dari depan (dekat pintu) ke belakang
const IB_STAIR = { x0: -IB.w / 2 + IB.t, x1: -4.5, zLow: 2.8, zHigh: -2.8 };
// Koordinat gedung (lx ke kanan bila menghadap pintu dari luar, lz ke arah pintu) <-> koordinat dunia
function ibWorld(lx, lz) {
  const c = Math.cos(IB.rot), s = Math.sin(IB.rot);
  return [IBADAT.x + lx * c + lz * s, IBADAT.z - lx * s + lz * c];
}
function ibLocal(x, z) {
  const c = Math.cos(IB.rot), s = Math.sin(IB.rot), dx = x - IBADAT.x, dz = z - IBADAT.z;
  return [dx * c - dz * s, dx * s + dz * c];
}
const onIbStair = (lx, lz) => lx > IB_STAIR.x0 - 0.1 && lx < IB_STAIR.x1 && lz < IB_STAIR.zLow && lz > IB_STAIR.zHigh;
// Tinggi lantai di dalam gedung (di atas tanah) untuk lantai `level` (0 = lantai 1, 1 = lantai 2); di tangga mengikuti anak tangga
function ibFloorY(x, z, level) {
  if (DESA) return 0;
  const [lx, lz] = ibLocal(x, z);
  if (Math.abs(lx) > IB.w / 2 || Math.abs(lz) > IB.d / 2) return 0;
  if (onIbStair(lx, lz)) return IB.f2 * (IB_STAIR.zLow - lz) / (IB_STAIR.zLow - IB_STAIR.zHigh);
  return level === 1 ? IB.f2 : 0;
}
// Lantai pemain diperbarui saat berjalan: di tangga, separuh atas = lantai 2; di luar gedung selalu lantai 1
function ibLevelAt(x, z, level) {
  if (DESA) return 0;
  const [lx, lz] = ibLocal(x, z);
  if (Math.abs(lx) > IB.w / 2 || Math.abs(lz) > IB.d / 2) return 0;
  if (onIbStair(lx, lz)) return lz < 0 ? 1 : 0;
  return level;
}
const IB_SPOT = { rak: ibWorld(0, -2.9), meja: ibWorld(3.0, 2.6), asaf: ibWorld(5.45, 2.6), masuk: ibWorld(0, IB.d / 2 - 1.8) };
let ibPlace = null;
function ibadat() {
  const { x, z } = IBADAT;
  const { w, d, h, t, f2 } = IB;
  const g = new THREE.Group();
  const plaster = surf('plester', LIME), stone = surf('batu-bait'), wood = surf('kayu');
  const front = d / 2, inX = w / 2 - t, inZ = d / 2 - t;
  // Kotak dalam gedung. lv: undefined = menghalangi di semua lantai, 0/1 = hanya di lantai itu, false = tidak menghalangi
  const part = (lx, lz, sx, sy, sz, material, y0 = 0, lv) => {
    g.add(solid(boxGeo(sx, sy, sz, 2), material, lx, y0 + sy / 2, lz));
    if (lv === false) return;
    const [wx, wz] = ibWorld(lx, lz);
    addBox(wx, wz, sx / 2, sz / 2, IB.rot, { lv, inner: lv !== undefined });
  };
  const block = (lx, lz, hw, hd, lv) => { const [wx, wz] = ibWorld(lx, lz); addBox(wx, wz, hw, hd, IB.rot, { lv, inner: true }); };
  // Dinding luar (pintu selebar 2,6 m di tengah dinding depan) dan atap datar bertembok pembatas
  part(0, -front + t / 2, w, h, t, plaster);
  part(-w / 2 + t / 2, 0, t, h, d, plaster);
  part(w / 2 - t / 2, 0, t, h, d, plaster);
  part(-3.9, front - t / 2, 5.2, h, t, plaster);
  part(3.9, front - t / 2, 5.2, h, t, plaster);
  part(0, front - t / 2, 2.6, h - 3.4, t, plaster, 3.4, false);
  block(0, front - t / 2, 1.3, t / 2, 1); // di lantai 2 celah pintu tertutup dinding
  g.add(solid(boxGeo(w + 0.2, 0.3, d + 0.2, 2.5), surf('plester2', LIME_DIM), 0, h + 0.15, 0));
  [[0, front + 0.05, w + 0.2, 0.22], [0, -front - 0.05, w + 0.2, 0.22], [w / 2 + 0.05, 0, 0.22, d + 0.2], [-w / 2 - 0.05, 0, 0.22, d + 0.2]]
    .forEach(([px, pz, sx, sz]) => {
      g.add(solid(boxGeo(sx, 0.55, sz, 2.5), plaster, px, h + 0.57, pz));
      g.add(solid(boxGeo(sx + 0.06, 0.18, sz + 0.06, 2.5), surf('plester2', LIME_DIM), px, f2 + 0.1, pz)); // pita batas lantai di dinding luar
    });
  // Jendela dua baris (menembus dinding, terlihat dari luar dan dalam)
  const dark = mat(0x2B2118);
  [[2.3, 0.6, 0.9], [5.4, 0.7, 1.0]].forEach(([wy, ww, wh]) => {
    [-4.6, 4.6].forEach((wx) => g.add(solid(new THREE.BoxGeometry(ww, wh, t + 0.1), dark, wx, wy, front - t / 2)));
    [-2.5, 1.5].forEach((wz) => [-1, 1].forEach((side) => g.add(solid(new THREE.BoxGeometry(t + 0.1, wh, ww), dark, side * (w / 2 - t / 2), wy, wz))));
  });
  [-3, 0, 3].forEach((wx) => g.add(solid(new THREE.BoxGeometry(0.7, 1.0, t + 0.1), dark, wx, 5.4, -front + t / 2)));
  // Lantai 1 batu, alas serambi, empat tiang, balok, dan atap serambi
  const floor = new THREE.Mesh(boxGeo(w - 2 * t, 0.06, d - 2 * t, 2), surf('jalan', 0xEFE4CF));
  floor.position.y = 0.03; floor.receiveShadow = true; g.add(floor);
  g.add(solid(boxGeo(w, 0.12, 3.4, 2), stone, 0, 0.06, front + 1.7));
  [-4.5, -1.5, 1.5, 4.5].forEach((cx) => {
    g.add(solid(worldUV(new THREE.CylinderGeometry(0.32, 0.36, 4.95, 14), 1.5), stone, cx, 0.12 + 2.48, front + 2.7));
    g.add(solid(boxGeo(0.9, 0.3, 0.9, 1), stone, cx, 5.2, front + 2.7));
    const [cxw, czw] = ibWorld(cx, front + 2.7); colliders.push({ x: cxw, z: czw, r: 0.4 });
  });
  g.add(solid(boxGeo(w + 0.2, 0.55, 0.9, 2), stone, 0, 5.62, front + 2.7));
  g.add(solid(boxGeo(w + 0.2, 0.22, 3.1, 2), surf('plester2', LIME_DIM), 0, 6.0, front + 1.5));
  // Ambang pintu dan dua daun pintu kayu yang terbuka ke dalam (menempel di dinding)
  g.add(solid(boxGeo(3.1, 0.4, 0.3, 1.2), surf('tembok'), 0, 3.6, front + 0.1));
  [-1, 1].forEach((side) => g.add(solid(boxGeo(1.3, 3.3, 0.1, 1.2), wood, side * 1.95, 1.65, front - t - 0.06)));
  // Lambang kaki dian bercabang tujuh di atas pintu
  const gold = mat(C.highlight, { emissive: C.highlight, emissiveIntensity: 0.5 });
  const my = 4.75, mz = front + 0.1;
  g.add(mesh(new THREE.BoxGeometry(0.1, 0.7, 0.06), C.highlight, 0, my - 0.35, mz));
  g.add(mesh(new THREE.BoxGeometry(0.5, 0.1, 0.06), C.highlight, 0, my - 0.72, mz));
  g.add(mesh(new THREE.BoxGeometry(1.4, 0.08, 0.06), C.highlight, 0, my, mz));
  for (let i = -3; i <= 3; i++) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.32, 0.06), gold); arm.position.set(i * 0.22, my + 0.16, mz); g.add(arm);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), gold); flame.position.set(i * 0.22, my + 0.38, mz); g.add(flame);
  }
  // Pelita minyak: dua di dinding luar (kiri-kanan pintu), sisanya di dinding dalam kedua lantai
  const lamp = (lx, ly, lz, alongX) => {
    g.add(solid(boxGeo(alongX ? 0.4 : 0.14, 0.14, alongX ? 0.14 : 0.4, 1), wood, lx, ly, lz));
    g.add(solid(new THREE.SphereGeometry(0.16, 10, 8), gold, lx, ly + 0.18, lz));
  };
  [-2.6, 2.6].forEach((cx) => lamp(cx, 3.0, front + 0.2, false));
  [[inX - 0.2, 2.6, -2.5], [inX - 0.2, f2 + 2.4, -0.6], [-inX + 0.2, f2 + 2.4, -0.6]].forEach(([lx, ly, lz]) => lamp(lx, ly, lz, true));

  // ----- Lantai 1: aula ibadah -----
  // Bangku batu bertingkat (tingkat bawah di depan, tingkat atas menempel dinding)
  const bench = (lx, lz, len, alongX, dir) => {
    const [sx, sz] = alongX ? [len, 0.7] : [0.7, len];
    const off = 0.65 * dir;
    part(alongX ? lx : lx + off, alongX ? lz + off : lz, sx, 0.45, sz, stone, 0, 0);
    part(lx, lz, alongX ? len : 0.6, 0.9, alongX ? 0.6 : len, stone, 0, 0);
  };
  bench(inX - 0.3, -2.4, 4.2, false, -1);   // dinding kanan (bagian belakang; bagian depan untuk meja Asaf)
  bench(-3.2, -inZ + 0.3, 2.4, true, 1);   // dinding belakang, kiri
  bench(3.2, -inZ + 0.3, 2.4, true, 1);    // dinding belakang, kanan
  // Kursi Musa: kursi batu guru di tengah dinding belakang (Matius 23:2)
  part(0, -inZ + 0.4, 1.1, 0.5, 0.8, stone, 0, 0);
  g.add(solid(boxGeo(1.1, 1.4, 0.2, 1), stone, 0, 0.7, -inZ + 0.1));
  g.add(solid(boxGeo(0.12, 0.25, 0.7, 1), stone, -0.5, 0.62, -inZ + 0.4));
  g.add(solid(boxGeo(0.12, 0.25, 0.7, 1), stone, 0.5, 0.62, -inZ + 0.4));
  // Mimbar dengan meja baca dan gulungan yang terbuka
  const parchment = mat(0xEBDDBA), handle = mat(0x5A3E26);
  const openScroll = (sx, sy, sz, alongX = true) => {
    const sheet = new THREE.Mesh(new THREE.BoxGeometry(alongX ? 0.9 : 0.45, 0.02, alongX ? 0.45 : 0.9), parchment); sheet.position.set(sx, sy, sz); g.add(sheet);
    [-0.47, 0.47].forEach((o) => {
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 10), parchment);
      if (alongX) { r.rotation.x = Math.PI / 2; r.position.set(sx + o, sy + 0.04, sz); } else { r.rotation.z = Math.PI / 2; r.position.set(sx, sy + 0.04, sz + o); }
      g.add(r);
    });
  };
  part(0, -0.2, 3.2, 0.25, 2.2, stone, 0, 0);
  g.add(solid(boxGeo(1.4, 0.9, 0.7, 1), wood, 0, 0.25 + 0.45, -0.2));
  openScroll(0, 1.17, -0.2);
  // Kaki dian berdiri di samping mimbar
  g.add(mesh(new THREE.CylinderGeometry(0.05, 0.08, 1.7, 8), C.highlight, 2.1, 0.85, -0.2));
  g.add(mesh(new THREE.CylinderGeometry(0.3, 0.35, 0.12, 12), C.highlight, 2.1, 0.06, -0.2));
  g.add(mesh(new THREE.BoxGeometry(1.0, 0.06, 0.06), C.highlight, 2.1, 1.7, -0.2));
  for (let i = -3; i <= 3; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), gold); f.position.set(2.1 + i * 0.15, 1.8, -0.2); g.add(f); }
  { const [mx, mz2] = ibWorld(2.1, -0.2); colliders.push({ x: mx, z: mz2, r: 0.35, lv: 0 }); }
  // Meja Asaf (pejabat rumah ibadat) di sebelah kanan pintu, menghadap ruangan
  part(4.4, 2.6, 0.8, 1.0, 2.6, wood, 0, 0);
  g.add(solid(boxGeo(1.0, 0.08, 2.8, 1), surf('kayu', 0xD9C3A0), 4.4, 1.04, 2.6));
  const deskScroll = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.4, 10), parchment); deskScroll.rotation.x = Math.PI / 2; deskScroll.position.set(4.4, 1.16, 1.9); g.add(deskScroll);
  g.add(solid(new THREE.SphereGeometry(0.1, 10, 8), gold, 4.4, 1.2, 3.5));

  // ----- Tangga batu ke lantai 2 -----
  const { x0, x1, zLow, zHigh } = IB_STAIR;
  const steps = 14, run = zLow - zHigh, sw = x1 - x0, scx = (x0 + x1) / 2;
  for (let i = 0; i < steps; i++) {
    const top = (i + 1) * f2 / steps;
    g.add(solid(boxGeo(sw, top, run / steps, 1.5), stone, scx, top / 2, zLow - (i + 0.5) * run / steps));
  }
  part(scx, (-inZ + zHigh) / 2, sw, f2, zHigh + inZ, stone, 0, 0); // bordes atas (di lantai 1 berupa tembok batu)
  block(x1, 0, 0.05, run / 2);                                    // pagar tangga: tidak bisa keluar dari samping tangga
  block(scx, (zLow + inZ) / 2, sw / 2, (inZ - zLow) / 2, 1);       // di lantai 2, sudut di atas kaki tangga tertutup pagar
  // Pegangan tangga miring dan pagar lubang tangga di lantai 2
  const rail = mat(0x5A3E26);
  const slope = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, Math.hypot(run, f2)), rail);
  slope.position.set(x1 + 0.05, f2 / 2 + 0.95, 0); slope.rotation.x = Math.atan2(f2, run); g.add(slope);
  for (let i = 0; i <= 4; i++) {
    const pz = zLow - i * run / 4, py = f2 * i / 4;
    g.add(mesh(new THREE.BoxGeometry(0.08, 0.95, 0.08), 0x5A3E26, x1 + 0.05, py + 0.47, pz));
  }
  const guard = (lx, lz, len, alongX) => {
    g.add(mesh(new THREE.BoxGeometry(alongX ? len : 0.08, 0.08, alongX ? 0.08 : len), 0x5A3E26, lx, f2 + 1.0, lz));
    for (let i = 0; i <= Math.round(len / 1.2); i++) {
      const o = -len / 2 + i * len / Math.round(len / 1.2);
      g.add(mesh(new THREE.BoxGeometry(0.08, 1.0, 0.08), 0x5A3E26, alongX ? lx + o : lx, f2 + 0.5, alongX ? lz : lz + o));
    }
  };
  guard(x1 + 0.15, 0, run, false);
  guard(scx, zLow, sw, true);

  // ----- Lantai 2: Ruang Gulungan -----
  // Pelat lantai 2 (berlubang di atas tangga), dilapisi papan kayu
  const planks = surf('kayu', 0xC9A97E);
  const slab = (cx, cz, sx, sz) => {
    g.add(solid(boxGeo(sx, 0.2, sz, 2), plaster, cx, f2 - 0.1, cz));
    const top = new THREE.Mesh(boxGeo(sx, 0.03, sz, 2), planks); top.position.set(cx, f2 + 0.015, cz); top.receiveShadow = true; g.add(top);
  };
  slab((x1 + inX) / 2, 0, inX - x1, 2 * inZ);
  slab(scx, (zLow + inZ) / 2, sw, inZ - zLow);
  slab(scx, (zHigh - inZ) / 2, sw, inZ + zHigh);
  // Lemari gulungan di dinding belakang: rak bertingkat berisi satu gulungan untuk setiap materi
  const arkZ = -inZ + 0.45;
  part(0, arkZ, 3.0, 2.9, 0.9, wood, f2, 1);
  g.add(solid(boxGeo(3.3, 0.25, 1.1, 1), wood, 0, f2 + 3.0, arkZ));
  g.add(mesh(new THREE.BoxGeometry(2.7, 2.3, 0.04), 0x3A2A1C, 0, f2 + 1.5, arkZ + 0.46));
  const shelves = [0.75, 1.5, 2.25];
  shelves.forEach((sy) => g.add(solid(boxGeo(2.8, 0.06, 0.32, 1), wood, 0, f2 + sy - 0.03, arkZ + 0.6)));
  materials.slice(0, 15).forEach((m, i) => {
    const row = Math.floor(i / 5), col = i % 5;
    const sc = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.42, 12), parchment); body.rotation.z = Math.PI / 2; sc.add(body);
    [-0.25, 0.25].forEach((hx) => { const hd = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.14, 8), handle); hd.rotation.z = Math.PI / 2; hd.position.x = hx; sc.add(hd); });
    sc.position.set(-1.1 + col * 0.55, f2 + shelves[row] + 0.1, arkZ + 0.62);
    g.add(sc);
  });
  // Meja baca panjang dengan dua gulungan terbuka dan bangku kayu di kedua sisi
  part(1.0, -0.3, 3.4, 0.85, 1.1, wood, f2, 1);
  openScroll(0.2, f2 + 0.87, -0.3); openScroll(1.9, f2 + 0.87, -0.3);
  [-1.25, 0.65].forEach((bz) => part(1.0, bz, 3.0, 0.45, 0.4, wood, f2, 1));
  // Rak rendah berisi tempayan di dinding kanan dekat depan
  part(inX - 0.35, 2.6, 0.7, 1.3, 2.4, wood, f2, 1);
  [1.8, 2.6, 3.4].forEach((jz) => g.add(solid(new THREE.CylinderGeometry(0.16, 0.2, 0.45, 10), surf('tembok'), inX - 0.35, f2 + 1.52, jz)));
  // Cahaya hangat di kedua lantai (atap menutupi sinar matahari)
  const glow1 = new THREE.PointLight(0xFFD9A0, 12, 14, 1.2); glow1.position.set(0.5, 3.0, -0.5); g.add(glow1);
  const glow2 = new THREE.PointLight(0xFFD9A0, 12, 14, 1.2); glow2.position.set(0.5, f2 + 3.0, -0.5); g.add(glow2);
  // Fondasi, menutupi tanah yang sedikit miring di bawah gedung dan serambi
  g.add(solid(boxGeo(w + 0.8, 4, d + 4.6, 2.5), stone, 0, -2.001, 1.8));
  g.position.set(x, groundHeight(x, z), z);
  g.rotation.y = IB.rot;
  scene.add(g); solids.push(g);
  const y = g.position.y;
  ibPlace = {
    kind: 'IBADAT', title: 'Rumah Ibadat', materials,
    progress: materials.length && materials.every((m) => m.progress) ? { done: materials.filter(isDone).length, total: materials.length } : null
  };
  const extra = progressText(ibPlace);
  const sign = label([materials.length ? 'GULUNGAN KITAB · ' + extra.toUpperCase() : 'BELUM ADA GULUNGAN', 'Rumah Ibadat'], { width: 600, progress: progressRatio(ibPlace), sub: isDone(ibPlace) ? '#86EFAC' : '#FFC107' });
  sign.position.set(x, y + h + 2.8, z);
  scene.add(sign);
  if (isDone(ibPlace)) {
    const star = starMesh();
    star.position.set(x, y + h + 5, z);
    scene.add(star); stars.push(star);
  }
  const faceOut = IB.rot, faceIn = IB.rot + Math.PI;
  doors.push({ x: IB_DOOR[0], z: IB_DOOR[1], yaw: faceOut, place: ibPlace, region: 'Selatan Pasar Kota' });
  // Titik di dalam gedung (tidak masuk Daftar Gedung): lemari gulungan di lantai 2 dan meja Asaf di lantai 1
  doors.push({ x: IB_SPOT.rak[0], z: IB_SPOT.rak[1], yaw: faceOut, place: { kind: 'RAK', title: 'Gulungan Kitab', ib: ibPlace }, region: 'Rumah Ibadat', inner: true, level: 1 });
  doors.push({ x: IB_SPOT.meja[0], z: IB_SPOT.meja[1], yaw: faceIn + Math.PI / 2, place: { kind: 'MEJA', title: 'Asaf' }, region: 'Rumah Ibadat', inner: true, level: 0 });
}

// Rumah warga di keempat kawasan (hiasan, tanpa pintu masuk). Sejak 17 Des 2026 permainan ada di gedung-gedung
// permainan Kota dan materi di Rumah Ibadat, jadi tidak ada lagi rumah per proyek.
let houseIndex = 0;
if (YER) REGIONS.forEach((r) => {
  for (let s = 0; s < 3; s++) {
    const [ox, oz] = SLOTS[s];
    building({ kind: 'HIASAN', title: '', region: r.name }, r.x + ox, r.z + oz, r.x, r.z, houseIndex++);
  }
  const sign = label(['KAWASAN', r.name], { bg: 'rgba(255,87,34,0.9)', sub: '#FFF7ED' });
  sign.position.set(r.x, groundHeight(r.x, r.z) + 5.2, r.z + 5); sign.scale.multiplyScalar(0.75); scene.add(sign);
});
// Gedung permainan Yerusalem. Di kota sekitar diganti tiruan kosong (STUB) supaya bagian lain tetap bisa memanggilnya.
const STUB = { door: null, doors: [], dialogOpen: () => false, closeDialog() {}, update() {}, debug: () => null, tileDoor: () => null, site: () => null, open() {}, openBoard() {}, openGate() {}, mark() {} };
if (YER) { tower(); ibadat(); }
const SCRIBE_SPOTS = []; // letak para penyalin (diisi scribeHall)
const scribeQuills = []; // pena bulu yang bergerak di meja tulis
if (YER) scribeHall();
// lantai huruf Gulungan Rusak (Word Search sambil berjalan) di halaman yang sama; logikanya di kota-lantai.js
const lantai = !YER ? STUB : createLetterFloor({ THREE, scene, groundHeight, label, toast, loggedIn: !!data.loggedIn,
  // Selama animasi gulungan pulih: kamera diputar menghadap gulungan besar di dinding barat
  look: (x, z) => { state.yaw = Math.atan2(state.x - x, state.z - z); state.pitch = 0.3; } });
if (YER) doors.push(lantai.door);
// Tembok Nehemia (Fill the Blank, tembok dibangun bersama) di tembok barat; logikanya di kota-tembok.js
const tembok = !YER ? STUB : createNehemiahWall({ THREE, scene, groundHeight, label, toast, loggedIn: !!data.loggedIn, addLine, colliders, WALL });
if (YER) doors.push(tembok.door);

// ---------- Halaman Para Penyalin dan Rumah Penyalin ----------
// Halaman berlantai batu di antara Pasar Kota dan Pasar Domba. Di tengahnya Rumah Penyalin: ruang kerja besar para
// penyalin gulungan (Matius 13:52). Pintu lebar di sisi timur; atap hanya menutupi tepi ruangan (lubang besar di tengah
// supaya lantai huruf Gulungan Rusak terang). Di dalam: empat penyalin bekerja di meja tulis (sisi utara dan selatan), rak gulungan dan
// gulungan rusak besar di dinding barat (dibuat kota-lantai.js), dan meja kepala penyalin.
// Letak orang-orangnya (dibuat bersama warga lain) disimpan di SCRIBE_SPOTS; pena bulu yang bergerak di scribeQuills.
function scribeHall() {
  const y = groundHeight(PENYALIN.x, PENYALIN.z);
  const pave = new THREE.Mesh(worldUV(new THREE.CylinderGeometry(PENYALIN.r - 3, PENYALIN.r - 3, 1, 56), 3), surf('jalan', 0xEFE3C8));
  pave.position.set(PENYALIN.x, y - 0.45, PENYALIN.z); pave.receiveShadow = true; scene.add(pave);

  const { x: X0, z: Z0, half: H, h, t, door: DH } = SCRIBE_HALL;
  const g = new THREE.Group();
  g.position.set(X0, y, Z0);
  const plaster = surf('plester', LIME), trim = surf('plester2', LIME_DIM), stone = surf('tembok'), wood = surf('kayu');
  const parchment = mat(0xEBDDBA), rod = mat(0x5A3E26), ink = mat(0x2B2118);
  const gold = mat(C.highlight, { emissive: C.highlight, emissiveIntensity: 0.9 });
  // Kotak padat dengan penghalang (koordinat dalam gedung: x ke timur, z ke selatan)
  const part = (lx, lz, sx, sy, sz, material, y0 = 0, block = true) => {
    g.add(solid(boxGeo(sx, sy, sz, 2.5), material, lx, y0 + sy / 2, lz));
    if (block) addBox(X0 + lx, Z0 + lz, sx / 2, sz / 2);
  };
  // Dinding: barat, utara, selatan utuh; timur terbelah pintu selebar 2 x DH dengan ambang di atasnya
  part(-H + t / 2, 0, t, h, 2 * H, plaster);
  part(0, -H + t / 2, 2 * H, h, t, plaster);
  part(0, H - t / 2, 2 * H, h, t, plaster);
  const eastLen = H - DH;
  [-1, 1].forEach((side) => part(H - t / 2, side * (DH + eastLen / 2), t, h, eastLen, plaster));
  part(H - t / 2, 0, t, h - 4.4, 2 * DH, plaster, 4.4, false);
  g.add(solid(boxGeo(0.5, 0.45, 2 * DH + 1, 1.2), stone, H + 0.05, 4.6, 0)); // ambang batu
  // Atap datar di tepi ruangan (lubang di atas lantai huruf Gulungan Rusak), balok kayu, dan tembok pembatas di atas dinding
  const roof = { w: 3.5, e: 2.3, ns: 3.2 }; // lebar atap: sisi barat, timur, utara/selatan
  [[-H + roof.w / 2, 0, roof.w, 2 * H], [H - roof.e / 2, 0, roof.e, 2 * H], [0, -H + roof.ns / 2, 2 * H, roof.ns], [0, H - roof.ns / 2, 2 * H, roof.ns]]
    .forEach(([lx, lz, sx, sz]) => g.add(solid(boxGeo(sx, 0.3, sz, 2.5), trim, lx, h + 0.15, lz)));
  [[0, -H + 0.11, 2 * H + 0.2, 0.22], [0, H - 0.11, 2 * H + 0.2, 0.22], [-H + 0.11, 0, 0.22, 2 * H + 0.2], [H - 0.11, 0, 0.22, 2 * H + 0.2]]
    .forEach(([lx, lz, sx, sz]) => g.add(solid(boxGeo(sx, 0.6, sz, 2.5), plaster, lx, h + 0.6, lz)));
  const beams = [];
  for (let k = -H + 2; k <= H - 2; k += 2.6) {
    [[k, -H + roof.ns / 2, 0.22, roof.ns], [k, H - roof.ns / 2, 0.22, roof.ns]].forEach(([lx, lz, sx, sz]) => { const b = new THREE.BoxGeometry(sx, 0.26, sz); b.translate(lx, h - 0.13, lz); beams.push(b); });
    [[-H + roof.w / 2, k, roof.w, 0.22], [H - roof.e / 2, k, roof.e, 0.22]].forEach(([lx, lz, sx, sz]) => { const b = new THREE.BoxGeometry(sx, 0.26, sz); b.translate(lx, h - 0.13, lz); beams.push(b); });
  }
  const beamMesh = new THREE.Mesh(mergeGeometries(beams), wood); beamMesh.castShadow = true; g.add(beamMesh);
  // Tiang kayu di sudut lubang atap
  [[-H + roof.w, -H + roof.ns], [-H + roof.w, H - roof.ns], [H - roof.e, -H + roof.ns], [H - roof.e, H - roof.ns]].forEach(([lx, lz]) => {
    g.add(solid(boxGeo(0.34, h, 0.34, 1.2), wood, lx, h / 2, lz));
    colliders.push({ x: X0 + lx, z: Z0 + lz, r: 0.3 });
  });
  // Jendela tinggi (gelap, menembus dinding)
  const dark = mat(0x2B2118);
  [-9, -4.5, 0, 4.5, 9].forEach((k) => [-1, 1].forEach((side) => g.add(solid(new THREE.BoxGeometry(0.9, 1.1, t + 0.1), dark, k, 5.6, side * (H - t / 2)))));
  [-8, -3, 3, 8].forEach((k) => g.add(solid(new THREE.BoxGeometry(t + 0.1, 1.1, 0.9), dark, -H + t / 2, 5.6, k)));
  // Muka timur: daun pintu terbuka menempel dinding dalam, kain peneduh emas, dua tiang, lambang gulungan, pelita
  [-1, 1].forEach((side) => g.add(solid(boxGeo(0.1, 4.2, 1.7, 1.2), wood, H - t - 0.08, 2.1, side * (DH + 0.9))));
  const cloth = solid(new THREE.BoxGeometry(2.2, 0.06, 5.4), mat(C.highlight), H + 1.1, 4.95, 0);
  cloth.rotation.z = -0.22; g.add(cloth);
  [-2.5, 2.5].forEach((pz) => { g.add(solid(boxGeo(0.16, 4.6, 0.16, 1), wood, H + 2.1, 2.3, pz)); colliders.push({ x: X0 + H + 2.1, z: Z0 + pz, r: 0.25 }); });
  const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.0, 2.4), parchment); sheet.position.set(H + 0.16, 6.15, 0); g.add(sheet);
  [-1.25, 1.25].forEach((oz) => {
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.2, 12), parchment); roll.position.set(H + 0.2, 6.15, oz); g.add(roll);
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 8), rod); knob.position.set(H + 0.2, 6.15, oz); g.add(knob);
  });
  [-0.6, -0.2, 0.2, 0.6].forEach((ly) => g.add(mesh(new THREE.BoxGeometry(0.01, 0.05, 1.8), 0x6B4E2E, H + 0.19, 6.15 + ly * 0.8, 0)));
  const lamp = (lx, ly, lz) => { g.add(solid(new THREE.SphereGeometry(0.15, 10, 8), gold, lx, ly, lz)); };
  [-2.6, 2.6].forEach((lz) => lamp(H + 0.25, 3.2, lz));

  // ----- Isi ruangan -----
  // Meja tulis miring dengan gulungan terbuka, tempat tinta, pelita kecil, dan pena bulu (bergerak di scribeQuills)
  const desk = (lx, lz, face) => { // face: +1 = penyalin di sisi z lebih besar, menghadap utara; -1 sebaliknya
    const d = new THREE.Group(); d.position.set(lx, 0, lz);
    d.add(solid(boxGeo(1.5, 0.75, 0.6, 1), wood, 0, 0.375, 0));
    const top = solid(boxGeo(1.6, 0.06, 0.75, 1), wood, 0, 0.86, 0); top.rotation.x = face * 0.25; d.add(top);
    const page = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.02, 0.5), parchment); page.position.set(-0.1, 0.9, 0); page.rotation.x = face * 0.25; d.add(page);
    [-0.6, 0.4].forEach((o) => { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.55, 10), parchment); r.rotation.x = Math.PI / 2; r.position.set(o, 0.93, 0); d.add(r); });
    d.add(solid(new THREE.CylinderGeometry(0.06, 0.07, 0.12, 10), ink, 0.62, 0.95, face * 0.12));
    lamp(lx - 0.7, 1.05, lz); d.add(solid(boxGeo(0.12, 0.16, 0.12, 1), stone, -0.7, 0.98, 0));
    const quill = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.02, 0.38, 5), mat(0xF4F0E6));
    quill.position.set(0.05, 1.08, face * 0.12); quill.rotation.z = 0.5; d.add(quill);
    scribeQuills.push({ m: quill, x0: 0.05, phase: Math.random() * 6 });
    g.add(d);
    addBox(X0 + lx, Z0 + lz, 0.8, 0.4);
    SCRIBE_SPOTS.push({ x: X0 + lx, z: Z0 + lz + face * 0.85, heading: face > 0 ? Math.PI : 0 });
  };
  [-5, 4.5].forEach((lx) => { desk(lx, -H + 2.1, -1); desk(lx, H - 2.1, 1); });
  // Rak gulungan di dinding barat, di kiri-kanan gulungan besar (ujung-ujung gulungan tergulung tampak di setiap kotak)
  const rolls = [];
  [-1, 1].forEach((side) => {
    const cz = side * 8.6;
    // Papan belakang, dua sisi, dan lima papan rak; gulungan menonjol sedikit dari depan rak
    part(-H + t + 0.06, cz, 0.12, 3.2, 5.6, wood, 0, false);
    [-1, 1].forEach((e) => g.add(solid(boxGeo(0.7, 3.2, 0.1, 1), wood, -H + t + 0.35, 1.6, cz + e * 2.8)));
    for (let row = 0; row < 5; row++) g.add(solid(boxGeo(0.7, 0.07, 5.6, 1), wood, -H + t + 0.35, 0.05 + row * 0.75, cz));
    addBox(X0 - H + t + 0.35, Z0 + cz, 0.35, 2.85);
    for (let row = 0; row < 4; row++) for (let k = 0; k < 8; k++) {
      const c = new THREE.CylinderGeometry(0.11, 0.11, 0.7, 8); c.rotateZ(Math.PI / 2);
      c.translate(-H + t + 0.42, 0.2 + row * 0.75, cz - 2.45 + k * 0.7 + (row % 2) * 0.12);
      rolls.push(c);
    }
  });
  const rollMesh = new THREE.Mesh(mergeGeometries(rolls), parchment); rollMesh.castShadow = true; g.add(rollMesh);
  // Meja kepala penyalin di sudut barat daya, menghadap ruangan
  const headDesk = { lx: -H + 2.4, lz: 4.6 };
  part(headDesk.lx, headDesk.lz, 0.9, 0.85, 2.2, wood);
  g.add(solid(boxGeo(1.05, 0.08, 2.4, 1), surf('kayu', 0xD9C3A0), headDesk.lx, 0.89, headDesk.lz));
  const torn = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.02, 1.1), parchment); torn.position.set(headDesk.lx, 0.95, headDesk.lz); torn.rotation.y = 0.2; g.add(torn);
  [[0, 0.98, -0.75], [0.1, 0.98, 0.8]].forEach(([ox, oy, oz]) => { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.45, 10), parchment); r.rotation.z = Math.PI / 2; r.position.set(headDesk.lx + ox, oy, headDesk.lz + oz); g.add(r); });
  lamp(headDesk.lx + 0.2, 1.05, headDesk.lz - 1.0);
  SCRIBE_SPOTS.push({ x: X0 + headDesk.lx - 1.0, z: Z0 + headDesk.lz, heading: Math.PI / 2, head: true });
  // Cahaya hangat di bawah atap (dinding barat dan sisi utara/selatan)
  const glow = new THREE.PointLight(0xFFD9A0, 14, 18, 1.2); glow.position.set(-H + 3, 4.5, 0); g.add(glow);
  const glow2 = new THREE.PointLight(0xFFD9A0, 8, 16, 1.2); glow2.position.set(2, 5.5, 0); g.add(glow2);
  // Fondasi
  g.add(solid(boxGeo(2 * H, 4, 2 * H, 2.5), plaster, 0, -2.001, 0));
  scene.add(g); solids.push(g);
  // Tempayan gulungan di sudut-sudut
  [[-H + 1.2, -H + 1.2], [-H + 1.2, H - 1.2], [H - 1.4, -H + 1.4], [H - 1.4, H - 1.4]].forEach(([lx, lz], i) => {
    prop('tempayan', 0.8, X0 + lx, Z0 + lz, i);
    colliders.push({ x: X0 + lx, z: Z0 + lz, r: 0.45 });
  });

  const sign = label(['RUMAH PENYALIN', 'Gulungan Rusak · Cari Kata'], { width: 600 });
  sign.position.set(X0 + H + 1, y + h + 3.2, Z0);
  scene.add(sign);
}

// ---------- Ciri tiap kawasan ----------
function pool(x, z, w, d, round) {
  const y = groundHeight(x, z);
  const rim = round ? worldUV(new THREE.CylinderGeometry(w / 2 + 0.6, w / 2 + 0.7, 2.5, 32), 1.5) : boxGeo(w + 1.2, 2.5, d + 1.2, 1.5);
  scene.add(solid(rim, surf('tembok'), x, y - 0.75, z));
  const water = new THREE.Mesh(round ? new THREE.CircleGeometry(w / 2, 32) : new THREE.PlaneGeometry(w, d), mat(C.water, { transparent: true, opacity: 0.88 }));
  water.rotation.x = -Math.PI / 2; water.position.set(x, y + 0.52, z); scene.add(water);
  if (round) colliders.push({ x, z, r: w / 2 + 0.6 }); else addBox(x, z, w / 2 + 0.6, d / 2 + 0.6);
  return y;
}
// Kolam Betesda: kolam persegi dengan serambi bertiang
if (YER) (function bethesda() {
  const [bx, bz] = [REGIONS[0].x, REGIONS[0].z];
  const y = pool(bx, bz, 6, 4, false);
  for (let i = -1; i <= 1; i++) [[bx + i * 3, bz + 2.8], [bx + i * 3, bz - 2.8]].forEach(([cx, cz]) => {
    scene.add(solid(worldUV(new THREE.CylinderGeometry(0.22, 0.25, 3, 10), 1.5), surf('batu-bait'), cx, y + 1.5, cz));
  });
  [bz + 2.8, bz - 2.8].forEach((cz) => scene.add(solid(boxGeo(7, 0.4, 0.6, 2), surf('batu-bait'), bx, y + 3.2, cz)));
})();
// Kolam Siloam: kolam bundar di ujung selatan Kota Daud
if (YER) pool(SILOAM.x, SILOAM.z, 7, 7, true);
// Pasar Domba: kandang kayu berisi domba
const PEN = { x: REGIONS[1].x, z: REGIONS[1].z };
if (YER) (function pen() {
  const cx = PEN.x, cz = PEN.z, hw = 3.2, hd = 2.4, y = groundHeight(cx, cz);
  for (let i = -hw; i <= hw + 0.01; i += 1.6) [cz - hd, cz + hd].forEach((pz) => scene.add(solid(boxGeo(0.14, 1.1, 0.14, 1), surf('kayu'), cx + i, y + 0.55, pz)));
  for (let i = -hd; i <= hd + 0.01; i += 1.6) [cx - hw, cx + hw].forEach((px) => scene.add(solid(boxGeo(0.14, 1.1, 0.14, 1), surf('kayu'), px, y + 0.55, cz + i)));
  [0.4, 0.85].forEach((dy) => {
    [cz - hd, cz + hd].forEach((pz) => scene.add(solid(boxGeo(hw * 2, 0.08, 0.06, 2), surf('kayu'), cx, y + dy, pz)));
    [cx - hw, cx + hw].forEach((px) => scene.add(solid(boxGeo(0.06, 0.08, hd * 2, 2), surf('kayu'), px, y + dy, cz)));
  });
  addBox(cx, cz, hw + 0.1, hd + 0.1);
})();

// ---------- Papan nama alam (bukit, lembah, taman) ----------
if (YER) [
  [GETHSEMANE.x + 4, GETHSEMANE.z + 8, 'TAMAN', 'Getsemani'],
  [112, 10, 'LEMBAH', 'Kidron'],
  [172, -36, 'BUKIT', 'Zaitun'],
  [12, 70, 'LEMBAH', 'Tiropeon'],
  [SILOAM.x - 8, SILOAM.z, 'KOLAM', 'Siloam'],
  [-60, 128, 'LEMBAH', 'Hinom'],
  [PASTURE.x, PASTURE.z - 8, 'PADANG', 'Gembala']
].forEach(([x, z, top, name]) => {
  const sign = label([top, name], { bg: 'rgba(22,163,74,0.88)', sub: '#FFFFFF' });
  sign.position.set(x, groundHeight(x, z) + 6, z); sign.scale.multiplyScalar(0.8); scene.add(sign);
});

// ---------- Bangunan sejarah (hiasan, tidak bisa dimasuki) ----------
// Benteng Antonia, Istana Herodes, Golgota, dan kubur di taman. Letak dan alasannya di kota-tempat.js.
const rectBase = (r) => Math.max(...[[r.x0, r.z0], [r.x1, r.z0], [r.x0, r.z1], [r.x1, r.z1], [(r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2]].map(([x, z]) => groundHeight(x, z)));
// Gigi benteng di tepi atap sebuah blok (cx, cz = pusat blok di dalam grup)
function crenels(g, m, w, d, y, cx = 0, cz = 0) {
  const step = 1.6;
  for (let x = -w / 2 + 0.4; x <= w / 2 - 0.4 + 1e-6; x += step) [-1, 1].forEach((sd) => g.add(solid(boxGeo(0.8, 0.8, 0.5, 2), m, cx + x, y + 0.4, cz + sd * (d / 2 - 0.25))));
  for (let z = -d / 2 + 0.4 + step; z <= d / 2 - 0.4 - step + 1e-6; z += step) [-1, 1].forEach((sd) => g.add(solid(boxGeo(0.5, 0.8, 0.8, 2), m, cx + sd * (w / 2 - 0.25), y + 0.4, cz + z)));
}
// Menara persegi berlubang panah di keempat sisinya
function squareTower(g, m, x, z, s, h) {
  g.add(solid(boxGeo(s, h, s, 2.5), m, x, h / 2, z));
  crenels(g, m, s, s, h, x, z);
  for (let y = h * 0.45; y < h - 1.5; y += 3.2) {
    g.add(solid(new THREE.BoxGeometry(0.3, 1.1, 0.06), holeMat, x, y, z + s / 2 + 0.03));
    g.add(solid(new THREE.BoxGeometry(0.3, 1.1, 0.06), holeMat, x, y, z - s / 2 - 0.03));
    g.add(solid(new THREE.BoxGeometry(0.06, 1.1, 0.3), holeMat, x + s / 2 + 0.03, y, z));
    g.add(solid(new THREE.BoxGeometry(0.06, 1.1, 0.3), holeMat, x - s / 2 - 0.03, y, z));
  }
}
// Batu alam tidak rata: bola yang permukaannya digeser acak (posisi sama selalu bergeser sama, jadi tidak retak)
function rockGeo(r, rough = 0.22, tile = 3) {
  const geo = new THREE.IcosahedronGeometry(r, 3);
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * 1.7 + v.z * 0.9) * Math.cos(v.y * 2.1 - v.x * 0.6) + 0.5 * Math.sin(v.z * 3.3 + v.y * 1.3);
    v.multiplyScalar(1 + rough * n * 0.6);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return worldUV(geo, tile);
}
function landmarkSign(lines, x, y, z) {
  const sign = label(lines, { bg: 'rgba(18,24,88,0.88)', sub: '#FFC107' });
  sign.position.set(x, y, z); sign.scale.multiplyScalar(0.85); scene.add(sign);
}

// Benteng Antonia: benteng batu persegi dengan empat menara sudut; menara tenggara (menghadap Bait Allah) paling tinggi.
// Josefus menulis tentara Romawi mengawasi pelataran Bait Allah dari sini (bdk. Kisah Para Rasul 21:31-35).
if (YER) (function antonia() {
  const r = ANTONIA, w = r.x1 - r.x0, d = r.z1 - r.z0, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2, y = rectBase(r);
  const stone = surf('tembok', [1.02, 0.98, 0.92]);
  const g = new THREE.Group();
  g.add(solid(boxGeo(w, 8, d, 2.5), stone, 0, -4, 0)); // fondasi di lereng
  const h = 9;
  g.add(solid(boxGeo(w - 3, h, d - 3, 2.5), stone, 0, h / 2, 0));
  crenels(g, stone, w - 3, d - 3, h);
  [[-1, -1, 15], [1, -1, 15], [-1, 1, 15], [1, 1, 20]].forEach(([sx, sz, th]) => squareTower(g, stone, sx * (w / 2 - 2.5), sz * (d / 2 - 2.5), 5, th));
  // Jendela sempit di kedua sisi panjang dan gerbang beratap lengkung di sisi barat (menghadap kota)
  for (let x = -w / 2 + 7; x <= w / 2 - 7; x += 2.4) [-1, 1].forEach((sd) => g.add(solid(new THREE.BoxGeometry(0.4, 1.3, 0.06), holeMat, x, 6, sd * ((d - 3) / 2 + 0.03))));
  g.add(solid(new THREE.BoxGeometry(0.06, 3.6, 2.8), holeMat, -(w - 3) / 2 - 0.03, 1.8, 0));
  g.add(solid(boxGeo(0.4, 0.5, 3.6, 1.5), surf('batu-bait'), -(w - 3) / 2 - 0.1, 3.8, 0));
  // Panji merah Romawi di menara tenggara
  const pole = solid(boxGeo(0.12, 4, 0.12, 1), surf('kayu'), w / 2 - 2.5, 22, d / 2 - 2.5); g.add(pole);
  const flag = solid(new THREE.BoxGeometry(1.6, 1.1, 0.04), mat(0x8E2B22), w / 2 - 2.5 + 0.86, 23.2, d / 2 - 2.5); g.add(flag);
  g.add(solid(new THREE.BoxGeometry(1.6, 0.14, 0.05), mat(0xC9A227), w / 2 - 2.5 + 0.86, 22.6, d / 2 - 2.5));
  g.position.set(cx, y, cz);
  scene.add(g); solids.push(g);
  addBox(cx, cz, w / 2 + 0.3, d / 2 + 0.3);
  landmarkSign(['BENTENG ANTONIA', 'Markas tentara Romawi'], cx, y + 26, cz);
})();

// Istana Herodes: kompleks bertembok di tepi barat Kota Atas. Tiga menara di sisi utara (Hipikus, Fasael, Mariamne),
// sayap utara dan selatan, dan taman di halaman tengah dengan kolam dan pohon kurma. Gerbang di sisi timur.
if (YER) (function herodes() {
  const r = HERODES, w = r.x1 - r.x0, d = r.z1 - r.z0, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2, y = rectBase(r);
  const ashlar = surf('batu-bait', [1.14, 1.09, 1.02]), stone = surf('tembok', [1.05, 1.0, 0.94]), plaster = surf('plester', LIME);
  const g = new THREE.Group();
  g.add(solid(boxGeo(w, 8, d, 2.5), ashlar, 0, -4 + 0.1, 0)); // fondasi dan lantai halaman
  const wh = 6, wt = 1;
  // Tembok keliling (gerbang di tengah sisi timur)
  [-1, 1].forEach((sz) => g.add(solid(boxGeo(w, wh, wt, 2.5), ashlar, 0, wh / 2, sz * (d / 2 - wt / 2))));
  g.add(solid(boxGeo(wt, wh, d, 2.5), ashlar, -(w / 2 - wt / 2), wh / 2, 0));
  const gate = 3.2, seg = (d - gate) / 2;
  [-1, 1].forEach((sz) => g.add(solid(boxGeo(wt, wh, seg, 2.5), ashlar, w / 2 - wt / 2, wh / 2, sz * (gate / 2 + seg / 2))));
  g.add(solid(boxGeo(wt + 0.2, 1.6, gate + 0.6, 2), ashlar, w / 2 - wt / 2, wh - 0.8, 0)); // ambang gerbang
  g.add(solid(new THREE.BoxGeometry(0.1, wh - 1.6, gate), mat(0x3A2C20), w / 2 - wt - 0.1, (wh - 1.6) / 2, 0)); // daun pintu
  // Sayap utara (tinggi) dan sayap selatan, berplester putih dengan deretan jendela
  const nd = 7, nh = 10, sd = 6, sh = 8;
  g.add(solid(boxGeo(w - 2, nh, nd, 2.5), plaster, 0, nh / 2, -d / 2 + 1 + nd / 2));
  g.add(solid(boxGeo(w - 2, sh, sd, 2.5), plaster, 0, sh / 2, d / 2 - 1 - sd / 2));
  for (let x = -w / 2 + 3; x <= w / 2 - 3; x += 2.6) {
    [3, 7].forEach((wy) => g.add(solid(new THREE.BoxGeometry(0.7, 1.2, 0.06), holeMat, x, wy, -d / 2 + 1 + nd + 0.03)));
    [3, 6].forEach((wy) => g.add(solid(new THREE.BoxGeometry(0.7, 1.2, 0.06), holeMat, x, wy, d / 2 - 1 - sd - 0.03)));
  }
  // Serambi bertiang di depan kedua sayap, menghadap taman
  for (let x = -w / 2 + 2.5; x <= w / 2 - 2.5; x += 2.2) [[-d / 2 + 1 + nd + 1.2, 4.2], [d / 2 - 1 - sd - 1.2, 4.2]].forEach(([z, ch]) => g.add(solid(worldUV(new THREE.CylinderGeometry(0.22, 0.26, ch, 10), 1.5), ashlar, x, ch / 2, z)));
  [-d / 2 + 1 + nd + 1.2, d / 2 - 1 - sd - 1.2].forEach((z) => g.add(solid(boxGeo(w - 4, 0.35, 0.7, 2), ashlar, 0, 4.35, z)));
  // Tiga menara di sisi utara, menonjol keluar tembok
  [[-9, 5, 15], [0, 6, 19], [9, 4.5, 13]].forEach(([tx, s, th]) => squareTower(g, stone, tx, -d / 2 - s / 2 + 1.5, s, th));
  // Taman: rumput, kolam persegi
  const gz0 = -d / 2 + 1 + nd + 2, gz1 = d / 2 - 1 - sd - 2;
  const lawn = solid(new THREE.BoxGeometry(w - 6, 0.08, gz1 - gz0), mat(0x7E8F4A), 0, 0.15, (gz0 + gz1) / 2); g.add(lawn);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.2), mat(C.water, { transparent: true, opacity: 0.88 }));
  water.rotation.x = -Math.PI / 2; water.position.set(0, 0.22, (gz0 + gz1) / 2); g.add(water);
  g.add(solid(boxGeo(5.6, 0.25, 2.8, 1.5), ashlar, 0, 0.13, (gz0 + gz1) / 2));
  g.position.set(cx, y, cz);
  scene.add(g); solids.push(g);
  [[-8, 0], [8, 0]].forEach(([px, pz]) => prop('kurma', 7, cx + px, cz + (gz0 + gz1) / 2 + pz, 0, y + 0.2));
  addBox(cx, cz, w / 2 + 0.3, d / 2 + 0.3);
  addBox(cx, r.z0 - 2, w / 2 - 2, 3.5); // menara di sisi utara
  landmarkSign(['ISTANA HERODES', 'Kota Atas'], cx, y + 23, cz);
})();

// Golgota: bukit batu kecil di luar tembok dengan tiga salib kayu yang kosong (Yohanes 19:17-18)
if (YER) (function golgota() {
  const { x, z } = GOLGOTA, y = groundHeight(x, z);
  const mound = solid(rockGeo(9, 0.2, 4), surf('batu-bait', [0.95, 0.9, 0.82]), x, y - 0.6, z);
  mound.scale.set(1, 0.45, 0.85); scene.add(mound); solids.push(mound);
  const g = new THREE.Group(), wood = surf('kayu', 0xB8A68E);
  [[-2.8, 3.6], [0, 4.4], [2.8, 3.6]].forEach(([cx, ch]) => {
    g.add(solid(boxGeo(0.26, ch, 0.26, 1), wood, cx, ch / 2, 0));
    g.add(solid(boxGeo(1.9, 0.22, 0.22, 1), wood, cx, ch * 0.74, 0));
  });
  g.position.set(x, y + 3.9, z);
  g.rotation.y = Math.atan2(PLAZA.x - x, PLAZA.z - z); // menghadap ke kota
  scene.add(g);
  colliders.push({ x, z, r: 8.6 });
  landmarkSign(['GOLGOTA', 'Yohanes 19:17'], x, y + 12, z);
})();

// Kubur di taman: tebing batu dengan pintu kubur rendah dan batu bundar yang sudah terguling; pohon zaitun di sekitarnya
// (Yohanes 19:41-42; Matius 28:2, 6)
if (YER) (function kubur() {
  const { x, z } = KUBUR, y = groundHeight(x, z);
  const g = new THREE.Group(), rock = surf('batu-bait', [0.86, 0.82, 0.76]);
  const cliff = solid(rockGeo(5, 0.25, 3), rock, 0, 1.2, -2.2); // bukit batu (sebagian di bawah tanah)
  cliff.scale.set(1.15, 0.85, 0.75); g.add(cliff);
  g.add(solid(boxGeo(4.2, 2.6, 0.6, 2), rock, 0.3, 1.3, 1.1)); // muka batu yang dipahat rata
  g.add(solid(new THREE.BoxGeometry(1.1, 1.6, 0.06), holeMat, 0.6, 0.8, 1.42)); // pintu kubur
  const stoneDisc = solid(worldUV(new THREE.CylinderGeometry(1.15, 1.15, 0.4, 24), 1.5), rock, -1.6, 1.15, 1.9);
  stoneDisc.rotation.x = Math.PI / 2; g.add(stoneDisc);
  g.position.set(x, y, z);
  g.rotation.y = Math.PI / 2; // pintu menghadap timur, ke jalan setapak
  scene.add(g); solids.push(g);
  addBox(x - 1, z, 2.8, 4.8);
  [[6, -6], [7, 5], [-3, 8], [-4, -8]].forEach(([dx, dz]) => prop('zaitun', 4.2, x + dx, z + dz, dx * 0.7));
  [[6, -6], [7, 5], [-3, 8], [-4, -8]].forEach(([dx, dz]) => colliders.push({ x: x + dx, z: z + dz, r: 0.6 }));
  landmarkSign(['KUBUR DI TAMAN', 'Ia telah bangkit · Matius 28:6'], x + 1, y + 10, z);
})();

// ---------- Bait Allah di atas pelataran ----------
// Pelataran batu yang ditinggikan (tembok penahan di keempat sisi), tangga di setiap sisi, serambi bertiang di tepi,
// dan gedung Bait Suci yang menghadap ke timur (ke Bukit Zaitun) dengan mezbah di depannya.
const SANCTUARY = { x: TEMPLE.x - 6, z: TEMPLE.z - 4 };
const ALTAR = { x: SANCTUARY.x + 17, z: SANCTUARY.z };
if (YER) (function temple() {
  const stone = surf('batu-bait'), gold = mat(0xC9A227, { emissive: 0x3A2A00 });
  const top = TEMPLE.h, x1 = TEMPLE.x - TEMPLE.w / 2, x2 = TEMPLE.x + TEMPLE.w / 2, z1 = TEMPLE.z - TEMPLE.d / 2, z2 = TEMPLE.z + TEMPLE.d / 2;
  const base = -8;
  const platform = new THREE.Mesh(boxGeo(TEMPLE.w, top - base, TEMPLE.d, 3), [stone, stone, surf('jalan', 0xF2E6D0), stone, stone, stone]);
  platform.position.set(TEMPLE.x, (top + base) / 2, TEMPLE.z);
  platform.castShadow = true; platform.receiveShadow = true;
  scene.add(platform); solids.push(platform);
  // Mulut tangga di tepi pelataran (tidak diberi tembok pendek)
  const mouths = STAIRS.map((st) => ({ x: st.x1, z: st.z1, half: st.w / 2 }));
  const corners = [[x1, z1], [x2, z1], [x2, z2], [x1, z2], [x1, z1]];
  const parapet = [];
  for (let i = 1; i < corners.length; i++) {
    splitLine(corners[i - 1], corners[i], mouths).forEach(([a, b]) => {
      addLine(a[0], a[1], b[0], b[1], 0.8);
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const piece = new THREE.BoxGeometry(len, 1.1, 0.7);
      piece.rotateY(-Math.atan2(b[1] - a[1], b[0] - a[0]));
      piece.translate((a[0] + b[0]) / 2, top + 0.55, (a[1] + b[1]) / 2);
      parapet.push(piece);
    });
  }
  const wallTop = new THREE.Mesh(worldUV(mergeGeometries(parapet), 2), stone);
  wallTop.castShadow = true; wallTop.receiveShadow = true; scene.add(wallTop);
  // Tangga: anak tangga batu dari tepi pelataran turun ke tanah, dengan tembok pendek di kedua sisi
  const steps = [];
  STAIRS.forEach((st) => {
    const len = Math.hypot(st.x2 - st.x1, st.z2 - st.z1), ux = (st.x2 - st.x1) / len, uz = (st.z2 - st.z1) / len;
    const drop = top - stairBottom(st), n = Math.max(4, Math.ceil(Math.max(len, Math.abs(drop) / 0.45)));
    const rot = -Math.atan2(uz, ux);
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, cx = st.x1 + ux * len * t, cz = st.z1 + uz * len * t;
      const stepTop = top - drop * ((k + 1) / n), low = Math.min(groundHeight(cx, cz), stepTop) - 2;
      const g = new THREE.BoxGeometry(len / n + 0.02, stepTop - low, st.w);
      g.rotateY(rot); g.translate(cx, (stepTop + low) / 2, cz);
      steps.push(g);
    }
    [-1, 1].forEach((side) => {
      const ox = -uz * side * (st.w / 2 + 0.35), oz = ux * side * (st.w / 2 + 0.35);
      addLine(st.x1 + ox, st.z1 + oz, st.x2 + ox, st.z2 + oz, 0.6);
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n, cx = st.x1 + ux * len * t + ox, cz = st.z1 + uz * len * t + oz;
        const stepTop = top - drop * ((k + 0.5) / n), low = Math.min(groundHeight(cx, cz), stepTop) - 2;
        const g = new THREE.BoxGeometry(len / n + 0.02, stepTop + 1 - low, 0.7);
        g.rotateY(rot); g.translate(cx, (stepTop + 1 + low) / 2, cz);
        steps.push(g);
      }
    });
  });
  const stairMesh = new THREE.Mesh(worldUV(mergeGeometries(steps), 2), stone);
  stairMesh.castShadow = true; stairMesh.receiveShadow = true; scene.add(stairMesh); solids.push(stairMesh);
  // Serambi bertiang di sepanjang tepi pelataran (celah di depan setiap tangga)
  const colGeo = worldUV(new THREE.CylinderGeometry(0.32, 0.38, 5, 12), 1.5);
  const spots = [];
  const inset = 3, open = (x, z) => mouths.some((m) => Math.hypot(m.x - x, m.z - z) < m.half + 3.5);
  for (let x = x1 + inset; x <= x2 - inset + 0.01; x += 4) [z1 + inset, z2 - inset].forEach((z) => { if (!open(x, z)) spots.push([x, z]); });
  for (let z = z1 + inset + 4; z <= z2 - inset - 4 + 0.01; z += 4) [x1 + inset, x2 - inset].forEach((x) => { if (!open(x, z)) spots.push([x, z]); });
  const cols = new THREE.InstancedMesh(colGeo, stone, spots.length);
  const m = new THREE.Matrix4();
  spots.forEach(([x, z], i) => { cols.setMatrixAt(i, m.makeTranslation(x, top + 2.5, z)); colliders.push({ x, z, r: 0.5 }); });
  cols.castShadow = true; cols.receiveShadow = true; cols.computeBoundingSphere(); scene.add(cols);
  const beam = (w, d, x, z) => scene.add(solid(boxGeo(w, 0.6, d, 2), stone, x, top + 5.3, z));
  beam(TEMPLE.w - 2 * inset + 1, 1.2, TEMPLE.x, z1 + inset);
  beam(TEMPLE.w - 2 * inset + 1, 1.2, TEMPLE.x, z2 - inset);
  beam(1.2, TEMPLE.d - 2 * inset + 1, x1 + inset, TEMPLE.z);
  beam(1.2, TEMPLE.d - 2 * inset + 1, x2 - inset, TEMPLE.z);
  // Gedung Bait Suci: ruang utama + serambi depan yang tinggi, pintu dan hiasan emas (menghadap ke timur)
  const g = new THREE.Group();
  g.add(solid(boxGeo(10, 12, 15, 3), stone, 0, 6.3, -2));
  g.add(solid(boxGeo(16, 16, 3, 3), stone, 0, 8.3, 6.5));
  g.add(solid(new THREE.BoxGeometry(16.4, 0.5, 3.4), gold, 0, 16.4, 6.5));
  g.add(solid(new THREE.BoxGeometry(10.4, 0.4, 15.4), gold, 0, 12.4, -2));
  g.add(solid(new THREE.BoxGeometry(3.6, 7.5, 0.3), mat(0x2B2118), 0, 4.05, 8.05));
  g.add(solid(new THREE.BoxGeometry(4.4, 0.4, 0.4), gold, 0, 8, 8.15));
  for (let i = -7; i <= 7; i += 1) g.add(solid(new THREE.ConeGeometry(0.12, 0.7, 4), gold, i, 17, 6.5)); // paku-paku emas di atap
  g.add(solid(boxGeo(18, 0.6, 20, 3), stone, 0, -0.25, 0)); // lantai batu di bawah gedung
  g.position.set(SANCTUARY.x, top + 0.3, SANCTUARY.z);
  g.rotation.y = Math.PI / 2; // bagian depan (+z) menghadap ke timur (+x)
  scene.add(g); solids.push(g);
  addBox(SANCTUARY.x - 2, SANCTUARY.z, 7.5, 5); addBox(SANCTUARY.x + 6.5, SANCTUARY.z, 1.5, 8);
  // Mezbah dengan api kecil di depan Bait Suci
  scene.add(solid(boxGeo(4, 1.6, 4, 1.5), surf('tembok'), ALTAR.x, top + 0.8, ALTAR.z));
  scene.add(mesh(new THREE.ConeGeometry(0.6, 1.2, 8), C.accent, ALTAR.x, top + 2.2, ALTAR.z, { emissive: C.accent, emissiveIntensity: 0.9 }));
  addBox(ALTAR.x, ALTAR.z, 2, 2);
  const sign = label(['RUMAH DOA', 'Bait Allah'], { width: 560 });
  sign.position.set(SANCTUARY.x + 6.5, top + 20, SANCTUARY.z); sign.scale.multiplyScalar(1.2);
  scene.add(sign);
})();

// ---------- Tembok kota, menara jaga, dan gerbang ----------
// Tembok mengikuti garis WALL (kota-tempat.js) dan naik-turun mengikuti tanah. Bagian yang berimpit dengan sisi timur
// pelataran Bait Allah tidak diberi tembok lagi, karena tembok penahan pelataran sudah menjadi tembok kota.
const alongTemple = (x, z) => Math.abs(x - (TEMPLE.x + TEMPLE.w / 2)) < 1 && Math.abs(z - TEMPLE.z) <= TEMPLE.d / 2 + 0.5;
if (YER) (function walls() {
  const stone = surf('tembok');
  const pieces = [], merlons = [], towers = [];
  const ring = [...WALL, WALL[0]];
  for (let i = 1; i < ring.length; i++) {
    splitLine(ring[i - 1], ring[i], WALL_GAPS).forEach(([a, b]) => {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 0.5) return;
      const n = Math.ceil(len / 5), rot = -Math.atan2(b[1] - a[1], b[0] - a[0]);
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
        if (alongTemple(x, z)) continue;
        const y = groundHeight(x, z);
        const g = new THREE.BoxGeometry(len / n + 0.3, 13, 2.6);
        g.rotateY(rot); g.translate(x, y + 2.5, z);
        pieces.push(g);
        addLine(x - (b[0] - a[0]) / len * (len / n) / 2, z - (b[1] - a[1]) / len * (len / n) / 2, x + (b[0] - a[0]) / len * (len / n) / 2, z + (b[1] - a[1]) / len * (len / n) / 2, 1.4);
        [-1, 1].forEach((side) => {
          const mx = x + (b[0] - a[0]) / len * side * (len / n) / 4, mz = z + (b[1] - a[1]) / len * side * (len / n) / 4;
          const mg = new THREE.BoxGeometry(1, 0.9, 2.6); mg.rotateY(rot); mg.translate(mx, y + 9.45, mz); merlons.push(mg);
        });
      }
    });
  }
  // Menara jaga di setiap sudut tembok
  WALL.forEach(([x, z]) => { if (!alongTemple(x, z)) towers.push([x, z, 6, 13]); });
  // Dua menara di kiri-kanan setiap gerbang, ambang di atas jalan masuk, dan dua daun pintu kayu yang terbuka
  GATES.forEach((gate) => {
    const i = WALL.findIndex((p, k) => { const q = WALL[(k + 1) % WALL.length]; return splitLine(p, q, [{ x: gate.x, z: gate.z, half: 0.5 }]).length > 1; });
    const p = WALL[i], q = WALL[(i + 1) % WALL.length];
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / len, uz = (q[1] - p[1]) / len;
    const gy = heightAt(gate.x, gate.z), rot = -Math.atan2(uz, ux);
    [-1, 1].forEach((side) => towers.push([gate.x + ux * side * (GATE_HALF + 3), gate.z + uz * side * (GATE_HALF + 3), 6, 14.5, gy]));
    const lintel = solid(boxGeo(GATE_HALF * 2 + 1.5, 2.6, 3, 2), stone, gate.x, gy + 7.7, gate.z);
    lintel.rotation.y = rot; scene.add(lintel);
    let nx = -uz, nz = ux; // arah ke dalam kota
    if (!insideWall(gate.x + nx * 4, gate.z + nz * 4)) { nx = -nx; nz = -nz; }
    [-1, 1].forEach((side) => {
      const leaf = solid(boxGeo(2.9, 5.8, 0.25, 1.5), surf('kayu', 0xC8B8A0), 0, 0, 0);
      leaf.position.set(gate.x + ux * side * (GATE_HALF - 0.3) + nx * 1.6, gy + 2.9, gate.z + uz * side * (GATE_HALF - 0.3) + nz * 1.6);
      leaf.rotation.y = rot + Math.PI / 2 - side * 0.2; scene.add(leaf);
    });
    // Obor dinding di kedua sisi celah gerbang, di sisi dalam dan luar tembok
    [-1, 1].forEach((side) => [-1, 1].forEach((io) => torchSpots.push([gate.x + ux * side * (GATE_HALF + 0.9) + nx * io * 1.9, gy, gate.z + uz * side * (GATE_HALF + 0.9) + nz * io * 1.9])));
    const sign = label([gate.sub.toUpperCase(), gate.name], { bg: 'rgba(255,87,34,0.9)', sub: '#FFF7ED' });
    sign.position.set(gate.x, gy + 11.5, gate.z); sign.scale.multiplyScalar(0.8); scene.add(sign);
  });
  const tg = towers.map(([x, z, size, height, y]) => {
    const base = y ?? groundHeight(x, z);
    const g = new THREE.BoxGeometry(size, height + 4, size); g.translate(x, base + (height - 4) / 2, z);
    colliders.push({ x, z, r: size * 0.6 });
    return g;
  });
  [[pieces, false], [merlons, false], [tg, true]].forEach(([list, isSolid]) => {
    if (!list.length) return;
    const mm = new THREE.Mesh(worldUV(mergeGeometries(list), 3), stone);
    mm.castShadow = true; mm.receiveShadow = true; scene.add(mm);
    if (isSolid || list === pieces) solids.push(mm);
  });
})();

// ---------- Kota sekitar: alun-alun dan tempat kisah; semua peta: jalan ke kota lain dan keledai sewaan ----------
const EXITS = DESA ? DESA.exits : YERUSALEM_EXITS;
let lifeReserved = []; // kawasan benda kampung (kota-desa-hias.js) yang tidak boleh ditempati rumah/pohon
const RIDE_STAND = DESA ? DESA.keledai : YERUSALEM_KELEDAI;
if (DESA) {
  // Alun-alun berlantai batu dengan sumur, dan papan selamat datang
  const py = groundHeight(CENTER.x, CENTER.z);
  const square = new THREE.Mesh(worldUV(new THREE.CylinderGeometry(CENTER.r, CENTER.r, 1, 40), 3), surf('jalan', 0xF2E6D0));
  square.position.set(CENTER.x, py - 0.4, CENTER.z); square.receiveShadow = true; scene.add(square);
  const w = buildWell(1.6, 1.0);
  w.position.set(CENTER.x, py, CENTER.z); scene.add(w); solids.push(w);
  colliders.push({ x: CENTER.x, z: CENTER.z, r: 2 });
  const welcome = label(['SELAMAT DATANG DI', DESA.name], { width: 600 });
  welcome.position.set(CENTER.x, py + 5, CENTER.z); scene.add(welcome);
  // Tempat kisah (bentuknya di kota-desa-bangun.js) dengan titik "Baca" di depannya
  const kctx = { THREE, scene, solids, colliders, addBox, addLine, surf, solid, boxGeo, worldUV, mat, label, prop, groundHeight, houseShell, stoneLook, wallLook, rockGeo, holeMat, C, lightMode, pool, well: buildWell };
  DESA.kisah.forEach((k) => {
    const [x, z, yaw] = buildKisah(k, CENTER, kctx);
    doors.push({ x, z, yaw, place: { kind: 'KISAH', title: k.title, kisah: k }, region: DESA.name });
  });
}
// Jalan ke kota lain: tiang penunjuk arah kayu dengan papan hijau; titik "Berangkat" di ujung jalan
EXITS.forEach((e) => {
  const y = groundHeight(e.x, e.z), out = Math.atan2(e.x - CENTER.x, e.z - CENTER.z);
  const post = solid(boxGeo(0.2, 3, 0.2, 1), surf('kayu'), e.x + Math.cos(out) * 2.4, y + 1.5, e.z - Math.sin(out) * 2.4);
  scene.add(post); colliders.push({ x: post.position.x, z: post.position.z, r: 0.3 });
  const board = solid(boxGeo(1.6, 0.4, 0.08, 1), surf('kayu', 0xC8B08A), post.position.x, y + 2.7, post.position.z);
  board.rotation.y = out + Math.PI / 2; scene.add(board);
  const sign = label(['JALAN KE', e.sign || MAP_NAMES[e.to]], { bg: 'rgba(22,163,74,0.9)', sub: '#FFFFFF' });
  sign.position.set(e.x, y + 4.6, e.z); sign.scale.multiplyScalar(0.85); scene.add(sign);
  doors.push({ x: e.x, z: e.z, yaw: out + Math.PI, place: { kind: 'JALAN', title: 'Ke ' + MAP_NAMES[e.to], to: e.to }, region: null });
});
// Keledai sewaan: tiang tambatan dan seekor keledai; titik "Naik" di sampingnya
(function rideStand() {
  const { x, z, heading } = RIDE_STAND, y = groundHeight(x, z);
  scene.add(solid(boxGeo(0.2, 1.5, 0.2, 1), surf('kayu'), x - Math.cos(heading) * 1.3, y + 0.75, z + Math.sin(heading) * 1.3));
  const donkey = prop('keledai', 1.35, x, z, heading + Math.PI / 2);
  if (donkey) donkey.traverse((o) => { if (o.isSkinnedMesh) o.frustumCulled = false; });
  RIDE_STAND.model = donkey;
  colliders.push({ x, z, r: 0.9 });
  doors.push({ x: x + Math.sin(heading) * 2.2, z: z + Math.cos(heading) * 2.2, yaw: heading, place: { kind: 'KELEDAI', title: 'Keledai sewaan' }, region: null });
})();

// ---------- Rumah-rumah penduduk (hiasan, tidak bisa dimasuki) ----------
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
function nearRoad(x, z, margin) {
  return ROADS.some((r) => {
    const dx = r.x2 - r.x1, dz = r.z2 - r.z1, len2 = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((x - r.x1) * dx + (z - r.z1) * dz) / len2));
    return Math.hypot(x - (r.x1 + dx * t), z - (r.z1 + dz * t)) < r.w / 2 + margin;
  });
}
function nearLine(x, z, margin) {
  return lines.some((l) => {
    const dx = l.x2 - l.x1, dz = l.z2 - l.z1, len2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - l.x1) * dx + (z - l.z1) * dz) / len2));
    return Math.hypot(x - (l.x1 + dx * t), z - (l.z1 + dz * t)) < l.r + margin;
  });
}
// Tempat kosong untuk rumah/pohon: inside = di dalam tembok (true), di luar (false), atau bebas (null)
function freeSpot(x, z, rad, inside = true) {
  if (inside !== null && insideWall(x, z) !== inside) return false;
  if (Math.hypot(x, z) > WORLD - 2) return false;
  if (Math.hypot(x - CENTER.x, z - CENTER.z) < CENTER.r + 4 + rad) return false;
  if (EXITS.some((e) => Math.hypot(x - e.x, z - e.z) < 9 + rad) || Math.hypot(x - RIDE_STAND.x, z - RIDE_STAND.z) < 4 + rad) return false;
  if (DESA && DESA.kisah.some((k) => Math.hypot(x - k.x, z - k.z) < k.r + rad)) return false;
  if (DESA && [DESA.games.belajar, DESA.games.diskusi].some((g) => Math.hypot(x - g.x, z - g.z) < 11 + rad)) return false; // gedung permainan kota
  if (DESA && inReserved(lifeReserved, x, z, rad)) return false;
  if (YER) {
  if (Math.abs(x - TEMPLE.x) < TEMPLE.w / 2 + 3 + rad && Math.abs(z - TEMPLE.z) < TEMPLE.d / 2 + 3 + rad) return false;
  if (Math.hypot(x - TOWER.x, z - TOWER.z) < 7 + rad) return false;
  if (Math.hypot(x - IBADAT.x, z - IBADAT.z) < 12 + rad) return false;
  if (Math.hypot(x - PENYALIN.x, z - PENYALIN.z) < PENYALIN.r + rad) return false;
  if (Math.hypot(x - NEHEMIA_YARD.x, z - NEHEMIA_YARD.z) < NEHEMIA_YARD.r + 5 + rad) return false;
  if (BREACHES.some((b) => Math.hypot(x - b.x, z - b.z) < b.half + 8 + rad)) return false; // tempat kerja Tembok Nehemia
  if (REGIONS.some((g) => Math.hypot(g.x - x, g.z - z) < 19 + rad)) return false;
  if (Math.hypot(x - SILOAM.x, z - SILOAM.z) < 8 + rad) return false;
  // Bangunan sejarah: Benteng Antonia, Istana Herodes (dengan menara di utaranya), Golgota, kubur di taman
  if ([ANTONIA, { ...HERODES, z0: HERODES.z0 - 6 }].some((r) => x > r.x0 - 3 - rad && x < r.x1 + 3 + rad && z > r.z0 - 3 - rad && z < r.z1 + 3 + rad)) return false;
  if (Math.hypot(x - GOLGOTA.x, z - GOLGOTA.z) < 12 + rad || Math.hypot(x - KUBUR.x, z - KUBUR.z) < 11 + rad) return false;
  if (onStair(x, z) || STAIRS.some((st) => Math.hypot(st.x2 - x, st.z2 - z) < 5 + rad)) return false;
  }
  if (nearRoad(x, z, rad + 0.5)) return false;
  if (nearLine(x, z, rad + 1)) return false;
  if (doors.some((d) => Math.hypot(d.x - x, d.z - z) < rad + 3)) return false;
  if (colliders.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + rad + 1.5)) return false;
  if (boxes.some((bx) => Math.hypot(bx.x - x, bx.z - z) < Math.max(bx.hw, bx.hd) + rad + 1.5)) return false;
  return true;
}
// Banyak rumah digabung menjadi beberapa bentuk saja (satu per bahan) supaya ringan digambar
const baked = new Map();
function bake(group) {
  group.updateMatrixWorld(true);
  group.traverse((o) => {
    if (!o.isMesh) return;
    const geo = o.geometry.clone();
    geo.applyMatrix4(o.matrixWorld);
    if (!baked.has(o.material)) baked.set(o.material, []);
    baked.get(o.material).push(geo);
  });
}
// Kota sekitar: tungku, pengirikan, pemeras zaitun, kandang, pagar ladang, dan bangunan khas (sebelum rumah dibangun)
if (DESA) lifeReserved = buildDesaLife(DESA, { THREE, scene, colliders, addBox, addLine, surf, solid, boxGeo, worldUV, mat, label, prop, groundHeight, freeSpot, rand, mergeGeometries, lightMode });
(function town() {
  const want = DESA ? Math.round(DESA.houses.n * (lightMode ? 0.65 : 1)) : (lightMode ? 70 : 130);
  let placed = 0;
  // Kota sekitar: beberapa kelompok rumah keluarga besar yang mengelilingi satu halaman bersama berlantai batu,
  // dengan tungku roti di sudutnya (tiga rumah menghadap ke halaman, sisi keempat terbuka sebagai jalan masuk)
  const groups = DESA && DESA.life ? Math.round(DESA.life.courtyards * (lightMode ? 0.6 : 1)) : 0;
  for (let k = 0, tries = 0; k < groups && tries < 600; tries++) {
    const x = DESA.map.x0 + rand() * DESA.map.w, z = DESA.map.z0 + rand() * DESA.map.h;
    if (!insideWall(x, z) || !freeSpot(x, z, 11)) continue;
    const half = 4.2; // setengah lebar halaman
    const hs = [[x - 9, z - 9], [x + 9, z - 9], [x + 9, z + 9], [x - 9, z + 9], [x, z]].map(([px, pz]) => groundHeight(px, pz));
    if (Math.max(...hs) - Math.min(...hs) > 1.8) continue;
    const y0 = hs[4], rot = rand() * Math.PI * 2, c = Math.cos(rot), sn = Math.sin(rot);
    const toWorld = (lx, lz) => [x + lx * c + lz * sn, z - lx * sn + lz * c];
    const court = solid(boxGeo(half * 2 + 0.6, 1.2, half * 2 + 0.6, 2), surf('jalan', [1.05, 1.02, 0.96]), x, y0 - 0.5, z);
    court.rotation.y = rot; court.receiveShadow = true; scene.add(court);
    const stone = rand() < DESA.houses.stone;
    // Rumah di belakang (menghadap +z lokal), kiri, dan kanan; semuanya menghadap halaman
    [[0, -1, 0], [-1, 0, Math.PI / 2], [1, 0, -Math.PI / 2]].forEach(([sx, sz, turn], i) => {
      const w = 5.4 + rand() * 1.6, d = 4.2 + rand() * 0.8, h = 3.4 + rand() * 1.8;
      const off = half + d / 2 + 0.1;
      const [hx, hz] = toWorld(sx * off, sz * off);
      const g = new THREE.Group();
      const look = stone ? stoneLook(rand()) : wallLook(rand());
      houseShell(g, w, h, d, { look, shape: i === 0 ? 'loteng' : 'blok', windows: [w / 4], door: -w / 5, winSize: 0.55 });
      g.add(solid(boxGeo(w, 4, d, 2.2), look.wall, 0, -2, 0));
      g.position.set(hx, y0, hz); g.rotation.y = rot + turn;
      bake(g);
      addBox(hx, hz, w / 2 + 0.2, d / 2 + 0.2, rot + turn);
    });
    // Tungku roti di sudut halaman dan tempayan air
    const [ox, oz] = toWorld(half - 1.1, -half + 1.1);
    const dome = solid(new THREE.SphereGeometry(0.8, 14, 9, 0, Math.PI * 2, 0, Math.PI / 2), surf('lumpur', [0.95, 0.8, 0.66]), ox, y0 - 0.05, oz);
    dome.scale.y = 1.1; dome.castShadow = true; scene.add(dome);
    colliders.push({ x: ox, z: oz, r: 0.9 });
    const [jx, jz] = toWorld(-half + 1, -half + 1);
    prop('tempayan', 0.85, jx, jz, rand() * 6);
    colliders.push({ x: jx, z: jz, r: 0.45 });
    lifeReserved.push({ x, z, r: half + 1 });
    k++;
  }
  for (let tries = 0; tries < 4000 && placed < want; tries++) {
    const x = DESA ? DESA.map.x0 + rand() * DESA.map.w : -112 + rand() * 205, z = DESA ? DESA.map.z0 + rand() * DESA.map.h : -142 + rand() * 278;
    if (DESA && !insideWall(x, z)) continue;
    // Kota Atas: rumah batu kapur lebih besar dan bertingkat; kawasan lain: rumah rakyat (tanah liat atau batu sederhana).
    // Kota sekitar: sebagian kecil rumah batu (orang berada), sisanya rumah tanah liat
    const atas = YER ? upperCity(x, z) : rand() < DESA.houses.stone;
    const w = atas ? 6.5 + rand() * 3 : 4.5 + rand() * 3, d = atas ? 5.5 + rand() * 2.5 : 4 + rand() * 3;
    const h = atas ? 5.6 + rand() * 1.6 : 3.2 + rand() * 2.6;
    const shape = atas ? STONE_SHAPES[Math.floor(rand() * STONE_SHAPES.length)]
      : (rand() < 0.05 ? 'kubah' : HOUSE_SHAPES[Math.floor(rand() * HOUSE_SHAPES.length)]);
    const elW = 2.6 + rand() * 1.4;
    const court = shape === 'halaman' ? 4 + rand() * 1.5 : 0;
    const rad = Math.hypot(w + (shape === 'el' ? elW * 2 : 0), d + court * 2) / 2;
    if (!freeSpot(x, z, rad)) continue;
    const rot = rand() * Math.PI * 2;
    const c = Math.cos(rot), sn = Math.sin(rot);
    const corners = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2 + court], [-w / 2, d / 2 + court]].map(([lx, lz]) => groundHeight(x + lx * c + lz * sn, z - lx * sn + lz * c));
    const lo = Math.min(...corners), hi = Math.max(...corners);
    if (hi - lo > 2.5) continue; // terlalu curam
    const g = new THREE.Group();
    const look = atas ? stoneLook(rand()) : wallLook(rand());
    // Pintu di salah satu sisi, jendela di sisi lain (rumah lebar mendapat dua jendela)
    const doorX = (rand() < 0.5 ? -1 : 1) * w / 4;
    const windows = w > 5.6 ? [-doorX * 0.4 - Math.sign(doorX) * 0.6, -doorX * 1.25].sort((a, b) => a - b) : [-doorX];
    houseShell(g, w, h, d, { look, shape, elW, court, windows, door: shape === 'menara' ? 0 : doorX, winSize: 0.5 + rand() * 0.2 });
    g.add(solid(boxGeo(w, 4, d, 2.2), look.wall, 0, -2, 0)); // fondasi di lereng
    if (court) g.add(solid(boxGeo(w, 4, court, 2.2), look.wall, 0, -2, d / 2 + court / 2));
    if (shape === 'el') g.add(solid(boxGeo(elW, 4, d * 0.7, 2.2), look.wall, w / 2 + elW / 2 - 0.15, -2, -d * 0.15));
    g.position.set(x, hi, z);
    g.rotation.y = rot;
    bake(g);
    addBox(x, z, w / 2 + 0.2, d / 2 + 0.2, rot);
    if (shape === 'el') { const ox = w / 2 + elW / 2 - 0.15, oz = -d * 0.15; addBox(x + ox * c + oz * sn, z - ox * sn + oz * c, elW / 2 + 0.2, d * 0.35 + 0.2, rot); }
    if (court) { const oz = d / 2 + court / 2; addBox(x + oz * sn, z + oz * c, w / 2 + 0.2, court / 2 + 0.2, rot); }
    placed++;
  }
  baked.forEach((list, material) => {
    const m = new THREE.Mesh(mergeGeometries(list), material);
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m); solids.push(m);
  });
})();

// ---------- Pohon zaitun, pohon kurma, dan batu ----------
const olives = [], palms = [];
// Beberapa pohon di dalam kota
for (let i = 0; i < 600 && olives.length < (DESA ? (lightMode ? 4 : 8) : (lightMode ? 16 : 30)); i++) {
  const x = -110 + rand() * 200, z = -140 + rand() * 275;
  if (freeSpot(x, z, 1.4)) { olives.push({ x, z, s: 0.8 + rand() * 0.4, r: rand() * 6 }); colliders.push({ x, z, r: 0.6 }); }
}
// Taman Getsemani ("pemerasan minyak"): kebun zaitun bertembok batu rendah di kaki Bukit Zaitun (Matius 26:36; Yohanes 18:1)
// Tanahnya teras landai (lihat FLATS di kota-tempat.js). Tembok berlubang di tempat jalan setapak masuk dan keluar.
const PRAYER_ROCK = { x: GETHSEMANE.x - 5, z: GETHSEMANE.z + 7 }; // batu tempat berdoa, "kira-kira sepelempar batu jauhnya" (Lukas 22:41)
if (YER) (() => {
  const { x0, x1, z0, z1 } = GARDEN;
  const edges = [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]];
  const path = PATHS.timur, pieces = [];
  edges.forEach(([ax, az, bx, bz]) => {
    const len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len;
    // Titik potong jalan setapak dengan sisi tembok ini = celah selebar 3,6 m
    const gaps = [];
    for (let i = 1; i < path.length; i++) {
      const [px, pz] = path[i - 1], [qx, qz] = path[i];
      const den = (qx - px) * uz - (qz - pz) * ux;
      if (Math.abs(den) < 1e-6) continue;
      const t = ((ax - px) * uz - (az - pz) * ux) / den, s = ((ax - px) * (qz - pz) - (az - pz) * (qx - px)) / den;
      if (t >= 0 && t <= 1 && s >= 0 && s <= len) gaps.push(s);
    }
    let runStart = null;
    for (let s = 0; s < len - 0.01; s += 1) {
      const mid = s + 0.5, open = gaps.some((gp) => Math.abs(gp - mid) < 1.8);
      if (!open) {
        const cx = ax + ux * mid, cz = az + uz * mid, cy = groundHeight(cx, cz);
        const geo = boxGeo(Math.abs(ux) > 0.5 ? 1.02 : 0.5, 1.15, Math.abs(ux) > 0.5 ? 0.5 : 1.02, 1.5);
        geo.translate(cx, cy + 0.33, cz); pieces.push(geo);
        if (runStart === null) runStart = s;
      }
      if ((open || s + 1 >= len - 0.01) && runStart !== null) {
        const end = open ? s : len;
        addLine(ax + ux * runStart, az + uz * runStart, ax + ux * end, az + uz * end, 0.3);
        runStart = null;
      }
    }
  });
  const wall = new THREE.Mesh(mergeGeometries(pieces), surf('tembok'));
  wall.castShadow = wall.receiveShadow = true;
  scene.add(wall);
  // Batu doa: batu besar pipih dengan dua batu kecil di sampingnya, papan nama, dan titik "Baca" di depannya
  const rockY = groundHeight(PRAYER_ROCK.x, PRAYER_ROCK.z);
  [[0, 0, 1.25, 2.1, 0.8, 1.6, 0.6], [1.9, 0.9, 0.55, 0.9, 0.55, 0.8, 1.7], [-1.7, -1.0, 0.45, 0.8, 0.45, 0.7, 2.6]].forEach(([dx, dz, y, sx, sy, sz, rot]) => {
    const rock = solid(new THREE.DodecahedronGeometry(1, 0), surf('batu-bait'), PRAYER_ROCK.x + dx, rockY + y * 0.5, PRAYER_ROCK.z + dz);
    rock.scale.set(sx, sy, sz); rock.rotation.y = rot;
    scene.add(rock);
  });
  colliders.push({ x: PRAYER_ROCK.x, z: PRAYER_ROCK.z, r: 1.9 });
  const rockSign = label(['BATU', 'Doa'], { bg: 'rgba(22,163,74,0.88)', sub: '#FFFFFF' });
  rockSign.position.set(PRAYER_ROCK.x, rockY + 3.6, PRAYER_ROCK.z); rockSign.scale.multiplyScalar(0.6); scene.add(rockSign);
  const toCenter = Math.atan2(GETHSEMANE.x - PRAYER_ROCK.x, GETHSEMANE.z - PRAYER_ROCK.z);
  doors.push({ x: PRAYER_ROCK.x + Math.sin(toCenter) * 2.9, z: PRAYER_ROCK.z + Math.cos(toCenter) * 2.9, yaw: toCenter, place: { kind: 'BATU', title: 'Batu Doa' }, region: 'Taman Getsemani', inner: true });
  // Pohon zaitun ditanam berbaris di dalam taman (tidak di jalan setapak dan di dekat batu)
  for (let x = x0 + 2.5; x < x1 - 1.5; x += lightMode ? 5 : 4) {
    for (let z = z0 + 2.5; z < z1 - 1.5; z += lightMode ? 5 : 4) {
      const tx = x + (rand() - 0.5) * 0.8, tz = z + (rand() - 0.5) * 0.8;
      if (nearRoad(tx, tz, 1.4) || Math.hypot(tx - PRAYER_ROCK.x, tz - PRAYER_ROCK.z) < 3.2) continue;
      olives.push({ x: tx, z: tz, s: 0.85 + rand() * 0.4, r: rand() * 6 });
      colliders.push({ x: tx, z: tz, r: 0.6 });
    }
  }
})();
// Kebun zaitun di lereng Bukit Zaitun
for (let i = 0, n = 0; YER && i < 900 && n < (lightMode ? 35 : 75); i++) {
  const x = 118 + rand() * 90, z = -150 + rand() * 230;
  if (inGarden(x, z, 2.5) || !freeSpot(x, z, 1.2, false)) continue;
  olives.push({ x, z, s: 0.8 + rand() * 0.5, r: rand() * 6 }); n++;
  if (Math.hypot(x, z) < WORLD + 2) colliders.push({ x, z, r: 0.6 });
}
// Pohon di padang dan lereng lain di luar tembok
for (let i = 0, n = 0; YER && i < 900 && n < (lightMode ? 30 : 70); i++) {
  const a = rand() * Math.PI * 2, dist = 120 + rand() * 120;
  const x = Math.cos(a) * dist, z = Math.sin(a) * dist;
  if (x > 100 || !freeSpot(x, z, 1.2, null) || insideWall(x, z)) continue;
  olives.push({ x, z, s: 0.7 + rand() * 0.4, r: rand() * 6 }); n++;
  if (Math.hypot(x, z) < WORLD + 2) colliders.push({ x, z, r: 0.6 });
}
// Kota sekitar: kebun zaitun di lereng (persegi [x0, z0, x1, z1, jumlah]) dan pohon kurma (Yerikho: kebun kurma di ladang oasis)
if (DESA) {
  DESA.trees.olives.forEach(([ax, az, bx, bz, n]) => {
    for (let i = 0, k = 0; i < n * 12 && k < Math.round(n * (lightMode ? 0.5 : 1)); i++) {
      const x = ax + rand() * (bx - ax), z = az + rand() * (bz - az);
      if (!freeSpot(x, z, 1.2, null)) continue;
      olives.push({ x, z, s: 0.75 + rand() * 0.45, r: rand() * 6 }); k++;
      colliders.push({ x, z, r: 0.6 });
    }
  });
  if (DESA.trees.palms === 'banyak') {
    for (let i = 0, k = 0; i < 2500 && k < (lightMode ? 45 : 110); i++) {
      const x = DESA.map.x0 + rand() * DESA.map.w, z = DESA.map.z0 + rand() * DESA.map.h;
      if ((DESA.garden(x, z) < 0.5 && !(insideWall(x, z) && rand() < 0.12)) || !freeSpot(x, z, 1.1, null)) continue;
      palms.push({ x, z, s: 0.8 + rand() * 0.45, r: rand() * 6 }); k++;
      colliders.push({ x, z, r: 0.5 });
    }
  } else DESA.trees.palms.forEach(([x, z]) => { palms.push({ x, z, s: 0.9 + rand() * 0.2, r: rand() * 6 }); colliders.push({ x, z, r: 0.5 }); });
}
// Pohon kurma di sekitar kolam, pasar, dan taman Kota Atas
if (YER) [[REGIONS[0].x - 5, REGIONS[0].z + 6], [REGIONS[0].x + 5, REGIONS[0].z - 6], [SILOAM.x + 7, SILOAM.z + 3], [SILOAM.x - 6, SILOAM.z - 5],
  [REGIONS[3].x + 4, REGIONS[3].z - 3], [REGIONS[3].x - 4, REGIONS[3].z + 4], [REGIONS[2].x + 3, REGIONS[2].z + 3], [PLAZA.x - 6, PLAZA.z + 14], [PLAZA.x + 6, PLAZA.z + 14]].forEach(([x, z]) => {
  palms.push({ x, z, s: 0.85 + rand() * 0.3, r: rand() * 6 }); colliders.push({ x, z, r: 0.5 });
});
const oliveTint = (m) => { m.color = new THREE.Color(/Leaves/.test(m.name) ? 0xC2CDA0 : 0xA8977E); m.alphaTest = 0.4; m.transparent = false; return m; };
if (!scatter('zaitun', 4.6, olives, oliveTint)) {
  // Model gagal dimuat: pohon sederhana
  olives.forEach((p) => {
    const t = new THREE.Group();
    t.add(mesh(new THREE.CylinderGeometry(0.25, 0.35, 1.8, 7), C.trunk, 0, 0.9, 0));
    t.add(mesh(new THREE.IcosahedronGeometry(1.6, 0), 0x8E9A6A, 0, 2.5, 0));
    t.position.set(p.x, heightAt(p.x, p.z), p.z); scene.add(t);
  });
}
scatter('kurma', 7, palms);
// Batu-batu di padang luar kota
for (let i = 0; i < 60; i++) {
  const a = rand() * Math.PI * 2, dist = 110 + rand() * 90, x = Math.cos(a) * dist, z = Math.sin(a) * dist;
  if (insideWall(x, z) || nearRoad(x, z, 1.5)) continue;
  const rock = solid(worldUV(new THREE.DodecahedronGeometry(0.5 + rand() * 0.9, 0), 1.5), surf('tembok', 0xD8CDB5), x, groundHeight(x, z) + 0.2, z);
  rock.rotation.set(rand(), rand(), rand()); scene.add(rock);
}

// ---------- Tokoh berpakaian zaman Alkitab ----------
// Model, pakaian, dan animasi tokoh ada di public/js/kota-tokoh.js (dipakai juga Menara Pantau).
function makePerson(opts) {
  const person = buildPerson(models[opts.model || 'pria'], opts, (name, tagBg, height) => {
    const tag = label(['', name], { bg: tagBg, width: 360 });
    tag.scale.set(1.5, 0.66, 1); tag.position.y = height + 0.45;
    signs.splice(signs.indexOf(tag), 1); // nama tokoh selalu tampil
    return tag;
  });
  return person || makeSimpleAvatar(opts.tunic ?? C.linen, opts.sash ?? C.brown, opts.name ?? null, opts.tagBg ?? 'rgba(18,24,88,0.75)');
}
// Cadangan jika model tokoh gagal dimuat: tokoh kapsul sederhana
function makeSimpleAvatar(bodyColor, scarfColor, name, tagBg) {
  const g = new THREE.Group();
  const b = mesh(new THREE.CapsuleGeometry(0.4, 0.8, 4, 10), bodyColor, 0, 0.85, 0);
  const h = mesh(new THREE.SphereGeometry(0.33, 16, 12), C.skin, 0, 1.6, 0);
  const sc = mesh(new THREE.TorusGeometry(0.3, 0.09, 6, 14), scarfColor, 0, 1.3, 0);
  sc.rotation.x = Math.PI / 2;
  g.add(b, h, sc);
  const person = { group: g, height: 1.75, play() {}, update() {} };
  if (name !== null) {
    const tag = label(['', name], { bg: tagBg, width: 360 });
    tag.scale.set(1.5, 0.66, 1); tag.position.y = 2.2; g.add(tag);
    signs.splice(signs.indexOf(tag), 1);
    person.tag = tag;
  }
  return person;
}
// Gerak tokoh dari kecepatan (meter/detik): diam, jalan, atau lari
function animatePerson(p, speed, inAir) {
  if (inAir) p.play('jump');
  else if (speed < 0.15) p.play('idle');
  else if (speed < 3) p.play('walk', Math.max(0.6, speed / 1.5));
  else p.play('run', Math.min(1.6, speed / 6));
}

const me = makePerson({ model: 'pria', tunic: C.linen, sash: C.accent, headCloth: C.white, skin: SKINS[0], name: data.playerName });
const player = me.group;
scene.add(player);

// ---------- Penduduk kota dan hewan (hiasan) ----------
// Warga berjalan bolak-balik di jalan, pedagang dan imam berdiri, gembala menjaga domba di luar tembok.
// Warga yang punya `talk` bisa diajak bicara (teks di public/js/kota-warga.js).
const npcs = [];
function addWalker(person, rawPath, speed = 1.3, follower = null, talk = null) {
  const path = rawPath.filter((p, i) => !i || Math.hypot(p[0] - rawPath[i - 1][0], p[1] - rawPath[i - 1][1]) > 0.01); // buang titik ganda
  person.group.position.set(path[0][0], heightAt(path[0][0], path[0][1]), path[0][1]);
  scene.add(person.group);
  const lens = path.map((p, i) => (i ? Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) : 0));
  const total = lens.reduce((a, b) => a + b, 0);
  npcs.push({ person, path, lens, total, dist: rand() * total, dir: 1, speed, pause: 0, follower, talk, talking: false });
}
function pointAt(n, dist) {
  let d = dist;
  for (let i = 1; i < n.path.length; i++) {
    if (d <= n.lens[i] || i === n.path.length - 1) {
      const t = Math.min(1, d / n.lens[i]), a = n.path[i - 1], b = n.path[i];
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[0] - a[0], b[1] - a[1])];
    }
    d -= n.lens[i];
  }
  return [n.path[0][0], n.path[0][1], 0];
}
function addStander(person, x, z, heading, talk = null) {
  person.group.position.set(x, heightAt(x, z), z); person.group.rotation.y = heading;
  scene.add(person.group); npcs.push({ person, still: true, heading, talk, talking: false });
}
// Asaf, pejabat rumah ibadat, berdiri di balik meja dekat pintu Rumah Ibadat (diajak bicara lewat meja)
if (YER) {
  const c = Math.cos(IB.rot), s = Math.sin(IB.rot);
  addStander(makePerson({ model: 'pria', tunic: C.linen, sash: C.indigo, headCloth: C.white, skin: SKINS[2], name: 'Asaf' }), IB_SPOT.asaf[0], IB_SPOT.asaf[1], Math.atan2(-c, s));
}
// Penjaga Gerbang (Quiz, cap di surat jalan) di sisi dalam keempat gerbang; logikanya di kota-gerbang.js
const gerbang = !YER ? STUB : createGatekeepers({ THREE, scene, makePerson, addStander, colliders, loggedIn: !!data.loggedIn, toast,
  look: { tunic: C.madder, sash: C.brown, headCloth: C.wool, skin: SKINS[1], shaft: C.trunk, tip: C.wool } });
if (YER) doors.push(...gerbang.doors);
// Arena Duel (Quiz satu lawan satu) di Pasar Kota, dekat tempat pemain muncul; logikanya di kota-duel.js
const duel = !YER ? STUB : createDuelArena({ THREE, scene, makePerson, addStander, colliders, label, heightAt, loggedIn: !!data.loggedIn, toast,
  x: PLAZA.x + 4, z: PLAZA.z + 10.5, look: { tunic: C.indigo, sash: C.accent, headCloth: C.white, skin: SKINS[0] } });
if (YER) doors.push(duel.door);
// Lingkaran Ahli Taurat (TTS) di serambi tenggara pelataran Bait Allah; logikanya di kota-alim.js.
// Di kota sekitar: lingkaran diskusi warga dengan paket TTS kota itu (data.desaPaket.tts, kosong = masih ditinjau Pakar).
const desaPaket = data.desaPaket || { quiz: [], tts: [] };
const alim = !YER && !DESA ? STUB : createScholarCircle({ THREE, scene, heightAt, makePerson, addStander, colliders, solids, addBox, label, toast, loggedIn: !!data.loggedIn,
  stoneMat: surf(YER ? 'batu-bait' : 'tembok'), woodMat: surf('kayu'),
  town: DESA ? { ...DESA.games.diskusi, spot: { x: DESA.games.diskusi.x, z: DESA.games.diskusi.z, r: 3.6 }, name: DESA.name, region: DESA.name, kembali: '/kota/' + DESA.key, paket: desaPaket.tts } : null,
  look: (x, z) => { state.yaw = Math.atan2(state.x - x, state.z - z); } });
doors.push(...alim.doors);
// Rumah Belajar (Quiz tentang kisah kota ini) di kota sekitar; logikanya di kota-desa-kuis.js
const belajar = !DESA ? STUB : createRumahBelajar({ THREE, scene, groundHeight, makePerson, addStander, colliders, solids, addBox, label, toast, loggedIn: !!data.loggedIn,
  houseShell, stoneLook, solid, boxGeo, surf, spot: DESA.games.belajar, plaza: CENTER, desa: DESA, paket: desaPaket.quiz,
  look: (x, z) => { state.yaw = Math.atan2(state.x - x, state.z - z); } });
if (DESA) doors.push(belajar.door);
// Acara Mingguan: titik gedung acara menurut kunci gedung (src/utils/tempatPaket.ts); dibaca setiap frame karena pintu Tembok bisa berpindah
const tanggaDoor = doors.find((d) => d.place.kind === 'TANGGA');
const pintuAlim = () => alim.doors.filter((d) => d.place.kind !== 'AHLI');
const acara = createAcara({ THREE, scene, label, heightAt, mapKey: MAP_KEY, mapNames: MAP_NAMES, loggedIn: !!data.loggedIn, waktuServer: data.waktuServer,
  spots: {
    'penjaga-gerbang': () => gerbang.doors, 'menara-pantau': () => [tanggaDoor], 'arena-duel': () => [duel.door],
    'ahli-taurat': pintuAlim, 'diskusi-warga': pintuAlim, 'tembok-nehemia': () => [tembok.door], 'gulungan-rusak': () => [lantai.door],
    'rumah-belajar': () => [belajar.door],
  } });
// Para penyalin di Rumah Penyalin: empat orang di meja tulis dan kepala penyalin di mejanya (letak dari scribeHall)
SCRIBE_SPOTS.forEach((sp, i) => {
  const look = { model: 'pria', tunic: sp.head ? C.white : C.linen, sash: sp.head ? C.indigo : [C.brown, C.olive, C.madder, C.indigo][i % 4],
    headCloth: sp.head ? C.indigo : [C.white, C.wool, C.linen, C.white][i % 4], skin: SKINS[(i + 1) % SKINS.length] };
  addStander(makePerson(look), sp.x, sp.z, sp.heading);
  colliders.push({ x: sp.x, z: sp.z, r: 0.4 });
});
const npcLook = (i, model) => ({ model, tunic: TUNICS[i % TUNICS.length], sash: [C.brown, C.madder, C.indigo, C.olive][i % 4], headCloth: [C.linen, C.white, C.wool, C.indigo][(i + 1) % 4], skin: SKINS[i % SKINS.length] });
if (YER && (models.pria || models.wanita)) {
  // Jalur jalan warga (urutan sama dengan WALKERS di kota-warga.js), mengikuti jalan batu
  const rev = (pts) => [...pts].reverse();
  const walkers = [
    [...PATHS.domba.slice(0, 3), ...PATHS.betesda.slice(1)],                 // Natan: ke Kolam Betesda
    PATHS.domba,                                                             // Rut: ke Pasar Domba
    [...PATHS.daud.slice(0, 4), ...PATHS.siloam.slice(1)],                   // Yonatan: ke Kota Daud dan Kolam Siloam
    PATHS.atas,                                                              // Tobia: ke Kota Atas
    [...PATHS.baitBarat, ...PATHS.timur.slice(1, 5)],                        // Salome: lewat Gerbang Timur ke Getsemani
    PATHS.lembah.slice(0, 4),                                                // Asyer: dari Gerbang Lembah ke pasar
    PATHS.air.slice(0, 4),                                                   // Eliab: penjaga Gerbang Air
    [...PATHS.baitBarat.slice(0, 4), [33, -30], [33, -62]],                                         // Debora: ke Bait Allah
    [...rev(PATHS.siloam), ...rev(PATHS.daud.slice(2, 4)), ...PATHS.baitSelatan.slice(1)], // Yakin: naik dari Siloam ke Bait Allah
    [...rev(PATHS.atas), ...PATHS.daud.slice(1)]                             // Lewi: dari Kota Atas lewat pasar ke Kota Daud
  ].slice(0, lightMode ? 5 : 10);
  walkers.forEach((path, i) => {
    const model = i % 3 === 1 ? 'wanita' : 'pria';
    const pts = path.map(([x, z]) => [x + (i % 2 ? 1.1 : -1.1), z + (i % 2 ? -1.1 : 1.1)]); // berjalan di sisi jalan
    const person = makePerson(npcLook(i, model));
    // Perempuan membawa kendi di atas kepala
    if (model === 'wanita') { const jar = prop('kendi', 0.42, 0, 0, 0); if (jar) { scene.remove(jar); jar.position.y = person.height + 0.08; person.group.add(jar); } }
    // Satu warga menuntun keledai dari Gerbang Lembah
    let follower = null;
    if (i === 5 && models.keledai) {
      const info = fitModel('keledai', 1.35);
      const donkey = SkeletonUtils.clone(info.g.scene);
      donkey.scale.setScalar(info.scale); donkey.position.set(-info.center.x * info.scale, -info.minY * info.scale, -info.center.z * info.scale);
      donkey.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
      const holder = new THREE.Group(); holder.add(donkey); scene.add(holder);
      const mixer = new THREE.AnimationMixer(donkey);
      const clip = info.g.animations.find((a) => /\|Walk$/.test(a.name)) || info.g.animations.find((a) => /Walk/.test(a.name));
      if (clip) mixer.clipAction(clip).play();
      follower = { holder, mixer };
    }
    addWalker(person, pts, 1.1 + (i % 3) * 0.2, follower, WALKERS[i] || null);
  });
  // Pedagang di lapak pasar
  STALLS.slice(0, lightMode ? 2 : 4).forEach(([x, z, r], i) => {
    addStander(makePerson(npcLook(i + 3, i % 2 ? 'wanita' : 'pria')), x - Math.sin(r) * 1.2, z - Math.cos(r) * 1.2, r, MERCHANTS[i] || null);
  });
  // Imam berjubah putih di dekat mezbah, di pelataran Bait Allah
  [[ALTAR.x + 3.5, ALTAR.z - 3], [ALTAR.x + 3.5, ALTAR.z + 3]].slice(0, lightMode ? 1 : 2).forEach(([x, z], i) => {
    addStander(makePerson({ model: 'pria', tunic: C.white, sash: C.indigo, headCloth: C.white, skin: SKINS[1] }), x, z, Math.PI / 2, PRIESTS[i] || null);
  });
  // Gembala di Padang Gembala, di luar Gerbang Lembah
  addStander(makePerson({ model: 'pria', tunic: C.wool, sash: C.brown, headCloth: C.linen, skin: SKINS[3] }), PASTURE.x + 6, PASTURE.z + 2, -0.8, SHEPHERD);
}
// Domba merumput di padang dan di kandang Pasar Domba
// Kota sekitar: tokoh kisah berdiri di dekat tempatnya, warga berjalan di jalan desa; semuanya bisa diajak bicara
if (DESA && (models.pria || models.wanita)) {
  DESA.people.forEach((p, i) => {
    const look = { ...npcLook(i + 2, p.model || 'pria'), name: p.name };
    addStander(makePerson(look), p.x, p.z, p.heading, { name: p.name, role: p.role, lines: p.lines, ref: p.ref });
    colliders.push({ x: p.x, z: p.z, r: 0.4 });
  });
  DESA.walkers.forEach((w, i) => {
    const model = w.model || 'pria';
    const person = makePerson(npcLook(i + 5, model));
    if (model === 'wanita') { const jar = prop('kendi', 0.42, 0, 0, 0); if (jar) { scene.remove(jar); jar.position.y = person.height + 0.08; person.group.add(jar); } }
    addWalker(person, w.path, 1.15 + (i % 3) * 0.15, null, { name: w.name, role: w.role, lines: w.lines, ref: w.ref });
  });
  // Beberapa warga lain berjalan di jalan desa (tanpa percakapan)
  Object.values(DESA.paths).slice(0, lightMode ? 1 : 3).forEach((path, i) => {
    const pts = path.map(([x, z]) => [x + (i % 2 ? 1 : -1), z + (i % 2 ? -1 : 1)]);
    addWalker(makePerson(npcLook(i + 9, i % 2 ? 'wanita' : 'pria')), pts, 1.0 + i * 0.15);
  });
}
const sheepSpots = !YER ? [] : [[3, -2], [-2, -4], [1, 3], [5, 2], [-4, 1], [7, -3]].map(([x, z]) => [PASTURE.x + x + 3, PASTURE.z + z + 6])
  .concat([[-1, -1], [1.5, 1], [-1.5, 1.5]].map(([x, z]) => [PEN.x + x, PEN.z + z])).slice(0, lightMode ? 6 : 9);
sheepSpots.forEach(([x, z], i) => {
  const s = prop('domba', 0.8, x, z, rand() * 6);
  if (s) { s.traverse((o) => { if (o.isSkinnedMesh) o.frustumCulled = false; }); if (i < 6) colliders.push({ x, z, r: 0.5 }); }
});
function turnTo(group, target, dt) {
  let diff = target - group.rotation.y;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  group.rotation.y += diff * Math.min(1, dt * 6);
}
function updateNpcs(dt) {
  npcs.forEach((n) => {
    const g = n.person.group;
    if (n.talking) {
      turnTo(g, Math.atan2(state.x - g.position.x, state.z - g.position.z), dt);
      n.person.play('idle'); n.person.update(dt);
      if (n.follower) n.follower.mixer.update(0);
      return;
    }
    if (n.still) { turnTo(g, n.heading, dt); n.person.update(dt); return; }
    if (n.pause > 0) {
      n.pause -= dt; n.person.play('idle'); n.person.update(dt);
      if (n.follower) n.follower.mixer.update(0);
      return;
    }
    n.dist += n.dir * n.speed * dt;
    if (n.dist >= n.total || n.dist <= 0) { n.dist = Math.max(0, Math.min(n.total, n.dist)); n.dir *= -1; n.pause = 2 + rand() * 3; }
    const [x, z, h] = pointAt(n, n.dist);
    n.person.group.position.set(x, heightAt(x, z), z);
    let diff = (n.dir > 0 ? h : h + Math.PI) - n.person.group.rotation.y;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    n.person.group.rotation.y += diff * Math.min(1, dt * 6);
    n.person.play('walk', n.speed / 1.3); n.person.update(dt);
    if (n.follower) {
      const [fx, fz, fh] = pointAt(n, Math.max(0, Math.min(n.total, n.dist - n.dir * 2.2)));
      n.follower.holder.position.set(fx + 0.6, heightAt(fx + 0.6, fz + 0.6), fz + 0.6);
      n.follower.holder.rotation.y = n.dir > 0 ? fh : fh + Math.PI;
      n.follower.mixer.update(dt);
    }
  });
}

// state.y = tinggi lompatan di atas tanah (bukan tinggi mutlak); tanah dihitung dengan heightAt
const state = { x: CENTER.x, z: CENTER.z + 15, y: 0, level: 0, vy: 0, heading: Math.PI, yaw: 0, pitch: 0.42, dist: 10, region: null, door: null, npc: null, riding: false };
// Kembali ke posisi terakhir setelah keluar dari gedung (posisi dari peta lama, sebelum v2, diabaikan)
const MAP_VERSION = 2;
let savedHere = false; // posisi tersimpan di peta ini dipakai
try {
  const saved = JSON.parse(sessionStorage.getItem('kota-posisi') || 'null');
  if (saved && saved.v === MAP_VERSION && (saved.k || 'yerusalem') === MAP_KEY && !fromUrl) { Object.assign(state, { x: saved.x, z: saved.z, heading: saved.heading, yaw: saved.yaw, level: saved.level === 1 ? 1 : 0 }); savedHere = true; }
} catch (e) { /* abaikan */ }
// Baru tiba dari kota lain (?dari=betania): pemain muncul di ujung jalan dari kota itu, menghadap ke dalam kota.
// Kota sekitar tanpa posisi tersimpan: juga di ujung jalan pertama. Alamat dirapikan supaya muat ulang tidak memindahkan lagi.
{
  const arrive = DESA ? (savedHere ? null : desaSpawn(DESA, fromUrl)) : (fromUrl ? yerusalemSpawn(fromUrl) : null);
  if (arrive) Object.assign(state, { x: arrive[0], z: arrive[1], heading: arrive[2], yaw: arrive[2] + Math.PI, level: 0 });
  if (fromUrl) history.replaceState(null, '', location.pathname);
}
// Tautan tantangan duel (/duel/<id> -> /kota?duel=<id>) atau tombol "Ke Arena Duel" (?duel=baru): pemain diantar ke
// Arena Duel dan jendelanya langsung terbuka. Alamat dirapikan supaya memuat ulang halaman tidak membukanya lagi.
const duelParam = YER ? new URLSearchParams(location.search).get('duel') : null;
if (duelParam) {
  Object.assign(state, { x: duel.door.x, z: duel.door.z, yaw: duel.door.yaw, heading: duel.door.yaw + Math.PI, level: 0 });
  duel.open(/^[0-9a-f-]{36}$/i.test(duelParam) ? duelParam : null);
  history.replaceState(null, '', '/kota');
}
// Tombol "Lanjutkan di <gedung>" di halaman depan (/kota?ke=TEMBOK): pemain diantar ke pintu gedung itu.
// Jendela gedung tidak dibuka otomatis; pemain menekan Masuk sendiri. Hanya jenis gedung permainan yang diterima.
const keParam = new URLSearchParams(location.search).get('ke');
if (YER && !duelParam && keParam) {
  const keDoor = ['GERBANG', 'TANGGA', 'DUEL', 'TEMBOK', 'ALIM', 'LANTAI'].includes(keParam) && doors.find((d) => d.place.kind === keParam);
  if (keDoor) goToDoor(keDoor);
  history.replaceState(null, '', '/kota');
}
// Panduan pemain baru. Langkah terakhir bisa mengantar pemain ke Penjaga Gerbang Domba (ujian tingkat Mudah).
const panduan = createPanduan({
  loggedIn: !!data.loggedIn, selesai: !!data.panduanSelesai,
  onAntar: () => {
    const d = doors.find((x) => x.place.kind === 'GERBANG' && x.place.gate === 'DOMBA') || doors.find((x) => x.place.kind === 'GERBANG');
    if (d) goToDoor(d);
  },
});
state.px = state.x; state.pz = state.z; // posisi sebelumnya (untuk penghalang garis)

// ---------- Masukan (keyboard, joystick, geser kamera) ----------
const keys = {};
const input = { jx: 0, jz: 0, jump: false };
window.addEventListener('keydown', (e) => {
  if (e.target.closest && e.target.closest('input,textarea,select')) return;
  // Saat bicara dengan warga: E / Enter / Spasi = kalimat berikutnya, Esc = tutup
  if (talk.open) {
    if (e.target.closest && e.target.closest('#kota-talk button, #kota-talk a') && (e.code === 'Enter' || e.code === 'Space')) return; // tombol yang sedang dipilih menangani sendiri
    if (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); nextTalk(); return; }
    if (e.code === 'Escape') { closeTalk(); return; }
  }
  keys[e.code] = true;
  if (e.code === 'Space') { input.jump = true; e.preventDefault(); }
  if (e.code === 'KeyE' || e.code === 'Enter') enterDoor();
  if (e.code === 'KeyT') { e.preventDefault(); openChat(true); }
  if (e.code === 'KeyM') { e.preventDefault(); toggleMap(); }
  if (e.code === 'Escape' && cityMap.open) closeMap();
  if (e.code === 'Escape') { ui.ibadat.classList.add('hidden'); ui.tangga.classList.add('hidden'); ui.ask.classList.add('hidden'); ui.batu.classList.add('hidden'); kisahUi.panel.classList.add('hidden'); travelUi.panel.classList.add('hidden'); lantai.closeDialog(); tembok.closeDialog(); gerbang.closeDialog(); alim.closeDialog(); duel.closeDialog(); belajar.closeDialog(); }
  if (e.code.startsWith('Arrow')) e.preventDefault();
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

// Joystick HP (kiri bawah)
let joyId = null;
ui.joy.addEventListener('pointerdown', (e) => { joyId = e.pointerId; ui.joy.setPointerCapture(e.pointerId); moveJoy(e); });
ui.joy.addEventListener('pointermove', (e) => { if (e.pointerId === joyId) moveJoy(e); });
const endJoy = () => { joyId = null; input.jx = input.jz = 0; ui.knob.style.transform = 'translate(-50%, -50%)'; };
ui.joy.addEventListener('pointerup', endJoy); ui.joy.addEventListener('pointercancel', endJoy);
function moveJoy(e) {
  const r = ui.joy.getBoundingClientRect();
  let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
  const max = r.width / 2, len = Math.hypot(dx, dy);
  if (len > max) { dx = dx / len * max; dy = dy / len * max; }
  input.jx = dx / max; input.jz = dy / max;
  ui.knob.style.transform = 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px))';
}
ui.jump.addEventListener('pointerdown', (e) => { e.preventDefault(); input.jump = true; });

// Tekan + geser layar (mouse, touchpad, atau jari) untuk memutar kamera; dua jari di HP untuk zoom
const drags = new Map();
renderer.domElement.addEventListener('pointerdown', (e) => { drags.set(e.pointerId, { x: e.clientX, y: e.clientY }); renderer.domElement.setPointerCapture(e.pointerId); });
renderer.domElement.addEventListener('pointermove', (e) => {
  const p = drags.get(e.pointerId);
  if (!p) return;
  if (drags.size === 2) {
    const [a, b] = [...drags.values()];
    const before = Math.hypot(a.x - b.x, a.y - b.y);
    p.x = e.clientX; p.y = e.clientY;
    const after = Math.hypot(a.x - b.x, a.y - b.y);
    state.dist = Math.max(5, Math.min(18, state.dist - (after - before) * 0.03));
    return;
  }
  state.yaw -= (e.clientX - p.x) * 0.006;
  state.pitch = Math.max(0.12, Math.min(1.1, state.pitch + (e.clientY - p.y) * 0.004));
  p.x = e.clientX; p.y = e.clientY;
});
const endDrag = (e) => drags.delete(e.pointerId);
renderer.domElement.addEventListener('pointerup', endDrag);
renderer.domElement.addEventListener('pointercancel', endDrag);
// Roda mouse: zoom. Touchpad: geser dua jari ke kiri-kanan = putar kamera, ke atas-bawah = kamera naik/turun,
// cubit dua jari (browser mengirimnya sebagai roda + ctrlKey) = zoom
const zoomBy = (d) => { state.dist = Math.max(5, Math.min(18, state.dist + d)); };
let padUntil = 0; // sesaat setelah gerakan touchpad, anggap gerakan berikutnya juga touchpad (supaya tidak loncat-loncat)
function isTouchpad(e, now) {
  if (e.deltaMode !== 0) return false; // roda mouse di Firefox dihitung per baris
  let pad;
  if (e.deltaX !== 0) pad = true; // roda mouse biasa tidak bergeser ke samping
  else if (typeof e.wheelDeltaY === 'number' && e.wheelDeltaY !== 0) pad = e.wheelDeltaY === -3 * e.deltaY; // ciri touchpad di Chrome/Safari
  else pad = Math.abs(e.deltaY) < 50 && !Number.isInteger(e.deltaY);
  if (pad) padUntil = now + 250;
  return pad || now < padUntil;
}
renderer.domElement.addEventListener('wheel', (e) => {
  e.preventDefault(); // cegah zoom halaman dan geser-kembali (swipe back) browser
  const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1; // ubah baris/halaman ke piksel
  const dx = e.deltaX * unit, dy = e.deltaY * unit;
  if (e.ctrlKey) { zoomBy(dy * 0.05); return; }
  if (isTouchpad(e, performance.now())) {
    state.yaw += dx * 0.005;
    state.pitch = Math.max(0.12, Math.min(1.1, state.pitch - dy * 0.004));
  } else {
    state.yaw += dx * 0.005; // Shift + roda di beberapa mouse
    zoomBy(dy * 0.01);
  }
}, { passive: false });
// Safari (Mac) mengirim cubit touchpad sebagai gesture*, bukan roda
let gestureScale = 1;
renderer.domElement.addEventListener('gesturestart', (e) => { e.preventDefault(); gestureScale = e.scale || 1; });
renderer.domElement.addEventListener('gesturechange', (e) => { e.preventDefault(); const sc = e.scale || 1; zoomBy((gestureScale - sc) * 12); gestureScale = sc; });
renderer.domElement.addEventListener('gestureend', (e) => e.preventDefault());

// ---------- Masuk gedung ----------
// Hanya materi yang punya halaman sendiri; permainan dibuka sebagai jendela di dalam Kota (openDoor)
function placeUrl(place) {
  return place.kind === 'MATERI' ? '/materi/' + place.id : null;
}
function enterDoor() {
  if (lantai.dialogOpen() || tembok.dialogOpen() || gerbang.dialogOpen() || alim.dialogOpen() || duel.dialogOpen() || belajar.dialogOpen()) return; // jendela permainan sedang terbuka
  if (state.npc) { startTalk(state.npc); return; }
  if (state.door) openDoor(state.door);
}
// Membuka gedung lewat pintunya: dipakai saat berjalan ke pintu, dari Daftar Gedung, dan dari saran warga
function openDoor(door) {
  savePosition();
  if (door.place.kind === 'TANGGA') { openTangga(); return; }
  if (door.place.kind === 'IBADAT') { goInside(); return; }
  if (door.place.kind === 'RAK') { openIbadat(door.place.ib); return; }
  if (door.place.kind === 'MEJA') { openAsk(); return; }
  if (door.place.kind === 'BATU') { ui.batu.classList.remove('hidden'); return; }
  if (door.place.kind === 'ALIM' || door.place.kind === 'AHLI') { alim.open(door.place); return; }
  if (door.place.kind === 'LANTAI') { lantai.openBoard(); return; }
  if (door.place.kind === 'TEMBOK') { tembok.openBoard(); return; }
  if (door.place.kind === 'GERBANG') { gerbang.openGate(door.place); return; }
  if (door.place.kind === 'DUEL') { duel.open(); return; }
  if (door.place.kind === 'TANDAI') { lantai.mark(door); return; }
  if (door.place.kind === 'KISAH') { openKisah(door.place.kisah); return; }
  if (door.place.kind === 'BELAJAR') { belajar.open(); return; }
  if (door.place.kind === 'JALAN') { openTravel(door.place.to); return; }
  if (door.place.kind === 'KELEDAI') { setRiding(!state.riding); return; }
  const url = placeUrl(door.place);
  if (url) window.location.href = url;
}
// ---------- Tempat kisah (kota sekitar) ----------
const kisahUi = { panel: $('kota-kisah'), title: $('kota-kisah-title'), town: $('kota-kisah-town'), body: $('kota-kisah-body') };
function openKisah(k) {
  kisahUi.title.textContent = k.title;
  kisahUi.town.textContent = DESA ? DESA.name : '';
  kisahUi.body.textContent = '';
  k.text.forEach((t) => { const p = document.createElement('p'); p.textContent = t; kisahUi.body.appendChild(p); });
  const q = document.createElement('blockquote'); q.className = 'rounded-2xl bg-white/10 px-4 py-3 font-semibold'; q.textContent = k.quote;
  const ref = document.createElement('p'); ref.className = 'text-xs font-semibold text-highlight';
  const ic = document.createElement('i'); ic.className = 'bi bi-book-half mr-1';
  ref.append(ic, document.createTextNode(k.ref));
  kisahUi.body.append(q, ref);
  kisahUi.panel.classList.remove('hidden');
  $('kota-kisah-close').focus({ preventScroll: true });
}
$('kota-kisah-close').addEventListener('click', () => kisahUi.panel.classList.add('hidden'));

// ---------- Perjalanan ke kota lain (jalan kaki atau naik keledai) ----------
// Jarak antarkota diperpendek: perjalanan ditampilkan sebagai layar singkat, lalu peta kota tujuan dibuka.
const travelUi = { panel: $('kota-jalan'), title: $('kota-jalan-title'), sub: $('kota-jalan-sub'), text: $('kota-jalan-text'),
  kakiTime: $('kota-jalan-kaki-time'), keledaiTime: $('kota-jalan-keledai-time'), go: $('kota-pergi'), goTitle: $('kota-pergi-title'),
  goText: $('kota-pergi-text'), goIcon: $('kota-pergi-icon'), goBar: $('kota-pergi-bar') };
let travelTo = null;
function openTravel(to) {
  travelTo = to;
  const route = routeOf(MAP_KEY, to);
  travelUi.title.textContent = 'Perjalanan ke ' + MAP_NAMES[to];
  travelUi.sub.textContent = 'Kira-kira ' + String(route.km).replace('.', ',') + ' km';
  travelUi.text.textContent = 'Dari ' + MAP_NAMES[MAP_KEY] + ' ke ' + MAP_NAMES[to] + (route.via ? ', ' + route.via : '') + '. Pilih cara berangkat:';
  travelUi.kakiTime.textContent = 'Kira-kira ' + travelTime(route.km, 'kaki') + ' perjalanan';
  travelUi.keledaiTime.textContent = 'Lebih cepat, kira-kira ' + travelTime(route.km, 'keledai');
  travelUi.panel.classList.remove('hidden');
  $('kota-jalan-close').focus({ preventScroll: true });
}
function startTravel(mode) {
  if (!travelTo) return;
  const to = travelTo, route = routeOf(MAP_KEY, to);
  travelUi.panel.classList.add('hidden');
  sessionStorage.setItem('kota-keledai', mode === 'keledai' ? '1' : '0');
  sessionStorage.removeItem('kota-posisi'); // tiba di ujung jalan kota tujuan
  travelUi.goIcon.className = 'bi text-highlight text-5xl ' + (mode === 'keledai' ? 'bi-chevron-double-right' : 'bi-person-walking');
  travelUi.goTitle.textContent = (mode === 'keledai' ? 'Menunggang keledai ke ' : 'Berjalan kaki ke ') + MAP_NAMES[to] + '…';
  travelUi.goText.textContent = route.via ? 'Melewati ' + route.via.replace(/^lewat /, '') + '.' : '';
  travelUi.go.classList.remove('hidden');
  const ms = reduceMotion ? 500 : mode === 'keledai' ? 1800 : 3000;
  travelUi.goBar.style.transition = 'width ' + ms + 'ms linear';
  requestAnimationFrame(() => { travelUi.goBar.style.width = '100%'; });
  setTimeout(() => { location.href = (to === 'yerusalem' ? '/kota' : '/kota/' + to) + '?dari=' + MAP_KEY; }, ms + 150);
}
$('kota-jalan-close').addEventListener('click', () => travelUi.panel.classList.add('hidden'));
$('kota-jalan-kaki').addEventListener('click', () => startTravel('kaki'));
$('kota-jalan-keledai').addEventListener('click', () => startTravel('keledai'));
// Kembali ke halaman ini lewat tombol Back browser: layar perjalanan disembunyikan lagi
window.addEventListener('pageshow', () => { travelUi.go.classList.add('hidden'); travelUi.goBar.style.transition = 'none'; travelUi.goBar.style.width = '0'; });

// ---------- Keledai: naik dan turun ----------
// Keledai ikut di bawah pemain; pemain sedikit lebih tinggi dan berjalan lebih cepat. Tidak bisa melompat saat menunggang.
const ride = { holder: null, mixer: null, action: null };
function makeMount() {
  if (ride.holder) return true;
  if (!models.keledai) return false;
  const info = fitModel('keledai', 1.55);
  const donkey = SkeletonUtils.clone(info.g.scene);
  donkey.scale.setScalar(info.scale); donkey.position.set(-info.center.x * info.scale, -info.minY * info.scale, -info.center.z * info.scale);
  donkey.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  const holder = new THREE.Group(); holder.add(donkey); holder.visible = false; scene.add(holder);
  const mixer = new THREE.AnimationMixer(donkey);
  const clip = info.g.animations.find((a) => /\|Walk$/.test(a.name)) || info.g.animations.find((a) => /Walk/.test(a.name));
  if (clip) { ride.action = mixer.clipAction(clip); ride.action.play(); }
  Object.assign(ride, { holder, mixer });
  return true;
}
const RIDE_UP = 0.62; // tinggi pemain di atas punggung keledai
function setRiding(on, quiet = false) {
  if (on && !makeMount()) { toast('Keledai belum bisa dimuat. Coba lagi nanti.'); return; }
  state.riding = on;
  if (ride.holder) ride.holder.visible = on;
  if (RIDE_STAND.model) RIDE_STAND.model.visible = !on;
  sessionStorage.setItem('kota-keledai', on ? '1' : '0');
  $('kota-turun').classList.toggle('hidden', !on);
  state.door = undefined; // kartu Masuk diperbarui (Naik/Turun)
  if (!quiet) toast(on ? 'Kamu menunggang keledai. Jalanmu lebih cepat.' : 'Kamu turun dari keledai.');
}
$('kota-turun').addEventListener('click', () => setRiding(false));

function savePosition() {
  sessionStorage.setItem('kota-posisi', JSON.stringify({ v: MAP_VERSION, k: MAP_KEY, x: state.x, z: state.z, heading: state.heading, yaw: state.yaw, level: state.level }));
}
ui.enterBtn.addEventListener('click', enterDoor);

// Pilihan Quiz untuk Menara Pantau
// Pintu Menara Pantau: masuk ke menara (pilih tema/tingkat soal di lobi menara) atau gabung ruang teman dengan kode
function openTangga() {
  ui.tangga.classList.remove('hidden');
}
$('kota-tangga-close').addEventListener('click', () => ui.tangga.classList.add('hidden'));

// Rak gulungan kitab di Rumah Ibadat: satu gulungan = satu materi terbit
function openIbadat(place) {
  const list = $('kota-ibadat-list');
  list.textContent = '';
  if (!place.materials.length) {
    const p = document.createElement('p'); p.className = 'text-sm text-white/70';
    p.textContent = 'Belum ada gulungan di rak. Materi akan muncul di sini setelah disetujui Pakar dan Ketua Tim.';
    list.appendChild(p);
  }
  place.materials.forEach((m) => {
    const a = document.createElement('a');
    a.href = placeUrl(m);
    a.className = 'flex items-center gap-3 rounded-xl bg-white/10 hover:bg-white/20 px-4 py-3 transition-colors';
    a.addEventListener('click', savePosition);
    const icon = document.createElement('i');
    icon.className = 'shrink-0 text-lg bi ' + (isDone(m) ? 'bi-check-circle-fill text-success' : 'bi-book text-emas-muda');
    const text = document.createElement('div'); text.className = 'flex-1 min-w-0';
    const t = document.createElement('div'); t.className = 'font-bold truncate'; t.textContent = m.title;
    const s = document.createElement('div'); s.className = 'text-[11px] uppercase tracking-widest ' + (isDone(m) ? 'text-green-300' : 'text-white/60');
    s.textContent = progressText(m) || 'Gulungan kitab';
    text.append(t, s);
    a.append(icon, text);
    list.appendChild(a);
  });
  ui.ibadat.classList.remove('hidden');
  $('kota-ibadat-close').focus({ preventScroll: true });
}
$('kota-ibadat-close').addEventListener('click', () => ui.ibadat.classList.add('hidden'));

// ---------- Bertanya kepada Asaf (meja pejabat Rumah Ibadat) ----------
// Tanpa AI: pertanyaan dicocokkan dengan bank tanya-jawab di kota-asaf.js, langsung di browser (bisa juga untuk tamu).
// Baris pilihan di bawah percakapan berisi topik, pertanyaan dalam satu topik, atau pertanyaan terkait sesudah Asaf menjawab.
const ask = { asked: new Set(), started: false, timer: 0 };
const askUi = { log: $('kota-ask-log'), form: $('kota-ask-form'), input: $('kota-ask-input'), chips: $('kota-ask-chips') };
function openAsk() {
  if (!ask.started) { ask.started = true; askBubble(ASAF_GREETING, 'asaf'); showAskTopics(); }
  ui.ask.classList.remove('hidden');
  if (!coarse) askUi.input.focus({ preventScroll: true });
}
function closeAsk() { ui.ask.classList.add('hidden'); }
function askBubble(text, who, ref) {
  const b = document.createElement('div');
  b.className = 'max-w-[85%] rounded-2xl px-3 py-2 text-sm whitespace-pre-line ' + (who === 'me' ? 'ml-auto rounded-tr-sm bg-accent' : 'rounded-tl-sm bg-white/10');
  b.textContent = text;
  if (ref) {
    const r = document.createElement('div');
    r.className = 'mt-1.5 text-xs font-semibold text-highlight';
    const icon = document.createElement('i'); icon.className = 'bi bi-book-half mr-1';
    r.append(icon, ref);
    b.appendChild(r);
  }
  askUi.log.appendChild(b);
  askUi.log.scrollTop = askUi.log.scrollHeight;
  return b;
}
function askChip(text, icon, onClick, strong = false) {
  const c = document.createElement('button');
  c.type = 'button';
  c.className = 'shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ' + (strong ? 'bg-accent hover:bg-accent-hover' : 'bg-white/10 hover:bg-white/20');
  if (icon) { const i = document.createElement('i'); i.className = 'bi ' + icon + ' mr-1'; c.appendChild(i); }
  c.append(text);
  c.addEventListener('click', onClick);
  askUi.chips.appendChild(c);
}
function showAskTopics() {
  askUi.chips.textContent = '';
  ASAF_TOPICS.forEach((tp) => askChip(tp.label, tp.icon, () => showAskTopic(tp.key), true));
}
function showAskTopic(key) {
  askUi.chips.textContent = '';
  askChip('Topik', 'bi-arrow-left', showAskTopics);
  ASAF_QA.filter((e) => e.t === key).forEach((e) => askChip(e.q, null, () => answerAsk(e.q, e)));
  askUi.chips.scrollLeft = 0;
}
function showAskRelated(entry) {
  askUi.chips.textContent = '';
  relatedAsaf(entry, ask.asked).forEach((e) => askChip(e.q, null, () => answerAsk(e.q, e)));
  askChip('Topik lain', 'bi-grid', showAskTopics);
  askUi.chips.scrollLeft = 0;
}
// entry diisi jika pemain memilih dari menu; jika mengetik, dicari dengan findAsafAnswer
function answerAsk(question, entry) {
  question = question.trim();
  if (!question) return;
  clearTimeout(ask.timer);
  askBubble(question, 'me');
  const found = entry || findAsafAnswer(question);
  // Jeda singkat seolah Asaf membuka gulungan, supaya jawaban terasa seperti percakapan
  ask.timer = setTimeout(() => {
    if (!found) {
      askBubble(ASAF_UNKNOWN, 'asaf');
      showAskRelated(null);
      return;
    }
    ask.asked.add(found.id);
    const text = found.dyn === 'gulungan' ? scrollListAnswer(materials) : found.a;
    askBubble(text, 'asaf', found.r);
    showAskRelated(found);
  }, 350);
}
$('kota-ask-close').addEventListener('click', closeAsk);
$('kota-batu-close').addEventListener('click', () => ui.batu.classList.add('hidden'));
askUi.form.addEventListener('submit', (e) => { e.preventDefault(); const q = askUi.input.value; askUi.input.value = ''; answerAsk(q); });
// Saat mengetik, tombol huruf (W A S D, E, T, M) tidak menggerakkan tokoh; Escape tetap menutup panel
askUi.input.addEventListener('keydown', (e) => { if (e.code === 'Escape') { closeAsk(); askUi.input.blur(); } e.stopPropagation(); });
// Gabung ruang Menara Pantau bersama dengan kode dari teman
$('kota-tangga-join').addEventListener('submit', (e) => {
  e.preventDefault();
  const code = $('kota-tangga-code').value.trim().toUpperCase();
  const valid = /^[A-Z0-9]{5}$/.test(code);
  $('kota-tangga-code-error').classList.toggle('hidden', valid);
  if (!valid) return;
  savePosition();
  window.location.href = '/tangga/' + code;
});
// Saat mengetik kode, tombol huruf (W A S D, E) tidak menggerakkan tokoh
$('kota-tangga-code').addEventListener('keydown', (e) => e.stopPropagation());

// Masuk Rumah Ibadat: pemain melangkah melewati pintu dan menghadap ke dalam ruangan
function goInside() { state.level = 0; state.x = state.px = IB_SPOT.masuk[0]; state.z = state.pz = IB_SPOT.masuk[1]; state.yaw = IB.rot; state.heading = IB.rot + Math.PI; }
function goToDoor(d) { state.level = 0; state.x = state.px = d.x; state.z = state.pz = d.z; state.yaw = d.yaw; state.heading = d.yaw + Math.PI; }

// ---------- Bicara dengan warga ----------
// Warga bercerita singkat tentang kisah Alkitab di tempat itu (beberapa kalimat, lalu ayat rujukan),
// kemudian menyarankan satu gedung terdekat yang belum selesai.
const talk = { open: false, npc: null, page: 0, door: null };
const talkUi = {
  panel: $('kota-talk'), name: $('kota-talk-name'), role: $('kota-talk-role'), text: $('kota-talk-text'), ref: $('kota-talk-ref'),
  refText: $('kota-talk-ref-text'), page: $('kota-talk-page'), next: $('kota-talk-next'), close: $('kota-talk-close'),
  suggest: $('kota-talk-suggest'), suggestTitle: $('kota-talk-suggest-title'), suggestKind: $('kota-talk-suggest-kind'),
  go: $('kota-talk-go'), enter: $('kota-talk-enter')
};
function suggestDoor(n) {
  const items = doors.filter((d) => !d.inner && !['TANGGA', 'JALAN', 'KELEDAI'].includes(d.place.kind) && !(d.place.kind === 'IBADAT' && !d.place.materials.length));
  if (!items.length) return null;
  const open = items.filter((d) => !isDone(d.place));
  const pool = open.length ? open : items;
  const p = n.person.group.position;
  return pool.reduce((a, b) => (Math.hypot(a.x - p.x, a.z - p.z) <= Math.hypot(b.x - p.x, b.z - p.z) ? a : b));
}
function startTalk(n) {
  if (!n || !n.talk) return;
  const at = n.person.group.position;
  if (Math.hypot(at.x - state.x, at.z - state.z) > 3.5) return; // warga sudah berjalan menjauh
  if (talk.npc) talk.npc.talking = false;
  talk.open = true; talk.npc = n; talk.page = 0; talk.door = suggestDoor(n); talk.reported = false;
  n.talking = true;
  const g = n.person.group.position;
  state.heading = Math.atan2(g.x - state.x, g.z - state.z); // pemain menghadap warga
  talkUi.name.textContent = n.talk.name;
  talkUi.role.textContent = n.talk.role;
  talkUi.refText.textContent = n.talk.ref;
  if (talk.door) {
    talkUi.suggestTitle.textContent = talk.door.place.title;
    const extra = progressText(talk.door.place);
    talkUi.suggestKind.textContent = (KIND[talk.door.place.kind] || KIND.SOON).label + (talk.door.region ? ' · ' + talk.door.region : '') + (extra ? ' · ' + extra : '');
    talkUi.enter.href = placeUrl(talk.door.place) || '#';
  }
  showTalkLine();
  talkUi.panel.classList.remove('hidden');
  talkUi.panel.focus({ preventScroll: true });
}
function showTalkLine() {
  const lines = talk.npc.talk.lines;
  const last = talk.page >= lines.length - 1;
  talkUi.text.textContent = lines[talk.page];
  talkUi.page.textContent = (talk.page + 1) + '/' + lines.length;
  talkUi.ref.classList.toggle('hidden', !last);
  talkUi.suggest.classList.toggle('hidden', !last || !talk.door);
  talkUi.next.classList.toggle('hidden', last && !!talk.door);
  talkUi.next.querySelector('span').textContent = last ? 'Selesai' : 'Lanjut';
  // Sampai kalimat terakhir = selesai bercakap: dicatat untuk misi harian (server memeriksa nama warga)
  if (last && !talk.reported) {
    talk.reported = true;
    if (YER && live.ws && live.ws.readyState === 1 && live.shown) live.ws.send(JSON.stringify({ t: 'talk', npc: talk.npc.talk.name }));
  }
}
function nextTalk() {
  if (!talk.open) return;
  if (talk.page < talk.npc.talk.lines.length - 1) { talk.page++; showTalkLine(); } else closeTalk();
}
function closeTalk() {
  if (!talk.open) return;
  talk.open = false;
  if (talk.npc) talk.npc.talking = false;
  talk.npc = null;
  talkUi.panel.classList.add('hidden');
}
talkUi.next.addEventListener('click', nextTalk);
talkUi.close.addEventListener('click', closeTalk);
talkUi.go.addEventListener('click', () => { if (talk.door) goToDoor(talk.door); closeTalk(); });
talkUi.enter.addEventListener('click', (e) => {
  const door = talk.door;
  closeTalk(); savePosition();
  if (!door || placeUrl(door.place)) return; // materi: ikuti tautan
  e.preventDefault();
  if (door.place.kind === 'IBADAT') { openIbadat(door.place); return; }
  goToDoor(door); openDoor(door);
});

// Daftar gedung (cara lain tanpa berjalan, juga untuk pembaca layar)
function buildList() {
  ui.listBody.textContent = '';
  // Semua gedung yang bisa dimasuki, termasuk yang pintunya di dalam kawasan (penjaga gerbang, Tembok Nehemia, Arena Duel)
  const items = doors.filter((d) => !d.inner || ['GERBANG', 'TEMBOK', 'DUEL'].includes(d.place.kind));
  if (!items.length) {
    const p = document.createElement('p'); p.className = 'text-sm text-white/70'; p.textContent = 'Belum ada gedung yang bisa dimasuki.';
    ui.listBody.appendChild(p);
  }
  items.forEach((d) => {
    const row = document.createElement('div');
    row.className = 'flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2';
    const text = document.createElement('div'); text.className = 'flex-1 min-w-0';
    const t = document.createElement('div'); t.className = 'font-bold truncate'; t.textContent = d.place.title;
    const s = document.createElement('div'); s.className = 'text-[11px] uppercase tracking-widest text-highlight';
    const extra = progressText(d.place);
    s.textContent = (KIND[d.place.kind] || KIND.SOON).label + (d.region ? ' · ' + d.region : '') + (extra ? ' · ' + extra : '');
    text.append(t, s);
    // Ikon status: centang hijau = selesai, setengah = sedang berjalan, lingkaran = belum (hanya jika login)
    if (d.place.progress) {
      const ratio = progressRatio(d.place);
      const icon = document.createElement('i');
      icon.className = 'shrink-0 text-lg bi ' + (isDone(d.place) ? 'bi-check-circle-fill text-success' : ratio > 0 ? 'bi-circle-half text-highlight' : 'bi-circle text-white/40');
      icon.setAttribute('aria-label', extra);
      row.append(icon);
    }
    const go = document.createElement('button');
    go.type = 'button'; go.className = 'shrink-0 text-xs font-black uppercase tracking-widest bg-white/10 hover:bg-white/20 rounded-lg px-3 py-2';
    go.textContent = 'Antar';
    go.addEventListener('click', () => { goToDoor(d); ui.list.classList.add('hidden'); });
    // Rumah Ibadat membuka rak gulungan; gedung permainan: diantar ke pintunya lalu jendelanya dibuka
    const url = placeUrl(d.place);
    const open = document.createElement(url ? 'a' : 'button');
    open.className = 'shrink-0 text-xs font-black uppercase tracking-widest bg-accent hover:bg-accent-hover rounded-lg px-3 py-2';
    open.textContent = 'Masuk';
    if (url) { open.href = url; open.addEventListener('click', savePosition); }
    else {
      open.type = 'button';
      open.addEventListener('click', () => {
        ui.list.classList.add('hidden');
        if (d.place.kind === 'IBADAT') { openIbadat(d.place); return; }
        goToDoor(d); openDoor(d);
      });
    }
    row.append(text, go, open);
    ui.listBody.appendChild(row);
  });
}
buildList();
const coarse = window.matchMedia('(pointer: coarse)').matches;
(function summary() {
  const bar = $('kota-progress-bar');
  if (!bar) return; // tamu: tautan masuk akun sudah tampil
  // Satu gedung = satu rumah game atau Rumah Ibadat (selesai jika semua gulungannya sudah dibaca)
  const items = doors.map((d) => d.place).filter((p) => p.progress);
  const done = items.filter(isDone).length;
  $('kota-progress-text').textContent = done + '/' + items.length;
  bar.style.width = (items.length ? Math.round(done * 100 / items.length) : 0) + '%';
  if (items.length) $('kota-progress').classList.remove('hidden');
})();
$('kota-list-open').addEventListener('click', () => ui.list.classList.remove('hidden'));
$('kota-list-close').addEventListener('click', () => ui.list.classList.add('hidden'));
ui.quality.addEventListener('click', () => { lightMode = !lightMode; localStorage.setItem('kota-grafik', lightMode ? 'ringan' : 'bagus'); applyQuality(); });

// ---------- Simulasi ----------
let toastTimer = 0;
function toast(text, ms = 2600) {
  ui.toast.textContent = text;
  ui.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ui.toast.classList.add('hidden'), ms);
}

const ray = new THREE.Raycaster();
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- Langit: waktu dan cuaca otomatis (kota-cuaca.js) ----------
const cuaca = createCuaca({ THREE, scene, camera, sun, hemi, lightMode, reduceMotion, solids, waktuServer: data.waktuServer });
const lampu = createLampu({ THREE, scene, colliders, lightMode, reduceMotion, mergeGeometries, woodMat: surf('kayu') });
const suara = createSuara();
cuaca.onStrike((jarak) => suara.guntur(jarak));
const langitUi = { btn: $('kota-langit'), icon: $('kota-langit-icon'), text: $('kota-langit-text'), panel: $('kota-langit-panel'), now: $('kota-langit-now') };
function renderLangit() {
  if (!langitUi.btn) return;
  const now = cuaca.info();
  langitUi.icon.className = 'bi ' + now.icon + ' text-highlight';
  langitUi.text.textContent = now.label;
  langitUi.btn.setAttribute('aria-label', 'Langit: ' + now.label + ' (klik untuk keterangan dan suara)');
  langitUi.now.textContent = 'Sekarang: ' + now.label;
  const sOn = suara.isOn(), sb = $('kota-suara-toggle');
  if (sb) {
    sb.className = 'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ' + (sOn ? 'bg-accent text-white' : 'bg-white/10 hover:bg-white/20 text-white');
    sb.setAttribute('aria-pressed', sOn ? 'true' : 'false');
    const i = document.createElement('i'); i.className = 'bi ' + (sOn ? 'bi-volume-up-fill' : 'bi-volume-mute-fill text-highlight');
    sb.replaceChildren(i, document.createTextNode(sOn ? 'Suara nyala' : 'Suara mati'));
  }
}
cuaca.onChange(renderLangit);
if (langitUi.btn) {
  langitUi.btn.addEventListener('click', () => { langitUi.panel.classList.toggle('hidden'); renderLangit(); });
  $('kota-langit-close').addEventListener('click', () => langitUi.panel.classList.add('hidden'));
  const sb = $('kota-suara-toggle');
  if (sb) sb.addEventListener('click', () => suara.set(!suara.isOn()));
  suara.onChange(renderLangit);
  setInterval(renderLangit, 30000); // waktu dan cuaca berganti sendiri mengikuti jam server
}
function update(dt, t) {
  // Saat Daftar Gedung / Menara / percakapan terbuka, pemain diam supaya tidak berjalan tanpa sengaja
  const paused = talk.open || cityMap.open || !ui.list.classList.contains('hidden') || !ui.tangga.classList.contains('hidden') || !ui.ibadat.classList.contains('hidden') || !ui.ask.classList.contains('hidden') || !ui.batu.classList.contains('hidden')
    || !kisahUi.panel.classList.contains('hidden') || !travelUi.panel.classList.contains('hidden') || !travelUi.go.classList.contains('hidden');
  if (paused) { input.jx = input.jz = 0; input.jump = false; }
  // Arah gerak mengikuti arah kamera
  const k = paused ? {} : keys;
  let fx = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + input.jx;
  let fz = (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0) + input.jz;
  const len = Math.hypot(fx, fz);
  const running = k.ShiftLeft || k.ShiftRight || Math.hypot(input.jx, input.jz) > 0.92;
  let moving = false, speed = 0;
  if (len > 0.08) {
    fx /= Math.max(1, len); fz /= Math.max(1, len);
    const sin = Math.sin(state.yaw), cos = Math.cos(state.yaw);
    const wx = fx * cos + fz * sin, wz = -fx * sin + fz * cos;
    speed = (state.riding ? (running ? 13 : 8) : (running ? 9 : 5)) * Math.min(1, len);
    state.x += wx * speed * dt; state.z += wz * speed * dt;
    state.heading = Math.atan2(wx, wz);
    moving = true;
    // Di HP (joystick) kamera pelan-pelan berputar ke belakang pemain, jadi tidak perlu sering menggeser layar
    if (joyId !== null && drags.size === 0 && input.jz < 0.3) {
      let turn = state.heading + Math.PI - state.yaw;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      state.yaw += turn * Math.min(1, dt * 0.9) * Math.min(1, Math.abs(input.jx));
    }
  }
  // Tabrakan sederhana: lingkaran (pohon, sumur, menara), kotak berputar (rumah, Bait Allah), tembok kota
  colliders.forEach((c) => {
    if (c.lv !== undefined && c.lv !== state.level) return;
    const dx = state.x - c.x, dz = state.z - c.z, dist = Math.hypot(dx, dz), min = c.r + 0.45;
    if (dist < min && dist > 0.0001) { state.x = c.x + dx / dist * min; state.z = c.z + dz / dist * min; }
  });
  boxes.forEach((b) => {
    if (b.lv !== undefined && b.lv !== state.level) return;
    const wx = state.x - b.x, wz = state.z - b.z;
    let lx = wx * b.c - wz * b.s, lz = wx * b.s + wz * b.c;
    const ex = b.hw + 0.45, ez = b.hd + 0.45;
    if (Math.abs(lx) >= ex || Math.abs(lz) >= ez) return;
    if (ex - Math.abs(lx) < ez - Math.abs(lz)) lx = Math.sign(lx || 1) * ex; else lz = Math.sign(lz || 1) * ez;
    state.x = b.x + lx * b.c + lz * b.s; state.z = b.z - lx * b.s + lz * b.c;
  });
  // Garis penghalang: tembok kota, tepi pelataran Bait Allah, sisi tangga (didorong ke sisi tempat pemain datang)
  lines.forEach((l) => {
    const dx = l.x2 - l.x1, dz = l.z2 - l.z1, len2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((state.x - l.x1) * dx + (state.z - l.z1) * dz) / len2));
    const px = l.x1 + dx * t, pz = l.z1 + dz * t, ox = state.x - px, oz = state.z - pz, dist = Math.hypot(ox, oz), min = l.r + 0.45;
    if (dist >= min) return;
    let nx, nz;
    if (dist > 0.0001) { nx = ox / dist; nz = oz / dist; } else { const n = Math.sqrt(len2); nx = -dz / n; nz = dx / n; }
    // Jangan sampai menembus ke sisi lain: pakai sisi posisi sebelumnya
    const side = (state.px - px) * nx + (state.pz - pz) * nz;
    if (side < 0) { nx = -nx; nz = -nz; }
    state.x = px + nx * min; state.z = pz + nz * min;
  });
  state.px = state.x; state.pz = state.z;
  state.level = ibLevelAt(state.x, state.z, state.level);
  const fromCenter = Math.hypot(state.x, state.z);
  if (fromCenter > WORLD) { state.x *= WORLD / fromCenter; state.z *= WORLD / fromCenter; }
  // Lompat
  if (input.jump && state.y <= 0.001 && !state.riding) state.vy = 7.5;
  input.jump = false;
  state.vy -= 22 * dt; state.y = Math.max(0, state.y + state.vy * dt);
  if (state.y === 0) state.vy = 0;

  const groundY = heightAt(state.x, state.z) + ibFloorY(state.x, state.z, state.level); // + tinggi lantai/tangga di Rumah Ibadat
  player.position.set(state.x, groundY + state.y + (state.riding ? RIDE_UP : 0), state.z);
  let diff = state.heading - player.rotation.y;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  player.rotation.y += diff * Math.min(1, dt * 12);
  animatePerson(me, moving && !state.riding ? speed : 0, state.y > 0.25);
  if (state.riding && ride.holder) {
    // Keledai di bawah pemain, sedikit ke belakang; kakinya bergerak hanya saat berjalan
    const bx = -Math.sin(player.rotation.y) * 0.25, bz = -Math.cos(player.rotation.y) * 0.25;
    ride.holder.position.set(state.x + bx, heightAt(state.x + bx, state.z + bz), state.z + bz);
    ride.holder.rotation.y = player.rotation.y;
    ride.mixer.update(moving ? dt * Math.min(2.2, speed / 4) : 0);
  }
  if (me.tag) me.tag.visible = camera.position.distanceTo(player.position) > 3.2; // papan nama sendiri tidak menutupi layar saat kamera dekat
  me.update(dt);
  updateNpcs(dt);

  // Kamera orang ketiga
  const aim = new THREE.Vector3(state.x, groundY + state.y + 1.5 + (state.riding ? RIDE_UP : 0), state.z);
  const back = new THREE.Vector3(Math.sin(state.yaw) * Math.cos(state.pitch), Math.sin(state.pitch), Math.cos(state.yaw) * Math.cos(state.pitch));
  // Jika ada bangunan di antara pemain dan kamera, dekatkan kamera supaya tidak masuk ke dalam dinding
  ray.set(aim, back); ray.far = state.dist;
  const hit = ray.intersectObjects(solids, true)[0];
  const camDist = hit ? Math.max(1.5, hit.distance - 0.4) : state.dist;
  const target = aim.clone().addScaledVector(back, camDist);
  camera.position.lerp(target, hit ? 1 : Math.min(1, dt * 8));
  camera.position.y = Math.max(camera.position.y, groundHeight(camera.position.x, camera.position.z) + 0.8); // kamera tidak masuk ke dalam bukit
  camera.lookAt(aim);
  cuaca.update(dt, t, { x: state.x, y: groundY, z: state.z }); // langit, cahaya, awan, hujan (kota-cuaca.js)
  const suasana = cuaca.suasana();
  winMat.emissiveIntensity = suasana.gelap * 1.1;
  lampu.update(suasana.gelap, t, dt, state);
  acara.update(t);
  koleksi.update(t, state);
  suara.update(dt, suasana);

  // Wilayah sekarang
  const here = placeName(state.x, state.z);
  if (here.name !== state.region) {
    state.region = here.name;
    ui.region.textContent = here.name;
    toast(here.verse ? here.name + ' · ' + here.verse : here.name);
  }
  // Pintu terdekat
  let near = null, best = 3.2;
  doors.forEach((d) => { if (d.level !== undefined && d.level !== state.level) return; const dd = Math.hypot(d.x - state.x, d.z - state.z); if (dd < best) { best = dd; near = d; } });
  // Warga terdekat yang bisa diajak bicara (yang lebih dekat menang dari pintu)
  let nearNpc = null, bestNpc = 2.6;
  npcs.forEach((n) => { if (!n.talk) return; const p = n.person.group.position; const dd = Math.hypot(p.x - state.x, p.z - state.z); if (dd < bestNpc) { bestNpc = dd; nearNpc = n; } });
  if (nearNpc && near) { if (best <= bestNpc) nearNpc = null; else near = null; }
  // Saat bermain lantai huruf Gulungan Rusak dan berdiri di atas lantai: tombol Tandai untuk kotak di bawah kaki
  const tile = lantai.tileDoor(state.x, state.z);
  if (tile) { near = tile; nearNpc = null; }
  if (talk.open) { near = null; nearNpc = null; } // kartu disembunyikan selama bercakap
  if (nearNpc !== state.npc) {
    state.npc = nearNpc;
    if (nearNpc) {
      state.door = null;
      ui.enterTitle.textContent = nearNpc.talk.name;
      ui.enterKind.textContent = nearNpc.talk.role;
      ui.enterProgress.classList.add('hidden');
      ui.enterIcon.className = 'bi bi-chat-quote-fill';
      ui.enterLabel.textContent = 'Bicara';
      ui.enter.classList.remove('hidden');
    } else if (!near) ui.enter.classList.add('hidden');
  }
  if (!nearNpc && near !== state.door) {
    state.door = near;
    if (near) {
      const kind = KIND[near.place.kind] || KIND.SOON;
      ui.enterIcon.className = 'bi ' + (kind.bi || 'bi-door-open-fill');
      ui.enterLabel.textContent = near.place.kind === 'KELEDAI' && state.riding ? 'Turun' : (kind.verb || 'Masuk');
      ui.enterTitle.textContent = near.place.title;
      ui.enterKind.textContent = (KIND[near.place.kind] || KIND.SOON).label;
      const extra = near.place.kind === 'TANGGA' || near.inner ? '' : progressText(near.place);
      ui.enterProgress.textContent = extra;
      ui.enterProgress.classList.toggle('hidden', !extra);
      ui.enter.classList.remove('hidden');
      if (navigator.vibrate && coarse && near.place.kind !== 'TANDAI') navigator.vibrate(15); // getar singkat di HP saat sampai di pintu
    } else ui.enter.classList.add('hidden');
  }
  signs.forEach((sp) => { sp.visible = camera.position.distanceTo(sp.position) > 7; });
  // Bintang gedung bergerak pelan (diam jika pengguna memilih mengurangi gerakan)
  if (t - cityMap.drawnAt > 0.1) { cityMap.drawnAt = t; drawMini(); if (cityMap.open) drawBigMap(); } // peta digambar ulang 10 kali per detik
  if (reduceMotion) return;
  stars.forEach((st) => { st.rotation.y = t * 1.5; st.position.y += Math.sin(t * 2) * 0.004; });
}
// Nama tempat untuk papan di atas layar dan pesan selamat datang

// Uji otomatis membaca keadaan lewat objek ini (posisi, wilayah, pintu terdekat); tidak berisi data rahasia
// ---------- Kota bersama: pemain lain (Tahap C) ----------
// Pemain yang login mengirim posisinya ~8 kali per detik; server membalas posisi semua pemain.
// Tamu hanya melihat. Nama pemain lain berasal dari server (nama tampilan di database), digambar di kanvas.
const OTHER_COLORS = [[C.primary, C.highlight], [C.success, C.white], [C.primaryDark, C.highlight], [C.highlight, C.primary], [C.white, C.success]];
const others = new Map(); // id sambungan -> { avatar, from, to, h, seen }
const live = { ws: null, you: null, shown: false, retry: 1000, stopped: false, lastSent: '', online: 0 };
function colorFor(id) { let n = 0; for (const ch of id) n = (n * 31 + ch.charCodeAt(0)) >>> 0; return OTHER_COLORS[n % OTHER_COLORS.length]; }
function setOnline(count) {
  live.online = count;
  if (!ui.online) return;
  ui.onlineText.textContent = count + ' pemain di kota';
  ui.online.classList.toggle('hidden', count < 1);
}
function connectLive() {
  if (live.stopped || !('WebSocket' in window)) return;
  const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws/kota');
  live.ws = ws;
  ws.onopen = () => { live.retry = 1000; live.lastSent = ''; };
  ws.onmessage = (e) => {
    let m; try { m = JSON.parse(e.data); } catch (err) { return; }
    if (m.t === 'hi') { live.you = m.you; live.shown = m.shown; live.u = m.u || null; setChatMuted(m.muted || null); }
    else if (m.t === 'moved-away') { live.stopped = true; toast('Logos World dibuka di tab lain. Tokohmu sekarang ada di sana.'); }
    else if (m.t === 'full') { live.stopped = true; toast('Kota sedang ramai. Kamu bermain sendiri dulu.'); }
    else if (m.t === 'snap') applySnapshot(m);
    else if (m.t === 'chat') onChat(m, true);
    else if (m.t === 'chat-hist') { clearChatLog(); (m.items || []).forEach((c) => onChat(c, false)); }
    else if (m.t === 'report-result') chatNote(String(m.text || ''));
    else if (m.t === 'chat-muted') setChatMuted(m.muted || null);
    else if (m.t === 'chat-slow') chatNote('Tunggu sebentar sebelum mengirim pesan lagi.');
    else if (m.t === 'missions') onMissions(m);
    else if (m.t === 'kota-progress') onKotaProgress(m);
  };
  ws.onclose = () => {
    live.ws = null;
    others.forEach((o) => { removeBubble(o.avatar); scene.remove(o.avatar.group); }); others.clear(); setOnline(0);
    if (live.stopped) return;
    setTimeout(connectLive, live.retry); live.retry = Math.min(15000, live.retry * 2); // coba sambung lagi makin jarang
  };
}
function applySnapshot(m) {
  const now = performance.now();
  const ids = new Set();
  const here = (m.players || []).filter((p) => (p.k || 'yerusalem') === MAP_KEY); // hanya pemain di peta yang sama
  here.forEach((p) => {
    if (p.i === live.you) return;
    ids.add(p.i);
    let o = others.get(p.i);
    if (!o) {
      // Pemain lain: tunik warna alami, selempang dan kain kepala dari pasangan warna palet
      const [sash, headCloth] = colorFor(p.i);
      let n = 0; for (const ch of p.i) n = (n * 7 + ch.charCodeAt(0)) >>> 0;
      const avatar = makePerson({ model: 'pria', tunic: TUNICS[n % TUNICS.length], sash, headCloth, skin: SKINS[n % SKINS.length], name: String(p.n || 'Pemain'), tagBg: 'rgba(15,23,42,0.6)' });
      avatar.group.position.set(p.x, heightAt(p.x, p.z) + p.y, p.z);
      scene.add(avatar.group);
      // from/to: y = tinggi lompatan di atas tanah (sama seperti state.y), tinggi tanah ditambahkan saat digambar
      o = { avatar, from: new THREE.Vector3(p.x, p.y, p.z), to: new THREE.Vector3(p.x, p.y, p.z), cur: new THREE.Vector3(p.x, p.y, p.z), h: p.h, at: now };
      others.set(p.i, o);
    }
    o.from.copy(o.cur);
    o.to.set(p.x, p.y, p.z); o.h = p.h; o.at = now;
  });
  others.forEach((o, id) => { if (!ids.has(id)) { removeBubble(o.avatar); scene.remove(o.avatar.group); others.delete(id); } });
  setOnline(here.length);
}
function updateLive(dt, t) {
  // Gerak pemain lain dihaluskan di antara dua kiriman server (~150 ms)
  const now = performance.now();
  others.forEach((o) => {
    const k = Math.min(1, (now - o.at) / 160);
    const g = o.avatar.group;
    const wasX = g.position.x, wasZ = g.position.z;
    o.cur.lerpVectors(o.from, o.to, k);
    g.position.set(o.cur.x, heightAt(o.cur.x, o.cur.z) + o.cur.y, o.cur.z);
    let diff = o.h - g.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    g.rotation.y += diff * Math.min(1, dt * 10);
    // Kecepatan dihaluskan supaya animasi jalan/lari tidak berkedip di antara kiriman server
    const step = Math.hypot(g.position.x - wasX, g.position.z - wasZ) / Math.max(dt, 0.001);
    o.speed = (o.speed || 0) * 0.85 + step * 0.15;
    // y pemain lain sudah termasuk tinggi lantai Rumah Ibadat; lompat = y di atas lantai/tangga tempatnya berdiri
    const floorY = ibFloorY(o.cur.x, o.cur.z, o.cur.y > IB.f2 - 0.3 ? 1 : 0);
    animatePerson(o.avatar, o.speed, o.cur.y - floorY > 0.25);
    o.avatar.update(dt);
  });
  // Balon kata hilang setelah beberapa detik
  bubbles.forEach((b, avatar) => { if (now > b.until) removeBubble(avatar); });
  // Kirim posisi sendiri jika berubah, paling sering 8 kali per detik
  if (live.ws && live.ws.readyState === 1 && live.shown && now - (live.sentAt || 0) > 125) {
    const msg = JSON.stringify({ t: 'pos', k: MAP_KEY, x: +state.x.toFixed(2), z: +state.z.toFixed(2), y: +(state.y + ibFloorY(state.x, state.z, state.level)).toFixed(2), h: +state.heading.toFixed(2) });
    if (msg !== live.lastSent) { live.ws.send(msg); live.lastSent = msg; live.sentAt = now; }
  }
}

// ---------- Obrolan kota ----------
// Pesan dari server selalu dipasang sebagai teks (textContent) atau digambar di kanvas, tidak pernah sebagai HTML.
const chat = { log: [], unread: 0, open: false, menu: null, muted: null };
const chatUi = {
  panel: $('kota-chat'), log: $('kota-chat-log'), empty: $('kota-chat-empty'), badge: $('kota-chat-badge'), openBtn: $('kota-chat-open'),
  form: $('kota-chat-form'), input: $('kota-chat-input'), quick: $('kota-chat-quick'), note: $('kota-chat-note'),
  hidden: $('kota-chat-hidden'), hiddenText: $('kota-chat-hidden-text'), unhide: $('kota-chat-unhide'),
  muted: $('kota-chat-muted'), mutedText: $('kota-chat-muted-text')
};
const bubbles = new Map(); // tokoh -> { sprite, until }
let noteTimer = 0;
function chatNote(text) {
  if (!chatUi.note) return;
  chatUi.note.textContent = text; chatUi.note.classList.remove('hidden');
  clearTimeout(noteTimer); noteTimer = setTimeout(() => chatUi.note.classList.add('hidden'), 3500);
}
function setBadge() {
  chatUi.badge.textContent = chat.unread > 9 ? '9+' : String(chat.unread);
  chatUi.badge.classList.toggle('hidden', chat.unread === 0);
}
function openChat(focus) {
  closeMissions();
  chat.open = true; chat.unread = 0; setBadge();
  chatUi.panel.classList.remove('hidden');
  chatUi.openBtn.setAttribute('aria-expanded', 'true');
  chatUi.log.scrollTop = chatUi.log.scrollHeight;
  if (focus && chatUi.input) chatUi.input.focus();
}
function closeChat() {
  chat.open = false;
  chatUi.panel.classList.add('hidden');
  chatUi.openBtn.setAttribute('aria-expanded', 'false');
  if (chatUi.input) chatUi.input.blur();
}
// Semua pesan disimpan di chat.log (maks. 40) lalu digambar ulang; pesan dari pemain yang disembunyikan dilewati.
function renderChatLog() {
  chatUi.log.querySelectorAll('[data-chat]').forEach((el) => el.remove());
  const shown = chat.log.filter((m) => !isHidden(m.u));
  shown.forEach((m) => {
    const row = document.createElement('div');
    row.dataset.chat = '1';
    row.className = 'group';
    const line = document.createElement('p');
    line.className = 'leading-snug break-words';
    const who = document.createElement('b');
    who.className = m.mine ? 'text-highlight' : 'text-white';
    who.textContent = (m.mine ? 'Kamu' : String(m.name || 'Pemain')) + ': ';
    const text = document.createElement('span');
    text.className = 'text-white/90';
    text.textContent = String(m.text || '');
    line.append(who, text);
    if (!m.mine && m.u) {
      const more = document.createElement('button');
      more.type = 'button';
      more.className = 'ml-1 px-1 rounded text-white/40 hover:text-white hover:bg-white/10 align-middle';
      more.setAttribute('aria-label', 'Pilihan untuk pesan dari ' + String(m.name || 'Pemain'));
      more.innerHTML = '<i class="bi bi-three-dots"></i>';
      more.addEventListener('click', () => { chat.menu = chat.menu && chat.menu.m === m.m ? null : { m: m.m, step: 'main' }; renderChatLog(); });
      line.append(more);
    }
    row.append(line);
    if (chat.menu && chat.menu.m === m.m) { const box = chatMenu(m); row.append(box); requestAnimationFrame(() => box.scrollIntoView({ block: 'nearest' })); }
    chatUi.log.appendChild(row);
  });
  chatUi.empty.classList.toggle('hidden', shown.length > 0);
  const hidden = hiddenList();
  if (chatUi.hidden) {
    chatUi.hidden.classList.toggle('hidden', hidden.length === 0);
    chatUi.hiddenText.textContent = hidden.length + ' pemain disembunyikan';
  }
  if (!chat.menu) chatUi.log.scrollTop = chatUi.log.scrollHeight;
}
// Baris pilihan di bawah pesan: Laporkan (pilih alasan) atau Sembunyikan pemain
function chatMenu(m) {
  const box = document.createElement('div');
  box.className = 'mt-1 mb-1.5 flex flex-wrap gap-1.5';
  const btn = (label, icon, cls, onClick) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ' + cls;
    const i = document.createElement('i'); i.className = 'bi ' + icon;
    const t = document.createElement('span'); t.textContent = label;
    b.append(i, t);
    b.addEventListener('click', onClick);
    box.appendChild(b);
  };
  const close = () => { chat.menu = null; renderChatLog(); };
  if (chat.menu.step === 'reason') {
    const label = document.createElement('span'); label.className = 'w-full text-[11px] text-white/70'; label.textContent = 'Alasan melaporkan:';
    box.appendChild(label);
    Object.entries(REPORT_REASONS).forEach(([code, text]) => btn(text, 'bi-flag-fill', 'bg-accent/90 hover:bg-accent', () => { sendReport(m, code); close(); }));
    btn('Batal', 'bi-x', 'bg-white/10 hover:bg-white/20', close);
    return box;
  }
  if (data.loggedIn) btn('Laporkan', 'bi-flag', 'bg-white/10 hover:bg-white/20', () => { chat.menu = { m: m.m, step: 'reason' }; renderChatLog(); });
  btn('Sembunyikan ' + String(m.name || 'pemain'), 'bi-eye-slash', 'bg-white/10 hover:bg-white/20', () => {
    hidePlayer(m.u, m.name);
    chat.menu = null;
    bubbles.forEach((b, avatar) => { if (b.u === m.u) removeBubble(avatar); });
    renderChatLog();
    chatNote('Pesan dari ' + String(m.name || 'pemain ini') + ' tidak akan tampil lagi di perangkat ini.');
  });
  btn('Batal', 'bi-x', 'bg-white/10 hover:bg-white/20', close);
  return box;
}
const REPORT_REASONS = data.reportReasons || { LAINNYA: 'Laporkan' }; // alasan dari server (src/utils/chat.ts)
function sendReport(m, reason) {
  if (!live.ws || live.ws.readyState !== 1 || !live.shown) { chatNote('Belum tersambung. Coba lagi sebentar.'); return; }
  live.ws.send(JSON.stringify({ t: 'report', m: m.m, reason }));
}
// Daftar pemain yang disembunyikan disimpan di perangkat ini (dipakai bersama ruang Menara Pantau)
const HIDE_KEY = 'logos-sembunyi';
function hiddenList() {
  try { const v = JSON.parse(localStorage.getItem(HIDE_KEY) || '[]'); return Array.isArray(v) ? v.filter((h) => h && typeof h.u === 'string') : []; } catch (e) { return []; }
}
function isHidden(u) { return !!u && hiddenList().some((h) => h.u === u); }
function hidePlayer(u, name) {
  const list = hiddenList().filter((h) => h.u !== u);
  list.push({ u, n: String(name || 'Pemain').slice(0, 60) });
  try { localStorage.setItem(HIDE_KEY, JSON.stringify(list.slice(-50))); } catch (e) { /* penyimpanan penuh: abaikan */ }
}
// Larangan mengobrol dari Ketua Tim: kolom tulis dan pesan cepat dimatikan
function muteLabel(mute) {
  if (mute.until === null) return 'tanpa batas waktu';
  const d = new Date(mute.until);
  return 'sampai ' + d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) + ' pukul ' + d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}
function setChatMuted(mute) {
  chat.muted = mute;
  if (!chatUi.form) return;
  chatUi.input.disabled = !!mute;
  chatUi.input.placeholder = mute ? 'Kamu sedang dilarang mengobrol' : 'Tulis pesan…';
  chatUi.form.querySelectorAll('button').forEach((b) => { b.disabled = !!mute; });
  chatUi.quick.querySelectorAll('button').forEach((b) => { b.disabled = !!mute; });
  chatUi.muted.classList.toggle('hidden', !mute);
  if (mute) chatUi.mutedText.textContent = 'Kamu dilarang mengirim pesan ' + muteLabel(mute) + ' karena laporan pesan yang tidak sesuai aturan. Kamu tetap bisa bermain.';
}
function clearChatLog() { chat.log.length = 0; chat.menu = null; renderChatLog(); }
function onChat(m, isNew) {
  const mine = m.i === live.you || (!!live.u && m.u === live.u); // juga pesan sendiri dari sambungan sebelumnya
  chat.log.push({ m: m.m, u: m.u, name: m.n, text: m.text, mine });
  if (chat.log.length > 40) chat.log.shift();
  if (isHidden(m.u) && !mine) return;
  renderChatLog();
  if (!isNew) return;
  const avatar = mine ? me : (others.get(m.i) || {}).avatar;
  if (avatar) { showBubble(avatar, String(m.text || '')); const b = bubbles.get(avatar); if (b) b.u = m.u; }
  if (!chat.open && !mine) { chat.unread++; setBadge(); }
}
// Balon kata di atas kepala tokoh (maks. 2 baris)
function showBubble(avatar, text) {
  removeBubble(avatar);
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 150;
  const g = cv.getContext('2d');
  g.font = '700 34px Inter, sans-serif';
  const words = text.split(' '), lines = [''];
  words.forEach((w) => {
    const next = lines[lines.length - 1] ? lines[lines.length - 1] + ' ' + w : w;
    if (g.measureText(next).width <= 460 || !lines[lines.length - 1]) lines[lines.length - 1] = next;
    else lines.push(w);
  });
  const shown = lines.slice(0, 2);
  if (lines.length > 2) shown[1] = fit(g, shown[1] + '…', 460);
  shown[0] = fit(g, shown[0], 460);
  const w = Math.min(500, Math.max(...shown.map((l) => g.measureText(l).width)) + 44), h = shown.length * 42 + 30;
  g.fillStyle = 'rgba(255,255,255,0.95)';
  roundRect(g, (512 - w) / 2, 4, w, h, 24); g.fill();
  g.beginPath(); g.moveTo(240, h + 3); g.lineTo(272, h + 3); g.lineTo(256, h + 22); g.closePath(); g.fill();
  g.fillStyle = '#121858'; g.font = '700 34px Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  shown.forEach((l, i) => g.fillText(l, 256, 4 + 15 + 21 + i * 42));
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false }));
  sprite.scale.set(3.4, 1, 1); sprite.position.y = (avatar.height || 1.75) + 1.3;
  avatar.group.add(sprite);
  bubbles.set(avatar, { sprite, until: performance.now() + 4000 + text.length * 60 });
}
function removeBubble(avatar) {
  const b = bubbles.get(avatar);
  if (!b) return;
  avatar.group.remove(b.sprite);
  b.sprite.material.map.dispose(); b.sprite.material.dispose();
  bubbles.delete(avatar);
}
function sendChat(text) {
  const clean = String(text || '').trim();
  if (!clean) return false;
  if (!live.ws || live.ws.readyState !== 1 || !live.shown) { chatNote('Obrolan belum tersambung. Coba lagi sebentar.'); return false; }
  live.ws.send(JSON.stringify({ t: 'chat', text: clean }));
  return true;
}
chatUi.openBtn.addEventListener('click', () => (chat.open ? closeChat() : openChat(!coarse)));
$('kota-chat-close').addEventListener('click', closeChat);
if (chatUi.unhide) chatUi.unhide.addEventListener('click', () => { try { localStorage.removeItem(HIDE_KEY); } catch (e) { /* abaikan */ } renderChatLog(); chatNote('Semua pemain ditampilkan lagi.'); });
if (chatUi.form) {
  chatUi.form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (sendChat(chatUi.input.value)) chatUi.input.value = '';
  });
  // Saat mengetik, tombol huruf tidak menggerakkan tokoh; Esc menutup obrolan
  chatUi.input.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') closeChat(); });
  (data.chatQuick || []).forEach((phrase) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'shrink-0 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-40 px-3 py-1 text-xs font-bold whitespace-nowrap';
    b.textContent = phrase;
    b.addEventListener('click', () => sendChat(phrase));
    chatUi.quick.appendChild(b);
  });
}

// ---------- Misi harian ----------
// Daftar dan kemajuan misi dikirim server (pesan 'missions'); di sini hanya ditampilkan, selalu sebagai teks.
const missionUi = {
  panel: $('kota-missions'), openBtn: $('kota-missions-open'), badge: $('kota-missions-badge'),
  list: $('kota-missions-list'), loading: $('kota-missions-loading'), summary: $('kota-missions-summary'),
  xp: $('kota-missions-xp'), bonus: $('kota-missions-bonus')
};
const missions = { open: false, state: null };
function openMissions() {
  closeChat();
  missions.open = true;
  missionUi.panel.classList.remove('hidden');
  missionUi.openBtn.setAttribute('aria-expanded', 'true');
}
function closeMissions() {
  if (!missionUi.panel) return;
  missions.open = false;
  missionUi.panel.classList.add('hidden');
  missionUi.openBtn.setAttribute('aria-expanded', 'false');
}
function renderMissions() {
  const st = missions.state;
  if (!st) return;
  missionUi.loading.classList.add('hidden');
  missionUi.list.classList.remove('hidden');
  missionUi.list.textContent = '';
  (st.missions || []).forEach((m, i) => {
    const li = document.createElement('li');
    li.className = 'flex gap-2.5 rounded-xl px-2.5 py-2 ' + (m.done ? 'bg-success/20' : 'bg-white/5');
    const mark = document.createElement('span');
    mark.className = 'shrink-0 mt-0.5 w-6 h-6 rounded-full grid place-items-center text-xs font-black ' + (m.done ? 'bg-success text-white' : 'bg-white/15');
    if (m.done) { const ic = document.createElement('i'); ic.className = 'bi bi-check-lg'; mark.appendChild(ic); } else mark.textContent = String(i + 1);
    const body = document.createElement('div');
    body.className = 'flex-1 min-w-0';
    const head = document.createElement('div');
    head.className = 'flex items-baseline justify-between gap-2';
    const title = document.createElement('span');
    title.className = 'font-bold text-sm' + (m.done ? ' line-through decoration-white/40' : '');
    title.textContent = m.title;
    const count = document.createElement('span');
    count.className = 'shrink-0 text-[11px] font-black ' + (m.done ? 'text-success' : 'text-highlight');
    count.textContent = m.done ? 'Selesai' : (live.shown ? m.progress + '/' + m.target : '');
    head.append(title, count);
    const hint = document.createElement('p');
    hint.className = 'text-[11px] text-white/70 leading-snug mt-0.5';
    hint.textContent = m.hint;
    body.append(head, hint);
    li.append(mark, body);
    missionUi.list.appendChild(li);
  });
  const done = (st.missions || []).filter((m) => m.done).length;
  const total = (st.missions || []).length;
  missionUi.xp.textContent = String(st.missionXp || 30);
  missionUi.bonus.textContent = String(st.bonusXp || 60);
  missionUi.summary.classList.toggle('hidden', !live.shown);
  missionUi.summary.textContent = st.bonus
    ? 'Semua misi selesai! Kamu mendapat ' + st.xpToday + ' XP hari ini. Sampai besok!'
    : done + ' dari ' + total + ' misi selesai · ' + (st.xpToday || 0) + ' XP hari ini';
  missionUi.badge.textContent = st.bonus ? '✓' : done + '/' + total;
  missionUi.badge.classList.toggle('hidden', !live.shown);
}
function onMissions(m) {
  missions.state = m;
  renderMissions();
  const finished = Array.isArray(m.finished) ? m.finished : [];
  if (finished.length) {
    const bonus = finished.length > 1 && m.bonus;
    const names = bonus ? finished.slice(0, -1) : finished;
    toast('Misi selesai: ' + names.join(', ') + ' · +' + (m.missionXp || 30) * names.length + ' XP' + (bonus ? ' · Bonus semua misi +' + (m.bonusXp || 60) + ' XP!' : ''), 5000);
  }
}
// Lencana Kota (Sahabat Warga, Peziarah): kemajuan sepanjang masa dari server (pesan 'kota-progress')
const exploreUi = { box: $('kota-explore'), list: $('kota-explore-list') };
const KOTA_BADGE_INFO = [
  { key: 'SAHABAT_WARGA', field: 'warga', title: 'Sahabat Warga', icon: 'bi-people-fill', what: 'warga diajak bicara' },
  { key: 'PEZIARAH', field: 'tempat', title: 'Peziarah', icon: 'bi-geo-alt-fill', what: 'tempat dikunjungi' }
];
function onKotaProgress(m) {
  if (!exploreUi.box) return;
  exploreUi.box.classList.remove('hidden');
  exploreUi.list.textContent = '';
  const owned = Array.isArray(m.badges) ? m.badges : [];
  KOTA_BADGE_INFO.forEach((b) => {
    const p = m[b.field] || { n: 0, total: 0 };
    const done = owned.includes(b.key);
    const li = document.createElement('li');
    const head = document.createElement('div');
    head.className = 'flex items-center justify-between gap-2 text-[11px] font-bold';
    const name = document.createElement('span');
    const ic = document.createElement('i');
    ic.className = 'bi ' + (done ? 'bi-patch-check-fill text-success' : b.icon + ' text-white/60');
    name.append(ic, ' ' + b.title);
    const count = document.createElement('span');
    count.className = done ? 'text-success' : 'text-white/70';
    count.textContent = done ? 'Didapat' : p.n + '/' + p.total + ' ' + b.what;
    head.append(name, count);
    const bar = document.createElement('div');
    bar.className = 'mt-1 h-1 rounded-full bg-white/15 overflow-hidden';
    const fill = document.createElement('div');
    fill.className = 'h-full rounded-full ' + (done ? 'bg-success' : 'bg-highlight');
    fill.style.width = (p.total ? Math.min(100, Math.round(p.n * 100 / p.total)) : 0) + '%';
    bar.appendChild(fill);
    li.append(head, bar);
    exploreUi.list.appendChild(li);
  });
  const fresh = KOTA_BADGE_INFO.find((b) => b.key === m.newBadge);
  if (fresh) toast('Lencana baru: ' + fresh.title + '! Lihat di Koleksi Lencana dashboard.', 5000);
}

missionUi.openBtn.addEventListener('click', () => (missions.open ? closeMissions() : openMissions()));
$('kota-missions-close').addEventListener('click', closeMissions);
missionUi.panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMissions(); });

// ---------- Peta kota ----------
// Gambar dasar (tanah berbayang, jalan, tembok, pelataran, rumah) dibuat sekali di kanvas tersembunyi; peta kecil dan
// peta besar menyalinnya lalu menambahkan titik yang bergerak (pemain, warga, pemain lain). Utara (-z) selalu di atas.
const MAP = DESA ? { ...DESA.map, s: 2 } : { x0: -150, z0: -200, w: 360, h: 400, s: 2 }; // batas peta (meter) dan piksel per meter gambar dasar
const cityMap = { open: false, base: null, drawnAt: 0 };
const mapUi = { mini: $('kota-mini'), miniCanvas: $('kota-mini-canvas'), panel: $('kota-map'), box: $('kota-map-box'), canvas: $('kota-map-canvas'), goal: $('kota-map-goal') };
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
// Titik tujuan untuk misi "kunjungi tempat" (nama sama dengan VISIT_PLACES di kota-tempat.js)
const PLACE_POINTS = Object.fromEntries([
  ...REGIONS.map((r) => [r.name, [r.x, r.z]]),
  ['Bait Allah', [TEMPLE.x, TEMPLE.z]], ['Bukit Zaitun', [GETHSEMANE.x, GETHSEMANE.z]], ['Padang Gembala', [PASTURE.x, PASTURE.z]]
]);
// Nama tempat di peta besar: [x, z, teks, jenis] (jenis: kawasan / gerbang / alam)
const EXIT_LABELS = EXITS.map((e) => [e.x - Math.sin(Math.atan2(e.x - CENTER.x, e.z - CENTER.z)) * 10, e.z - Math.cos(Math.atan2(e.x - CENTER.x, e.z - CENTER.z)) * 10, 'Ke ' + MAP_NAMES[e.to], 'alam']);
const MAP_LABELS = DESA ? [...DESA.labels, ...EXIT_LABELS] : [
  ...EXIT_LABELS,
  ...REGIONS.map((r) => [r.x, r.z - 15, r.name, 'kawasan']),
  [TEMPLE.x, TEMPLE.z + 14, 'Bait Allah', 'kawasan'], [PLAZA.x, PLAZA.z + 19, 'Pasar Kota', 'kawasan'],
  ...GATES.map((g) => [g.x, g.z, g.name, 'gerbang']),
  [GETHSEMANE.x + 2, GETHSEMANE.z + 16, 'Getsemani', 'alam'], [172, -62, 'Bukit Zaitun', 'alam'], [110, 30, 'Lembah Kidron', 'alam'],
  [16, 80, 'Lembah Tiropeon', 'alam'], [SILOAM.x - 2, SILOAM.z + 11, 'Kolam Siloam', 'alam'], [-82, 132, 'Lembah Hinom', 'alam'],
  [PASTURE.x, PASTURE.z + 14, 'Padang Gembala', 'alam'], [IBADAT.x - 20, IBADAT.z + 4, 'Rumah Ibadat', 'kawasan'],
  [(ANTONIA.x0 + ANTONIA.x1) / 2, ANTONIA.z0 - 4, 'Benteng Antonia', 'kawasan'], [(HERODES.x0 + HERODES.x1) / 2, HERODES.z1 + 5, 'Istana Herodes', 'kawasan'],
  [GOLGOTA.x, GOLGOTA.z - 12, 'Golgota', 'alam'], [KUBUR.x, KUBUR.z + 11, 'Kubur di Taman', 'alam']
];
function buildBaseMap() {
  const { x0, z0, w, h, s: S } = MAP;
  // Tanah: satu titik per meter, warna dari tinggi dan arah lereng (cahaya dari barat laut), lalu diperbesar
  const heights = new Float32Array((w + 2) * (h + 2));
  for (let j = 0; j < h + 2; j++) for (let i = 0; i < w + 2; i++) heights[j * (w + 2) + i] = groundHeight(x0 + i - 0.5, z0 + j - 0.5);
  const small = document.createElement('canvas'); small.width = w; small.height = h;
  const sg = small.getContext('2d'), img = sg.createImageData(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const at = (a, b) => heights[(j + 1 + b) * (w + 2) + (i + 1 + a)];
    const x = x0 + i + 0.5, z = z0 + j + 0.5, hh = at(0, 0);
    const slope = (at(1, 0) - at(-1, 0)) + (at(0, 1) - at(0, -1));
    let k = Math.max(0.62, Math.min(1.15, 0.9 + slope * 0.12 + hh * 0.002));
    const inside = insideWall(x, z);
    const [r, g, b] = inside ? [214, 190, 146] : [168, 172, 116];
    if (Math.hypot(x, z) > WORLD) k *= 0.62; // di luar batas dunia (tidak bisa didatangi)
    const o = (j * w + i) * 4;
    img.data[o] = Math.min(255, r * k); img.data[o + 1] = Math.min(255, g * k); img.data[o + 2] = Math.min(255, b * k); img.data[o + 3] = 255;
  }
  sg.putImageData(img, 0, 0);
  const cv = document.createElement('canvas'); cv.width = w * S; cv.height = h * S;
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = true; g.drawImage(small, 0, 0, cv.width, cv.height);
  g.scale(S, S); g.translate(-x0, -z0); // mulai sekarang menggambar dalam satuan meter
  g.lineCap = 'round'; g.lineJoin = 'round';
  // Jalan batu
  g.strokeStyle = 'rgba(247,240,222,0.95)'; g.lineWidth = 3.6;
  Object.values(PATHS).forEach((pts) => { g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.stroke(); });
  // Pasar kota / alun-alun
  g.fillStyle = '#F2E6D0'; g.beginPath(); g.arc(CENTER.x, CENTER.z, CENTER.r, 0, Math.PI * 2); g.fill();
  if (YER) {
  g.fillStyle = '#EFE3C8'; g.beginPath(); g.arc(PENYALIN.x, PENYALIN.z, PENYALIN.r - 3, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#D8C79C'; g.fillRect(LETTER_FLOOR.x - MAX_SIDE / 2, LETTER_FLOOR.z - MAX_SIDE / 2, MAX_SIDE, MAX_SIDE); // lantai huruf Gulungan Rusak
  // Pelataran Bait Allah dan tangga
  g.fillStyle = '#EFE6D2'; g.strokeStyle = '#8C7B5A'; g.lineWidth = 1.6;
  g.fillRect(TEMPLE.x - TEMPLE.w / 2, TEMPLE.z - TEMPLE.d / 2, TEMPLE.w, TEMPLE.d);
  g.strokeRect(TEMPLE.x - TEMPLE.w / 2, TEMPLE.z - TEMPLE.d / 2, TEMPLE.w, TEMPLE.d);
  STAIRS.forEach((st) => { g.strokeStyle = '#CDBB92'; g.lineCap = 'butt'; g.lineWidth = st.w; g.beginPath(); g.moveTo(st.x1, st.z1); g.lineTo(st.x2, st.z2); g.stroke(); });
  g.lineCap = 'round';
  // Kolam
  g.fillStyle = hex(C.water);
  g.fillRect(REGIONS[0].x - 3, REGIONS[0].z - 2, 6, 4);
  g.beginPath(); g.arc(SILOAM.x, SILOAM.z, 3.5, 0, Math.PI * 2); g.fill();
  }
  // Mata air dan kolam di kota sekitar
  if (DESA) DESA.kisah.filter((k) => k.key === 'mataAirElisa').forEach((k) => { g.fillStyle = hex(C.water); g.beginPath(); g.arc(k.x, k.z, 3.5, 0, Math.PI * 2); g.fill(); });
  // Rumah dan bangunan (kotak penghalang)
  g.fillStyle = '#FBF6EA'; g.strokeStyle = 'rgba(90,70,40,0.35)'; g.lineWidth = 0.4;
  boxes.forEach((bx) => {
    if (bx.inner) return;
    g.save(); g.translate(bx.x, bx.z); g.transform(bx.c, -bx.s, bx.s, bx.c, 0, 0);
    g.fillRect(-bx.hw, -bx.hd, bx.hw * 2, bx.hd * 2); g.strokeRect(-bx.hw, -bx.hd, bx.hw * 2, bx.hd * 2);
    g.restore();
  });
  // Tembok kota (celah di gerbang) dan menara
  g.strokeStyle = '#6B5A3E'; g.lineWidth = 2.6;
  const ring = YER ? [...WALL, WALL[0]] : [];
  for (let i = 1; i < ring.length; i++) splitLine(ring[i - 1], ring[i], GATE_GAPS).forEach(([a, b]) => { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); });
  // Rumah game/materi: titik berwarna jenis di depan pintu (Menara Pantau: kuning)
  doors.forEach((d) => {
    if (d.inner) return;
    const kind = KIND[d.place.kind] || KIND.SOON;
    g.fillStyle = hex(kind.color); g.strokeStyle = kind.color === C.white ? hex(C.primaryDark) : '#FFFFFF'; g.lineWidth = 0.7;
    g.beginPath(); g.arc(d.x, d.z, 2.2, 0, Math.PI * 2); g.fill(); g.stroke();
  });
  cityMap.base = cv;
}
// Papan nama gedung permainan di peta besar: nama gedung (baris 1) dan bentuk soalnya (baris 2)
const MAP_GAME_TYPE = { LANTAI: 'Word Search', ALIM: 'TTS', TEMBOK: 'Fill the Blank', GERBANG: 'Quiz', TANGGA: 'Quiz bertingkat', QUIZ: 'Quiz', FILL_THE_BLANK: 'Fill the Blank', WORD_SEARCH: 'Word Search', CROSSWORD: 'TTS', MATERI: 'Materi', DUEL: 'Quiz 1 lawan 1' };
function mapGameTags() {
  const tags = [];
  doors.forEach((d) => {
    const k = d.place.kind;
    if ((d.inner && k !== 'GERBANG' && k !== 'DUEL') || k === 'IBADAT' || k === 'TEMBOK' || k === 'SOON' || !MAP_GAME_TYPE[k]) return; // penjaga gerbang ada di sisi dalam gerbang; Rumah Ibadat sudah bernama; Tembok mengikuti tempat kerja
    const title = k === 'GERBANG' ? d.place.name : String(d.place.title || KIND[k].label); // gerbang: nama gerbang menggantikan tulisan gerbang biasa
    tags.push({ x: d.x, z: d.z, title: title.length > 24 ? title.slice(0, 23) + '…' : title, type: k === 'GERBANG' ? 'Penjaga Gerbang · Quiz' : MAP_GAME_TYPE[k], color: (KIND[k] || KIND.SOON).color });
  });
  const site = tembok.site();
  if (site) tags.push({ x: site.x, z: site.z, title: 'Tembok Nehemia ' + site.section + '/10', type: 'Fill the Blank', color: C.highlight, square: true });
  return tags;
}
function drawGameTags(g, toX, toY, mapPx, placed) { // placed = kotak tulisan yang sudah ada, supaya papan tidak menimpanya
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const cssW = g.canvas.clientWidth || 480, px = mapPx * Math.min(1.3, Math.max(1, 420 / cssW)); // di layar HP papan sedikit diperbesar
  mapGameTags().forEach((t) => {
    const x = toX(t.x), y = toY(t.z);
    // Titik gedung
    g.fillStyle = hex(t.color); g.strokeStyle = hex(C.primaryDark); g.lineWidth = px * 0.9;
    if (t.square) { g.fillRect(x - px * 3, y - px * 3, px * 6, px * 6); g.strokeRect(x - px * 3, y - px * 3, px * 6, px * 6); }
    else { g.beginPath(); g.arc(x, y, px * 3, 0, Math.PI * 2); g.fill(); g.stroke(); }
    // Papan nama di atas titik (geser ke bawah titik bila menimpa papan lain)
    const f1 = '800 ' + Math.round(px * 4.2) + 'px Inter, sans-serif', f2 = '700 ' + Math.round(px * 3.4) + 'px Inter, sans-serif';
    g.font = f1; const w1 = g.measureText(t.title).width; g.font = f2; const w2 = g.measureText(t.type).width;
    const w = Math.max(w1, w2) + px * 6, h = px * 10.5;
    // Coba di atas, bawah, kanan, lalu kiri titik; pilih yang pertama tidak menimpa tulisan lain
    const gap = px * 5, spots = [[x, y - gap - h / 2], [x, y + gap + h / 2], [x + gap + w / 2, y], [x - gap - w / 2, y], [x, y - gap * 2 - h * 1.5], [x, y + gap * 2 + h * 1.5]];
    const hits = ([cx, cy]) => placed.some((r) => cx - w / 2 < r.x + r.w && cx + w / 2 > r.x && cy - h / 2 < r.y + r.h && cy + h / 2 > r.y);
    const [cx, cy] = spots.find((p) => !hits(p)) || spots[0];
    const left = cx - w / 2, top = cy - h / 2;
    placed.push({ x: left, y: top, w, h });
    g.fillStyle = 'rgba(18,24,88,0.92)'; g.strokeStyle = hex(t.color); g.lineWidth = px * 0.8;
    roundRect(g, left, top, w, h, px * 2.5); g.fill(); g.stroke();
    g.fillStyle = '#FFFFFF'; g.font = f1; g.fillText(t.title, cx, top + h * 0.34);
    g.fillStyle = hex(t.color === C.primary || t.color === C.roofDark ? C.highlight : t.color); g.font = f2; g.fillText(t.type, cx, top + h * 0.74);
  });
}
function missionGoal() {
  if (DESA) return null; // tempat misi "kunjungi" semuanya di Yerusalem
  const list = (missions.state && missions.state.missions) || [];
  const visit = list.find((m) => m.key === 'KUNJUNGI' && !m.done && m.place);
  return visit ? { name: visit.place, at: PLACE_POINTS[visit.place] } : null;
}
// Menggambar peta: (cx, cz) titik tengah (meter), scale piksel per meter, labels = tulis nama tempat
function paintMap(cv, cx, cz, scale, labels) {
  const g = cv.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = hex(C.primaryDark); g.fillRect(0, 0, cv.width, cv.height);
  if (!cityMap.base) return;
  const toX = (x) => cv.width / 2 + (x - cx) * scale, toY = (z) => cv.height / 2 + (z - cz) * scale;
  g.imageSmoothingEnabled = true;
  g.drawImage(cityMap.base, toX(MAP.x0), toY(MAP.z0), MAP.w * scale, MAP.h * scale);
  const px = Math.max(1, cv.width / 240); // ukuran titik mengikuti ukuran kanvas
  const placed = []; // kotak tulisan nama tempat (untuk papan nama gedung)
  if (labels) {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    MAP_LABELS.forEach(([x, z, text, kind]) => {
      if (kind === 'gerbang') return; // nama gerbang ditulis di papan Penjaga Gerbang
      const size = Math.round(px * (kind === 'kawasan' ? 5.2 : 4.4));
      g.font = (kind === 'kawasan' ? '800 ' : '700 ') + size + 'px Inter, sans-serif';
      const tw = g.measureText(text).width;
      placed.push({ x: toX(x) - tw / 2, y: toY(z) - size * 0.6, w: tw, h: size * 1.2 });
      g.lineWidth = px * 1.6; g.strokeStyle = 'rgba(255,255,255,0.9)';
      g.fillStyle = kind === 'gerbang' ? hex(C.accent) : kind === 'alam' ? hex(C.success) : hex(C.primaryDark);
      g.strokeText(text, toX(x), toY(z)); g.fillText(text, toX(x), toY(z));
    });
  }
  // Gedung Acara Mingguan: bintang oranye
  acara.points().forEach(([x, z]) => {
    const ax = toX(x), ay = toY(z), r = px * 4.5;
    g.fillStyle = hex(C.accent); g.strokeStyle = '#FFFFFF'; g.lineWidth = px * 1.2; g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(ax + Math.cos(a) * rr, ay + Math.sin(a) * rr); }
    g.closePath(); g.fill(); g.stroke();
  });
  // Tujuan misi "kunjungi tempat": lingkaran hijau; di peta kecil, panah di tepi bila tempatnya di luar layar
  const goal = missionGoal();
  if (goal && goal.at) {
    const gx = toX(goal.at[0]), gy = toY(goal.at[1]);
    const margin = px * 7, inView = gx > margin && gx < cv.width - margin && gy > margin && gy < cv.height - margin;
    g.strokeStyle = hex(C.success); g.lineWidth = px * 1.6;
    if (inView) { g.beginPath(); g.arc(gx, gy, px * 7, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(gx, gy, px * 3, 0, Math.PI * 2); g.stroke(); }
    else {
      const a = Math.atan2(gy - cv.height / 2, gx - cv.width / 2), r = Math.min(cv.width, cv.height) / 2 - margin;
      const ex = cv.width / 2 + Math.cos(a) * r, ey = cv.height / 2 + Math.sin(a) * r;
      g.fillStyle = hex(C.success); g.beginPath();
      g.moveTo(ex + Math.cos(a) * px * 5, ey + Math.sin(a) * px * 5);
      g.lineTo(ex + Math.cos(a + 2.4) * px * 4, ey + Math.sin(a + 2.4) * px * 4);
      g.lineTo(ex + Math.cos(a - 2.4) * px * 4, ey + Math.sin(a - 2.4) * px * 4);
      g.closePath(); g.fill();
    }
  }
  // Gedung permainan: di peta besar titik + papan nama; di peta kecil hanya kotak tempat kerja Tembok Nehemia
  if (labels) drawGameTags(g, toX, toY, px, placed);
  else {
    const site = tembok.site();
    if (site) {
      g.fillStyle = hex(C.highlight); g.strokeStyle = hex(C.primaryDark); g.lineWidth = px * 0.9;
      g.fillRect(toX(site.x) - px * 3, toY(site.z) - px * 3, px * 6, px * 6); g.strokeRect(toX(site.x) - px * 3, toY(site.z) - px * 3, px * 6, px * 6);
    }
  }
  // Warga yang bisa diajak bicara
  g.fillStyle = hex(C.highlight); g.strokeStyle = hex(C.primaryDark); g.lineWidth = px * 0.6;
  npcs.forEach((n) => { if (!n.talk) return; const p = n.person.group.position; g.beginPath(); g.arc(toX(p.x), toY(p.z), px * 1.8, 0, Math.PI * 2); g.fill(); g.stroke(); });
  // Pemain lain
  g.fillStyle = '#FFFFFF';
  others.forEach((o) => { const p = o.avatar.group.position; g.beginPath(); g.arc(toX(p.x), toY(p.z), px * 2.2, 0, Math.PI * 2); g.fill(); g.stroke(); });
  // Diri sendiri: segitiga Accent menunjuk arah hadap
  const sx = toX(state.x), sy = toY(state.z), hx = Math.sin(state.heading), hz = Math.cos(state.heading);
  g.fillStyle = hex(C.accent); g.strokeStyle = '#FFFFFF'; g.lineWidth = px * 0.9;
  g.beginPath();
  g.moveTo(sx + hx * px * 6, sy + hz * px * 6);
  g.lineTo(sx - hx * px * 3.5 + hz * px * 3.8, sy - hz * px * 3.5 - hx * px * 3.8);
  g.lineTo(sx - hx * px * 1.6, sy - hz * px * 1.6);
  g.lineTo(sx - hx * px * 3.5 - hz * px * 3.8, sy - hz * px * 3.5 + hx * px * 3.8);
  g.closePath(); g.fill(); g.stroke();
}
function fitCanvas(cv, cssW, cssH) {
  const dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.round(cssW * dpr), h = Math.round(cssH * dpr);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
}
function drawMini() {
  if (!mapUi.mini) return;
  const r = mapUi.mini.getBoundingClientRect();
  if (!r.width) return;
  fitCanvas(mapUi.miniCanvas, r.width - 4, r.height - 4);
  const view = 110; // lebar daerah yang terlihat (meter)
  paintMap(mapUi.miniCanvas, state.x, state.z, mapUi.miniCanvas.width / view, false);
}
function drawBigMap() {
  // Ukuran dari lebar kotak dan sisa tinggi layar (judul dan keterangan di atas-bawah peta ikut dihitung)
  const box = mapUi.box.getBoundingClientRect(), shell = mapUi.box.parentElement.getBoundingClientRect();
  const spareH = window.innerHeight * 0.98 - (shell.height - box.height) - 40;
  const w = Math.max(200, Math.min(box.width - 24, spareH * MAP.w / MAP.h));
  const h = w * MAP.h / MAP.w;
  mapUi.canvas.style.width = w + 'px'; mapUi.canvas.style.height = h + 'px';
  fitCanvas(mapUi.canvas, w, h);
  paintMap(mapUi.canvas, MAP.x0 + MAP.w / 2, MAP.z0 + MAP.h / 2, mapUi.canvas.width / MAP.w, true);
}
function openMap() {
  closeChat(); closeMissions();
  cityMap.open = true;
  mapUi.panel.classList.remove('hidden');
  mapUi.mini.setAttribute('aria-expanded', 'true');
  const goal = missionGoal();
  mapUi.goal.classList.toggle('hidden', !goal);
  drawBigMap();
  $('kota-map-close').focus();
}
function closeMap() {
  if (!cityMap.open) return;
  cityMap.open = false;
  mapUi.panel.classList.add('hidden');
  mapUi.mini.setAttribute('aria-expanded', 'false');
}
function toggleMap() { if (cityMap.open) closeMap(); else openMap(); }
mapUi.mini.addEventListener('click', openMap);
$('kota-map-close').addEventListener('click', closeMap);
mapUi.panel.addEventListener('click', (e) => { if (e.target === mapUi.panel) closeMap(); }); // ketuk di luar kotak peta
// Gambar dasar dibuat sesudah kota tampil, supaya layar memuat tidak bertambah lama
setTimeout(() => { buildBaseMap(); drawMini(); }, 60);

// Tiba dengan keledai (atau masih menunggang sebelum memuat ulang halaman)
if (sessionStorage.getItem('kota-keledai') === '1') setRiding(true, true);
connectLive();

window.__kota = { peta: MAP_KEY, state, acara: () => acara.debug(), koleksi: () => koleksi.debug(), cuaca: () => cuaca.debug(), lampu: () => lampu.count(), suara: () => suara.debug(), setCuaca: (p) => cuaca.set(p), lantai: () => lantai.debug(), tembok: () => tembok.debug(), gerbang: () => gerbang.debug(), duel: () => duel.debug(), alim: () => alim.debug(), belajar: () => belajar.debug(), map: () => ({ base: !!cityMap.base, open: cityMap.open, goal: missionGoal() }), ground: () => +heightAt(state.x, state.z).toFixed(2), inside: () => insideWall(state.x, state.z), missions: () => missions.state, explore: () => exploreUi.list ? exploreUi.list.textContent : null, doors: () => doors.map((d) => ({ x: d.x, z: d.z, yaw: d.yaw, kind: d.place.kind, title: d.place.title, done: isDone(d.place), text: d.place.kind === 'TANGGA' ? '' : progressText(d.place) })), stars: () => stars.length, others: () => [...others.values()].map((o) => ({ x: +o.avatar.group.position.x.toFixed(1), z: +o.avatar.group.position.z.toFixed(1) })), live, npcs: () => npcs.length, models: () => Object.keys(models).filter((k) => models[k]), place: () => placeName(state.x, state.z).name, chat: () => ({ muted: chat.muted, log: chat.log.map((c) => ({ name: c.name, text: c.text, mine: c.mine, m: c.m, u: c.u })), unread: chat.unread, bubbles: bubbles.size, hidden: hiddenList().length, rows: chatUi.log.querySelectorAll('[data-chat]').length }), talkers: () => npcs.filter((n) => n.talk).map((n) => ({ name: n.talk.name, x: +n.person.group.position.x.toFixed(1), z: +n.person.group.position.z.toFixed(1) })), talk: () => ({ open: talk.open, name: talk.npc ? talk.npc.talk.name : null, page: talk.page, text: talkUi.text.textContent, suggest: talk.door ? talk.door.place.title : null, prompt: ui.enter.classList.contains('hidden') ? null : ui.enterLabel.textContent + ': ' + ui.enterTitle.textContent }) };

// ---------- Lampu malam: gerbang, alun-alun, dan depan gedung/tempat kisah ----------
(function pasangLampu() {
  const lit = [];
  const luang = (x, z, r = 0.7) => {
    if (colliders.some((c) => c.lv === undefined && Math.hypot(x - c.x, z - c.z) < c.r + r)) return false;
    if (boxes.some((b) => { if (b.lv !== undefined) return false; const wx = x - b.x, wz = z - b.z; return Math.abs(wx * b.c - wz * b.s) < b.hw + r && Math.abs(wx * b.s + wz * b.c) < b.hd + r; })) return false;
    if (lines.some((l) => { const dx = l.x2 - l.x1, dz = l.z2 - l.z1, len2 = dx * dx + dz * dz || 1; const t = Math.max(0, Math.min(1, ((x - l.x1) * dx + (z - l.z1) * dz) / len2)); return Math.hypot(x - l.x1 - dx * t, z - l.z1 - dz * t) < l.r + r; })) return false;
    return !lit.some(([lx, lz]) => Math.hypot(x - lx, z - lz) < 4);
  };
  const pasang = (x, z, opts) => { lampu.add(x, heightAt(x, z), z, opts); lit.push([x, z]); };
  torchSpots.forEach(([x, gy, z]) => { lampu.add(x, gy, z, { wall: true, h: 3.6 }); lit.push([x, z]); });
  // Empat obor di tepi alun-alun
  const pusat = YER ? PLAZA : CENTER, rr = YER ? 10.5 : CENTER.r - 1.5;
  let diAlun = 0;
  for (let i = 0; i < 16 && diAlun < 4; i++) {
    const a = (i % 2 ? 0.25 : 0) + Math.floor(i / 2) * 0.5; // coba arah utama dulu, lalu diagonal
    const x = pusat.x + Math.cos(a * Math.PI) * rr, z = pusat.z + Math.sin(a * Math.PI) * rr;
    if (luang(x, z) && !lit.some(([lx, lz]) => Math.hypot(x - lx, z - lz) < 7)) { pasang(x, z); diAlun++; }
  }
  // Satu obor di samping pintu gedung, tempat kisah, dan jalan keluar kota
  const SKIP = ['TANDAI', 'KELEDAI', 'RAK', 'MEJA'];
  doors.forEach((d) => {
    if (d.inner || d.level || SKIP.includes(d.place.kind)) return;
    const px = Math.cos(d.yaw), pz = -Math.sin(d.yaw);
    for (const side of [1, -1]) {
      const x = d.x + px * side * 1.9, z = d.z + pz * side * 1.9;
      if (luang(x, z)) { pasang(x, z); break; }
    }
  });
  lampu.finish();
})();

// ---------- Koleksi Gulungan: potongan di tempat yang bebas dari bangunan, pagar, benda, dan pintu ----------
const koleksi = createKoleksi({ THREE, scene, heightAt, mapKey: MAP_KEY, loggedIn: !!data.loggedIn, toast,
  bebas: (x, z, r) => {
    if (Math.hypot(x, z) > WORLD - 6) return false;
    if (colliders.some((c) => c.lv === undefined && Math.hypot(x - c.x, z - c.z) < c.r + r)) return false;
    if (boxes.some((b) => { if (b.lv !== undefined) return false; const wx = x - b.x, wz = z - b.z; return Math.abs(wx * b.c - wz * b.s) < b.hw + r && Math.abs(wx * b.s + wz * b.c) < b.hd + r; })) return false;
    if (lines.some((l) => { const dx = l.x2 - l.x1, dz = l.z2 - l.z1, len2 = dx * dx + dz * dz || 1; const t = Math.max(0, Math.min(1, ((x - l.x1) * dx + (z - l.z1) * dz) / len2)); return Math.hypot(x - l.x1 - dx * t, z - l.z1 - dz * t) < l.r + r; })) return false;
    return !doors.some((d) => Math.hypot(d.x - x, d.z - z) < 3);
  } });

applyQuality();
renderLangit();
const clock = new THREE.Clock();
let first = true;
renderer.setAnimationLoop(() => {
  const dt = Math.min(0.05, clock.getDelta());
  update(dt, clock.elapsedTime);
  lantai.update(dt);
  tembok.update(dt);
  scribeQuills.forEach((q) => { const k = clock.elapsedTime * 2.4 + q.phase; q.m.position.x = q.x0 + Math.sin(k) * 0.12; q.m.rotation.z = 0.5 + Math.sin(k * 1.7) * 0.18; });
  updateLive(dt, clock.elapsedTime);
  renderer.render(scene, camera);
  if (first) { first = false; ui.loading.classList.add('hidden'); if (YER) panduan.autoStart({ lewati: !!duelParam }); }
});
