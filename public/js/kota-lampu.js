// Lampu malam Logos World: obor bertiang dan obor dinding (gerbang, alun-alun, depan gedung dan tempat kisah).
// Setiap lampu = tiang kayu + mangkuk + nyala api + cahaya lembut (sprite) + genangan cahaya di tanah.
// Agar ringan, cahaya sungguhan (PointLight) hanya beberapa buah dan selalu dipindah ke lampu terdekat pemain;
// lampu lain hanya tampak menyala (tanpa menerangi dinding). Nyala api mengikuti kegelapan dari kota-cuaca.js.

function glowTexture(THREE, inner, outer) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, inner); grd.addColorStop(0.35, outer); grd.addColorStop(1, 'rgba(255,150,60,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createLampu({ THREE, scene, colliders, lightMode, reduceMotion, mergeGeometries, woodMat }) {
  const lamps = [];
  const posts = [], bowls = [];
  const bowlMat = new THREE.MeshLambertMaterial({ color: 0x6B4A2E });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xFFB347, transparent: true, opacity: 0 });
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xFFF1B8, transparent: true, opacity: 0 });
  const glowMat = new THREE.SpriteMaterial({ map: glowTexture(THREE, 'rgba(255,220,150,0.9)', 'rgba(255,160,70,0.35)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
  const poolMat = new THREE.MeshBasicMaterial({ map: glowTexture(THREE, 'rgba(255,190,110,0.55)', 'rgba(255,150,70,0.22)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, polygonOffset: true, polygonOffsetFactor: -2 });
  const flameGeo = new THREE.ConeGeometry(0.13, 0.42, 8); flameGeo.translate(0, 0.21, 0);
  const coreGeo = new THREE.ConeGeometry(0.06, 0.22, 6); coreGeo.translate(0, 0.11, 0);
  const poolGeo = new THREE.CircleGeometry(4.2, 24); poolGeo.rotateX(-Math.PI / 2);

  /**
   * Tambah satu lampu. x, z, y = tanah di titik itu. opts.wall = obor dinding (tanpa tiang, di ketinggian opts.h);
   * opts.h = tinggi api dari tanah (obor bertiang 2.3 m).
   */
  function add(x, y, z, opts = {}) {
    const h = opts.h ?? 2.3;
    if (!opts.wall) {
      const p = new THREE.BoxGeometry(0.14, h, 0.14); p.translate(x, y + h / 2, z); posts.push(p);
      colliders.push({ x, z, r: 0.25 });
    } else {
      const arm = new THREE.BoxGeometry(0.1, 0.1, 0.5); arm.translate(x, y + h - 0.15, z); posts.push(arm);
    }
    const b = new THREE.CylinderGeometry(0.2, 0.11, 0.2, 10); b.translate(x, y + h + 0.05, z); bowls.push(b);
    const flame = new THREE.Mesh(flameGeo, flameMat); flame.position.set(x, y + h + 0.13, z);
    const core = new THREE.Mesh(coreGeo, coreMat); core.position.copy(flame.position);
    const glow = new THREE.Sprite(glowMat); glow.position.set(x, y + h + 0.3, z); glow.scale.set(2.6, 2.6, 1);
    const pool = new THREE.Mesh(poolGeo, poolMat); pool.position.set(x, y + 0.06, z); pool.renderOrder = 1;
    [flame, core, glow, pool].forEach((m) => { m.visible = false; scene.add(m); });
    lamps.push({ x, y: y + h + 0.3, z, flame, core, glow, pool, phase: Math.random() * 10 });
  }

  /** Gabungkan tiang dan mangkuk menjadi dua mesh (dipanggil sekali setelah semua lampu ditambahkan). */
  function finish() {
    if (posts.length) { const m = new THREE.Mesh(mergeGeometries(posts), woodMat); m.castShadow = !lightMode; scene.add(m); }
    if (bowls.length) { const m = new THREE.Mesh(mergeGeometries(bowls), bowlMat); scene.add(m); }
  }

  // Cahaya sungguhan untuk lampu terdekat (Ringan: satu saja)
  const LIGHTS = lightMode ? 1 : 3;
  const lights = [];
  for (let i = 0; i < LIGHTS; i++) {
    const l = new THREE.PointLight(0xFFB060, 0, 13, 1.4);
    scene.add(l); lights.push({ l, lamp: null });
  }
  let pickT = 0;

  /** gelap: 0 (siang) .. 1 (malam); fokus = posisi pemain. */
  function update(gelap, t, dt, fokus) {
    const on = gelap > 0.04;
    const o = Math.min(1, gelap * 1.3);
    flameMat.opacity = o; coreMat.opacity = o;
    glowMat.opacity = o * 0.9;
    poolMat.opacity = o * 0.75;
    lamps.forEach((lp) => {
      lp.flame.visible = lp.core.visible = lp.glow.visible = lp.pool.visible = on;
      if (!on || reduceMotion) return;
      const f = 0.85 + Math.sin(t * 11 + lp.phase) * 0.08 + Math.sin(t * 23 + lp.phase * 2) * 0.06;
      lp.flame.scale.set(1, f * 1.1, 1);
      lp.glow.scale.setScalar(2.4 + f * 0.4);
    });
    // Pindahkan cahaya sungguhan ke lampu terdekat (2 kali per detik)
    pickT -= dt;
    if (pickT <= 0) {
      pickT = 0.5;
      const near = lamps.map((lp) => ({ lp, d: (lp.x - fokus.x) ** 2 + (lp.z - fokus.z) ** 2 })).sort((a, b) => a.d - b.d).slice(0, LIGHTS);
      lights.forEach((L, i) => { L.lamp = near[i] ? near[i].lp : null; if (L.lamp) L.l.position.set(L.lamp.x, L.lamp.y, L.lamp.z); });
    }
    lights.forEach((L) => {
      const flick = reduceMotion ? 1 : 0.9 + Math.sin(t * 13 + (L.lamp ? L.lamp.phase : 0)) * 0.1;
      L.l.intensity = L.lamp && on ? gelap * 9 * flick : 0;
    });
  }

  return { add, finish, update, count: () => lamps.length };
}
