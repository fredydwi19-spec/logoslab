// Bangunan tempat kisah di kota-kota sekitar Yerusalem (letak dan teksnya di kota-desa.js).
// Dipanggil kota-logos.js dengan alat bantu menggambarnya (ctx). Setiap pembangun mengembalikan titik "Baca"
// di depan tempat itu: [x, z, yaw] (yaw = arah kamera, pemain menghadap tempatnya).

export function buildKisah(k, plaza, ctx) {
  const toPlaza = Math.atan2(plaza.x - k.x, plaza.z - k.z); // arah hadap bangunan (ke alun-alun)
  const y = ctx.groundHeight(k.x, k.z);
  const make = BUILDERS[k.key] || BUILDERS.tanda;
  const out = make(k, { ...ctx, y, face: toPlaza }) || {};
  const dist = out.doorDist ?? 5;
  const a = out.face ?? toPlaza;
  const dx = k.x + Math.sin(a) * dist, dz = k.z + Math.cos(a) * dist;
  // Papan nama tempat kisah
  const sign = ctx.label(['KISAH', k.title], { bg: 'rgba(18,24,88,0.88)', sub: '#FFC107' });
  sign.position.set(k.x, y + (out.signY ?? 7), k.z); sign.scale.multiplyScalar(0.8); ctx.scene.add(sign);
  return [dx, dz, Math.atan2(Math.sin(a), Math.cos(a))];
}

// Grup yang diletakkan di (x, tanah, z) dan diputar menghadap `face`
function placed(ctx, k, face = ctx.face) {
  const g = new ctx.THREE.Group();
  g.position.set(k.x, ctx.y, k.z); g.rotation.y = face;
  ctx.scene.add(g); ctx.solids.push(g);
  return g;
}
// Rumah kisah: rumah dari pembuat rumah biasa, lebih besar sedikit, dengan tempayan dan pelita
function storyHouse(k, ctx, { stone = false, court = 0, w = 8, d = 6.5, h = 5.2, extra } = {}) {
  const g = placed(ctx, k);
  const look = stone ? ctx.stoneLook(0.3) : ctx.wallLook(0.2);
  ctx.houseShell(g, w, h, d, { look, shape: court ? 'halaman' : 'loteng', court, door: 0, windows: [-w / 3, w / 3], stairs: !court });
  g.add(ctx.solid(ctx.boxGeo(w, 4, d + court, 2.2), look.wall, 0, -2, court / 2)); // fondasi di lereng
  g.add(ctx.solid(new ctx.THREE.SphereGeometry(0.16, 10, 8), ctx.mat(ctx.C.highlight, { emissive: ctx.C.highlight, emissiveIntensity: 0.9 }), 1.2, 2.2, d / 2 + 0.2));
  const jar = ctx.prop('tempayan', 0.8, 0, 0, 0); if (jar) { ctx.scene.remove(jar); jar.position.set(-1.6, 0, d / 2 + court + 0.6); g.add(jar); }
  if (extra) extra(g, look);
  const c = Math.cos(ctx.face), s = Math.sin(ctx.face);
  ctx.addBox(k.x, k.z, w / 2 + 0.2, d / 2 + 0.2, ctx.face);
  if (court) { const oz = d / 2 + court / 2; ctx.addBox(k.x + oz * s, k.z + oz * c, w / 2 + 0.2, court / 2 + 0.2, ctx.face); }
  return { doorDist: d / 2 + court + 1.8, signY: h + 3 };
}
// Bukit batu dengan pintu kubur gelap; `rolled` = batu penutup sudah terguling ke samping
function tomb(k, ctx, rolled) {
  const g = placed(ctx, k);
  const rock = ctx.surf('batu-bait', [0.86, 0.82, 0.76]);
  const cliff = ctx.solid(ctx.rockGeo(5, 0.25, 3), rock, 0, 1.2, -2.2);
  cliff.scale.set(1.15, 0.85, 0.75); g.add(cliff);
  g.add(ctx.solid(ctx.boxGeo(4.2, 2.6, 0.6, 2), rock, 0.3, 1.3, 1.1));
  g.add(ctx.solid(new ctx.THREE.BoxGeometry(1.1, 1.6, 0.06), ctx.holeMat, 0.6, 0.8, 1.42));
  const disc = ctx.solid(ctx.worldUV(new ctx.THREE.CylinderGeometry(1.15, 1.15, 0.4, 24), 1.5), rock, rolled ? -1.6 : 0.6, 1.15, rolled ? 1.9 : 1.62);
  disc.rotation.x = Math.PI / 2; g.add(disc);
  ctx.addBox(k.x, k.z, 4.2, 3.2, ctx.face);
  return { doorDist: 4.6, signY: 8 };
}
// Pohon dari model zaitun dengan warna daun lain (ara: hijau tua lebar)
function tintedTree(ctx, x, z, height, leaf, bark = 0x8A7660) {
  const t = ctx.prop('zaitun', height, x, z, (x * 7 + z) % 6);
  if (!t) return null;
  t.traverse((o) => {
    if (!o.isMesh) return;
    o.material = o.material.clone();
    o.material.color = new ctx.THREE.Color(/Leaves/.test(o.material.name) ? leaf : bark);
    o.material.alphaTest = 0.4; o.material.transparent = false;
  });
  ctx.colliders.push({ x, z, r: 0.8 });
  return t;
}

const BUILDERS = {
  rumahMarta: (k, ctx) => storyHouse(k, ctx, { court: 4.5, w: 9, d: 6.5, h: 5.4 }),
  rumahSimon: (k, ctx) => storyHouse(k, ctx, { w: 8, d: 6, h: 4.6 }),
  rumahEmaus: (k, ctx) => storyHouse(k, ctx, {
    court: 4.5, w: 8, d: 6, h: 4.8,
    // Meja rendah di halaman dengan roti bundar dan kendi (Lukas 24:30)
    extra: (g, look) => {
      const z = 6 / 2 + 2.2, wood = ctx.surf('kayu');
      g.add(ctx.solid(ctx.boxGeo(2.4, 0.5, 1.1, 1), wood, 0, 0.25, z));
      [-0.6, 0, 0.6].forEach((bx, i) => g.add(ctx.solid(new ctx.THREE.CylinderGeometry(0.22, 0.24, 0.1, 14), ctx.mat(0xC89A5A), bx, 0.55, z - 0.15 + (i % 2) * 0.3)));
      const jug = ctx.prop('kendi', 0.42, 0, 0, 0); if (jug) { ctx.scene.remove(jug); jug.position.set(0.95, 0.5, z + 0.2); g.add(jug); }
    },
  }),
  rumahZakheus: (k, ctx) => storyHouse(k, ctx, { stone: true, court: 5, w: 10, d: 7, h: 6.2 }),
  kuburLazarus: (k, ctx) => tomb(k, ctx, true),

  // Kandang di gua: bukit batu berlubang, palungan kayu berisi jerami, pelita, keledai dan domba di dekatnya (Lukas 2:7)
  guaKelahiran: (k, ctx) => {
    const g = placed(ctx, k);
    const rock = ctx.surf('batu-bait', [0.9, 0.85, 0.78]);
    const hill = ctx.solid(ctx.rockGeo(6.5, 0.22, 3), rock, 0, 0.6, -3.2);
    hill.scale.set(1.2, 0.75, 0.9); g.add(hill);
    // Mulut gua: ceruk gelap lebar dan lantai tanah
    g.add(ctx.solid(new ctx.THREE.BoxGeometry(3.6, 2.6, 0.08), ctx.holeMat, 0, 1.3, 1.6));
    g.add(ctx.solid(ctx.boxGeo(1.0, 3.2, 1.4, 2), rock, -2.3, 1.6, 1.2));
    g.add(ctx.solid(ctx.boxGeo(1.0, 3.2, 1.4, 2), rock, 2.3, 1.6, 1.2));
    g.add(ctx.solid(ctx.boxGeo(5.6, 0.9, 1.6, 2), rock, 0, 3.0, 1.2));
    // Palungan (tempat makan hewan) dari kayu berisi jerami, di depan mulut gua
    const wood = ctx.surf('kayu');
    g.add(ctx.solid(ctx.boxGeo(1.6, 0.55, 0.8, 1), wood, 0, 0.45, 2.6));
    g.add(ctx.solid(ctx.boxGeo(1.4, 0.12, 0.6, 1), ctx.mat(0xD9B65E), 0, 0.76, 2.6));
    [[-0.7, 2.3], [0.7, 2.3], [-0.7, 2.9], [0.7, 2.9]].forEach(([lx, lz]) => g.add(ctx.solid(ctx.boxGeo(0.1, 0.3, 0.1, 1), wood, lx, 0.15, lz)));
    g.add(ctx.solid(new ctx.THREE.SphereGeometry(0.14, 10, 8), ctx.mat(ctx.C.highlight, { emissive: ctx.C.highlight, emissiveIntensity: 1 }), 1.4, 2.0, 1.7));
    const c = Math.cos(ctx.face), s = Math.sin(ctx.face);
    const at = (lx, lz) => [k.x + lx * c + lz * s, k.z - lx * s + lz * c];
    const [ax, az] = at(-3.2, 3.2); const donkey = ctx.prop('keledai', 1.3, ax, az, ctx.face + 1.2); if (donkey) ctx.colliders.push({ x: ax, z: az, r: 0.9 });
    [[3, 3.4], [3.8, 2.2]].forEach(([lx, lz]) => { const [sx, sz] = at(lx, lz); ctx.prop('domba', 0.75, sx, sz, ctx.face - 1); });
    ctx.addBox(k.x - s * 2.8, k.z - c * 2.8, 6.5, 4.2, ctx.face);
    ctx.colliders.push({ x: at(0, 2.6)[0], z: at(0, 2.6)[1], r: 0.9 });
    return { doorDist: 5.2, signY: 9 };
  },
  // Padang: kandang batu rendah melingkar, api unggun, domba (Lukas 2:8)
  padangGembala: (k, ctx) => {
    const stones = ctx.surf('tembok', [0.95, 0.92, 0.86]);
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 14) {
      if (Math.abs(Math.atan2(Math.sin(a - ctx.face), Math.cos(a - ctx.face))) < 0.3) continue; // celah masuk ke arah kota
      const x = k.x + Math.sin(a) * 6.5, z = k.z + Math.cos(a) * 6.5;
      const r = ctx.solid(ctx.worldUV(new ctx.THREE.DodecahedronGeometry(0.55, 0), 1.2), stones, x, ctx.groundHeight(x, z) + 0.3, z);
      r.scale.set(1.3, 0.8, 1); r.rotation.y = a; ctx.scene.add(r);
      ctx.colliders.push({ x, z, r: 0.6 });
    }
    // Api unggun
    const fy = ctx.groundHeight(k.x, k.z);
    [0, 1.2, 2.4].forEach((a) => { const log = ctx.solid(ctx.boxGeo(1.1, 0.14, 0.14, 1), ctx.surf('kayu', 0x6B5844), k.x, fy + 0.1, k.z); log.rotation.y = a; ctx.scene.add(log); });
    ctx.scene.add(ctx.solid(new ctx.THREE.ConeGeometry(0.35, 0.8, 8), ctx.mat(0xFF8A3D, { emissive: 0xFF6A1A, emissiveIntensity: 1 }), k.x, fy + 0.5, k.z));
    ctx.colliders.push({ x: k.x, z: k.z, r: 0.8 });
    [[2, 3], [-3, 2], [3.5, -2], [-2, -3.5], [0.5, 4.5], [-4.5, -0.5]].slice(0, ctx.lightMode ? 3 : 6)
      .forEach(([dx, dz], i) => { const sh = ctx.prop('domba', 0.8, k.x + dx, k.z + dz, i * 1.3); if (sh) sh.traverse((o) => { if (o.isSkinnedMesh) o.frustumCulled = false; }); });
    return { doorDist: 8.5, signY: 6 };
  },
  // Sumur batu dengan kerekan kayu (2 Samuel 23:15)
  sumurDaud: (k, ctx) => {
    const g = placed(ctx, k);
    g.add(ctx.solid(ctx.worldUV(new ctx.THREE.CylinderGeometry(1.6, 1.8, 1.0, 20), 1.2), ctx.surf('tembok'), 0, 0.5, 0));
    g.add(ctx.solid(new ctx.THREE.CylinderGeometry(1.25, 1.25, 0.05, 20), ctx.holeMat, 0, 0.98, 0));
    [-1.4, 1.4].forEach((x) => g.add(ctx.solid(ctx.boxGeo(0.22, 2.2, 0.22, 1), ctx.surf('kayu'), x, 1.5, 0)));
    g.add(ctx.solid(ctx.boxGeo(3.1, 0.2, 0.28, 1), ctx.surf('kayu'), 0, 2.55, 0));
    ctx.colliders.push({ x: k.x, z: k.z, r: 2.1 });
    return { doorDist: 3.4, signY: 5 };
  },
  // Tugu batu di atas kubur Rahel (Kejadian 35:20)
  kuburRahel: (k, ctx) => {
    const g = placed(ctx, k);
    const stone = ctx.surf('batu-bait', [0.96, 0.92, 0.86]);
    g.add(ctx.solid(ctx.boxGeo(4, 0.8, 2.6, 2), stone, 0, 0.4, 0));
    for (let i = 0; i < 5; i++) g.add(ctx.solid(ctx.boxGeo(1.1 - i * 0.08, 0.7, 1.1 - i * 0.08, 1.2), stone, 0, 1.15 + i * 0.7, 0));
    ctx.addBox(k.x, k.z, 2.2, 1.5, ctx.face);
    return { doorDist: 3.4, signY: 6.5 };
  },
  // Tiang tambatan kayu dengan keledai betina dan anaknya (Matius 21:2)
  tambatan: (k, ctx) => {
    const g = placed(ctx, k);
    const wood = ctx.surf('kayu');
    g.add(ctx.solid(ctx.boxGeo(0.22, 1.6, 0.22, 1), wood, 0, 0.8, 0));
    g.add(ctx.solid(ctx.boxGeo(2.6, 0.14, 0.14, 1), wood, 0, 1.3, 0));
    [-1.2, 1.2].forEach((x) => g.add(ctx.solid(ctx.boxGeo(0.16, 1.4, 0.16, 1), wood, x, 0.7, 0)));
    const c = Math.cos(ctx.face), s = Math.sin(ctx.face);
    const at = (lx, lz) => [k.x + lx * c + lz * s, k.z - lx * s + lz * c];
    [[-1.4, 1.3, 1.35], [1.3, 1.1, 0.95]].forEach(([lx, lz, hgt]) => { const [x, z] = at(lx, lz); if (ctx.prop('keledai', hgt, x, z, ctx.face + Math.PI / 2)) ctx.colliders.push({ x, z, r: 0.8 }); });
    ctx.colliders.push({ x: k.x, z: k.z, r: 1.5 });
    return { doorDist: 3.6, signY: 4.5 };
  },
  // Ranting pohon kurma dan pakaian yang dihamparkan di jalan (Matius 21:8)
  jalanHosana: (k, ctx) => {
    const leaf = ctx.mat(0x6F8A3A), cloths = [ctx.C.madder, ctx.C.indigo, ctx.C.linen, ctx.C.wool, ctx.C.olive].map((c) => ctx.mat(c));
    for (let i = 0; i < (ctx.lightMode ? 14 : 26); i++) {
      const x = k.x - 10 + ((i * 7.3) % 20), z = k.z - 1.6 + ((i * 3.1) % 3.2);
      const y = ctx.groundHeight(x, z) + 0.13;
      const isLeaf = i % 3 !== 0;
      const m = ctx.solid(isLeaf ? new ctx.THREE.BoxGeometry(1.6, 0.03, 0.35) : new ctx.THREE.BoxGeometry(1.1, 0.03, 0.8), isLeaf ? leaf : cloths[i % cloths.length], x, y, z);
      m.rotation.y = (i * 1.7) % Math.PI; m.castShadow = false; ctx.scene.add(m);
    }
    return { doorDist: 3, signY: 5, face: ctx.face + Math.PI / 2 };
  },
  // Pohon ara rimbun tanpa buah (Markus 11:13)
  pohonAra: (k, ctx) => { tintedTree(ctx, k.x, k.z, 5.2, 0x5F7A3A); return { doorDist: 3.2, signY: 7.5 }; },
  // Pohon ara hutan besar di pinggir jalan (Lukas 19:4)
  pohonZakheus: (k, ctx) => { tintedTree(ctx, k.x, k.z, 8.5, 0x617E3E, 0x9A8670); return { doorDist: 3.6, signY: 10.5 }; },
  // Batu tempat duduk di pinggir jalan, jubah yang ditanggalkan, dan mangkuk (Markus 10:50)
  tempatBartimeus: (k, ctx) => {
    const g = placed(ctx, k);
    const rock = ctx.solid(ctx.worldUV(new ctx.THREE.DodecahedronGeometry(0.7, 0), 1.2), ctx.surf('batu-bait'), 0, 0.35, 0);
    rock.scale.set(1.3, 0.6, 1); g.add(rock);
    const cloak = ctx.solid(new ctx.THREE.BoxGeometry(1.4, 0.06, 0.9), ctx.mat(ctx.C.wool), 1.3, 0.05, 0.4); cloak.rotation.y = 0.5; g.add(cloak);
    g.add(ctx.solid(new ctx.THREE.CylinderGeometry(0.22, 0.14, 0.12, 12), ctx.mat(0x9C6B45), -0.9, 0.06, 0.6));
    ctx.colliders.push({ x: k.x, z: k.z, r: 1 });
    return { doorDist: 2.8, signY: 4 };
  },
  // Mata air: kolam batu bundar (2 Raja-raja 2:21)
  // Bukit reruntuhan Yerikho lama (Tell es-Sultan) di samping mata air: gundukan tanah dengan sisa tembok batu
  // yang runtuh dan batu-batu besar terguling di lerengnya (Yosua 6:20)
  yerikhoLama: (k, ctx) => {
    const g = placed(ctx, k);
    const earth = ctx.surf('tanah', [0.95, 0.88, 0.76]), stone = ctx.surf('tembok', [0.9, 0.85, 0.76]);
    const mound = ctx.solid(ctx.rockGeo(13, 0.18, 6), earth, 0, -2.2, -2);
    mound.scale.set(1.15, 0.42, 0.9); g.add(mound);
    // Sisa tembok kota: potongan-potongan tembok berlainan tinggi melingkar di puncak bukit
    const top = 13 * 0.42 - 2.2 - 0.6;
    for (let i = 0; i < 14; i++) {
      if (i % 4 === 3) continue; // tembok yang sudah runtuh sama sekali
      const a = (i / 14) * Math.PI * 2, r = 8.6;
      const h = 0.8 + ((i * 37) % 10) / 6;
      const seg = ctx.solid(ctx.boxGeo(3.6, h, 0.9, 1.5), stone, Math.cos(a) * r * 1.1, top + h / 2 - 0.3, Math.sin(a) * r * 0.85 - 2);
      seg.rotation.y = -a - Math.PI / 2; g.add(seg);
    }
    // Batu-batu tembok yang terguling ke lereng
    [[-6, 6, 0.9], [4, 7.5, 1.1], [9, 4, 0.8], [-10, 2, 1.0], [1, 9.5, 0.7], [-3, 8.6, 0.6]].forEach(([x, z, sc], i) => {
      const b = ctx.solid(ctx.boxGeo(1.4 * sc, 0.9 * sc, 1.0 * sc, 1.5), stone, x, 0.4 * sc, z);
      b.rotation.set(0.3 * i, 0.9 * i, 0.2 * i); g.add(b);
    });
    ctx.colliders.push({ x: k.x - Math.sin(ctx.face) * 2, z: k.z - Math.cos(ctx.face) * 2, r: 11.5 });
    return { doorDist: 13.5, signY: 9 };
  },
  // Istana musim dingin Herodes di tepi lembah: tembok keliling batu potong, aula bertiang di belakang,
  // taman berpohon kurma, kolam renang besar, dan saluran air bertiang dari arah barat (belakang istana)
  istanaHerodes: (k, ctx) => {
    const g = placed(ctx, k);
    const T = ctx.THREE, cut = ctx.surf('batu-bait'), plaster = ctx.surf('plester', [1, 0.98, 0.94]), wood = ctx.surf('kayu');
    const sin = Math.sin(ctx.face), cos = Math.cos(ctx.face);
    const world = (lx, lz) => [k.x + lx * cos + lz * sin, k.z - lx * sin + lz * cos];
    // Kotak di grup (koordinat lokal) yang juga menjadi penghalang
    const block = (w, h, d, m, lx, y, lz, solidBox = true) => {
      g.add(ctx.solid(ctx.boxGeo(w, h, d, 2), m, lx, y, lz));
      if (solidBox) { const [wx, wz] = world(lx, lz); ctx.addBox(wx, wz, w / 2 + 0.1, d / 2 + 0.1, ctx.face); }
    };
    const W = 44, D = 34, wallH = 3.4;
    block(W, 6, D, cut, 0, -3.05, 0, false); // lantai istana (alas di lereng)
    // Tembok keliling dengan gerbang 6 m di depan (menghadap kota)
    block(W, wallH, 0.9, cut, 0, wallH / 2, -D / 2);
    block(0.9, wallH, D, cut, -W / 2, wallH / 2, 0);
    block(0.9, wallH, D, cut, W / 2, wallH / 2, 0);
    block((W - 6) / 2, wallH, 0.9, cut, -(W + 6) / 4, wallH / 2, D / 2);
    block((W - 6) / 2, wallH, 0.9, cut, (W + 6) / 4, wallH / 2, D / 2);
    [-3.6, 3.6].forEach((x) => block(1.6, wallH + 1.6, 1.6, cut, x, (wallH + 1.6) / 2, D / 2));
    // Aula bertiang di sisi belakang: dinding plester putih, deretan tiang di depan, atap datar
    const hallZ = -D / 2 + 7.5, hallH = 6.5;
    block(30, 0.6, 12, cut, 0, 0.3, hallZ, false);
    block(30, hallH, 0.6, plaster, 0, hallH / 2 + 0.6, hallZ - 5.7);
    block(0.6, hallH, 12, plaster, -14.7, hallH / 2 + 0.6, hallZ);
    block(0.6, hallH, 12, plaster, 14.7, hallH / 2 + 0.6, hallZ);
    for (let i = 0; i < 9; i++) {
      const x = -13 + i * 3.25;
      g.add(ctx.solid(ctx.worldUV(new T.CylinderGeometry(0.38, 0.45, hallH, 14), 1.5), cut, x, hallH / 2 + 0.6, hallZ + 5.6));
      const [wx, wz] = world(x, hallZ + 5.6); ctx.colliders.push({ x: wx, z: wz, r: 0.5 });
    }
    g.add(ctx.solid(ctx.boxGeo(31, 0.7, 13, 2), plaster, 0, hallH + 0.95, hallZ));
    g.add(ctx.solid(ctx.boxGeo(31.4, 0.3, 13.4, 2), ctx.mat(0xC8B08A), 0, hallH + 1.45, hallZ));
    g.add(ctx.solid(new T.BoxGeometry(2.4, 3.6, 0.08), ctx.holeMat, 0, 2.4, hallZ - 5.35)); // pintu dalam
    // Kolam renang besar (kanan depan) dengan tepi batu dan anak tangga
    const poolX = 10, poolZ = 7, pw = 15, pd = 8.5;
    block(pw + 1.6, 1.1, 0.8, cut, poolX, 0.25, poolZ - pd / 2 - 0.4);
    block(pw + 1.6, 1.1, 0.8, cut, poolX, 0.25, poolZ + pd / 2 + 0.4);
    block(0.8, 1.1, pd, cut, poolX - pw / 2 - 0.4, 0.25, poolZ);
    block(0.8, 1.1, pd, cut, poolX + pw / 2 + 0.4, 0.25, poolZ);
    const water = new T.Mesh(new T.PlaneGeometry(pw, pd), ctx.mat(ctx.C.water, { transparent: true, opacity: 0.88 }));
    water.rotation.x = -Math.PI / 2; water.position.set(poolX, 0.35, poolZ); g.add(water);
    { const [wx, wz] = world(poolX, poolZ); ctx.addBox(wx, wz, pw / 2, pd / 2, ctx.face); }
    // Taman berumput dengan pohon kurma (kiri depan)
    const lawn = new T.Mesh(new T.PlaneGeometry(14, 10), ctx.mat(0x8E9E5C));
    lawn.rotation.x = -Math.PI / 2; lawn.position.set(-11, 0.06, 7); lawn.receiveShadow = true; g.add(lawn);
    [[-16, 3], [-6, 3], [-16, 11], [-6, 11]].forEach(([lx, lz], i) => {
      const [wx, wz] = world(lx, lz);
      const p = ctx.prop('kurma', 6.5 + (i % 2), wx, wz, i * 1.3, ctx.y + 0.05);
      if (p) ctx.colliders.push({ x: wx, z: wz, r: 0.5 });
    });
    // Saluran air di atas deretan tiang batu, masuk dari belakang istana (arah lembah di barat)
    const chanY = wallH + 2.4, piers = [];
    for (let i = 0; i < 12; i++) {
      const lz = -D / 2 - 3 - i * 4.2, [wx, wz] = world(-14, lz);
      const gy = ctx.groundHeight(wx, wz) - ctx.y, h = chanY - gy;
      if (h > 0.4) g.add(ctx.solid(ctx.boxGeo(1.1, h, 1.1, 2), cut, -14, gy + h / 2 - 0.5, lz));
      piers.push([wx, wz]);
    }
    const chanLen = 12 * 4.2 + 3;
    g.add(ctx.solid(ctx.boxGeo(1.6, 0.9, chanLen, 2), cut, -14, chanY + 0.2, -D / 2 - chanLen / 2 + 1));
    const ch = new T.Mesh(new T.PlaneGeometry(0.9, chanLen), ctx.mat(ctx.C.water, { transparent: true, opacity: 0.85 }));
    ch.rotation.x = -Math.PI / 2; ch.position.set(-14, chanY + 0.67, -D / 2 - chanLen / 2 + 1); g.add(ch);
    ctx.addLine(piers[0][0], piers[0][1], piers[piers.length - 1][0], piers[piers.length - 1][1], 0.8);
    return { doorDist: D / 2 + 3, signY: 13 };
  },
  mataAirElisa: (k, ctx) => { ctx.pool(k.x, k.z, 7, 7, true); return { doorDist: 6, signY: 5 }; },
  // Batu penanda jalan (Lukas 24:13)
  jalanEmaus: (k, ctx) => {
    const g = placed(ctx, k);
    const stone = ctx.surf('batu-bait', [0.92, 0.88, 0.82]);
    g.add(ctx.solid(ctx.worldUV(new ctx.THREE.CylinderGeometry(0.4, 0.45, 1.6, 12), 1), stone, 0, 0.8, 0));
    const bench = ctx.solid(ctx.boxGeo(2.2, 0.5, 0.7, 1.2), stone, 2.2, 0.25, 0.4); g.add(bench);
    ctx.colliders.push({ x: k.x, z: k.z, r: 0.7 });
    return { doorDist: 3, signY: 4.5 };
  },
  tanda: () => ({ doorDist: 2.5, signY: 4 }),
};
