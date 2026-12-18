// Tokoh berpakaian zaman Alkitab, dipakai bersama oleh Logos World (kota-logos.js) dan Menara Pantau (menara-pantau.js).
// Model tokoh beranimasi (Quaternius, CC0, public/assets/kota/models) diberi warna kain, jubah panjang, ikat pinggang,
// kain penutup kepala, dan janggut.
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

// Warna kain dan rambut zaman itu (pewarna alami: linen, wol, cokelat, nila, merah kesumba)
export const CLOTH = {
  linen: 0xE9DFC8, wool: 0xA79A82, brown: 0x7A5638, indigo: 0x34476B, madder: 0x9A3B2A, olive: 0x6E6A3C, white: 0xF4F0E6,
  hair: 0x2A1E16, sandal: 0x5C4330
};
export const SKINS = [0xC99A6E, 0xB5835A, 0xD4A77C, 0xA97650];
export const TUNICS = [CLOTH.linen, CLOTH.wool, CLOTH.brown, CLOTH.indigo, CLOTH.madder, CLOTH.olive];

// Ukuran asli model diubah ke tinggi tertentu (meter); titik bawah tepat di tanah
export function fitModel(gltf, height) {
  if (!gltf) return null;
  if (!gltf.userData.fit) {
    gltf.scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(gltf.scene, true);
    gltf.userData.fit = { box, center: box.getCenter(new THREE.Vector3()), size: box.getSize(new THREE.Vector3()) };
  }
  const f = gltf.userData.fit;
  return { g: gltf, scale: height / f.size.y, center: f.center, minY: f.box.min.y };
}

// Nama animasi di model Quaternius ("HumanArmature|Man_Walk", "...|Female_Death", dst.)
const ANIMS = { idle: /(^|_|\|)Idle$/, walk: /_Walk$|\|Walk$/, run: /_Run$|\|Run$/, jump: /_Jump$|\|Jump$/, death: /_Death$/, clap: /_Clapping$/ };
const ONCE = ['jump', 'death'];

// gltf = model 'pria' atau 'wanita' yang sudah dimuat; model = nama model itu (menentukan kerudung dan janggut).
// makeTag(name, tagBg, height) boleh mengembalikan Sprite papan nama (atau null). Mengembalikan null jika model tidak ada.
export function makePerson(gltf, { model = 'pria', tunic = CLOTH.linen, sash = CLOTH.brown, headCloth = CLOTH.linen, skin = SKINS[0], beard = model === 'pria', name = null, tagBg = 'rgba(18,24,88,0.75)', height = 1.75 } = {}, makeTag = null) {
  const info = fitModel(gltf, height);
  if (!info) return null;
  const body = SkeletonUtils.clone(info.g.scene);
  body.position.set(-info.center.x * info.scale, -info.minY * info.scale, -info.center.z * info.scale);
  body.scale.setScalar(info.scale);
  const group = new THREE.Group();
  group.add(body);
  // Warna kain: baju dan celana menjadi tunik, sepatu menjadi sandal kulit
  const recolor = (m) => {
    const c = m.clone(), n = m.name || '';
    if (/Shirt|Dress|Pants/.test(n)) c.color.setHex(/Pants/.test(n) ? new THREE.Color(tunic).multiplyScalar(0.85).getHex() : tunic);
    else if (/Socks|Shoes/.test(n)) c.color.setHex(CLOTH.sandal);
    else if (/Hair/.test(n)) c.color.setHex(CLOTH.hair);
    else if (/Skin/.test(n)) c.color.setHex(skin);
    return c;
  };
  body.traverse((o) => {
    if (!o.isMesh) return;
    o.material = Array.isArray(o.material) ? o.material.map(recolor) : recolor(o.material);
    o.castShadow = true; o.frustumCulled = false;
  });
  group.updateMatrixWorld(true);
  const hips = body.getObjectByName('Hips'), headBone = body.getObjectByName('Head'), neck = body.getObjectByName('Neck');
  const wp = (o) => o.getWorldPosition(new THREE.Vector3());
  const top = height;
  const hipY = hips ? wp(hips).y : height * 0.52;
  const headY = headBone ? wp(headBone).y : height * 0.86;
  const fabric = (color) => new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide });
  const attach = (bone, obj) => { group.add(obj); obj.updateMatrixWorld(true); if (bone) bone.attach(obj); };
  // Jubah panjang dari pinggang sampai mata kaki
  const robeLen = hipY + 0.12 - 0.06;
  const pts = [new THREE.Vector2(0.17, 0), new THREE.Vector2(0.2, -robeLen * 0.25), new THREE.Vector2(0.25, -robeLen * 0.7), new THREE.Vector2(0.3, -robeLen)];
  const robe = new THREE.Mesh(new THREE.LatheGeometry(pts, 14), fabric(tunic));
  robe.position.set(0, hipY + 0.12, 0); robe.castShadow = true;
  attach(hips, robe);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.022, 6, 18), new THREE.MeshLambertMaterial({ color: sash }));
  belt.rotation.x = Math.PI / 2; belt.position.set(0, hipY + 0.08, 0);
  attach(hips, belt);
  // Kain selempang menutupi bahu dan punggung, berwarna penanda (diri sendiri: Accent)
  const torso = body.getObjectByName('Torso') || neck;
  const shoulderY = headY - 0.05, mantleLen = Math.max(0.3, shoulderY - hipY - 0.05);
  const mantle = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.23, mantleLen, 16, 1, true, Math.PI * 0.42, Math.PI * 1.16), fabric(sash));
  mantle.position.set(0, shoulderY - mantleLen / 2, -0.02); mantle.castShadow = true;
  attach(torso, mantle);
  // Kain penutup kepala (laki-laki: sampai bahu + tali kepala; perempuan: kerudung panjang)
  const headR = Math.max(0.1, (top - headY) * 0.55);
  const cy = headY + (top - headY) * 0.48;
  const cloth = new THREE.Group();
  cloth.add(new THREE.Mesh(new THREE.SphereGeometry(headR * 1.18, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), fabric(headCloth)));
  const drapeLen = model === 'wanita' ? 0.55 : 0.32;
  const drape = new THREE.Mesh(new THREE.CylinderGeometry(headR * 1.16, headR * 1.55, drapeLen, 14, 1, true, Math.PI * 0.55, Math.PI * 0.9), fabric(headCloth));
  drape.position.y = -drapeLen / 2;
  cloth.add(drape);
  if (model === 'pria') {
    const cord = new THREE.Mesh(new THREE.TorusGeometry(headR * 1.12, 0.022, 6, 16), new THREE.MeshLambertMaterial({ color: 0x2A2420 }));
    cord.rotation.x = Math.PI / 2; cord.position.y = headR * 0.35; cloth.add(cord);
  }
  cloth.position.set(0, cy, 0);
  cloth.traverse((o) => { o.castShadow = true; });
  attach(headBone, cloth);
  if (beard) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.62, 10, 8), new THREE.MeshLambertMaterial({ color: CLOTH.hair }));
    b.scale.set(1, 1.05, 0.7); b.position.set(0, cy - headR * 0.72, headR * 0.62);
    attach(headBone, b);
  }
  // Animasi: diam, jalan, lari, lompat, jatuh (Death), tepuk tangan
  const mixer = new THREE.AnimationMixer(body);
  const actions = {};
  Object.entries(ANIMS).forEach(([key, re]) => {
    const clip = info.g.animations.find((a) => re.test(a.name) && !/Running|Gun|Sword/.test(a.name));
    if (clip) actions[key] = mixer.clipAction(clip);
  });
  ONCE.forEach((k) => { if (actions[k]) { actions[k].setLoop(THREE.LoopOnce); actions[k].clampWhenFinished = true; } });
  let current = null;
  const person = {
    group, mixer, height,
    play(kind, timeScale = 1) {
      const next = actions[kind] || actions.idle;
      if (!next) return;
      next.timeScale = timeScale;
      if (current === next) return;
      next.reset().fadeIn(0.18).play();
      if (current) current.fadeOut(0.18);
      current = next;
    },
    update(dt) { mixer.update(dt); }
  };
  person.play('idle');
  if (name !== null && makeTag) {
    const tag = makeTag(name, tagBg, height);
    if (tag) { group.add(tag); person.tag = tag; }
  }
  return person;
}
