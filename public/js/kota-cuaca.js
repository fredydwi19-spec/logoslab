// Langit Logos World: waktu (subuh, pagi, siang, sore, malam) dan cuaca (cerah, terik, berawan, hujan, badai).
// - Semua otomatis dan sama untuk semua pemain: waktu mengikuti jam server (zona aplikasi, bawaan WITA, dikirim halaman), dan cuaca
//   berganti setiap 20 menit menurut aturan cuaca (cuacaPada): terik hanya siang hari, cuaca berubah bertahap
//   (cerah/terik -> berawan -> hujan -> badai, lalu reda lewat jalan yang sama), dan musim hujan Yerusalem
//   (November-Maret) lebih sering hujan daripada musim kemarau (Juni-September). Pemain tidak memilih sendiri.
// - Isi: kubah langit (gradasi, matahari, bulan, bintang), awan lembut (sprite), cahaya matahari/bulan dan langit,
//   kabut, hujan (garis jatuh yang dihitung di kartu grafis), dan kilat saat badai.
// - Mode grafik Ringan: awan dan butir hujan lebih sedikit. "Kurangi gerakan": awan diam dan tanpa kilat.

export const WAKTU = [
  { key: 'subuh', name: 'Subuh', hour: 5.4, icon: 'bi-sunrise' },
  { key: 'pagi', name: 'Pagi', hour: 8, icon: 'bi-brightness-alt-high' },
  { key: 'siang', name: 'Siang', hour: 12.5, icon: 'bi-sun' },
  { key: 'sore', name: 'Sore', hour: 17.3, icon: 'bi-sunset' },
  { key: 'malam', name: 'Malam', hour: 22, icon: 'bi-moon-stars' },
];
export const CUACA = [
  { key: 'cerah', name: 'Cerah', icon: 'bi-sun' },
  { key: 'terik', name: 'Terik', icon: 'bi-thermometer-sun' },
  { key: 'berawan', name: 'Berawan', icon: 'bi-clouds' },
  { key: 'hujan', name: 'Hujan', icon: 'bi-cloud-rain-heavy' },
  { key: 'badai', name: 'Badai', icon: 'bi-cloud-lightning-rain' },
];
const BLOK_MS = 20 * 60000; // cuaca berganti setiap 20 menit
const HARI_MS = 86400000;
// Peluang hujan menurut bulan (iklim Yerusalem: hujan November-Maret, kemarau Juni-September)
const MUSIM_HUJAN = [1, 1, 0.9, 0.5, 0.15, 0.03, 0.02, 0.02, 0.05, 0.35, 0.8, 1];

/** Nama bagian hari untuk jam 0-24. */
export function bagianHari(h) {
  if (h >= 4 && h < 6) return 'subuh';
  if (h >= 6 && h < 10.5) return 'pagi';
  if (h >= 10.5 && h < 15) return 'siang';
  if (h >= 15 && h < 18.5) return 'sore';
  return 'malam';
}

function acak(n) {
  n = n >>> 0;
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n = (n ^ (n >>> 16)) >>> 0;
  return n / 4294967296; // 0..1
}
function pilih(r, bobot) {
  const total = Object.values(bobot).reduce((a, b) => a + b, 0);
  let x = r * total;
  for (const [k, w] of Object.entries(bobot)) { if (x < w) return k; x -= w; }
  return Object.keys(bobot)[0];
}

/**
 * Cuaca berikutnya dari cuaca sekarang (aturan cuaca). jam = jam blok berikutnya; hujan = peluang musim (0..1).
 * Terik hanya pada siang hari; hujan hanya datang dari berawan; badai hanya dari hujan dan reda menjadi hujan.
 */
export function cuacaBerikut(now, r, jam, hujan) {
  const siang = bagianHari(jam) === 'siang';
  switch (now) {
    case 'cerah': return pilih(r, { cerah: 0.64, berawan: 0.2, terik: siang ? 0.16 : 0 });
    case 'terik': return siang ? pilih(r, { terik: 0.7, cerah: 0.3 }) : 'cerah';
    case 'berawan': return pilih(r, { berawan: 0.48 + 0.2 * (1 - hujan), cerah: 0.32, hujan: 0.2 * hujan });
    case 'hujan': return pilih(r, { hujan: 0.5, berawan: 0.35, badai: 0.15 * hujan });
    case 'badai': return pilih(r, { badai: 0.35, hujan: 0.65 });
    default: return 'cerah';
  }
}

/**
 * Cuaca pada satu saat. msLokal = waktu server dalam zona aplikasi (ms, sudah ditambah selisih zona). Rantai cuaca
 * dihitung blok demi blok (20 menit) mulai 3 hari sebelumnya dengan angka acak tetap per blok, sehingga hasilnya sama
 * untuk semua pemain dan bersambung juga melewati tengah malam (rantai dari titik mulai berbeda sudah menyatu).
 */
export function cuacaPada(msLokal) {
  const blok = Math.floor(msLokal / BLOK_MS);
  const perHari = HARI_MS / BLOK_MS;
  const mulai = (Math.floor(msLokal / HARI_MS) - 3) * perHari;
  let c = 'cerah';
  for (let b = mulai + 1; b <= blok; b++) {
    const ms = b * BLOK_MS;
    const jam = (ms - Math.floor(ms / HARI_MS) * HARI_MS) / 3600000;
    c = cuacaBerikut(c, acak(b * 104729 + 17), jam, MUSIM_HUJAN[new Date(ms).getUTCMonth()]);
  }
  return c;
}

// Warna langit dan cahaya sepanjang hari (jam -> nilai); di antara titik dihitung bertahap
const NIGHT = { top: 0x0B1533, bottom: 0x29345A, fog: 0x1F2744, sun: 0xA9BEE8, sunI: 0.42, hemiSky: 0x6273A6, hemiGround: 0x2C2B38, hemiI: 0.62 };
const KEYS = [
  [0, NIGHT],
  [4.3, NIGHT],
  [5.2, { top: 0x2C3A73, bottom: 0xB0778A, fog: 0x8A6F86, sun: 0xFF9E7A, sunI: 0.35, hemiSky: 0x9C8FB4, hemiGround: 0x4F4450, hemiI: 0.68 }],
  [6.0, { top: 0x5A7DBE, bottom: 0xF4B27F, fog: 0xE0AE8E, sun: 0xFFB27A, sunI: 1.0, hemiSky: 0xE8CDBF, hemiGround: 0x8A7058, hemiI: 0.88 }],
  [7.5, { top: 0x78AEE0, bottom: 0xF5E0C0, fog: 0xEADCC2, sun: 0xFFE3BC, sunI: 1.65, hemiSky: 0xFFF1DF, hemiGround: 0xB09B78, hemiI: 1.08 }],
  [12, { top: 0x5C9BDB, bottom: 0xEFE6D3, fog: 0xE7DFCC, sun: 0xFFF3E0, sunI: 2.0, hemiSky: 0xFFF8EE, hemiGround: 0xB8A27A, hemiI: 1.18 }],
  [15.5, { top: 0x6AA2D7, bottom: 0xF1E3C8, fog: 0xEADFC6, sun: 0xFFEBCB, sunI: 1.85, hemiSky: 0xFFF4E6, hemiGround: 0xB59D74, hemiI: 1.12 }],
  [17.5, { top: 0x5B7BB8, bottom: 0xF4B276, fog: 0xE5B78E, sun: 0xFFB066, sunI: 1.4, hemiSky: 0xF6D6B6, hemiGround: 0x9C7C5A, hemiI: 0.98 }],
  [18.5, { top: 0x2F3B70, bottom: 0xCB7A66, fog: 0x86636E, sun: 0xFF8A55, sunI: 0.45, hemiSky: 0x9484A6, hemiGround: 0x4C3D3D, hemiI: 0.72 }],
  [19.5, NIGHT],
  [24, NIGHT],
];

// Cuaca: awan (banyak/abu-abu), hujan, kekuatan matahari, langit mendung, terik, kabut, angin
const PRESET = {
  cerah: { clouds: 0.32, gray: 0, rain: 0, sunMul: 1, overcast: 0, hot: 0, wind: 1.2, storm: 0 },
  terik: { clouds: 0.08, gray: 0, rain: 0, sunMul: 1.28, overcast: 0, hot: 1, wind: 0.6, storm: 0 },
  berawan: { clouds: 0.9, gray: 0.25, rain: 0, sunMul: 0.6, overcast: 0.45, hot: 0, wind: 2, storm: 0 },
  hujan: { clouds: 1, gray: 0.62, rain: 0.6, sunMul: 0.32, overcast: 0.78, hot: 0, wind: 3, storm: 0 },
  badai: { clouds: 1, gray: 0.88, rain: 1, sunMul: 0.16, overcast: 0.94, hot: 0, wind: 7, storm: 1 },
};


export function createCuaca({ THREE, scene, camera, sun, hemi, lightMode, reduceMotion, solids, waktuServer }) {
  const C = (hex) => new THREE.Color(hex);
  const tmp = { a: new THREE.Color(), b: new THREE.Color() };

  // ---------- Jam server ----------
  // Selisih jam perangkat dengan jam server (diukur saat halaman dimuat) dan zona aplikasi (WITA), supaya semua pemain sama
  const selisih = waktuServer ? waktuServer.ms - Date.now() : 0;
  const zonaMs = (waktuServer ? waktuServer.offsetMenit : 480) * 60000;
  const msLokal = () => Date.now() + selisih + zonaMs;
  // Hanya untuk uji otomatis (__kota.setCuaca): memaksa waktu/cuaca di layar ini; tidak disimpan dan tidak ada tombolnya
  let paksa = { waktu: null, cuaca: null };
  const listeners = [];
  try { localStorage.removeItem('kota-langit'); } catch (e) { /* pilihan lama pemain (sebelum semuanya otomatis) dibuang */ }

  // ---------- Kubah langit ----------
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: C(0x6FA4D6) }, bottom: { value: C(0xF1E5CC) }, gray: { value: C(0x8A8F98) }, overcast: { value: 0 },
      sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: C(0xFFF3E0) }, sunVis: { value: 1 },
      moonDir: { value: new THREE.Vector3(0, 1, 0) }, moonVis: { value: 0 }, starVis: { value: 0 }, flash: { value: 0 }, time: { value: 0 },
    },
    vertexShader: 'varying vec3 vP; void main() { vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec3 top; uniform vec3 bottom; uniform vec3 gray; uniform float overcast;
      uniform vec3 sunDir; uniform vec3 sunCol; uniform float sunVis;
      uniform vec3 moonDir; uniform float moonVis; uniform float starVis; uniform float flash; uniform float time;
      varying vec3 vP;
      float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main() {
        vec3 d = normalize(vP);
        float h = clamp(d.y * 1.8 + 0.04, 0.0, 1.0);
        vec3 col = mix(bottom, top, pow(h, 0.7));
        // Matahari: piringan dan cahaya di sekitarnya (lebih lebar dekat cakrawala)
        float s = max(dot(d, sunDir), 0.0);
        float clear = 1.0 - overcast;
        col += sunCol * (pow(s, 6.0) * 0.18 + pow(s, 60.0) * 0.35) * sunVis * (0.4 + 0.6 * clear);
        col = mix(col, sunCol * 1.6 + 0.4, smoothstep(0.9993, 0.9997, s) * sunVis * clear);
        // Bulan
        float m = max(dot(d, moonDir), 0.0);
        col += vec3(0.55, 0.62, 0.8) * pow(m, 40.0) * 0.25 * moonVis * clear;
        col = mix(col, vec3(0.93, 0.94, 0.88), smoothstep(0.99955, 0.9998, m) * moonVis * clear);
        // Bintang (berkelip pelan), hanya di langit yang cerah
        vec3 q = d * 260.0;
        vec3 cell = floor(q);
        float r = hash(cell);
        vec3 off = vec3(hash(cell + 1.7), hash(cell + 3.1), hash(cell + 5.3)) * 0.6 + 0.2;
        float dot_ = smoothstep(0.16, 0.0, length(fract(q) - off));
        float star = step(0.993, r) * dot_ * (0.55 + 0.45 * hash(cell + 9.0)) * smoothstep(0.02, 0.25, d.y) * (0.75 + 0.25 * sin(time * 2.0 + r * 60.0));
        col += vec3(star) * starVis * clear * 0.9;
        // Mendung: langit menjadi abu-abu rata
        float gy = clamp(d.y * 2.0 + 0.2, 0.0, 1.0);
        col = mix(col, gray * mix(1.0, 0.82, gy), overcast);
        col += vec3(0.75, 0.78, 0.9) * flash;
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 16), skyMat);
  sky.renderOrder = -1;
  sky.frustumCulled = false;
  scene.add(sky);

  // ---------- Awan: sprite lembut bertumpuk ----------
  const cloudTex = (() => {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128;
    const g = cv.getContext('2d');
    let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 46; i++) {
      const x = 40 + rnd() * 176, y = 50 + rnd() * 40 - Math.abs(x - 128) * 0.12, r = 18 + rnd() * 30;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, 'rgba(255,255,255,0.55)'); grd.addColorStop(0.6, 'rgba(255,255,255,0.22)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    // Bagian bawah sedikit lebih gelap supaya awan tampak bervolume
    g.globalCompositeOperation = 'source-atop';
    const shade = g.createLinearGradient(0, 30, 0, 110);
    shade.addColorStop(0, 'rgba(255,255,255,0)'); shade.addColorStop(1, 'rgba(120,130,150,0.55)');
    g.fillStyle = shade; g.fillRect(0, 0, 256, 128);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const CLOUD_N = lightMode ? 26 : 56;
  const RING = 620;
  const clouds = [];
  const cloudMats = [0, 1, 2].map(() => new THREE.SpriteMaterial({ map: cloudTex, transparent: true, depthWrite: false, fog: false, opacity: 0 }));
  let cseed = 99; const crand = () => { cseed = (cseed * 16807) % 2147483647; return cseed / 2147483647; };
  for (let i = 0; i < CLOUD_N; i++) {
    const g = new THREE.Group();
    const puffs = 2 + Math.floor(crand() * 3);
    const w = 70 + crand() * 90;
    for (let k = 0; k < puffs; k++) {
      const sp = new THREE.Sprite(cloudMats[k % 3]);
      sp.scale.set(w * (0.7 + crand() * 0.5), w * 0.42 * (0.8 + crand() * 0.5), 1);
      sp.position.set((k - puffs / 2) * w * 0.38 + crand() * 12, crand() * 10, crand() * 20 - 10);
      g.add(sp);
    }
    const a = crand() * Math.PI * 2, dist = 60 + crand() * RING;
    g.userData = { ox: Math.cos(a) * dist, oz: Math.sin(a) * dist, order: crand(), y: 95 + crand() * 55 };
    g.renderOrder = -0.5;
    scene.add(g); clouds.push(g);
  }

  // ---------- Hujan: garis jatuh di sekitar kamera ----------
  const RAIN_N = lightMode ? 1400 : 4200;
  const seeds = new Float32Array(RAIN_N * 2 * 3), tip = new Float32Array(RAIN_N * 2);
  for (let i = 0; i < RAIN_N; i++) {
    const sx = Math.random(), sy = Math.random(), sz = Math.random();
    for (let e = 0; e < 2; e++) { seeds.set([sx, sy, sz], (i * 2 + e) * 3); tip[i * 2 + e] = e; }
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
  rainGeo.setAttribute('tip', new THREE.BufferAttribute(tip, 1));
  const rainMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { time: { value: 0 }, cam: { value: new THREE.Vector3() }, wind: { value: 1 }, amount: { value: 0 }, color: { value: C(0xC9D3E0) } },
    vertexShader: `
      attribute float tip; uniform float time; uniform vec3 cam; uniform float wind; uniform float amount; varying float vA;
      void main() {
        vec3 box = vec3(70.0, 46.0, 70.0);
        float speed = 30.0, len = 1.1;
        vec3 p;
        p.x = cam.x + mod(position.x * box.x - cam.x + wind * time, box.x) - box.x * 0.5;
        p.z = cam.z + mod(position.z * box.z - cam.z, box.z) - box.z * 0.5;
        p.y = cam.y - 18.0 + mod(position.y * box.y - time * speed, box.y);
        p.y += tip * len; p.x -= tip * len * wind / speed;
        // Butir yang melebihi takaran hujan disembunyikan (hujan ringan = lebih sedikit butir)
        vA = step(position.x * 0.7 + position.z * 0.3, amount) * (0.35 + 0.35 * tip);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: 'uniform vec3 color; varying float vA; void main() { if (vA < 0.01) discard; gl_FragColor = vec4(color, vA); \n#include <colorspace_fragment>\n }',
  });
  const rain = new THREE.LineSegments(rainGeo, rainMat);
  rain.frustumCulled = false;
  rain.visible = false;
  scene.add(rain);

  // ---------- Kilat (badai) ----------
  const boltMat = new THREE.LineBasicMaterial({ color: 0xF4F6FF, transparent: true, opacity: 0, fog: false });
  const bolt = new THREE.Line(new THREE.BufferGeometry(), boltMat);
  bolt.frustumCulled = false; scene.add(bolt);
  const storm = { next: 6, flash: 0, boltT: 0 };
  function strike(cx, cz) {
    const a = Math.random() * Math.PI * 2, d = 160 + Math.random() * 160;
    let x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, y = 150;
    const pts = [];
    while (y > 0) { pts.push(new THREE.Vector3(x, y, z)); y -= 8 + Math.random() * 10; x += (Math.random() - 0.5) * 14; z += (Math.random() - 0.5) * 14; }
    pts.push(new THREE.Vector3(x, 0, z));
    bolt.geometry.dispose(); bolt.geometry = new THREE.BufferGeometry().setFromPoints(pts);
    storm.flash = 1; storm.boltT = 0.22;
    strikeListeners.forEach((fn) => fn(d)); // suara guntur menyusul sesuai jarak
  }
  const strikeListeners = [];

  // ---------- Keadaan ----------
  const cur = { ...PRESET.cerah };
  let target = PRESET.cerah, weatherKey = 'cerah', first = true, fast = 0;
  const out = { top: C(0), bottom: C(0), fog: C(0), sun: C(0), hemiSky: C(0), hemiGround: C(0) };
  const shelter = { t: 0, under: false };
  // Untuk lampu dan suara: gelap (0 = siang terang, 1 = malam), siang, dan keadaan cuaca saat ini
  const now = { gelap: 0, siang: 1, malam: 0 };
  const ray = new THREE.Raycaster(); const UP = new THREE.Vector3(0, 1, 0);

  function jamSekarang() {
    if (paksa.waktu) { const w = WAKTU.find((x) => x.key === paksa.waktu); if (w) return w.hour; }
    const ms = msLokal();
    return (ms - Math.floor(ms / HARI_MS) * HARI_MS) / 3600000;
  }
  let cuacaCache = { blok: -1, c: 'cerah' };
  function cuacaSekarang() {
    if (paksa.cuaca && PRESET[paksa.cuaca]) return paksa.cuaca;
    const ms = msLokal(), blok = Math.floor(ms / BLOK_MS);
    if (blok !== cuacaCache.blok) cuacaCache = { blok, c: cuacaPada(ms) };
    return cuacaCache.c;
  }
  function sampleKeys(h) {
    let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] <= h) i++;
    const [h0, a] = KEYS[i], [h1, b] = KEYS[i + 1];
    const k = h1 > h0 ? Math.min(1, Math.max(0, (h - h0) / (h1 - h0))) : 0;
    const mixc = (key) => out[key].copy(tmp.a.setHex(a[key])).lerp(tmp.b.setHex(b[key]), k);
    ['top', 'bottom', 'fog', 'sun', 'hemiSky', 'hemiGround'].forEach(mixc);
    return { sunI: a.sunI + (b.sunI - a.sunI) * k, hemiI: a.hemiI + (b.hemiI - a.hemiI) * k };
  }

  const grayDay = C(0x9AA1AB), grayNight = C(0x262B38), stormDay = C(0x5D636E);
  const sunDir = new THREE.Vector3(), moonDir = new THREE.Vector3();

  function update(dt, t, focus) {
    const h = jamSekarang();
    weatherKey = cuacaSekarang();
    target = PRESET[weatherKey];
    // Perubahan cuaca bertahap (sekitar 15 detik); saat pertama dimuat langsung, dan cepat (sekitar 2 detik)
    // setelah pemain memilih sendiri
    fast = Math.max(0, fast - dt);
    const k = first ? 1 : Math.min(1, dt * (fast > 0 ? 1.6 : 0.08));
    for (const key in cur) cur[key] += (target[key] - cur[key]) * k;
    first = false;

    const { sunI, hemiI } = sampleKeys(h);
    // Arah matahari: terbit di timur (+x) sekitar jam 6, terbenam di barat sekitar jam 18; bulan di seberangnya
    const ang = ((h - 6) / 12) * Math.PI;
    sunDir.set(Math.cos(ang), Math.sin(ang), 0.32).normalize();
    moonDir.set(-Math.cos(ang), -Math.sin(ang) * 0.85 + 0.15, -0.3).normalize();
    const day = Math.min(1, Math.max(0, sunDir.y * 6 + 0.3));
    const nightK = 1 - Math.min(1, Math.max(0, (sunDir.y + 0.12) * 5));
    now.siang = day; now.malam = nightK;
    now.gelap = Math.min(1, Math.max(nightK, (cur.overcast - 0.7) * 1.6, (1 - Math.min(1, Math.max(0, sunDir.y * 4 + 0.2))) * 0.8));

    // Langit
    const u = skyMat.uniforms;
    u.top.value.copy(out.top); u.bottom.value.copy(out.bottom);
    u.gray.value.copy(grayDay).lerp(stormDay, cur.gray).lerp(grayNight, nightK);
    if (cur.hot > 0) { u.bottom.value.lerp(tmp.a.setHex(0xF6E3B0), cur.hot * 0.5 * day); u.top.value.lerp(tmp.a.setHex(0x3E8BD8), cur.hot * 0.35 * day); }
    u.overcast.value = cur.overcast;
    u.sunDir.value.copy(sunDir); u.sunCol.value.copy(out.sun); u.sunVis.value = Math.min(1, Math.max(0, sunDir.y * 8 + 0.6));
    u.moonDir.value.copy(moonDir); u.moonVis.value = nightK; u.starVis.value = nightK;
    u.time.value = t;

    // Cahaya: matahari pada siang hari, bulan pada malam hari (ditukar saat cahaya paling redup)
    const lightDir = sunDir.y > -0.05 ? sunDir : moonDir;
    sun.position.set(focus.x + lightDir.x * 60, focus.y + Math.max(0.15, lightDir.y) * 60, focus.z + lightDir.z * 60);
    sun.target.position.set(focus.x, focus.y, focus.z);
    sun.color.copy(out.sun).lerp(grayDay, cur.overcast * 0.6);
    sun.intensity = sunI * cur.sunMul * (1 + cur.hot * 0.05);
    hemi.color.copy(out.hemiSky).lerp(u.gray.value, cur.overcast * 0.5);
    hemi.groundColor.copy(out.hemiGround);
    hemi.intensity = hemiI * (1 - cur.overcast * 0.22) * (1 + cur.hot * 0.08);

    // Kabut: lebih dekat saat hujan, lebih jauh dan hangat saat terik
    const fogCol = out.fog.clone().lerp(u.gray.value, cur.overcast * 0.85);
    if (cur.hot > 0) fogCol.lerp(tmp.a.setHex(0xF0DDB0), cur.hot * 0.35 * day);
    scene.fog.color.copy(fogCol); scene.background.copy(fogCol);
    scene.fog.near = 120 - cur.rain * 75 - cur.overcast * 15 + cur.hot * 20;
    scene.fog.far = 430 - cur.rain * 210 - cur.overcast * 40 + cur.hot * 40;

    // Kilat saat badai
    storm.flash = Math.max(0, storm.flash - dt * 5);
    storm.boltT = Math.max(0, storm.boltT - dt);
    if (cur.storm > 0.6 && !reduceMotion) {
      storm.next -= dt;
      if (storm.next <= 0) { storm.next = 7 + Math.random() * 9; strike(focus.x, focus.z); }
    }
    const flash = storm.flash > 0 ? storm.flash * (0.5 + 0.5 * Math.sin(storm.flash * 40)) : 0;
    u.flash.value = flash * 0.45;
    hemi.intensity += flash * 1.2;
    boltMat.opacity = storm.boltT > 0 ? 0.9 : 0;

    // Awan: jumlah sesuai cuaca, warna mengikuti langit, bergerak pelan bersama angin
    const shown = Math.round(cur.clouds * CLOUD_N);
    const cloudCol = tmp.b.setHex(0xFFFFFF).lerp(out.sun, 0.35 * (1 - day * 0.6)).multiplyScalar(0.35 + 0.65 * Math.min(1, day + 0.15));
    cloudCol.lerp(tmp.a.setHex(0x6E7480).multiplyScalar(0.4 + 0.6 * day), cur.gray);
    cloudCol.lerp(tmp.a.setHex(0x1A1F33), nightK * 0.85);
    cloudCol.addScalar(flash * 0.4);
    cloudMats.forEach((m, i) => { m.color.copy(cloudCol).multiplyScalar(1 - i * 0.05); m.opacity = 0.55 + cur.gray * 0.4; });
    const drift = reduceMotion ? 0 : t * (1.5 + cur.wind * 1.2);
    clouds.forEach((c, i) => {
      const d = c.userData;
      c.visible = i < shown;
      if (!c.visible) return;
      const span = RING * 2;
      c.position.set(focus.x + ((d.ox + drift - focus.x) % span + span * 1.5) % span - span / 2, d.y - cur.gray * 25, focus.z + ((d.oz - focus.z) % span + span * 1.5) % span - span / 2);
    });

    // Hujan (disembunyikan saat kamera di bawah atap)
    shelter.t -= dt;
    if (shelter.t <= 0 && (cur.rain > 0.02 || cur.wind > 2)) {
      shelter.t = 0.35;
      ray.set(camera.position, UP); ray.far = 40;
      shelter.under = ray.intersectObjects(solids, true).length > 0;
    }
    rain.visible = cur.rain > 0.02 && !shelter.under;
    rainMat.uniforms.time.value = t;
    rainMat.uniforms.cam.value.copy(camera.position);
    rainMat.uniforms.wind.value = cur.wind * 1.4;
    rainMat.uniforms.amount.value = cur.rain;
    rainMat.uniforms.color.value.setHex(0xC9D3E0).multiplyScalar(0.45 + 0.55 * day);

    sky.position.copy(camera.position);
  }

  // ---------- Keterangan untuk tombol langit ----------
  function info() {
    const h = jamSekarang();
    const w = WAKTU.find((x) => x.key === bagianHari(h));
    const c = CUACA.find((x) => x.key === weatherKey) || CUACA[0];
    const icon = c.key === 'cerah' && w.key === 'malam' ? 'bi-moon-stars' : c.icon;
    return { waktu: w, cuaca: c, icon, label: w.name + ' · ' + c.name };
  }
  // Hanya untuk uji otomatis: { waktu, cuaca } ('otomatis' atau null = kembali ke jam server)
  function set(next) {
    for (const k of ['waktu', 'cuaca']) if (k in next) paksa[k] = next[k] && next[k] !== 'otomatis' ? next[k] : null;
    fast = 3;
    weatherKey = cuacaSekarang();
    listeners.forEach((fn) => fn(info()));
  }
  function onChange(fn) { listeners.push(fn); }

  /** Keadaan untuk lampu dan suara suasana. */
  function suasana() {
    return { gelap: now.gelap, siang: now.siang, malam: now.malam, hujan: cur.rain, angin: cur.wind, badai: cur.storm, terik: cur.hot, teduh: shelter.under };
  }
  return { update, info, set, onChange, suasana, onStrike: (fn) => strikeListeners.push(fn), debug: () => ({ jam: +jamSekarang().toFixed(2), cuaca: weatherKey, awan: clouds.filter((c) => c.visible).length, hujan: rain.visible, kabut: [Math.round(scene.fog.near), Math.round(scene.fog.far)], paksa: { ...paksa } }) };
}
