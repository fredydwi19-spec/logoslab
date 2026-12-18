// Arena Duel di Pasar Kota: seorang penantang mengajak pemain beradu Quiz satu lawan satu.
// Penantang memilih tema (Paket Soal Quiz terbit) atau tingkat soal Bank, menjawab 10 soal (20 detik per soal),
// lalu membagikan tautan /duel/<id> (dialihkan ke /kota?duel=<id>). Lawan menjawab soal yang sama di jendela ini.
// Pemenang: benar terbanyak, lalu waktu tersingkat; pemenang +100 XP. Kunci jawaban dan waktu dicek di server
// (src/routes/quizDuels.ts). Semua teks dari server dipasang dengan textContent.
import { paketPicker, sumberLine } from './kota-paket.js?v=2';

const API = '/api/duels/';
const $ = (id) => document.getElementById(id);
const LETTERS = ['A', 'B', 'C', 'D'];
const TINGKAT = [['MUDAH', 'Mudah'], ['SEDANG', 'Sedang'], ['SULIT', 'Sulit'], ['BONUS', 'Bonus']];

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined && text !== null) e.textContent = text;
  return e;
}
const icon = (name) => el('i', 'bi ' + name);
function button(cls, text, onClick, ic) {
  const b = el('button', cls); b.type = 'button';
  if (ic) b.append(icon(ic + ' mr-1'));
  b.append(document.createTextNode(text));
  b.addEventListener('click', onClick);
  return b;
}
async function call(path, body) {
  const res = await fetch(API + path, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Gagal terhubung ke server. Coba lagi.');
  return data;
}
const fmtTime = (sec) => (sec >= 60 ? Math.floor(sec / 60) + ' mnt ' : '') + (sec % 60) + ' dtk';
const duelUrl = (id) => location.origin + '/duel/' + id;

export function createDuelArena({ THREE, scene, makePerson, addStander, colliders, label, heightAt, loggedIn, toast, x, z, look }) {
  // Penantang berdiri menghadap selatan (ke arah pemain datang), dengan papan "Arena Duel" di atasnya
  const host = makePerson({ model: 'pria', tunic: look.tunic, sash: look.sash, headCloth: look.headCloth, skin: look.skin, name: 'Penantang' });
  addStander(host, x, z, 0);
  colliders.push({ x, z, r: 0.55 });
  const sign = label(['ARENA DUEL', 'Quiz 1 lawan 1'], { bg: 'rgba(255,87,34,0.92)', sub: '#FFF7ED' });
  sign.position.set(x, heightAt(x, z) + 3.3, z); sign.scale.multiplyScalar(0.6);
  scene.add(sign);
  const place = { kind: 'DUEL', title: 'Arena Duel' };
  const door = { x, z: z + 1.2, yaw: 0, place, region: 'Pasar Kota', inner: true };

  const ui = { dialog: $('kota-duel'), body: $('kota-duel-body'), title: $('kota-duel-title'), sub: $('kota-duel-sub'), close: $('kota-duel-close') };
  const s = { dialog: 'closed', quiz: null, timer: 0, busy: false, pilihan: null, duelId: null };

  function stopTimer() { clearInterval(s.timer); s.timer = 0; }
  function hide() { stopTimer(); s.dialog = 'closed'; s.quiz = null; ui.dialog.classList.add('hidden'); }
  function closeDialog() {
    if (s.dialog === 'closed') return;
    if (s.quiz && !s.quiz.done && !window.confirm('Duel belum selesai. Kalau ditutup sekarang, jawabanmu tidak tersimpan. Tutup?')) return;
    hide();
  }
  function setHead(title, sub) { ui.title.textContent = title; ui.sub.textContent = sub; ui.body.textContent = ''; }
  function loading(text) { ui.body.textContent = ''; ui.body.appendChild(el('p', 'py-6 text-center text-sm text-white/70', text)); }
  function errorBox(message, back) {
    ui.body.textContent = '';
    ui.body.appendChild(el('p', 'py-4 text-center text-sm font-bold text-red-300', message));
    ui.body.appendChild(button('w-full rounded-xl bg-white/10 hover:bg-white/20 px-4 py-2.5 text-sm font-bold', 'Kembali', back || renderStart));
  }
  function loginBox(text, kembali) {
    ui.body.appendChild(el('p', 'text-sm text-white/85', text));
    const a = el('a', 'mt-4 flex items-center justify-center gap-2 rounded-2xl bg-accent hover:bg-accent-hover px-4 py-3 font-black');
    a.href = '/?auth=masuk&kembali=' + encodeURIComponent(kembali);
    a.append(icon('bi-person-circle'), document.createTextNode('Masuk akun untuk berduel'));
    ui.body.appendChild(a);
  }

  // ---------- Layar awal: buat tantangan ----------
  function renderStart() {
    s.dialog = 'start'; s.quiz = null; s.duelId = null;
    setHead('Arena Duel', 'Pasar Kota · Amsal 27:17');
    ui.body.appendChild(el('p', 'text-sm text-white/90 italic', '"Besi menajamkan besi, orang menajamkan sesamanya. Pilih tema, jawab soalku, lalu tantang temanmu menjawab soal yang sama!"'));
    if (!loggedIn) { loginBox('Masuk akun supaya hasil duelmu tersimpan dan bisa dibagikan.', '/kota?duel=baru'); return; }
    const rules = el('ul', 'mt-3 grid grid-cols-3 gap-2 text-center');
    [['bi-question-circle-fill', '10 soal Quiz'], ['bi-stopwatch-fill', '20 detik / soal'], ['bi-trophy-fill', 'Menang +100 XP']].forEach(([ic, t]) => {
      const li = el('li', 'rounded-xl bg-white/10 px-2 py-2 text-[11px] font-bold');
      li.append(icon(ic + ' block text-highlight text-base'), document.createTextNode(t));
      rules.append(li);
    });
    ui.body.appendChild(rules);
    ui.body.appendChild(el('p', 'mt-2 text-[11px] text-white/60', 'Pemenang: jawaban benar terbanyak. Kalau sama, yang menjawab lebih cepat menang.'));
    paketPicker(ui.body, { bentuk: 'quiz', gedung: 'arena-duel', title: 'Tantang dengan tema', note: 'Soal dari satu paket tema susunan tim (paling banyak 10).', onPick: (p) => start({ paketId: p.paketId }) });
    const head = el('p', 'mt-4 mb-1 text-[10px] font-black uppercase tracking-[0.2em] text-highlight');
    head.append(icon('bi-shuffle mr-1'), document.createTextNode('Atau soal acak dari Bank'));
    ui.body.appendChild(head);
    const grid = el('div', 'grid grid-cols-4 gap-2');
    TINGKAT.forEach(([key, name]) => grid.append(button('rounded-xl bg-white/10 hover:bg-white/20 px-2 py-2.5 text-sm font-black', name, () => start({ tingkat: key }))));
    ui.body.appendChild(grid);
    const more = el('a', 'mt-4 flex items-center justify-center gap-1.5 text-xs font-bold text-white/70 hover:text-white');
    more.href = '/dashboard/duels';
    more.append(icon('bi-clock-history'), document.createTextNode('Lihat riwayat duelmu'));
    ui.body.appendChild(more);
  }

  // ---------- Tautan tantangan dari teman ----------
  async function renderInvite(id) {
    s.dialog = 'invite'; s.duelId = id;
    setHead('Tantangan Duel', 'Arena Duel · Pasar Kota');
    if (!loggedIn) { loginBox('Seorang teman menantangmu berduel Quiz! Masuk akun dulu untuk menerima tantangannya.', '/kota?duel=' + id); return; }
    loading('Membaca tantangan…');
    let d;
    try { d = (await call(id)).data; } catch (e) { errorBox(e.message); return; }
    if (s.dialog !== 'invite') return;
    ui.body.textContent = '';
    const card = el('div', 'rounded-2xl bg-white/10 p-4 text-center');
    card.append(el('p', 'text-[10px] font-black uppercase tracking-[0.2em] text-highlight', d.mine ? 'Tantanganmu' : 'Penantang'),
      el('p', 'mt-1 font-heading font-extrabold text-xl', d.challenger.name), el('p', 'mt-1 text-sm text-white/80', d.title + ' · ' + d.total + ' soal'));
    ui.body.appendChild(card);
    if (d.status === 'COMPLETED') { scoreBoard(d); ui.body.appendChild(button('mt-4 w-full rounded-xl bg-accent hover:bg-accent-hover px-4 py-3 font-black', 'Buat tantangan sendiri', renderStart, 'bi-lightning-charge-fill')); return; }
    if (d.mine) {
      ui.body.appendChild(el('p', 'mt-3 text-sm text-white/80 text-center', 'Belum ada lawan. Bagikan tautannya kepada temanmu.'));
      shareBox(d.id);
      ui.body.appendChild(button('mt-3 w-full rounded-xl bg-white/10 hover:bg-white/20 px-4 py-2.5 text-sm font-bold', 'Buat tantangan lain', renderStart));
      return;
    }
    ui.body.appendChild(el('p', 'mt-3 text-sm text-white/80 text-center', d.challenger.name + ' sudah menjawab. Jawab ' + d.total + ' soal yang sama; hasil kalian dibandingkan setelah kamu selesai.'));
    ui.body.appendChild(button('mt-4 w-full rounded-2xl bg-accent hover:bg-accent-hover px-4 py-3 font-black', 'Terima tantangan', () => start({ duelId: d.id }), 'bi-lightning-charge-fill'));
  }

  function shareBox(id) {
    const box = el('div', 'mt-3 rounded-2xl bg-white p-3 text-primary');
    box.append(el('p', 'text-[10px] font-black uppercase tracking-widest text-primary/60', 'Tautan tantangan'), el('p', 'mt-1 text-xs font-bold break-all select-all', duelUrl(id)));
    const row = el('div', 'mt-2 grid grid-cols-2 gap-2');
    const copy = button('rounded-xl bg-primary text-white px-3 py-2 text-xs font-black', 'Salin tautan', () => {
      const done = () => { copy.lastChild.textContent = 'Tersalin'; setTimeout(() => { copy.lastChild.textContent = 'Salin tautan'; }, 2000); };
      if (navigator.clipboard) navigator.clipboard.writeText(duelUrl(id)).then(done).catch(() => window.prompt('Salin tautan ini:', duelUrl(id)));
      else window.prompt('Salin tautan ini:', duelUrl(id));
    }, 'bi-link-45deg');
    const share = button('rounded-xl bg-accent text-white px-3 py-2 text-xs font-black', 'Bagikan', () => {
      if (navigator.share) navigator.share({ title: 'Arena Duel Logos Lab', text: 'Aku menantangmu berduel Quiz di Logos World!', url: duelUrl(id) }).catch(() => {});
      else copy.click();
    }, 'bi-share-fill');
    row.append(copy, share);
    box.append(row);
    ui.body.appendChild(box);
  }

  function scoreBoard(d) {
    const grid = el('div', 'mt-3 grid grid-cols-2 gap-2');
    [[d.challenger, d.winner === 'challenger'], [d.opponent, d.winner === 'opponent']].forEach(([p, won]) => {
      const c = el('div', 'rounded-2xl px-3 py-3 text-center ' + (won ? 'bg-highlight text-primary-dark' : 'bg-white/10'));
      if (won) c.append(icon('bi-trophy-fill text-lg block'));
      c.append(el('p', 'font-bold text-sm truncate', p ? p.name : '-'), el('p', 'font-heading font-extrabold text-2xl', p ? p.correct + '/' + d.total : '-'),
        el('p', 'text-[11px] ' + (won ? 'text-primary-dark/70' : 'text-white/60'), p ? fmtTime(p.timeSec) : ''));
      grid.append(c);
    });
    ui.body.appendChild(grid);
    if (!d.winner) ui.body.appendChild(el('p', 'mt-2 text-center text-sm font-bold text-white/80', 'Hasilnya seri.'));
  }

  // ---------- Menjawab soal (sama seperti Penjaga Gerbang) ----------
  async function start(body) {
    if (s.busy) return;
    s.busy = true;
    loading('Penantang menyiapkan soal…');
    try {
      const data = await call('mulai', body);
      s.quiz = { id: data.sessionId, title: data.title, role: data.role, results: [], done: false };
      s.dialog = 'quiz';
      renderQuestion(data.question);
    } catch (e) { errorBox(e.message, body.duelId ? () => renderInvite(body.duelId) : renderStart); }
    finally { s.busy = false; }
  }
  async function nextQuestion() {
    if (s.busy) return;
    s.busy = true;
    try { renderQuestion((await call('soal', { sessionId: s.quiz.id })).question); }
    catch (e) { errorBox(e.message); } finally { s.busy = false; }
  }
  function renderQuestion(q) {
    stopTimer();
    const quiz = s.quiz;
    quiz.number = q.number; quiz.answered = false;
    setHead('Duel · soal ' + q.number + ' dari ' + q.total, quiz.title);
    const dots = el('div', 'flex items-center gap-1');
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
      buttons[L] = b; list.append(b);
    });
    ui.body.appendChild(list);
    const feedback = el('div', 'mt-3');
    ui.body.appendChild(feedback);
    quiz.view = { buttons, feedback };
    const deadline = Date.now() + q.timeLeft * 1000;
    const tick = () => {
      const left = Math.max(0, (deadline - Date.now()) / 1000);
      fill.style.width = (left / q.timeLimit) * 100 + '%';
      fill.classList.toggle('bg-accent', left <= 5); fill.classList.toggle('bg-highlight', left > 5);
      secs.textContent = Math.ceil(left) + ' dtk';
      if (left <= 0) { stopTimer(); answer(''); }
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
      const data = await call('jawab', { sessionId: quiz.id, nomor: quiz.number, jawaban: letter });
      quiz.results.push(data.correct);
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
      let btn;
      if (data.done) {
        quiz.done = true;
        btn = button('mt-3 w-full rounded-2xl bg-accent hover:bg-accent-hover px-4 py-3 font-black', 'Lihat hasil', () => renderResult(data.result));
      } else btn = button('mt-3 w-full rounded-2xl bg-accent hover:bg-accent-hover px-4 py-3 font-black', 'Soal berikutnya', nextQuestion);
      v.feedback.append(btn);
      btn.focus({ preventScroll: true });
    } catch (e) { errorBox(e.message); } finally { s.busy = false; }
  }

  function renderResult(r) {
    s.dialog = 'result'; s.quiz = null;
    if (r.role === 'penantang') {
      setHead('Tantangan siap!', 'Arena Duel');
      const top = el('div', 'text-center');
      const big = el('p', 'text-5xl text-highlight'); big.append(icon('bi-lightning-charge-fill'));
      top.append(big, el('p', 'mt-1 font-heading font-extrabold text-2xl', r.correct + ' dari ' + r.total + ' benar'), el('p', 'text-sm text-white/80', 'Waktu menjawab: ' + fmtTime(r.timeSec)));
      top.append(el('p', 'mt-2 text-xs text-white/70', 'Bagikan tautan di bawah. Temanmu akan menjawab soal yang sama di Logos World; hasilnya muncul di riwayat duelmu.'));
      ui.body.appendChild(top);
      shareBox(r.duelId);
      ui.body.appendChild(button('mt-3 w-full rounded-xl bg-white/10 hover:bg-white/20 px-4 py-2.5 text-sm font-bold', 'Buat tantangan lain', renderStart));
      return;
    }
    const d = r.duel;
    const won = d.winner === 'opponent', draw = !d.winner;
    setHead(won ? 'Kamu menang!' : draw ? 'Seri!' : 'Belum menang', d.title);
    const top = el('div', 'text-center');
    const big = el('p', 'text-5xl ' + (won ? 'text-highlight' : 'text-white/50')); big.append(icon(won ? 'bi-trophy-fill' : draw ? 'bi-hand-thumbs-up-fill' : 'bi-emoji-smile'));
    top.append(big);
    if (r.xp > 0) top.append(el('p', 'mt-2 inline-flex items-center gap-1.5 rounded-full bg-highlight text-primary-dark px-3 py-1 text-sm font-black', '+' + r.xp + ' XP'));
    ui.body.appendChild(top);
    scoreBoard(d);
    if (won) toast('Kamu memenangkan duel melawan ' + d.challenger.name + '!');
    ui.body.appendChild(button('mt-4 w-full rounded-xl bg-accent hover:bg-accent-hover px-4 py-3 font-black', 'Tantang balik', renderStart, 'bi-lightning-charge-fill'));
  }

  ui.close.addEventListener('click', closeDialog);

  function open(duelId) {
    ui.dialog.classList.remove('hidden');
    if (duelId) renderInvite(duelId); else renderStart();
  }

  return {
    door, open, closeDialog,
    dialogOpen: () => s.dialog !== 'closed',
    debug: () => ({ dialog: s.dialog, duelId: s.duelId, quiz: s.quiz ? { number: s.quiz.number, results: s.quiz.results, answered: s.quiz.answered, role: s.quiz.role } : null, door: { x: +door.x.toFixed(1), z: +door.z.toFixed(1) } }),
  };
}
