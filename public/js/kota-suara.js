// Suara suasana Logos World, dibuat langsung oleh browser (Web Audio), tanpa berkas suara:
// hujan (desis tersaring), angin (gemuruh rendah yang naik-turun), guntur (dentum rendah setelah kilat, tertunda
// sesuai jarak), kicau burung (siang cerah), dan jangkrik (malam). Saat di bawah atap, hujan terdengar teredam.
// Suara baru mulai setelah pemain menyentuh/mengklik halaman (aturan browser). Bisa dimatikan; pilihan disimpan
// di localStorage 'kota-suara'. Suara berhenti saat tab tidak dilihat.

const STORE = 'kota-suara';

export function createSuara() {
  let on = localStorage.getItem(STORE) !== 'mati';
  let ctx = null, master = null, nodes = null;
  const listeners = [];
  let birdT = 2, cricketT = 1, keadaan = null;

  function noiseBuffer(c, seconds, brown) {
    const buf = c.createBuffer(1, c.sampleRate * seconds, c.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
    }
    return buf;
  }
  function loop(c, buf) { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); return s; }

  function start() {
    if (ctx || !on) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.7; master.connect(ctx.destination);
    const white = noiseBuffer(ctx, 2, false), brown = noiseBuffer(ctx, 4, true);
    // Hujan
    const rainHp = ctx.createBiquadFilter(); rainHp.type = 'highpass'; rainHp.frequency.value = 500;
    const rainLp = ctx.createBiquadFilter(); rainLp.type = 'lowpass'; rainLp.frequency.value = 5000;
    const rainGain = ctx.createGain(); rainGain.gain.value = 0;
    loop(ctx, white).connect(rainHp); rainHp.connect(rainLp); rainLp.connect(rainGain); rainGain.connect(master);
    // Angin: derau cokelat tersaring, frekuensinya diayun pelan
    const windLp = ctx.createBiquadFilter(); windLp.type = 'lowpass'; windLp.frequency.value = 400; windLp.Q.value = 1.5;
    const windGain = ctx.createGain(); windGain.gain.value = 0;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.13;
    const lfoAmt = ctx.createGain(); lfoAmt.gain.value = 220;
    lfo.connect(lfoAmt); lfoAmt.connect(windLp.frequency); lfo.start();
    loop(ctx, brown).connect(windLp); windLp.connect(windGain); windGain.connect(master);
    nodes = { rainGain, rainLp, windGain, white, brown };
  }
  // Browser hanya mengizinkan suara setelah ada sentuhan/klik/tombol
  const unlock = () => { start(); if (ctx && ctx.state === 'suspended' && on) ctx.resume(); };
  ['pointerdown', 'keydown', 'touchstart'].forEach((ev) => window.addEventListener(ev, unlock, { passive: true }));
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend(); else if (on) ctx.resume();
  });

  function set(v) {
    on = !!v;
    localStorage.setItem(STORE, on ? 'nyala' : 'mati');
    if (on) { start(); if (ctx) ctx.resume(); } else if (ctx) ctx.suspend();
    listeners.forEach((fn) => fn(on));
  }

  const ramp = (param, v) => param.setTargetAtTime(v, ctx.currentTime, 0.6);

  /** Guntur: dentum rendah, tertunda sesuai jarak kilat (meter). */
  function guntur(jarak) {
    if (!ctx || !on || ctx.state !== 'running') return;
    const delay = Math.min(3, jarak / 340), t0 = ctx.currentTime + delay;
    const s = ctx.createBufferSource(); s.buffer = nodes.brown;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 160;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(1.1, t0 + 0.08);
    g.gain.setTargetAtTime(0.5, t0 + 0.3, 0.4);
    g.gain.setTargetAtTime(0, t0 + 1.2, 0.9);
    s.connect(lp); lp.connect(g); g.connect(master);
    s.start(t0, Math.random() * 2); s.stop(t0 + 6);
  }

  function chirp(t0, f0, f1, dur, vol, pan) {
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + dur * 0.2); g.gain.linearRampToValueAtTime(0, t0 + dur);
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (p) { p.pan.value = pan; o.connect(g); g.connect(p); p.connect(master); } else { o.connect(g); g.connect(master); }
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  /** Dipanggil setiap bingkai dengan keadaan dari kota-cuaca.js (suasana()). */
  function update(dt, k) {
    keadaan = k;
    if (!ctx || !on || ctx.state !== 'running') return;
    const teduh = k.teduh ? 0.45 : 1;
    ramp(nodes.rainGain.gain, k.hujan * 0.32 * teduh);
    ramp(nodes.rainLp.frequency, k.teduh ? 900 : 5200);
    ramp(nodes.windGain.gain, Math.min(0.5, 0.015 + Math.max(0, k.angin - 1) * 0.045) * (k.teduh ? 0.6 : 1));
    const t = ctx.currentTime;
    // Burung pada pagi-siang yang tidak hujan
    birdT -= dt;
    if (birdT <= 0) {
      birdT = 2 + Math.random() * 5;
      if (k.siang > 0.5 && k.hujan < 0.1 && k.badai < 0.2) {
        const n = 2 + Math.floor(Math.random() * 4), base = 2400 + Math.random() * 1600, pan = Math.random() * 1.6 - 0.8;
        for (let i = 0; i < n; i++) chirp(t + i * 0.13, base, base * (1.2 + Math.random() * 0.4), 0.09, 0.035, pan);
      }
    }
    // Jangkrik pada malam yang tidak hujan
    cricketT -= dt;
    if (cricketT <= 0) {
      cricketT = 0.7 + Math.random() * 0.6;
      if (k.malam > 0.6 && k.hujan < 0.15) {
        const pan = Math.random() * 1.4 - 0.7, f = 4300 + Math.random() * 500;
        for (let i = 0; i < 3; i++) chirp(t + i * 0.06, f, f, 0.04, 0.012, pan);
      }
    }
  }

  return { update, guntur, set, isOn: () => on, onChange: (fn) => listeners.push(fn), debug: () => ({ on, state: ctx ? ctx.state : 'belum', keadaan }) };
}
