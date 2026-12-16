// Lantai Huruf: Word Search sambil berjalan di Halaman Para Penyalin (Kota Logos).
// Grid huruf dilukis di lantai halaman (satu kanvas sebagai tekstur). Semua pengunjung melihat lantai "tema hari ini".
// Pemain yang login menekan papan untuk mulai, berdiri di huruf pertama sebuah kata lalu menekan E (Tandai),
// berjalan ke huruf terakhir dan menekan E lagi. Server memeriksa kata; letak kata tidak pernah dikirim sebelum selesai.
// Semua teks dari server dimasukkan dengan textContent (bukan innerHTML).
import { LETTER_FLOOR } from './kota-tempat.js?v=6';

export const MAX_SIDE = 19.2;            // lebar lantai paling besar (meter); grid besar memakai kotak lebih kecil
const LEVEL_NAME = { MUDAH: 'Mudah', SEDANG: 'Sedang', SULIT: 'Sulit' };
const API = '/api/kota/lantai/';
const $ = (id) => document.getElementById(id);

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined && text !== null) e.textContent = text;
  return e;
}
function icon(name) { return el('i', 'bi ' + name); }
async function post(path, body) {
  const res = await fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Gagal terhubung ke server. Coba lagi.');
  return data;
}
const clock = (sec) => Math.floor(sec / 60) + ':' + String(Math.max(0, Math.floor(sec % 60))).padStart(2, '0');

export function createLetterFloor({ THREE, scene, groundHeight, label, toast, loggedIn }) {
  const cx = LETTER_FLOOR.x, cz = LETTER_FLOOR.z;
  const y = groundHeight(cx, cz);
  const ui = {
    dialog: $('kota-lantai'), body: $('kota-lantai-body'), title: $('kota-lantai-title'), close: $('kota-lantai-close'),
    hud: $('kota-lantai-hud'), hudTheme: $('kota-lantai-hud-theme'), hudTime: $('kota-lantai-hud-time'), hudCount: $('kota-lantai-hud-count'),
    hudWords: $('kota-lantai-hud-words'), hudHint: $('kota-lantai-hud-hint'), hudStop: $('kota-lantai-hud-stop'),
    card: $('kota-lantai-card'), cardWord: $('kota-lantai-card-word'), cardText: $('kota-lantai-card-text'), cardPoints: $('kota-lantai-card-points'),
  };

  // ---------- Lantai: kanvas huruf di atas lempeng batu ----------
  const cv = document.createElement('canvas');
  cv.width = cv.height = 1024;
  const g = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const slab = new THREE.Mesh(new THREE.BoxGeometry(1, 0.3, 1), new THREE.MeshLambertMaterial({ color: 0xB89B6A }));
  slab.position.set(cx, y - 0.065, cz); slab.receiveShadow = true; scene.add(slab);
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshLambertMaterial({ map: tex }));
  // Huruf dibaca dari sisi timur (dari arah jalan masuk): atas kanvas = barat, kanan kanvas = utara
  plane.rotation.order = 'YXZ'; plane.rotation.set(-Math.PI / 2, Math.PI / 2, 0);
  plane.position.set(cx, y + 0.095, cz); plane.receiveShadow = true; scene.add(plane);
  // Penanda kotak tempat pemain berdiri (hanya saat bermain)
  const cursor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xFFC107, transparent: true, opacity: 0.45, depthWrite: false }));
  cursor.rotation.x = -Math.PI / 2; cursor.visible = false; scene.add(cursor);

  // Papan kayu di tepi timur lantai, di samping jalan masuk
  const board = { x: cx + MAX_SIDE / 2 + 1.6, z: cz - 4.5 };
  const by = groundHeight(board.x, board.z);
  const wood = new THREE.MeshLambertMaterial({ color: 0x7A5B3A });
  [-0.8, 0.8].forEach((o) => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.2, 0.14), wood); p.position.set(board.x, by + 1.1, board.z + o); p.castShadow = true; scene.add(p); });
  const boardCv = document.createElement('canvas'); boardCv.width = 512; boardCv.height = 320;
  const boardTex = new THREE.CanvasTexture(boardCv); boardTex.colorSpace = THREE.SRGBColorSpace;
  const plank = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.25, 2), [new THREE.MeshLambertMaterial({ map: boardTex }), wood, wood, wood, wood, wood]);
  plank.position.set(board.x, by + 1.75, board.z); plank.castShadow = true; scene.add(plank);
  let sign = null;

  const place = { kind: 'LANTAI', title: 'Lantai Huruf', region: 'Halaman Para Penyalin' };
  const door = { x: board.x + 1.3, z: board.z, yaw: Math.PI / 2, place, region: place.region, inner: true };

  const s = {
    papan: null, papanError: null, floor: null, tile: 1.6, side: 0, // lantai yang sedang tampil
    session: null, start: null, busy: false, foundCells: new Map(), missed: [], finishing: false,
    deadline: 0, lastTileKey: '', tileDoors: new Map(), result: null, dialog: 'closed',
  };

  function setFloor(floor) {
    s.floor = floor;
    if (!floor) { plane.visible = slab.visible = false; return; }
    s.tile = Math.min(1.6, MAX_SIDE / floor.gridSize);
    s.side = s.tile * floor.gridSize;
    plane.visible = slab.visible = true;
    plane.scale.set(s.side, s.side, 1);
    slab.scale.set(s.side + 0.7, 1, s.side + 0.7);
    cursor.scale.set(s.tile * 0.94, s.tile * 0.94, 1);
    draw();
  }

  // Warna kotak: ditemukan = hijau, kata terlewat (setelah selesai) = oranye, huruf awal/garis pilihan = kuning
  function draw() {
    const f = s.floor; if (!f) return;
    const n = f.gridSize, px = 1024 / n;
    const preview = previewCells();
    g.fillStyle = '#EFE3C8'; g.fillRect(0, 0, 1024, 1024);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const key = r + ',' + c;
      let fill = (r + c) % 2 ? '#E9DAB8' : '#F1E6CC', ink = '#4A3520';
      if (s.foundCells.has(key)) { fill = '#16A34A'; ink = '#FFFFFF'; }
      else if (s.missed.some((m) => m.has(key))) { fill = '#FF5722'; ink = '#FFFFFF'; }
      if (preview.has(key)) { fill = '#FFC107'; ink = '#121858'; }
      g.fillStyle = fill; g.fillRect(c * px, r * px, px, px);
      g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '900 ' + Math.round(px * 0.6) + 'px Poppins, Inter, sans-serif';
      g.fillText(f.grid[r][c], c * px + px / 2, r * px + px * 0.54);
    }
    g.strokeStyle = 'rgba(122,91,58,0.55)'; g.lineWidth = 3;
    for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * px, 0); g.lineTo(i * px, 1024); g.stroke(); g.beginPath(); g.moveTo(0, i * px); g.lineTo(1024, i * px); g.stroke(); }
    tex.needsUpdate = true;
  }

  function drawBoard(lines) {
    const b = boardCv.getContext('2d');
    b.fillStyle = '#5C4330'; b.fillRect(0, 0, 512, 320);
    b.fillStyle = '#EFE3C8'; b.fillRect(14, 14, 484, 292);
    b.textAlign = 'center'; b.fillStyle = '#1A237E'; b.font = '900 54px Poppins, Inter, sans-serif'; b.fillText('LANTAI HURUF', 256, 88);
    b.fillStyle = '#4A3520'; b.font = '700 30px Inter, sans-serif';
    lines.forEach((t, i) => {
      let size = 30; b.font = '700 ' + size + 'px Inter, sans-serif';
      while (b.measureText(t).width > 450 && size > 18) b.font = '700 ' + (--size) + 'px Inter, sans-serif';
      b.fillText(t, 256, 150 + i * 46);
    });
    boardTex.needsUpdate = true;
  }

  function setSign(theme) {
    const hidden = sign && !sign.parent;
    if (sign) scene.remove(sign);
    sign = label(['LANTAI HURUF · Cari Kata', theme || 'Halaman Para Penyalin'], { width: 600 });
    sign.position.set(board.x, by + 4.2, board.z);
    if (!hidden) scene.add(sign);
  }

  // Huruf lantai hari ini (sama untuk semua pengunjung, juga tamu)
  async function loadPapan() {
    s.papanError = null;
    try {
      const res = await fetch(API + 'papan');
      if (!res.ok) throw new Error();
      s.papan = await res.json();
    } catch (e) {
      s.papanError = 'Papan Lantai Huruf tidak bisa dimuat. Periksa koneksi lalu coba lagi.';
    }
    const today = s.papan && s.papan.today;
    if (!s.session) setFloor(today || null);
    drawBoard(today ? ['Tema hari ini:', today.theme, LEVEL_NAME[today.level] + ' · ' + today.words.length + ' kata'] : ['Tekan Buka di depan papan', 'untuk bermain']);
    setSign(today ? today.theme : '');
    if (s.dialog === 'board') renderBoard();
  }
  drawBoard(['Memuat papan…']);
  setSign('');
  setFloor(null);
  loadPapan();

  // ---------- Posisi ↔ kotak ----------
  function cellAt(x, z) {
    if (!s.floor) return null;
    const r = Math.floor((x - (cx - s.side / 2)) / s.tile);
    const c = Math.floor((cz + s.side / 2 - z) / s.tile);
    if (r < 0 || c < 0 || r >= s.floor.gridSize || c >= s.floor.gridSize) return null;
    return { r, c };
  }
  function cellCenter(r, c) { return { x: cx - s.side / 2 + (r + 0.5) * s.tile, z: cz + s.side / 2 - (c + 0.5) * s.tile }; }
  function lineCells(a, b) {
    const dr = Math.sign(b.r - a.r), dc = Math.sign(b.c - a.c), len = Math.max(Math.abs(b.r - a.r), Math.abs(b.c - a.c));
    if (dr && dc && Math.abs(b.r - a.r) !== Math.abs(b.c - a.c)) return null;
    return Array.from({ length: len + 1 }, (_, i) => (a.r + dr * i) + ',' + (a.c + dc * i));
  }
  function previewCells() {
    const set = new Set();
    if (!s.start) return set;
    set.add(s.start.r + ',' + s.start.c);
    const here = s.hover;
    if (here) { const line = lineCells(s.start, here); if (line) line.forEach((k) => set.add(k)); }
    return set;
  }

  // Pintu sementara untuk kotak tempat pemain berdiri (tombol Tandai). Objek baru setiap kotak/tahap berganti
  // supaya kartu tombol di layar ikut berganti.
  function tileDoor(x, z) {
    const cell = s.session && !s.finishing ? cellAt(x, z) : null;
    const key = cell ? cell.r + ',' + cell.c : '';
    if (key !== s.lastTileKey) {
      s.lastTileKey = key; s.hover = cell;
      if (cell) { const p = cellCenter(cell.r, cell.c); cursor.position.set(p.x, y + 0.11, p.z); }
      cursor.visible = !!cell;
      if (s.start) draw();
    }
    if (!cell) return null;
    const phase = s.start ? (s.start.r === cell.r && s.start.c === cell.c ? 'batal' : 'akhir') : 'awal';
    const id = key + phase;
    if (!s.tileDoors.has(id)) {
      const letter = s.floor.grid[cell.r][cell.c];
      const title = phase === 'awal' ? 'Huruf ' + letter + ' · huruf pertama' : phase === 'akhir' ? 'Huruf ' + letter + ' · huruf terakhir' : 'Batalkan huruf ' + letter;
      s.tileDoors.clear();
      s.tileDoors.set(id, { x, z, cell, inner: true, place: { kind: 'TANDAI', title }, region: place.region });
    }
    return s.tileDoors.get(id);
  }

  // ---------- Bermain ----------
  async function start(themeId) {
    renderMessage('Menyiapkan lantai…');
    try {
      const data = await post('mulai', themeId ? { themeId } : {});
      s.session = data.sessionId; s.start = null; s.foundCells.clear(); s.missed = []; s.finishing = false; s.result = null;
      s.found = new Set(); s.words = data.floor.words; s.theme = data.floor.theme; s.score = 0;
      s.deadline = performance.now() + data.state.timeLeft * 1000;
      s.lastTileKey = ''; s.tileDoors.clear();
      setFloor(data.floor);
      closeDialog();
      document.body.classList.add('lantai-on');
      if (sign) scene.remove(sign); // papan nama melayang tidak menutupi huruf selama bermain
      ui.hud.classList.remove('hidden');
      ui.hudTheme.textContent = data.floor.theme;
      renderHud();
      toast('Lantai siap! Cari ' + data.floor.words.length + ' kata di lantai halaman.');
    } catch (e) {
      renderMessage(e.message, true);
    }
  }

  async function mark(tileDoorObj) {
    if (!s.session || s.busy || s.finishing) return;
    const cell = tileDoorObj.cell;
    if (!s.start) { s.start = cell; s.tileDoors.clear(); draw(); renderHud(); return; }
    if (s.start.r === cell.r && s.start.c === cell.c) { s.start = null; s.tileDoors.clear(); draw(); renderHud(); return; }
    const from = s.start;
    s.busy = true;
    try {
      const data = await post('tandai', { sessionId: s.session, r1: from.r, c1: from.c, r2: cell.r, c2: cell.c });
      s.score = data.state.score;
      if (data.correct) {
        data.cells.forEach(([r, c]) => s.foundCells.set(r + ',' + c, data.word));
        s.found.add(data.index);
        showCard(data.word, data.explanation, '+' + pointsPerWord() + ' poin');
      } else toast(data.reason || 'Belum tepat. Coba lagi.');
      s.start = null; s.tileDoors.clear(); draw(); renderHud();
      if (data.state.found >= data.state.total) finish();
    } catch (e) {
      toast(e.message);
      s.start = null; s.tileDoors.clear(); draw(); renderHud();
      if (/tidak ditemukan|berakhir|Waktu/.test(e.message)) endLocal();
    } finally { s.busy = false; }
  }
  function pointsPerWord() { return s.floor && s.floor.pointsPerWord ? s.floor.pointsPerWord : 10; }

  async function finish() {
    if (!s.session || s.finishing) return;
    s.finishing = true;
    cursor.visible = false;
    ui.hudHint.textContent = 'Menghitung hasil…';
    try {
      const data = await post('selesai', { sessionId: s.session });
      s.missed = data.words.filter((w) => !w.found).map((w) => new Set(w.cells.map(([r, c]) => r + ',' + c)));
      s.result = data;
      endLocal(true);
      draw();
      openResult();
    } catch (e) {
      toast(e.message);
      endLocal();
    }
  }
  // keepFloor: lantai hasil (kata terlewat berwarna) tetap tampil sampai jendela hasil ditutup
  function endLocal(keepFloor) {
    s.session = null; s.start = null; s.finishing = false; s.lastTileKey = ''; s.tileDoors.clear();
    cursor.visible = false;
    ui.hud.classList.add('hidden');
    ui.card.classList.add('hidden');
    document.body.classList.remove('lantai-on');
    if (sign && !sign.parent) scene.add(sign);
    if (!keepFloor) resetFloor();
  }
  function resetFloor() {
    s.foundCells.clear(); s.missed = [];
    setFloor(s.papan && s.papan.today ? s.papan.today : null);
  }

  let cardTimer;
  function showCard(word, text, points) {
    ui.cardWord.textContent = word;
    ui.cardText.textContent = text || '';
    ui.cardPoints.textContent = points;
    ui.card.classList.remove('hidden');
    clearTimeout(cardTimer);
    cardTimer = setTimeout(() => ui.card.classList.add('hidden'), 7000);
  }

  function renderHud() {
    if (!s.session) return;
    ui.hudCount.textContent = s.found.size + '/' + s.words.length + ' kata · ' + s.score + ' poin';
    ui.hudWords.textContent = '';
    s.words.forEach((w, i) => {
      const done = s.found.has(i);
      const chip = el('span', 'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-black tracking-wide ' + (done ? 'bg-success text-white line-through' : 'bg-white/10 text-white'), w);
      ui.hudWords.appendChild(chip);
    });
    ui.hudHint.textContent = s.start
      ? 'Huruf pertama: ' + s.floor.grid[s.start.r][s.start.c] + '. Berjalan ke huruf terakhir lalu tekan Tandai (E). Tandai kotak yang sama untuk batal.'
      : 'Berdiri di huruf pertama sebuah kata lalu tekan Tandai (E). Kata bisa mendatar, menurun, miring, atau terbalik.';
  }

  function update() {
    if (!s.session || s.finishing) return;
    const left = Math.max(0, (s.deadline - performance.now()) / 1000);
    const text = clock(Math.ceil(left));
    if (ui.hudTime.textContent !== text) {
      ui.hudTime.textContent = text;
      ui.hudTime.classList.toggle('text-accent', left <= 30);
    }
    if (left <= 0) { toast('Waktu habis!'); finish(); }
  }

  // ---------- Jendela papan & hasil ----------
  function openDialog(kind) {
    s.dialog = kind;
    ui.dialog.classList.remove('hidden');
    ui.close.focus({ preventScroll: true });
  }
  function closeDialog() {
    if (s.dialog === 'result') { s.result = null; if (!s.session) resetFloor(); }
    s.dialog = 'closed';
    ui.dialog.classList.add('hidden');
  }
  function renderMessage(text, isError) {
    ui.body.textContent = '';
    const p = el('p', 'py-6 text-center text-sm ' + (isError ? 'font-bold text-red-300' : 'text-white/70'));
    p.append(icon(isError ? 'bi-exclamation-triangle-fill mr-1' : 'bi-hourglass-split mr-1'), document.createTextNode(text));
    ui.body.appendChild(p);
    if (isError) {
      const again = el('button', 'w-full rounded-xl bg-white/10 hover:bg-white/20 px-4 py-2.5 text-sm font-bold', 'Kembali ke papan');
      again.type = 'button'; again.addEventListener('click', renderBoard);
      ui.body.appendChild(again);
    }
  }
  function themeButton(t, primary) {
    const b = el('button', primary
      ? 'w-full rounded-2xl bg-accent hover:bg-accent-hover px-4 py-3 font-black text-left flex items-center gap-3'
      : 'w-full rounded-xl bg-white/10 hover:bg-white/20 px-3 py-2.5 text-left flex items-center gap-3');
    b.type = 'button';
    b.append(icon(primary ? 'bi-play-fill text-xl' : 'bi-grid-3x3-gap text-highlight'));
    const box = el('span', 'flex-1 min-w-0');
    box.append(el('span', 'block truncate ' + (primary ? '' : 'font-bold text-sm'), primary ? 'Mulai: ' + t.theme : t.theme));
    box.append(el('span', 'block text-[11px] font-bold ' + (primary ? 'text-white/80' : 'text-white/60'), LEVEL_NAME[t.level || t.difficulty] + ' · ' + (t.words ? t.words.length : t.count) + ' kata'));
    b.append(box);
    b.addEventListener('click', () => start(primary ? 0 : t.id));
    return b;
  }
  function renderBoard() {
    ui.title.textContent = 'Lantai Huruf';
    ui.body.textContent = '';
    if (s.papanError) { renderMessage(s.papanError, false); const r = el('button', 'w-full rounded-xl bg-white/10 hover:bg-white/20 px-4 py-2.5 text-sm font-bold', 'Coba lagi'); r.type = 'button'; r.addEventListener('click', () => { renderMessage('Memuat papan…'); loadPapan(); }); ui.body.appendChild(r); return; }
    if (!s.papan) { renderMessage('Memuat papan…'); return; }
    const how = el('ol', 'space-y-1.5 text-sm text-white/85 list-decimal pl-5');
    ['Berdiri di huruf pertama sebuah kata di lantai, lalu tekan Tandai (E).',
      'Berjalan ke huruf terakhir kata itu, lalu tekan Tandai lagi.',
      'Kata bisa mendatar, menurun, miring, atau terbalik. Temukan semua sebelum waktu habis.'].forEach((t) => how.appendChild(el('li', '', t)));
    ui.body.appendChild(how);
    const today = s.papan.today;
    if (s.session) {
      ui.body.appendChild(el('p', 'mt-4 rounded-xl bg-white/10 px-3 py-2 text-sm font-bold', 'Permainan "' + s.theme + '" sedang berjalan.'));
      const stop = el('button', 'mt-2 w-full rounded-xl bg-accent hover:bg-accent-hover px-4 py-2.5 font-black', 'Akhiri dan lihat hasil');
      stop.type = 'button'; stop.addEventListener('click', () => { closeDialog(); finish(); });
      ui.body.appendChild(stop);
      return;
    }
    if (!today) { ui.body.appendChild(el('p', 'mt-4 text-sm text-white/70', 'Bank Word Search belum berisi tema. Lantai akan terisi setelah tim menambah tema.')); return; }
    const card = el('div', 'mt-4 rounded-2xl bg-white/10 p-3');
    card.append(el('p', 'text-[10px] font-black uppercase tracking-[0.2em] text-highlight', 'Tema hari ini'));
    card.append(el('p', 'font-heading font-extrabold text-lg leading-tight', today.theme));
    if (today.description) card.append(el('p', 'text-xs text-white/70', today.description));
    card.append(el('p', 'mt-1 text-xs font-bold text-white/80', LEVEL_NAME[today.level] + ' · ' + today.words.length + ' kata · ' + Math.round(today.timeLimit / 60) + ' menit · ' + today.pointsPerWord + ' poin per kata'));
    ui.body.appendChild(card);
    if (!loggedIn) {
      const a = el('a', 'mt-3 flex items-center justify-center gap-2 rounded-2xl bg-accent hover:bg-accent-hover px-4 py-3 font-black');
      a.href = '/?auth=masuk&kembali=%2Fkota';
      a.append(icon('bi-person-circle'), document.createTextNode('Masuk akun untuk bermain'));
      ui.body.appendChild(a);
      return;
    }
    const startBtn = themeButton(today, true); startBtn.classList.add('mt-3');
    ui.body.appendChild(startBtn);
    const others = s.papan.themes.filter((t) => t.id !== today.themeId);
    if (others.length) {
      ui.body.appendChild(el('p', 'mt-4 mb-2 text-[10px] font-black uppercase tracking-[0.2em] text-highlight', 'Atau pilih tema lain (lantai berganti hanya untukmu)'));
      const list = el('div', 'space-y-1.5');
      others.forEach((t) => list.appendChild(themeButton(t, false)));
      ui.body.appendChild(list);
    }
  }
  function openBoard() {
    renderBoard();
    openDialog('board');
  }
  function openResult() {
    const r = s.result;
    ui.title.textContent = 'Hasil Lantai Huruf';
    ui.body.textContent = '';
    const top = el('div', 'text-center');
    const starRow = el('div', 'text-3xl text-highlight space-x-1');
    for (let i = 1; i <= 3; i++) starRow.append(icon(i <= r.stars ? 'bi-star-fill' : 'bi-star'));
    top.append(starRow);
    top.append(el('p', 'mt-1 font-heading font-extrabold text-2xl', r.score + ' / ' + r.maxScore + ' poin'));
    const found = r.words.filter((w) => w.found).length;
    top.append(el('p', 'text-sm text-white/80', found + ' dari ' + r.words.length + ' kata ditemukan' + (r.timeBonus ? ' · bonus waktu +' + r.timeBonus : '')));
    top.append(el('p', 'mt-2 inline-flex items-center gap-1.5 rounded-full bg-highlight text-primary-dark px-3 py-1 text-sm font-black', '+' + r.xp + ' XP' + (r.bonusXp ? ' (bonus selesai +' + r.bonusXp + ')' : '')));
    if (r.newWords.length) top.append(el('p', 'mt-2 text-xs font-bold text-green-300', r.newWords.length + ' kata baru masuk Kamus Kata.'));
    ui.body.appendChild(top);
    const list = el('ul', 'mt-4 space-y-2');
    r.words.forEach((w) => {
      const li = el('li', 'rounded-xl px-3 py-2 ' + (w.found ? 'bg-success/20' : 'bg-accent/20'));
      const head = el('p', 'font-black tracking-wide text-sm');
      head.append(icon(w.found ? 'bi-check-circle-fill text-green-300 mr-1' : 'bi-x-circle-fill text-accent mr-1'), document.createTextNode(w.word));
      li.append(head, el('p', 'text-xs text-white/75', w.explanation));
      list.appendChild(li);
    });
    ui.body.appendChild(list);
    if (r.words.some((w) => !w.found)) ui.body.appendChild(el('p', 'mt-2 text-[11px] text-white/60', 'Kata yang terlewat ditandai oranye di lantai sampai jendela ini ditutup.'));
    const actions = el('div', 'mt-4 grid grid-cols-2 gap-2');
    const again = el('button', 'rounded-xl bg-accent hover:bg-accent-hover px-3 py-2.5 font-black text-sm', 'Main lagi');
    again.type = 'button'; again.addEventListener('click', () => { s.result = null; resetFloor(); openBoard(); });
    const kamus = el('a', 'rounded-xl bg-white/10 hover:bg-white/20 px-3 py-2.5 font-bold text-sm text-center');
    kamus.href = '/kota/kamus'; kamus.append(icon('bi-journal-bookmark-fill text-highlight mr-1'), document.createTextNode('Kamus Kata'));
    actions.append(again, kamus);
    ui.body.appendChild(actions);
    openDialog('result');
  }

  ui.close.addEventListener('click', closeDialog);
  ui.hudStop.addEventListener('click', () => { if (s.session && window.confirm('Akhiri permainan dan lihat hasil?')) finish(); });
  ui.card.addEventListener('click', () => ui.card.classList.add('hidden'));

  return {
    door, tileDoor, mark, openBoard, update, closeDialog,
    dialogOpen: () => s.dialog !== 'closed',
    // Untuk uji otomatis: keadaan permainan tanpa kunci jawaban
    debug: () => ({ floor: s.floor ? { theme: s.floor.theme, size: s.floor.gridSize, tile: s.tile } : null, session: !!s.session, start: s.start, found: s.found ? s.found.size : 0, dialog: s.dialog, cellCenter: (r, c) => s.floor ? cellCenter(r, c) : null, letterAt: (x, z) => { const c = cellAt(x, z); return c && s.floor ? { ...c, letter: s.floor.grid[c.r][c.c] } : null; } }),
  };
}
