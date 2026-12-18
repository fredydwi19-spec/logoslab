// Lingkaran Ahli Taurat: TTS (teka-teki silang dari Bank Soal TTS) yang dimainkan bersama lima tokoh di serambi
// tenggara pelataran Bait Allah, seperti Yesus muda yang duduk di tengah alim ulama, mendengarkan dan bertanya
// (Lukas 2:46-47). Gamaliel memegang "topik diskusi" (kata rahasia); empat tokoh lain masing-masing memegang
// beberapa pertanyaan. Pemain mendatangi seorang tokoh, mendengar pertanyaannya, lalu menjawab; jawaban benar
// dibalas dengan pemahaman/ayat dan tertulis di gulungan di atas meja. Aturan dan kunci jawaban ada di server
// (/api/kota/gulungan/*, src/utils/gulungan.ts). Diskusi bisa per tingkat (soal acak dari Bank) atau per tema
// (semua soal satu Paket Soal terbit). Semua teks dari server dipasang dengan textContent.
import { SCHOLARS } from './kota-tempat.js?v=10';
import { paketPicker, sumberLine } from './kota-paket.js?v=2';

const API = '/api/kota/gulungan/';
const LEVELS = [
  { key: 'MUDAH', name: 'Mudah', n: 7 },
  { key: 'SEDANG', name: 'Sedang', n: 8 },
  { key: 'SULIT', name: 'Sulit', n: 9 },
];
const LEVEL_NAME = { MUDAH: 'Mudah', SEDANG: 'Sedang', SULIT: 'Sulit' };
// a = sudut dari utara (derajat, searah jarum jam); bagian selatan terbuka untuk pemain
const JERUSALEM_PEOPLE = [
  { name: 'Gamaliel', role: 'Guru Taurat · Kisah Para Rasul 5:34', a: 0, head: true,
    hello: 'Selamat datang di serambi ini. Di sini kami saling bertanya dan bertukar pemahaman tentang firman. Duduklah bersama kami.' },
  { name: 'Nikodemus', role: 'Orang Farisi · Yohanes 3:1', a: 62,
    hello: 'Dulu aku datang kepada Guru pada waktu malam membawa pertanyaan. Sekarang giliranku bertanya kepadamu.',
    ask: ['Aku ingin mendengar pemahamanmu tentang ini:', 'Pertanyaan ini terus kurenungkan:'] },
  { name: 'Yusuf dari Arimatea', role: 'Anggota Majelis · Lukas 23:50-51', a: 128,
    hello: 'Mari kita timbang firman bersama-sama, dengan hati yang tulus.',
    ask: ['Mari kita timbang bersama:', 'Bagaimana menurutmu:'] },
  { name: 'Simeon', role: 'Orang benar dan saleh · Lukas 2:25', a: -62,
    hello: 'Mataku sudah melihat keselamatan dari Tuhan. Masih banyak yang ingin kubagikan kepadamu.',
    ask: ['Coba jawab pertanyaan orang tua ini:', 'Aku penasaran apakah engkau tahu:'] },
  { name: 'Hana', role: 'Nabiah · Lukas 2:36-37', a: -128, model: 'wanita',
    hello: 'Siang dan malam aku beribadah di Bait Allah ini. Mari belajar bersama.',
    ask: ['Di Bait Allah ini aku belajar setiap hari. Bagaimana menurutmu:', 'Coba renungkan ini:'] },
];
const WRONG = ['Hmm, belum tepat. Coba timbang lagi.', 'Bukan itu, saudaraku. Perhatikan jumlah hurufnya.', 'Belum. Coba lihat huruf yang sudah tertulis di gulungan.'];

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
const cellsOf = (c) => Array.from({ length: c.length }, (_, i) => (c.direction === 'ACROSS' ? [c.startRow, c.startCol + i] : [c.startRow + i, c.startCol]));

// town (opsional) = lingkaran diskusi di kota sekitar Yerusalem: { spot, people, name, title, sub, region, kembali, paket }.
// paket = daftar Paket Soal TTS terbit untuk kota itu (dipilih Ketua Tim; kosong bila belum ada): pemain memilih salah satu, tanpa pilihan tingkat.
export function createScholarCircle({ THREE, scene, heightAt, makePerson, addStander, colliders, solids, addBox, label, toast, loggedIn, look, stoneMat, woodMat, town = null }) {
  const PEOPLE = town ? town.people : JERUSALEM_PEOPLE;
  const HEAD = PEOPLE[0].name; // pemegang topik diskusi (kata rahasia)
  const TITLE = town ? town.title : 'Lingkaran Ahli Taurat';
  const REGION = town ? town.region : 'Bait Allah';
  const C = town ? town.spot : SCHOLARS, top = heightAt(C.x, C.z);
  const at = (a, r) => ({ x: C.x + Math.sin((a * Math.PI) / 180) * r, z: C.z - Math.cos((a * Math.PI) / 180) * r });

  // ---------- Serambi beratap, permadani, dan meja bergulungan ----------
  const g = new THREE.Group(); g.position.set(C.x, top, C.z);
  const box = (sx, sy, sz, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true; g.add(b); return b; };
  const roofH = 7.2;
  [[-6.2, -5.4], [6.2, -5.4], [-6.2, 5.4], [6.2, 5.4]].forEach(([x, z]) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, roofH, 14), stoneMat); col.position.set(x, roofH / 2, z); col.castShadow = true; g.add(col);
    colliders.push({ x: C.x + x, z: C.z + z, r: 0.5 });
  });
  box(13.6, 0.5, 12, stoneMat, 0, roofH + 0.25, 0);
  [-4, 0, 4].forEach((x) => box(0.3, 0.35, 11.4, woodMat, x, roofH - 0.18, 0));
  const rug = new THREE.Mesh(new THREE.CircleGeometry(5.2, 48), new THREE.MeshLambertMaterial({ color: 0x9A3B2A }));
  rug.rotation.x = -Math.PI / 2; rug.position.y = 0.03; rug.receiveShadow = true; g.add(rug);
  const rugIn = new THREE.Mesh(new THREE.RingGeometry(4.6, 4.8, 48), new THREE.MeshLambertMaterial({ color: 0xFFC107 }));
  rugIn.rotation.x = -Math.PI / 2; rugIn.position.y = 0.04; g.add(rugIn);
  box(3.0, 0.5, 3.0, woodMat, 0, 0.25, 0);
  const tableCv = document.createElement('canvas'); tableCv.width = tableCv.height = 1024;
  const tg = tableCv.getContext('2d');
  const tableTex = new THREE.CanvasTexture(tableCv); tableTex.colorSpace = THREE.SRGBColorSpace; tableTex.anisotropy = 4;
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.8), new THREE.MeshLambertMaterial({ map: tableTex }));
  sheet.rotation.x = -Math.PI / 2; sheet.position.y = 0.515; g.add(sheet);
  scene.add(g); solids.push(g);
  addBox(C.x, C.z, 1.6, 1.6);
  const sign = label(town ? [town.title.toUpperCase() + ' · TTS', town.name] : ['LINGKARAN AHLI TAURAT · TTS', 'Serambi Bait Allah'], { width: 600 });
  sign.position.set(C.x, top + roofH + 2.4, C.z); scene.add(sign);

  // ---------- Para tokoh, penanda di atas kepala, dan titik bicara ----------
  const markers = [];
  const doors = [];
  PEOPLE.forEach((p, i) => {
    const pos = at(p.a, C.r);
    const person = makePerson({ model: p.model || 'pria', tunic: p.head ? 0xF4F0E6 : [0x34476B, 0xE9DFC8, 0x6E6A3C, 0x9A3B2A][i % 4], sash: p.head ? 0x34476B : 0x7A5638, headCloth: p.head ? 0x34476B : 0xF4F0E6, skin: undefined, name: p.name });
    addStander(person, pos.x, pos.z, Math.atan2(C.x - pos.x, C.z - pos.z));
    colliders.push({ x: pos.x, z: pos.z, r: 0.45 });
    const mc = document.createElement('canvas'); mc.width = mc.height = 128;
    const mt = new THREE.CanvasTexture(mc); mt.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: mt, transparent: true, depthWrite: false }));
    sp.scale.set(0.7, 0.7, 1); sp.position.set(pos.x, top + 2.75, pos.z); sp.visible = false; scene.add(sp);
    markers.push({ sp, mc, mt, mark: '' });
    const d = at(p.a, 2.45);
    doors.push({ x: d.x, z: d.z, yaw: (p.a * Math.PI) / 180 + Math.PI, place: { kind: 'AHLI', title: p.name, who: i }, region: REGION, inner: true });
  });
  // Titik bergabung di sisi selatan (terbuka) lingkaran; masuk Daftar Gedung
  const joinPos = at(180, C.r + 1.4);
  const place = { kind: 'ALIM', title: TITLE, region: REGION };
  doors.push({ x: joinPos.x, z: joinPos.z, yaw: 0, place, region: REGION });

  const ui = {
    dialog: $('kota-alim'), body: $('kota-alim-body'), title: $('kota-alim-title'), sub: $('kota-alim-sub'), close: $('kota-alim-close'),
    hud: $('kota-alim-hud'), hudLevel: $('kota-alim-hud-level'), hudScore: $('kota-alim-hud-score'), hudCount: $('kota-alim-hud-count'), hudStop: $('kota-alim-hud-stop'),
  };
  if (town) { $('kota-alim-hud-name').textContent = TITLE; $('kota-alim-hud-head').textContent = HEAD; ui.hud.setAttribute('aria-label', TITLE); }
  const s = { dialog: 'closed', session: null, puzzle: null, state: null, level: null, solved: new Map(), revealed: new Map(), secret: null, result: null, busy: false, who: -1, clue: -1, reply: null };

  // Pemegang pertanyaan: soal ke-i (urut nomor) dipegang tokoh ke-(1 + i mod 4)
  const holderOf = (i) => 1 + (i % 4);
  const cluesOf = (who) => (s.puzzle ? s.puzzle.clues.map((c, i) => i).filter((i) => holderOf(i) === who) : []);
  function knownLetters() {
    const m = new Map(s.revealed);
    s.solved.forEach((v, i) => cellsOf(s.puzzle.clues[i]).forEach(([r, c], k) => m.set(r + ',' + c, v.answer[k])));
    if (s.result) s.result.grid.forEach((row, r) => row.forEach((L, c) => { if (L) m.set(r + ',' + c, L); }));
    return m;
  }

  // ---------- Gulungan di atas meja ----------
  function drawTable() {
    const W = 1024;
    tg.fillStyle = '#EFE3C8'; tg.fillRect(0, 0, W, W);
    tg.strokeStyle = '#7A5B3A'; tg.lineWidth = 10; tg.strokeRect(12, 12, W - 24, W - 24);
    tg.textAlign = 'center'; tg.textBaseline = 'middle';
    if (!s.puzzle) {
      tg.fillStyle = '#1A237E'; tg.font = '900 70px Poppins, Inter, sans-serif';
      tg.fillText(town ? 'DISKUSI' : 'LINGKARAN', W / 2, 400); tg.fillText(town ? town.name.toUpperCase() : 'AHLI TAURAT', W / 2, 490);
      tg.fillStyle = '#7A5B3A'; tg.font = '700 40px Inter, sans-serif'; tg.fillText(town ? 'Teka-teki silang' : 'Lukas 2:46-47', W / 2, 590);
      tableTex.needsUpdate = true;
      return;
    }
    const p = s.puzzle, n = p.gridSize, px = (W - 80) / n, o = 40;
    const known = knownLetters();
    const missed = new Set();
    if (s.result) s.result.clues.forEach((c, i) => { if (!c.solved) cellsOf({ ...p.clues[i], length: c.answer.length }).forEach(([r, k]) => missed.add(r + ',' + k)); });
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const cell = p.grid[r][c], x = o + c * px, y = o + r * px;
      if (cell.isBlack) continue;
      const key = r + ',' + c;
      tg.fillStyle = '#FBF7EE'; tg.fillRect(x + 2, y + 2, px - 4, px - 4);
      tg.strokeStyle = '#7A5B3A'; tg.lineWidth = 3; tg.strokeRect(x + 2, y + 2, px - 4, px - 4);
      if (cell.slot) { tg.strokeStyle = '#FFC107'; tg.lineWidth = Math.max(5, px * 0.08); tg.strokeRect(x + 6, y + 6, px - 12, px - 12); }
      if (cell.number) { tg.fillStyle = '#7A5B3A'; tg.textAlign = 'left'; tg.textBaseline = 'top'; tg.font = '700 ' + Math.round(px * 0.26) + 'px Inter, sans-serif'; tg.fillText(String(cell.number), x + 7, y + 6); }
      const L = known.get(key);
      if (L) {
        tg.fillStyle = missed.has(key) && !s.solvedCell(key) ? '#FF5722' : '#1A237E';
        tg.textAlign = 'center'; tg.textBaseline = 'middle'; tg.font = '900 ' + Math.round(px * 0.6) + 'px Poppins, Inter, sans-serif';
        tg.fillText(L, x + px / 2, y + px * 0.56);
      }
    }
    tableTex.needsUpdate = true;
  }
  // Kotak yang sudah diketahui pemain sendiri (bukan dibuka saat hasil)
  s.solvedCell = (key) => s.revealed.has(key) || [...s.solved.keys()].some((i) => cellsOf(s.puzzle.clues[i]).some(([r, c]) => r + ',' + c === key));

  function drawMarker(i, mark) {
    const m = markers[i];
    m.sp.visible = !!mark;
    if (!mark || m.mark === mark) { m.mark = mark; return; }
    m.mark = mark;
    const x = m.mc.getContext('2d');
    x.clearRect(0, 0, 128, 128);
    x.fillStyle = mark === 'ok' ? '#16A34A' : '#FFC107'; x.beginPath(); x.arc(64, 64, 56, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#121858'; x.lineWidth = 6; x.stroke();
    x.fillStyle = mark === 'ok' ? '#FFFFFF' : '#121858'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 72px Poppins, Inter, sans-serif';
    x.fillText(mark === 'ok' ? '✓' : mark === 'topik' ? '★' : '?', 64, 68);
    m.mt.needsUpdate = true;
  }
  function refreshMarkers() {
    PEOPLE.forEach((p, i) => {
      if (!s.session) return drawMarker(i, '');
      if (p.head) return drawMarker(i, s.state && s.state.secretSolved ? 'ok' : 'topik');
      const mine = cluesOf(i);
      drawMarker(i, mine.length && mine.every((k) => s.solved.has(k)) ? 'ok' : mine.length ? 'ask' : '');
    });
  }
  function renderHud() {
    if (!s.session) { ui.hud.classList.add('hidden'); return; }
    ui.hud.classList.remove('hidden');
    ui.hudLevel.textContent = s.paket ? 'Tema: ' + s.paket.paket : 'Diskusi ' + LEVEL_NAME[s.level];
    ui.hudScore.textContent = s.state.score + ' poin';
    ui.hudCount.textContent = s.solved.size + '/' + s.puzzle.clues.length + ' pertanyaan · topik ' + (s.state.secretSolved ? 'terjawab' : 'belum') + ' · petunjuk ' + s.state.hintsLeft;
  }
  function refresh() { drawTable(); refreshMarkers(); renderHud(); }
  refresh();

  // ---------- Jendela ----------
  function openDialog() { ui.dialog.classList.remove('hidden'); }
  function closeDialog() { s.dialog = 'closed'; ui.dialog.classList.add('hidden'); if (s.result && !s.session) { s.result = null; s.puzzle = null; refresh(); } }
  function message(text, isError, back) {
    ui.body.textContent = '';
    ui.body.appendChild(el('p', 'py-6 text-center text-sm ' + (isError ? 'font-bold text-red-300' : 'text-white/70'), text));
    if (back) { const b = el('button', 'w-full rounded-xl bg-white/10 hover:bg-white/20 px-4 py-2.5 text-sm font-bold', 'Kembali'); b.type = 'button'; b.addEventListener('click', back); ui.body.appendChild(b); }
  }
  function speech(parent, who, lines) {
    const p = PEOPLE[who];
    const box = el('div', 'flex gap-3');
    const av = el('div', 'shrink-0 w-10 h-10 rounded-full bg-highlight/20 text-highlight flex items-center justify-center');
    av.append(icon(p.model === 'wanita' ? 'bi-person-heart' : 'bi-person-fill'));
    const bubble = el('div', 'flex-1 rounded-2xl rounded-tl-sm bg-white/10 px-3 py-2.5 text-sm leading-relaxed');
    lines.forEach((l) => bubble.append(typeof l === 'string' ? el('p', '', l) : l));
    box.append(av, bubble);
    parent.appendChild(box);
  }
  function loginLink(parent) {
    const a = el('a', 'mt-4 flex items-center justify-center gap-2 rounded-2xl bg-accent hover:bg-accent-hover px-4 py-3 font-black');
    a.href = '/?auth=masuk&kembali=' + encodeURIComponent(town ? town.kembali : '/kota');
    a.append(icon('bi-person-circle'), document.createTextNode('Masuk akun untuk ikut berdiskusi'));
    parent.appendChild(a);
  }

  function renderStart() {
    s.dialog = 'start';
    ui.title.textContent = TITLE;
    ui.sub.textContent = town ? town.sub : 'Lukas 2:46-47';
    ui.body.textContent = '';
    speech(ui.body, 0, [PEOPLE[0].hello]);
    const how = el('ol', 'mt-3 space-y-1.5 text-sm text-white/85 list-decimal pl-5');
    const askers = PEOPLE.slice(1).map((p) => p.name.split(' ')[0]);
    [town ? 'Pertanyaannya teka-teki silang tentang ' + town.name + ' dan kisah-kisah di sana. Jawabannya tertulis di gulungan di atas meja.' : 'Pilih tingkat diskusi. Pertanyaannya teka-teki silang dari Bank Soal TTS dan jawabannya tertulis di gulungan di atas meja.',
      'Datangi ' + askers.slice(0, -1).join(', ') + ', atau ' + askers[askers.length - 1] + ' (tanda ? di atas kepala), dengarkan pertanyaannya, lalu jawab. Setiap jawaban benar dibalas dengan pemahaman dan ayatnya.',
      HEAD + ' memegang topik diskusi hari ini (★): kata rahasia dari kotak berbingkai emas. Tebak lebih awal untuk bonus lebih besar.',
      'Kalau buntu, minta petunjuk (membuka satu huruf, −5 poin, 3 kali). Semua jawaban masuk Kamus Kata.'].forEach((t) => how.appendChild(el('li', '', t)));
    ui.body.appendChild(how);
    if (!loggedIn) { loginLink(ui.body); return; }
    if (s.session) {
      ui.body.appendChild(el('p', 'mt-4 rounded-xl bg-white/10 px-3 py-2 text-sm font-bold', (s.paket ? 'Diskusi tema "' + s.paket.paket + '"' : 'Diskusi tingkat ' + LEVEL_NAME[s.level]) + ' sedang berjalan: ' + s.solved.size + ' dari ' + s.puzzle.clues.length + ' pertanyaan terjawab.'));
      const stop = el('button', 'mt-2 w-full rounded-xl bg-accent hover:bg-accent-hover px-4 py-2.5 font-black', 'Akhiri diskusi dan lihat hasil');
      stop.type = 'button'; stop.addEventListener('click', finish);
      ui.body.appendChild(stop);
      return;
    }
    if (town) {
      // Kota sekitar: satu paket tema kota ini (soal susunan tim, ditinjau Pakar)
      const list = town.paket || [];
      if (!list.length) {
        ui.body.appendChild(el('p', 'mt-4 rounded-xl bg-white/10 px-3 py-2.5 text-sm', 'Pertanyaan tentang ' + town.name + ' sedang disusun tim dan ditinjau Pakar. Datanglah lagi nanti.'));
        return;
      }
      if (list.length > 1) ui.body.appendChild(el('p', 'mt-4 mb-2 text-[10px] font-black uppercase tracking-[0.2em] text-highlight', 'Pilih tema diskusi'));
      list.forEach((p, i) => {
        const b = el('button', (i || list.length > 1 ? 'mt-2' : 'mt-4') + ' w-full rounded-2xl bg-accent hover:bg-accent-hover px-4 py-3 text-left');
        b.type = 'button';
        b.append(el('span', 'block font-black', (list.length > 1 ? '' : 'Mulai diskusi: ') + p.paket), el('span', 'block text-[11px] font-bold text-white/85', p.total + ' pertanyaan · Disusun oleh ' + p.penyusun + ' · Ditinjau oleh ' + p.peninjau));
        b.addEventListener('click', () => start(null, p));
        ui.body.appendChild(b);
      });
      return;
    }
    ui.body.appendChild(el('p', 'mt-4 mb-2 text-[10px] font-black uppercase tracking-[0.2em] text-highlight', 'Pilih tingkat diskusi'));
    const grid = el('div', 'grid grid-cols-3 gap-2');
    LEVELS.forEach((lv) => {
      const b = el('button', 'rounded-2xl bg-accent hover:bg-accent-hover px-2 py-3 text-center');
      b.type = 'button';
      b.append(el('span', 'block font-black', lv.name), el('span', 'block text-[11px] font-bold text-white/85', lv.n + ' pertanyaan'));
      b.addEventListener('click', () => start(lv.key));
      grid.appendChild(b);
    });
    ui.body.appendChild(grid);
    paketPicker(ui.body, {
      bentuk: 'tts', gedung: 'ahli-taurat', title: 'Atau diskusi per tema', unit: 'pertanyaan',
      note: 'Semua pertanyaan dari satu paket tema susunan tim. Topik diskusi (kata rahasia) tetap dipegang Gamaliel.',
      onPick: (paket) => start(null, paket),
    });
  }

  // level = tingkat (soal acak dari Bank) atau paket = Paket Soal pilihan (per tema)
  async function start(level, paket) {
    if (s.busy) return;
    s.busy = true;
    message(town ? 'Warga menyiapkan pertanyaan…' : 'Para ahli Taurat menyiapkan pertanyaan…');
    try {
      const data = await post('mulai', paket ? { paketId: paket.paketId } : { tingkat: level });
      Object.assign(s, { session: data.sessionId, puzzle: data.puzzle, state: data.state, level: data.puzzle.level, paket: data.paket || null, solved: new Map(), revealed: new Map(), secret: null, result: null, reply: null });
      refresh();
      closeDialog();
      toast('Diskusi dimulai! Datangi tokoh bertanda ? untuk mendengar pertanyaannya.');
    } catch (e) {
      message(e.message, true, renderStart);
    } finally { s.busy = false; }
  }

  // Kotak-kotak huruf untuk satu pertanyaan (huruf yang sudah diketahui terisi)
  function pattern(parent, cells, slotNums) {
    const known = knownLetters();
    const row = el('div', 'flex flex-wrap gap-1');
    cells.forEach(([r, c], k) => {
      const L = known.get(r + ',' + c);
      const slot = s.puzzle.grid[r][c].slot;
      const b = el('span', 'w-7 h-8 rounded-md flex items-center justify-center font-black ' + (L ? 'bg-white text-primary' : 'bg-white/15 text-white/40') + (slot || slotNums ? ' ring-2 ring-highlight' : ''), L || '');
      if (!L && slotNums) b.textContent = String(k + 1);
      row.appendChild(b);
    });
    parent.appendChild(row);
  }
  function answerForm(parent, placeholder, maxLen, onSubmit, extra) {
    const form = el('form', 'mt-3 flex gap-2');
    const inp = el('input', 'flex-1 min-w-0 rounded-xl bg-white text-primary font-black uppercase tracking-wider px-3 py-2.5 placeholder:text-slate-400 placeholder:normal-case placeholder:tracking-normal placeholder:font-semibold');
    inp.maxLength = maxLen; inp.autocomplete = 'off'; inp.autocapitalize = 'characters'; inp.spellcheck = false; inp.placeholder = placeholder;
    inp.setAttribute('aria-label', placeholder);
    const btn = el('button', 'shrink-0 rounded-xl bg-accent hover:bg-accent-hover px-4 font-black disabled:opacity-60', 'Jawab'); btn.type = 'submit';
    form.append(inp, btn);
    form.addEventListener('submit', async (e) => { e.preventDefault(); if (!inp.value.trim() || s.busy) return; btn.disabled = true; await onSubmit(inp.value); btn.disabled = false; });
    parent.appendChild(form);
    if (extra) parent.appendChild(extra);
    setTimeout(() => inp.focus({ preventScroll: true }), 60);
  }

  function renderPerson(who) {
    s.dialog = 'person'; s.who = who;
    const p = PEOPLE[who];
    ui.title.textContent = p.name;
    ui.sub.textContent = p.role;
    ui.body.textContent = '';
    if (!s.session) {
      speech(ui.body, who, [p.hello, s.result ? 'Terima kasih untuk diskusi tadi. Mau berdiskusi lagi?' : 'Ikutlah berdiskusi bersama kami.']);
      if (!loggedIn) { loginLink(ui.body); return; }
      const b = el('button', 'mt-4 w-full rounded-2xl bg-accent hover:bg-accent-hover px-4 py-3 font-black'); b.type = 'button';
      b.append(icon('bi-chat-square-text mr-1'), document.createTextNode('Ikut berdiskusi'));
      b.addEventListener('click', renderStart);
      ui.body.appendChild(b);
      return;
    }
    if (p.head) { renderTopic(); return; }
    const mine = cluesOf(who);
    if (!mine.length) { speech(ui.body, who, ['Di diskusi ini aku hanya mendengarkan. Tanyakan kepada yang lain.']); return; }
    if (!mine.includes(s.clue)) s.clue = mine.find((i) => !s.solved.has(i)) ?? mine[0];
    // Daftar pertanyaan tokoh ini
    if (mine.length > 1) {
      const tabs = el('div', 'mb-3 flex flex-wrap gap-1.5');
      mine.forEach((i, k) => {
        const c = s.puzzle.clues[i], done = s.solved.has(i);
        const t = el('button', 'rounded-full px-3 py-1 text-xs font-black ' + (i === s.clue ? 'bg-highlight text-primary-dark' : done ? 'bg-success text-white' : 'bg-white/10 hover:bg-white/20'));
        t.type = 'button';
        t.append(icon((done ? 'bi-check-lg' : 'bi-question-lg') + ' mr-1'), document.createTextNode('Pertanyaan ' + (k + 1) + ' · ' + c.number + (c.direction === 'ACROSS' ? ' Mendatar' : ' Menurun')));
        t.addEventListener('click', () => { s.clue = i; s.reply = null; renderPerson(who); });
        tabs.appendChild(t);
      });
      ui.body.appendChild(tabs);
    }
    const i = s.clue, c = s.puzzle.clues[i], done = s.solved.get(i);
    const q = el('p', 'mt-1 font-bold text-white', c.clue);
    const meta = el('p', 'mt-1 text-[11px] font-bold text-highlight', c.length + ' huruf · ' + c.number + (c.direction === 'ACROSS' ? ' Mendatar' : ' Menurun'));
    speech(ui.body, who, [p.ask[i % p.ask.length], q, meta]);
    const box = el('div', 'mt-3 rounded-2xl bg-white/5 p-3');
    pattern(box, cellsOf(c));
    box.append(sumberLine(c.sumber));
    ui.body.appendChild(box);
    if (s.reply && s.reply.i === i) {
      const r = el('div', 'mt-3 rounded-2xl px-3 py-2.5 text-sm ' + (s.reply.ok ? 'bg-success/25' : 'bg-accent/25'));
      const h = el('p', 'font-black'); h.append(icon(s.reply.ok ? 'bi-check-circle-fill text-green-300 mr-1' : 'bi-x-circle-fill text-accent mr-1'), document.createTextNode(s.reply.text));
      r.append(h);
      if (s.reply.more) r.append(el('p', 'mt-1 text-xs text-white/85', s.reply.more));
      ui.body.appendChild(r);
    }
    if (done) {
      if (!s.reply || s.reply.i !== i) {
        const r = el('div', 'mt-3 rounded-2xl bg-success/25 px-3 py-2.5 text-sm');
        r.append(el('p', 'font-black', 'Sudah terjawab: ' + done.answer), el('p', 'mt-1 text-xs text-white/85', done.explanation));
        ui.body.appendChild(r);
      }
      const next = nextOpen();
      if (next >= 0) ui.body.appendChild(el('p', 'mt-3 text-xs text-white/70', 'Masih ada pertanyaan dari ' + PEOPLE[holderOf(next)].name + (s.state.secretSolved ? '.' : ', dan topik dari ' + HEAD + '.')));
      else if (!s.state.secretSolved) ui.body.appendChild(el('p', 'mt-3 text-xs text-white/70', 'Semua pertanyaan terjawab. Sekarang tebak topik diskusi bersama ' + HEAD + '.'));
      return;
    }
    const hint = el('button', 'mt-2 w-full rounded-xl bg-white/10 hover:bg-white/20 px-3 py-2 text-xs font-bold disabled:opacity-50');
    hint.type = 'button'; hint.disabled = s.state.hintsLeft <= 0;
    hint.append(icon('bi-lightbulb mr-1 text-highlight'), document.createTextNode(s.state.hintsLeft > 0 ? 'Minta petunjuk: buka satu huruf (−5 poin, sisa ' + s.state.hintsLeft + ')' : 'Petunjuk sudah habis'));
    hint.addEventListener('click', () => askHint(i));
    answerForm(ui.body, 'Jawabanmu (' + c.length + ' huruf)', c.length + 4, (v) => answer(i, v), hint);
  }
  const nextOpen = () => (s.puzzle ? s.puzzle.clues.findIndex((_, i) => !s.solved.has(i)) : -1);

  async function answer(i, value) {
    s.busy = true;
    try {
      const d = await post('jawab', { sessionId: s.session, clueIndex: i, answer: value });
      s.state = d.state;
      if (d.correct) {
        s.solved.set(i, { answer: d.answer, explanation: d.explanation || '' });
        s.reply = { i, ok: true, text: 'Benar, ' + d.answer + '!', more: d.explanation || '' };
      } else s.reply = { i, ok: false, text: WRONG[Math.floor(Math.random() * WRONG.length)] };
      refresh();
      if (s.dialog === 'person') renderPerson(s.who);
      if (d.correct) checkDone();
    } catch (e) { toast(e.message); if (/tidak ditemukan|berakhir/.test(e.message)) endLocal(); } finally { s.busy = false; }
  }
  async function askHint(i) {
    if (s.busy) return;
    s.busy = true;
    try {
      const d = await post('bantuan', { sessionId: s.session, clueIndex: i });
      s.revealed.set(d.row + ',' + d.col, d.letter);
      s.state = d.state;
      s.reply = { i, ok: true, text: 'Petunjuk: ada huruf ' + d.letter + ' di sana.' };
      refresh(); renderPerson(s.who);
    } catch (e) { toast(e.message); } finally { s.busy = false; }
  }

  // Gamaliel: topik diskusi (kata rahasia)
  function renderTopic() {
    const sec = s.puzzle.secret, slots = [];
    s.puzzle.grid.forEach((row, r) => row.forEach((cell, c) => { if (cell.slot) slots[cell.slot - 1] = [r, c]; }));
    const q = el('p', 'mt-1 font-bold text-white', sec.clue);
    speech(ui.body, 0, ['Saudara-saudara, topik diskusi kita hari ini:', q, el('p', 'mt-1 text-[11px] font-bold text-highlight', sec.length + ' huruf · huruf-hurufnya ada di kotak berbingkai emas, sesuai nomor urutnya')]);
    const box = el('div', 'mt-3 rounded-2xl bg-white/5 p-3');
    pattern(box, slots, true);
    ui.body.appendChild(box);
    if (s.state.secretSolved) {
      const r = el('div', 'mt-3 rounded-2xl bg-success/25 px-3 py-2.5 text-sm');
      r.append(el('p', 'font-black', 'Topik terjawab: ' + (s.secret ? s.secret.word : '')), el('p', 'mt-1 text-xs text-white/85', s.secret ? s.secret.explanation : ''));
      ui.body.appendChild(r);
      return;
    }
    if (s.reply && s.reply.i === 'topik') {
      const r = el('p', 'mt-3 rounded-2xl bg-accent/25 px-3 py-2.5 text-sm font-black', s.reply.text);
      ui.body.appendChild(r);
    }
    const left = s.state.secretGuessesLeft;
    if (left <= 0) { ui.body.appendChild(el('p', 'mt-3 text-sm font-bold text-white/70', 'Kesempatan menebak topik sudah habis. Topiknya akan dibuka di akhir diskusi.')); return; }
    answerForm(ui.body, 'Tebak topiknya (' + sec.length + ' huruf)', sec.length + 4, guessTopic,
      el('p', 'mt-2 text-[11px] text-white/60', 'Sisa tebakan ' + left + '. Tebakan salah −5 poin; makin sedikit kotak emas yang terisi, makin besar bonusnya.'));
  }
  async function guessTopic(value) {
    s.busy = true;
    try {
      const d = await post('rahasia', { sessionId: s.session, guess: value });
      s.state = d.state;
      if (d.correct) { s.secret = { word: d.word, explanation: d.explanation || '' }; toast('Topik terjawab: ' + d.word + '! Bonus +' + d.bonus + ' poin.'); }
      else s.reply = { i: 'topik', text: 'Belum tepat. Dengarkan lagi pertanyaan yang lain; huruf-hurufnya akan muncul di kotak emas.' };
      refresh(); renderPerson(0);
      if (d.correct) checkDone();
    } catch (e) { toast(e.message); } finally { s.busy = false; }
  }
  function checkDone() {
    if (s.solved.size === s.puzzle.clues.length && s.state.secretSolved) { toast('Semua pertanyaan dan topik terjawab!'); setTimeout(finish, 1200); }
  }

  async function finish() {
    if (!s.session || s.finishing) return;
    s.finishing = true;
    openDialog(); message(HEAD + ' menutup diskusi…');
    try {
      const d = await post('selesai', { sessionId: s.session });
      s.result = d; s.session = null;
      refresh();
      renderResult();
    } catch (e) { message(e.message, true, renderStart); endLocal(); } finally { s.finishing = false; }
  }
  function endLocal() { s.session = null; s.puzzle = null; s.result = null; refresh(); }

  function renderResult() {
    const r = s.result;
    s.dialog = 'result';
    ui.title.textContent = 'Hasil Diskusi';
    ui.sub.textContent = TITLE + ' · ' + (s.paket ? 'Tema "' + s.paket.paket + '"' : LEVEL_NAME[s.level]);
    ui.body.textContent = '';
    const top = el('div', 'text-center');
    const stars = el('div', 'text-3xl text-highlight space-x-1');
    for (let i = 1; i <= 3; i++) stars.append(icon(i <= r.stars ? 'bi-star-fill' : 'bi-star'));
    top.append(stars, el('p', 'mt-1 font-heading font-extrabold text-2xl', r.score + ' / ' + r.maxScore + ' poin'));
    top.append(el('p', 'text-sm text-white/80', r.clues.filter((c) => c.solved).length + ' dari ' + r.clues.length + ' pertanyaan terjawab · topik ' + (r.secret.solved ? 'terjawab' : 'belum terjawab')));
    top.append(el('p', 'mt-2 inline-flex items-center gap-1.5 rounded-full bg-highlight text-primary-dark px-3 py-1 text-sm font-black', '+' + r.xp + ' XP' + (r.bonusXp ? ' (bonus tuntas +' + r.bonusXp + ')' : '')));
    if (r.newWords.length) top.append(el('p', 'mt-2 text-xs font-bold text-green-300', r.newWords.length + ' kata baru masuk Kamus Kata.'));
    ui.body.appendChild(top);
    const topic = el('div', 'mt-4 rounded-2xl bg-highlight/15 border border-highlight/40 px-3 py-2.5 text-sm');
    topic.append(el('p', 'text-[10px] font-black uppercase tracking-[0.2em] text-highlight', 'Topik diskusi'), el('p', 'font-black tracking-wide', r.secret.word), el('p', 'text-xs text-white/80', r.secret.explanation));
    ui.body.appendChild(topic);
    const list = el('ul', 'mt-3 space-y-2');
    r.clues.forEach((c, i) => {
      const li = el('li', 'rounded-xl px-3 py-2 ' + (c.solved ? 'bg-success/20' : 'bg-accent/20'));
      const h = el('p', 'text-sm');
      h.append(icon((c.solved ? 'bi-check-circle-fill text-green-300' : 'bi-x-circle-fill text-accent') + ' mr-1'), el('b', 'tracking-wide', c.answer), document.createTextNode(' · ' + PEOPLE[holderOf(i)].name));
      li.append(h, el('p', 'text-xs text-white/70', c.clue), el('p', 'text-xs text-white/85', c.explanation));
      list.appendChild(li);
    });
    ui.body.appendChild(list);
    const actions = el('div', 'mt-4 grid grid-cols-2 gap-2');
    const again = el('button', 'rounded-xl bg-accent hover:bg-accent-hover px-3 py-2.5 font-black text-sm', 'Diskusi lagi'); again.type = 'button';
    again.addEventListener('click', () => { s.result = null; s.puzzle = null; refresh(); renderStart(); });
    const kamus = el('a', 'rounded-xl bg-white/10 hover:bg-white/20 px-3 py-2.5 font-bold text-sm text-center'); kamus.href = '/kota/kamus';
    kamus.append(icon('bi-journal-bookmark-fill text-highlight mr-1'), document.createTextNode('Kamus Kata'));
    actions.append(again, kamus);
    ui.body.appendChild(actions);
    openDialog();
  }

  function open(place) {
    if (place.kind === 'AHLI') renderPerson(place.who); else if (s.result && !s.session) renderResult(); else renderStart();
    openDialog();
    if (look && place.kind === 'AHLI') { const p = at(PEOPLE[place.who].a, C.r); look(p.x, p.z, true); }
  }

  ui.close.addEventListener('click', closeDialog);
  ui.hudStop.addEventListener('click', () => { if (s.session && window.confirm('Akhiri diskusi dan lihat hasil?')) finish(); });

  return {
    doors, open, closeDialog,
    dialogOpen: () => s.dialog !== 'closed',
    debug: () => ({ dialog: s.dialog, session: !!s.session, level: s.level, solved: s.solved.size, total: s.puzzle ? s.puzzle.clues.length : 0, state: s.state, holders: s.puzzle ? s.puzzle.clues.map((c, i) => ({ i, who: holderOf(i), clue: c.clue, len: c.length })) : [], markers: markers.map((m) => (m.sp.visible ? m.mark : '')), result: s.result ? { score: s.result.score, xp: s.result.xp } : null }),
  };
}
