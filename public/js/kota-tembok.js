// Tembok Nehemia: tembok kota runtuh di 10 bagian dan dibangun kembali bersama oleh semua pemain, bagian demi bagian
// (Nehemia 3-4). Setiap jawaban benar soal Fill the Blank memasang batu; jumlah batu semua pemain (dari server)
// menentukan bagian mana yang sedang dibangun dan setinggi apa. Satu blok batu di layar = 5 batu.
// Tempat kerja (perancah, papan mandor, papan nama) pindah ke bagian berikutnya setiap kali satu bagian pulih.
// Ronde bisa per tingkat (soal acak dari Bank) atau per tema (satu Paket Soal terbit, semua tingkat).
// Semua teks dari server dipasang dengan textContent.
import { BREACHES, insideWall } from './kota-tempat.js?v=10';
import { paketPicker, sumberLine } from './kota-paket.js?v=2';

const COURSES = 20;            // lapis batu per bagian
const PER_COURSE = 30;         // blok per lapis (20 x 30 = 600 blok)
const STONES_PER_BLOCK = 5;    // 600 blok x 5 = 3000 batu per bagian
const BLOCKS = COURSES * PER_COURSE;
const RUBBLE = 46;             // reruntuhan per bagian
const STONE_H = 0.45;
const THICK = 2.6;             // tebal tembok, sama dengan tembok kota lainnya
const LEVELS = [
  { key: 'MUDAH', name: 'Mudah', stones: 1 },
  { key: 'SEDANG', name: 'Sedang', stones: 2 },
  { key: 'SULIT', name: 'Sulit', stones: 3 },
];
const API = '/api/kota/tembok/';
const $ = (id) => document.getElementById(id);
const fmt = (n) => Number(n).toLocaleString('id-ID');

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined && text !== null) e.textContent = text;
  return e;
}
const icon = (name) => el('i', 'bi ' + name);
async function post(path, body) {
  const res = await fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Gagal terhubung ke server. Coba lagi.');
  return data;
}

export function createNehemiahWall({ THREE, scene, groundHeight, label, toast, loggedIn, addLine, colliders, WALL }) {
  const wood = new THREE.MeshLambertMaterial({ color: 0x7A5B3A });
  const stoneMat = new THREE.MeshLambertMaterial({ color: 0xE6D7B4 });
  const foundMat = new THREE.MeshLambertMaterial({ color: 0xCDBB92 });
  const shades = [0xEADCB9, 0xE2D1AA, 0xD9C59A, 0xF0E4C6, 0xDDCBA3];
  const m4 = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1);
  const tmpPos = new THREE.Vector3(), tmpScale = new THREE.Vector3();
  const rubbleGeo = new THREE.DodecahedronGeometry(0.45, 0);
  let rs = 11;
  const rr = () => ((rs = (rs * 16807) % 2147483647) / 2147483647);

  // ---------- Satu bagian runtuh: fondasi, 600 blok batu, reruntuhan, penghalang ----------
  function buildSection(b) {
    const i = WALL.findIndex((p, k) => {
      const q = WALL[(k + 1) % WALL.length];
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / len, uz = (q[1] - p[1]) / len;
      const t = (b.x - p[0]) * ux + (b.z - p[1]) * uz, off = Math.abs((b.x - p[0]) * uz - (b.z - p[1]) * ux);
      return off < 1 && t > 0 && t < len;
    });
    const p = WALL[i], q = WALL[(i + 1) % WALL.length], len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    let ux = (q[0] - p[0]) / len, uz = (q[1] - p[1]) / len;
    // arah u dipilih supaya normal (-uz, ux) menunjuk ke dalam kota (ke tempat kerja)
    if (!insideWall(b.x - uz * 5, b.z + ux * 5)) { ux = -ux; uz = -uz; }
    const nx = -uz, nz = ux, rot = Math.atan2(-uz, ux);
    const width = b.half * 2, stoneW = width / PER_COURSE;
    const along = (t) => ({ x: b.x + ux * t, z: b.z + uz * t });
    // Fondasi: atasnya setinggi tanah tertinggi di celah, supaya lapis pertama tidak terkubur
    const groundAlong = Array.from({ length: 9 }, (_, n) => { const pt = along(-b.half + n * b.half / 4); return groundHeight(pt.x, pt.z); });
    const topY = Math.max(...groundAlong) + 0.05, lowY = Math.min(...groundAlong) - 3;
    const found = new THREE.Mesh(new THREE.BoxGeometry(width + 0.4, topY - lowY, THICK), foundMat);
    found.position.set(b.x, (topY + lowY) / 2, b.z); found.rotation.y = rot; found.receiveShadow = true; scene.add(found);
    // Blok batu: satu InstancedMesh per bagian; jumlah yang tampak mengikuti batu terpasang
    const quat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot);
    const stones = new THREE.InstancedMesh(new THREE.BoxGeometry(stoneW * 0.96, STONE_H * 0.92, THICK), stoneMat, BLOCKS);
    stones.castShadow = true; stones.receiveShadow = true;
    stones.frustumCulled = false; // batas pandang dihitung saat tembok masih kosong; tanpa ini batu baru tidak tergambar
    const slots = [];
    for (let c = 0; c < COURSES; c++) for (let k = 0; k < PER_COURSE; k++) {
      // bata berselang: lapis ganjil bergeser setengah blok
      const t = Math.min(-b.half + (k + 0.5 + (c % 2 ? 0.5 : 0)) * stoneW, b.half - stoneW / 2);
      const pos = along(t);
      slots.push(new THREE.Vector3(pos.x, topY + (c + 0.5) * STONE_H, pos.z));
      stones.setColorAt(slots.length - 1, new THREE.Color(shades[(c * 7 + k * 3 + b.n) % shades.length]));
    }
    slots.forEach((v, n) => { m4.compose(v, quat, one); stones.setMatrixAt(n, m4); });
    stones.count = 0;
    scene.add(stones);
    // Reruntuhan di kedua sisi kaki celah
    const rubble = new THREE.InstancedMesh(rubbleGeo, foundMat, RUBBLE);
    rubble.castShadow = true;
    for (let n = 0; n < RUBBLE; n++) {
      const t = (rr() - 0.5) * width * 0.95, side = rr() < 0.65 ? 1 : -1, off = 1.6 + rr() * 2.6;
      const pos = along(t), x = pos.x + nx * side * off, z = pos.z + nz * side * off, sc = 0.6 + rr() * 0.9;
      m4.compose(new THREE.Vector3(x, groundHeight(x, z) + 0.15 * sc, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rr() * 3, rr() * 3, rr() * 3)), new THREE.Vector3(sc, sc * 0.7, sc));
      rubble.setMatrixAt(n, m4);
    }
    scene.add(rubble);
    // Penghalang tak terlihat di sepanjang celah (pemain tidak keluar kota lewat sini)
    const a = along(-b.half - 0.5), e = along(b.half + 0.5);
    addLine(a.x, a.z, e.x, e.z, THICK / 2 + 0.1);
    return { b, ux, uz, nx, nz, rot, quat, along, topY, stones, slots, rubble, shown: 0 };
  }
  const sections = BREACHES.map(buildSection);

  // ---------- Tempat kerja (pindah ke bagian yang sedang dibangun) ----------
  // Perancah: koordinat lokal x = sepanjang tembok, z = ke dalam kota
  const scaffold = new THREE.Group();
  const poleCols = [-7, -8 / 3, 8 / 3, 7].map(() => ({ x: 0, z: 0, r: 0.25 }));
  [-7, -8 / 3, 8 / 3, 7].forEach((t) => {
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.16, 9.5, 0.16), wood);
    pole.position.set(t, 4.5, THICK / 2 + 0.9); pole.castShadow = true; scaffold.add(pole);
  });
  [2.6, 5.4, 8.2].forEach((h) => {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.1, 0.7), wood);
    plank.position.set(0, h, THICK / 2 + 0.9); scaffold.add(plank);
  });
  scene.add(scaffold);
  poleCols.forEach((c) => colliders.push(c));
  // Papan mandor: muka papan (sisi +z kotak) menghadap ke dalam kota
  const board = new THREE.Group();
  [-0.8, 0.8].forEach((o) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.2, 0.14), wood);
    post.position.set(o, 1.1, 0); post.castShadow = true; board.add(post);
  });
  const boardCv = document.createElement('canvas'); boardCv.width = 512; boardCv.height = 320;
  const boardTex = new THREE.CanvasTexture(boardCv); boardTex.colorSpace = THREE.SRGBColorSpace;
  const plankMesh = new THREE.Mesh(new THREE.BoxGeometry(2, 1.25, 0.1), [wood, wood, wood, wood, new THREE.MeshLambertMaterial({ map: boardTex }), wood]);
  plankMesh.position.set(0, 1.75, 0); plankMesh.castShadow = true; board.add(plankMesh);
  scene.add(board);
  const boardCol = { x: 0, z: 0, r: 0.9 };
  colliders.push(boardCol);
  const place = { kind: 'TEMBOK', title: 'Tembok Nehemia', region: 'Tembok Nehemia' };
  const door = { x: 0, z: 0, yaw: 0, place, region: place.region, inner: true };
  let sign = null;

  function moveSite(sec) {
    scaffold.position.set(sec.b.x, sec.topY, sec.b.z); scaffold.rotation.y = sec.rot;
    [-7, -8 / 3, 8 / 3, 7].forEach((t, n) => { const p = sec.along(t); poleCols[n].x = p.x + sec.nx * (THICK / 2 + 0.9); poleCols[n].z = p.z + sec.nz * (THICK / 2 + 0.9); });
    const bp = sec.along(3.5), bx = bp.x + sec.nx * 8, bz = bp.z + sec.nz * 8;
    board.position.set(bx, groundHeight(bx, bz), bz); board.rotation.y = sec.rot;
    boardCol.x = bx; boardCol.z = bz;
    door.x = bx + sec.nx * 1.4; door.z = bz + sec.nz * 1.4; door.yaw = Math.atan2(sec.nx, sec.nz);
  }

  const s = { loaded: false, wall: null, me: null, wallError: false, active: -1, grow: [], dialog: 'closed', round: null, result: null, busy: false };

  function drawBoard() {
    const g = boardCv.getContext('2d');
    g.fillStyle = '#5C4330'; g.fillRect(0, 0, 512, 320);
    g.fillStyle = '#EFE3C8'; g.fillRect(14, 14, 484, 292);
    g.textAlign = 'center'; g.fillStyle = '#1A237E'; g.font = '900 46px Poppins, Inter, sans-serif'; g.fillText('TEMBOK NEHEMIA', 256, 78);
    g.fillStyle = '#4A3520'; g.font = '700 28px Inter, sans-serif';
    const w = s.wall;
    if (w) {
      g.fillText(w.done ? 'Seluruh tembok sudah pulih!' : 'Bagian ' + w.section + ' dari ' + w.sections, 256, 136);
      g.font = '900 44px Poppins, Inter, sans-serif'; g.fillText(fmt(w.inSection) + ' / ' + fmt(w.perSection), 256, 194);
      g.fillStyle = '#D8C79C'; g.fillRect(56, 230, 400, 22);
      g.fillStyle = w.done ? '#16A34A' : '#FFC107'; g.fillRect(56, 230, 400 * Math.min(1, w.inSection / w.perSection), 22);
      g.fillStyle = '#4A3520'; g.font = '700 22px Inter, sans-serif'; g.fillText('Seluruh tembok: ' + fmt(w.totalStones) + ' / ' + fmt(w.target) + ' batu', 256, 288);
    } else g.fillText('Jawab soal, pasang batu!', 256, 160);
    boardTex.needsUpdate = true;
  }
  function setSign() {
    if (sign) scene.remove(sign);
    const w = s.wall, sec = sections[Math.max(0, s.active)];
    const top = w ? (w.done ? 'TEMBOK NEHEMIA · Pulih' : 'TEMBOK NEHEMIA · Bagian ' + w.section + '/' + w.sections) : 'TEMBOK NEHEMIA · Isi Kata';
    const text = w ? fmt(w.inSection) + ' / ' + fmt(w.perSection) + ' batu' : 'Isi Kata';
    sign = label([top, text], { width: 600, progress: w ? w.inSection / w.perSection : null });
    sign.position.set(sec.b.x + sec.nx * 3, sec.topY + COURSES * STONE_H + 3, sec.b.z + sec.nz * 3);
    scene.add(sign);
  }

  // Bagian sebelum yang aktif penuh, bagian aktif sesuai batu, bagian sesudahnya masih runtuh
  function applyWall(wall) {
    const prevActive = s.active;
    s.wall = wall;
    const active = wall.done ? -1 : wall.section - 1;
    sections.forEach((sec, i) => {
      const done = wall.done || i < wall.section - 1;
      const target = done ? BLOCKS : i === active ? Math.min(BLOCKS, Math.floor(wall.inSection / STONES_PER_BLOCK)) : 0;
      // Blok baru turun berurutan (paling lama 1,5 detik); saat kota pertama dimuat langsung tampak
      if (target > sec.shown && s.loaded) {
        const step = Math.min(0.08, 1.5 / (target - sec.shown));
        for (let n = sec.shown; n < target; n++) {
          s.grow.push({ sec, n, t: -(n - sec.shown) * step });
          m4.compose(sec.slots[n], sec.quat, tmpScale.setScalar(0.001)); sec.stones.setMatrixAt(n, m4);
        }
      }
      sec.shown = target;
      sec.stones.count = target;
      sec.stones.instanceMatrix.needsUpdate = true;
      if (sec.stones.instanceColor) sec.stones.instanceColor.needsUpdate = true;
      sec.rubble.count = Math.round(RUBBLE * (1 - target / BLOCKS));
    });
    s.active = active;
    const siteSec = sections[active >= 0 ? active : sections.length - 1];
    if (active !== prevActive) {
      moveSite(siteSec);
      scaffold.visible = active >= 0;
      if (s.loaded && prevActive >= 0) toast(active >= 0 ? 'Bagian ' + (prevActive + 1) + ' tembok pulih! Pembangunan pindah ke bagian ' + (active + 1) + '.' : 'Seluruh Tembok Nehemia sudah pulih!');
    }
    s.loaded = true;
    drawBoard(); setSign();
    if (s.dialog === 'start') renderStart();
  }
  async function loadWall() {
    try {
      const res = await fetch(API + 'papan');
      if (!res.ok) throw new Error();
      s.wallError = false;
      applyWall(await res.json());
    } catch (e) {
      s.wallError = true;
      if (s.dialog === 'start') renderStart();
    }
  }
  moveSite(sections[0]); drawBoard(); setSign(); loadWall();
  // Tembok bersama: muat ulang tiap 30 detik supaya batu dari pemain lain ikut terlihat
  setInterval(() => { if (!document.hidden && !s.round) loadWall(); }, 30000);

  // Blok baru "turun" ke tempatnya
  function update(dt) {
    if (!s.grow.length) return;
    const touched = new Set();
    s.grow = s.grow.filter((g) => {
      g.t += dt;
      const k = Math.max(0, Math.min(1, g.t / 0.5));
      tmpPos.copy(g.sec.slots[g.n]); tmpPos.y += (1 - k) * 2.5;
      tmpScale.setScalar(Math.max(0.001, k));
      m4.compose(tmpPos, g.sec.quat, tmpScale); g.sec.stones.setMatrixAt(g.n, m4);
      touched.add(g.sec);
      return k < 1;
    });
    touched.forEach((sec) => { sec.stones.instanceMatrix.needsUpdate = true; });
  }

  // ---------- Jendela permainan ----------
  const ui = { dialog: $('kota-tembok'), body: $('kota-tembok-body'), title: $('kota-tembok-title'), close: $('kota-tembok-close') };
  function openDialog(kind) {
    s.dialog = kind;
    ui.dialog.classList.remove('hidden');
  }
  function hide() { s.dialog = 'closed'; ui.dialog.classList.add('hidden'); }
  async function closeDialog() {
    if (s.dialog === 'closed') return;
    if (s.round && s.round.answered > 0 && !s.round.finishing) {
      if (!window.confirm(s.round.counted ? 'Akhiri ronde sekarang? Batu yang sudah kamu pasang tetap tersimpan, dan ronde ini terhitung dalam jatah hari ini.' : 'Akhiri ronde latihan sekarang?')) return;
      await finish();
      return;
    }
    s.round = null;
    hide();
  }
  function progressBar(parent) {
    const w = s.wall;
    if (!w) return;
    const box = el('div', 'rounded-2xl bg-white/10 p-3');
    const row = el('div', 'flex items-center justify-between text-xs font-bold');
    row.append(el('span', 'text-highlight uppercase tracking-widest text-[10px] font-black', w.done ? 'Seluruh tembok pulih' : 'Bagian ' + w.section + ' dari ' + w.sections));
    row.append(el('span', '', fmt(w.inSection) + ' / ' + fmt(w.perSection) + ' batu'));
    const bar = el('div', 'mt-2 h-2.5 rounded-full bg-white/15 overflow-hidden');
    const fill = el('div', 'h-full rounded-full ' + (w.done ? 'bg-success' : 'bg-highlight'));
    fill.style.width = Math.min(100, (w.inSection / w.perSection) * 100) + '%';
    bar.append(fill);
    // Sepuluh kotak kecil: bagian yang sudah pulih (hijau), sedang dibangun (kuning), belum (abu-abu)
    const parts = el('div', 'mt-2 flex gap-1');
    for (let i = 1; i <= w.sections; i++) {
      const done = w.done || i < w.section;
      parts.append(el('span', 'h-1.5 flex-1 rounded-full ' + (done ? 'bg-success' : i === w.section ? 'bg-highlight' : 'bg-white/15')));
    }
    box.append(row, bar, parts, el('p', 'mt-1.5 text-[11px] text-white/60', 'Seluruh tembok: ' + fmt(w.totalStones) + ' / ' + fmt(w.target) + ' batu'));
    parent.appendChild(box);
  }
  function quotaNote(parent) {
    if (!s.me) return;
    const left = s.me.roundsLeft;
    const p = el('p', 'mt-3 rounded-xl px-3 py-2 text-xs font-bold ' + (left > 0 ? 'bg-white/10' : 'bg-accent/25'));
    p.append(icon(left > 0 ? 'bi-calendar-check text-highlight mr-1' : 'bi-hourglass-split text-highlight mr-1'),
      document.createTextNode(left > 0
        ? 'Jatah hari ini: ' + left + ' dari ' + s.me.dailyRounds + ' ronde lagi yang memasang batu.'
        : 'Jatah ' + s.me.dailyRounds + ' ronde hari ini sudah habis. Kamu tetap boleh berlatih (tanpa batu dan XP); jatah baru mulai pukul 00.00 WITA.'));
    parent.appendChild(p);
  }
  async function loadMe() {
    if (!loggedIn) return;
    try {
      const res = await fetch(API + 'saya');
      if (res.ok) { s.me = await res.json(); if (s.dialog === 'start') renderStart(); }
    } catch (e) { /* jatah tidak tampil; permainan tetap bisa dimulai */ }
  }
  function leaderboard(parent) {
    const top = s.wall ? s.wall.topWeek : [];
    const box = el('div', 'mt-4');
    box.append(el('p', 'mb-1.5 text-[10px] font-black uppercase tracking-[0.2em] text-highlight', 'Tukang terbaik minggu ini'));
    if (!top.length) { box.append(el('p', 'text-xs text-white/60', 'Belum ada batu minggu ini. Jadilah tukang pertama!')); parent.appendChild(box); return; }
    const ol = el('ol', 'space-y-1');
    top.forEach((t, n) => {
      const li = el('li', 'flex items-center gap-2 rounded-xl bg-white/5 px-3 py-1.5 text-sm');
      li.append(el('span', 'w-5 font-black ' + (n === 0 ? 'text-highlight' : 'text-white/60'), String(n + 1)), el('span', 'flex-1 truncate font-bold', t.name), el('span', 'text-xs font-black text-highlight', fmt(t.stones) + ' batu'));
      ol.appendChild(li);
    });
    box.append(ol);
    parent.appendChild(box);
  }
  function renderStart() {
    ui.title.textContent = 'Tembok Nehemia';
    ui.body.textContent = '';
    if (s.wallError && !s.wall) {
      ui.body.appendChild(el('p', 'py-4 text-center text-sm font-bold text-red-300', 'Keadaan tembok tidak bisa dimuat. Periksa koneksi lalu coba lagi.'));
      const r = el('button', 'w-full rounded-xl bg-white/10 hover:bg-white/20 px-4 py-2.5 text-sm font-bold', 'Coba lagi'); r.type = 'button'; r.addEventListener('click', loadWall);
      ui.body.appendChild(r);
      return;
    }
    ui.body.appendChild(el('p', 'mb-3 text-sm text-white/85', 'Tembok kota runtuh di 10 bagian! Bangun kembali bersama pemain lain, bagian demi bagian: lengkapi kata yang hilang dalam ayat. Setiap jawaban benar memasang batu, dan setiap 3 jawaban benar berturut-turut memberi 1 batu bonus.'));
    progressBar(ui.body);
    if (!loggedIn) {
      const a = el('a', 'mt-4 flex items-center justify-center gap-2 rounded-2xl bg-accent hover:bg-accent-hover px-4 py-3 font-black');
      a.href = '/?auth=masuk&kembali=%2Fkota';
      a.append(icon('bi-person-circle'), document.createTextNode('Masuk akun untuk ikut membangun'));
      ui.body.appendChild(a);
    } else {
      quotaNote(ui.body);
      const practice = s.me && s.me.roundsLeft <= 0;
      ui.body.appendChild(el('p', 'mt-4 mb-2 text-[10px] font-black uppercase tracking-[0.2em] text-highlight', practice ? 'Latihan: pilih tingkat (10 soal)' : 'Pilih tingkat (10 soal)'));
      const grid = el('div', 'grid grid-cols-3 gap-2');
      LEVELS.forEach((lv) => {
        const b = el('button', 'rounded-2xl px-2 py-3 text-center ' + (practice ? 'bg-white/10 hover:bg-white/20' : 'bg-accent hover:bg-accent-hover'));
        b.type = 'button';
        b.append(el('span', 'block font-black', lv.name), el('span', 'block text-[11px] font-bold text-white/85', practice ? 'latihan' : lv.stones + ' batu / jawaban'));
        b.addEventListener('click', () => start(lv.key));
        grid.appendChild(b);
      });
      ui.body.appendChild(grid);
      paketPicker(ui.body, {
        bentuk: 'ftb', gedung: 'tembok-nehemia', title: practice ? 'Latihan per tema' : 'Atau bangun per tema',
        note: 'Soal dari satu paket tema susunan tim (semua tingkat, paling banyak 10). Jatah harian sama; batu sesuai tingkat setiap soal.',
        onPick: (paket) => start(null, paket),
      });
    }
    leaderboard(ui.body);
  }
  function openBoard() {
    renderStart();
    openDialog('start');
    loadWall();
    loadMe();
  }

  // level = tingkat (soal acak dari Bank) atau paket = Paket Soal pilihan (per tema)
  async function start(level, paket) {
    ui.body.textContent = '';
    ui.body.appendChild(el('p', 'py-6 text-center text-sm text-white/70', 'Menyiapkan soal…'));
    try {
      const data = await post('mulai', paket ? { paketId: paket.paketId } : { tingkat: level });
      s.round = { id: data.sessionId, level: data.level, paket: data.paket || null, counted: data.counted, questions: data.questions, index: 0, answered: 0, correct: 0, stones: 0, streak: 0, last: null, finishing: false };
      s.dialog = 'round';
      renderQuestion();
    } catch (e) {
      ui.body.textContent = '';
      ui.body.appendChild(el('p', 'py-4 text-center text-sm font-bold text-red-300', e.message));
      const back = el('button', 'w-full rounded-xl bg-white/10 hover:bg-white/20 px-4 py-2.5 text-sm font-bold', 'Kembali'); back.type = 'button'; back.addEventListener('click', renderStart);
      ui.body.appendChild(back);
    }
  }

  function renderQuestion() {
    const r = s.round, q = r.questions[r.index];
    ui.title.textContent = 'Soal ' + (r.index + 1) + ' dari ' + r.questions.length;
    ui.body.textContent = '';
    const stat = el('div', 'flex flex-wrap gap-1.5 text-[11px] font-black');
    if (r.paket) stat.append(el('span', 'max-w-[12rem] truncate rounded-full bg-white/10 px-2.5 py-1', 'Tema: ' + r.paket.paket));
    stat.append(el('span', 'rounded-full bg-white/10 px-2.5 py-1', LEVELS.find((l) => l.key === q.level).name));
    if (r.counted) {
      const st = el('span', 'rounded-full bg-highlight text-primary-dark px-2.5 py-1'); st.append(icon('bi-bricks mr-1'), document.createTextNode(r.stones + ' batu'));
      stat.append(st);
    } else stat.append(el('span', 'rounded-full bg-accent px-2.5 py-1', 'Latihan · tanpa batu'));
    if (r.streak > 0) stat.append(el('span', 'rounded-full bg-success px-2.5 py-1', r.streak + ' benar beruntun'));
    ui.body.appendChild(stat);

    const form = el('form', 'mt-4');
    const sentence = el('p', 'text-lg leading-[2.4rem] font-semibold');
    const inputs = [];
    q.segments.forEach((seg, n) => {
      sentence.append(document.createTextNode(seg));
      if (n < q.blanks.length) {
        const inp = el('input', 'mx-1 inline-block align-middle rounded-lg bg-white text-primary font-black uppercase tracking-wide px-2 py-1 text-base text-center placeholder:text-slate-300');
        inp.maxLength = 40; inp.autocomplete = 'off'; inp.autocapitalize = 'characters'; inp.spellcheck = false;
        inp.setAttribute('aria-label', 'Kata yang hilang ' + (n + 1) + ' (' + q.blanks[n].length + ' huruf)');
        inp.placeholder = '•'.repeat(Math.min(q.blanks[n].length, 14));
        inp.style.width = Math.min(16, q.blanks[n].length * 0.95 + 1.6) + 'em';
        inputs.push(inp);
        sentence.append(inp);
      }
    });
    form.append(sentence);
    form.append(el('p', 'mt-2 text-[11px] text-white/60', 'Titik-titik menunjukkan jumlah huruf. Huruf besar/kecil tidak masalah.'));
    form.append(sumberLine(q.sumber, 'mt-1'));
    const feedback = el('div', 'mt-3');
    const btn = el('button', 'mt-4 w-full rounded-2xl bg-accent hover:bg-accent-hover px-4 py-3 font-black disabled:opacity-60');
    btn.type = 'submit'; btn.append(icon('bi-bricks mr-1'), document.createTextNode(r.counted ? 'Pasang Batu' : 'Periksa Jawaban'));
    form.append(feedback, btn);
    ui.body.appendChild(form);
    setTimeout(() => inputs[0] && inputs[0].focus({ preventScroll: true }), 50);

    let answered = false;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (answered) { next(); return; }
      if (s.busy) return;
      if (inputs.some((i) => !i.value.trim())) { feedback.textContent = ''; feedback.append(el('p', 'text-xs font-bold text-highlight', 'Isi semua bagian yang kosong dulu.')); return; }
      s.busy = true; btn.disabled = true;
      try {
        const data = await post('jawab', { sessionId: r.id, index: r.index, answers: inputs.map((i) => i.value) });
        answered = true;
        r.answered = data.state.answered; r.correct = data.state.correct; r.stones = data.state.stones; r.streak = data.streak;
        inputs.forEach((inp, n) => {
          inp.readOnly = true;
          inp.classList.add('ring-4', data.details[n].correct ? 'ring-success' : 'ring-accent');
        });
        feedback.textContent = '';
        const box = el('div', 'rounded-2xl px-3 py-2.5 ' + (data.correct ? 'bg-success/25' : 'bg-accent/25'));
        const head = el('p', 'font-black');
        head.append(icon(data.correct ? 'bi-check-circle-fill text-green-300 mr-1' : 'bi-x-circle-fill text-accent mr-1'),
          document.createTextNode(!data.correct ? (r.counted ? 'Belum tepat, batu tidak terpasang.' : 'Belum tepat.')
            : !r.counted ? 'Benar!' : 'Benar! +' + data.stones + ' batu' + (data.stones > LEVELS.find((l) => l.key === q.level).stones ? ' (termasuk bonus beruntun)' : '')));
        box.append(head);
        data.details.forEach((d) => {
          const line = el('p', 'mt-1 text-xs text-white/85');
          line.append(el('b', 'tracking-wide', d.word), document.createTextNode(d.explanation ? ' · ' + d.explanation : ''));
          box.append(line);
        });
        feedback.append(box);
        btn.textContent = r.index + 1 < r.questions.length ? 'Soal berikutnya' : 'Lihat hasil';
        btn.disabled = false;
        btn.focus({ preventScroll: true });
      } catch (err) {
        feedback.textContent = '';
        feedback.append(el('p', 'text-xs font-bold text-red-300', err.message));
        btn.disabled = false;
      } finally { s.busy = false; }
    });
  }
  function next() {
    const r = s.round;
    if (r.index + 1 < r.questions.length) { r.index++; renderQuestion(); } else finish();
  }

  async function finish() {
    const r = s.round;
    if (!r || r.finishing) return;
    r.finishing = true;
    ui.body.textContent = '';
    ui.body.appendChild(el('p', 'py-6 text-center text-sm text-white/70', 'Memasang batu di tembok…'));
    try {
      const data = await post('selesai', { sessionId: r.id });
      s.round = null;
      s.result = data;
      if (s.me) s.me.roundsLeft = data.roundsLeft;
      applyWall(data.wall);
      renderResult(data);
      if (data.stones > 0) toast('+' + data.stones + ' batu terpasang di Tembok Nehemia!');
    } catch (e) {
      s.round = null;
      ui.body.textContent = '';
      ui.body.appendChild(el('p', 'py-4 text-center text-sm font-bold text-red-300', e.message));
    }
  }
  function renderResult(d) {
    s.dialog = 'result';
    ui.title.textContent = 'Hasil Pembangunan';
    ui.body.textContent = '';
    const top = el('div', 'text-center');
    top.append(el('p', 'text-4xl text-highlight', ''));
    top.firstChild.append(icon('bi-bricks'));
    top.append(el('p', 'mt-1 font-heading font-extrabold text-2xl', d.counted ? '+' + d.stones + ' batu' : 'Ronde latihan'));
    top.append(el('p', 'text-sm text-white/80', d.correct + ' dari ' + d.total + ' jawaban benar'));
    if (d.counted) top.append(el('p', 'mt-2 inline-flex items-center gap-1.5 rounded-full bg-highlight text-primary-dark px-3 py-1 text-sm font-black', '+' + d.xp + ' XP'));
    top.append(el('p', 'mt-2 text-[11px] text-white/70', d.counted
      ? (d.roundsLeft > 0 ? 'Jatah hari ini: ' + d.roundsLeft + ' ronde lagi yang memasang batu.' : 'Jatah 3 ronde hari ini sudah habis. Sampai besok, tukang!')
      : 'Latihan tidak memasang batu dan tidak memberi XP. Jatah baru mulai pukul 00.00 WITA.'));
    if (d.wallFinishedNow) top.append(el('p', 'mt-3 rounded-xl bg-success px-3 py-2 text-sm font-black', 'Seluruh tembok sudah pulih! Batumu menyelesaikan pembangunan (Nehemia 6:15).'));
    else if (d.sectionFinishedNow) top.append(el('p', 'mt-3 rounded-xl bg-success px-3 py-2 text-sm font-black', 'Bagian ' + d.sectionFinishedNow + ' tembok pulih berkat batumu! Pembangunan pindah ke bagian ' + (d.sectionFinishedNow + 1) + '.'));
    ui.body.appendChild(top);
    const gap = el('div', 'mt-4'); ui.body.appendChild(gap);
    progressBar(gap);
    leaderboard(ui.body);
    const actions = el('div', 'mt-4 grid grid-cols-2 gap-2');
    const again = el('button', 'rounded-xl bg-accent hover:bg-accent-hover px-3 py-2.5 font-black text-sm', 'Main lagi'); again.type = 'button';
    again.addEventListener('click', () => { s.dialog = 'start'; renderStart(); });
    const see = el('button', 'rounded-xl bg-white/10 hover:bg-white/20 px-3 py-2.5 font-bold text-sm', 'Lihat tembok'); see.type = 'button';
    see.addEventListener('click', hide);
    actions.append(again, see);
    ui.body.appendChild(actions);
  }

  ui.close.addEventListener('click', closeDialog);

  return {
    door, update, openBoard, closeDialog,
    dialogOpen: () => s.dialog !== 'closed',
    // Tempat kerja yang sedang aktif (untuk penanda di peta); null jika seluruh tembok sudah pulih
    site: () => (s.active >= 0 ? { x: door.x, z: door.z, section: s.active + 1 } : null),
    debug: () => ({ active: s.active + 1, shown: sections.map((sec) => sec.shown), rubble: sections.map((sec) => sec.rubble.count), growing: s.grow.length, wall: s.wall, me: s.me, dialog: s.dialog, door: { x: +door.x.toFixed(1), z: +door.z.toFixed(1) }, round: s.round ? { index: s.round.index, answered: s.round.answered, stones: s.round.stones, counted: s.round.counted } : null }),
  };
}
