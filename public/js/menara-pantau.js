// Menara Pantau dalam 3D: satu lantai di dalam menara batu dengan empat pintu berlengkung.
// Tokoh sama dengan Logos World (public/js/kota-tokoh.js, model Quaternius CC0); tekstur batu/kayu dari Poly Haven (CC0).
// Aturan main dan waktu tetap diatur halaman (Alpine, MenaraPantauPage.tsx). Modul ini hanya MENGGAMBAR keadaan
// yang ditaruh halaman di objek G (stage._menara): daftar tokoh, pintu pilihan, waktu pintu dibuka, dan jawaban benar.
// Tokoh pemain sendiri bisa digerakkan (WASD/panah atau joystick, Shift = lari, Spasi = lompat). Berdiri di pijakan
// depan pintu sebentar (atau mengetuk pintu, yang membuat tokoh berjalan ke sana) mengirim pilihan ke halaman lewat
// event "menara-door". Halaman yang mengunci pilihan; pemain lain tetap di barisan supaya pilihannya tidak terlihat.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { makePerson, TUNICS, SKINS, CLOTH } from './kota-tokoh.js?v=1';

const stage = document.querySelector('[data-menara-stage]');
const LETTERS = ['A', 'B', 'C', 'D'];
const DOOR_X = [-3.75, -1.25, 1.25, 3.75];
const DOOR_R = 0.7, DOOR_RECT = 2.0, DOOR_TOP = DOOR_RECT + DOOR_R; // lebar pintu 1,4 m, tinggi 2,7 m
const WALL_T = 0.6, WALL_H = 9, ROOM_W = 12;
const FEMALE = ['Rut', 'Ester', 'Debora', 'Miriam'];
// Pijakan di depan tiap pintu: berdiri di atasnya selama HOLD detik = memilih pintu itu
const PAD_Z = 1.15, PAD_W = 1.5, PAD_D = 1.0, HOLD = 0.8;
// Batas ruangan untuk tokoh pemain (dinding samping, dinding pintu, tepi depan lantai)
const BOUND = { x: ROOM_W / 2 - 0.45, zMin: 0.45, zMax: 4.7 };
const WALK_SPEED = 2.3, RUN_SPEED = 4.6, JUMP_SPEED = 5.2, GRAVITY = 16;
const lightMode = localStorage.getItem('kota-grafik') ? localStorage.getItem('kota-grafik') === 'ringan' : window.matchMedia('(pointer: coarse)').matches;
const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
const doorX = (l) => DOOR_X[LETTERS.indexOf(l)];
// Keadaan juga ditulis di data-menara, supaya halaman tetap tahu walau event terkirim sebelum Alpine siap
let G = null; // keadaan dari halaman (stage._menara), diisi tiap frame
const fail = (msg) => { stage.dataset.menara = 'error'; stage.dataset.menaraError = msg; stage.dispatchEvent(new CustomEvent('menara-error', { detail: msg })); };

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: !lightMode });
} catch (e) {
  fail('Tampilan 3D tidak bisa dibuka di perangkat ini. Kamu tetap bisa bermain lewat tombol pintu di bawah.');
  throw e;
}
renderer.setPixelRatio(lightMode ? 1 : Math.min(2, window.devicePixelRatio || 1));
renderer.shadowMap.enabled = !lightMode;
renderer.domElement.className = 'absolute inset-0 w-full h-full';
renderer.domElement.setAttribute('aria-hidden', 'true');
stage.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xA9CBE8);       // langit di luar menara (terlihat lewat pintu jurang)
scene.fog = new THREE.Fog(0xA9CBE8, 25, 120);
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400);
scene.add(new THREE.HemisphereLight(0xFFF2DC, 0x4A3B2A, 0.95));
const sun = new THREE.DirectionalLight(0xFFE2B8, 1.5);
sun.position.set(4, 9, 8); sun.target.position.set(0, 0, 1.5);
sun.castShadow = !lightMode;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 30 });
scene.add(sun, sun.target);

// ---------- Tekstur dan bahan ----------
const texLoader = new THREE.TextureLoader();
// repeat: satu angka (UV dalam meter, untuk bentuk yang ditebalkan) atau [x, y] (kotak biasa, UV 0..1 per sisi)
function surface(name, color, repeat) {
  const [rx, ry] = Array.isArray(repeat) ? repeat : [repeat, repeat];
  const map = texLoader.load('/public/assets/kota/textures/' + name + '.jpg');
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.repeat.set(rx, ry);
  const opts = { map, color };
  if (!lightMode) { const n = texLoader.load('/public/assets/kota/textures/' + name + '_n.jpg'); n.wrapS = n.wrapT = THREE.RepeatWrapping; n.repeat.set(rx, ry); opts.normalMap = n; }
  return new THREE.MeshLambertMaterial(opts);
}
const M = {
  wall: surface('tembok', 0xD9CDB4, 0.4),
  floor: surface('jalan', 0xCFC2A6, [4, 3]),
  side: surface('tembok', 0xD9CDB4, [3.5, 2.8]),
  wood: surface('kayu', 0xB0603A, 0.9),
  stair: surface('kayu', 0xE0B27A, 0.8),
  stone: surface('batu-bait', 0xE8DCC0, 0.5),
  stoneBox: surface('batu-bait', 0xE8DCC0, [1, 0.6]),
  ground: surface('tanah', 0xC9B48A, [60, 60]),
  house: surface('plester', 0xF0E6CF, 0.5),
  iron: new THREE.MeshLambertMaterial({ color: 0x2A2420 }),
  gold: new THREE.MeshLambertMaterial({ color: 0xFFC107, emissive: 0x7A5200 }),
  flame: new THREE.MeshBasicMaterial({ color: 0xFFC107 }),
  flameCore: new THREE.MeshBasicMaterial({ color: 0xFFF6D6 })
};
const shadowy = (m) => { m.castShadow = !lightMode; m.receiveShadow = !lightMode; return m; };

// ---------- Ruangan menara ----------
// Lantai batu di depan pintu
const floor = shadowy(new THREE.Mesh(new THREE.BoxGeometry(ROOM_W, 0.4, 9), M.floor));
floor.position.set(0, -0.2, 4.5); scene.add(floor);
// Dinding belakang dengan empat lubang pintu berlengkung (bentuk 2D yang ditebalkan)
const wallShape = new THREE.Shape();
wallShape.moveTo(-ROOM_W / 2, 0); wallShape.lineTo(ROOM_W / 2, 0); wallShape.lineTo(ROOM_W / 2, WALL_H); wallShape.lineTo(-ROOM_W / 2, WALL_H); wallShape.closePath();
DOOR_X.forEach((cx) => {
  const h = new THREE.Path();
  h.moveTo(cx - DOOR_R, 0); h.lineTo(cx - DOOR_R, DOOR_RECT); h.absarc(cx, DOOR_RECT, DOOR_R, Math.PI, 0, true); h.lineTo(cx + DOOR_R, 0); h.closePath();
  wallShape.holes.push(h);
});
const wall = shadowy(new THREE.Mesh(new THREE.ExtrudeGeometry(wallShape, { depth: WALL_T, bevelEnabled: false, curveSegments: 16 }), M.wall));
wall.position.z = -WALL_T; scene.add(wall);
// Dinding samping
[-1, 1].forEach((s) => { const w = shadowy(new THREE.Mesh(new THREE.BoxGeometry(0.6, WALL_H, 9.6), M.side)); w.position.set(s * (ROOM_W / 2 + 0.3), WALL_H / 2, 4.2); scene.add(w); });
// Bingkai batu di sekeliling pintu dan ambang
DOOR_X.forEach((cx) => {
  const frame = new THREE.Shape();
  const o = DOOR_R + 0.16;
  frame.moveTo(cx - o, 0); frame.lineTo(cx - o, DOOR_RECT); frame.absarc(cx, DOOR_RECT, o, Math.PI, 0, true); frame.lineTo(cx + o, 0); frame.lineTo(cx + DOOR_R, 0);
  frame.lineTo(cx + DOOR_R, DOOR_RECT); frame.absarc(cx, DOOR_RECT, DOOR_R, 0, Math.PI, false); frame.lineTo(cx - DOOR_R, 0); frame.closePath();
  const f = shadowy(new THREE.Mesh(new THREE.ExtrudeGeometry(frame, { depth: 0.12, bevelEnabled: false, curveSegments: 16 }), M.stone));
  f.position.z = 0; scene.add(f);
  const sill = shadowy(new THREE.Mesh(new THREE.BoxGeometry(DOOR_R * 2, 0.06, WALL_T + 0.3), M.stoneBox));
  sill.position.set(cx, 0.03, -WALL_T / 2 + 0.05); scene.add(sill);
});

// Obor di antara pintu (api bergoyang; cahaya hanya di grafik Bagus)
const flames = [];
[-2.5, 0, 2.5, -5, 5].forEach((x, i) => {
  const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.03, 0.45, 8), M.iron);
  holder.position.set(x, 2.35, 0.2); holder.rotation.x = -0.35; scene.add(holder);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.32, 10), M.flame);
  flame.position.set(x, 2.72, 0.28); scene.add(flame);
  const core = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.18, 8), M.flameCore);
  core.position.set(x, 2.66, 0.3); scene.add(core);
  flames.push({ flame, core, seed: i * 1.7 });
  if (!lightMode && i < 3) { const l = new THREE.PointLight(0xFFB050, 2.2, 6, 1.6); l.position.set(x, 2.9, 0.6); scene.add(l); flames[i].light = l; }
});

// Papan huruf di atas pintu dan papan lantai di tengah dinding (digambar ulang saat keadaan berubah)
function canvasPlane(w, h, px) {
  const cv = document.createElement('canvas'); cv.width = px; cv.height = Math.round(px * h / w);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  return { mesh, cv, g: cv.getContext('2d'), tex, key: '' };
}
const plaques = DOOR_X.map((cx) => { const p = canvasPlane(0.8, 0.8, 128); p.mesh.position.set(cx, DOOR_TOP + 0.62, 0.02); scene.add(p.mesh); return p; });
function drawPlaque(p, letter, state) { // state: '' | 'mine' | 'good' | 'bad'
  if (p.key === letter + state) return;
  p.key = letter + state;
  const g = p.g, s = p.cv.width;
  g.clearRect(0, 0, s, s);
  g.beginPath(); g.arc(s / 2, s / 2, s / 2 - 8, 0, Math.PI * 2);
  g.fillStyle = state === 'good' ? '#16A34A' : state === 'bad' ? '#475569' : '#FFC107'; g.fill();
  g.lineWidth = 8; g.strokeStyle = state === 'mine' ? '#FFFFFF' : 'rgba(26,35,126,0.6)'; g.stroke();
  g.fillStyle = state === 'good' ? '#FFFFFF' : '#1A237E'; g.font = '900 72px Poppins, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(letter, s / 2, s / 2 + 4);
  p.tex.needsUpdate = true;
}
const floorSign = canvasPlane(2.6, 0.62, 512); floorSign.mesh.position.set(0, 4.75, 0.02); scene.add(floorSign.mesh);
function drawFloorSign(floor, tower) {
  const key = floor + '/' + tower;
  if (floorSign.key === key) return;
  floorSign.key = key;
  const g = floorSign.g, w = floorSign.cv.width, h = floorSign.cv.height;
  g.clearRect(0, 0, w, h);
  g.fillStyle = 'rgba(18,24,88,0.85)'; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 28); g.fill();
  g.fillStyle = '#FFC107'; g.font = '800 54px Poppins, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('LANTAI ' + floor + ' / ' + tower, w / 2, h / 2 + 3);
  floorSign.tex.needsUpdate = true;
}

// Pijakan batu bertanda huruf di lantai depan tiap pintu. Lingkaran di sekeliling huruf terisi saat pemain berdiri di atasnya.
const pads = DOOR_X.map((cx) => {
  const p = canvasPlane(PAD_W, PAD_D, 256);
  p.mesh.rotation.x = -Math.PI / 2; p.mesh.position.set(cx, 0.012, PAD_Z); p.mesh.renderOrder = 1;
  p.mesh.material.depthWrite = false; scene.add(p.mesh);
  return p;
});
// state: 'off' (belum bisa memilih) | 'open' | 'here' (sedang diinjak) | 'mine' | 'locked' (pintu lain setelah memilih) | 'good' | 'bad'
function drawPad(p, letter, state, progress) {
  const step = Math.round(progress * 16);
  if (p.key === letter + state + step) return;
  p.key = letter + state + step;
  const g = p.g, w = p.cv.width, h = p.cv.height;
  g.clearRect(0, 0, w, h);
  const fill = { off: 'rgba(26,35,126,0.25)', open: 'rgba(255,193,7,0.4)', here: 'rgba(255,193,7,0.65)', mine: 'rgba(255,193,7,0.75)',
    locked: 'rgba(26,35,126,0.18)', good: 'rgba(22,163,74,0.7)', bad: 'rgba(71,85,105,0.45)' }[state];
  const line = state === 'good' ? '#16A34A' : state === 'mine' || state === 'here' ? '#FFFFFF' : state === 'open' ? '#FFC107' : 'rgba(255,255,255,0.35)';
  g.fillStyle = fill; g.beginPath(); g.roundRect(8, 8, w - 16, h - 16, 26); g.fill();
  g.lineWidth = 6; g.strokeStyle = line; g.setLineDash(state === 'open' ? [18, 12] : []); g.stroke(); g.setLineDash([]);
  const cx = w / 2, cy = h / 2, r = h * 0.3;
  if (state === 'here' && progress > 0) {
    g.lineWidth = 10; g.strokeStyle = '#FF5722'; g.lineCap = 'round';
    g.beginPath(); g.arc(cx, cy, r + 6, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2); g.stroke();
  }
  g.fillStyle = state === 'good' || state === 'mine' ? '#FFFFFF' : state === 'off' || state === 'locked' || state === 'bad' ? 'rgba(255,255,255,0.55)' : '#1A237E';
  g.font = '900 64px Poppins, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(state === 'mine' ? '\u2713 ' + letter : letter, cx, cy + 3);
  p.tex.needsUpdate = true;
}
const padAt = (x, z) => { if (Math.abs(z - PAD_Z) > PAD_D / 2) return ''; const i = DOOR_X.findIndex((cx) => Math.abs(x - cx) < PAD_W / 2); return i < 0 ? '' : LETTERS[i]; };

// Daun pintu kayu (dua bilah) yang berayun ke dalam; bentuk atasnya mengikuti lengkung pintu
// side = 1: bilah kiri (engsel di tepi kiri, x 0..R); side = -1: bilah kanan (x -R..0)
function leafGeometry(side) {
  const s = new THREE.Shape(), n = 12;
  s.moveTo(0, 0); s.lineTo(side * DOOR_R, 0); s.lineTo(side * DOOR_R, DOOR_TOP);
  for (let i = 1; i <= n; i++) { const x = DOOR_R * (1 - i / n); s.lineTo(side * x, DOOR_RECT + Math.sqrt(Math.max(0, DOOR_R * DOOR_R - (x - DOOR_R) * (x - DOOR_R)))); }
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: false });
}
const doors = DOOR_X.map((cx) => {
  const make = (side) => {
    const hinge = new THREE.Group();
    hinge.position.set(cx - side * DOOR_R, 0, -WALL_T / 2);
    const leaf = shadowy(new THREE.Mesh(leafGeometry(side), M.wood));
    leaf.position.z = -0.035; hinge.add(leaf);
    // Palang besi dan gagang
    [0.5, 1.6].forEach((y) => { const bar = new THREE.Mesh(new THREE.BoxGeometry(DOOR_R * 0.9, 0.06, 0.02), M.iron); bar.position.set(side * DOOR_R * 0.5, y, 0.045); hinge.add(bar); });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.015, 6, 12), M.gold); ring.position.set(side * (DOOR_R - 0.14), 1.05, 0.06); hinge.add(ring);
    scene.add(hinge);
    return hinge;
  };
  return { left: make(1), right: make(-1) };
});

// Di balik pintu yang benar: lorong dengan anak tangga kayu naik ke lantai atas, diterangi cahaya hangat
const stairs = DOOR_X.map((cx) => {
  const g = new THREE.Group();
  const steps = 10, rise = 0.27, run = 0.34, z0 = -WALL_T - 0.4;
  const landing = shadowy(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.2, 0.5), M.stoneBox)); landing.position.set(cx, -0.1, -WALL_T - 0.2); g.add(landing);
  for (let i = 0; i < steps; i++) {
    const st = shadowy(new THREE.Mesh(new THREE.BoxGeometry(1.4, rise * (i + 1), run), M.stair));
    st.position.set(cx, rise * (i + 1) / 2, z0 - run * i - run / 2); g.add(st);
  }
  [-1, 1].forEach((s) => { const side = new THREE.Mesh(new THREE.BoxGeometry(0.2, 5, steps * run + 1), M.wall); side.position.set(cx + s * 0.8, 2.2, z0 - (steps * run) / 2); g.add(side); });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 6), new THREE.MeshBasicMaterial({ color: 0xFFE8A8 }));
  back.position.set(cx, 3, z0 - steps * run - 0.3); g.add(back);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.2, steps * run + 1), M.wall); roof.position.set(cx, 4.4, z0 - (steps * run) / 2); g.add(roof);
  g.visible = false; scene.add(g);
  return g;
});
const doorGlow = new THREE.PointLight(0xFFC107, 0, 9, 1.4); scene.add(doorGlow);

// Di balik pintu yang salah: udara terbuka. Tepi batu yang patah, lalu jurang sampai tanah dan rumah-rumah kota jauh di bawah.
DOOR_X.forEach((cx) => {
  const lip = shadowy(new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.25, 0.35), M.stoneBox)); lip.position.set(cx, -0.13, -WALL_T - 0.15); lip.rotation.z = (cx > 0 ? 1 : -1) * 0.05; scene.add(lip);
});
const outerWall = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W + 1.2, 24, 0.6), M.wall); outerWall.position.set(0, -12, -WALL_T - 0.32); scene.add(outerWall); // badan menara ke bawah
const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), M.ground); ground.rotation.x = -Math.PI / 2; ground.position.y = -24; scene.add(ground);
(() => {
  let seed = 7; const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const houses = new THREE.InstancedMesh(geo, M.house, 70), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < 70; i++) {
    const w = 3 + rand() * 5, h = 2.5 + rand() * 3, d = 3 + rand() * 5;
    e.set(0, rand() * Math.PI, 0); q.setFromEuler(e);
    m.compose(new THREE.Vector3(rand() * 140 - 70, -24 + h / 2, -12 - rand() * 110), q, new THREE.Vector3(w, h, d));
    houses.setMatrixAt(i, m);
  }
  scene.add(houses);
})();

// ---------- Kamera: seluruh pintu dan barisan pemain selalu muat di layar ----------
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / Math.max(1, h);
  const wasPortrait = portrait;
  portrait = camera.aspect < 1;
  camera.fov = portrait ? 60 : 46;
  const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  // Layar tegak (HP): kamera lebih tinggi dan lebih dekat, barisan pemain dibuat tiga baris yang lebih sempit
  const halfW = portrait ? 4.75 : 5.3, halfH = portrait ? 3.4 : 2.9;
  const d = Math.max(halfH / t, halfW / (t * camera.aspect)) + (portrait ? 0.6 : 2.2); // + jarak supaya barisan depan ikut muat
  const dir = new THREE.Vector3(0, portrait ? 0.85 : 0.38, 1).normalize();
  const target = new THREE.Vector3(0, portrait ? 0.9 : 1.55, portrait ? 2.2 : 1.4);
  camera.position.copy(target).addScaledVector(dir, d);
  camera.lookAt(target);
  camera.updateProjectionMatrix();
  smallScreen = w < 520;
  if (wasPortrait !== portrait && G && !G.revealAt) layout();
}
let smallScreen = false, portrait = false;
new ResizeObserver(resize).observe(stage);
resize();

// ---------- Tokoh ----------
const loader = new GLTFLoader();
const loadModel = (name) => new Promise((res) => loader.load('/public/assets/kota/models/' + name + '.glb', res, undefined, () => res(null)));
const [pria, wanita] = await Promise.all([loadModel('pria'), loadModel('wanita')]);
const models = { pria, wanita };

function tagSprite(text, bg, fg) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 72;
  const g = cv.getContext('2d');
  g.font = '800 34px Inter, sans-serif';
  let t = text; while (t.length > 1 && g.measureText(t).width > 220) t = t.slice(0, -1);
  if (t !== text) t += '…';
  const w = Math.min(248, g.measureText(t).width + 36);
  g.fillStyle = bg; g.beginPath(); g.roundRect((256 - w) / 2, 6, w, 60, 30); g.fill();
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 128, 38);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, depthTest: false }));
  sp.scale.set(1.05, 0.3, 1); sp.renderOrder = 10;
  return sp;
}
function checkSprite() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  g.fillStyle = '#16A34A'; g.beginPath(); g.arc(32, 32, 28, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#FFFFFF'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(18, 33); g.lineTo(28, 43); g.lineTo(46, 22); g.stroke();
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false })); sp.scale.set(0.32, 0.32, 1); sp.renderOrder = 11;
  return sp;
}
function bubbleSprite(text) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 96;
  const g = cv.getContext('2d');
  g.font = '700 34px Inter, sans-serif';
  let t = text; if (g.measureText(t).width > 460) { while (t.length > 1 && g.measureText(t + '…').width > 460) t = t.slice(0, -1); t += '…'; }
  const w = g.measureText(t).width + 40;
  g.fillStyle = 'rgba(255,255,255,0.96)'; g.beginPath(); g.roundRect((512 - w) / 2, 4, w, 70, 22); g.fill();
  g.beginPath(); g.moveTo(244, 74); g.lineTo(268, 74); g.lineTo(256, 92); g.fill();
  g.fillStyle = '#121858'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 256, 40);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false })); sp.scale.set(2.4, 0.45, 1); sp.renderOrder = 12;
  return sp;
}

// Lingkaran di atas kepala tokoh sendiri saat berdiri di pijakan: terisi penuh = pintu dipilih
const holdCv = document.createElement('canvas'); holdCv.width = holdCv.height = 128;
const holdTex = new THREE.CanvasTexture(holdCv); holdTex.colorSpace = THREE.SRGBColorSpace;
const holdSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: holdTex, depthTest: false }));
holdSprite.scale.set(0.55, 0.55, 1); holdSprite.renderOrder = 13; holdSprite.visible = false;
let holdKey = '';
function drawHold(letter, progress) {
  const key = letter + Math.round(progress * 24);
  if (key === holdKey) return;
  holdKey = key;
  const g = holdCv.getContext('2d');
  g.clearRect(0, 0, 128, 128);
  g.fillStyle = 'rgba(18,24,88,0.85)'; g.beginPath(); g.arc(64, 64, 52, 0, Math.PI * 2); g.fill();
  g.lineWidth = 12; g.strokeStyle = 'rgba(255,255,255,0.25)'; g.beginPath(); g.arc(64, 64, 52, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = '#FFC107'; g.lineCap = 'round'; g.beginPath(); g.arc(64, 64, 52, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2); g.stroke();
  g.fillStyle = '#FFFFFF'; g.font = '900 56px Poppins, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(letter, 64, 68);
  holdTex.needsUpdate = true;
}

// Satu tokoh per pemain (disimpan ulang antar-ronde supaya tidak dibuat berulang)
const people = new Map();
let lookIndex = 0;
function personFor(a) {
  let p = people.get(a.id);
  if (p) return p;
  const plain = String(a.name || '').replace(' (bot)', '');
  const model = !a.isMe && a.bot && FEMALE.includes(plain) ? 'wanita' : 'pria';
  const i = lookIndex++;
  const look = a.isMe
    ? { model, tunic: CLOTH.linen, sash: 0xFF5722, headCloth: CLOTH.white, skin: SKINS[0] }
    : { model, tunic: TUNICS[(i + 1) % TUNICS.length], sash: new THREE.Color(a.color || '#CBD5E1').getHex(), headCloth: i % 2 ? CLOTH.linen : CLOTH.white, skin: SKINS[(i + 1) % SKINS.length] };
  const body = makePerson(models[model] || models.pria, look) || simpleBody(look.sash);
  const group = new THREE.Group(); group.add(body.group);
  const tag = a.isMe ? tagSprite('Kamu', '#FF5722', '#FFFFFF') : tagSprite(plain, 'rgba(18,24,88,0.75)', '#FFFFFF');
  tag.position.y = 2.15; group.add(tag);
  const check = checkSprite(); check.position.set(0.42, 2.15, 0); check.visible = false; group.add(check);
  scene.add(group);
  p = { body, group, tag, check, bubble: null, bubbleText: '', isMe: a.isMe, x: 0, z: 0, yaw: 0, placed: false };
  people.set(a.id, p);
  return p;
}
// Cadangan jika model gagal dimuat: tokoh kapsul berwarna
function simpleBody(color) {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.9, 4, 10), new THREE.MeshLambertMaterial({ color })); b.position.y = 0.75;
  const h = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), new THREE.MeshLambertMaterial({ color: SKINS[0] })); h.position.y = 1.55;
  g.add(b, h);
  return { group: g, play() {}, update() {} };
}

// Tempat menunggu: dua baris selang-seling di depan pintu
function waitSpot(i, n) {
  if (portrait) {
    // HP: tiga baris (4-3-3) selebar pintu A sampai D
    const rows = [Math.ceil(n * 0.4), Math.ceil(n * 0.3)];
    const row = i < rows[0] ? 0 : i < rows[0] + rows[1] ? 1 : 2;
    const start = row === 0 ? 0 : row === 1 ? rows[0] : rows[0] + rows[1];
    const count = row === 0 ? rows[0] : row === 1 ? rows[1] : n - rows[0] - rows[1];
    const k = i - start;
    const x = count <= 1 ? 0 : -3.1 + k * (6.2 / (count - 1)) + (row === 1 ? 0.35 : 0);
    return { x, z: 2.7 + row * 1.0 };
  }
  const x = n <= 1 ? 0 : -4.4 + i * (8.8 / (n - 1));
  return { x, z: 3.3 + (i % 2) * 0.75 };
}

// ---------- Hubungan dengan halaman ----------
const ray = new THREE.Raycaster(), pointer = new THREE.Vector2();
const doorHits = DOOR_X.map((cx, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(DOOR_R * 2 + 0.3, DOOR_TOP + 0.9), new THREE.MeshBasicMaterial({ visible: false })); m.position.set(cx, (DOOR_TOP + 0.9) / 2, 0.15); m.userData.letter = LETTERS[i]; scene.add(m); return m; });
function doorAt(e) {
  const r = renderer.domElement.getBoundingClientRect();
  pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(pointer, camera);
  const hit = ray.intersectObjects(doorHits)[0];
  return hit ? hit.object.userData.letter : null;
}
const sendDoor = (l) => stage.dispatchEvent(new CustomEvent('menara-door', { detail: l }));
// Ketuk pintu: tokoh berjalan sendiri ke pijakan pintu itu, lalu pilihan dikirim saat sampai
renderer.domElement.addEventListener('pointerdown', (e) => {
  if (!G || !G.canPick) return;
  const l = doorAt(e);
  if (!l) return;
  const mine = G.me && people.get(G.me.id);
  if (mine && G.canMove) mine.auto = l; else sendDoor(l);
});

// ---------- Kendali tokoh sendiri: keyboard, joystick, tombol lompat ----------
const keys = {};
const input = { jx: 0, jz: 0, jump: false };
const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);
const typing = (e) => e.target && e.target.closest && e.target.closest('input,textarea,select');
window.addEventListener('keydown', (e) => {
  if (typing(e) || !G || !G.canMove) return;
  if (MOVE_KEYS.has(e.code)) e.preventDefault();
  keys[e.code] = true;
  if (e.code === 'Space') input.jump = true;
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('blur', () => { Object.keys(keys).forEach((k) => { keys[k] = false; }); });
const joy = stage.querySelector('[data-menara-joy]'), knob = stage.querySelector('[data-menara-knob]'), jumpBtn = stage.querySelector('[data-menara-jump]');
let joyId = null;
function moveJoy(e) {
  const r = joy.getBoundingClientRect();
  let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
  const max = r.width / 2, len = Math.hypot(dx, dy);
  if (len > max) { dx = dx / len * max; dy = dy / len * max; }
  input.jx = dx / max; input.jz = dy / max;
  knob.style.transform = 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px))';
}
const endJoy = () => { joyId = null; input.jx = input.jz = 0; if (knob) knob.style.transform = 'translate(-50%, -50%)'; };
if (joy && knob) {
  joy.addEventListener('pointerdown', (e) => { joyId = e.pointerId; joy.setPointerCapture(e.pointerId); moveJoy(e); });
  joy.addEventListener('pointermove', (e) => { if (e.pointerId === joyId) moveJoy(e); });
  joy.addEventListener('pointerup', endJoy); joy.addEventListener('pointercancel', endJoy);
}
if (jumpBtn) jumpBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); input.jump = true; });
renderer.domElement.addEventListener('pointermove', (e) => { renderer.domElement.style.cursor = G && G.canPick && doorAt(e) ? 'pointer' : ''; });

// ---------- Gerak tokoh ----------
let lastAvatars = null, lastFade = 0;
function layout() {
  const list = G.avatars;
  const keep = new Set(list.map((a) => a.id));
  people.forEach((p, id) => { if (!keep.has(id)) { scene.remove(p.group); people.delete(id); } });
  list.forEach((a, i) => {
    const p = personFor(a), s = waitSpot(i, list.length);
    p.home = s; p.x = s.x; p.z = s.z; p.yaw = 0; p.group.visible = true;
    p.group.position.set(s.x, 0, s.z); p.group.rotation.set(0, 0, 0); p.fallStarted = false;
    p.y = 0; p.vy = 0; p.auto = null; p.hold = 0; p.holdPad = '';
  });
}

// Berjalan dari posisi sekarang menuju (tx, tz) dengan kecepatan tertentu; mengembalikan true jika sudah sampai
function walkTo(p, tx, tz, speed, dt) {
  const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
  if (d < 0.03) { p.x = tx; p.z = tz; return true; }
  const k = Math.min(1, (speed * dt) / d);
  p.x += dx * k; p.z += dz * k;
  p.yaw = Math.atan2(dx, dz);
  p.body.play(speed > 2.6 ? 'run' : 'walk', speed > 2.6 ? Math.min(1.5, speed / 5) : Math.max(0.8, speed / 1.4));
  return false;
}
const turnTo = (p, yaw, dt) => { let d = yaw - p.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); p.yaw += d * Math.min(1, dt * 8); };

// Tokoh sendiri sebelum pintu dibuka: digerakkan pemain. Setelah pilihan terkunci, tokoh berjalan ke tengah
// pijakan pintunya dan hanya bisa melompat di tempat.
let myPad = { letter: '', progress: 0 };
function controlMe(a, p, dt, now) {
  let moved = false;
  if (a.chosen) {
    p.auto = null;
    if (!walkTo(p, doorX(a.chosen), PAD_Z, 2.4, dt)) moved = true; else turnTo(p, Math.PI, dt);
  } else if (G.canMove) {
    const fx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + input.jx;
    const fz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + input.jz;
    const len = Math.hypot(fx, fz);
    if (len > 0.08) {
      p.auto = null;
      const running = keys.ShiftLeft || keys.ShiftRight || Math.hypot(input.jx, input.jz) > 0.92;
      const speed = (running ? RUN_SPEED : WALK_SPEED) * Math.min(1, len);
      p.x += fx / Math.max(1, len) * speed * dt; p.z += fz / Math.max(1, len) * speed * dt;
      turnTo(p, Math.atan2(fx, fz), dt * 1.6);
      p.body.play(running ? 'run' : 'walk', running ? 1.2 : 1);
      moved = true;
    } else if (p.auto) {
      // Ketuk pintu: berlari ke pijakannya, pilihan dikirim saat sampai
      if (walkTo(p, doorX(p.auto), PAD_Z, RUN_SPEED * 0.85, dt)) { sendDoor(p.auto); p.auto = null; } else moved = true;
    }
  }
  // Tidak menembus dinding dan pemain lain
  p.x = Math.max(-BOUND.x, Math.min(BOUND.x, p.x)); p.z = Math.max(BOUND.zMin, Math.min(BOUND.zMax, p.z));
  people.forEach((o) => {
    if (o === p || !o.group.visible) return;
    const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz);
    if (d < 0.55 && d > 0.0001) { p.x = o.x + dx / d * 0.55; p.z = o.z + dz / d * 0.55; }
  });
  // Lompat (di HP lewat tombol Lompat)
  if (input.jump && p.y <= 0.001 && G.canMove) p.vy = JUMP_SPEED;
  input.jump = false;
  p.vy -= GRAVITY * dt; p.y = Math.max(0, p.y + p.vy * dt);
  if (p.y === 0) p.vy = 0;
  if (p.y > 0) p.body.play('jump', 1.3);
  else if (!moved) p.body.play('idle');
  // Pijakan: diam di atasnya sebentar = memilih pintu. Menjelang waktu habis, pijakan yang sedang diinjak langsung dipilih.
  const pad = !a.chosen && G.canPick && p.y === 0 ? padAt(p.x, p.z) : '';
  if (pad !== p.holdPad) { p.holdPad = pad; p.hold = 0; }
  if (pad) {
    p.hold += dt;
    if (p.hold >= HOLD || (G.timerEnd && G.timerEnd - now < 400)) { sendDoor(pad); p.hold = HOLD; }
  }
  myPad = { letter: pad, progress: pad ? Math.min(1, p.hold / HOLD) : 0 };
  if (holdSprite.parent !== p.group) p.group.add(holdSprite);
  holdSprite.position.y = smallScreen ? 2.75 : 2.55; holdSprite.visible = !!pad;
  if (pad) drawHold(pad, myPad.progress);
  p.group.position.set(p.x, p.y, p.z); p.group.rotation.y = p.yaw;
}

function updatePerson(a, p, t, dt, now) {
  const T = G.timing;
  p.group.position.y = 0; p.group.rotation.x = 0; p.group.rotation.z = 0;
  if (!G.revealAt && a.isMe) return controlMe(a, p, dt, now);
  if (a.isMe) holdSprite.visible = false;
  p.y = 0; p.vy = 0;
  if (!G.revealAt || !a.door) {
    // Pemain lain menunggu di barisan menghadap kamera (pilihannya baru terlihat saat pintu dibuka)
    if (G.revealAt && !a.door && p.home) {
      p.body.play('idle'); turnTo(p, 0, dt);
    } else if (p.home && !walkTo(p, p.home.x, p.home.z, 2.2, dt)) { /* kembali ke barisan */ } else { p.body.play('idle'); turnTo(p, 0, dt); }
    p.group.position.set(p.x, 0, p.z); p.group.rotation.y = p.yaw;
    return;
  }
  const dx = doorX(a.door), q = a.queue;
  const stepX = dx + (q % 2 ? 0.25 : -0.25) * (q > 0 ? 1 : 0), stepZ = 0.95 + q * 0.75;
  if (!p.from) p.from = { x: p.x, z: p.z };
  if (t < T.open) { p.body.play('idle'); turnTo(p, Math.atan2(stepX - p.x, stepZ - p.z), dt); }
  else if (t < T.open + T.walk) {
    // Semua berjalan (atau berlari jika jauh) ke antrean di depan pintunya
    const w = clamp01((t - T.open) / T.walk), e = ease(w);
    const nx = p.from.x + (stepX - p.from.x) * e, nz = p.from.z + (stepZ - p.from.z) * e;
    const speed = Math.hypot(stepX - p.from.x, stepZ - p.from.z) / T.walk * 1.4;
    if (Math.hypot(nx - p.x, nz - p.z) > 0.001) p.yaw = Math.atan2(nx - p.x, nz - p.z);
    p.x = nx; p.z = nz;
    p.body.play(speed > 2.6 ? 'run' : 'walk', speed > 2.6 ? Math.min(1.5, speed / 5) : Math.max(0.8, speed / 1.4));
  } else {
    const te = T.enter + q * T.gap;
    if (t < te) {
      // Menunggu giliran: maju mengikuti antrean
      const slot = Math.max(0, q - Math.floor((t - T.enter) / T.gap + 1e-6));
      if (walkTo(p, stepX, Math.max(0.95, 0.95 + slot * 0.75), 1.6, dt)) { p.body.play('idle'); turnTo(p, Math.PI, dt); }
    } else if (t < te + T.step) {
      // Melangkah melewati pintu
      const u = (t - te) / T.step;
      p.x = stepX + (dx - stepX) * u; p.z = stepZ + (-WALL_T - 0.35 - stepZ) * u; p.yaw = Math.PI;
      p.body.play('walk', 1.1);
    } else if (a.door === G.correct) {
      // Naik tangga ke lantai atas
      const c = clamp01((t - te - T.step) / T.climb);
      p.x = dx; p.z = -WALL_T - 0.4 - c * 3.4; p.yaw = Math.PI;
      p.group.position.y = c * 2.7;
      p.body.play('walk', 1.25);
      if (c >= 1) p.group.visible = false;
    } else {
      // Jurang: melangkah keluar ke udara, sempat melayang dengan tangan terangkat, lalu jatuh berputar ke bawah menara
      const f = t - te - T.step;
      p.x = dx; p.yaw = Math.PI;
      if (f < 0.25) { p.z = -WALL_T - 0.45 - f * 1.6; p.group.rotation.x = Math.sin(f * 40) * 0.1; p.body.play('walk', 1); }
      else {
        const tf = f - 0.25;
        if (!p.fallStarted) { p.fallStarted = true; p.body.play('jump', 1.2); }
        p.z = -WALL_T - 0.85 - tf * 1.4;
        // Sebentar melayang (kaget), lalu jatuh makin cepat
        p.group.position.y = tf < 0.18 ? tf * 0.8 : 0.144 - 0.5 * 13 * (tf - 0.18) * (tf - 0.18);
        p.group.rotation.x = -Math.min(2.2, Math.max(0, tf - 0.18) * 2.6);
        p.group.rotation.z = Math.sin(tf * 7) * 0.25;
        if (p.group.position.y < -24) p.group.visible = false;
      }
    }
  }
  p.group.position.x = p.x; p.group.position.z = p.z; p.group.rotation.y = p.yaw;
}

// ---------- Putaran gambar ----------
const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(0.05, clock.getDelta()), now = performance.now();
  G = stage._menara || null;
  if (G) {
    if (G.avatars !== lastAvatars) { lastAvatars = G.avatars; layout(); }
    const t = G.revealAt ? (now - G.revealAt) / 1000 : 0;
    const open = G.revealAt ? ease(clamp01(t / G.timing.open)) : 0;
    doors.forEach((d) => { d.left.rotation.y = open * 1.75; d.right.rotation.y = -open * 1.75; });
    stairs.forEach((s, i) => { s.visible = !!G.correct && LETTERS[i] === G.correct; });
    if (G.correct) { doorGlow.position.set(doorX(G.correct), 1.6, -1.1); doorGlow.intensity = 7 * open; } else doorGlow.intensity = 0;
    if (!G.canPick || G.revealAt) myPad = { letter: '', progress: 0 };
    LETTERS.forEach((l, i) => {
      drawPlaque(plaques[i], l, G.correct ? (l === G.correct ? 'good' : 'bad') : (G.myChoice === l ? 'mine' : ''));
      const padState = G.correct ? (l === G.correct ? 'good' : 'bad') : G.myChoice ? (G.myChoice === l ? 'mine' : 'locked')
        : !G.canPick ? 'off' : myPad.letter === l ? 'here' : 'open';
      drawPad(pads[i], l, padState, myPad.letter === l ? myPad.progress : 0);
    });
    drawFloorSign(G.floor || 0, G.tower || 10);
    G.avatars.forEach((a) => {
      const p = people.get(a.id);
      if (!p) return;
      if (!G.revealAt) p.from = null;
      updatePerson(a, p, t, dt, now);
      p.body.update(dt);
      // Nama: bot disembunyikan di layar kecil dan saat berjalan ke pintu supaya tidak bertumpuk
      p.tag.visible = p.group.visible && (a.isMe || (!smallScreen && !G.revealAt));
      if (a.isMe) p.tag.scale.set(smallScreen ? 1.7 : 1.05, smallScreen ? 0.49 : 0.3, 1);
      p.check.visible = !G.revealAt && !!a.picked && !a.isMe;
      const say = G.says && G.says[a.id];
      const text = say && now < say.until ? say.text : '';
      if (text !== p.bubbleText) {
        if (p.bubble) { p.group.remove(p.bubble); p.bubble = null; }
        if (text) { p.bubble = bubbleSprite(text); p.bubble.position.y = 2.65; p.group.add(p.bubble); }
        p.bubbleText = text;
      }
    });
    // Lantai baru muncul perlahan
    if (G.fadeAt !== lastFade) { lastFade = G.fadeAt; }
    renderer.domElement.style.opacity = reduceMotion ? '1' : String(clamp01((now - G.fadeAt) / 450));
    G.view = { ready: true, people: people.size, visible: [...people.values()].filter((p) => p.group.visible).length }; // dibaca uji otomatis
  }
  flames.forEach((f) => {
    const k = 1 + Math.sin(now / 90 + f.seed) * 0.08 + Math.sin(now / 37 + f.seed * 3) * 0.05;
    f.flame.scale.set(k, k * 1.1, k); f.core.scale.set(k, k, k);
    if (f.light) f.light.intensity = 2 + Math.sin(now / 70 + f.seed) * 0.3;
  });
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(frame);
// Untuk uji otomatis: titik layar (px, relatif ke halaman) tengah pintu tertentu
stage._menaraView = {
  // Titik layar sebuah pijakan (untuk uji gerak) dan posisi tokoh sendiri
  myPos() { const p = G && G.me && people.get(G.me.id); return p ? { x: p.x, y: p.y, z: p.z } : null; },
  doorPoint(letter) {
    const v = new THREE.Vector3(doorX(letter), 1.3, 0).project(camera), r = renderer.domElement.getBoundingClientRect();
    return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height];
  }
};
stage.dataset.menara = 'ready';
stage.dispatchEvent(new CustomEvent('menara-ready'));
