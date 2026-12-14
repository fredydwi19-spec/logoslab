// Menara Pantau dalam 3D: satu lantai di dalam menara batu dengan empat pintu berlengkung.
// Tokoh sama dengan Kota Logos (public/js/kota-tokoh.js, model Quaternius CC0); tekstur batu/kayu dari Poly Haven (CC0).
// Aturan main dan waktu tetap diatur halaman (Alpine, MenaraPantauPage.tsx). Modul ini hanya MENGGAMBAR keadaan
// yang ditaruh halaman di objek G (stage._menara): daftar tokoh, pintu pilihan, waktu pintu dibuka, dan jawaban benar.
// Ketukan pada pintu dikirim balik ke halaman lewat event "menara-door".
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { makePerson, TUNICS, SKINS, CLOTH } from './kota-tokoh.js?v=1';

const stage = document.querySelector('[data-menara-stage]');
const LETTERS = ['A', 'B', 'C', 'D'];
const DOOR_X = [-3.75, -1.25, 1.25, 3.75];
const DOOR_R = 0.7, DOOR_RECT = 2.0, DOOR_TOP = DOOR_RECT + DOOR_R; // lebar pintu 1,4 m, tinggi 2,7 m
const WALL_T = 0.6, WALL_H = 9, ROOM_W = 12;
const FEMALE = ['Rut', 'Ester', 'Debora', 'Miriam'];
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
renderer.domElement.addEventListener('pointerdown', (e) => {
  if (!G || !G.canPick) return;
  const l = doorAt(e);
  if (l) stage.dispatchEvent(new CustomEvent('menara-door', { detail: l }));
});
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

function updatePerson(a, p, t, dt) {
  const T = G.timing;
  p.group.position.y = 0; p.group.rotation.x = 0; p.group.rotation.z = 0;
  if (!G.revealAt || !a.door) {
    // Sebelum pintu dibuka: pemain sendiri berjalan ke depan pintu pilihannya, yang lain menunggu menghadap kamera
    if (!G.revealAt && a.isMe && a.chosen) {
      if (walkTo(p, doorX(a.chosen), 1.25, 2.2, dt)) { p.body.play('idle'); turnTo(p, Math.PI, dt); }
    } else if (G.revealAt && !a.door && p.home) {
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
    LETTERS.forEach((l, i) => drawPlaque(plaques[i], l, G.correct ? (l === G.correct ? 'good' : 'bad') : (G.myChoice === l ? 'mine' : '')));
    drawFloorSign(G.floor || 0, G.tower || 10);
    G.avatars.forEach((a) => {
      const p = people.get(a.id);
      if (!p) return;
      if (!G.revealAt) p.from = null;
      updatePerson(a, p, t, dt);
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
  doorPoint(letter) {
    const v = new THREE.Vector3(doorX(letter), 1.3, 0).project(camera), r = renderer.domElement.getBoundingClientRect();
    return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height];
  }
};
stage.dataset.menara = 'ready';
stage.dispatchEvent(new CustomEvent('menara-ready'));
