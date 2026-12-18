// Suasana kampung dan bangunan khas di kota-kota sekitar Yerusalem (data di kota-desa.js, DESA.life):
// tungku roti (tabun), tempat pengirikan gandum, alat pemeras zaitun, kandang domba, pagar batu di tepi ladang,
// teras batu di lereng dan ladang gandum (Betlehem), bukit benteng Herodium di cakrawala (Betlehem), kebun balsam
// bertembok dan pos cukai (Yerikho). Dipanggil kota-logos.js sebelum rumah-rumah dibangun, sehingga rumah dan pohon
// tidak menimpanya. Mengembalikan daftar kawasan yang tidak boleh ditempati rumah/pohon ({ x, z, r } atau persegi).

export function buildDesaLife(D, ctx) {
  const L = D.life;
  const reserved = [];
  if (!L) return reserved;
  const { THREE: T, scene, colliders, addBox, addLine, surf, solid, boxGeo, worldUV, mat, label, prop, groundHeight, rand, mergeGeometries, lightMode } = ctx;
  // Tempat kosong menurut kota-logos.js, ditambah kawasan yang sudah dipakai di modul ini
  const freeSpot = (x, z, rad, inside) => ctx.freeSpot(x, z, rad, inside) && !inReserved(reserved, x, z, rad);
  const stoneParts = []; // potongan tembok batu rendah, digabung menjadi satu benda di akhir
  const stoneMat = surf('tembok', [0.92, 0.88, 0.8]);
  const add = (m) => { m.castShadow = true; m.receiveShadow = true; scene.add(m); return m; };
  const at = (geo, m, x, y, z) => add(solid(geo, m, x, y, z));

  // Cari tempat kosong di sekitar titik jangkar (melingkar keluar sampai 16 m)
  function near(x0, z0, rad) {
    for (let r = 0; r <= 16; r += 2) {
      const steps = r ? 10 : 1;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2 + r;
        const x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r;
        if (freeSpot(x, z, rad, null)) return [x, z];
      }
    }
    return null;
  }
  // Tembok batu rendah sepanjang busur lingkaran (pagar ladang, teras); celah di jalan, rumah, dan acak
  function arcWall(cx, cz, R, a0, a1, h, gapEvery = 22) {
    const step = 1.05 / R;
    let run = null, sinceGap = 0;
    const close = (a) => { if (run !== null) { addLine(cx + Math.cos(run) * R, cz + Math.sin(run) * R, cx + Math.cos(a) * R, cz + Math.sin(a) * R, 0.35); run = null; } };
    for (let a = a0; a < a1; a += step) {
      const x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R;
      sinceGap++;
      const gap = sinceGap > gapEvery && rand() < 0.25;
      if (gap) sinceGap = -3;
      if (gap || sinceGap < 0 || !freeSpot(x, z, 0.6, null)) { close(a); continue; }
      const geo = boxGeo(1.08, h, 0.55, 1.5);
      geo.rotateY(-(a + Math.PI / 2));
      geo.translate(x, groundHeight(x, z) + h / 2 - 0.15, z);
      stoneParts.push(geo);
      if (run === null) run = a;
    }
    close(a1);
  }

  // ---------- Ladang gandum/jelai: permukaan keemasan mengikuti tanah, dengan beberapa berkas gandum ----------
  (L.wheat || []).forEach(([cx, cz, w, d, rot]) => {
    const segX = Math.ceil(w / 3), segZ = Math.ceil(d / 3);
    const geo = new T.PlaneGeometry(w, d, segX, segZ);
    geo.rotateX(-Math.PI / 2);
    geo.rotateY(rot);
    const pos = geo.attributes.position, colors = [];
    const gold = new T.Color(0xD9B862), pale = new T.Color(0xC9B27A);
    for (let i = 0; i < pos.count; i++) {
      const x = cx + pos.getX(i), z = cz + pos.getZ(i);
      pos.setXYZ(i, x, groundHeight(x, z) + 0.12, z);
      const c = gold.clone().lerp(pale, (Math.sin(x * 0.7) * Math.cos(z * 0.5) + 1) / 2);
      colors.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const field = new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true }));
    field.receiveShadow = true; scene.add(field);
    for (let i = 0; i < (lightMode ? 3 : 6); i++) {
      const lx = (rand() - 0.5) * w * 0.8, lz = (rand() - 0.5) * d * 0.8;
      const x = cx + lx * Math.cos(rot) + lz * Math.sin(rot), z = cz - lx * Math.sin(rot) + lz * Math.cos(rot);
      at(new T.ConeGeometry(0.4, 1.2, 8), mat(0xC9A24E), x, groundHeight(x, z) + 0.6, z);
    }
    reserved.push({ x0: cx - Math.max(w, d) / 2, x1: cx + Math.max(w, d) / 2, z0: cz - Math.max(w, d) / 2, z1: cz + Math.max(w, d) / 2 });
  });

  // ---------- Benda-benda kampung ----------
  const BUILD = {
    // Tungku roti tanah liat (tabun) berbentuk kubah, dengan kayu bakar dan kendi
    tungku: { rad: 1.8, make(x, z) {
      const y = groundHeight(x, z);
      const dome = at(new T.SphereGeometry(0.95, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), surf('lumpur', [0.95, 0.8, 0.66]), x, y - 0.05, z);
      dome.scale.y = 1.1;
      const hole = new T.Mesh(new T.CircleGeometry(0.28, 12), mat(0x24190F)); hole.position.set(x, y + 0.42, z + 0.88); scene.add(hole);
      for (let i = 0; i < 3; i++) {
        const log = at(new T.CylinderGeometry(0.07, 0.07, 1.1, 6), surf('kayu'), x + 1.2, y + 0.08 + i * 0.12, z - 0.3 + i * 0.12);
        log.rotation.z = Math.PI / 2; log.rotation.y = 0.3 * i;
      }
      prop('kendi', 0.45, x - 1.1, z + 0.4, 0.5);
      colliders.push({ x, z, r: 1.1 });
    } },
    // Tempat pengirikan: lantai batu bundar dengan tumpukan gandum dan papan pengirik kayu
    pengirikan: { rad: 4.6, make(x, z) {
      const y = groundHeight(x, z);
      at(worldUV(new T.CylinderGeometry(3.8, 3.9, 0.5, 30), 1.5), surf('batu-bait', [0.88, 0.84, 0.76]), x, y + 0.02, z);
      const heap = at(new T.ConeGeometry(1.5, 1.1, 18), mat(0xD8B45A), x + 1.2, y + 0.8, z - 0.6);
      heap.scale.z = 0.8;
      const sled = at(boxGeo(1.8, 0.14, 0.9, 1), surf('kayu'), x - 1.3, y + 0.34, z + 0.8);
      sled.rotation.y = 0.6;
      [[-2.6, 1.8], [2.4, 2.2]].forEach(([dx, dz]) => { const sh = at(new T.ConeGeometry(0.35, 1.0, 8), mat(0xC9A24E), x + dx, y + 0.75, z + dz); sh.rotation.z = 0.15; });
      colliders.push({ x: x + 1.2, z: z - 0.6, r: 1.4 });
      reserved.push({ x, z, r: 4.2 });
    } },
    // Alat pemeras zaitun: bak batu dengan batu giling tegak dan tuasnya, tiang penekan dengan batu pemberat, tempayan
    pemeras: { rad: 4.2, make(x, z) {
      const y = groundHeight(x, z), stone = surf('batu-bait', [0.86, 0.82, 0.76]);
      at(worldUV(new T.CylinderGeometry(1.6, 1.7, 0.9, 24), 1.5), stone, x, y + 0.4, z);
      const wheel = at(worldUV(new T.CylinderGeometry(0.8, 0.8, 0.5, 20), 1.2), stone, x + 0.55, y + 1.65, z);
      wheel.rotation.z = Math.PI / 2;
      at(new T.CylinderGeometry(0.12, 0.12, 1.6, 8), surf('kayu'), x, y + 1.6, z);
      const beam = at(boxGeo(3.6, 0.16, 0.16, 1), surf('kayu'), x + 1.2, y + 1.65, z); beam.rotation.y = 0.05;
      // Penekan: dua tiang batu, balok kayu panjang, dan dua batu pemberat bergantung
      [-0.5, 0.5].forEach((dz) => at(boxGeo(0.5, 2.2, 0.5, 1.5), stone, x - 2.6, y + 1.1, z + 2 + dz));
      const lever = at(boxGeo(4.2, 0.22, 0.24, 1), surf('kayu'), x - 0.7, y + 1.5, z + 2); lever.rotation.z = -0.12;
      [0.9, 1.4].forEach((dx) => at(new T.CylinderGeometry(0.32, 0.32, 0.55, 12), stone, x + dx, y + 0.75, z + 2));
      prop('tempayan', 0.85, x - 1.9, z - 1.4, 0.4);
      prop('tempayan', 0.75, x - 1.1, z - 1.9, 1.2);
      colliders.push({ x, z, r: 1.8 }, { x: x - 2.6, z: z + 2, r: 0.8 });
    } },
    // Kandang domba: pagar batu rendah melingkar dengan pintu, atap teduh kayu, dan domba di dalamnya
    kandang: { rad: 5.6, make(x, z) {
      arcWall(x, z, 4.4, 0.9, 0.9 + Math.PI * 2 - 1.1, 1.0, 999);
      const y = groundHeight(x, z);
      [[-1.5, -3.2], [1.5, -3.2]].forEach(([dx, dz]) => at(boxGeo(0.18, 2.0, 0.18, 1), surf('kayu'), x + dx, y + 1.0, z + dz));
      const roof = at(boxGeo(3.6, 0.12, 2.2, 1), surf('kayu', [0.85, 0.75, 0.6]), x, y + 2.0, z - 3.0); roof.rotation.x = 0.15;
      const n = lightMode ? 2 : 4;
      for (let i = 0; i < n; i++) {
        const s = prop('domba', 0.8, x - 1.6 + i * 1.1, z + (i % 2 ? 1 : -0.6), rand() * 6);
        if (s) s.traverse((o) => { if (o.isSkinnedMesh) o.frustumCulled = false; });
      }
      reserved.push({ x, z, r: 5 });
    } },
  };
  (L.items || []).forEach(([type, x, z]) => {
    const b = BUILD[type];
    const p = b && near(x, z, b.rad);
    if (p) b.make(p[0], p[1]);
  });

  // ---------- Pagar batu di tepi ladang ----------
  (L.fences || []).forEach(([cx, cz, r]) => arcWall(cx, cz, r + 3, 0, Math.PI * 2, 0.9));

  // ---------- Teras batu di lereng (Betlehem) ----------
  if (L.terraces) L.terraces.radii.forEach((R) => arcWall(0, 0, R, L.terraces.from, L.terraces.to, 1.1, 30));

  // ---------- Herodium: bukit kerucut buatan dengan benteng bundar di puncaknya, jauh di cakrawala ----------
  if (L.herodium) {
    const { x, z } = L.herodium, y = Math.min(groundHeight(x, z), groundHeight(x * 0.7, z * 0.7)) - 4;
    const earth = surf('tanah', [0.95, 0.86, 0.72]);
    at(worldUV(new T.CylinderGeometry(13, 40, 30, 36), 6), earth, x, y + 15, z);
    at(worldUV(new T.CylinderGeometry(12.5, 12.5, 5, 30, 1, true), 3), surf('tembok', [0.9, 0.84, 0.74]), x, y + 32, z);
    [[0, 1], [1, 0], [0, -1], [-1, 0]].forEach(([dx, dz], i) => {
      const r = i === 0 ? 3.6 : 2.4, h = i === 0 ? 9 : 6.5;
      at(worldUV(new T.CylinderGeometry(r, r, h, 16), 3), surf('tembok', [0.9, 0.84, 0.74]), x + dx * 12.5, y + 29.5 + h / 2, z + dz * 12.5);
    });
    const sign = label(['HERODIUM', 'Benteng istana Herodes'], { bg: 'rgba(22,163,74,0.9)', sub: '#FFFFFF' });
    sign.position.set(x, y + 52, z); sign.scale.multiplyScalar(2.6); scene.add(sign);
  }

  // ---------- Kebun balsam bertembok (Yerikho) ----------
  if (L.balsam) {
    const { x: bx, z: bz, w, d } = L.balsam, h = 1.4;
    const side = (x1, z1, x2, z2, gapMid) => {
      const len = Math.hypot(x2 - x1, z2 - z1), ux = (x2 - x1) / len, uz = (z2 - z1) / len;
      let run = null;
      for (let s = 0; s < len; s += 1) {
        const mid = s + 0.5, open = gapMid && Math.abs(mid - len / 2) < 2.5;
        const x = x1 + ux * mid, z = z1 + uz * mid;
        if (open) { if (run !== null) { addLine(x1 + ux * run, z1 + uz * run, x1 + ux * s, z1 + uz * s, 0.35); run = null; } continue; }
        const geo = boxGeo(Math.abs(ux) > 0.5 ? 1.02 : 0.6, h, Math.abs(ux) > 0.5 ? 0.6 : 1.02, 1.5);
        geo.translate(x, groundHeight(x, z) + h / 2 - 0.15, z); stoneParts.push(geo);
        if (run === null) run = s;
      }
      if (run !== null) addLine(x1 + ux * run, z1 + uz * run, x2, z2, 0.35);
    };
    const x0 = bx - w / 2, x1 = bx + w / 2, z0 = bz - d / 2, z1 = bz + d / 2;
    side(x0, z0, x1, z0, true); side(x1, z0, x1, z1); side(x1, z1, x0, z1); side(x0, z1, x0, z0);
    // Barisan perdu balsam (digabung menjadi satu benda)
    const bushes = [];
    for (let x = x0 + 2.5; x < x1 - 1.5; x += 2.6) for (let z = z0 + 3; z < z1 - 1.5; z += 2.8) {
      const g = new T.IcosahedronGeometry(0.6 + ((x * 13 + z * 7) % 3) * 0.08, 0);
      g.scale(1, 0.8, 1); g.translate(x, groundHeight(x, z) + 0.55, z); bushes.push(g);
    }
    if (bushes.length) add(new T.Mesh(mergeGeometries(bushes), mat(0x5E7A3A, { flatShading: true })));
    const sign = label(['KEBUN BALSAM', 'Yerikho'], { bg: 'rgba(22,163,74,0.9)', sub: '#FFFFFF' });
    sign.position.set(bx, groundHeight(bx, z0) + 4.5, z0 - 1); sign.scale.multiplyScalar(0.85); scene.add(sign);
    reserved.push({ x0: x0 - 2, x1: x1 + 2, z0: z0 - 2, z1: z1 + 2 });
  }

  // ---------- Pos cukai (Yerikho): meja di bawah atap kain, peti, uang, dan timbangan ----------
  if (L.cukai) {
    const { x, z } = L.cukai, y = groundHeight(x, z), wood = surf('kayu');
    at(boxGeo(2.6, 0.9, 1.0, 1), wood, x, y + 0.45, z);
    [[-1.6, -0.9], [1.6, -0.9], [-1.6, 3.0], [1.6, 3.0]].forEach(([dx, dz]) => at(boxGeo(0.16, 2.7, 0.16, 1), wood, x + dx, y + 1.35, z + dz));
    const cloth = at(new T.BoxGeometry(3.6, 0.06, 4.4), mat(0x9A3B2A), x, y + 2.75, z + 1.05); cloth.rotation.x = -0.08;
    for (let i = 0; i < 5; i++) at(new T.CylinderGeometry(0.09, 0.09, 0.03, 10), mat(0xC9A227, { emissive: 0x3A2A00 }), x - 0.6 + i * 0.18, y + 0.92 + (i % 2) * 0.03, z - 0.1);
    at(new T.CylinderGeometry(0.03, 0.03, 0.6, 6), mat(0x6B5A3A), x + 0.7, y + 1.2, z);
    const arm = at(boxGeo(0.7, 0.04, 0.04, 1), mat(0x6B5A3A), x + 0.7, y + 1.5, z); arm.rotation.z = 0.05;
    prop('peti', 0.7, x - 2.2, z + 0.6, 0.3);
    prop('tempayan', 0.8, x + 2.2, z + 1.4, 0);
    addBox(x, z, 1.4, 0.6);
    const sign = label(['POS CUKAI', 'Jalan ke Yordan'], { bg: 'rgba(18,24,88,0.88)', sub: '#FFC107' });
    sign.position.set(x, y + 4.6, z + 1); sign.scale.multiplyScalar(0.8); scene.add(sign);
    reserved.push({ x: x, z: z + 1, r: 3.5 });
  }

  if (stoneParts.length) add(new T.Mesh(mergeGeometries(stoneParts), stoneMat));
  return reserved;
}

/** Apakah titik (dengan jari-jari rad) menimpa kawasan yang sudah dipakai buildDesaLife. */
export function inReserved(list, x, z, rad) {
  return list.some((r) => (r.r !== undefined
    ? Math.hypot(x - r.x, z - r.z) < r.r + rad
    : x > r.x0 - rad && x < r.x1 + rad && z > r.z0 - rad && z < r.z1 + rad));
}
