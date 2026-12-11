import * as THREE from 'three';

export const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.75, ...o });
export const B = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, ...o });
export const geo = {
  box: (w, h, d) => new THREE.BoxGeometry(w, h, d),
  cyl: (a, b, h, s = 6) => new THREE.CylinderGeometry(a, b, h, s),
  ico: (r, d = 0) => new THREE.IcosahedronGeometry(r, d),
  cone: (r, h, s = 5) => new THREE.ConeGeometry(r, h, s),
  dod: (r) => new THREE.DodecahedronGeometry(r),
  tor: (r, t, a = 6, b = 16, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, a, b, arc),
};
export function mesh(g, mat, x = 0, y = 0, z = 0, parent, noShadow) {
  const m = new THREE.Mesh(g, mat);
  m.position.set(x, y, z);
  m.castShadow = !noShadow; m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
}

export const COL = {
  bone: 0xf6ead0, robe: 0x5a1e8c, robeDark: 0x3a1060, black: 0x1e1726, gold: 0xffc23a, cape: 0xb3162e,
  floorA: 0x6a46a8, floorB: 0x56378e, wall: 0x3d2466, pillar: 0x2a1748,
};
const gold = () => M(COL.gold, { metalness: 0.45, roughness: 0.35 });
const black = () => M(COL.black);

// ---------- Throne room ----------
export function buildArena(scene) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const g = cv.getContext('2d');
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    g.fillStyle = (i + j) % 2 ? '#6c48aa' : '#58398f'; g.fillRect(i * 64, j * 64, 64, 64);
    g.strokeStyle = '#3e2668'; g.lineWidth = 3; g.strokeRect(i * 64 + 1.5, j * 64 + 1.5, 61, 61);
    g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(i * 64 + 6, j * 64 + 6, 20, 6);
  }
  const tx = new THREE.CanvasTexture(cv); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(9, 6); tx.colorSpace = THREE.SRGBColorSpace;
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(36, 24), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.9 }));
  fl.rotation.x = -Math.PI / 2; fl.position.z = 2; fl.receiveShadow = true; scene.add(fl);
  // carpet runner from throne to the door
  const carpet = mesh(geo.box(15, 0.04, 2.3), M(0xc0203a), -0.5, 0.02, 0.1, scene, true);
  mesh(geo.box(15, 0.05, 0.16), M(COL.gold), -0.5, 0.03, 1.25, scene, true);
  mesh(geo.box(15, 0.05, 0.16), M(COL.gold), -0.5, 0.03, -1.05, scene, true);
  const wall = M(COL.wall), pil = M(COL.pillar), gd = gold(), ban = M(0xc8203a);
  mesh(geo.box(36, 10, 1), wall, 0, 5, -4.8, scene);
  for (let x = -14; x <= 14; x += 4) {
    mesh(geo.box(1.1, 8.5, 1.1), pil, x, 4.25, -4.0, scene);
    mesh(geo.cone(0.55, 1.1, 4), pil, x, 9, -4.0, scene).rotation.y = Math.PI / 4;
    mesh(geo.box(1.4, 0.4, 1.4), pil, x, 0.2, -4.0, scene);
  }
  // banners with a skull emblem
  for (const x of [-10, -2, 6]) {
    mesh(geo.box(1.7, 3.4, 0.1), ban, x, 5.2, -4.15, scene);
    mesh(geo.cone(0.85, 0.7, 3), ban, x, 3.2, -4.15, scene).rotation.set(0, 0, Math.PI);
    mesh(geo.box(1.9, 0.25, 0.16), gd, x, 6.95, -4.1, scene);
    const sk = mesh(geo.ico(0.38, 0), M(COL.bone), x, 5.5, -4.05, scene); sk.scale.set(1, 1, 0.5);
    mesh(geo.box(0.12, 0.1, 0.05), black(), x - 0.13, 5.52, -3.88, scene); mesh(geo.box(0.12, 0.1, 0.05), black(), x + 0.13, 5.52, -3.88, scene);
  }
  // stained-glass window glow
  const win = mesh(geo.box(2.2, 3.2, 0.05), B(0xffb05a), 2, 6.1, -4.25, scene, true);
  mesh(geo.cone(1.1, 1.0, 4), B(0xffb05a), 2, 8.15, -4.25, scene, true).rotation.y = Math.PI / 4;
  mesh(geo.box(0.12, 3.2, 0.1), black(), 2, 6.1, -4.2, scene, true); mesh(geo.box(2.2, 0.12, 0.1), black(), 2, 6.4, -4.2, scene, true);
  // torches
  const torches = [];
  for (const x of [-6, -14 + 4 * 4 + 0.0, 10]) {
    mesh(geo.cyl(0.12, 0.08, 0.6), M(0x553322), x, 3.6, -4.1, scene);
    const f = mesh(geo.cone(0.22, 0.55, 5), M(0xffa31a, { emissive: 0xff7a00, emissiveIntensity: 1.8 }), x, 4.15, -4.05, scene, true);
    const pl = new THREE.PointLight(0xff9a3a, 7, 10, 1.6); pl.position.set(x, 4.3, -3.3); scene.add(pl);
    torches.push({ f, pl, ph: Math.random() * 6 });
  }
  // throne
  const th = new THREE.Group(); th.position.set(-6.4, 0, -2.7); scene.add(th);
  mesh(geo.box(2.6, 0.5, 2.6), M(0x2a1748), 0, 0.25, 0.3, th);
  mesh(geo.box(2.4, 1.2, 2), M(0x7a1424), 0, 1.0, 0, th); mesh(geo.box(2.4, 4.2, 0.5), M(0x7a1424), 0, 2.4, -0.8, th);
  mesh(geo.box(2.6, 0.3, 0.6), gd, 0, 4.5, -0.8, th);
  for (const s of [-1, 1]) { mesh(geo.cone(0.3, 1, 4), gd, s * 1, 5.0, -0.8, th); mesh(geo.box(0.35, 1.3, 2), M(0x5a0e1a), s * 1.2, 1.4, 0, th); }
  mesh(geo.cone(0.35, 1.4, 4), gd, 0, 5.3, -0.8, th);
  const cush = mesh(geo.box(2.0, 0.25, 1.6), M(0x8a3ad0), 0, 1.7, 0.1, th);
  // rubble
  for (let i = 0; i < 9; i++) mesh(geo.ico(0.3 + Math.random() * 0.45), M(0x4a2e78), -14 + i * 3.4 + Math.random(), 0.15, -3.3 + Math.random() * 0.4, scene);
  // the door the hero comes through
  const door = new THREE.Group(); door.position.set(9.4, 0, 0.2); scene.add(door);
  mesh(geo.box(0.5, 4.8, 3.4), M(0x2a1748), 0, 2.4, 0, door);
  // a heavy wooden door with iron bands, in a gold frame
  for (let i = -1; i <= 1; i++) mesh(geo.box(0.14, 4.0, 0.78), M(i === 0 ? 0x7a4a26 : 0x6b3f22), -0.3, 2.0, i * 0.8, door, true);
  for (const y of [0.7, 2.0, 3.3]) mesh(geo.box(0.06, 0.2, 2.45), M(0x3a3444, { metalness: 0.5, roughness: 0.4 }), -0.39, y, 0, door, true);
  for (const z of [-1.35, 1.35]) mesh(geo.box(0.62, 4.6, 0.32), M(0xc9962a, { metalness: 0.35, roughness: 0.45 }), -0.05, 2.3, z, door, true);
  mesh(geo.box(0.62, 0.36, 3.05), M(0xc9962a, { metalness: 0.35, roughness: 0.45 }), -0.05, 4.5, 0, door, true);
  { const ring = mesh(geo.tor(0.18, 0.04, 6, 10), M(0xc9962a, { metalness: 0.5 }), -0.44, 1.9, -0.35, door, true); ring.rotation.y = Math.PI / 2; }
  return { torches, win };
}

export function buildCauldron(scene, x, z) {
  const c = new THREE.Group(); c.position.set(x, 0, z); scene.add(c);
  mesh(geo.cyl(0.85, 0.62, 1, 8), M(0x23202c, { roughness: 0.45, metalness: 0.3 }), 0, 0.55, 0, c);
  mesh(geo.tor(0.86, 0.09, 6, 8), M(0x2f2a38, { metalness: 0.4 }), 0, 1.04, 0, c).rotation.x = Math.PI / 2;
  const goo = mesh(geo.cyl(0.78, 0.78, 0.08, 8), M(0x7dff6a, { emissive: 0x3acc2a, emissiveIntensity: 0.9 }), 0, 1.0, 0, c, true);
  const bub = [];
  for (let i = 0; i < 5; i++) { const b = mesh(geo.ico(0.1 + Math.random() * 0.06), M(0xaaff99, { emissive: 0x55dd44 }), 0, 1.05, 0, c, true); b.userData.ph = Math.random(); b.userData.x = (Math.random() - 0.5) * 0.9; b.userData.z = (Math.random() - 0.5) * 0.9; bub.push(b); }
  for (const s of [-1, 1]) mesh(geo.box(0.15, 0.5, 0.15), M(0x23202c), s * 0.55, 0.1, 0, c);
  // little firewood
  for (let i = 0; i < 3; i++) { const l = mesh(geo.cyl(0.07, 0.07, 0.9, 5), M(0x6a4422), 0, 0.08, 0, c); l.rotation.set(Math.PI / 2, i * 1.05, 0); }
  const fire = mesh(geo.cone(0.3, 0.4, 5), M(0xff8a1a, { emissive: 0xff5a00, emissiveIntensity: 1.6 }), 0, 0.12, 0, c, true);
  const light = new THREE.PointLight(0x7dff6a, 4, 5, 1.5); light.position.set(0, 1.8, 0); c.add(light);
  const sign = makeLabelSprite('GLUE', '#7dff6a'); sign.position.set(0, 1.3, 0.7); c.add(sign);
  return { group: c, goo, bub, fire, light, sign };
}

export function buildChest(scene, x, z) {
  const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = 0.35; scene.add(c);
  const wood = M(0x7a4a22), band = gold();
  mesh(geo.box(1.5, 0.8, 1.0), wood, 0, 0.4, 0, c);
  for (const s of [-0.55, 0.55]) mesh(geo.box(0.1, 0.84, 1.04), band, s, 0.4, 0, c);
  const lid = new THREE.Group(); lid.position.set(0, 0.8, -0.5); c.add(lid);
  mesh(geo.box(1.52, 0.18, 1.02), wood, 0, 0.09, 0.5, lid);
  lid.rotation.x = -1.1;
  // bones sticking out
  const bonesInside = [];
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Group(); b.position.set(-0.5 + i * 0.25, 0.85, (i % 2 ? 0.15 : -0.15)); b.rotation.set(0.4 * (i % 2 ? 1 : -1), 0, 0.5 - i * 0.25); c.add(b);
    mesh(geo.cyl(0.06, 0.06, 0.6, 5), M(COL.bone), 0, 0, 0, b); mesh(geo.ico(0.1), M(COL.bone), 0, 0.3, 0, b); mesh(geo.ico(0.1), M(COL.bone), 0, -0.3, 0, b);
    bonesInside.push(b);
  }
  const sign = makeLabelSprite('SPARE BONES', '#fff1d6'); sign.position.set(0, 1.9, 0); c.add(sign);
  return { group: c, bonesInside, lid, sign };
}

export function makeLabelSprite(text, color) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
  const g = cv.getContext('2d');
  g.font = '900 64px Trebuchet MS, Segoe UI, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 14; g.strokeStyle = '#1d1030'; g.strokeText(text, 256, 64); g.fillStyle = color; g.fillText(text, 256, 64);
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false }));
  s.scale.set(2.2, 0.55, 1);
  return s;
}

// ---------- The Demon King ----------
// Faces +x (toward the hero). His mace arm is at +z (toward the camera).
export function buildKing() {
  const king = new THREE.Group();
  const body = new THREE.Group(); king.add(body);
  const robe = M(COL.robe), robeD = M(COL.robeDark), gd = gold(), bk = black();
  // robe skirt
  mesh(geo.cyl(0.78, 1.25, 1.55, 7), robe, 0, 1.55, 0, body);
  mesh(geo.cyl(1.27, 1.27, 0.14, 7), gd, 0, 0.8, 0, body);
  // chest with a ribcage
  // open mantle at the back, the ribcage shows at the front and sides
  const mantleM = M(COL.robeDark, { side: THREE.DoubleSide });
  mesh(new THREE.CylinderGeometry(1.0, 0.8, 1.35, 9, 1, true, Math.PI * 0.92, Math.PI * 1.16), mantleM, 0, 2.85, 0, body);
  mesh(geo.cyl(0.4, 0.36, 1.3, 7), M(0x241032), 0, 2.85, 0, body); // dark core
  mesh(geo.cyl(0.13, 0.13, 1.4, 6), M(COL.bone), -0.25, 2.85, 0, body); // spine
  const boneM = M(COL.bone);
  for (let i = 0; i < 5; i++) {
    const rg = new THREE.Group(); rg.position.set(-0.05, 3.32 - i * 0.22, 0); rg.rotation.y = Math.PI * 0.45; body.add(rg);
    const rad = 0.78 - Math.abs(i - 1.2) * 0.06;
    const r = mesh(geo.tor(rad, 0.075, 4, 12, Math.PI * 0.9), boneM, 0, 0, 0, rg); r.rotation.x = Math.PI / 2;
  }
  mesh(geo.box(0.14, 1.0, 0.2), boneM, 0.74, 2.95, 0, body); // sternum
  mesh(geo.cyl(0.7, 0.98, 0.25, 7), gd, 0, 2.25, 0, body); // belt
  { const bk = mesh(new THREE.OctahedronGeometry(0.2, 0), M(0xffc23a, { metalness: 0.3, roughness: 0.4 }), 0.97, 2.25, 0, body); bk.scale.set(0.45, 1, 1); } // gold buckle
  // pauldrons
  for (const s of [-1, 1]) {
    // a shallow plum shoulder plate with a gold rim, set out from the head so it never reads as a blob on his face
    const pd = mesh(new THREE.SphereGeometry(0.46, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), robeD, 0, 3.32, s * 1.08, body); pd.scale.set(1, 0.62, 0.9); pd.rotation.x = s * 0.35;
    const rim = mesh(geo.tor(0.44, 0.05, 4, 10), gd, 0, 3.33, s * 1.1, body); rim.rotation.x = Math.PI / 2 + s * 0.35;
    for (let k = 0; k < 2; k++) { const sp = mesh(geo.cone(0.08, 0.36, 4), gd, -0.12 + k * 0.24, 3.58, s * 1.2, body); sp.rotation.x = s * 0.5; }
  }
  // cape
  const cape = new THREE.Group(); cape.position.set(-0.75, 3.5, 0); body.add(cape);
  const capeM = M(COL.cape, { side: THREE.DoubleSide });
  const cm = mesh(geo.box(0.12, 3.3, 2.5), capeM, -0.1, -1.65, 0, cape); cm.rotation.z = 0.08;
  mesh(geo.box(0.14, 0.3, 2.6), gd, -0.05, 0, 0, cape);
  // spine/neck
  mesh(geo.cyl(0.14, 0.18, 0.4, 5), M(COL.bone), 0, 3.6, 0, body);

  const parts = [];
  function makePart(name, label, socket, buildBone, buildSpare) {
    const g = new THREE.Group(); g.position.copy(socket); king.add(g);
    const boneG = new THREE.Group(); g.add(boneG);
    const spareG = new THREE.Group(); spareG.visible = false; g.add(spareG);
    const boneMat = M(COL.bone);
    buildBone(boneG, boneMat);
    buildSpare(spareG);
    const mats = [];
    g.traverse((o) => { if (o.isMesh && o.material && o.material.color && !mats.includes(o.material)) { mats.push(o.material); o.material.userData.base = o.material.color.clone(); } });
    const p = { name, label, g, boneG, spareG, boneMat, mats, socket: socket.clone(), cracks: 0, state: 'on', vel: new THREE.Vector3(), spin: new THREE.Vector3(), crackLines: [], glueBlobs: [], flash: 0, spare: false };
    parts.push(p);
    return p;
  }
  function crackLines(p, pts) {
    const cm = B(0x140818);
    for (const [x, y, z, r, ry = 0] of pts) {
      const c = new THREE.Mesh(geo.box(0.05, 0.4, 0.035), cm);
      c.position.set(x, y, z); c.rotation.set(0, ry, r); c.visible = false; p.g.add(c); p.crackLines.push(c);
      const c2 = new THREE.Mesh(geo.box(0.04, 0.2, 0.035), cm); c2.position.set(0.06, 0.15, 0); c2.rotation.z = 0.9; c.add(c2);
    }
  }
  // HEAD: a skull with a long white beard, horns, crown, glowing eyes
  let jaw;
  const head = makePart('head', 'HEAD', new THREE.Vector3(0, 3.75, 0), (g, bm) => {
    const sk = mesh(geo.ico(0.62, 1), bm, 0.05, 0.6, 0, g); sk.scale.set(1.0, 0.95, 0.9);
    mesh(geo.box(0.5, 0.25, 0.75), bm, 0.35, 0.32, 0, g);
    for (const z of [-0.24, 0.24]) {
      mesh(geo.box(0.12, 0.24, 0.24), bk, 0.6, 0.62, z, g);
      mesh(geo.box(0.06, 0.09, 0.09), M(0xffe25a, { emissive: 0xffb000, emissiveIntensity: 2 }), 0.68, 0.62, z, g, true);
      mesh(geo.box(0.08, 0.06, 0.3), bm, 0.6, 0.82, z * 1.1, g).rotation.x = z > 0 ? 0.35 : -0.35; // brows
    }
    mesh(geo.cone(0.07, 0.14, 3), bk, 0.66, 0.46, 0, g).rotation.z = Math.PI;
    jaw = new THREE.Group(); jaw.position.set(0.25, 0.25, 0); g.add(jaw);
    mesh(geo.box(0.5, 0.16, 0.62), bm, 0.15, -0.06, 0, jaw);
    for (let i = 0; i < 4; i++) mesh(geo.box(0.06, 0.08, 0.06), bm, 0.38, 0.05, -0.2 + i * 0.13, jaw);
    const beard = mesh(geo.cone(0.34, 1.25, 5), M(0xf2f2f6), 0.32, -0.62, 0, jaw); beard.rotation.z = Math.PI + 0.12;
    for (const s of [-1, 1]) {
      // horns sweep out to the sides and back, in a dark horn colour that reads as horn, not as a hole
      const hornM = M(0x4a3048);
      const h1 = mesh(geo.cone(0.14, 0.7, 5), hornM, -0.15, 1.08, s * 0.5, g); h1.rotation.set(s * -1.05, 0, 0.35);
      const h2 = mesh(geo.cone(0.08, 0.5, 5), hornM, -0.32, 1.36, s * 0.86, g); h2.rotation.set(s * -1.5, 0, 0.6);
    }
    mesh(geo.cyl(0.4, 0.46, 0.3, 6), gd, 0, 1.2, 0, g);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; mesh(geo.cone(0.09, 0.32, 4), gd, Math.cos(a) * 0.4, 1.47, Math.sin(a) * 0.4, g); }
    mesh(geo.ico(0.08), M(0xff3a3a, { emissive: 0xaa0000 }), 0.44, 1.22, 0, g);
  }, (g) => {
    const pk = mesh(geo.ico(0.6, 1), M(0xff8a1a), 0.05, 0.6, 0, g); pk.scale.set(1.15, 0.85, 1.15);
    mesh(geo.cyl(0.06, 0.08, 0.3, 5), M(0x3a7a2a), 0, 1.15, 0, g);
    for (const z of [-0.22, 0.22]) mesh(geo.cone(0.12, 0.18, 3), M(0x2a1000, { emissive: 0xffaa00, emissiveIntensity: 1.5 }), 0.66, 0.68, z, g, true).rotation.z = -Math.PI / 2;
    mesh(geo.box(0.06, 0.08, 0.5), M(0x2a1000, { emissive: 0xffaa00, emissiveIntensity: 1.5 }), 0.68, 0.38, 0, g, true);
    const cr = mesh(geo.cyl(0.36, 0.4, 0.22, 6), gold(), 0, 1.02, 0, g); cr.rotation.z = 0.25;
  });
  crackLines(head, [[0.45, 0.7, 0.35, 0.5, 0.6], [0.3, 0.95, -0.35, -0.4, -0.6], [0.62, 0.45, 0.1, 1.1, 0.2], [0.1, 0.65, 0.58, 0.2, 1.2]]);
  head.jaw = jaw;

  function boneArm(g, bm, weapon) {
    mesh(geo.ico(0.28), bm, 0, 0, 0, g);
    mesh(geo.cyl(0.13, 0.11, 1.1, 6), bm, 0, -0.58, 0, g);
    mesh(geo.ico(0.2), bm, 0, -1.16, 0, g);
    mesh(geo.cyl(0.11, 0.09, 0.95, 6), bm, 0, -1.65, 0, g);
    mesh(geo.cyl(0.2, 0.2, 0.2, 6), gold(), 0, -1.95, 0, g);
    if (weapon) {
      mesh(geo.cyl(0.07, 0.07, 1.7, 5), M(0x5a3a22), 0, -2.4, 0, g);
      const hd = mesh(geo.dod(0.44), M(0x8a8a9a, { metalness: 0.6, roughness: 0.35 }), 0, -3.3, 0, g);
      const dirs = [[1, 0, 0], [-1, 0, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
      for (const d of dirs) { const v = new THREE.Vector3(...d); const sp = mesh(geo.cone(0.1, 0.36, 4), M(0xccccdd, { metalness: 0.6 }), 0, -3.3, 0, g); sp.position.addScaledVector(v, 0.46); sp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v); }
    } else {
      for (const z of [-0.12, 0, 0.12]) { const f = mesh(geo.cone(0.05, 0.35, 4), bm, 0.1, -2.2, z, g); f.rotation.z = Math.PI * 0.85; }
    }
  }
  function candleArm(g, weapon) {
    const brass = M(0xd9a43a, { metalness: 0.5, roughness: 0.4 });
    mesh(geo.ico(0.26), brass, 0, 0, 0, g);
    mesh(geo.cyl(0.08, 0.08, 1.9, 6), brass, 0, -1.0, 0, g);
    mesh(geo.cyl(0.25, 0.12, 0.14, 6), brass, 0, -1.2, 0, g);
    mesh(geo.cyl(0.12, 0.12, 0.6, 6), M(0xfff6e0), 0, -2.2, 0, g);
    if (weapon) {
      mesh(geo.cyl(0.07, 0.07, 1.4, 5), M(0x5a3a22), 0, -2.6, 0, g);
      mesh(geo.dod(0.4), M(0x8a8a9a, { metalness: 0.6, roughness: 0.35 }), 0, -3.3, 0, g);
    } else {
      mesh(geo.cone(0.07, 0.2, 5), M(0xffc23a, { emissive: 0xff8a00, emissiveIntensity: 2 }), 0, -2.6, 0, g, true).rotation.z = Math.PI;
    }
  }
  const armR = makePart('armR', 'ARM', new THREE.Vector3(0, 3.42, 1.05), (g, bm) => boneArm(g, bm, true), (g) => candleArm(g, true));
  crackLines(armR, [[0, -0.35, 0.13, 0.6], [0.04, -0.75, 0.13, -0.5], [-0.02, -1.45, 0.12, 0.9], [0, -1.8, 0.11, 0]]);
  const armL = makePart('armL', 'ARM', new THREE.Vector3(0, 3.42, -1.05), (g, bm) => boneArm(g, bm, false), (g) => candleArm(g, false));
  crackLines(armL, [[0, -0.35, -0.13, 0.6], [0.04, -0.75, -0.13, -0.5], [-0.02, -1.45, -0.12, 0.9], [0, -1.8, -0.11, 0]]);

  function boneLeg(g, bm) {
    mesh(geo.ico(0.2), bm, 0, 0, 0, g);
    mesh(geo.cyl(0.13, 0.11, 0.55, 6), bm, 0, -0.32, 0, g);
    mesh(geo.ico(0.17), bm, 0, -0.62, 0, g);
    mesh(geo.cyl(0.11, 0.09, 0.4, 6), bm, 0, -0.85, 0, g);
    const boot = mesh(geo.box(0.85, 0.32, 0.52), black(), 0.15, -1.15, 0, g);
    mesh(geo.cone(0.13, 0.35, 4), gold(), 0.62, -1.15, 0, g).rotation.z = -Math.PI / 2;
    mesh(geo.box(0.88, 0.08, 0.55), gold(), 0.15, -0.98, 0, g);
  }
  function chairLeg(g) {
    const wood = M(0x9a6a3a);
    mesh(geo.box(0.22, 0.22, 0.22), wood, 0, 0, 0, g);
    const l = mesh(geo.cyl(0.11, 0.07, 1.1, 6), wood, 0, -0.6, 0, g);
    for (const y of [-0.3, -0.7]) mesh(geo.tor(0.11, 0.03, 4, 8), M(0x6a4422), 0, y, 0, g).rotation.x = Math.PI / 2;
    mesh(geo.ico(0.12), M(0x6a4422), 0, -1.18, 0, g);
  }
  const legR = makePart('legR', 'LEG', new THREE.Vector3(0, 1.32, 0.42), boneLeg, chairLeg);
  crackLines(legR, [[0, -0.25, 0.13, 0.5], [0.03, -0.45, 0.12, -0.6], [0, -0.85, 0.1, 0.2]]);
  const legL = makePart('legL', 'LEG', new THREE.Vector3(0, 1.32, -0.42), boneLeg, chairLeg);
  crackLines(legL, [[0, -0.25, -0.13, 0.5], [0.03, -0.45, -0.12, -0.6], [0, -0.85, -0.1, 0.2]]);

  return { king, body, cape, parts, head, armR, armL, legR, legL };
}

// ---------- Sir Brannoc ----------
export function buildHero() {
  const hero = new THREE.Group();
  const rig = new THREE.Group(); hero.add(rig);
  const armor = M(0x3d7bff, { metalness: 0.35, roughness: 0.45 }), steel = M(0xdfe6f0, { metalness: 0.7, roughness: 0.3 });
  const legs = [];
  for (const z of [-0.22, 0.22]) {
    const lg = new THREE.Group(); lg.position.set(0, 1.0, z); rig.add(lg);
    mesh(geo.box(0.32, 0.95, 0.32), M(0x2a3e7a), 0, -0.5, 0, lg); mesh(geo.box(0.46, 0.22, 0.36), M(0x5a3a22), 0.07, -0.9, 0, lg);
    legs.push(lg);
  }
  const torso = new THREE.Group(); torso.position.y = 1.0; rig.add(torso);
  mesh(geo.box(0.78, 1.0, 0.9), armor, 0, 0.5, 0, torso);
  mesh(geo.box(0.82, 0.18, 0.94), M(0x8a5a2a), 0, 0.05, 0, torso);
  mesh(geo.box(0.12, 0.35, 0.12), M(COL.gold), 0.41, 0.6, 0, torso);
  const cape = mesh(geo.box(0.1, 1.25, 0.95), M(0xe03a5a), -0.45, 0.35, 0, torso);
  const headG = new THREE.Group(); headG.position.y = 1.3; torso.add(headG);
  mesh(geo.ico(0.36, 1), M(0xffcfa8), 0, 0, 0, headG);
  mesh(geo.box(0.22, 0.22, 0.4), M(0xffcfa8), 0.25, -0.18, 0, headG); // heroic chin
  mesh(geo.box(0.58, 0.24, 0.62), M(0xffd23a), -0.05, 0.28, 0, headG);
  mesh(geo.box(0.3, 0.12, 0.62), M(0xffd23a), 0.22, 0.2, 0, headG);
  const eyes = [];
  for (const z of [-0.13, 0.13]) { eyes.push(mesh(geo.box(0.06, 0.07, 0.08), M(0x1d1030), 0.34, 0.03, z, headG)); }
  const plume = mesh(geo.cone(0.1, 0.55, 4), M(0xe03a5a), -0.05, 0.62, 0, headG);
  const armS = new THREE.Group(); armS.position.set(0, 0.9, -0.56); torso.add(armS);
  mesh(geo.box(0.24, 0.8, 0.24), armor, 0, -0.38, 0, armS);
  const swordG = new THREE.Group(); swordG.position.set(0, -0.78, 0); armS.add(swordG);
  mesh(geo.box(0.12, 0.1, 0.42), M(COL.gold), 0, 0, 0, swordG); mesh(geo.box(0.11, 1.6, 0.06), steel, 0, -0.85, 0, swordG);
  const armH = new THREE.Group(); armH.position.set(0, 0.9, 0.56); torso.add(armH);
  mesh(geo.box(0.24, 0.8, 0.24), armor, 0, -0.38, 0, armH);
  const shield = new THREE.Group(); shield.position.set(0.18, -0.55, 0.14); armH.add(shield);
  const shFace = mesh(geo.cyl(0.52, 0.52, 0.1, 7), M(0xffc23a, { metalness: 0.4 }), 0, 0, 0, shield); shFace.rotation.x = Math.PI / 2;
  const mirror = mesh(geo.cyl(0.42, 0.42, 0.12, 7), M(0xd8f4ff, { metalness: 1, roughness: 0.05, emissive: 0x6aaaff, emissiveIntensity: 0.4 }), 0, 0, 0.02, shield, true); mirror.rotation.x = Math.PI / 2; mirror.visible = false;
  const crest = mesh(geo.box(0.1, 0.4, 0.05), M(0xe03a5a), 0, 0, 0.07, shield, true);
  const mats = []; rig.traverse((o) => { if (o.isMesh && o.material.emissive && !mats.includes(o.material)) mats.push(o.material); });
  // ? mark and stars
  return { hero, rig, torso, headG, eyes, plume, armS, armH, shield, mirror, legs, mats, cape };
}

// ---------- The imp (you) ----------
export function buildImp() {
  const imp = new THREE.Group();
  const rig = new THREE.Group(); imp.add(rig);
  const skin = M(0x5fd35a);
  const bodyM = mesh(geo.ico(0.42, 1), skin, 0, 0.62, 0, rig);
  mesh(geo.ico(0.28), M(0xb8f59a), 0.2, 0.55, 0, rig);
  for (const z of [-0.15, 0.15]) {
    mesh(geo.ico(0.12, 1), M(0xffffff), 0.33, 0.82, z, rig); mesh(geo.ico(0.055), M(0x111111), 0.44, 0.82, z, rig, true);
    const h = mesh(geo.cone(0.06, 0.28, 4), M(0xffe6a0), 0, 1.08, z * 1.4, rig); h.rotation.x = z > 0 ? 0.4 : -0.4;
    const ear = mesh(geo.cone(0.07, 0.3, 3), skin, -0.05, 0.85, z * 3, rig); ear.rotation.x = z > 0 ? 1.3 : -1.3;
  }
  mesh(geo.box(0.2, 0.05, 0.2), M(0x1d4a1a), 0.38, 0.58, 0, rig, true); // grin
  const feet = [];
  for (const z of [-0.16, 0.16]) feet.push(mesh(geo.box(0.2, 0.22, 0.16), M(0x3a9a3a), 0.03, 0.12, z, rig));
  const wings = [];
  for (const s of [-1, 1]) { const w = mesh(geo.cone(0.22, 0.5, 3), M(0x8a4ad0), -0.25, 0.8, s * 0.36, rig); w.rotation.x = s * -1.2; wings.push(w); }
  const tail = mesh(geo.cyl(0.03, 0.05, 0.5, 4), skin, -0.42, 0.4, 0, rig); tail.rotation.z = 1.2;
  mesh(geo.cone(0.08, 0.15, 3), M(0xe0383a), -0.65, 0.5, 0, rig).rotation.z = -1.0;
  const brush = new THREE.Group(); brush.position.set(0.15, 0.55, 0.42); rig.add(brush);
  mesh(geo.cyl(0.035, 0.035, 0.6, 4), M(0x8a5a2a), 0, 0.2, 0, brush); mesh(geo.box(0.12, 0.14, 0.12), M(0x7dff6a, { emissive: 0x2a8a1a }), 0, 0.52, 0, brush);
  brush.rotation.z = -0.5;
  // the big purple cape he hoists to block the hero's view
  const capeG = new THREE.Group(); capeG.position.set(0.25, 0.9, 0); capeG.rotation.y = -0.75; rig.add(capeG);
  const capeCloth = mesh(geo.box(0.06, 2.1, 2.2), M(0x8a3ad0, { side: THREE.DoubleSide }), 0.1, 0.7, 0, capeG);
  mesh(geo.box(0.08, 0.12, 2.3), M(COL.gold), 0.1, 1.75, 0, capeG);
  for (const z of [-1.15, 1.15]) mesh(geo.cyl(0.03, 0.03, 2.2, 4), M(0x5a3a22), 0.12, 0.65, z, capeG);
  const star = mesh(geo.ico(0.18), M(COL.gold), 0.15, 0.8, 0, capeG); star.scale.set(0.4, 1, 1);
  capeG.scale.set(1, 0.01, 0.01); capeG.visible = false;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.68, 28), B(0x7dff6a, { transparent: true, opacity: 0.7, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; imp.add(ring);
  return { imp, rig, feet, wings, brush, capeG, ring, tail };
}

// ---------- sidekicks ----------
export function buildSquire() {
  const g = new THREE.Group(); const rig = new THREE.Group(); g.add(rig);
  for (const z of [-0.12, 0.12]) mesh(geo.box(0.16, 0.5, 0.16), M(0x6a4a2a), 0, 0.25, z, rig);
  mesh(geo.box(0.46, 0.55, 0.5), M(0x3d7bff), 0, 0.75, 0, rig);
  mesh(geo.box(0.1, 0.3, 0.52), M(COL.gold), 0.24, 0.8, 0, rig);
  mesh(geo.ico(0.24, 1), M(0xffcfa8), 0, 1.25, 0, rig);
  const helm = mesh(geo.cyl(0.34, 0.36, 0.34, 7), M(0xb8c4d4, { metalness: 0.6, roughness: 0.4 }), -0.04, 1.42, 0, rig); helm.rotation.z = 0.3;
  for (const z of [-0.09, 0.09]) mesh(geo.box(0.05, 0.06, 0.06), M(0x1d1030), 0.22, 1.24, z, rig);
  const arm = new THREE.Group(); arm.position.set(0, 0.95, 0.28); rig.add(arm);
  mesh(geo.box(0.12, 0.5, 0.12), M(0x3d7bff), 0, -0.25, 0, arm);
  mesh(geo.box(0.06, 0.18, 0.06), M(0xffcfa8), 0, -0.55, 0, arm);
  return { g, rig, arm };
}
export function buildBard() {
  const g = new THREE.Group(); const rig = new THREE.Group(); g.add(rig);
  for (const z of [-0.14, 0.14]) mesh(geo.box(0.18, 0.7, 0.18), M(z > 0 ? 0xffd23a : 0x2aa04a), 0, 0.35, z, rig);
  mesh(geo.box(0.55, 0.75, 0.6), M(0xe0383a), 0, 1.05, 0, rig);
  mesh(geo.box(0.58, 0.12, 0.62), M(0x8a5a2a), 0, 0.72, 0, rig);
  mesh(geo.ico(0.28, 1), M(0xffcfa8), 0, 1.68, 0, rig);
  mesh(geo.box(0.12, 0.08, 0.3), M(0x6a3a1a), 0.25, 1.56, 0, rig); // mustache
  const hat = mesh(geo.cone(0.42, 0.35, 6), M(0x2aa04a), -0.02, 1.98, 0, rig); hat.scale.set(1.3, 1, 1);
  const feather = mesh(geo.cone(0.05, 0.7, 4), M(0xffffff), -0.25, 2.25, 0.15, rig); feather.rotation.z = 0.8;
  const lute = new THREE.Group(); lute.position.set(0.35, 1.0, 0.1); lute.rotation.set(0.2, 0, -0.9); rig.add(lute);
  const lb = mesh(geo.ico(0.28, 1), M(0xb07a3a), 0, 0, 0, lute); lb.scale.set(1, 1.2, 0.5);
  mesh(geo.box(0.08, 0.7, 0.06), M(0x6a4422), 0, 0.5, 0, lute);
  mesh(geo.ico(0.07), M(0x1d1030), 0, 0.05, 0.14, lute, true);
  return { g, rig, lute };
}

// a loose bone shard for particles
export const shardGeo = new THREE.IcosahedronGeometry(0.09);
export const shardMat = M(COL.bone);
