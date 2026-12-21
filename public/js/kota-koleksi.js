// Koleksi Gulungan di Logos World (tahap 38): potongan gulungan perkamen yang melayang dan berkilau di dekat
// patokan (data di kota-koleksi-data.js). Pemain login mengambilnya dengan mendekat; server mencatat dan memberi
// XP saat satu gulungan lengkap. Panel Koleksi menampilkan ayat yang sudah terkumpul dan petunjuk potongan lain.
// Semua teks dipasang dengan textContent.
import { KOLEKSI, SEMUA_POTONGAN } from './kota-koleksi-data.js?v=1';

const JARAK_AMBIL = 1.9;

export function createKoleksi({ THREE, scene, heightAt, bebas, mapKey, loggedIn, toast }) {
  const $ = (id) => document.getElementById(id);
  const ui = { btn: $('kota-koleksi-open'), badge: $('kota-koleksi-badge'), panel: $('kota-koleksi'), body: $('kota-koleksi-body'), close: $('kota-koleksi-close') };
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const s = { diambil: new Set(), loaded: !loggedIn, open: false, sibuk: false, tamuDiberitahu: false, fokus: null };

  // ---------- Letak potongan: titik bebas pertama di sekitar patokan (selalu sama untuk semua pemain) ----------
  const hash = (t) => { let h = 7; for (const c of t) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  const dipakai = [];
  function cariTempat(p) {
    const a0 = (hash(p.kunci) % 360) * Math.PI / 180;
    for (let d = p.r + 1; d < p.r + 30; d += 1.5) {
      for (let i = 0; i < 16; i++) {
        const a = a0 + i * Math.PI / 8;
        const x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
        if (bebas(x, z, 1.2) && !dipakai.some(([px, pz]) => Math.hypot(px - x, pz - z) < 6)) { dipakai.push([x, z]); return [x, z]; }
      }
    }
    return null;
  }

  // ---------- Bentuk gulungan: perkamen tergulung dengan dua gagang kayu dan kilau Highlight ----------
  const perkamen = new THREE.MeshStandardMaterial({ color: 0xE9DAB0, roughness: 0.85, emissive: 0x6B5320, emissiveIntensity: 0.35 });
  const kayu = new THREE.MeshStandardMaterial({ color: 0x5A3A1E, roughness: 0.7 });
  const pita = new THREE.MeshStandardMaterial({ color: 0xFF5722, roughness: 0.6 });
  const gulungGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.62, 18);
  const gagangGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.92, 8);
  const pitaGeo = new THREE.TorusGeometry(0.135, 0.022, 6, 18);
  const kilauTex = (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,214,90,0.9)'); gr.addColorStop(0.4, 'rgba(255,193,7,0.35)'); gr.addColorStop(1, 'rgba(255,193,7,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(cv);
  })();
  const kilauMat = new THREE.SpriteMaterial({ map: kilauTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });

  const items = [];
  SEMUA_POTONGAN.filter((p) => p.peta === mapKey).forEach((p) => {
    const tempat = cariTempat(p);
    if (!tempat) return;
    const [x, z] = tempat;
    const grp = new THREE.Group();
    const gulung = new THREE.Group();
    const badan = new THREE.Mesh(gulungGeo, perkamen); badan.rotation.z = Math.PI / 2;
    const gagang = new THREE.Mesh(gagangGeo, kayu); gagang.rotation.z = Math.PI / 2;
    const ikat = new THREE.Mesh(pitaGeo, pita); ikat.rotation.y = Math.PI / 2;
    gulung.add(badan, gagang, ikat);
    const kilau = new THREE.Sprite(kilauMat); kilau.scale.set(2.6, 2.6, 1);
    gulung.scale.setScalar(1.7);
    grp.add(gulung, kilau);
    grp.position.set(x, heightAt(x, z) + 1.3, z);
    grp.visible = false;
    scene.add(grp);
    items.push({ p, x, z, grp, gulung, fase: hash(p.kunci) % 7 });
  });

  // ---------- Tombol dan panel ----------
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  function renderButton() {
    if (!ui.badge) return;
    const sisa = s.loaded ? items.filter((it) => !s.diambil.has(it.p.kunci)).length : 0;
    ui.badge.textContent = String(sisa);
    ui.badge.classList.toggle('hidden', !sisa);
    ui.btn.setAttribute('aria-label', 'Koleksi Gulungan' + (sisa ? ` (${sisa} potongan di kota ini)` : ''));
  }
  function renderPanel() {
    if (!ui.body) return;
    ui.body.replaceChildren();
    const lengkap = KOLEKSI.filter((g) => g.potongan.every((p) => s.diambil.has(p.kunci))).length;
    ui.body.append(el('p', 'text-xs text-white/70', `${s.diambil.size}/${SEMUA_POTONGAN.length} potongan · ${lengkap}/${KOLEKSI.length} gulungan lengkap · +50 XP setiap gulungan lengkap`));
    if (!loggedIn) ui.body.append(el('p', 'mt-2 rounded-xl bg-white/10 px-3 py-2 text-xs text-highlight', 'Masuk akun agar potongan yang kamu temukan tersimpan.'));
    KOLEKSI.forEach((g) => {
      const n = g.potongan.filter((p) => s.diambil.has(p.kunci)).length, penuh = n === g.potongan.length;
      const card = el('article', 'mt-3 rounded-2xl p-3 ' + (penuh ? 'bg-highlight/15 border border-highlight/40' : 'bg-white/10'));
      card.dataset.gulungan = g.kunci;
      const head = el('div', 'flex items-center gap-2');
      head.append(el('i', 'bi ' + (penuh ? 'bi-journal-check text-highlight' : 'bi-journal-bookmark text-white/60')), el('b', 'flex-1 text-sm', g.judul), el('span', 'text-[11px] font-bold ' + (penuh ? 'text-highlight' : 'text-white/60'), penuh ? g.rujukan : `${n}/${g.potongan.length}`));
      card.append(head);
      const ayat = el('p', 'mt-2 text-sm leading-relaxed');
      g.potongan.forEach((p, i) => {
        if (i) ayat.append(document.createTextNode(' '));
        ayat.append(s.diambil.has(p.kunci) ? el('span', penuh ? 'text-white font-semibold' : 'text-white', p.teks) : el('span', 'inline-block rounded bg-white/10 px-2 text-white/40', '· · ·'));
      });
      card.append(ayat);
      const sisa = g.potongan.filter((p) => !s.diambil.has(p.kunci));
      if (sisa.length) {
        const ul = el('ul', 'mt-2 space-y-0.5');
        sisa.forEach((p) => { const li = el('li', 'text-[11px] text-white/60'); li.append(el('i', 'bi bi-geo-alt text-highlight'), document.createTextNode(' ' + p.petunjuk)); ul.append(li); });
        card.append(ul);
      }
      ui.body.append(card);
    });
    if (s.fokus) { const c = ui.body.querySelector(`[data-gulungan="${s.fokus}"]`); if (c) requestAnimationFrame(() => c.scrollIntoView({ block: 'center' })); s.fokus = null; }
  }
  function openPanel() { s.open = true; renderPanel(); ui.panel.classList.remove('hidden'); ui.btn.setAttribute('aria-expanded', 'true'); ui.close.focus(); }
  function closePanel() { if (!s.open) return; s.open = false; ui.panel.classList.add('hidden'); ui.btn.setAttribute('aria-expanded', 'false'); }
  if (ui.btn) {
    ui.btn.addEventListener('click', () => (s.open ? closePanel() : openPanel()));
    ui.close.addEventListener('click', closePanel);
    ui.panel.addEventListener('click', (e) => { if (e.target === ui.panel) closePanel(); });
    ui.panel.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') { closePanel(); ui.btn.focus(); } });
  }
  function sync() { items.forEach((it) => { it.grp.visible = s.loaded && !s.diambil.has(it.p.kunci); }); renderButton(); if (s.open) renderPanel(); }

  // ---------- Data ----------
  async function muat() {
    if (!loggedIn) { sync(); return; }
    try {
      const res = await fetch('/api/kota/koleksi', { credentials: 'same-origin' });
      const json = res.ok ? await res.json() : null;
      if (json && json.success) { s.diambil = new Set(json.diambil); s.loaded = true; }
    } catch { /* gagal memuat: potongan tidak tampil, permainan tetap berjalan */ }
    sync();
  }
  async function ambil(it) {
    s.sibuk = true;
    try {
      const res = await fetch('/api/kota/koleksi/ambil', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kunci: it.p.kunci }) });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json || !json.success) return;
      s.diambil = new Set(json.diambil);
      const g = KOLEKSI.find((x) => x.potongan.some((p) => p.kunci === it.p.kunci));
      const n = g.potongan.filter((p) => s.diambil.has(p.kunci)).length;
      if (json.gulunganLengkap) {
        toast(`Gulungan "${g.judul}" lengkap! +${json.xp} XP`, 4200);
        sync();
        s.fokus = g.kunci;
        if (s.open) renderPanel(); else openPanel();
        return;
      }
      if (json.baru) toast(`Potongan gulungan "${g.judul}" (${n}/${g.potongan.length}): ${it.p.teks}`, 4600);
      sync();
    } catch { /* coba lagi saat pemain mendekat lagi */ } finally {
      setTimeout(() => { s.sibuk = false; }, 900);
    }
  }
  muat();

  return {
    update(t, pos) {
      for (const it of items) {
        if (!it.grp.visible && s.loaded) continue;
        if (it.grp.visible && !reduceMotion) {
          it.gulung.rotation.y = t * 1.2 + it.fase;
          it.grp.position.y = heightAt(it.x, it.z) + 1.3 + Math.sin(t * 2 + it.fase) * 0.12;
        }
        if (Math.hypot(pos.x - it.x, pos.z - it.z) > JARAK_AMBIL) continue;
        if (!loggedIn) {
          if (!s.tamuDiberitahu) { s.tamuDiberitahu = true; toast('Ini potongan gulungan. Masuk akun untuk mengumpulkannya.', 3600); }
          continue;
        }
        if (s.loaded && !s.sibuk && !s.diambil.has(it.p.kunci)) ambil(it);
      }
    },
    isOpen: () => s.open,
    close: closePanel,
    debug: () => ({ items: items.map((it) => ({ kunci: it.p.kunci, x: +it.x.toFixed(1), z: +it.z.toFixed(1), visible: it.grp.visible })), diambil: [...s.diambil], open: s.open, loaded: s.loaded }),
  };
}
