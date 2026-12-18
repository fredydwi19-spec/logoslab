// Acara Mingguan di Logos World (tahap 36): sorot cahaya emas dan papan nama di gedung acara, tombol acara di
// bagian atas layar, dan panel berisi tema, sisa waktu, serta paket acara (centang = sudah diselesaikan).
// Data dari GET /api/kota/acara (dibuat Ketua Tim di dashboard). Semua teks dari server dipasang dengan textContent.
const NAMA_KOTA_YER = 'Yerusalem';

export function createAcara({ THREE, scene, label, heightAt, spots, mapKey, mapNames, loggedIn, waktuServer }) {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (id) => document.getElementById(id);
  const ui = { btn: $('kota-acara'), text: $('kota-acara-text'), panel: $('kota-acara-panel'), body: $('kota-acara-body'), close: $('kota-acara-close') };
  // Selisih jam perangkat dengan jam server, supaya hitung mundur sama untuk semua pemain
  const skew = waktuServer ? waktuServer.ms - Date.now() : 0;
  const s = { acara: null, beacons: [], open: false, at: 0 };

  const diPetaIni = (a) => (a.kota || null) === (mapKey === 'yerusalem' ? null : mapKey);
  const namaKota = (a) => (a.kota ? mapNames[a.kota] || a.kota : NAMA_KOTA_YER);
  const hrefKota = (a) => (a.kota ? '/kota/' + a.kota : '/kota');

  function sisaWaktu(ms) {
    const left = ms - (Date.now() + skew);
    if (left <= 0) return 'berakhir';
    const jam = Math.floor(left / 3600000);
    if (jam >= 48) return 'sisa ' + Math.floor(jam / 24) + ' hari';
    if (jam >= 1) return 'sisa ' + jam + ' jam';
    return 'sisa ' + Math.max(1, Math.floor(left / 60000)) + ' menit';
  }

  // ---------- Penanda di dunia 3D ----------
  let beamTex = null;
  function gradientTex() {
    if (beamTex) return beamTex;
    const cv = document.createElement('canvas'); cv.width = 4; cv.height = 128;
    const g = cv.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,1)');
    g.fillStyle = gr; g.fillRect(0, 0, 4, 128);
    beamTex = new THREE.CanvasTexture(cv);
    return beamTex;
  }
  function pasangPenanda(a) {
    const list = (spots[a.gedung] ? spots[a.gedung]() : []).filter(Boolean);
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xFFC107, alphaMap: gradientTex(), transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xFFC107, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const beamGeo = new THREE.CylinderGeometry(0.45, 0.45, 22, 16, 1, true);
    const ringGeo = new THREE.RingGeometry(1.1, 1.45, 40);
    list.forEach((door) => {
      const grp = new THREE.Group();
      const beam = new THREE.Mesh(beamGeo, beamMat); beam.position.y = 11; beam.renderOrder = 3;
      const ring = new THREE.Mesh(ringGeo, ringMat); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06;
      const sign = label(['ACARA MINGGUAN', a.nama], { bg: 'rgba(255,87,34,0.92)', sub: '#FFF3C4' });
      sign.scale.multiplyScalar(0.8); sign.position.y = 5.6;
      grp.add(beam, ring, sign);
      scene.add(grp);
      s.beacons.push({ grp, ring, sign, door, phase: Math.random() * 6 });
    });
    s.beamMat = beamMat; s.ringMat = ringMat;
  }

  // ---------- Tombol dan panel ----------
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function renderPanel() {
    const a = s.acara;
    if (!a || !ui.body) return;
    ui.body.replaceChildren();
    ui.body.append(el('p', 'text-[10px] font-black uppercase tracking-[0.2em] text-highlight', 'Acara Mingguan · ' + a.label));
    ui.body.append(el('h2', 'font-heading font-extrabold text-xl leading-tight mt-1', a.nama));
    ui.body.append(el('p', 'text-sm text-white/80', 'Tema: ' + a.tema));
    const info = el('p', 'mt-2 text-sm text-white/80');
    info.append(el('i', 'bi bi-geo-alt-fill text-highlight'), document.createTextNode(' ' + a.tempat + ' · '), el('b', 'text-white', sisaWaktu(a.selesaiMs)));
    ui.body.append(info);
    if (!diPetaIni(a)) {
      const go = el('a', 'mt-3 inline-flex items-center gap-1.5 rounded-xl bg-accent hover:bg-accent-hover px-3 py-2 text-sm font-bold', 'Pergi ke Kota ' + namaKota(a));
      go.href = hrefKota(a); go.prepend(el('i', 'bi bi-signpost-2-fill'), document.createTextNode(' '));
      ui.body.append(go);
    } else {
      ui.body.append(el('p', 'mt-2 text-xs text-white/60', 'Ikuti sorot cahaya emas di kota ini untuk menemukan gedung acara.'));
    }
    ui.body.append(el('p', 'mt-4 text-[10px] font-black uppercase tracking-widest text-white/60', 'Paket acara · +' + a.bonusXp + ' XP per paket'));
    const ul = el('ul', 'mt-2 space-y-1.5');
    a.paket.forEach((p) => {
      const li = el('li', 'flex items-start gap-2 rounded-xl bg-white/10 px-3 py-2 text-sm');
      li.append(el('i', 'bi ' + (p.selesai ? 'bi-check-circle-fill text-success' : 'bi-circle text-white/50') + ' mt-0.5'));
      const t = el('span', 'flex-1'); t.append(el('b', '', p.judul), el('br'), el('span', 'text-xs text-white/60', p.selesai ? 'Selesai' : 'Jawab benar ' + p.target + ' soal dari paket ini'));
      li.append(t); ul.append(li);
    });
    ui.body.append(ul);
    const done = a.paket.filter((p) => p.selesai).length;
    ui.body.append(el('p', 'mt-3 text-xs text-white/70', loggedIn
      ? (done === a.paket.length ? 'Semua paket selesai. Lencana acara sudah masuk Koleksi Lencana di dashboard-mu.' : 'Selesaikan semua paket untuk mendapat lencana acara.')
      : 'Masuk akun agar kemajuan, bonus XP, dan lencana acara tercatat.'));
  }
  function renderButton() {
    const a = s.acara;
    if (!ui.btn) return;
    ui.btn.classList.toggle('hidden', !a);
    if (!a) return;
    const done = a.paket.filter((p) => p.selesai).length;
    ui.text.textContent = a.nama + ' · ' + (loggedIn ? done + '/' + a.paket.length + ' · ' : '') + sisaWaktu(a.selesaiMs);
  }
  function openPanel() { if (!s.acara) return; s.open = true; renderPanel(); ui.panel.classList.remove('hidden'); ui.btn.setAttribute('aria-expanded', 'true'); ui.close.focus(); muat(); }
  function closePanel() { if (!s.open) return; s.open = false; ui.panel.classList.add('hidden'); ui.btn.setAttribute('aria-expanded', 'false'); }
  if (ui.btn) {
    ui.btn.addEventListener('click', () => (s.open ? closePanel() : openPanel()));
    ui.close.addEventListener('click', closePanel);
    ui.panel.addEventListener('click', (e) => { if (e.target === ui.panel) closePanel(); });
    ui.panel.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') { closePanel(); ui.btn.focus(); } });
  }

  // ---------- Data ----------
  let loading = false;
  async function muat() {
    if (loading) return;
    loading = true;
    try {
      const res = await fetch('/api/kota/acara', { credentials: 'same-origin' });
      const json = res.ok ? await res.json() : null;
      const a = json && json.acara ? json.acara : null;
      const baru = a && (!s.acara || s.acara.nama !== a.nama);
      const sebelum = s.acara ? s.acara.paket.filter((p) => p.selesai).length : 0;
      s.acara = a;
      if (baru && diPetaIni(a) && !s.beacons.length) pasangPenanda(a);
      renderButton();
      if (s.open) renderPanel();
      return a && sebelum < a.paket.filter((p) => p.selesai).length && !baru;
    } catch {
      // Gagal memuat: tombol acara tetap tersembunyi, permainan berjalan seperti biasa
    } finally { loading = false; }
  }
  muat();
  // Kemajuan diperbarui berkala selama tab terlihat (setelah pemain bermain di gedung acara)
  setInterval(() => { if (!document.hidden) muat(); }, 45000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) muat(); });

  return {
    update(t) {
      if (!s.beacons.length) return;
      const pulse = reduceMotion ? 0.5 : 0.5 + 0.5 * Math.sin(t * 2.2);
      s.ringMat.opacity = 0.35 + 0.35 * pulse;
      s.beamMat.opacity = 0.2 + 0.1 * pulse;
      s.beacons.forEach((b) => {
        const gy = heightAt(b.door.x, b.door.z);
        b.grp.position.set(b.door.x, gy, b.door.z);
        b.sign.position.y = 5.6 + (reduceMotion ? 0 : Math.sin(t * 1.6 + b.phase) * 0.18);
        if (!reduceMotion) b.ring.scale.setScalar(1 + 0.12 * pulse);
      });
    },
    /** Titik gedung acara untuk peta (x, z). */
    points: () => s.beacons.map((b) => [b.door.x, b.door.z]),
    isOpen: () => s.open,
    close: closePanel,
    refresh: muat,
    debug: () => ({ acara: s.acara, beacons: s.beacons.length, open: s.open, text: ui.text ? ui.text.textContent : null }),
  };
}
