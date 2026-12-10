// Kota Logos: dunia 3D bertema Alkitab. Pemain berjalan di kota dan masuk gedung untuk membuka game/materi yang sudah terbit.
// Semua bentuk 3D dibuat dari bentuk dasar Three.js (tanpa model atau gambar dari luar).
import * as THREE from 'three';

const data = JSON.parse(document.getElementById('kota-data').textContent);
const $ = (id) => document.getElementById(id);

// ---------- Warna (palet Logos LAB untuk penanda; warna alam untuk lingkungan) ----------
const C = {
  primary: 0x1A237E, primaryDark: 0x121858, accent: 0xFF5722, highlight: 0xFFC107, success: 0x16A34A, white: 0xFFFFFF,
  sand: 0xE9DCB8, sandDark: 0xD8C79C, stone: 0xCDBB92, wall: 0xF3EAD3, grass: 0x9BB96A, olive: 0x6E8B47, trunk: 0x7A5B3A,
  water: 0x4FA3D9, skin: 0xE8B98A, roofDark: 0xB89B6A
};

// Gaya gedung per jenis proyek: warna atap/tenda dan label
const KIND = {
  QUIZ: { color: C.accent, label: 'Quiz', icon: '?' },
  FILL_THE_BLANK: { color: C.highlight, label: 'Isi Kata', icon: '_' },
  WORD_SEARCH: { color: C.success, label: 'Cari Kata', icon: 'Aa' },
  CROSSWORD: { color: C.primary, label: 'TTS', icon: '#' },
  ADVENTURE: { color: C.primaryDark, label: 'Petualangan', icon: '→' },
  MATERI: { color: C.white, label: 'Materi', icon: '¶' },
  TANGGA: { color: C.highlight, label: 'Tangga Yakub', icon: '▲' },
  SOON: { color: C.roofDark, label: 'Segera hadir', icon: '…' }
};

// Empat wilayah di sekitar alun-alun
const REGIONS = [
  { name: 'Betlehem', x: -34, z: -30, verse: 'Kota Daud, tempat Yesus lahir' },
  { name: 'Nazaret', x: 34, z: -30, verse: 'Kota masa kecil Yesus' },
  { name: 'Danau Galilea', x: 34, z: 32, verse: 'Tempat Yesus memanggil para murid' },
  { name: 'Yerusalem', x: -34, z: 32, verse: 'Kota kudus' }
];
const SLOTS = [[-9, -8], [9, -8], [-11, 6], [11, 6], [0, -13], [0, 12]]; // posisi gedung relatif ke pusat wilayah
const WORLD = 70; // batas dunia: -70..70

// ---------- Elemen tampilan ----------
const ui = {
  loading: $('kota-loading'), error: $('kota-error'), region: $('kota-region'), toast: $('kota-toast'),
  enter: $('kota-enter'), enterTitle: $('kota-enter-title'), enterKind: $('kota-enter-kind'), enterBtn: $('kota-enter-btn'),
  list: $('kota-list'), listBody: $('kota-list-body'), quality: $('kota-quality'), joy: $('kota-joy'), knob: $('kota-knob'),
  jump: $('kota-jump'), tangga: $('kota-tangga'), enterProgress: $('kota-enter-progress'), online: $('kota-online'), onlineText: $('kota-online-text')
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
renderer.domElement.setAttribute('aria-label', 'Dunia 3D Kota Logos');
renderer.domElement.style.touchAction = 'none';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xBFE3F5);
scene.fog = new THREE.Fog(0xBFE3F5, 70, 150);
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 400);

const hemi = new THREE.HemisphereLight(0xFFFFFF, 0xC9B98F, 1.1);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xFFF4DD, 1.6);
sun.position.set(30, 50, 20);
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 140 });
scene.add(sun, sun.target);

function applyQuality() {
  renderer.setPixelRatio(lightMode ? 1 : Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = !lightMode;
  sun.castShadow = !lightMode;
  ui.quality.textContent = lightMode ? 'Grafik: Ringan' : 'Grafik: Bagus';
  scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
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
  g.fillStyle = sub; g.font = '800 34px Poppins, Inter, sans-serif';
  g.fillText(lines[0], width / 2, 50);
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

// ---------- Tanah, jalan, alun-alun ----------
const ground = mesh(new THREE.CircleGeometry(WORLD + 30, 64), C.sand, 0, 0, 0);
ground.rotation.x = -Math.PI / 2; ground.castShadow = false;
scene.add(ground);
// Rumput di tepi wilayah
REGIONS.forEach((r) => {
  const patch = mesh(new THREE.CircleGeometry(19, 40), C.grass, r.x, 0.01, r.z);
  patch.rotation.x = -Math.PI / 2; patch.castShadow = false; scene.add(patch);
});
// Jalan batu dari alun-alun ke tiap wilayah
REGIONS.forEach((r) => {
  const len = Math.hypot(r.x, r.z) - 8;
  const road = mesh(new THREE.BoxGeometry(4, 0.06, len), C.stone, r.x / 2, 0.03, r.z / 2);
  road.rotation.y = Math.atan2(r.x, r.z); road.castShadow = false; scene.add(road);
});
// Alun-alun: lantai bundar, sumur di tengah, papan nama kota
const plaza = mesh(new THREE.CylinderGeometry(12, 12, 0.12, 48), C.sandDark, 0, 0.06, 0);
plaza.castShadow = false; scene.add(plaza);
const well = new THREE.Group();
well.add(mesh(new THREE.CylinderGeometry(1.8, 2, 1.1, 20), C.wall, 0, 0.55, 0));
well.add(mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.05, 20), C.water, 0, 1.08, 0));
[-1.5, 1.5].forEach((x) => well.add(mesh(new THREE.BoxGeometry(0.25, 2.2, 0.25), C.trunk, x, 1.6, 0)));
solids.push(well);
well.add(mesh(new THREE.BoxGeometry(3.6, 0.3, 1.6), C.accent, 0, 2.8, 0));
scene.add(well);
colliders.push({ x: 0, z: 0, r: 2.4 });
const cityName = label(['SELAMAT DATANG DI', 'Kota Logos'], { width: 600 });
cityName.position.set(0, 5.6, 0);
scene.add(cityName);

// ---------- Kemajuan pemain ----------
// place.progress hanya ada jika pemain login: game = level lulus/total, materi = selesai (0/1) + persen baca
function isDone(place) { return !!place.progress && place.progress.total > 0 && place.progress.done >= place.progress.total; }
function progressText(place) {
  const pr = place.progress;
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
// Bintang emas berputar di atas gedung yang sudah selesai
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

// ---------- Gedung ----------
const doors = []; // { x, z, place }
function building(place, x, z, faceX, faceZ) {
  const kind = KIND[place.kind] || KIND.SOON;
  const g = new THREE.Group();
  const soon = place.kind === 'SOON';
  const w = 6, d = 5, h = soon ? 3.4 : 4.4;
  g.add(mesh(new THREE.BoxGeometry(w, h, d), soon ? C.stone : C.wall, 0, h / 2, 0));
  g.add(mesh(new THREE.BoxGeometry(w + 0.4, 0.35, d + 0.4), soon ? C.roofDark : C.sandDark, 0, h + 0.17, 0)); // atap datar
  if (!soon) {
    // Tenda berwarna di atas pintu dan pita di atap (warna menandai jenis game)
    const awning = mesh(new THREE.BoxGeometry(3.2, 0.18, 1.4), kind.color, 0, 2.9, d / 2 + 0.6);
    awning.rotation.x = 0.25; g.add(awning);
    g.add(mesh(new THREE.BoxGeometry(w + 0.5, 0.25, d + 0.5), kind.color, 0, h + 0.47, 0));
    g.add(mesh(new THREE.BoxGeometry(1.6, 2.4, 0.15), C.trunk, 0, 1.2, d / 2 + 0.03));
    // Lampu pintu bercahaya
    const lamp = mesh(new THREE.SphereGeometry(0.22, 12, 8), C.highlight, 1.2, 2.6, d / 2 + 0.2, { emissive: C.highlight, emissiveIntensity: 0.8 });
    g.add(lamp);
  } else {
    g.add(mesh(new THREE.BoxGeometry(1.6, 2.2, 0.15), C.roofDark, 0, 1.1, d / 2 + 0.03));
  }
  // Jendela kecil
  [-2, 2].forEach((wx) => g.add(mesh(new THREE.BoxGeometry(0.8, 0.8, 0.1), C.primaryDark, wx, h * 0.62, d / 2 + 0.02)));
  g.position.set(x, 0, z);
  g.rotation.y = Math.atan2(faceX - x, faceZ - z);
  scene.add(g); solids.push(g);
  colliders.push({ x, z, r: 3.6 });
  const extra = soon ? '' : progressText(place);
  const head = kind.label.toUpperCase() + (extra ? ' · ' + extra.toUpperCase() : '');
  const sign = label([head, place.title], soon ? { bg: 'rgba(100,116,139,0.85)', sub: '#E2E8F0' } : { progress: progressRatio(place), sub: isDone(place) ? '#86EFAC' : '#FFC107' });
  sign.position.set(x, h + 2.2, z);
  scene.add(sign);
  if (!soon && isDone(place)) {
    const star = starMesh();
    star.position.set(x, h + 4.3, z);
    scene.add(star); stars.push(star);
  }
  if (!soon) {
    const dir = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), g.rotation.y);
    // yaw: arah kamera supaya pemain terlihat dari belakang, menghadap pintu
    doors.push({ x: x + dir.x * (d / 2 + 1.6), z: z + dir.z * (d / 2 + 1.6), yaw: Math.atan2(dir.x, dir.z), place, region: place.region });
  }
}

// Menara Tangga Yakub di utara alun-alun (hanya jika ada Quiz yang terbit)
function tower() {
  const quizzes = data.places.filter((p) => p.kind === 'QUIZ');
  if (!quizzes.length) return;
  const g = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const s = 4.2 - i * 0.42;
    g.add(mesh(new THREE.BoxGeometry(s, 1.4, s), i % 2 ? C.wall : C.stone, 0, 0.7 + i * 1.4, 0));
    // Anak tangga melingkar
    const a = i * 1.1;
    g.add(mesh(new THREE.BoxGeometry(1.2, 0.2, 0.6), C.highlight, Math.cos(a) * (s / 2 + 0.4), 1.2 + i * 1.4, Math.sin(a) * (s / 2 + 0.4)));
  }
  g.add(mesh(new THREE.OctahedronGeometry(0.8), C.highlight, 0, 11.2, 0, { emissive: C.highlight, emissiveIntensity: 0.6 }));
  g.position.set(0, 0, -20);
  scene.add(g); solids.push(g);
  colliders.push({ x: 0, z: -20, r: 2.8 });
  const sign = label(['MENARA', 'Tangga Yakub']);
  sign.position.set(0, 13.4, -20);
  scene.add(sign);
  doors.push({ x: 0, z: -16.4, yaw: 0, place: { kind: 'TANGGA', title: 'Tangga Yakub', quizzes }, region: null });
}

// Bagi proyek terbit ke empat wilayah bergantian; slot kosong diisi rumah "Segera hadir"
const perRegion = REGIONS.map(() => []);
data.places.forEach((p, i) => perRegion[i % REGIONS.length].push(p));
REGIONS.forEach((r, ri) => {
  const list = perRegion[ri];
  const count = Math.max(3, Math.min(SLOTS.length, list.length));
  for (let s = 0; s < count; s++) {
    const [ox, oz] = SLOTS[s];
    const place = list[s] ? { ...list[s], region: r.name } : { kind: 'SOON', title: 'Segera hadir', region: r.name };
    building(place, r.x + ox, r.z + oz, r.x, r.z);
  }
  const sign = label(['WILAYAH', r.name], { bg: 'rgba(255,87,34,0.9)', sub: '#FFF7ED' });
  sign.position.set(r.x, 5, r.z); sign.scale.multiplyScalar(0.75); scene.add(sign);
  scene.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, 4.2, 8), C.trunk, r.x, 2.1, r.z));
  colliders.push({ x: r.x, z: r.z, r: 0.3 });
});
tower();

// Danau Galilea dengan perahu kecil
const lake = mesh(new THREE.CircleGeometry(11, 40), C.water, 52, 0.04, 52, { transparent: true, opacity: 0.9 });
lake.rotation.x = -Math.PI / 2; lake.castShadow = false; scene.add(lake);
colliders.push({ x: 52, z: 52, r: 11 });
const boat = new THREE.Group();
boat.add(mesh(new THREE.BoxGeometry(3, 0.5, 1.1), C.trunk, 0, 0.3, 0));
boat.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6), C.trunk, 0, 1.6, 0));
boat.add(mesh(new THREE.BoxGeometry(0.05, 1.6, 1.2), C.white, 0.15, 1.8, 0));
boat.position.set(50, 0, 50); scene.add(boat);
// Tembok Yerusalem (setengah lingkaran rendah di belakang wilayah)
for (let i = 0; i < 9; i++) {
  const a = Math.PI * 0.55 + (i / 8) * Math.PI * 0.9;
  const wx = -34 + Math.cos(a) * 21, wz = 32 + Math.sin(a) * 21;
  const seg = mesh(new THREE.BoxGeometry(5, 2.6, 1), C.stone, wx, 1.3, wz);
  seg.rotation.y = -a + Math.PI / 2; scene.add(seg); solids.push(seg);
  colliders.push({ x: wx, z: wz, r: 2.2 });
}
// Pohon zaitun dan batu acak (posisi tetap supaya kota selalu sama)
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
for (let i = 0; i < 70; i++) {
  const a = rand() * Math.PI * 2, dist = 16 + rand() * 50;
  const x = Math.cos(a) * dist, z = Math.sin(a) * dist;
  const blocked = colliders.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 3) ||
    REGIONS.some((r) => Math.abs(Math.atan2(r.x, r.z) - Math.atan2(x, z)) < 0.08); // jangan di jalan
  if (blocked) continue;
  if (rand() < 0.75) {
    const t = new THREE.Group();
    t.add(mesh(new THREE.CylinderGeometry(0.25, 0.35, 1.8, 7), C.trunk, 0, 0.9, 0));
    t.add(mesh(new THREE.IcosahedronGeometry(1.4 + rand() * 0.6, 0), C.olive, 0, 2.4, 0));
    t.position.set(x, 0, z); scene.add(t);
    colliders.push({ x, z, r: 0.8 });
  } else {
    const rock = mesh(new THREE.DodecahedronGeometry(0.6 + rand() * 0.6, 0), C.stone, x, 0.3, z);
    rock.rotation.set(rand(), rand(), rand()); scene.add(rock);
  }
}
// Awan
const clouds = [];
for (let i = 0; i < 9; i++) {
  const c = new THREE.Group();
  for (let k = 0; k < 3; k++) c.add(mesh(new THREE.SphereGeometry(2 + rand() * 1.5, 10, 8), C.white, k * 2.4 - 2.4, rand(), 0));
  c.children.forEach((m) => { m.castShadow = false; });
  c.position.set(rand() * 160 - 80, 26 + rand() * 8, rand() * 160 - 80);
  scene.add(c); clouds.push(c);
}

// ---------- Pemain ----------
// Tokoh dibuat oleh satu fungsi, dipakai untuk pemain sendiri dan pemain lain
function makeAvatar(bodyColor, scarfColor, name, tagBg) {
  const g = new THREE.Group();
  const b = mesh(new THREE.CapsuleGeometry(0.55, 0.9, 4, 10), bodyColor, 0, 1.05, 0);
  const h = mesh(new THREE.SphereGeometry(0.48, 16, 12), C.skin, 0, 2.2, 0);
  const sc = mesh(new THREE.TorusGeometry(0.42, 0.12, 6, 14), scarfColor, 0, 1.75, 0);
  sc.rotation.x = Math.PI / 2;
  const eyeL = mesh(new THREE.SphereGeometry(0.07, 6, 6), C.primaryDark, -0.17, 2.28, 0.42);
  const eyeR = mesh(new THREE.SphereGeometry(0.07, 6, 6), C.primaryDark, 0.17, 2.28, 0.42);
  g.add(b, h, sc, eyeL, eyeR);
  const tag = label(['', name], { bg: tagBg, width: 360 });
  tag.scale.set(1.7, 0.75, 1); tag.position.y = 2.9;
  g.add(tag);
  signs.splice(signs.indexOf(tag), 1); // nama tokoh selalu tampil
  return { group: g, body: b, head: h, tag };
}
const me = makeAvatar(C.accent, C.highlight, data.playerName, 'rgba(18,24,88,0.75)');
const player = me.group, body = me.body, head = me.head;
scene.add(player);

const state = { x: 0, z: 15, y: 0, vy: 0, heading: Math.PI, yaw: 0, pitch: 0.42, dist: 10, region: null, door: null };
// Kembali ke posisi terakhir setelah keluar dari gedung
try {
  const saved = JSON.parse(sessionStorage.getItem('kota-posisi') || 'null');
  if (saved) Object.assign(state, { x: saved.x, z: saved.z, heading: saved.heading, yaw: saved.yaw });
} catch (e) { /* abaikan */ }

// ---------- Masukan (keyboard, joystick, geser kamera) ----------
const keys = {};
const input = { jx: 0, jz: 0, jump: false };
window.addEventListener('keydown', (e) => {
  if (e.target.closest && e.target.closest('input,textarea,select')) return;
  keys[e.code] = true;
  if (e.code === 'Space') { input.jump = true; e.preventDefault(); }
  if (e.code === 'KeyE' || e.code === 'Enter') enterDoor();
  if (e.code === 'KeyT') { e.preventDefault(); openChat(true); }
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

// Geser layar untuk memutar kamera, roda mouse / cubit untuk zoom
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
renderer.domElement.addEventListener('wheel', (e) => { e.preventDefault(); state.dist = Math.max(5, Math.min(18, state.dist + e.deltaY * 0.01)); }, { passive: false });

// ---------- Masuk gedung ----------
function placeUrl(place) {
  if (place.kind === 'MATERI') return '/materi/' + place.id;
  return '/play/' + place.id;
}
function enterDoor() {
  const door = state.door;
  if (!door) return;
  savePosition();
  if (door.place.kind === 'TANGGA') { openTangga(door.place.quizzes); return; }
  window.location.href = placeUrl(door.place);
}
function savePosition() {
  sessionStorage.setItem('kota-posisi', JSON.stringify({ x: state.x, z: state.z, heading: state.heading, yaw: state.yaw }));
}
ui.enterBtn.addEventListener('click', enterDoor);

// Pilihan Quiz untuk Tangga Yakub
function openTangga(quizzes) {
  const list = $('kota-tangga-list');
  list.textContent = '';
  quizzes.forEach((q) => {
    const a = document.createElement('a');
    a.href = '/play/' + q.id + '/tangga';
    a.className = 'flex items-center gap-3 rounded-xl bg-white/10 hover:bg-white/20 px-4 py-3 font-bold transition-colors';
    const icon = document.createElement('i'); icon.className = 'bi bi-bar-chart-steps text-highlight';
    const span = document.createElement('span'); span.className = 'flex-1 truncate'; span.textContent = q.title;
    a.append(icon, span);
    list.appendChild(a);
  });
  ui.tangga.classList.remove('hidden');
}
$('kota-tangga-close').addEventListener('click', () => ui.tangga.classList.add('hidden'));
// Gabung ruang Tangga Yakub bersama dengan kode dari teman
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

// Daftar gedung (cara lain tanpa berjalan, juga untuk pembaca layar)
function buildList() {
  ui.listBody.textContent = '';
  const items = doors.filter((d) => d.place.kind !== 'TANGGA');
  if (!items.length) {
    const p = document.createElement('p'); p.className = 'text-sm text-white/70'; p.textContent = 'Belum ada game atau materi yang terbit.';
    ui.listBody.appendChild(p);
  }
  items.forEach((d) => {
    const row = document.createElement('div');
    row.className = 'flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2';
    const text = document.createElement('div'); text.className = 'flex-1 min-w-0';
    const t = document.createElement('div'); t.className = 'font-bold truncate'; t.textContent = d.place.title;
    const s = document.createElement('div'); s.className = 'text-[11px] uppercase tracking-widest text-highlight';
    const extra = progressText(d.place);
    s.textContent = (KIND[d.place.kind] || KIND.SOON).label + ' · ' + d.region + (extra ? ' · ' + extra : '');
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
    go.addEventListener('click', () => { state.x = d.x; state.z = d.z; state.yaw = d.yaw; state.heading = d.yaw + Math.PI; ui.list.classList.add('hidden'); });
    const open = document.createElement('a');
    open.href = placeUrl(d.place); open.className = 'shrink-0 text-xs font-black uppercase tracking-widest bg-accent hover:bg-accent-hover rounded-lg px-3 py-2';
    open.textContent = 'Masuk';
    open.addEventListener('click', savePosition);
    row.append(text, go, open);
    ui.listBody.appendChild(row);
  });
}
buildList();
const coarse = window.matchMedia('(pointer: coarse)').matches;
(function summary() {
  const bar = $('kota-progress-bar');
  if (!bar) return; // tamu: tautan masuk akun sudah tampil
  const items = data.places.filter((p) => p.progress);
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
function toast(text) {
  ui.toast.textContent = text;
  ui.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ui.toast.classList.add('hidden'), 2600);
}

const ray = new THREE.Raycaster();
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function update(dt, t) {
  // Saat Daftar Gedung / Menara terbuka, pemain diam supaya tidak berjalan tanpa sengaja
  const paused = !ui.list.classList.contains('hidden') || !ui.tangga.classList.contains('hidden');
  if (paused) { input.jx = input.jz = 0; input.jump = false; }
  // Arah gerak mengikuti arah kamera
  const k = paused ? {} : keys;
  let fx = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + input.jx;
  let fz = (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0) + input.jz;
  const len = Math.hypot(fx, fz);
  const running = k.ShiftLeft || k.ShiftRight || Math.hypot(input.jx, input.jz) > 0.92;
  let moving = false;
  if (len > 0.08) {
    fx /= Math.max(1, len); fz /= Math.max(1, len);
    const sin = Math.sin(state.yaw), cos = Math.cos(state.yaw);
    const wx = fx * cos + fz * sin, wz = -fx * sin + fz * cos;
    const speed = (running ? 11 : 6.5) * Math.min(1, len);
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
  // Tabrakan sederhana dengan gedung, pohon, tembok, danau
  colliders.forEach((c) => {
    const dx = state.x - c.x, dz = state.z - c.z, dist = Math.hypot(dx, dz), min = c.r + 0.6;
    if (dist < min && dist > 0.0001) { state.x = c.x + dx / dist * min; state.z = c.z + dz / dist * min; }
  });
  const fromCenter = Math.hypot(state.x, state.z);
  if (fromCenter > WORLD) { state.x *= WORLD / fromCenter; state.z *= WORLD / fromCenter; }
  // Lompat
  if (input.jump && state.y <= 0.001) state.vy = 7.5;
  input.jump = false;
  state.vy -= 22 * dt; state.y = Math.max(0, state.y + state.vy * dt);
  if (state.y === 0) state.vy = 0;

  player.position.set(state.x, state.y, state.z);
  let diff = state.heading - player.rotation.y;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  player.rotation.y += diff * Math.min(1, dt * 12);
  const bob = moving && state.y === 0 ? Math.sin(t * (running ? 18 : 12)) * 0.08 : 0;
  body.position.y = 1.05 + bob; head.position.y = 2.2 + bob * 1.2;

  // Kamera orang ketiga
  const aim = new THREE.Vector3(state.x, state.y + 1.8, state.z);
  const back = new THREE.Vector3(Math.sin(state.yaw) * Math.cos(state.pitch), Math.sin(state.pitch), Math.cos(state.yaw) * Math.cos(state.pitch));
  // Jika ada bangunan di antara pemain dan kamera, dekatkan kamera supaya tidak masuk ke dalam dinding
  ray.set(aim, back); ray.far = state.dist;
  const hit = ray.intersectObjects(solids, true)[0];
  const camDist = hit ? Math.max(1.5, hit.distance - 0.4) : state.dist;
  const target = aim.clone().addScaledVector(back, camDist);
  camera.position.lerp(target, hit ? 1 : Math.min(1, dt * 8));
  camera.lookAt(state.x, state.y + 1.8, state.z);
  sun.position.set(state.x + 30, 50, state.z + 20); sun.target.position.set(state.x, 0, state.z);

  // Wilayah sekarang
  const here = Math.hypot(state.x, state.z) < 17 ? 'Alun-alun Kota' : (REGIONS.find((r) => Math.hypot(r.x - state.x, r.z - state.z) < 22) || {}).name || 'Padang';
  if (here !== state.region) {
    state.region = here;
    ui.region.textContent = here;
    const reg = REGIONS.find((r) => r.name === here);
    toast(reg ? 'Selamat datang di ' + reg.name + ' · ' + reg.verse : here);
  }
  // Pintu terdekat
  let near = null, best = 3.2;
  doors.forEach((d) => { const dd = Math.hypot(d.x - state.x, d.z - state.z); if (dd < best) { best = dd; near = d; } });
  if (near !== state.door) {
    state.door = near;
    if (near) {
      ui.enterTitle.textContent = near.place.title;
      ui.enterKind.textContent = (KIND[near.place.kind] || KIND.SOON).label;
      const extra = near.place.kind === 'TANGGA' ? '' : progressText(near.place);
      ui.enterProgress.textContent = extra;
      ui.enterProgress.classList.toggle('hidden', !extra);
      ui.enter.classList.remove('hidden');
      if (navigator.vibrate && coarse) navigator.vibrate(15); // getar singkat di HP saat sampai di pintu
    } else ui.enter.classList.add('hidden');
  }
  signs.forEach((sp) => { sp.visible = camera.position.distanceTo(sp.position) > 7; });
  // Awan dan perahu bergerak pelan (diam jika pengguna memilih mengurangi gerakan)
  if (reduceMotion) return;
  stars.forEach((st) => { st.rotation.y = t * 1.5; st.position.y += Math.sin(t * 2) * 0.004; });
  clouds.forEach((c) => { c.position.x += dt * 1.2; if (c.position.x > 90) c.position.x = -90; });
  boat.position.set(52 + Math.cos(t * 0.2) * 6, Math.sin(t * 1.5) * 0.08, 52 + Math.sin(t * 0.2) * 6);
  boat.rotation.y = -t * 0.2;
}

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
    if (m.t === 'hi') { live.you = m.you; live.shown = m.shown; }
    else if (m.t === 'moved-away') { live.stopped = true; toast('Kota Logos dibuka di tab lain. Tokohmu sekarang ada di sana.'); }
    else if (m.t === 'full') { live.stopped = true; toast('Kota sedang ramai. Kamu bermain sendiri dulu.'); }
    else if (m.t === 'snap') applySnapshot(m);
    else if (m.t === 'chat') onChat(m, true);
    else if (m.t === 'chat-hist') { chat.log.length = 0; clearChatLog(); (m.items || []).forEach((c) => onChat(c, false)); }
    else if (m.t === 'chat-slow') chatNote('Tunggu sebentar sebelum mengirim pesan lagi.');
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
  (m.players || []).forEach((p) => {
    if (p.i === live.you) return;
    ids.add(p.i);
    let o = others.get(p.i);
    if (!o) {
      const [bodyColor, scarfColor] = colorFor(p.i);
      const avatar = makeAvatar(bodyColor, scarfColor, String(p.n || 'Pemain'), 'rgba(15,23,42,0.6)');
      avatar.group.position.set(p.x, p.y, p.z);
      scene.add(avatar.group);
      o = { avatar, from: new THREE.Vector3(p.x, p.y, p.z), to: new THREE.Vector3(p.x, p.y, p.z), h: p.h, at: now };
      others.set(p.i, o);
    }
    o.from.copy(o.avatar.group.position);
    o.to.set(p.x, p.y, p.z); o.h = p.h; o.at = now;
  });
  others.forEach((o, id) => { if (!ids.has(id)) { removeBubble(o.avatar); scene.remove(o.avatar.group); others.delete(id); } });
  setOnline(m.online || 0);
}
function updateLive(dt, t) {
  // Gerak pemain lain dihaluskan di antara dua kiriman server (~150 ms)
  const now = performance.now();
  others.forEach((o) => {
    const k = Math.min(1, (now - o.at) / 160);
    const g = o.avatar.group;
    const wasX = g.position.x, wasZ = g.position.z;
    g.position.lerpVectors(o.from, o.to, k);
    let diff = o.h - g.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    g.rotation.y += diff * Math.min(1, dt * 10);
    const walking = Math.hypot(g.position.x - wasX, g.position.z - wasZ) > 0.002 && g.position.y < 0.01;
    const bob = walking ? Math.sin(t * 12) * 0.08 : 0;
    o.avatar.body.position.y = 1.05 + bob; o.avatar.head.position.y = 2.2 + bob * 1.2;
  });
  // Balon kata hilang setelah beberapa detik
  bubbles.forEach((b, avatar) => { if (now > b.until) removeBubble(avatar); });
  // Kirim posisi sendiri jika berubah, paling sering 8 kali per detik
  if (live.ws && live.ws.readyState === 1 && live.shown && now - (live.sentAt || 0) > 125) {
    const msg = JSON.stringify({ t: 'pos', x: +state.x.toFixed(2), z: +state.z.toFixed(2), y: +state.y.toFixed(2), h: +state.heading.toFixed(2) });
    if (msg !== live.lastSent) { live.ws.send(msg); live.lastSent = msg; live.sentAt = now; }
  }
}

// ---------- Obrolan kota ----------
// Pesan dari server selalu dipasang sebagai teks (textContent) atau digambar di kanvas, tidak pernah sebagai HTML.
const chat = { log: [], unread: 0, open: false };
const chatUi = {
  panel: $('kota-chat'), log: $('kota-chat-log'), empty: $('kota-chat-empty'), badge: $('kota-chat-badge'), openBtn: $('kota-chat-open'),
  form: $('kota-chat-form'), input: $('kota-chat-input'), quick: $('kota-chat-quick'), note: $('kota-chat-note')
};
const bubbles = new Map(); // tokoh -> { sprite, until }
let noteTimer = 0;
function chatNote(text) {
  if (!chatUi.note) return;
  chatUi.note.textContent = text; chatUi.note.classList.remove('hidden');
  clearTimeout(noteTimer); noteTimer = setTimeout(() => chatUi.note.classList.add('hidden'), 2500);
}
function setBadge() {
  chatUi.badge.textContent = chat.unread > 9 ? '9+' : String(chat.unread);
  chatUi.badge.classList.toggle('hidden', chat.unread === 0);
}
function openChat(focus) {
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
function clearChatLog() { chatUi.log.querySelectorAll('[data-chat]').forEach((el) => el.remove()); chatUi.empty.classList.remove('hidden'); }
function addChatLine(m, mine) {
  const row = document.createElement('p');
  row.dataset.chat = '1';
  row.className = 'leading-snug break-words';
  const who = document.createElement('b');
  who.className = mine ? 'text-highlight' : 'text-white';
  who.textContent = (mine ? 'Kamu' : String(m.n || 'Pemain')) + ': ';
  const text = document.createElement('span');
  text.className = 'text-white/90';
  text.textContent = String(m.text || '');
  row.append(who, text);
  chatUi.log.appendChild(row);
  chatUi.empty.classList.add('hidden');
  while (chatUi.log.querySelectorAll('[data-chat]').length > 40) chatUi.log.querySelector('[data-chat]').remove();
  chatUi.log.scrollTop = chatUi.log.scrollHeight;
}
function onChat(m, isNew) {
  const mine = m.i === live.you;
  chat.log.push({ name: m.n, text: m.text, mine });
  if (chat.log.length > 40) chat.log.shift();
  addChatLine(m, mine);
  if (!isNew) return;
  const avatar = mine ? me : (others.get(m.i) || {}).avatar;
  if (avatar) showBubble(avatar, String(m.text || ''));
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
  sprite.scale.set(3.4, 1, 1); sprite.position.y = 3.75;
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
    b.className = 'shrink-0 rounded-full bg-white/10 hover:bg-white/20 px-3 py-1 text-xs font-bold whitespace-nowrap';
    b.textContent = phrase;
    b.addEventListener('click', () => sendChat(phrase));
    chatUi.quick.appendChild(b);
  });
}

connectLive();

window.__kota = { state, doors: () => doors.map((d) => ({ x: d.x, z: d.z, yaw: d.yaw, kind: d.place.kind, title: d.place.title, done: isDone(d.place), text: d.place.kind === 'TANGGA' ? '' : progressText(d.place) })), stars: () => stars.length, others: () => [...others.values()].map((o) => ({ x: +o.avatar.group.position.x.toFixed(1), z: +o.avatar.group.position.z.toFixed(1) })), live, chat: () => ({ log: chat.log.slice(), unread: chat.unread, bubbles: bubbles.size }) };

applyQuality();
const clock = new THREE.Clock();
let first = true;
renderer.setAnimationLoop(() => {
  const dt = Math.min(0.05, clock.getDelta());
  update(dt, clock.elapsedTime);
  updateLive(dt, clock.elapsedTime);
  renderer.render(scene, camera);
  if (first) { first = false; ui.loading.classList.add('hidden'); }
});
