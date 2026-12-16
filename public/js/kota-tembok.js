// Tembok Nehemia: bagian tembok barat kota yang runtuh, dibangun kembali bersama oleh semua pemain (Nehemia 4:6).
// Setiap jawaban benar soal Fill the Blank memasang batu; tinggi tembok = jumlah batu semua pemain (dari server).
// Papan mandor di halaman kerja membuka jendela permainan. Semua teks dari server dipasang dengan textContent.
import { BREACH, NEHEMIA_YARD } from './kota-tempat.js?v=6';

const COURSES = 20;            // lapis batu
const PER_COURSE = 30;         // batu per lapis (20 x 30 = 600 = target tembok)
const STONE_H = 0.45;
const THICK = 2.6;             // tebal tembok, sama dengan tembok kota lainnya
const LEVELS = [
  { key: 'MUDAH', name: 'Mudah', stones: 1 },
  { key: 'SEDANG', name: 'Sedang', stones: 2 },
  { key: 'SULIT', name: 'Sulit', stones: 3 },
];
const API = '/api/kota/tembok/';
const $ = (id) => document.getElementById(id);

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
  // Arah garis tembok di celah (dari titik sudut WALL yang memuat celah)
  const i = WALL.findIndex((p, k) => {
    const q = WALL[(k + 1) % WALL.length];
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / len, uz = (q[1] - p[1]) / len;
    const t = (BREACH.x - p[0]) * ux + (BREACH.z - p[1]) * uz, off = Math.abs((BREACH.x - p[0]) * uz - (BREACH.z - p[1]) * ux);
    return off < 1 && t > 0 && t < len;
  });
  const p = WALL[i], q = WALL[(i + 1) % WALL.length];
  const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const ux = (q[0] - p[0]) / len, uz = (q[1] - p[1]) / len;
  let nx = -uz, nz = ux; // arah ke dalam kota (ke halaman kerja)
  if ((NEHEMIA_YARD.x - BREACH.x) * nx + (NEHEMIA_YARD.z - BREACH.z) * nz < 0) { nx = -nx; nz = -nz; }
  const rot = -Math.atan2(uz, ux);
  const width = BREACH.half * 2, stoneW = width / PER_COURSE;
  const along = (t) => ({ x: BREACH.x + ux * t, z: BREACH.z + uz * t });

  // Fondasi batu di sepanjang celah: atasnya setinggi tanah tertinggi di celah, sehingga lapis batu pertama tidak
  // terkubur dan tanah yang lebih rendah di ujung celah tertutup fondasi (seperti sisa tembok lama)
  const groundAlong = Array.from({ length: 9 }, (_, n) => { const pt = along(-BREACH.half + n * BREACH.half / 4); return groundHeight(pt.x, pt.z); });
  const topY = Math.max(...groundAlong) + 0.05, lowY = Math.min(...groundAlong) - 3;
  const stoneMat = new THREE.MeshLambertMaterial({ color: 0xE6D7B4 });
  const found = new THREE.Mesh(new THREE.BoxGeometry(width + 0.4, topY - lowY, THICK), new THREE.MeshLambertMaterial({ color: 0xCDBB92 }));
  found.position.set(BREACH.x, (topY + lowY) / 2, BREACH.z); found.rotation.y = rot; found.receiveShadow = true; scene.add(found);
  const wallY0 = topY;

  // Batu tembok: satu InstancedMesh; jumlah yang tampak = batu yang sudah dipasang semua pemain
  const geo = new THREE.BoxGeometry(stoneW * 0.96, STONE_H * 0.92, THICK);
  const stones = new THREE.InstancedMesh(geo, stoneMat, COURSES * PER_COURSE);
  stones.castShadow = true; stones.receiveShadow = true;
  stones.frustumCulled = false; // batas pandang dihitung saat tembok masih kosong; tanpa ini batu baru tidak tergambar
  const shades = [0xEADCB9, 0xE2D1AA, 0xD9C59A, 0xF0E4C6, 0xDDCBA3];
  const m4 = new THREE.Matrix4(), quat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot), one = new THREE.Vector3(1, 1, 1);
  const slots = [];
  for (let c = 0; c < COURSES; c++) for (let k = 0; k < PER_COURSE; k++) {
    // susun bata berselang (lapis ganjil bergeser setengah batu, ujungnya dipotong rapi oleh skala)
    const t = -BREACH.half + (k + 0.5 + (c % 2 ? 0.5 : 0)) * stoneW;
    const tt = Math.min(t, BREACH.half - stoneW / 2);
    const pos = along(tt);
    slots.push(new THREE.Vector3(pos.x, wallY0 + (c + 0.5) * STONE_H, pos.z));
    stones.setColorAt(slots.length - 1, new THREE.Color(shades[(c * 7 + k * 3) % shades.length]));
  }
  for (let n = 0; n < slots.length; n++) { m4.compose(slots[n], quat, one); stones.setMatrixAt(n, m4); }
  stones.count = 0;
  scene.add(stones);

  // Reruntuhan batu di kaki celah: makin sedikit saat tembok makin tinggi
  const rubbleGeo = new THREE.DodecahedronGeometry(0.45, 0);
  const rubble = new THREE.InstancedMesh(rubbleGeo, new THREE.MeshLambertMaterial({ color: 0xCDBB92 }), 46);
  rubble.castShadow = true;
  let rs = 11;
  const rr = () => ((rs = (rs * 16807) % 2147483647) / 2147483647);
  for (let n = 0; n < 46; n++) {
    const t = (rr() - 0.5) * width * 0.95, side = rr() < 0.65 ? 1 : -1, off = 1.6 + rr() * 2.6;
    const pos = along(t), x = pos.x + nx * side * off, z = pos.z + nz * side * off;
    const s = 0.6 + rr() * 0.9;
    m4.compose(new THREE.Vector3(x, groundHeight(x, z) + 0.15 * s, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rr() * 3, rr() * 3, rr() * 3)), new THREE.Vector3(s, s * 0.7, s));
    rubble.setMatrixAt(n, m4);
  }
  scene.add(rubble);

  // Perancah kayu di sisi dalam tembok
  const wood = new THREE.MeshLambertMaterial({ color: 0x7A5B3A });
  const sx = nx * (THICK / 2 + 0.9), sz = nz * (THICK / 2 + 0.9);
  [-BREACH.half + 1, -BREACH.half / 3, BREACH.half / 3, BREACH.half - 1].forEach((t) => {
    const pos = along(t), x = pos.x + sx, z = pos.z + sz;
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.16, 9.5, 0.16), wood);
    pole.position.set(x, wallY0 + 4.5, z); pole.castShadow = true; scene.add(pole);
    colliders.push({ x, z, r: 0.25 });
  });
  [2.6, 5.4, 8.2].forEach((h) => {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(width - 1.2, 0.1, 0.7), wood);
    plank.position.set(BREACH.x + sx, wallY0 + h, BREACH.z + sz); plank.rotation.y = rot; scene.add(plank);
  });
  // Penghalang tak terlihat di sepanjang celah (pemain tidak keluar kota lewat sini)
  const a = along(-BREACH.half - 0.5), b = along(BREACH.half + 0.5);
  addLine(a.x, a.z, b.x, b.z, THICK / 2 + 0.1);

  // Papan mandor di halaman kerja, menghadap tembok... dan menghadap pemain yang datang dari kota
  const yard = { x: NEHEMIA_YARD.x + nx * 1.5 + ux * 3.5, z: NEHEMIA_YARD.z + nz * 1.5 + uz * 3.5 };
  const yy = groundHeight(yard.x, yard.z);
  [-0.8, 0.8].forEach((o) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.2, 0.14), wood);
    post.position.set(yard.x + ux * o, yy + 1.1, yard.z + uz * o); post.castShadow = true; scene.add(post);
  });
  const boardCv = document.createElement('canvas'); boardCv.width = 512; boardCv.height = 320;
  const boardTex = new THREE.CanvasTexture(boardCv); boardTex.colorSpace = THREE.SRGBColorSpace;
  // sisi +z kotak = muka papan; diputar supaya menghadap ke dalam kota (arah n)
  const plank = new THREE.Mesh(new THREE.BoxGeometry(2, 1.25, 0.1), [wood, wood, wood, wood, new THREE.MeshLambertMaterial({ map: boardTex }), wood]);
  plank.position.set(yard.x, yy + 1.75, yard.z); plank.rotation.y = Math.atan2(nx, nz); plank.castShadow = true; scene.add(plank);
  colliders.push({ x: yard.x, z: yard.z, r: 0.9 });
  const place = { kind: 'TEMBOK', title: 'Tembok Nehemia', region: 'Tembok Nehemia' };
  const door = { x: yard.x + nx * 1.4, z: yard.z + nz * 1.4, yaw: Math.atan2(nx, nz), place, region: place.region, inner: true };

  let sign = null;
  const tmpPos = new THREE.Vector3(), tmpScale = new THREE.Vector3();
  const s = { loaded: false, wall: null, wallError: false, shownTarget: 0, shown: 0, grow: [], dialog: 'closed', round: null, result: null, busy: false };

  function drawBoard() {
    const g = boardCv.getContext('2d');
    g.fillStyle = '#5C4330'; g.fillRect(0, 0, 512, 320);
    g.fillStyle = '#EFE3C8'; g.fillRect(14, 14, 484, 292);
    g.textAlign = 'center'; g.fillStyle = '#1A237E'; g.font = '900 46px Poppins, Inter, sans-serif'; g.fillText('TEMBOK NEHEMIA', 256, 80);
    g.fillStyle = '#4A3520'; g.font = '700 28px Inter, sans-serif';
    if (s.wall) {
      g.fillText(s.wall.done ? 'Tembok sudah pulih!' : 'Batu terpasang:', 256, 140);
      g.font = '900 44px Poppins, Inter, sans-serif'; g.fillText(s.wall.totalStones + ' / ' + s.wall.target, 256, 196);
      g.fillStyle = '#D8C79C'; g.fillRect(56, 232, 400, 22);
      g.fillStyle = s.wall.done ? '#16A34A' : '#FFC107'; g.fillRect(56, 232, 400 * Math.min(1, s.wall.totalStones / s.wall.target), 22);
    } else g.fillText('Jawab soal, pasang batu!', 256, 160);
    boardTex.needsUpdate = true;
  }
  function setSign() {
    if (sign) scene.remove(sign);
    const text = s.wall ? s.wall.totalStones + ' / ' + s.wall.target + ' batu' : 'Isi Kata';
    sign = label(['TEMBOK NEHEMIA · Isi Kata', text], { width: 600, progress: s.wall ? s.wall.totalStones / s.wall.target : null });
    sign.position.set(BREACH.x + nx * 3, wallY0 + COURSES * STONE_H + 3, BREACH.z + nz * 3);
    scene.add(sign);
  }

  function applyWall(wall) {
    s.wall = wall;
    const target = Math.min(wall.shown, slots.length);
    // Batu baru (dari ronde sendiri atau pemain lain) turun berurutan, paling lama 1,5 detik; saat kota pertama dimuat langsung tampak
    if (target > s.shown && s.loaded) {
      const step = Math.min(0.08, 1.5 / (target - s.shown));
      for (let n = s.shown; n < target; n++) {
        s.grow.push({ n, t: -(n - s.shown) * step });
        m4.compose(slots[n], quat, tmpScale.setScalar(0.001)); stones.setMatrixAt(n, m4);
      }
    }
    s.loaded = true;
    s.shown = target;
    stones.count = target;
    rubble.count = Math.round(46 * (1 - target / slots.length));
    stones.instanceMatrix.needsUpdate = true;
    if (stones.instanceColor) stones.instanceColor.needsUpdate = true;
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
  drawBoard(); setSign(); loadWall();
  // Tembok bersama: muat ulang tiap 30 detik supaya batu dari pemain lain ikut terlihat
  setInterval(() => { if (!document.hidden && !s.round) loadWall(); }, 30000);

  // Batu baru "turun" ke tempatnya
  function update(dt) {
    if (!s.grow.length) return;
    s.grow = s.grow.filter((g) => {
      g.t += dt;
      const k = Math.max(0, Math.min(1, g.t / 0.5));
      tmpPos.copy(slots[g.n]); tmpPos.y += (1 - k) * 2.5;
      tmpScale.setScalar(Math.max(0.001, k));
      m4.compose(tmpPos, quat, tmpScale); stones.setMatrixAt(g.n, m4);
      return k < 1;
    });
    stones.instanceMatrix.needsUpdate = true;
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
      if (!window.confirm('Akhiri ronde sekarang? Batu yang sudah kamu pasang tetap tersimpan.')) return;
      await finish();
      return;
    }
    s.round = null;
    hide();
  }
  function progressBar(parent) {
    if (!s.wall) return;
    const box = el('div', 'rounded-2xl bg-white/10 p-3');
    const row = el('div', 'flex items-center justify-between text-xs font-bold');
    row.append(el('span', 'text-highlight uppercase tracking-widest text-[10px] font-black', s.wall.done ? 'Tembok sudah pulih' : 'Tembok bersama'));
    row.append(el('span', '', s.wall.totalStones + ' / ' + s.wall.target + ' batu'));
    const bar = el('div', 'mt-2 h-2.5 rounded-full bg-white/15 overflow-hidden');
    const fill = el('div', 'h-full rounded-full ' + (s.wall.done ? 'bg-success' : 'bg-highlight'));
    fill.style.width = Math.min(100, (s.wall.totalStones / s.wall.target) * 100) + '%';
    bar.append(fill);
    box.append(row, bar);
    parent.appendChild(box);
  }
  function leaderboard(parent) {
    const top = s.wall ? s.wall.topWeek : [];
    const box = el('div', 'mt-4');
    box.append(el('p', 'mb-1.5 text-[10px] font-black uppercase tracking-[0.2em] text-highlight', 'Tukang terbaik minggu ini'));
    if (!top.length) { box.append(el('p', 'text-xs text-white/60', 'Belum ada batu minggu ini. Jadilah tukang pertama!')); parent.appendChild(box); return; }
    const ol = el('ol', 'space-y-1');
    top.forEach((t, n) => {
      const li = el('li', 'flex items-center gap-2 rounded-xl bg-white/5 px-3 py-1.5 text-sm');
      li.append(el('span', 'w-5 font-black ' + (n === 0 ? 'text-highlight' : 'text-white/60'), String(n + 1)), el('span', 'flex-1 truncate font-bold', t.name), el('span', 'text-xs font-black text-highlight', t.stones + ' batu'));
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
    ui.body.appendChild(el('p', 'mb-3 text-sm text-white/85', 'Tembok kota runtuh! Bantu membangunnya kembali bersama pemain lain: lengkapi kata yang hilang dalam ayat. Setiap jawaban benar memasang batu, dan setiap 3 jawaban benar berturut-turut memberi 1 batu bonus.'));
    progressBar(ui.body);
    if (!loggedIn) {
      const a = el('a', 'mt-4 flex items-center justify-center gap-2 rounded-2xl bg-accent hover:bg-accent-hover px-4 py-3 font-black');
      a.href = '/?auth=masuk&kembali=%2Fkota';
      a.append(icon('bi-person-circle'), document.createTextNode('Masuk akun untuk ikut membangun'));
      ui.body.appendChild(a);
    } else {
      ui.body.appendChild(el('p', 'mt-4 mb-2 text-[10px] font-black uppercase tracking-[0.2em] text-highlight', 'Pilih tingkat (10 soal)'));
      const grid = el('div', 'grid grid-cols-3 gap-2');
      LEVELS.forEach((lv) => {
        const b = el('button', 'rounded-2xl bg-accent hover:bg-accent-hover px-2 py-3 text-center');
        b.type = 'button';
        b.append(el('span', 'block font-black', lv.name), el('span', 'block text-[11px] font-bold text-white/85', lv.stones + ' batu / jawaban'));
        b.addEventListener('click', () => start(lv.key));
        grid.appendChild(b);
      });
      ui.body.appendChild(grid);
    }
    leaderboard(ui.body);
  }
  function openBoard() {
    renderStart();
    openDialog('start');
    loadWall();
  }

  async function start(level) {
    ui.body.textContent = '';
    ui.body.appendChild(el('p', 'py-6 text-center text-sm text-white/70', 'Menyiapkan soal…'));
    try {
      const data = await post('mulai', { tingkat: level });
      s.round = { id: data.sessionId, level, questions: data.questions, index: 0, answered: 0, correct: 0, stones: 0, streak: 0, last: null, finishing: false };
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
    stat.append(el('span', 'rounded-full bg-white/10 px-2.5 py-1', LEVELS.find((l) => l.key === r.level).name));
    const st = el('span', 'rounded-full bg-highlight text-primary-dark px-2.5 py-1'); st.append(icon('bi-bricks mr-1'), document.createTextNode(r.stones + ' batu'));
    stat.append(st);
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
    const feedback = el('div', 'mt-3');
    const btn = el('button', 'mt-4 w-full rounded-2xl bg-accent hover:bg-accent-hover px-4 py-3 font-black disabled:opacity-60');
    btn.type = 'submit'; btn.append(icon('bi-bricks mr-1'), document.createTextNode('Pasang Batu'));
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
          document.createTextNode(data.correct ? 'Benar! +' + data.stones + ' batu' + (data.stones > LEVELS.find((l) => l.key === r.level).stones ? ' (termasuk bonus beruntun)' : '') : 'Belum tepat, batu tidak terpasang.'));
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
    top.append(el('p', 'mt-1 font-heading font-extrabold text-2xl', '+' + d.stones + ' batu'));
    top.append(el('p', 'text-sm text-white/80', d.correct + ' dari ' + d.total + ' jawaban benar'));
    top.append(el('p', 'mt-2 inline-flex items-center gap-1.5 rounded-full bg-highlight text-primary-dark px-3 py-1 text-sm font-black', '+' + d.xp + ' XP'));
    if (d.xpLimited) top.append(el('p', 'mt-2 text-[11px] text-white/60', 'XP hanya untuk 10 ronde pertama dalam 24 jam, tetapi batumu tetap terpasang.'));
    if (d.wallFinishedNow) top.append(el('p', 'mt-3 rounded-xl bg-success px-3 py-2 text-sm font-black', 'Tembok sudah pulih! Batumu menyelesaikan pembangunan (Nehemia 6:15).'));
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
    debug: () => ({ shown: s.shown, growing: s.grow.length, wall: s.wall, dialog: s.dialog, round: s.round ? { index: s.round.index, answered: s.round.answered, stones: s.round.stones } : null, rubble: rubble.count }),
  };
}
