// Rumah Belajar: gedung Quiz di setiap kota sekitar Yerusalem. Seorang tua-tua kota duduk di serambi rumah batu
// dan menanyakan soal-soal tentang kisah di kota itu, satu per satu, tanpa batas waktu. Setelah menjawab, pemain
// langsung melihat jawaban yang benar dan penjelasannya (dengan ayat). Soal dari Paket Soal Quiz terbit yang
// ditandai untuk kota ini (projects.kota); aturan, kunci jawaban, dan XP ada di server (/api/kota/desa/belajar/*,
// src/utils/rumahBelajar.ts). Semua teks dari server dipasang dengan textContent.
import { sumberLine } from './kota-paket.js?v=1';

const API = '/api/kota/desa/belajar/';
const LETTERS = ['A', 'B', 'C', 'D'];
const $ = (id) => document.getElementById(id);
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
const icon = (name) => el('i', 'bi ' + name);
async function post(path, body) {
  const res = await fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
  let data = null;
  try { data = await res.json(); } catch { /* bukan JSON */ }
  if (!res.ok || !data || data.error) throw new Error((data && data.error) || 'Gagal terhubung ke server. Coba lagi.');
  return data;
}

// spot = { x, z, teacher }; desa = data kota (nama); paket = daftar paket Quiz terbit untuk kota ini (dipilih Ketua Tim; kosong = belum ada)
export function createRumahBelajar({ THREE, scene, groundHeight, makePerson, addStander, colliders, solids, addBox, label, toast, loggedIn,
  houseShell, stoneLook, solid, boxGeo, surf, spot, plaza, desa, paket, look }) {
  const face = Math.atan2(plaza.x - spot.x, plaza.z - spot.z); // menghadap alun-alun
  const y = groundHeight(spot.x, spot.z);
  const sin = Math.sin(face), cos = Math.cos(face);

  // ---------- Rumah batu berserambi: atap datar di atas empat tiang, bangku panjang, meja gulungan ----------
  const g = new THREE.Group(); g.position.set(spot.x, y, spot.z); g.rotation.y = face;
  const w = 9, d = 6, h = 5;
  const lk = stoneLook(0.35);
  houseShell(g, w, h, d, { look: lk, shape: 'loteng', door: 0, windows: [-w / 3, w / 3], stairs: false });
  g.add(solid(boxGeo(w, 4, d, 2.2), lk.wall, 0, -2, 0)); // fondasi di lereng
  const porch = 4.2; // serambi di depan pintu
  g.add(solid(boxGeo(w, 0.3, porch, 2), surf('tembok'), 0, 0.15, d / 2 + porch / 2));
  [-w / 2 + 0.4, w / 2 - 0.4].forEach((x) => g.add(solid(boxGeo(0.4, 3.4, 0.4, 1), surf('kayu'), x, 1.85, d / 2 + porch - 0.3)));
  g.add(solid(boxGeo(w + 0.4, 0.25, porch + 0.2, 1), surf('kayu', 0xC8B08A), 0, 3.6, d / 2 + porch / 2));
  g.add(solid(boxGeo(3.4, 0.45, 0.6, 1), surf('kayu'), -2.2, 0.5, d / 2 + 0.6)); // bangku tua-tua
  g.add(solid(boxGeo(1.6, 0.8, 1.0, 1), surf('kayu', 0xC8B08A), 1.6, 0.7, d / 2 + 1.2)); // meja kecil
  const scroll = solid(new THREE.CylinderGeometry(0.12, 0.12, 0.9, 12), new THREE.MeshLambertMaterial({ color: 0xF4F0E6 }), 1.6, 1.2, d / 2 + 1.2);
  scroll.rotation.z = Math.PI / 2; g.add(scroll); // gulungan di atas meja
  scene.add(g); solids.push(g);
  addBox(spot.x, spot.z, w / 2 + 0.2, d / 2 + 0.2, face);
  [-w / 2 + 0.4, w / 2 - 0.4].forEach((x) => colliders.push({ x: spot.x + cos * x + sin * (d / 2 + porch - 0.3), z: spot.z - sin * x + cos * (d / 2 + porch - 0.3), r: 0.35 }));
  const sign = label(['RUMAH BELAJAR · QUIZ', desa.name], { width: 600 });
  sign.position.set(spot.x, y + h + 3.2, spot.z); scene.add(sign);

  // Tua-tua kota berdiri di serambi, menghadap alun-alun
  const T = spot.teacher;
  const at = (lx, lz) => ({ x: spot.x + cos * lx + sin * lz, z: spot.z - sin * lx + cos * lz });
  const tp = at(-1.2, d / 2 + 1.6);
  const teacher = makePerson({ tunic: 0xF4F0E6, sash: 0x34476B, headCloth: 0x34476B, name: T.name });
  addStander(teacher, tp.x, tp.z, face);
  colliders.push({ x: tp.x, z: tp.z, r: 0.45 });
  const dp = at(-1.2, d / 2 + porch + 1.6);
  const place = { kind: 'BELAJAR', title: 'Rumah Belajar ' + desa.name, region: desa.name };
  const door = { x: dp.x, z: dp.z, yaw: face, place, region: desa.name };

  // ---------- Jendela soal ----------
  const ui = { dialog: $('kota-belajar'), body: $('kota-belajar-body'), title: $('kota-belajar-title'), sub: $('kota-belajar-sub'), close: $('kota-belajar-close') };
  const s = { open: false, session: null, questions: [], index: 0, results: [], xpTersedia: false, busy: false, result: null };

  function openDialog() { s.open = true; ui.dialog.classList.remove('hidden'); }
  function closeDialog() { s.open = false; ui.dialog.classList.add('hidden'); }
  function message(text, isError, back) {
    ui.body.textContent = '';
    ui.body.appendChild(el('p', 'text-sm ' + (isError ? 'text-accent font-bold' : 'text-white/85'), text));
    if (back) {
      const b = el('button', 'mt-4 w-full rounded-xl bg-white/10 hover:bg-white/20 px-4 py-2.5 font-bold text-sm', 'Kembali'); b.type = 'button';
      b.addEventListener('click', back); ui.body.appendChild(b);
    }
  }
  function speech(parent, text) {
    const box = el('div', 'flex gap-3 items-start');
    const av = el('div', 'shrink-0 w-10 h-10 rounded-full bg-highlight/20 border border-highlight/50 flex items-center justify-center text-highlight');
    av.append(icon('bi-person-fill'));
    const bubble = el('div', 'flex-1 rounded-2xl rounded-tl-sm bg-white/10 px-3 py-2');
    bubble.append(el('p', 'text-xs font-black text-highlight', T.name + ' · ' + T.role), el('p', 'text-sm leading-snug', text));
    box.append(av, bubble); parent.appendChild(box);
  }

  function renderStart() {
    ui.title.textContent = place.title;
    ui.sub.textContent = 'Quiz tentang kisah di ' + desa.name;
    ui.body.textContent = '';
    speech(ui.body, T.hello);
    const how = el('ol', 'mt-3 space-y-1.5 text-sm text-white/85 list-decimal pl-5');
    ['Jawab pertanyaan pilihan ganda tentang peristiwa yang terjadi di ' + desa.name + ', satu per satu, tanpa batas waktu.',
      'Setelah menjawab, jawaban yang benar dan ayatnya langsung ditunjukkan.',
      'Putaran pertama yang selesai setiap hari memberi XP: 2 per jawaban benar, ditambah 10 bila semuanya benar. Putaran berikutnya menjadi latihan.',
    ].forEach((t) => how.appendChild(el('li', '', t)));
    ui.body.appendChild(how);
    if (!loggedIn) {
      const a = el('a', 'mt-4 flex items-center justify-center gap-2 rounded-2xl bg-accent hover:bg-accent-hover px-4 py-3 font-black');
      a.href = '/?auth=masuk&kembali=' + encodeURIComponent('/kota/' + desa.key);
      a.append(icon('bi-person-circle'), document.createTextNode('Masuk akun untuk mulai belajar'));
      ui.body.appendChild(a);
      return;
    }
    const list = paket || [];
    if (!list.length) {
      ui.body.appendChild(el('p', 'mt-4 rounded-xl bg-white/10 px-3 py-2.5 text-sm', 'Soal tentang ' + desa.name + ' sedang disusun tim dan ditinjau Pakar. Datanglah lagi nanti.'));
      return;
    }
    if (list.length > 1) ui.body.appendChild(el('p', 'mt-4 mb-2 text-[10px] font-black uppercase tracking-[0.2em] text-highlight', 'Pilih tema pelajaran'));
    list.forEach((p, i) => {
      const b = el('button', (i || list.length > 1 ? 'mt-2' : 'mt-4') + ' w-full rounded-2xl bg-accent hover:bg-accent-hover px-4 py-3 text-left'); b.type = 'button';
      b.append(el('span', 'block font-black', (list.length > 1 ? '' : 'Mulai belajar: ') + p.paket), el('span', 'block text-[11px] font-bold text-white/85', Math.min(10, p.total) + ' soal · Disusun oleh ' + p.penyusun + ' · Ditinjau oleh ' + p.peninjau));
      b.addEventListener('click', () => start(p.paketId));
      ui.body.appendChild(b);
    });
  }

  async function start(paketId) {
    if (s.busy) return;
    s.busy = true;
    if (paketId) s.paketId = paketId;
    message(T.name + ' membuka gulungannya…');
    try {
      const data = await post('mulai', { kota: desa.key, paketId: s.paketId || undefined });
      Object.assign(s, { session: data.sessionId, questions: data.questions, index: 0, results: [], xpTersedia: !!data.xpTersedia, result: null });
      if (!data.xpTersedia) toast('Hari ini XP Rumah Belajar ' + desa.name + ' sudah kamu dapat. Putaran ini latihan.');
      renderQuestion();
    } catch (e) {
      message(e.message, true, renderStart);
    } finally { s.busy = false; }
  }

  function renderQuestion() {
    const q = s.questions[s.index], total = s.questions.length;
    ui.title.textContent = (s.xpTersedia ? 'Soal ' : 'Latihan · soal ') + (s.index + 1) + ' dari ' + total;
    ui.sub.textContent = place.title;
    ui.body.textContent = '';
    const dots = el('div', 'flex items-center gap-1');
    for (let i = 0; i < total; i++) {
      const r = s.results[i];
      dots.append(el('span', 'h-2 flex-1 rounded-full ' + (r === true ? 'bg-success' : r === false ? 'bg-accent' : i === s.index ? 'bg-highlight' : 'bg-white/15')));
    }
    ui.body.appendChild(dots);
    ui.body.appendChild(el('p', 'mt-4 text-base sm:text-lg font-semibold leading-snug', q.question));
    ui.body.appendChild(sumberLine(q.sumber, 'mt-1'));
    const list = el('div', 'mt-4 grid gap-2');
    const buttons = {};
    LETTERS.forEach((L) => {
      const b = el('button', 'flex items-center gap-3 rounded-2xl bg-white/10 hover:bg-white/20 px-3 py-2.5 text-left text-sm font-semibold disabled:hover:bg-white/10'); b.type = 'button';
      b.append(el('span', 'shrink-0 w-7 h-7 rounded-full bg-white/15 flex items-center justify-center font-black text-xs', L), el('span', 'flex-1', q['option' + L]));
      b.addEventListener('click', () => answer(q, L, buttons, feedback));
      buttons[L] = b; list.append(b);
    });
    ui.body.appendChild(list);
    const feedback = el('div', 'mt-3');
    ui.body.appendChild(feedback);
  }

  async function answer(q, L, buttons, feedback) {
    if (s.busy || s.results[s.index] !== undefined) return;
    s.busy = true;
    Object.values(buttons).forEach((b) => { b.disabled = true; });
    try {
      const r = await post('jawab', { sessionId: s.session, questionId: q.id, answer: L });
      s.results[s.index] = !!r.isCorrect;
      buttons[r.correctAnswer].classList.replace('bg-white/10', 'bg-success/40');
      if (!r.isCorrect) buttons[L].classList.replace('bg-white/10', 'bg-accent/40');
      feedback.textContent = '';
      const box = el('div', 'rounded-2xl px-3 py-2.5 ' + (r.isCorrect ? 'bg-success/20' : 'bg-accent/20'));
      box.append(el('p', 'font-black text-sm', r.isCorrect ? 'Benar!' : 'Belum tepat. Jawabannya ' + r.correctAnswer + '.'));
      if (r.explanation) box.append(el('p', 'mt-1 text-xs text-white/85', r.explanation));
      feedback.appendChild(box);
      const last = s.index >= s.questions.length - 1;
      const next = el('button', 'mt-3 w-full rounded-xl bg-accent hover:bg-accent-hover px-4 py-2.5 font-black', last ? 'Lihat hasil' : 'Soal berikutnya'); next.type = 'button';
      next.addEventListener('click', () => { if (last) finish(); else { s.index++; renderQuestion(); } });
      feedback.appendChild(next);
      next.focus();
    } catch (e) {
      message(e.message, true, () => { s.session = null; renderStart(); });
    } finally { s.busy = false; }
  }

  async function finish() {
    if (s.busy || !s.session) return;
    s.busy = true;
    message(T.name + ' menghitung jawabanmu…');
    try {
      s.result = await post('selesai', { sessionId: s.session });
      s.session = null;
      renderResult();
    } catch (e) {
      s.session = null;
      message(e.message, true, renderStart);
    } finally { s.busy = false; }
  }

  function renderResult() {
    const r = s.result;
    ui.title.textContent = 'Hasil Belajar';
    ui.sub.textContent = place.title;
    ui.body.textContent = '';
    const top = el('div', 'text-center');
    const stars = el('div', 'text-3xl text-highlight space-x-1');
    for (let i = 1; i <= 3; i++) stars.append(icon(i <= r.bintang ? 'bi-star-fill' : 'bi-star'));
    top.append(stars, el('p', 'mt-1 font-heading font-extrabold text-2xl', r.benar + ' dari ' + r.total + ' benar'));
    top.append(el('p', 'mt-2 inline-flex items-center gap-1.5 rounded-full bg-highlight text-primary-dark px-3 py-1 text-sm font-black', r.xp ? '+' + r.xp + ' XP' : 'Latihan · tanpa XP'));
    ui.body.appendChild(top);
    speech(ui.body, r.benar === r.total ? 'Luar biasa! Engkau mengenal kisah-kisah kota kami dengan baik.'
      : r.benar * 2 >= r.total ? 'Bagus. Kunjungi tempat-tempat kisah di kota ini, lalu coba lagi.'
        : 'Jangan berkecil hati. Bacalah kisah-kisah di tempat bertanda KISAH, lalu datang lagi.');
    const again = el('button', 'mt-4 w-full rounded-xl bg-accent hover:bg-accent-hover px-4 py-2.5 font-black text-sm', 'Belajar lagi'); again.type = 'button';
    again.addEventListener('click', () => (paket && paket.length > 1 ? (s.result = null, renderStart()) : start()));
    ui.body.appendChild(again);
  }

  function open() {
    // Soal yang sudah dijawab sebelum jendela ditutup: lanjut ke soal berikutnya (atau hasil)
    if (s.session && s.results[s.index] !== undefined) {
      if (s.index >= s.questions.length - 1) { openDialog(); finish(); return; }
      s.index++;
    }
    if (s.session && s.questions.length) renderQuestion(); else if (s.result) renderResult(); else renderStart();
    openDialog();
    if (look) look(tp.x, tp.z);
  }

  ui.close.addEventListener('click', closeDialog);

  return {
    door, open, closeDialog,
    dialogOpen: () => s.open,
    debug: () => ({ open: s.open, session: !!s.session, index: s.index, total: s.questions.length, results: s.results.slice(), result: s.result, paket: (paket || []).map((p) => p.paket) }),
  };
}
