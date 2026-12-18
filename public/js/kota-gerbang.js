// Penjaga Gerbang: seorang prajurit berjaga di dalam setiap gerbang kota (Nehemia 7:3). Pemain yang menghadap penjaga
// diuji dengan 5 soal Quiz dari Bank Soal, satu per satu, 20 detik per soal. Lulus (minimal 4 benar) = cap gerbang
// di surat jalan; keempat cap = lencana "Peziarah Gerbang". Kunci jawaban dan batas waktu dicek di server.
// "Latihan per tema": soal dari satu Paket Soal Quiz terbit (tanpa cap, tanpa XP, tidak memakai kesempatan harian).
// Semua teks dari server dipasang dengan textContent.
import { GATES, GATE_HALF, WALL, insideWall } from './kota-tempat.js?v=10';
import { paketPicker, sumberLine } from './kota-paket.js?v=2';

const API = '/api/kota/gerbang/';
const $ = (id) => document.getElementById(id);
const LETTERS = ['A', 'B', 'C', 'D'];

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

// Kunci gerbang (sama dengan src/utils/gerbang.ts) dari nama di GATES
const GATE_KEY = { 'Gerbang Domba': 'DOMBA', 'Gerbang Lembah': 'LEMBAH', 'Gerbang Air': 'AIR', 'Gerbang Timur': 'TIMUR' };

// Arah sepanjang tembok (u) dan arah ke dalam kota (n) di sebuah gerbang
function gateFrame(gate) {
  let best = null;
  WALL.forEach((p, i) => {
    const q = WALL[(i + 1) % WALL.length], dx = q[0] - p[0], dz = q[1] - p[1], len2 = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((gate.x - p[0]) * dx + (gate.z - p[1]) * dz) / len2));
    const d = Math.hypot(gate.x - (p[0] + dx * t), gate.z - (p[1] + dz * t));
    if (!best || d < best.d) best = { d, ux: dx / Math.sqrt(len2), uz: dz / Math.sqrt(len2) };
  });
  let nx = -best.uz, nz = best.ux;
  if (!insideWall(gate.x + nx * 4, gate.z + nz * 4)) { nx = -nx; nz = -nz; }
  return { ux: best.ux, uz: best.uz, nx, nz };
}

export function createGatekeepers({ THREE, scene, makePerson, addStander, colliders, loggedIn, toast, look }) {
  const shaftMat = new THREE.MeshLambertMaterial({ color: look.shaft });
  // Perlengkapan penjaga gerbang (digambar dengan bentuk sederhana, tanpa model luar): topi pelindung perunggu berjambul,
  // rompi kulit, dan perisai bulat kayu berbingkai perunggu di lengan kiri
  const bronzeMat = new THREE.MeshPhongMaterial({ color: 0xB08D57, specular: 0x6B5530, shininess: 40 });
  const leatherMat = new THREE.MeshLambertMaterial({ color: 0x6B4A2E, side: THREE.DoubleSide });
  const shieldMat = new THREE.MeshLambertMaterial({ color: 0x7A5232 });
  const crestMat = new THREE.MeshLambertMaterial({ color: 0x8E2B22 });
  function armGuard(person) {
    const g = person.group, height = person.height || 1.75;
    g.updateMatrixWorld(true);
    const bone = (n) => g.getObjectByName(n);
    const wy = (o, fb) => (o ? o.getWorldPosition(new THREE.Vector3()).y - g.position.y : fb);
    const headBone = bone('Head'), hips = bone('Hips'), torso = bone('Torso') || bone('Neck');
    const headY = wy(headBone, height * 0.86), hipY = wy(hips, height * 0.52);
    const attach = (b, obj) => { g.add(obj); obj.updateMatrixWorld(true); if (b) b.attach(obj); };
    const headR = Math.max(0.1, (height - headY) * 0.55), cy = headY + (height - headY) * 0.48;
    const helm = new THREE.Group();
    helm.add(new THREE.Mesh(new THREE.SphereGeometry(headR * 1.3, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), bronzeMat));
    const rim = new THREE.Mesh(new THREE.TorusGeometry(headR * 1.3, 0.02, 6, 18), bronzeMat); rim.rotation.x = Math.PI / 2; helm.add(rim);
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.11, headR * 2.3), crestMat); crest.position.y = headR * 1.32; helm.add(crest);
    helm.position.set(0, cy + headR * 0.08, 0);
    helm.traverse((o) => { o.castShadow = true; });
    attach(headBone, helm);
    const shoulderY = headY - 0.08, vestLen = Math.max(0.3, shoulderY - hipY - 0.04);
    const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.205, vestLen, 14, 1, true, -Math.PI * 0.55, Math.PI * 1.1), leatherMat);
    vest.position.set(0, shoulderY - vestLen / 2 - 0.02, 0.01); vest.castShadow = true;
    attach(torso, vest);
    const shield = new THREE.Group();
    shield.add(new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.05, 22), shieldMat));
    const srim = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.025, 6, 24), bronzeMat); srim.rotation.x = Math.PI / 2; shield.add(srim);
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), bronzeMat); boss.position.y = 0.03; shield.add(boss);
    shield.rotation.z = -Math.PI / 2; shield.rotation.y = -0.35;
    shield.position.set(0.36, hipY + 0.12, 0.08);
    shield.traverse((o) => { o.castShadow = true; });
    g.add(shield);
  }
  const doors = [];
  GATES.forEach((gate) => {
    const key = GATE_KEY[gate.name];
    if (!key) return;
    const { ux, uz, nx, nz } = gateFrame(gate);
    // Berdiri di sisi dalam gerbang, di samping jalan (tidak menghalangi), menghadap ke jalan masuk
    const x = gate.x + ux * (GATE_HALF + 0.5) + nx * 6.5, z = gate.z + uz * (GATE_HALF + 0.5) + nz * 6.5;
    const guard = makePerson({ model: 'pria', tunic: look.tunic, sash: look.sash, headCloth: look.headCloth, skin: look.skin, name: 'Penjaga' });
    // Tombak di tangan kanan: gagang kayu, mata perunggu berbentuk daun, dan taji di ujung bawah
    const spear = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 2.5, 6), shaftMat); shaft.position.y = 1.25;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.36, 4), bronzeMat); tip.position.y = 2.68; tip.scale.set(1, 1, 0.35);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.1, 6), bronzeMat); collar.position.y = 2.48;
    const butt = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 6), bronzeMat); butt.position.y = 0.02; butt.rotation.x = Math.PI;
    spear.add(shaft, tip, collar, butt); spear.position.set(-0.42, 0, 0.12);
    spear.traverse((o) => { o.castShadow = true; });
    guard.group.add(spear);
    armGuard(guard);
    addStander(guard, x, z, Math.atan2(-ux * 0.8 + nx * 0.6, -uz * 0.8 + nz * 0.6));
    colliders.push({ x, z, r: 0.55 });
    const place = { kind: 'GERBANG', title: 'Penjaga ' + gate.name, gate: key, name: gate.name, sub: gate.sub };
    // Titik untuk menghadap: di depan penjaga, ke arah jalan
    doors.push({ x: x - ux * 1.1 + nx * 0.4, z: z - uz * 1.1 + nz * 0.4, yaw: 0, place, region: gate.name, inner: true });
  });

  // ---------- Jendela ujian ----------
  const ui = { dialog: $('kota-gerbang'), body: $('kota-gerbang-body'), title: $('kota-gerbang-title'), sub: $('kota-gerbang-sub'), close: $('kota-gerbang-close') };
  const s = { dialog: 'closed', place: null, me: null, meError: false, quiz: null, timer: 0, busy: false };

  function stopTimer() { clearInterval(s.timer); s.timer = 0; }
  function hide() { stopTimer(); s.dialog = 'closed'; s.quiz = null; ui.dialog.classList.add('hidden'); }
  function closeDialog() {
    if (s.dialog === 'closed') return;
    if (s.quiz && !s.quiz.done && !window.confirm(s.quiz.latihan ? 'Latihan belum selesai. Tutup sekarang?' : 'Ujian belum selesai. Kalau ditutup sekarang, percobaan ini tetap terhitung dalam jatah hari ini. Tutup?')) return;
    hide();
  }
  const gateOf = (key) => (s.me ? s.me.gates.find((g) => g.key === key) : null);

  // Surat jalan: empat cap gerbang
  function suratJalan(parent, gates) {
    const box = el('div', 'rounded-2xl bg-white/10 p-3');
    const head = el('div', 'flex items-center justify-between');
    head.append(el('span', 'text-[10px] font-black uppercase tracking-[0.2em] text-highlight', 'Surat jalanmu'),
      el('span', 'text-xs font-bold text-white/70', gates.filter((g) => g.stamped).length + ' / ' + gates.length + ' cap'));
    const grid = el('div', 'mt-2 grid grid-cols-4 gap-2');
    gates.forEach((g) => {
      const cell = el('div', 'flex flex-col items-center text-center');
      const seal = el('div', 'w-12 h-12 rounded-full flex items-center justify-center text-xl ' +
        (g.stamped ? 'bg-highlight text-primary-dark shadow' : 'border-2 border-dashed border-white/30 text-white/30') +
        (s.place && g.key === s.place.gate ? ' ring-2 ring-accent ring-offset-2 ring-offset-primary-dark' : ''));
      seal.append(icon(g.stamped ? 'bi-shield-fill-check' : 'bi-shield'));
      seal.title = g.name + (g.stamped ? ' · sudah dicap' : ' · belum dicap');
      cell.append(seal, el('span', 'mt-1 text-[10px] font-bold leading-tight', g.name.replace('Gerbang ', '')), el('span', 'text-[9px] text-white/60', g.levelName));
      grid.append(cell);
    });
    box.append(head, grid);
    if (gates.every((g) => g.stamped)) {
      const done = el('p', 'mt-2 rounded-xl bg-success px-3 py-1.5 text-xs font-black text-center');
      done.append(icon('bi-award-fill mr-1'), document.createTextNode('Lencana Peziarah Gerbang sudah kamu miliki'));
      box.append(done);
    }
    parent.appendChild(box);
  }

  function renderStart() {
    const p = s.place;
    s.dialog = 'start';
    ui.title.textContent = p.title;
    ui.sub.textContent = p.name + (p.verse ? ' · ' + p.verse : '');
    ui.body.textContent = '';
    if (!loggedIn) {
      ui.body.appendChild(el('p', 'text-sm text-white/85', '"Berhenti, peziarah! Siapa pun yang mau lewat harus menjawab pertanyaanku dulu." Masuk akun supaya hasil ujian dan cap gerbangmu tersimpan.'));
      const a = el('a', 'mt-4 flex items-center justify-center gap-2 rounded-2xl bg-accent hover:bg-accent-hover px-4 py-3 font-black');
      a.href = '/?auth=masuk&kembali=%2Fkota';
      a.append(icon('bi-person-circle'), document.createTextNode('Masuk akun untuk diuji'));
      ui.body.appendChild(a);
      return;
    }
    if (!s.me) {
      if (s.meError) {
        ui.body.appendChild(el('p', 'py-4 text-center text-sm font-bold text-red-300', 'Surat jalan tidak bisa dimuat. Periksa koneksi lalu coba lagi.'));
        const r = el('button', 'w-full rounded-xl bg-white/10 hover:bg-white/20 px-4 py-2.5 text-sm font-bold', 'Coba lagi'); r.type = 'button'; r.addEventListener('click', loadMe);
        ui.body.appendChild(r);
      } else ui.body.appendChild(el('p', 'py-6 text-center text-sm text-white/70', 'Penjaga memeriksa surat jalanmu…'));
      return;
    }
    const g = gateOf(p.gate);
    ui.sub.textContent = g.name + ' · ' + g.verse;
    const talk = el('p', 'text-sm text-white/90 italic', '"' + g.intro + '"');
    ui.body.appendChild(talk);
    const rules = el('ul', 'mt-3 grid grid-cols-3 gap-2 text-center');
    [['bi-question-circle-fill', s.me.quizSize + ' soal Quiz'], ['bi-stopwatch-fill', '20 detik / soal'], ['bi-check2-circle', 'Lulus: ' + s.me.passMin + ' benar']].forEach(([ic, t]) => {
      const li = el('li', 'rounded-xl bg-white/10 px-2 py-2 text-[11px] font-bold');
      li.append(icon(ic + ' block text-highlight text-base'), document.createTextNode(t));
      rules.append(li);
    });
    ui.body.appendChild(rules);
    ui.body.appendChild(el('p', 'mt-2 text-[11px] text-white/60', 'Tingkat soal: ' + g.levelName + '. Cap pertama di gerbang ini: +25 XP, dan setiap jawaban benar +2 XP.'));
    const gap = el('div', 'mt-4'); ui.body.appendChild(gap);
    suratJalan(gap, s.me.gates);
    const left = g.attemptsLeft;
    const note = el('p', 'mt-3 rounded-xl px-3 py-2 text-xs font-bold ' + (left > 0 ? 'bg-white/10' : 'bg-accent/25'));
    note.append(icon(left > 0 ? 'bi-calendar-check text-highlight mr-1' : 'bi-hourglass-split text-highlight mr-1'),
      document.createTextNode(left > 0 ? 'Kesempatan hari ini di gerbang ini: ' + left + ' dari ' + s.me.dailyAttempts + '.'
        : 'Kesempatanmu di gerbang ini hari ini sudah habis. Coba gerbang lain, atau datang lagi besok (mulai pukul 00.00 WITA).'));
    ui.body.appendChild(note);
    if (left > 0) {
      const b = el('button', 'mt-4 w-full rounded-2xl bg-accent hover:bg-accent-hover px-4 py-3 font-black');
      b.type = 'button';
      b.append(icon('bi-shield-check mr-1'), document.createTextNode(g.stamped ? 'Uji lagi (latihan)' : 'Mulai ujian'));
      b.addEventListener('click', start);
      ui.body.appendChild(b);
      if (g.stamped) ui.body.appendChild(el('p', 'mt-1.5 text-[11px] text-center text-white/60', 'Gerbang ini sudah memberi cap. Ujian ulang hanya memberi XP jawaban benar.'));
    }
    paketPicker(ui.body, {
      bentuk: 'quiz', gedung: 'penjaga-gerbang', title: 'Latihan per tema',
      note: 'Soal dari satu paket tema susunan tim (paling banyak 10). Latihan tidak memberi cap dan XP, dan tidak memakai kesempatan harian.',
      onPick: (paket) => start(paket),
    });
  }

  async function loadMe() {
    s.meError = false;
    if (s.dialog === 'start') renderStart();
    try {
      const res = await fetch(API + 'saya');
      if (!res.ok) throw new Error();
      s.me = await res.json();
    } catch (e) { s.meError = true; }
    if (s.dialog === 'start') renderStart();
  }

  function openGate(place) {
    s.place = place;
    s.quiz = null;
    ui.dialog.classList.remove('hidden');
    renderStart();
    if (loggedIn) loadMe();
  }

  function errorBox(message) {
    ui.body.textContent = '';
    ui.body.appendChild(el('p', 'py-4 text-center text-sm font-bold text-red-300', message));
    const back = el('button', 'w-full rounded-xl bg-white/10 hover:bg-white/20 px-4 py-2.5 text-sm font-bold', 'Kembali'); back.type = 'button';
    back.addEventListener('click', () => { s.quiz = null; renderStart(); loadMe(); });
    ui.body.appendChild(back);
  }

  // paket = Paket Soal pilihan (latihan per tema) atau kosong untuk ujian gerbang biasa
  async function start(paket) {
    if (s.busy) return;
    s.busy = true;
    s.lastPaket = paket && paket.paketId ? paket : null;
    ui.body.textContent = '';
    ui.body.appendChild(el('p', 'py-6 text-center text-sm text-white/70', 'Penjaga menyiapkan pertanyaan…'));
    try {
      const data = await post('mulai', s.lastPaket ? { gerbang: s.place.gate, paketId: s.lastPaket.paketId } : { gerbang: s.place.gate });
      s.quiz = { id: data.sessionId, score: 0, results: [], done: false, latihan: !!data.latihan };
      s.dialog = 'quiz';
      renderQuestion(data.question);
    } catch (e) {
      errorBox(e.message);
    } finally { s.busy = false; }
  }

  async function nextQuestion() {
    if (s.busy) return;
    s.busy = true;
    try {
      const data = await post('soal', { sessionId: s.quiz.id });
      renderQuestion(data.question);
    } catch (e) { errorBox(e.message); } finally { s.busy = false; }
  }

  function renderQuestion(q) {
    stopTimer();
    const quiz = s.quiz;
    quiz.number = q.number; quiz.answered = false;
    ui.title.textContent = (quiz.latihan ? 'Latihan · soal ' : 'Soal ') + q.number + ' dari ' + q.total;
    ui.body.textContent = '';
    // Penanda lima soal: hijau benar, oranye salah, kuning yang sedang berjalan
    const dots = el('div', 'flex items-center gap-1.5');
    for (let i = 1; i <= q.total; i++) {
      const r = quiz.results[i - 1];
      dots.append(el('span', 'h-2 flex-1 rounded-full ' + (r === true ? 'bg-success' : r === false ? 'bg-accent' : i === q.number ? 'bg-highlight' : 'bg-white/15')));
    }
    ui.body.appendChild(dots);
    const clock = el('div', 'mt-3 flex items-center gap-2');
    const bar = el('div', 'flex-1 h-2 rounded-full bg-white/15 overflow-hidden');
    const fill = el('div', 'h-full rounded-full bg-highlight transition-[width] duration-200');
    bar.append(fill);
    const secs = el('span', 'w-12 text-right text-sm font-black tabular-nums');
    clock.append(icon('bi-stopwatch text-highlight'), bar, secs);
    ui.body.appendChild(clock);
    ui.body.appendChild(el('p', 'mt-4 text-base sm:text-lg font-semibold leading-snug', q.question));
    ui.body.appendChild(sumberLine(q.sumber, 'mt-1'));
    const list = el('div', 'mt-4 grid gap-2');
    const buttons = {};
    LETTERS.forEach((L) => {
      const b = el('button', 'flex items-center gap-3 rounded-2xl bg-white/10 hover:bg-white/20 px-3 py-2.5 text-left text-sm font-semibold disabled:hover:bg-white/10');
      b.type = 'button';
      b.append(el('span', 'shrink-0 w-7 h-7 rounded-full bg-white/15 flex items-center justify-center font-black text-xs', L), el('span', 'flex-1', q.options[L]));
      b.addEventListener('click', () => answer(L));
      buttons[L] = b;
      list.append(b);
    });
    ui.body.appendChild(list);
    const feedback = el('div', 'mt-3');
    ui.body.appendChild(feedback);
    quiz.view = { buttons, feedback, fill, secs };

    const deadline = Date.now() + q.timeLeft * 1000;
    const tick = () => {
      const left = Math.max(0, (deadline - Date.now()) / 1000);
      fill.style.width = (left / q.timeLimit) * 100 + '%';
      fill.classList.toggle('bg-accent', left <= 5); fill.classList.toggle('bg-highlight', left > 5);
      secs.textContent = Math.ceil(left) + ' dtk';
      if (left <= 0) { stopTimer(); answer(''); } // waktu habis: dikirim tanpa jawaban
    };
    tick();
    s.timer = setInterval(tick, 200);
  }

  async function answer(letter) {
    const quiz = s.quiz;
    if (!quiz || quiz.answered || s.busy) return;
    quiz.answered = true; s.busy = true;
    stopTimer();
    const v = quiz.view;
    Object.values(v.buttons).forEach((b) => { b.disabled = true; });
    try {
      const data = await post('jawab', { sessionId: quiz.id, nomor: quiz.number, jawaban: letter });
      quiz.results.push(data.correct); quiz.score = data.score;
      const right = v.buttons[data.answer];
      if (right) { right.classList.remove('bg-white/10'); right.classList.add('bg-success'); }
      if (letter && !data.correct && v.buttons[letter]) { v.buttons[letter].classList.remove('bg-white/10'); v.buttons[letter].classList.add('bg-accent'); }
      const box = el('div', 'rounded-2xl px-3 py-2.5 ' + (data.correct ? 'bg-success/25' : 'bg-accent/25'));
      const head = el('p', 'font-black');
      head.append(icon(data.correct ? 'bi-check-circle-fill text-green-300 mr-1' : data.timeUp ? 'bi-alarm-fill text-highlight mr-1' : 'bi-x-circle-fill text-accent mr-1'),
        document.createTextNode(data.correct ? 'Benar!' : data.timeUp ? 'Waktu habis. Jawaban yang benar: ' + data.answer + '.' : 'Belum tepat. Jawaban yang benar: ' + data.answer + '.'));
      box.append(head);
      if (data.explanation) box.append(el('p', 'mt-1 text-xs text-white/85', data.explanation));
      v.feedback.append(box);
      const btn = el('button', 'mt-3 w-full rounded-2xl bg-accent hover:bg-accent-hover px-4 py-3 font-black', data.done ? 'Lihat hasil' : 'Soal berikutnya');
      btn.type = 'button';
      if (data.done) {
        quiz.done = true;
        btn.addEventListener('click', () => renderResult(data.result));
        if (data.result.passed && data.result.firstStamp) toast('Cap ' + s.place.name + ' masuk ke surat jalanmu!');
      } else btn.addEventListener('click', nextQuestion);
      v.feedback.append(btn);
      btn.focus({ preventScroll: true });
    } catch (e) {
      errorBox(e.message);
    } finally { s.busy = false; }
  }

  function renderLatihanResult(r) {
    ui.title.textContent = 'Latihan selesai';
    ui.body.textContent = '';
    const top = el('div', 'text-center');
    const big = el('p', 'text-5xl text-highlight'); big.append(icon('bi-journal-check'));
    top.append(big, el('p', 'mt-1 font-heading font-extrabold text-2xl', r.correct + ' dari ' + r.total + ' benar'));
    if (s.lastPaket) top.append(el('p', 'text-sm text-white/80', 'Tema "' + s.lastPaket.paket + '"'));
    top.append(el('p', 'mt-2 text-[11px] text-white/60', 'Latihan tema tidak memberi cap dan XP. Untuk mendapat cap, ikuti ujian ' + s.place.name + '.'));
    ui.body.appendChild(top);
    const actions = el('div', 'mt-4 grid grid-cols-2 gap-2');
    const again = el('button', 'rounded-xl bg-accent hover:bg-accent-hover px-3 py-2.5 font-black text-sm', 'Latihan lagi'); again.type = 'button';
    again.addEventListener('click', () => { s.quiz = null; start(s.lastPaket); });
    const back = el('button', 'rounded-xl bg-white/10 hover:bg-white/20 px-3 py-2.5 font-bold text-sm', 'Kembali ke penjaga'); back.type = 'button';
    back.addEventListener('click', () => { s.quiz = null; renderStart(); });
    actions.append(again, back);
    ui.body.appendChild(actions);
    s.quiz = null;
  }

  function renderResult(r) {
    s.dialog = 'result';
    if (s.me) s.me.gates = r.gates;
    if (r.latihan) { renderLatihanResult(r); return; }
    ui.title.textContent = r.passed ? 'Lulus ujian!' : 'Belum lulus';
    ui.body.textContent = '';
    const top = el('div', 'text-center');
    const big = el('p', 'text-5xl ' + (r.passed ? 'text-highlight' : 'text-white/40'));
    big.append(icon(r.passed ? 'bi-shield-fill-check' : 'bi-shield-x'));
    top.append(big);
    top.append(el('p', 'mt-1 font-heading font-extrabold text-2xl', r.correct + ' dari ' + r.total + ' benar'));
    top.append(el('p', 'text-sm text-white/80', r.passed
      ? (r.firstStamp ? '"Silakan lewat, peziarah." Cap ' + s.place.name + ' sudah masuk ke surat jalanmu.' : 'Kamu lulus lagi. Gerbang ini sudah memberi cap sebelumnya.')
      : 'Perlu minimal ' + r.passMin + ' jawaban benar untuk mendapat cap. Pelajari penjelasannya lalu coba lagi.'));
    if (r.xp > 0) top.append(el('p', 'mt-2 inline-flex items-center gap-1.5 rounded-full bg-highlight text-primary-dark px-3 py-1 text-sm font-black', '+' + r.xp + ' XP'));
    if (r.badgeNow) {
      const b = el('p', 'mt-3 rounded-xl bg-success px-3 py-2 text-sm font-black');
      b.append(icon('bi-award-fill mr-1'), document.createTextNode('Keempat gerbang sudah memberi cap! Kamu mendapat lencana Peziarah Gerbang (+50 XP).'));
      top.append(b);
    }
    ui.body.appendChild(top);
    const gap = el('div', 'mt-4'); ui.body.appendChild(gap);
    suratJalan(gap, r.gates);
    const g = r.gates.find((x) => x.key === s.place.gate);
    const actions = el('div', 'mt-4 grid grid-cols-2 gap-2');
    const again = el('button', 'rounded-xl px-3 py-2.5 font-black text-sm ' + (g && g.attemptsLeft > 0 ? 'bg-accent hover:bg-accent-hover' : 'bg-white/10 text-white/50'),
      g && g.attemptsLeft > 0 ? 'Coba lagi (' + g.attemptsLeft + ')' : 'Kesempatan habis');
    again.type = 'button'; again.disabled = !(g && g.attemptsLeft > 0);
    again.addEventListener('click', () => { s.quiz = null; start(); });
    const done = el('button', 'rounded-xl bg-white/10 hover:bg-white/20 px-3 py-2.5 font-bold text-sm', 'Tutup'); done.type = 'button';
    done.addEventListener('click', hide);
    actions.append(again, done);
    ui.body.appendChild(actions);
    s.quiz = null;
  }

  ui.close.addEventListener('click', closeDialog);

  return {
    doors, openGate, closeDialog,
    dialogOpen: () => s.dialog !== 'closed',
    debug: () => ({ dialog: s.dialog, gate: s.place ? s.place.gate : null, quiz: s.quiz ? { number: s.quiz.number, score: s.quiz.score, results: s.quiz.results, answered: s.quiz.answered } : null, me: s.me, doors: doors.map((d) => ({ x: +d.x.toFixed(1), z: +d.z.toFixed(1), gate: d.place.gate })) }),
  };
}
