import * as THREE from 'three';
import { M, B, geo, mesh, buildArena, buildCauldron, buildChest, buildKing, buildHero, buildImp, buildSquire, buildBard, shardGeo, shardMat, COL } from './models.js';
import { audioInit, voiceInit, voice, voMeter, voRecord, sfx, musicStart, musicStop, musicTick, setIntensity, setMuted, isMuted } from './audio.js';
import { DIFFS, roundDef, ATTACKS, CARDS, LINES, pick as pickR } from './content.js';

const params = new URLSearchParams(location.search);
// builder hooks (tests, films) need a key; a plain visitor never gets them
const HOOKS = params.get('debug') === 'dk45';
const DEBUG = HOOKS;
const FILM = HOOKS && params.has('film');
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

// ---------- seeded randomness (so runs and films repeat) ----------
function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
let rng = mulberry32(+(params.get('seed') || Date.now() % 1e9));
const rand = (a, b) => a + rng() * (b - a);
const pick = (a) => pickR(a, rng);
// a spare part from the chest changes the attack that uses it
const SPARE_FX = {
  head: { dmg: 1.6, name: 'PUMPKIN ROAR', desc: 'seeds, long stun' },
  arm: { dmg: 1.3, name: 'CANDLE SWING', desc: 'sets his hair on fire' },
  leg: { dmg: 1.25, name: 'CHAIR STOMP', desc: 'huge creaky quake' },
};
const ICON_SVG = {"calcium":"<path d=\"M6 7h12l-1.5 14h-9z\" fill=\"currentColor\"/><path d=\"M13 7l3-5\" stroke=\"currentColor\" stroke-width=\"2\" fill=\"none\"/>","glue":"<path d=\"M12 2C9 7 6 10 6 14a6 6 0 0 0 12 0c0-4-3-7-6-12z\" fill=\"currentColor\"/>","femur":"<g fill=\"currentColor\"><circle cx=\"5\" cy=\"7\" r=\"2.6\"/><circle cx=\"7\" cy=\"5\" r=\"2.6\"/><circle cx=\"17\" cy=\"19\" r=\"2.6\"/><circle cx=\"19\" cy=\"17\" r=\"2.6\"/></g><path d=\"M6 6l12 12\" stroke=\"currentColor\" stroke-width=\"3.6\" stroke-linecap=\"round\"/>","cape":"<path d=\"M8 3h8l5 18c-3-2-6-2-9 0-3-2-6-2-9 0z\" fill=\"currentColor\"/>","sneakers":"<path d=\"M3 17v-5l4-1 3-5 3 1-1 4 5 2c2 .5 4 2 4 4v1H3z\" fill=\"currentColor\"/>","magnet":"<path d=\"M5 3h4v9a3 3 0 0 0 6 0V3h4v9a7 7 0 0 1-14 0z\" fill=\"currentColor\"/>","molasses":"<path d=\"M4 10a8 8 0 0 1 16 0z\" fill=\"currentColor\"/><path d=\"M5 10l7 8 7-8M12 10v8\" stroke=\"currentColor\" stroke-width=\"1.6\" fill=\"none\"/><rect x=\"10\" y=\"18\" width=\"4\" height=\"4\" fill=\"currentColor\"/>","pep":"<path d=\"M13 2L4 14h6l-1 8 9-12h-6z\" fill=\"currentColor\"/>","ears":"<path d=\"M3 10v4h4l9 6V4L7 10z\" fill=\"currentColor\"/><path d=\"M19 8a5 5 0 0 1 0 8\" stroke=\"currentColor\" stroke-width=\"2\" fill=\"none\"/>","marrow":"<path d=\"M12 21l-8-8a5 5 0 0 1 8-6 5 5 0 0 1 8 6z\" fill=\"currentColor\"/>","nap":"<path d=\"M15 3a9 9 0 1 0 6 13A7 7 0 0 1 15 3z\" fill=\"currentColor\"/>"};
const SPARE_NAME = { head: 'PUMPKIN HEAD', arm: 'CANDLESTICK ARM', leg: 'CHAIR LEG' };

// ---------- renderer / scene ----------
const W = () => innerWidth, WH = () => innerHeight;
const IS_TOUCH = ('ontouchstart' in window || navigator.maxTouchPoints > 0);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: FILM });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(W(), WH());
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
document.body.prepend(renderer.domElement);
renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); const d = document.createElement('div'); d.id = 'glLost'; d.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#160c28ee;color:#f2ede3;font:700 22px sans-serif;z-index:99;cursor:pointer;text-align:center;padding:20px'; d.textContent = 'The graphics card reset. Click to reload the throne room.'; d.onclick = () => location.reload(); document.body.appendChild(d); });
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2b1650);
scene.fog = new THREE.Fog(0x2b1650, 22, 46);
const camera = new THREE.PerspectiveCamera(40, W() / WH(), 0.1, 100);
const CAM_BASE = new THREE.Vector3(0.3, 7.1, 14.6), CAM_LOOK = new THREE.Vector3(-0.7, 2.3, 0.5);
function fitCamera() {
  camera.aspect = W() / WH();
  // keep the arena in view on narrow screens
  camera.fov = camera.aspect < 1.3 ? clamp(40 * 1.3 / camera.aspect, 40, 75) : 40;
  camera.updateProjectionMatrix(); renderer.setSize(W(), WH());
}
addEventListener('resize', fitCamera); fitCamera();
const hemi = new THREE.HemisphereLight(0xfff0e0, 0x5a3a7a, 1.4); scene.add(hemi);
// each round lights the throne room a little differently
const MOODS = [[0x2b1650, 0xb08aff, 0xff9a3a], [0x2b1650, 0xb08aff, 0xff9a3a], [0x163040, 0x6affb0, 0x5aff8a], [0x163040, 0x6affb0, 0x5aff8a], [0x3a1838, 0xff7ad0, 0xff5ad0], [0x3a1838, 0xff7ad0, 0xff5ad0], [0x14263e, 0x7ad8ff, 0x6ac8ff], [0x3a0f1a, 0xff4a4a, 0xff3a2a]];
let arenaRef = null;
function setMood(r) {
  const m = MOODS[Math.min(Math.max(1, r), MOODS.length) - 1];
  scene.background.setHex(m[0]); scene.fog.color.setHex(m[0]); rim.color.setHex(m[1]); rim.intensity = r > 2 ? 1.5 : 0.8;
  if (arenaRef) { for (const t of arenaRef.torches) { t.pl.color.setHex(m[2]); t.f.material.color.setHex(m[2]); t.f.material.emissive.setHex(m[2]); } arenaRef.win.material.color.setHex(m[2]); }
}
const sun = new THREE.DirectionalLight(0xfff0d8, 2.3);
sun.position.set(3, 12, 8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005;
Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 10, bottom: -8, near: 1, far: 32 }); sun.shadow.camera.updateProjectionMatrix();
scene.add(sun);
const rim = new THREE.DirectionalLight(0xb08aff, 0.8); rim.position.set(-6, 5, -6); scene.add(rim);

const arena = buildArena(scene); arenaRef = arena;
const KX = -2.4, KZ = 0;
const CAUL = new THREE.Vector3(-6.0, 0, 3.2), CHEST = new THREE.Vector3(-6.9, 0, 0.2);
const BOUNDS = { x0: -7.7, x1: 6.9, z0: -2.7, z1: 4.0 };

const chest = buildChest(scene, CHEST.x, CHEST.z);
const cauldron = buildCauldron(scene, CAUL.x, CAUL.z); // the King's soup (decor)
cauldron.sign.visible = false;
const STATIC = new Set(scene.children); // the room itself (film snapshots export it once)
let filmMod = null;
const getFilm = async () => filmMod || (filmMod = (await import('./film.js')).makeFilm({ scene, camera, staticSet: STATIC }));

const K = buildKing(); K.king.position.set(KX, 0, KZ); scene.add(K.king);
const parts = K.parts;
const PART = { head: K.head, armR: K.armR, armL: K.armL, legR: K.legR, legL: K.legL };
const kind = (p) => (p.name === 'head' ? 'head' : p.name.startsWith('arm') ? 'arm' : 'leg');
const HE = buildHero(); scene.add(HE.hero); HE.hero.rotation.y = Math.PI;
// each visitor wears his own colours (armour and cape)
HE.armorMats = []; HE.capeMats = [];
HE.hero.traverse((o) => { if (!o.isMesh || !o.material || !o.material.color) return; const h = o.material.color.getHex(); if (h === 0x3d7bff && !HE.armorMats.includes(o.material)) HE.armorMats.push(o.material); if (h === 0xe03a5a && !HE.capeMats.includes(o.material)) HE.capeMats.push(o.material); });
function dressHero(d) { for (const m of HE.armorMats) { m.color.setHex(d.armor || 0x3d7bff); if (m.userData.base) m.userData.base.setHex(d.armor || 0x3d7bff); } for (const m of HE.capeMats) { m.color.setHex(d.cape || 0xe03a5a); if (m.userData.base) m.userData.base.setHex(d.cape || 0xe03a5a); } }
const IM = buildImp(); scene.add(IM.imp); IM.imp.scale.setScalar(1.2);
// x-ray: where the King or the throne hides the imp, he shows as a flat green shape
{
  const xm = new THREE.MeshBasicMaterial({ color: 0x7dff5a, transparent: true, opacity: 0.6, depthWrite: false, depthFunc: THREE.GreaterDepth });
  const ms = []; IM.imp.traverse((m) => { if (m.isMesh) ms.push(m); });
  for (const m of ms) { m.renderOrder = 10; const x = new THREE.Mesh(m.geometry, xm); x.renderOrder = 5; x.userData.xray = true; m.add(x); }
}
const SQ = buildSquire(); scene.add(SQ.g); SQ.g.visible = false; SQ.g.rotation.y = Math.PI;
const BD = buildBard(); scene.add(BD.g); BD.g.visible = false; BD.g.rotation.y = Math.PI + 0.3;

Object.assign(ICON_SVG, {
  boomerang: '<path d="M4 18C4 9 9 4 18 4l2 3c-7 0-11 4-11 11z" fill="currentColor"/>',
  skull: '<path d="M12 2a8 8 0 0 0-8 8c0 3 1.5 5 3 6v3h10v-3c1.5-1 3-3 3-6a8 8 0 0 0-8-8z" fill="currentColor"/><circle cx="9" cy="11" r="2" fill="#2a1240"/><circle cx="15" cy="11" r="2" fill="#2a1240"/>',
  ribs: '<path d="M11 3h2v18h-2zM5 7c2-1 4-1 6 0M5 11c2-1 4-1 6 0M5 15c2-1 4-1 6 0M19 7c-2-1-4-1-6 0M19 11c-2-1-4-1-6 0M19 15c-2-1-4-1-6 0" stroke="currentColor" stroke-width="1.8" fill="none"/><rect x="11" y="3" width="2" height="18" fill="currentColor"/>',
  night: '<path d="M15 3a9 9 0 1 0 6 13A7 7 0 0 1 15 3z" fill="currentColor"/>',
  golem: '<rect x="8" y="9" width="8" height="8" fill="currentColor"/><circle cx="12" cy="6" r="3" fill="currentColor"/><path d="M9 17v4M15 17v4M8 10l-3 4M16 10l3 4" stroke="currentColor" stroke-width="2"/>',
  ricochet: '<path d="M3 18l7-10 4 6 7-10" stroke="currentColor" stroke-width="2.4" fill="none"/><path d="M17 4h4v4" stroke="currentColor" stroke-width="2.4" fill="none"/>',
  hot: '<path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-7 0 2 1 3 2 3 0-3 0-5 1-8z" fill="currentColor"/>',
});

// the hero's gaze: a cone of light on the floor that sweeps the room (stay out of it with a bone; never let it see the King missing one)
const CONE_BASE = 0.3;
function makeCone(color) {
  const g = new THREE.Group();
  const fill = new THREE.Mesh(new THREE.CircleGeometry(1, 40, -CONE_BASE, CONE_BASE * 2), B(color, { transparent: true, opacity: 0.3, depthWrite: false }));
  fill.rotation.x = -Math.PI / 2; g.add(fill);
  const edge = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 40, 1, -CONE_BASE, CONE_BASE * 2), B(color, { transparent: true, opacity: 0.9, depthWrite: false }));
  // the two side edges of the gaze, so its shape reads on any floor
  for (const s of [-1, 1]) { const ln = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.06), B(color, { transparent: true, opacity: 0.9, depthWrite: false })); ln.rotation.x = -Math.PI / 2; ln.userData.side = s; g.add(ln); }
  edge.rotation.x = -Math.PI / 2; g.add(edge);
  g.position.y = 0.045; g.visible = false; scene.add(g);
  return { g, fill, edge, on: false, x: 0, z: 0, ang: Math.PI, w: 0.27, r: 13, col: color, alarm: 0, vis: 0 };
}
const CONE = makeCone(0xffe14a), CONE2 = makeCone(0x8ad8ff), SQCONE = makeCone(0xff8a1a);
const CONES = [CONE, CONE2, SQCONE];
function inCone(c, x, z) {
  if (!c.on) return false;
  const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz);
  if (d > c.r) return false;
  if (d < 0.6) return true;
  let a = Math.atan2(dz, dx) - c.ang; a = Math.atan2(Math.sin(a), Math.cos(a));
  return Math.abs(a) < c.w + Math.atan2(0.45, d);
}
function anyConeSees(x, z) { return CONES.some((c) => inCone(c, x, z)); }
function coneSeesKing() { return anyConeSees(KX + 0.3, KZ) || anyConeSees(KX + 0.9, KZ + 0.6); }

// shockwaves (stomp) and roar rings
const waves = [];
function wave(x, z, color, maxR = 4, life = 0.6, y = 0.06, vertical = false, dir = null) {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.0, 40), B(color, { transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
  if (!vertical) m.rotation.x = -Math.PI / 2; else { m.rotation.y = Math.PI / 2; }
  m.position.set(x, y, z); scene.add(m); waves.push({ m, t: 0, life, maxR, dir });
}
function updateWaves(dt) {
  for (let i = waves.length - 1; i >= 0; i--) {
    const w = waves[i]; w.t += dt; const k = w.t / w.life;
    w.m.scale.setScalar(0.3 + k * w.maxR); w.m.material.opacity = 0.9 * (1 - k);
    if (w.dir) w.m.position.x += w.dir * dt * 6;
    if (k >= 1) { scene.remove(w.m); w.m.geometry.dispose(); w.m.material.dispose(); waves.splice(i, 1); }
  }
}
// landing markers pool
function makeMarker() {
  const g = new THREE.Group();
  { const back = new THREE.Mesh(new THREE.CircleGeometry(0.85, 32), B(0x12081f, { transparent: true, opacity: 0.6, depthWrite: false })); back.rotation.x = -Math.PI / 2; back.position.y = -0.005; g.add(back); }
  const r = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.8, 32), B(0xff3a3a, { transparent: true, opacity: 0.9, depthWrite: false })); r.rotation.x = -Math.PI / 2; g.add(r);
  const x1 = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.16), B(0xff3a3a, { transparent: true, depthWrite: false })); x1.rotation.set(-Math.PI / 2, 0, Math.PI / 4); g.add(x1);
  const x2 = x1.clone(); x2.rotation.z = -Math.PI / 4; g.add(x2);
  const shrink = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.0, 32), B(0xffffff, { transparent: true, opacity: 0.8, depthWrite: false })); shrink.rotation.x = -Math.PI / 2; g.add(shrink);
  g.position.y = 0.05; g.visible = false; scene.add(g); g.userData.shrink = shrink;
  return g;
}

// ---------- DOM helpers ----------
const worldEl = $('world');
const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
function scr(v) { _v.copy(v).project(camera); return [(_v.x * 0.5 + 0.5) * W(), (-_v.y * 0.5 + 0.5) * WH(), _v.z]; }
const bubbles = {};
const speakerPos = {
  king: () => { const p = new THREE.Vector3(KX + 0.3, 5.8 + K.body.position.y, 0); if (PART.head.state !== 'on') p.y -= 1.2; return p; },
  hero: () => new THREE.Vector3(H.x, 3.5 * HE.hero.scale.y + 0.3, H.z),
  minion: () => new THREE.Vector3(IM.imp.position.x, 2.0 + (S.cape > 0.5 ? 1.6 : 0), IM.imp.position.z),
  squire: () => new THREE.Vector3(SQ.g.position.x, 2.2, SQ.g.position.z),
  bard: () => new THREE.Vector3(BD.g.position.x, 2.9, BD.g.position.z),
};
let sayQuiet = false; // film: only lines placed by the director are voiced
function say(who, text, dur, force) {
  if (!text) return;
  let b = bubbles[who];
  if (!b) { const el = document.createElement('div'); el.className = 'bubble ' + who; worldEl.appendChild(el); b = bubbles[who] = { el, until: 0, shown: -9, q: null }; }
  // a line stays up long enough to read: a newer line from the same speaker waits its turn
  if (!force && b.until > S.rt && S.rt - b.shown < 1.5 && b.el.textContent !== text) { if (!b.q) b.qT = S.rt; b.q = [text, dur]; return; }
  // in a fight only one speech bubble at a time: a new speaker waits until the last line was readable, then takes over
  if (!force && S.mode === 'fight') {
    // the squire pointing at a crack and the imp's own warnings matter for play: they take over at once
    const urgent = who === 'squire' || who === 'minion';
    if (!urgent && Object.entries(bubbles).some(([w, o]) => w !== who && o.until > S.rt && S.rt - o.shown < 1.3)) { if (!b.q) b.qT = S.rt; b.q = [text, dur]; return; }
    for (const [w, o] of Object.entries(bubbles)) if (w !== who && o.until > S.rt) o.until = S.rt;
  }
  b.q = null; b.shown = S.rt;
  b.el.textContent = text;
  const vd = sayQuiet && !force ? 0 : voice(who, text);
  b.until = S.rt + Math.max(vd + 0.6, dur || clamp(1.6 + text.length * 0.055, 2.2, 4.5));
  b.el.style.opacity = 1;
}
const floatsLive = [];
function floatText(text, wp, color = '#fff', size = 52) {
  let [x, y] = scr(wp); const d = document.createElement('div'); d.className = 'float'; d.textContent = text;
  // never stack on a word that is still on screen
  const now = S.rt; for (let i = floatsLive.length - 1; i >= 0; i--) if (now - floatsLive[i].t > 1.2) floatsLive.splice(i, 1);
  const hw = text.length * size * 0.33;
  const minor = size < 40;
  if (minor && floatsLive.some((f) => !f.minor && now - f.t < 1.1)) { return; }
  if (!minor) for (let i = floatsLive.length - 1; i >= 0; i--) if (!floatsLive[i].minor || now - floatsLive[i].t > 0.3) { floatsLive[i].el.remove(); floatsLive.splice(i, 1); }
  for (let i = floatsLive.length - 1; i >= 0; i--) { const f = floatsLive[i]; if (Math.abs(f.x - x) < f.hw + hw && Math.abs(f.y - y) < (f.s + size) * 0.6) { f.el.remove(); floatsLive.splice(i, 1); } }
  for (const b of Object.values(bubbles)) { if (b.until <= S.rt || b.el.style.display === 'none') continue; const r = b.el.getBoundingClientRect(); if (r.width && Math.abs(r.left + r.width / 2 - x) < r.width / 2 + hw && y > r.top - size * 0.6 && y < r.bottom + size * 0.6) { if (size < 40) return; y = r.bottom + size * 0.65; } }
  // never on the glue ring you are timing
  { const rg = $('ring'); if (rg && rg.style.display === 'block') { const r = rg.getBoundingClientRect(); if (r.width && x > r.left - hw && x < r.right + hw && y > r.top - size * 0.6 && y < r.bottom + size * 0.6) { if (minor) return; y = r.top - size * 0.7; } } }
  x = clamp(x, hw + 8, W() - hw - 8); y = Math.max(size * 0.6 + (WH() < 500 ? 56 : 84), y);
  { const he = $('hint'); if (he.style.display === 'block') { const hr = he.getBoundingClientRect(); if (hr.width && Math.abs(x - (hr.left + hr.right) / 2) < hr.width / 2 + hw && y > hr.top - size * 0.6 && y < hr.bottom + size * 0.6) y = hr.top > WH() / 2 ? hr.top - size * 0.7 : hr.bottom + size * 0.7; } }
  floatsLive.push({ x, y, hw, s: size, t: now, el: d, minor });
  d.style.left = x + 'px'; d.style.top = y + 'px'; d.style.color = color; d.style.fontSize = size + 'px'; worldEl.appendChild(d);
  setTimeout(() => d.remove(), 1150);
}
const marks = {};
function markEl(id, cls) { if (!marks[id]) { const d = document.createElement('div'); d.className = 'mark ' + (cls || ''); worldEl.appendChild(d); marks[id] = d; } return marks[id]; }
function placeEl(el, wp, minY = 0, maxY = 1e9) { const [x, y, z] = scr(wp); const hw = Math.max(40, (el.offsetWidth || 0) / 2 + 8); el.style.left = clamp(x, hw, W() - hw) + 'px'; el.style.top = Math.max(minY, Math.min(maxY, y)) + 'px'; el.style.display = z < 1 ? 'block' : 'none'; }
let hintKey = '', hintUntil = 0, hintShownAt = -9, hintPending = null;
function hint(html, dur = 4, key, urgent) {
  if (S.mode !== 'fight') return;
  // a hint stays up long enough to read: a newer one waits (an urgent one is never dropped for a calm one)
  if (hintKey && hintKey !== (key || html) && S.rt < hintUntil && S.rt - hintShownAt < 1.8) { if (!(hintPending && hintPending[3] && !urgent)) hintPending = [html, dur, key, urgent]; return; }
  hintPending = null; hintShownAt = S.rt;
  if (IS_TOUCH) html = html.replace('press <b>1</b>, <b>2</b> or <b>3</b> (or click a card)', '<b>tap a card</b>').replace('(SHIFT, or SPACE away from the King)', '(DASH button)').replace(/press <b>SPACE<\/b>/gi, (m) => (m[0] === 'P' ? 'Tap' : 'tap') + ' <b>GLUE/POP</b>');
  const el = $('hint'); el.innerHTML = html; el.style.display = 'block'; el.className = urgent ? 'urgent' : ''; hintRect = null;
  hintKey = key || html; hintUntil = S.rt + dur;
}
function clearHint(key) { if (!key) hintPending = null; if (!key || hintKey === key) { $('hint').style.display = 'none'; hintKey = ''; } }
function flash(op = 0.5, col = '#fff') { const f = $('flash'); f.style.background = col; f.style.transition = 'none'; f.style.opacity = op; requestAnimationFrame(() => { f.style.transition = 'opacity .35s'; f.style.opacity = 0; }); }

// ---------- state ----------
const S = {
  mode: 'title', diff: DIFFS.normal, round: 1, rt: 0, t: 0, timeScale: 1, slowLeft: 0, shake: 0, punch: 0, punchAt: new THREE.Vector3(),
  learn: {}, sus: 0, spares: 3, carry: [], mods: { relic: {} }, cardCount: {}, stats: {}, tut: {}, firstRun: true, endless: false, loseReason: '', modeT: 0, coneFrom: 1e9,
};
const H = { x: 9, z: 0.2, ai: 'enter', t: 0, hp: 100, hpMax: 100, atkT: 3, stunT: 0, flash: 0, power: null, target: null, def: null, walk: 0, ph: 0, ribAt: -99, burn: 0 };
const KS = { ai: 'wait', t: 0, attack: null, chooseT: 0, n: 0, forceSnap: false, flinch: 0, bob: 0, whisperFx: 0, boomT: 8 };
const IS = { x: -1, z: 2.6, vx: 0, vz: 0, face: 0, walk: 0, throwT: 0 };
const SQS = { on: false, t: 8, ai: 'idle', stunT: 0, x: 4.4, z: 2.9, target: null };
const BDS = { on: false, t: 9, ai: 'idle', stunT: 0, x: 5.0, z: -1.5, verseT: 0 };
const keys = new Set();
const flyers = []; // parts in the air
const shards = [];
const thrown = []; // bones thrown at someone

function resetRun() {
  const d = S.diff;
  S.round = 1; S.sus = 0; S.spares = d.spares; S.carry = []; S.endless = false;
  S.mods = { maxC: 3, speed: 1, magnet: 1, fall: 1, kingDmg: 1, kingCrack: 1, throwDmg: 1, relic: {} };
  S.cardCount = {};
  S.stats = { catches: 0, shatters: 0, pops: 0, snaps: 0, throws: 0, hits: 0, bonks: 0, seen: 0, golem: 0, t0: S.t };
  S.learn = {}; S.learned = '';
  for (const p of parts) { attachPart(p, true); p.cracks = 0; setSpare(p, false); clearGlue(p); }
  for (const f of flyers) f.marker.visible = false; flyers.length = 0; thrown.length = 0;
  GO.on = false; GO.g.visible = false; GO.carry = null;
}
function setSpare(p, on) { p.spare = on; p.boneG.visible = !on; p.spareG.visible = on; }
function clearGlue(p) { for (const b of p.glueBlobs) b.parent && b.parent.remove(b); p.glueBlobs.length = 0; }


// ---------- parts ----------
function attachPart(p, silent) {
  K.king.add(p.g); p.g.position.copy(p.socket); p.g.rotation.set(0, 0, 0); p.g.scale.setScalar(1);
  p.state = 'on'; p.g.visible = true; p.missT = 0;
  if (!silent) { p.cracks = p.spare ? 0 : Math.min(p.cracks, 1); p.flash = 1; }
}
function shieldBash() {
  if (S.mode !== 'fight' || H.ai === 'flee' || H.ai === 'enter' || H.ai === 'noticed') return;
  const p = weightedPart(attachedParts()); if (!p) return;
  floatText('SHIELD BASH!', new THREE.Vector3(H.x, 4.6, H.z), '#ffb36a', 40); sfx.heroHit(); S.shake = Math.max(S.shake, 0.4); KS.flinch = 1;
  p.cracks = Math.max(p.cracks, S.mods.maxC); S.quietSnap = true; crackPart(p, 0.01, 'hero'); S.quietSnap = false;
  if (!S.tut.bashHint) { S.tut.bashHint = true; hint('<b>Shield bash!</b> A bone flew off: catch it at the red X, then pop it back in.', 4, 'bash', true); }
}
function kingWhole() { let s = 0; for (const p of parts) s += p.state === 'on' ? 1 - 0.6 * clamp(p.cracks / S.mods.maxC, 0, 1) : 0; return s / parts.length; }
function attachedParts() { return parts.filter((p) => p.state === 'on'); }
function missingParts() { return parts.filter((p) => p.state !== 'on'); }
function partMid(p) { const v = new THREE.Vector3(); const off = p.name === 'head' ? [0.15, 0.6, 0] : p.name.startsWith('arm') ? [0, -1.1, 0] : [0, -0.5, 0]; v.set(...off); return p.g.localToWorld(v); }

function crackPart(p, amt, src) {
  if (p.state !== 'on' || amt <= 0) return;
  const before = Math.floor(p.cracks);
  p.cracks += amt; p.flash = 1;
  if (Math.floor(p.cracks) > before) sfx.crack();
  // at most two bones in the air at once: a third one holds at its last crack until one lands
  if (p.cracks >= S.mods.maxC) { if (flyers.length >= 2) p.cracks = S.mods.maxC - 0.01; else snapPart(p, src); }
}

function underUi(x, z) {
  const [sx, sy] = scr(new THREE.Vector3(x, 0, z));
  for (const id of ['tray', 'hint', 'hud']) { const el = $(id); if (!el || el.offsetParent === null) continue; const r = el.getBoundingClientRect(); if (!r.width) continue; if (sx > r.left - 50 && sx < r.right + 50 && sy > r.top - 60 && sy < r.bottom + 40) return true; }
  return sy > WH() - 60 || sx < 90 || sx > W() - 90;
}
// where a bone comes down: reachable for the imp, never trivial, never under the HUD
function landingSpot(T, from, near) {
  const reach = 5.2 * S.mods.speed * T * (S.diff.key === 'hard' ? 1.05 : 0.85) * (S.learn.far ? 1.15 : 1);
  let tx, tz, tries = 0;
  const cx = near === 'king' ? KX + 1.9 : IS.x, cz = near === 'king' ? 1.4 : IS.z;
  const tut = S.round === 1 && !S.tut.caught && near !== 'king';
  do {
    const a = rand(-Math.PI * 0.9, Math.PI * 0.6);
    const dist = near === 'king' ? rand(0.3, 1.6) : tut ? 2.2 : rand(Math.min(2.2, reach * 0.5), reach * (S.round === 1 ? 0.7 : 1));
    tx = cx + Math.cos(a) * dist; tz = cz + Math.sin(a) * dist * 0.8;
    tries++;
  } while ((tx < BOUNDS.x0 + 0.6 || tx > BOUNDS.x1 - 0.8 || tz < BOUNDS.z0 + 0.5 || tz > BOUNDS.z1 - 0.4 || Math.hypot(tx - KX, tz - KZ) < 1.8 || Math.hypot(tx - H.x, tz - H.z) < 1.4 || Math.hypot(tx - CHEST.x, tz - CHEST.z) < 1.4 || Math.hypot(tx - CAUL.x, tz - CAUL.z) < 1.9 || (tz < CAUL.z && tz > CAUL.z - 2.8 && Math.abs(tx - CAUL.x) < 2.1) || underUi(tx, tz)) && tries < 40);
  if (tries >= 40) { tx = KX + 2.6 + rand(-0.6, 0.6); tz = 2.2 + rand(-0.4, 0.4); }
  return [clamp(tx, BOUNDS.x0 + 0.6, BOUNDS.x1 - 0.8), clamp(tz, BOUNDS.z0 + 0.5, BOUNDS.z1 - 0.4)];
}
function launch(p, wp, T, tx, tz) {
  const g = 22, restY = 0.3;
  scene.add(p.g); p.g.position.copy(wp); p.g.scale.setScalar(1);
  p.vel.set((tx - wp.x) / T, (restY - wp.y + 0.5 * g * T * T) / T, (tz - wp.z) / T);
  p.spin.set(rand(-8, 8), rand(-8, 8), rand(-8, 8));
  const marker = makeMarkerCached(); marker.position.set(tx, 0.05, tz); marker.visible = true;
  p.state = 'flying';
  flyers.push({ p, t: 0, T, g, marker, land: new THREE.Vector3(tx, 0, tz) });
}
function snapPart(p, src) {
  if (p.state !== 'on') return;
  S.stats.snaps++;
  const wp = new THREE.Vector3(); p.g.getWorldPosition(wp);
  const wq = new THREE.Quaternion(); p.g.getWorldQuaternion(wq);
  scene.add(p.g); p.g.position.copy(wp); p.g.quaternion.copy(wq);
  clearGlue(p);
  const tut = S.round === 1 && !S.tut.caught && KS.forceSnap;
  const T = (tut ? 2.0 : S.diff.fly * rand(0.9, 1.12) * (S.round === 1 ? 1.25 : 1)) / S.mods.fall;
  const [tx, tz] = landingSpot(T, wp);
  launch(p, wp, T, tx, tz);
  sfx.snap(); S.shake = Math.max(S.shake, 0.5);
  burst(wp, 14);
  if (!S.quietSnap && !S.tut.firstSnap) floatText('SNAP!', wp.clone().add(new THREE.Vector3(0, 0.6, 0)), '#ffe14a', 62);
  S.lastSnapT = S.t;
  const first = !S.tut.firstSnap; S.tut.firstSnap = true;
  slowmo(first ? 1.1 : 0.35, first ? 0.3 : 0.5);
  S.punch = first ? 0.7 : 0.15; S.punchAt.copy(wp);
  const k = kind(p);
  later(0.15, () => { if (S.mode === 'fight') say('minion', LINES.minionSnap[k]); });
  later(0.9, () => { if (S.mode === 'fight' && p.state !== 'on') say('king', pick(LINES.kingSnap[k])); });
  if (!S.tut.catchHint) { S.tut.catchHint = true; hint('Catch it: stand on the red <b>X</b>!', 4, 'catch', true); }
}
const markerPool = [];
function makeMarkerCached() { const m = markerPool.find((m) => !m.visible) || (markerPool.push(makeMarker()), markerPool[markerPool.length - 1]); return m; }

function catchFlyer(i) {
  const f = flyers[i], p = f.p;
  f.marker.visible = false; flyers.splice(i, 1);
  p.state = 'carried'; S.carry.push(p); S.stats.catches++; if (bubbles.minion) bubbles.minion.until = 0;
  sfx.catch(); S.caughtAt = S.rt;
  clearHint('catch');
  if (!S.tut.caught) { S.tut.caught = true; hint('Now take it to the King and press <b>SPACE</b>', 6, 'pop'); }
  else if (kind(p) === 'head') say('king', LINES.kingCatchHead, 2.4);
  else if (rng() < 0.35) say('king', pick(LINES.kingCatch));
}
function updateFlyers(dt) {
  for (let i = flyers.length - 1; i >= 0; i--) {
    const f = flyers[i], p = f.p;
    f.t += dt;
    p.vel.y -= f.g * dt;
    p.g.position.addScaledVector(p.vel, dt);
    p.g.rotation.x += p.spin.x * dt; p.g.rotation.y += p.spin.y * dt; p.g.rotation.z += p.spin.z * dt;
    const k = clamp(f.t / f.T, 0, 1);
    f.marker.userData.shrink.scale.setScalar(lerp(2.2, 0.75, k));
    f.marker.children[1].material.opacity = 0.6 + 0.4 * Math.sin(S.rt * 20);
    // catch: the imp is under it while it comes down (one bone at a time)
    const dx = p.g.position.x - IS.x, dz = p.g.position.z - IS.z;
    const catchR = 0.95 * S.mods.magnet;
    if (p.vel.y < 0 && p.g.position.y < 2.2 && Math.hypot(dx, dz) < catchR && !S.carry.length && S.mode === 'fight') { catchFlyer(i); continue; }
    if (p.g.position.y <= 0.25 || f.t > f.T + 0.4) {
      f.marker.visible = false; flyers.splice(i, 1);
      // round 1, before your first catch: the bone bounces back up instead of shattering
      if (S.mode === 'fight' && S.round === 1 && !S.endless && !S.tut.caught && (S.r1Bounces = (S.r1Bounces || 0) + 1) <= 3) { const wp = p.g.position.clone(); wp.y = 0.4; sfx.bonk(); floatText('BOING!', wp.clone().add(new THREE.Vector3(0, 2.2, 0)), '#ffe14a', 40); const T = 1.6 / S.mods.fall; const [tx, tz] = landingSpot(T, wp); launch(p, wp, T, tx, tz); hint('Catch it: stand on the red <b>X</b>!', 3, 'catch', true); continue; }
      shatter(p);
    }
  }
}

function shatter(p) {
  if (S.mode !== 'fight') { p.state = 'shattered'; p.g.visible = false; return; }
  const wp = p.g.position.clone(); wp.y = 0.3;
  const seen = anyConeSees(wp.x, wp.z);
  p.state = 'shattered'; p.g.visible = false; scene.add(p.g);
  burst(wp, 26, true); sfx.shatter(); S.shake = Math.max(S.shake, 0.45); S.stats.shatters++;
  floatText('SHATTERED!', wp.clone().add(new THREE.Vector3(0, 1, 0)), '#ff5a5a', 50);
  if (S.spares <= 0) { lose('bones'); return; }
  S.spares--;
  addSus(seen ? 25 : 8, 'shatter');
  if (seen) later(0.4, () => say('hero', pick(LINES.heroSeesFloor), 2));
  // a spare flies out of the chest: catch that one too
  later(0.8, () => sendSpare(p));
}
function sendSpare(p) {
  if (S.mode !== 'fight' || p.state !== 'shattered') return;
  setSpare(p, true); p.cracks = 0; p.g.visible = true; p.g.rotation.set(0, 0, 0);
  const wp = new THREE.Vector3(CHEST.x + 0.3, 1.4, CHEST.z);
  const T = 1.55 * (S.diff.fly / 1.3) / S.mods.fall;
  const [tx, tz] = landingSpot(T, wp);
  launch(p, wp, T, tx, tz);
  sfx.snap(); burst(wp, 8);
  floatText(SPARE_NAME[kind(p)] + '!', wp.clone().add(new THREE.Vector3(0.4, 2.6, 0)), '#ffd9a0', 40);
  if (!S.tut.spareHint) { S.tut.spareHint = true; hint('A <b>spare</b> from the chest. Catch it!', 3.5, 'catch', true); }
}


function burst(wp, n = 14, big) {
  for (let i = 0; i < n; i++) {
    const s = new THREE.Mesh(shardGeo, shardMat); s.position.copy(wp);
    const sc = big ? rand(0.8, 2.2) : rand(0.6, 1.4); s.scale.setScalar(sc);
    s.userData.v = new THREE.Vector3(rand(-4, 4), rand(2, big ? 9 : 7), rand(-3, 4)); s.userData.life = rand(0.9, 1.6);
    scene.add(s); shards.push(s);
  }
  while (shards.length > 140) { const s = shards.shift(); scene.remove(s); }
}
function glueSplat(wp, n = 6) {
  for (let i = 0; i < n; i++) {
    const s = new THREE.Mesh(shardGeo, glueMat); s.position.copy(wp); s.scale.setScalar(rand(0.7, 1.5));
    s.userData.v = new THREE.Vector3(rand(-2.5, 2.5), rand(1, 5), rand(-2, 2.5)); s.userData.life = rand(0.5, 0.9); s.userData.glue = true;
    scene.add(s); shards.push(s);
  }
}
const glueMat = M(0x7dff6a, { emissive: 0x2a9a1a, emissiveIntensity: 0.6 });
function updateShards(dt) {
  for (let i = shards.length - 1; i >= 0; i--) {
    const s = shards[i]; const u = s.userData;
    u.life -= dt; u.v.y -= 18 * dt; s.position.addScaledVector(u.v, dt);
    if (s.position.y < 0.05) { s.position.y = 0.05; u.v.multiplyScalar(0.3); }
    s.rotation.x += dt * 9; s.rotation.z += dt * 6;
    if (u.life < 0.3) s.scale.multiplyScalar(0.9);
    if (u.life <= 0) { scene.remove(s); shards.splice(i, 1); }
  }
}

function slowmo(real, scale) { S.slowLeft = Math.max(S.slowLeft, real); S.timeScale = Math.min(S.timeScale, scale); }

const WHY_TXT = { missing: 'he SEES a missing bone!', carry: 'he SEES you carrying a bone!', pop: 'he SAW you pop it in!', flying: 'he SEES a flying bone!', shatter: 'a bone shattered!', squire: 'the squire is watching you!' };
function addSus(v, why) {
  if (S.mode !== 'fight') return;
  if (v > 0) v *= (S.endless ? 1 : S.round === 1 ? 0.55 : S.round === 2 ? 0.8 : 1) * (1 - 0.08 * (S.lossStreak || 0));
  if (v > 0 && why) { const w = (S.why = S.why || {}); const o = w[why]; w[why] = { v: (o && S.rt - o.t < 1.2 ? o.v : 0) + v, t: S.rt }; }
  S.sus = clamp(S.sus + v, 0, 100);
  if (S.sus >= 100) lose('sus');
}


// ---------- game-time scheduler (so slow motion and films stay in sync) ----------
const timers = [];
function later(sec, fn) { timers.push({ at: S.t + sec, fn }); }
function runTimers() { for (let i = timers.length - 1; i >= 0; i--) if (S.t >= timers[i].at) { const f = timers[i].fn; timers.splice(i, 1); f(); } }

// ---------- the King ----------
function attackAvailable(a) {
  if (a.key === 'roar') return PART.head.state === 'on';
  if (a.key === 'swing') return PART.armR.state === 'on' || PART.armL.state === 'on';
  if (a.key === 'stomp') return PART.legR.state === 'on' && PART.legL.state === 'on';
}
// the King fights on his own: he picks his attacks, and every attack cracks one of his bones
function kingPick() {
  const av = ATTACKS.filter(attackAvailable); if (!av.length) { KS.chooseT = 0; if (rng() < 0.3) say('king', 'mmf! MMF!', 1.5); return; }
  const sw = av.find((a) => a.key === 'swing');
  let a;
  if (S.round === 1 && !S.endless && !S.tut.forced && KS.n >= 1 && sw) { a = sw; KS.forceSnap = true; S.tut.forced = true; }
  else { const w = (x) => (x.key === 'roar' ? 0.8 : x.key === 'swing' ? 1.4 : 1.1); let tot = av.reduce((s, x) => s + w(x), 0), r = rng() * tot; a = av[0]; for (const x of av) if ((r -= w(x)) < 0) { a = x; break; } }
  KS.attack = a; KS.ai = 'windup'; KS.t = 0.6; KS.n++;
  if (a.key === 'roar') sfx.roar();
  if (KS.forceSnap) say('king', 'BEHOLD MY WRATH!', 1.8);
  else if (rng() < 0.4) say('king', pick(LINES.kingAttack[a.key]), 1.6);
}
function kingPause() { return S.round === 1 && !S.endless ? 1.9 : 1.35; }
function spareOf(a) { return a.key === 'roar' ? (PART.head.spare ? 'head' : null) : a.key === 'swing' ? ((PART.armR.state === 'on' ? PART.armR : PART.armL).spare ? 'arm' : null) : (PART.legR.spare || PART.legL.spare ? 'leg' : null); }
function resolveAttack() {
  const a = KS.attack; let dmg = a.dmg * S.mods.kingDmg;
  const sp = spareOf(a); if (sp) dmg *= SPARE_FX[sp].dmg;
  // a King in one piece hits hard; a missing or badly cracked bone makes him weak
  const whole = kingWhole(); dmg *= S.round === 1 ? 0.6 + 0.4 * whole : 0.35 + 0.65 * whole;
  // from round 2 the King's own blows only wear the hero down slowly: your thrown bones finish him
  if (S.round >= 2) dmg *= 0.3;
  if (S.round >= 3) dmg *= 0.9;
  if (S.round === 1 && !S.endless) dmg *= 0.8;
  const kc = S.diff.kingCrack * S.mods.kingCrack;
  if (a.key === 'roar') {
    for (let i = 0; i < 3; i++) later(i * 0.08, () => wave(KX + 1.0, KZ, 0xffe14a, 1.6, 0.7, 4.3 + K.body.position.y, true, 1));
    crackPart(PART.head, 0.85 * kc, 'self'); KS.forceSnap = false;
    S.shake = Math.max(S.shake, 0.25);
    stunHero(1.2 * (sp ? 1.6 : 1));
    if (sp) { burst(new THREE.Vector3(KX + 1.0, 4.4, KZ), 12); floatText('PUMPKIN SEEDS!', new THREE.Vector3(H.x, 4.4, H.z), '#ff9a2a', 34); }
  } else if (a.key === 'swing') {
    const arm = PART.armR.state === 'on' ? PART.armR : PART.armL;
    sfx.swing();
    if (KS.forceSnap) arm.cracks = Math.max(arm.cracks, S.mods.maxC - 0.95);
    crackPart(arm, 1.0 * kc, 'self');
    if (arm === PART.armL) dmg *= 0.6;
    KS.forceSnap = false;
    if (sp) { H.burn = 2.5; floatText('HOT HOT HOT!', new THREE.Vector3(H.x, 4.4, H.z), '#ffb000', 34); later(0.6, () => say('hero', 'MY HAIR!', 1.4)); }
  } else if (a.key === 'stomp') {
    sfx.stomp(); S.shake = Math.max(S.shake, 0.6); wave(KX + 0.6, KZ + 0.4, 0xffd23a, 6, 0.55); wave(KX + 0.6, KZ + 0.4, 0xffffff, 4, 0.4);
    const lr = PART.legR, ll = PART.legL, lim = S.mods.maxC - 0.05;
    crackPart(lr, 0.6 * kc, 'self'); KS.forceSnap = false;
    if (lr.state !== 'on' && ll.state === 'on') ll.cracks = Math.min(lim, ll.cracks + 0.6 * kc); else crackPart(ll, 0.6 * kc, 'self');
    for (const f of flyers) f.p.vel.y += 1.5;
    if (sp) { wave(KX + 0.6, KZ + 0.4, 0xb07a3a, 8, 0.7); floatText('CREAK... BOOM!', new THREE.Vector3(H.x, 4.4, H.z), '#e0b070', 34); }
  }
  if (!heroTargetable()) return;
  S.stats.dmgKing = (S.stats.dmgKing || 0) + dmg;
  hurtHero(dmg);
  // a hurt hero answers with a shield bash that knocks one bone loose: there is always a catch
  if (S.round >= 2 && H.hp > 0) { const fr = H.hp / H.hpMax; for (const th of (S.round >= 7 ? [0.6, 0.3] : [0.5])) if (fr <= th && !(S.bashed || []).includes(th)) { (S.bashed = S.bashed || []).push(th); later(0.6, shieldBash); } }
  if (H.ai === 'idle' || (H.ai === 'windup' && !H.power)) { H.ai = 'stagger'; H.t = 0.35; }
  H.x = Math.min(H.x + 0.35, 3.4);
  if (rng() < 0.2) say('hero', pick(LINES.heroHit), 1.6);
}
// round 1 is the lesson: the hero cannot fall until you have popped a bone back in once
function r1Guard() { return S.round === 1 && !S.endless && (S.startAt || 1) === 1 && !(S.stats.pops > 0); }
function hurtHero(dmg) {
  H.hp = Math.max(0, H.hp - dmg); H.flash = 1; sfx.hit(); slowmo(0.07, 0.05);
  if (H.hp <= 0 && r1Guard()) { H.hp = 1; if (S.rt - (S.r1HintAt || -99) > 6) { S.r1HintAt = S.rt; hint('Pop a bone back in to finish him!', 4, 'pop', true); floatText('NOT YET!', new THREE.Vector3(H.x, 3.2, H.z), '#ff6a6a', 40); } return; }
  if (H.hp <= 0) winRound();
}
function updateKing(dt) {
  const k = KS;
  k.t -= dt; k.flinch = Math.max(0, k.flinch - dt * 3); k.whisperFx = Math.max(0, k.whisperFx - dt * 2);
  if (S.mode !== 'fight') return;
  if (k.ai === 'wait') { if (H.ai !== 'enter') { k.ai = 'recover'; k.t = 0.6; } return; }
  if (S.mods.relic.boomerang) {
    k.boomT -= dt;
    if (k.boomT <= 0 && k.ai === 'choose' && heroTargetable() && (PART.armR.state === 'on' || PART.armL.state === 'on')) { k.boomT = 10; kingThrowsArm(); return; }
  }
  if (k.ai === 'choose') { k.chooseT += dt; if (k.chooseT > kingPause()) { kingPick(); if (KS.attack && KS.attack.key === 'swing' && S.t - (S.lastSnapT ?? S.roundStartT ?? 0) > 14 && !flyers.length && !S.carry.length) KS.forceSnap = true; } }
  else if (k.ai === 'windup') { if (k.t <= 0) { k.ai = 'strike'; k.t = 0.18; } }
  else if (k.ai === 'strike') { if (k.t <= 0) { resolveAttack(); k.ai = 'recover'; k.t = 0.55; } }
  else if (k.ai === 'recover') { if (k.t <= 0) { k.ai = 'choose'; k.chooseT = 0; k.attack = null; } }
}
// Boomerang Arm: the King throws his own arm at the hero, and it comes back down near him
function kingThrowsArm() {
  const arm = PART.armR.state === 'on' ? PART.armR : PART.armL;
  const wp = new THREE.Vector3(); arm.g.getWorldPosition(wp);
  say('king', pick(LINES.kingThrowArm), 1.6); sfx.swing(); KS.flinch = 1;
  throwPart(arm, wp, 'hero', { by: 'king', T: 0.55 });
}

// ---------- thrown bones ----------
function targetPos(tg) {
  if (tg === 'squire') return new THREE.Vector3(SQS.x, 1.3, SQS.z);
  if (tg === 'bard') return new THREE.Vector3(BDS.x, 1.7, BDS.z);
  return new THREE.Vector3(H.x, 2.3 * heroScale(), H.z);
}
function throwPart(p, from, target, o) {
  scene.add(p.g); p.g.position.copy(from); p.g.scale.setScalar(0.85); p.state = 'thrown'; p.g.visible = true;
  thrown.push({ p, from: from.clone(), t: 0, T: o.T || 0.45, target, by: o.by });
}
function throwBone() {
  const p = S.carry[0]; if (!p) return;
  let tg = 'hero', best = heroTargetable() ? Math.hypot(H.x - IS.x, H.z - IS.z) : 1e9;
  if (SQS.on && SQS.stunT <= 0) { const d = Math.hypot(SQS.x - IS.x, SQS.z - IS.z); if (d < best) { best = d; tg = 'squire'; } }
  if (BDS.on && BDS.stunT <= 0) { const d = Math.hypot(BDS.x - IS.x, BDS.z - IS.z); if (d < best) { best = d; tg = 'bard'; } }
  if (best > 1e8) return;
  S.carry.shift();
  throwPart(p, new THREE.Vector3(IS.x, 1.6, IS.z), tg, { by: 'imp', T: clamp(best / 15, 0.28, 0.55) });
  S.stats.throws++; sfx.swing(); IS.throwT = 0.3; IS.face = Math.atan2(-(targetPos(tg).z - IS.z), targetPos(tg).x - IS.x);
  S.tut.thrown = true; clearHint('throw');
}
function updateThrown(dt) {
  for (let i = thrown.length - 1; i >= 0; i--) {
    const o = thrown[i]; o.t += dt; const k = clamp(o.t / o.T, 0, 1);
    const to = targetPos(o.target);
    o.p.g.position.lerpVectors(o.from, to, k); o.p.g.position.y += Math.sin(Math.PI * k) * 1.6;
    o.p.g.rotation.z += dt * 22; o.p.g.rotation.x += dt * 9;
    if (k >= 1) { thrown.splice(i, 1); hitWith(o); }
  }
}
function hitWith(o) {
  const p = o.p, at = targetPos(o.target), head = kind(p) === 'head';
  if (S.mode !== 'fight') { p.state = 'shattered'; p.g.visible = false; return; }
  sfx.bonk(); burst(at, 10); S.shake = Math.max(S.shake, 0.3);
  if (o.target === 'hero' && heroTargetable()) {
    const skull = S.mods.relic.skull && o.by !== 'king';
    let dmg = o.by === 'king' ? 12 * S.mods.kingDmg : 26 * S.mods.throwDmg * (skull ? (head ? 4 : 2) : 1) * (S.learn.helmet ? 0.7 : 1);
    floatText(o.by === 'king' ? 'ARM-ERANG!' : skull && head ? 'SKULL CANNON!' : 'BONK!', at.clone().add(new THREE.Vector3(0, 2.0, 0)), '#ffd23a', 40);
    if (o.by !== 'king') S.stats.hits++;
    if (S.mods.relic.hot && o.by !== 'king') { H.burn = 3; floatText('HOT!', at.clone().add(new THREE.Vector3(0.6, 2, 0)), '#ff7a2a', 34); }
    later(0.3, () => { if (S.mode === 'fight') say('hero', pick(LINES.heroBonked), 1.8); });
    stunHero(o.by === 'king' ? 1.4 : skull && head ? 3 : 1.1, true);
    if (o.by === 'king') S.stats.dmgArm = (S.stats.dmgArm || 0) + dmg; else S.stats.dmgThrow = (S.stats.dmgThrow || 0) + dmg;
    hurtHero(dmg);
    if (S.mode !== 'fight') { p.state = 'shattered'; p.g.visible = false; return; }
  } else if (o.target === 'squire' && SQS.on) {
    SQS.stunT = S.learn.duck ? 5 : 8; SQS.ai = 'idle'; S.stats.bonks++; say('squire', pick(LINES.squireBonk)); floatText('BONK!', at.clone().add(new THREE.Vector3(0, 1, 0)), '#ffd23a', 50);
  } else if (o.target === 'bard' && BDS.on) {
    BDS.stunT = 10; BDS.verseT = 0; S.stats.bonks++; say('bard', pick(LINES.bardBonk)); floatText('BONK!', at.clone().add(new THREE.Vector3(0, 1, 0)), '#ffd23a', 50);
  }
  // Ricochet: the bone flies straight back into your hands
  if (S.mods.relic.ricochet && o.by !== 'king' && !S.carry.length) { p.state = 'carried'; S.carry.push(p); floatText('RICOCHET!', new THREE.Vector3(IS.x, 2.6, IS.z), '#3dd0ff', 40); sfx.catch(); return; }
  // otherwise it bounces off and comes down again: catch it before it shatters
  const T = (o.by === 'king' ? 1.25 : 1.15) * (S.diff.fly / 1.3) / S.mods.fall;
  const [tx, tz] = landingSpot(T, at, o.by === 'king' ? 'king' : null);
  launch(p, at.clone(), T, tx, tz);
  // a bone flying past his nose: his eyes follow it to where it lands (a window to pop in another bone unseen)
  if (o.target === 'hero' && o.by !== 'king') { H.stare = { x: tx, z: tz, until: S.t + T + 1.8 }; if (!S.tut.stareHint) { S.tut.stareHint = true; later(1.2, () => hint('His eyes follow the bone: <b>pop</b> one in now!', 3.5, 'stare', true)); } }
}

function animateKing(dt) {
  const k = KS, body = K.body;
  const lr = PART.legR.state !== 'on', ll = PART.legL.state !== 'on';
  const tilt = (lr ? 0.2 : 0) - (ll ? 0.2 : 0);
  K.king.rotation.x = damp(K.king.rotation.x, tilt, 6, dt);
  const sink = lr && ll ? -0.95 : (lr || ll ? -0.2 : 0);
  let jump = 0;
  if (k.ai === 'windup' && k.attack && k.attack.key === 'stomp') jump = 0.35 * (1 - k.t / 0.55);
  body.position.y = damp(body.position.y, sink + jump, k.ai === 'strike' ? 30 : 8, dt);
  const breathe = Math.sin(S.rt * 2.2) * 0.03; body.scale.y = 1 + breathe;
  K.cape.rotation.x = Math.sin(S.rt * 1.7) * 0.05; K.cape.rotation.z = -0.05 + Math.sin(S.rt * 1.3) * 0.04;
  K.king.rotation.y = -k.flinch * 0.15;
  for (const p of parts) {
    if (p.state !== 'on') continue;
    p.g.position.copy(p.socket); p.g.position.y += body.position.y;
    // cracked bones shake, and flash when they are about to go
    const danger = p.cracks / S.mods.maxC;
    if (danger > 0.62) { p.g.position.x += Math.sin(S.rt * 60 + p.socket.z) * 0.03 * danger; p.g.position.z += Math.cos(S.rt * 53) * 0.02 * danger; }
  }
  const a = k.attack ? k.attack.key : null;
  const armR = PART.armR, armL = PART.armL, head = PART.head;
  const swingArm = armR.state === 'on' ? armR : armL;
  for (const arm of [armR, armL]) {
    if (arm.state !== 'on') continue;
    let target = arm === armL ? 0.25 + Math.sin(S.rt * 2) * 0.05 : 0.15 + Math.sin(S.rt * 2 + 1) * 0.05;
    let rate = 6;
    if (a === 'swing' && arm === swingArm) {
      if (k.ai === 'windup') { target = 3.7; rate = 9; }
      else if (k.ai === 'strike') { target = 1.1; rate = 26; }
    }
    if (a === 'roar' && (k.ai === 'windup' || k.ai === 'strike')) { target = 2.2; rate = 8; arm.g.rotation.x = damp(arm.g.rotation.x, (arm === armR ? 1 : -1) * 0.6, 8, dt); }
    else arm.g.rotation.x = damp(arm.g.rotation.x, 0, 6, dt);
    if (PART.head.state !== 'on') { target = 1.6 + Math.sin(S.rt * 9 + (arm === armR ? 0 : 2)) * 0.9; rate = 10; }
    arm.g.rotation.z = damp(arm.g.rotation.z, target, rate, dt);
  }
  if (head.state === 'on') {
    let hr = Math.sin(S.rt * 1.1) * 0.05, jaw = 0;
    if (a === 'roar' && k.ai === 'windup') { hr = 0.35; jaw = 0.25; }
    if (a === 'roar' && (k.ai === 'strike' || (k.ai === 'recover' && k.t > 0.25))) { hr = -0.25; jaw = 0.75; }
    if (k.ai === 'choose' && k.chooseT > 2) hr += Math.sin(S.rt * 3) * 0.04;
    head.g.rotation.z = damp(head.g.rotation.z, hr, 10, dt);
    head.jaw.rotation.z = damp(head.jaw.rotation.z, -jaw, 18, dt);
  }
  for (const leg of [PART.legR, PART.legL]) {
    if (leg.state !== 'on') continue;
    let lt = 0;
    if (a === 'stomp' && leg === PART.legR) { if (k.ai === 'windup') lt = 1.0; else if (k.ai === 'strike') lt = -0.1; }
    leg.g.rotation.z = damp(leg.g.rotation.z, lt, k.ai === 'strike' ? 30 : 9, dt);
  }
  // visuals: tint, crack lines, glue
  for (const p of parts) {
    p.flash = Math.max(0, p.flash - dt * 3);
    const d = clamp(p.cracks / S.mods.maxC, 0, 1);
    const pulse = d > 0.62 ? 0.5 + 0.5 * Math.sin(S.rt * 14) : 0;
    const powered = H.power === p && H.ai === 'windup';
    for (const m of p.mats) {
      const base = m.userData.base; if (!base) continue;
      m.color.copy(base).lerp(_dark, d * 0.45);
      if (m.emissive) m.emissive.setRGB(pulse * 0.6 + p.flash * 0.4 + (powered ? 0.5 + 0.5 * Math.sin(S.rt * 22) : 0) * 0.8, pulse * 0.05 + p.flash * 0.4 + (powered ? 0.3 : 0), p.flash * 0.3);
    }
    const n = Math.floor(clamp(p.cracks, 0, 99) / S.mods.maxC * (p.crackLines.length + 0.99));
    p.crackLines.forEach((c, i) => (c.visible = i < n));
  }
}
const _dark = new THREE.Color(0x8a6a4a);

// ---------- Sir Brannoc ----------
function heroScale() { return Math.min(1.5, 1 + 0.06 * (S.round - 1)); }
function heroTargetable() { return S.mode === 'fight' && !['enter', 'flee', 'noticed'].includes(H.ai); }
function stunHero(sec, quiet) {
  if (!heroTargetable()) return;
  if (S.t - (H.lastStunAt ?? -99) < 4) sec *= 0.6; H.lastStunAt = S.t;
  H.ai = 'stun'; H.t = sec; H.stunT = sec; H.power = null;
  if (!quiet) say('hero', pick(LINES.heroStun), 1.6);
}
function updateHero(dt) {
  const h = H; h.t -= dt;
  if (h.burn > 0 && S.mode === 'fight') { h.burn -= dt; h.hp -= 3 * dt; h.flash = Math.max(h.flash, 0.4); if (h.hp <= 0) { if (r1Guard()) h.hp = 1; else { winRound(); return; } } }
  h.flash = Math.max(0, h.flash - dt * 3); h.stunT = Math.max(0, h.stunT - dt);
  const home = KX + 4.4;
  if (S.mode === 'won' || h.ai === 'flee') {
    h.x += dt * 8; h.y = (h.y || 0) + (h.vy || 0) * dt; h.vy = (h.vy || 0) - 20 * dt; if (h.y < 0) { h.y = 0; h.vy = 0; }
    HE.rig.rotation.z += dt * 7; return;
  }
  if (S.mode !== 'fight') return;
  const d = h.def;
  if (h.ai === 'enter') {
    h.x = damp(h.x, home, 2.4, dt); h.walk += dt * 9;
    if (Math.abs(h.x - home) < 0.15) { h.ai = 'idle'; h.atkT = 2.2; }
    return;
  }
  if (h.ai === 'idle') {
    h.x = damp(h.x, home, 4, dt);
    h.atkT -= dt;
    if (h.atkT <= 0) {
      h.atkT = d.atk * S.diff.heroAtk * rand(0.85, 1.15);
      const at = attachedParts(); if (!at.length) return;
      h.n = (h.n || 0) + 1;
      h.power = d.power && h.n % 3 === 0 ? pick(at) : null;
      h.target = h.power || weightedPart(at);
      h.ai = 'windup'; h.t = h.power ? 1.6 : 0.5;
      if (h.power) {
        say('hero', pick(LINES.heroPower).replace('{B}', kind(h.power).toUpperCase()), 1.8);
        if (!S.tut.powerHint) { S.tut.powerHint = true; hint('<b>POWER STRIKE</b> coming! Throw a bone at him to stop it.', 4, 'power', true); }
      } else if (rng() < 0.2) say('hero', pick(LINES.heroAttack), 1.2);
    }
  } else if (h.ai === 'windup') {
    if (h.t <= 0) { h.ai = 'lunge'; h.t = 0.2; }
  } else if (h.ai === 'lunge') {
    h.x = damp(h.x, KX + 2.4, 18, dt);
    if (h.t <= 0) {
      // Rib Cage: a lunging hero gets stuck in the King's ribs
      if (S.mods.relic.ribs && S.t - h.ribAt > 12) {
        h.ribAt = S.t; h.ai = 'trapped'; h.t = 3; h.power = null; sfx.bonk(); S.shake = Math.max(S.shake, 0.3);
        floatText('STUCK IN THE RIBS!', new THREE.Vector3(KX + 1.6, 3.4, KZ), '#e8dcc0', 40); say('hero', 'LET ME OUT!', 1.6); return;
      }
      const tgt = h.target && h.target.state === 'on' ? h.target : weightedPart(attachedParts());
      if (tgt) { if (h.power) { tgt.cracks = Math.max(tgt.cracks, S.mods.maxC - 0.3); floatText('SNAP!', partMid(tgt).add(new THREE.Vector3(0, 0.8, 0)), '#ff6a6a', 44); } crackPart(tgt, (h.power ? 1.7 : d.crack) * S.diff.heroCrack * (1 - 0.08 * (S.lossStreak || 0)) * (S.round === 1 ? 0.8 : 1), 'hero'); }
      sfx.heroHit(); KS.flinch = 1; S.shake = Math.max(S.shake, h.power ? 0.4 : 0.15);
      h.power = null; h.ai = 'back'; h.t = 0.35;
    }
  } else if (h.ai === 'trapped') {
    h.x = damp(h.x, KX + 1.7, 10, dt); h.hp -= 2 * dt; h.flash = Math.max(h.flash, 0.25);
    if (h.hp <= 0) { if (r1Guard()) h.hp = 1; else { winRound(); return; } }
    if (h.t <= 0) { h.ai = 'back'; h.t = 0.4; }
  } else if (h.ai === 'back' || h.ai === 'stagger') {
    h.x = damp(h.x, home, 6, dt); if (h.t <= 0) h.ai = 'idle';
  } else if (h.ai === 'stun') {
    if (h.t <= 0) h.ai = 'idle';
  }
}
function weightedPart(at) {
  if (!at.length) return null;
  const w = (p) => (kind(p) === 'head' ? 1 : kind(p) === 'arm' ? 1.4 : 1.2);
  let tot = at.reduce((s, p) => s + w(p), 0), r = rng() * tot;
  for (const p of at) if ((r -= w(p)) < 0) return p;
  return at[0];
}

function animateHero(dt) {
  const h = H; const sc = heroScale();
  HE.hero.position.set(h.x, h.y || 0, h.z); HE.hero.scale.setScalar(sc);
  for (const m of HE.mats) if (m.emissive) m.emissive.setRGB(h.flash * 0.8, 0, 0);
  const walking = h.ai === 'enter' || h.ai === 'back';
  if (walking) h.walk += dt * 10;
  HE.legs[0].rotation.z = walking ? Math.sin(h.walk) * 0.5 : 0; HE.legs[1].rotation.z = walking ? -Math.sin(h.walk) * 0.5 : 0;
  let arm = 0.3 + Math.sin(S.rt * 3) * 0.1, shield = 0.2, lean = 0, headY = 0;
  if (h.ai === 'windup') { arm = h.power ? 4.05 : 3.85; lean = -0.12; }
  if (h.ai === 'lunge') { arm = 1.0; lean = 0.25; }
  if (h.ai === 'stagger') { lean = -0.3; }
  if (h.ai === 'stun') { lean = -0.15 + Math.sin(S.rt * 8) * 0.1; arm = -0.2; shield = -0.2; HE.headG.rotation.x = Math.sin(S.rt * 6) * 0.3; } else HE.headG.rotation.x = 0;
  if (CONE.on) { headY = clamp((CONE.ang - Math.PI) * 0.7, -0.8, 0.8); if (h.def && h.def.mirror) shield = 2.0; }
  if (h.ai === 'trapped') { lean = Math.sin(S.rt * 14) * 0.2; arm = 2.2 + Math.sin(S.rt * 11) * 0.4; }
  if (h.ai === 'enter' && S.round > 1) arm = 2.6 + Math.sin(S.rt * 9) * 0.3;
  HE.armS.rotation.z = damp(HE.armS.rotation.z, arm, h.ai === 'lunge' ? 26 : 10, dt);
  HE.armH.rotation.z = damp(HE.armH.rotation.z, shield, 8, dt);
  // a raised sword leans out, away from his own head
  HE.armS.rotation.x = damp(HE.armS.rotation.x, h.ai === 'windup' || (h.ai === 'enter' && S.round > 1) ? -0.45 : 0, 10, dt);
  HE.torso.rotation.z = damp(HE.torso.rotation.z, lean, 10, dt);
  HE.headG.rotation.y = headY;
  HE.mirror.visible = !!(h.def && h.def.mirror);
  const eyeGlow = CONE.on;
  for (const e of HE.eyes) { e.material.color.setHex(eyeGlow ? 0xfff36a : 0x1d1030); e.scale.setScalar(eyeGlow ? 1.6 : 1); }
  HE.plume.material.color.setHSL((S.round * 0.13) % 1, 0.8, 0.55);
  if (S.mode !== 'won' && h.ai !== 'flee') HE.rig.rotation.z = damp(HE.rig.rotation.z, 0, 10, dt);
}

// ---------- the imp (you) ----------
function nearKing() { return Math.hypot(IS.x - (KX + 0.4), IS.z - KZ) < 2.8; }
// SPACE does one thing at a time: next to the King it pops the bone back in; anywhere else it throws the bone at the hero
function actionPress() {
  if (S.mode !== 'fight' || !S.carry.length) return;
  if (nearKing()) popBone();
  else if (S.round === 1 && !S.endless && (S.startAt || 1) === 1 && !(S.stats.pops > 0)) { if (S.rt - (S.toKingAt || -9) > 3) { S.toKingAt = S.rt; hint('Take it to the <b>King</b> first!', 2.5, 'pop'); } }
  else throwBone();
}
function popBone() {
  const p = S.carry.shift();
  attachPart(p); S.stats.pops++; if (bubbles.minion) bubbles.minion.until = 0;
  sfx.pop(); S.shake = Math.max(S.shake, 0.25);
  floatText('POP!', partMid(p), '#7dff6a', 62);
  clearHint('pop');
  if (coneSeesKing()) {
    addSus(40, 'pop'); S.stats.seen++;
    later(0.25, () => { if (S.mode === 'fight') say('hero', pick(LINES.heroSeesPop), 2); });
    later(0.1, () => floatText('HE SAW THAT!', new THREE.Vector3(H.x, 3.9 * heroScale(), H.z), '#ff6a3a', 40));
  } else {
    addSus(-5, 'pop');
    if (p.spare) say('king', LINES.kingSpare[kind(p)]); else if (rng() < 0.7) say('king', pick(LINES.kingPop));
  }
  if (S.round === 1 && !S.endless && !S.tut.popped) { S.tut.popped = true; S.coneFrom = Math.min(S.coneFrom, S.t + 3.5); later(9, () => { if (S.mode === 'fight' && !S.tut.thrown && !S.tut.throwHint) { S.tut.throwHint = true; hint('Next bone: press <b>SPACE</b> away from the King to <b>throw</b> it at the hero!', 5, 'throw'); } }); }
}
function updateImp(dt) {
  let ix = 0, iz = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) iz -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) iz += 1;
  ix += touch.x; iz += touch.y;
  if (mouse.held) {
    mouse.ndc.set((mouse.x / W()) * 2 - 1, -(mouse.y / WH()) * 2 + 1);
    mouse.ray.setFromCamera(mouse.ndc, camera);
    if (mouse.ray.ray.intersectPlane(mouse.plane, mouse.hit)) {
      const dx = mouse.hit.x - IS.x, dz = mouse.hit.z - IS.z, d = Math.hypot(dx, dz);
      if (d > 0.25) { const k = Math.min(1, d / 0.8); ix += (dx / d) * k; iz += (dz / d) * k; }
    }
  }
  if (bot.on) { const b = bot.skill <= 0 ? [0, 0] : botMove(); ix = b[0]; iz = b[1]; }
  if (dirMove) { const dx = dirMove.x - IS.x, dz = dirMove.z - IS.z, d = Math.hypot(dx, dz); if (d > 0.12) { ix = dx / d; iz = dz / d; } else { ix = 0; iz = 0; } }
  const len = Math.hypot(ix, iz); if (len > 1) { ix /= len; iz /= len; }
  const sp = 5.4 * S.mods.speed * (S.carry.length ? 0.92 : 1);
  IS.throwT = Math.max(0, IS.throwT - dt);
  IS.vx = damp(IS.vx, ix * sp, 14, dt); IS.vz = damp(IS.vz, iz * sp, 14, dt);
  const mx = IS.vx, mz = IS.vz;
  const ox = IS.x, oz = IS.z;
  IS.x = clamp(IS.x + mx * dt, BOUNDS.x0, BOUNDS.x1); IS.z = clamp(IS.z + mz * dt, BOUNDS.z0, BOUNDS.z1);
  // never walk off the screen (narrow windows and phones see less of the room)
  if (!dirCam) { const M = 64; const [sx, sy] = scr(_v2.set(IS.x, 0.4, IS.z)); if (sx < M || sx > W() - M || sy > WH() - 14) { const [ux, uy] = scr(_v2.set(ox, 0.4, IS.z)); if (!(ux < M || ux > W() - M || uy > WH() - 14)) IS.x = ox; else { const [vx2, vy2] = scr(_v2.set(IS.x, 0.4, oz)); if (!(vx2 < M || vx2 > W() - M || vy2 > WH() - 14)) IS.z = oz; else { IS.x = ox; IS.z = oz; } } } }
  // don't walk through the King, the hero or the chest
  for (const [cx, cz, r] of [[KX, KZ, 1.05], [H.x, H.z, 0.6 * heroScale()], [CHEST.x, CHEST.z, 1.25], [CAUL.x, CAUL.z, 1.1]]) {
    const dx = IS.x - cx, dz = IS.z - cz, d = Math.hypot(dx, dz);
    if (d < r && d > 0.001) { IS.x = cx + (dx / d) * r; IS.z = cz + (dz / d) * r; }
  }
  if (Math.hypot(mx, mz) > 0.5 && IS.throwT <= 0) IS.face = Math.atan2(-mz, mx);
}
function animateImp(dt) {
  const g = IM.imp; g.position.set(IS.x, 0, IS.z);
  g.rotation.y = damp(g.rotation.y, IS.face, 14, dt);
  const moving = Math.hypot(IS.vx, IS.vz) > 0.5;
  IS.walk += dt * (moving ? 16 : 3);
  IM.rig.position.y = moving ? Math.abs(Math.sin(IS.walk)) * 0.16 : Math.sin(IS.walk) * 0.03;
  IM.feet[0].position.x = 0.03 + (moving ? Math.sin(IS.walk) * 0.12 : 0); IM.feet[1].position.x = 0.03 - (moving ? Math.sin(IS.walk) * 0.12 : 0);
  IM.wings.forEach((w, i) => (w.rotation.y = Math.sin(S.rt * 18 + i * 3) * (IS.throwT > 0 ? 0.9 : 0.3)));
  IM.rig.rotation.z = IS.throwT > 0 ? 0.35 : damp(IM.rig.rotation.z, moving ? -0.15 : 0, 10, dt);
  IM.brush.rotation.z = -0.5 + (IS.throwT > 0 ? -1.6 * Math.sin((0.3 - IS.throwT) * 10) : 0);
  IM.capeG.visible = false;
  const near = nearKing() && S.carry.length;
  IM.ring.material.color.setHex(near ? 0x7dff6a : S.carry.length ? 0xffd23a : 0x7dff6a);
  IM.ring.material.opacity = near ? 0.95 : S.carry.length ? 0.75 : 0.4;
  // a carried bone bobs above the imp's head
  S.carry.forEach((p, i) => {
    if (p.g.parent !== scene) scene.add(p.g);
    p.g.visible = true;
    p.g.position.set(IS.x, 1.5 + i * 0.7 + Math.sin(S.rt * 6 + i) * 0.06, IS.z);
    p.g.rotation.set(0, S.rt * 2, Math.PI / 2 + Math.sin(S.rt * 4) * 0.2);
    p.g.scale.setScalar(0.62);
  });
}

// ---------- the gaze ----------
function updateCones(dt) {
  const d = H.def || {};
  const fighting = S.mode === 'fight' && H.ai !== 'enter';
  const busy = ['stun', 'trapped', 'lunge', 'noticed', 'flee'].includes(H.ai);
  const night = S.mods.relic.night ? 0.6 : 1;
  const bard = BDS.on && BDS.verseT > 0 && BDS.stunT <= 0 ? 1.35 : 1;
  const sweep = (d.sweep || 0.5) * S.diff.sweep * (S.learn.soon ? 1.15 : 1);
  CONE.on = fighting && !busy && S.t >= S.coneFrom;
  // when his gaze catches something odd he stares at it for a moment
  // the longer a round drags on, the more impatient his eyes get (throwing bones at him ends rounds sooner)
  const rt = S.t - (S.roundStartT || S.t); S.impatience = S.round === 1 && !S.endless ? 1 : Math.min(2.3, 1 + Math.max(0, rt - 30) * 0.02);
  if (CONE.on || fighting) H.ph += dt * sweep * S.impatience * (CONE.alarm > 0.5 ? 0.5 : 1);
  if (d.jumpy && CONE.on) { H.jumpT = (H.jumpT ?? 2) - dt; if (H.jumpT <= 0) { H.jumpT = rand(1.4, 2.4); H.ph += rand(1.0, 2.2) * (rng() < 0.5 ? -1 : 1); } }
  CONE.x = H.x - 0.2; CONE.z = H.z;
  CONE.ang = Math.PI + 1.1 * Math.sin(H.ph);
  if (H.stare && S.t < H.stare.until) CONE.ang = Math.atan2(H.stare.z - CONE.z, H.stare.x - CONE.x);
  CONE.w = (d.cone || 0.27) * night * bard;
  // the mirror shield sees what is behind him
  CONE2.on = CONE.on && !!d.mirror;
  CONE2.x = CONE.x; CONE2.z = CONE.z; CONE2.ang = 0.85 * Math.sin(H.ph * 0.8 + 1.3); CONE2.w = 0.22 * night;
  // the squire watches YOU
  SQCONE.on = fighting && SQS.on && SQS.stunT <= 0 && S.t >= S.coneFrom;
  if (SQS.on) { SQCONE.x = SQS.x; SQCONE.z = SQS.z; const want = Math.atan2(IS.z - SQS.z, IS.x - SQS.x); let da = Math.atan2(Math.sin(want - SQCONE.ang), Math.cos(want - SQCONE.ang)); SQCONE.ang += clamp(da, -0.55 * dt, 0.55 * dt); SQCONE.w = 0.17 * night; SQCONE.r = 6; }
  if (!fighting) return;
  // what the gaze sees
  let rate = 0, why = null, line = null;
  const missing = parts.filter((p) => p.state !== 'on');
  for (const c of CONES) {
    if (!c.on) { c.alarm = 0; continue; }
    let r = 0;
    if (missing.length && (inCone(c, KX + 0.3, KZ) || inCone(c, KX + 0.9, KZ + 0.6))) { r += missing.some((p) => kind(p) === 'head') ? 24 : 17; why = why || 'missing'; line = line || 'missing'; }
    if (S.carry.length && inCone(c, IS.x, IS.z)) { r += 13; why = why || (c === SQCONE ? 'squire' : 'carry'); line = line || 'carry'; }
    for (const f of flyers) if (inCone(c, f.p.g.position.x, f.p.g.position.z)) { r += 4; why = why || 'flying'; }
    if (c === SQCONE) r *= 0.4;
    c.alarm = damp(c.alarm, r > 0 ? 1 : 0, 10, dt);
    rate += r;
  }
  if (rate > 0) {
    addSus(rate * dt * S.diff.sus, why);
    if (line && S.rt - (S.seenLineAt || -9) > 4) { S.seenLineAt = S.rt; if (line === 'missing') say('hero', pick(LINES.heroSees.missing), 2); else say(SQCONE.alarm > 0.5 ? 'squire' : 'hero', SQCONE.alarm > 0.5 ? pick(LINES.squirePoint).replace('{B}', 'GOBLIN') : pick(LINES.heroSeesCarry), 2); if (SQCONE.alarm > 0.5) { SQS.ai = 'point'; SQS.t = 1.2; } }
  } else S.sus = Math.max(0, S.sus - 3.2 * dt);
  if (SQS.ai === 'point') { SQS.t -= dt; if (SQS.t <= 0) SQS.ai = 'idle'; }
  if (CONE.on && !S.tut.coneHint && missing.length) { S.tut.coneHint = true; hint('His <b>gaze</b>! Never let it see a missing bone.', 5, 'cone', true); }
}
function drawCones(dt) {
  for (const c of CONES) {
    c.vis = damp(c.vis, c.on ? 1 : 0, 8, dt);
    c.g.visible = c.vis > 0.02;
    if (!c.g.visible) continue;
    c.g.position.set(c.x, 0.045 + (c === SQCONE ? 0.004 : c === CONE2 ? 0.002 : 0), c.z);
    c.g.rotation.y = -c.ang;
    const sy = Math.tan(c.w) / Math.tan(CONE_BASE);
    c.fill.scale.set(c.r, c.r * sy, 1); c.edge.scale.set(c.r, c.r * sy, 1);
    const a = c.alarm;
    c.fill.material.color.setHex(c.col); c.edge.material.color.setHex(a > 0.5 ? 0xff3a2a : c.col);
    c.fill.material.opacity = c.vis * (0.42 + 0.12 * a + 0.04 * Math.sin(S.rt * 6 + a * S.rt * 10));
    c.edge.material.opacity = c.vis * (0.8 + 0.2 * a);
    for (const ln of c.g.children) if (ln.userData.side) { const ang = ln.userData.side * c.w; ln.scale.set(c.r, 1, 1); ln.position.set(Math.cos(ang) * c.r / 2, 0.003, -Math.sin(ang) * c.r / 2); ln.rotation.z = ang; ln.material.color.setHex(a > 0.5 ? 0xff3a2a : c.col); ln.material.opacity = c.vis * 0.85; }
  }
}

// ---------- Calcium Golem (relic) ----------
const GO = { on: false, x: -1.4, z: 2.6, cd: 4, carry: null, f: null, g: new THREE.Group(), walk: 0 };
{
  const bm = M(0xeadfc8), dk = M(0x5a4a3a);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.6, 0.4), bm); body.position.y = 0.75; GO.g.add(body);
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.26, 0), bm); head.position.y = 1.3; GO.g.add(head);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), dk); e.position.set(0.2, 1.34, s * 0.09); GO.g.add(e); }
  GO.legs = [-1, 1].map((s) => { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 6), bm); l.position.set(0, 0.25, s * 0.13); GO.g.add(l); return l; });
  GO.arms = [-1, 1].map((s) => { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 6), bm); l.position.set(0, 0.8, s * 0.36); l.rotation.x = s * 0.3; GO.g.add(l); return l; });
  GO.g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  GO.g.visible = false; scene.add(GO.g);
}
function updateGolem(dt) {
  if (!GO.on || S.mode !== 'fight') return;
  GO.cd -= dt;
  let tx = -1.4, tz = 2.6;
  if (GO.carry) { tx = KX + 1.3; tz = 1.0; }
  else if (GO.f && flyers.includes(GO.f)) { tx = GO.f.land.x; tz = GO.f.land.z; }
  else {
    GO.f = null;
    if (GO.cd <= 0) GO.f = flyers.find((f) => (S.carry.length || Math.hypot(f.land.x - IS.x, f.land.z - IS.z) > 3.2) && Math.hypot(f.land.x - GO.x, f.land.z - GO.z) / 5 < f.T - f.t + 0.35) || null;
  }
  const dx = tx - GO.x, dz = tz - GO.z, d = Math.hypot(dx, dz);
  if (d > 0.1) { const sp = Math.min(5, d / dt); GO.x += (dx / d) * sp * dt; GO.z += (dz / d) * sp * dt; GO.walk += dt * 12; GO.g.rotation.y = Math.atan2(-dz, dx); }
  if (GO.f && !GO.carry && flyers.includes(GO.f)) {
    const p = GO.f.p; if (p.vel.y < 0 && p.g.position.y < 2.2 && Math.hypot(p.g.position.x - GO.x, p.g.position.z - GO.z) < 0.95) {
      const i = flyers.indexOf(GO.f); GO.f.marker.visible = false; flyers.splice(i, 1); p.state = 'carried'; GO.carry = p; GO.f = null; GO.cd = 12; S.stats.golem++; sfx.catch();
      floatText('GOLEM CATCH!', new THREE.Vector3(GO.x, 2.2, GO.z), '#e8dcc0', 36); say('minion', 'Good golem!', 1.4);
    }
  }
  if (GO.carry) {
    const p = GO.carry; p.g.position.set(GO.x, 1.9, GO.z); p.g.scale.setScalar(0.6);
    if (Math.hypot(GO.x - (KX + 1.3), GO.z - 1.0) < 0.3) { GO.carry = null; attachPart(p); sfx.pop(); floatText('POP!', partMid(p), '#7dff6a', 48); if (coneSeesKing()) { addSus(20, 'pop'); say('hero', pick(LINES.heroSeesPop), 2); } }
  }
}
function animateGolem() {
  GO.g.visible = GO.on && S.mode !== 'title';
  if (!GO.g.visible) return;
  GO.g.position.set(GO.x, Math.abs(Math.sin(GO.walk)) * 0.06, GO.z);
  GO.legs[0].rotation.z = Math.sin(GO.walk) * 0.5; GO.legs[1].rotation.z = -Math.sin(GO.walk) * 0.5;
}

// ---------- squire & bard ----------
function updateSidekicks(dt) {
  SQS.stunT = Math.max(0, SQS.stunT - dt); BDS.stunT = Math.max(0, BDS.stunT - dt); BDS.verseT = Math.max(0, BDS.verseT - dt);
  if (S.mode !== 'fight' || H.ai === 'enter') return;
  if (SQS.on && !S.tut.squireHint && S.t >= S.coneFrom) { S.tut.squireHint = true; hint('The <b>squire</b> watches YOU. Throw a bone at him!', 5, 'squire', true); }
  if (BDS.on && BDS.stunT <= 0) {
    BDS.t -= dt;
    if (BDS.t <= 0 && BDS.verseT <= 0) {
      BDS.verseT = 4; BDS.t = rand(9, 12);
      say('bard', pick(LINES.bardVerse), 3.8);
      if (!S.tut.bardHint) { S.tut.bardHint = true; hint('While the <b>bard</b> sings, the gaze is wider. Throw a bone at him!', 5, 'bard', true); }
    }
  }
}

function animateSidekicks(dt) {
  SQ.g.visible = SQS.on; BD.g.visible = BDS.on;
  if (SQS.on) {
    SQ.g.position.set(SQS.x, 0, SQS.z);
    SQ.rig.rotation.z = damp(SQ.rig.rotation.z, SQS.stunT > 0 ? -1.4 : 0, 8, dt);
    SQ.rig.position.y = SQS.stunT > 0 ? 0.25 : Math.abs(Math.sin(S.rt * (SQS.ai === 'point' ? 12 : 3))) * 0.08;
    SQ.arm.rotation.z = damp(SQ.arm.rotation.z, SQS.ai === 'point' ? 1.7 : 0.1, 12, dt);
    if (SQS.stunT > 0) placeEl(markEl('sqstar'), new THREE.Vector3(SQS.x, 1.2, SQS.z)), (markEl('sqstar').textContent = '✦✧✦');
    else if (marks.sqstar) marks.sqstar.style.display = 'none';
  } else if (marks.sqstar) marks.sqstar.style.display = 'none';
  if (BDS.on) {
    BD.g.position.set(BDS.x, 0, BDS.z);
    BD.rig.rotation.z = damp(BD.rig.rotation.z, BDS.stunT > 0 ? -1.4 : 0, 8, dt);
    BD.rig.position.y = BDS.stunT > 0 ? 0.3 : (BDS.verseT > 0 ? Math.abs(Math.sin(S.rt * 8)) * 0.15 : 0);
    BD.lute.rotation.z = -0.9 + (BDS.verseT > 0 ? Math.sin(S.rt * 16) * 0.15 : 0);
    BD.lute.visible = BDS.stunT <= 0;
    const nm = markEl('notes'); if (BDS.verseT > 0) { placeEl(nm, new THREE.Vector3(BDS.x + Math.sin(S.rt * 3) * 0.4, 3.0 + (S.rt % 1) * 0.6, BDS.z)); nm.textContent = '♪ ♫'; nm.style.color = '#ff8ad8'; } else nm.style.display = 'none';
  } else if (marks.notes) marks.notes.style.display = 'none';
}

// ---------- flow ----------
function clearTalk() {
  for (const b of Object.values(bubbles)) { b.until = 0; b.q = null; b.el.style.display = 'none'; }
  document.querySelectorAll('.banner,.float').forEach((e) => e.remove()); floatsLive.length = 0;
}
function snapRound() {
  S.snap = { round: S.round, mods: JSON.parse(JSON.stringify(S.mods)), spares: S.spares, cardCount: Object.assign({}, S.cardCount), learn: Object.assign({}, S.learn), stats: Object.assign({}, S.stats), sus: S.sus, endless: S.endless, golem: GO.on, parts: parts.map((p) => ({ cracks: p.cracks, spare: p.spare, state: p.state })) };
}
function retryRound() {
  const s = S.snap; if (!s) { startRun(S.diff.key); return; }
  S.round = s.round; S.mods = JSON.parse(JSON.stringify(s.mods)); S.spares = s.spares; S.cardCount = Object.assign({}, s.cardCount); S.learn = Object.assign({}, s.learn);
  S.stats = Object.assign({}, s.stats); S.sus = s.sus; S.endless = s.endless; S.loseReason = ''; GO.on = s.golem;
  for (const f of flyers) f.marker.visible = false; flyers.length = 0; thrown.length = 0;
  parts.forEach((p, i) => { attachPart(p, true); clearGlue(p); setSpare(p, s.parts[i].spare); p.cracks = s.parts[i].cracks; if (s.parts[i].state !== 'on') p.state = s.parts[i].state; });
  S.retries = (S.retries || 0) + 1;
  // losing the same round again: one more spare bone each time, and the hero comes back a little weaker
  S.lossStreak = Math.min(3, (S.lossStreak || 0) + 1); S.spares = Math.max(S.spares + 1, S.diff.spares);
  closeOverlay(); clearHint(); musicStart(); setupRound(true);
}
function setNight() {
  const n = !!S.mods.relic.night;
  hemi.intensity = n ? 0.75 : 1.4; sun.intensity = n ? 1.1 : 2.3;
}
function setupRound(retry) {
  S.bashed = []; S.r1Bounces = 0; S.lastSnapT = S.t;
  if (!retry) snapRound();
  clearTalk();
  timers.length = 0; clearHint(); S.stats0 = Object.assign({}, S.stats); S.roundAt = S.rt; setMood(S.round); setNight();
  const d = H.def = roundDef(S.round);
  if (!retry) S.lossStreak = 0;
  H.hpMax = H.hp = Math.round(d.hp * S.diff.hp * (1 - 0.05 * (S.lossStreak || 0)));
  H.x = 9.4; H.z = 0.2; H.y = 0; H.vy = 0; H.ai = 'enter'; H.t = 0; H.power = null; H.stunT = 0; H.lastStunAt = -99; H.n = 0; H.flash = 0; H.burn = 0; H.ph = rand(-0.6, 0.6); H.ribAt = -99; H.stare = null;
  HE.rig.rotation.set(0, 0, 0);
  KS.ai = 'wait'; KS.attack = null; KS.n = 0; KS.forceSnap = false; KS.boomT = 7;
  SQS.on = !!d.squire; SQS.stunT = 0; SQS.ai = 'idle'; SQS.t = rand(6, 8); SQCONE.ang = Math.PI;
  BDS.on = !!d.bard; BDS.stunT = 0; BDS.verseT = 0; BDS.t = rand(6, 8);
  for (const f of flyers) { f.marker.visible = false; if (f.p.state === 'flying') { f.p.state = 'shattered'; f.p.g.visible = false; } } flyers.length = 0;
  for (const o of thrown) { o.p.state = 'shattered'; o.p.g.visible = false; } thrown.length = 0;
  if (GO.carry) { GO.carry.state = 'shattered'; GO.carry = null; } GO.f = null; GO.x = -1.4; GO.z = 2.6; GO.cd = 4;
  // between rounds the Royal Infirmary puts him back together
  for (const p of parts) { if (p.state !== 'on') { attachPart(p, true); p.cracks = 0; } else p.cracks = Math.max(0, p.cracks - 1); }
  S.carry = []; IS.x = KX - 1.8; IS.z = 1.9; IS.vx = IS.vz = 0;
  S.sus = Math.min(10, Math.max(0, S.sus * 0.15));
  const noSpare = S.spares < 1 && S.round > 1; if (noSpare) S.spares = 1;
  // round 1: his gaze joins after your first pop (or after half a minute)
  S.coneFrom = S.t + (S.round === 1 && !S.endless ? 3 : 4);
  S.mode = 'fight'; S.modeT = 0; S.roundStartT = S.t;
  dressHero(d);
  $('heroName').innerHTML = S.heroNameHtml = 'ROUND ' + S.round + ' · ' + d.name.toUpperCase();
  later(2.1, () => say('hero', (S.startAt > 1 && /^Five times/.test(d.intro)) ? "I'm BACK. I've been doing push-ups." : d.intro, 3.2));
  later(3.5, () => say('king', d.king, 3));
  if (S.round === 3) later(4.2, () => say('squire', 'Hello! I am Tobias! I notice things!', 2.6));
  if (S.round === 5) later(4.2, () => say('bard', '♪ A ballad for the brave! ♪', 2.6));
  if (!retry && S.lastLearn) S.lastLearn = null;
  if (noSpare && !S.tut.spare1) { S.tut.spare1 = true; later(11.5, () => hint('The Royal Infirmary found you <b>one spare bone</b>.', 4, 'spare1')); }
  { const nw = S.endless ? '' : ({ 1: 'Never let his gaze see a missing bone', 2: 'Throw bones at him: SPACE away from the King' })[S.round] || d.look || ''; banner('ROUND ' + S.round, d.name + (nw ? '<br><b>' + nw + '</b>' : '')); }
  if (S.round === 2 && !S.endless && !S.tut.throwHint) later(9, () => { if (S.mode === 'fight' && !S.tut.thrown) { S.tut.throwHint = true; hint('Holding a bone? <b>SPACE</b> away from the King throws it at the hero!', 5, 'throw'); } });
}
function startRun(diffKey, startAt = 1) {
  S.diff = DIFFS[diffKey] || DIFFS.normal; S.startAt = startAt;
  rng = mulberry32(+(params.get('seed') || ((Date.now() % 1e9) | 0)));
  resetRun();
  S.tutRun = S.firstRun;
  const known = { catchHint: true, caught: true, firstSnap: true, forced: true, popped: true, coneHint: true, spareHint: true, thrown: true };
  S.tut = S.firstRun ? {} : Object.assign({}, known);
  if (startAt > 1) {
    // practice start: skip the lessons and take one random gift per round skipped
    S.tut = Object.assign({}, known);
    for (let r = 1; r < startAt; r++) { const pool = CARDS.filter((c) => !c.max || (S.cardCount[c.id] || 0) < c.max); applyCard(pool[Math.floor(rng() * pool.length)]); }
    S.round = startAt; S.tutRun = false;
  }
  if (startAt === 1) S.firstRun = false;
  S.loseReason = '';
  closeOverlay(); clearHint(); $('hud').classList.remove('hidden');
  audioInit(); voiceInit(); musicStart();
  setupRound();
}
// after each round the hero learns one counter to what you did most
function heroLearns() {
  const s = S.stats, z = S.stats0 || {}; const d = (k) => (s[k] || 0) - (z[k] || 0);
  const opts = [
    ['helmet', d('hits'), 3, (n) => 'you hit him with ' + n + ' bones, so now he wears a cooking pot: thrown bones hurt less.'],
    ['soon', d('pops'), 4, (n) => 'you popped ' + n + ' bones back in, so now his gaze sweeps faster.'],
    ['far', d('catches'), 4, (n) => 'bones vanished in mid-air ' + n + ' times. He blames the wind: they fly farther now.'],
    ['duck', d('bonks'), 2, (n) => 'you bonked his friends ' + n + ' times, so now they get up faster.'],
  ].filter((o) => !S.learn[o[0]] && o[1] >= o[2]).sort((a, b) => b[1] / b[2] - a[1] / a[2]);
  if (!opts.length) return pick(['nothing he can use. He wrote it all down anyway.', 'nothing new. He blames his helmet.', 'nothing. He is very annoyed about it.']);
  S.learn[opts[0][0]] = true; S.lastLearn = opts[0][0]; return opts[0][3](opts[0][1]);
}
function winRound() {
  if (S.mode !== 'fight') return;
  clearHint(); clearTalk(); S.mode = 'won'; S.modeT = 0; H.ai = 'flee'; H.vy = 10; H.power = null;
  sfx.win(); flash(0.35, '#ffd23a'); banner('ROUND WON!', parts.some((p) => p.state !== 'on') ? 'He ran before he could count the bones.' : pick(['The hero flees!', 'He suspects nothing!', 'Still in one piece!']));
  later(1.5, () => say('hero', pick(LINES.heroFlee), 2.0));
  later(2.1, () => say('king', pick(LINES.kingWin), 2.4));
  // bones still in the air when the hero flees: the Royal Infirmary collects them (no spare used)
  for (const f of flyers) { f.marker.visible = false; f.p.state = 'shattered'; f.p.g.visible = false; } flyers.length = 0;
  for (const o of thrown) { o.p.state = 'shattered'; o.p.g.visible = false; } thrown.length = 0;
  (S.hist = S.hist || []).push({ r: S.round, sus: Math.round(S.sus), spares: S.spares });
  S.learned = '';
  saveBest();
  later(3.6, () => { if (S.round >= 8 && !S.endless) showVictory(); else showCards(); });
}
function lose(reason) {
  if (S.mode !== 'fight') return;
  S.mode = 'lose'; S.modeT = 0; S.loseReason = reason; clearHint();
  sfx.lose(); flash(0.6, '#ff2a2a'); slowmo(1.2, 0.25);
  H.ai = 'noticed';
  if (reason === 'sus') { say('hero', LINES.heroNoticed, 4); later(1.0, () => say('king', '...MINION. WHAT DID YOU DO.', 3)); }
  else { say('king', 'MINION... I AM OUT OF BONES.', 4); later(1.0, () => say('hero', 'Is the Dark Lord... a pile?', 3)); }
  saveBest();
  later(0.9, showLose);
}

function saveBest() {
  if ((S.startAt || 1) > 1) return;
  try { const k = 'dkbb_best_' + S.diff.key; const b = +(localStorage.getItem(k) || 0); const v = S.mode === 'won' ? S.round : S.round - 1; if (v > b) localStorage.setItem(k, v); } catch (e) {}
}
function bestFor(k) { try { return +(localStorage.getItem('dkbb_best_' + k) || 0); } catch (e) { return 0; } }

// ---------- banner ----------
function banner(big, small) {
  const el = document.createElement('div'); el.className = 'banner'; el.innerHTML = '<div class="b1">' + big + '</div><div class="b2">' + small + '</div>';
  document.body.appendChild(el); document.body.classList.add('bannerOn'); setTimeout(() => { el.remove(); if (!document.querySelector('.banner')) document.body.classList.remove('bannerOn'); }, small.includes('<br>') ? 2400 : 1500);
}
// ---------- overlays ----------
const ov = $('overlay');
function closeOverlay() { ov.innerHTML = ''; }
let titleSel = null, titleRound = 1;
function showTitle() {
  setMood(1); S.mode = 'title'; $('hud').classList.add('hidden');
  if (!titleSel) titleSel = 'normal';
  chest.sign.visible = false;
  const dcard = (k) => { const d = DIFFS[k]; const b = bestFor(k); return '<div class="diff ' + (k === titleSel ? 'sel' : '') + '" data-k="' + k + '"><div class="n">' + d.name + '</div><div class="t">' + d.blurb + '</div>' + (b ? '<div class="best">Best: ' + b + (b === 1 ? ' round won' : ' rounds won') + (b >= 8 ? ' ★' : '') + '</div>' : '') + '</div>'; };
  ov.innerHTML = '<div class="card0"><h1>THE DEMON KING<br>HAS BRITTLE BONES</h1>' +
    '<p>He is 900 years old. He insists on fighting the hero <i>himself</i>.<br>You are his imp. Catch his bones, pop them back in, and never let the hero see.</p>' +
    '<div class="diffs">' + ['easy', 'normal', 'hard'].map(dcard).join('') + '</div>' +
    (IS_TOUCH ? '<p class="keys">stick: run · <b>POP/THROW</b> button: pop a bone back in, or throw it at the hero</p>' : '<p class="keys"><b>WASD</b> run · <b>SPACE</b> pop a bone back in (or throw it at the hero)</p>') +
    '<div class="starts"><span>START AT</span>' + [[1, 'Round 1'], [3, 'Round 3 · squire'], [5, 'Round 5 · bard'], [7, 'Round 7 · mirror']].map(([r, t]) => '<span class="st' + (r === titleRound ? ' sel' : '') + '" data-r="' + r + '">' + t + '</span>').join('') + '</div>' +
    (IS_TOUCH ? '<div class="go gobtn">TAP HERE TO START</div></div>' : '<div class="go">CLICK A DIFFICULTY, OR PRESS SPACE, TO SERVE YOUR LIEGE</div><p class="sub">mouse: hold left to run, right-click = SPACE · M mute · P pause</p></div>');
  ov.querySelectorAll('.diff').forEach((el) => (el.onclick = () => { audioInit(); titleSel = el.dataset.k; startRun(titleSel, titleRound); }));
  const go = ov.querySelector('.go'); if (go) go.onclick = (e) => { e.stopPropagation(); audioInit(); startRun(titleSel || 'easy', titleRound); };
  ov.onclick = (e) => { if (S.mode !== 'title' || e.target.closest('.diff, .st, .go, button, a, input')) return; audioInit(); startRun(titleSel || 'easy', titleRound); };
  ov.querySelectorAll('.st').forEach((el) => (el.onclick = () => { titleRound = +el.dataset.r; showTitle(); }));
}
let offered = [];
function showCards() {
  document.querySelectorAll('.banner,.float').forEach((e) => e.remove());
  S.mode = 'cards'; musicStop(); ovShownAt = S.rt;
  const avail = CARDS.filter((c) => !c.max || (S.cardCount[c.id] || 0) < c.max);
  const relics = avail.filter((c) => c.relic), boosts = avail.filter((c) => !c.relic);
  offered = [];
  // two relics that change how the King fights, and one plain boost
  while (offered.length < 2 && relics.length) offered.push(relics.splice(Math.floor(rng() * relics.length), 1)[0]);
  while (offered.length < 3 && boosts.length) offered.push(boosts.splice(Math.floor(rng() * boosts.length), 1)[0]);
  while (offered.length < 3 && relics.length) offered.push(relics.splice(Math.floor(rng() * relics.length), 1)[0]);
  const next = roundDef(S.round + 1);
  ov.innerHTML = '<div class="card0"><h2>ROUND ' + S.round + ' WON!</h2><p>Next at the throne: <b>' + next.name + '</b>' + (next.look && !S.endless ? ' (' + next.look.toLowerCase() + ')' : '') + '.<br>' + (S.learned ? '<span class="learn"><b>He learned:</b> ' + S.learned + '</span><br>' : '') + 'Pick one (<span class="k">1</span><span class="k">2</span><span class="k">3</span>, <span class="k">←</span><span class="k">→</span> + <span class="k">SPACE</span>, or click)</p><div class="cards">' +
    offered.map((c, i) => '<div class="c' + (c.relic ? ' relic' : '') + '" data-i="' + i + '"><div class="i" style="background:' + c.c + ';color:' + (/^#(f|e|d|c)/i.test(c.c) ? '#2a1240' : '#fff') + '">' + (ICON_SVG[c.id] ? '<svg viewBox="0 0 24 24" width="58%" height="58%">' + ICON_SVG[c.id] + '</svg>' : '') + '</div>' + (c.relic ? '<div class="rl">RELIC</div>' : '') + '<div class="n">' + (i + 1) + '. ' + c.n + '</div><div class="t">' + c.t + '</div></div>').join('') + '</div></div>';
  S.giftSel = 0; markGift();
  ov.querySelectorAll('.c').forEach((el) => (el.onclick = () => { if (downAt <= ovShownAt) return; const w = 0.9 - (S.rt - ovShownAt); if (w <= 0) chooseCard(+el.dataset.i); else setTimeout(() => { if (S.mode === 'cards') chooseCard(+el.dataset.i); }, w * 1000 + 30); }));
}
function applyCard(c) {
  S.cardCount[c.id] = (S.cardCount[c.id] || 0) + 1;
  const m = S.mods;
  if (c.relic) m.relic[c.id] = true;
  switch (c.id) {
    case 'calcium': m.maxC += 1; break;
    case 'femur': S.spares += 2; break;
    case 'sneakers': m.speed *= 1.2; break;
    case 'magnet': m.magnet *= 2; break;
    case 'molasses': m.fall *= 0.8; break;
    case 'pep': m.kingDmg *= 1.35; m.kingCrack *= 1.15; break;
    case 'skull': m.throwDmg *= 1; break;
    case 'golem': GO.on = true; break;
  }
}
function markGift() { ov.querySelectorAll('.cards .c').forEach((el, i) => el.classList.toggle('sel', i === S.giftSel)); }
function chooseCard(i) {
  if (S.mode !== 'cards' || !offered[i]) return;
  applyCard(offered[i]); sfx.card();
  closeOverlay(); S.round++; musicStart(); setupRound();
}
function statsHtml() {
  const st = S.stats; const mins = Math.floor((S.t - st.t0) / 60), secs = Math.floor((S.t - st.t0) % 60);
  const relics = Object.keys(S.mods.relic || {}).map((k) => (CARDS.find((c) => c.id === k) || {}).n).filter(Boolean);
  return '<div class="stats"><div>Rounds won</div><div>' + Math.max(0, (S.mode === 'lose' ? S.round - 1 : S.round) - ((S.startAt || 1) - 1)) + '</div><div>Bones caught mid-air</div><div>' + st.catches + '</div><div>Bones popped back in</div><div>' + st.pops + '</div><div>Bones thrown at heroes</div><div>' + st.hits + '</div><div>Sidekicks bonked</div><div>' + st.bonks + '</div><div>Bones shattered</div><div>' + st.shatters + '</div>' + (relics.length ? '<div>Relics</div><div>' + relics.join(', ') + '</div>' : '') + '<div>Time</div><div>' + mins + ':' + String(secs).padStart(2, '0') + '</div></div>';
}

let ovShownAt = 0;
let downAt = -99; addEventListener('pointerdown', () => { downAt = S.rt; }, true);
const ovReady = () => S.rt - ovShownAt > 1.2;
const ovClick = () => ovReady() && downAt > ovShownAt;
function loseTip() {
  const t = S.loseReason === 'sus' ? 'pop a bone back in while his <b>yellow gaze</b> is away from the King, and never carry a bone through it.' : 'a falling bone lands on the <b>red X</b>: stand on it to catch it, then press <b>SPACE</b> next to the King.';
  return IS_TOUCH ? t.replace(/press <b>SPACE<\/b>/g, 'tap <b>POP/THROW</b>') : t;
}
function showLose() {
  document.querySelectorAll('.banner,.float').forEach((e) => e.remove());
  musicStop(); ovShownAt = S.rt;
  const why = S.loseReason === 'sus' ? 'The hero saw one bone too many.' : 'A bone shattered and there was no spare left.';
  ov.innerHTML = '<div class="card0"><h1>' + (S.loseReason === 'sus' ? 'THE HERO NOTICED.' : 'OUT OF BONES.') + '</h1><p>' + why + '<br>Round ' + S.round + ': ' + H.def.name + '.</p><p class="tip"><b>Next time:</b> ' + loseTip() + '</p>' + statsHtml() +
    '<div><span class="btn" id="bRetry">R · RETRY ROUND ' + S.round + '</span> <span class="btn alt" id="bNew">N · NEW RUN</span> <span class="btn alt" id="bMenu">ESC · MENU</span></div>' + (S.round > 1 ? '<p class="sub">Retry keeps your relics, adds spare bones and sends a weaker hero (more each time you lose in a row).</p>' : S.diff.key === 'normal' || S.diff.key === 'hard' ? '<p class="sub">First time? APPRENTICE (menu) gives you 5 spare bones and slower falls.</p>' : '') + '</div>';
  $('bRetry').onclick = () => { if (ovClick()) retryRound(); }; $('bNew').onclick = () => { if (ovClick()) startRun(S.diff.key); }; $('bMenu').onclick = () => { if (ovClick()) showTitle(); };
}
function showVictory() {
  document.querySelectorAll('.banner,.float').forEach((e) => e.remove());
  S.mode = 'victory'; musicStop(); sfx.win(); ovShownAt = S.rt;
  const practice = (S.startAt || 1) > 1;
  ov.innerHTML = '<div class="card0"><h1>' + (practice ? 'PRACTICE CLEARED!' : 'LONG LIVE THE KING!') + '</h1><p>' + (practice ? 'You started at round ' + S.startAt + '. Sir Brannoc retreats... for now.<br>Start at <b>round 1</b> for the full reign and the real ending.' : 'Sir Brannoc hangs up his sword and opens a bakery.<br>The Demon King never found out how close it was. <i>You</i> know.') + '</p>' + statsHtml() +
    '<p class="sub">Difficulty: ' + S.diff.name + '</p><div><span class="btn" id="bEndless">SPACE · KEEP GOING (ENDLESS)</span> <span class="btn alt" id="bMenu">ESC · MENU</span></div></div>';
  $('bEndless').onclick = () => { if (ovClick()) goEndless(); }; $('bMenu').onclick = () => { if (ovClick()) showTitle(); };
}
function goEndless() { S.endless = true; showCards(); }

let paused = false;
function togglePause() {
  if (S.mode !== 'fight') return;
  paused = !paused;
  if (paused) { ov.innerHTML = '<div class="card0"><h1>PAUSED</h1><p>The King is having a little sit-down.</p><div><span class="btn" id="bRes">P / ESC / CLICK · RESUME</span> <span class="btn alt" id="bMenu">MENU</span></div></div>'; $('bMenu').onclick = (e) => { e.stopPropagation(); paused = false; showTitle(); }; ov.onclick = (e) => { if (paused && !e.target.closest('#bMenu')) togglePause(); }; }
  else closeOverlay();
}

// ---------- HUD ----------
let hintRect = null;
function updateHud() {
  chest.sign.visible = (S.mode === 'fight' && (parts.some((p) => p.state === 'shattered') || flyers.some((f) => f.p.spare && f.t < 0.6)));
  const hEl = $('hint');
  if (hEl.style.display === 'block' && S.mode === 'fight' && ((hintKey === 'pop' && !S.carry.length) || (hintKey === 'catch' && !flyers.length) || (hintKey === 'throw' && !S.carry.length))) clearHint();
  if (hEl.style.display === 'block') {
    if (!hEl.classList.contains('top')) hintRect = hEl.getBoundingClientRect();
    const r = hintRect || hEl.getBoundingClientRect(); const pts = [];
    for (const f of flyers) pts.push(f.land);
    pts.push(new THREE.Vector3(IS.x, 0.4, IS.z));
    hEl.classList.toggle('top', pts.some((v) => { const [x, y] = scr(v); return x > r.left - 20 && x < r.right + 20 && y > r.top - 20 && y < r.bottom + 20; }));
    hEl.style.bottom = '';
  }
  $('heroHp').style.width = clamp(H.hp / H.hpMax, 0, 1) * 100 + '%';
  { const guard = S.mode === 'fight' && H.hp <= 1.01 && r1Guard(); const want = guard ? 'FINISH HIM: POP A BONE BACK IN' : S.heroNameHtml; if (want && $('heroName').dataset.v !== want) { $('heroName').dataset.v = want; if (guard) $('heroName').textContent = want; else $('heroName').innerHTML = want; } }
  $('sus').style.width = S.sus + '%';
  $('susPanel').classList.toggle('hot', S.sus > 66);
  { let best = null; for (const [k, o] of Object.entries(S.why || {})) if (S.rt - o.t < 1.2 && o.v > 0.8 && (!best || o.v > best[1])) best = [k, o.v]; const sw = $('susWhy'); const txt = best && S.mode === 'fight' && S.sus > 4 ? '▲ ' + (WHY_TXT[best[0]] || best[0]) : ''; if (sw.textContent !== txt) sw.textContent = txt; }
  let sp = ''; for (let i = 0; i < Math.min(S.spares, 5); i++) sp += '<i class="bn"></i>'; if (S.spares > 5) sp += ' +' + (S.spares - 5);
  if (!S.spares) sp = '<b>NONE LEFT</b>';
  if ($('spares').innerHTML !== sp) $('spares').innerHTML = sp;

  // speech bubbles: at most 2 at once; the King and the hero come first, then the newest line
  const live = Object.keys(bubbles).filter((w) => S.rt <= bubbles[w].until).sort((a, b) => ((b === 'king' || b === 'hero') - (a === 'king' || a === 'hero')) || bubbles[b].shown - bubbles[a].shown);
  const muted = new Set(live.slice($('hint').style.display === 'block' ? 1 : 2));
  for (const who in bubbles) {
    const b = bubbles[who];
    if (muted.has(who)) { b.el.style.display = 'none'; continue; }
    if (b.q && S.rt - (b.qT ?? S.rt) > 3) b.q = null; // a line that waited too long is dropped
    if (b.q && (S.rt - b.shown >= 1.5 || S.rt > b.until)) { const [qt, qd] = b.q, qT = b.qT; b.q = null; say(who, qt, qd); if (b.q) b.qT = qT; }
    if (S.rt > b.until || ov.innerHTML) { b.el.style.display = 'none'; continue; }
    b.el.style.display = '';
    placeEl(b.el, speakerPos[who](), b.el.offsetHeight + Math.max(WH() < 500 ? 66 : 96, ($('top').getBoundingClientRect().bottom || 0) + 8), (($('tray').getBoundingClientRect().top || WH()) - 8));
  }
  // keep speech bubbles from covering each other: push the later one up
  const vis = Object.values(bubbles).filter((b) => b.el.style.display !== 'none' && S.rt <= b.until).map((b) => ({ el: b.el, x: parseFloat(b.el.style.left), y: parseFloat(b.el.style.top), w: b.el.offsetWidth, h: b.el.offsetHeight }));
  vis.sort((a, b) => b.y - a.y);
  { const rs = Object.values(bubbles).filter((b) => b.el.style.display !== 'none' && S.rt <= b.until).map((b) => b.el.getBoundingClientRect()); for (const f of worldEl.querySelectorAll('.float')) { const r = f.getBoundingClientRect(); const hit = rs.some((q) => r.left < q.right && r.right > q.left && r.top < q.bottom && r.bottom > q.top); f.style.visibility = hit ? 'hidden' : ''; } }
  for (let i = 1; i < vis.length; i++) for (let j = 0; j < i; j++) {
    const a = vis[j], c = vis[i];
    if (Math.abs(a.x - c.x) < (a.w + c.w) / 2 + 6 && Math.abs(a.y - c.y) < (a.h + c.h) / 2 + 4 && c.y - c.h > 4) {
      c.y = Math.max(c.h + 4, a.y - a.h - 6); c.el.style.top = c.y + 'px';
    }
  }
  // bubbles never sit under the hint bar or a CATCH marker: move them off it
  { const obs = []; const hE = $('hint'); if (hE.style.display === 'block') obs.push([hE.getBoundingClientRect(), hE.classList.contains('top')]); { const rg = $('ring'); if (rg && rg.style.display !== 'none' && rg.offsetParent !== null) obs.push([rg.getBoundingClientRect(), false]); } for (const t of worldEl.querySelectorAll('.tag')) obs.push([t.getBoundingClientRect(), false]);
    for (const v of vis) { const r = v.el.getBoundingClientRect(); for (const [o, below] of obs) { if (!o.width || !(r.left < o.right && r.right > o.left && r.top < o.bottom && r.bottom > o.top)) continue; if (WH() < 500 && o === obs[0][0] && obs[0][1]) { const lx = o.left - v.w / 2 - 6, rx = o.right + v.w / 2 + 6; const nx = lx - v.w / 2 >= 4 ? lx : rx + v.w / 2 <= W() - 4 ? rx : null; if (nx !== null) { v.x = nx; v.el.style.left = nx + 'px'; break; } } const ny = below || v.y - (r.bottom - o.top + 6) - v.h < 4 ? v.y + (o.bottom - r.top + 6) : v.y - (r.bottom - o.top + 6); v.y = ny; v.el.style.top = ny + 'px'; break; } } }
  // the hero's ? marks: one, two, three and he knows
  const hm = markEl('hero');
  if (S.mode === 'lose' && S.loseReason === 'sus') { hm.className = 'mark look'; hm.style.fontSize = '64px'; hm.textContent = '???'; hm.style.color = '#ff4a3a'; placeEl(hm, new THREE.Vector3(H.x + 1.4, 2.9 * heroScale(), H.z)); }
  else if (S.mode === 'fight' && H.ai !== 'enter' && (S.sus > 3 || H.ai === 'stun' || H.ai === 'trapped')) {
    if (H.ai === 'stun' || H.ai === 'trapped') { hm.className = 'mark'; hm.style.fontSize = '30px'; hm.textContent = '✦ ✧ ✦'; hm.style.color = ''; }
    else { const n = S.sus >= 80 ? 3 : S.sus >= 45 ? 2 : 1; hm.className = 'mark look'; hm.style.fontSize = (40 + n * 8) + 'px'; hm.textContent = '?'.repeat(n); hm.style.color = n >= 3 ? '#ff4a3a' : n === 2 ? '#ffb03a' : '#ffe14a'; }
    placeEl(hm, new THREE.Vector3(H.x + 1.4, 2.9 * heroScale(), H.z));
  } else hm.style.display = 'none';
  // power-strike tag
  const pt = markEl('power', 'tag');
  if (S.mode === 'fight' && H.power && H.ai === 'windup' && H.power.state === 'on') { pt.className = 'tag'; pt.style.color = '#ff5a5a'; pt.style.fontSize = '18px'; pt.textContent = 'POWER STRIKE!'; placeEl(pt, partMid(H.power).add(new THREE.Vector3(0, 0.6, 0))); }
  else pt.style.display = 'none';
  // catch tags over landing markers
  for (let i = 0; i < 3; i++) {
    const t = markEl('catch' + i, 'tag'); const f = i === 0 ? flyers.slice().sort((a, b) => (a.T - a.t) - (b.T - b.t))[0] : null;
    if (f && S.mode === 'fight') { t.className = 'tag'; t.style.fontSize = '18px'; t.textContent = 'CATCH!'; const stack = flyers.slice(0, i).filter((o) => Math.hypot(o.land.x - f.land.x, o.land.z - f.land.z) < 1.6).length; placeEl(t, f.land.clone().add(new THREE.Vector3(0, 0.5 + stack * 0.9, 0))); }
    else t.style.display = 'none';
  }
  // carry tag: what SPACE does right now
  const ct = markEl('carry', 'tag');
  const teachThrow = S.round >= 2 && (S.stats.throws || 0) < 3;
  if (S.mode === 'fight' && S.carry.length && nearKing()) { ct.className = 'tag'; ct.style.color = coneSeesKing() ? '#ff8a5a' : '#7dff6a'; ct.style.fontSize = '18px'; ct.textContent = coneSeesKing() ? 'WAIT... HE IS LOOKING' : 'SPACE: POP IT IN!'; placeEl(ct, new THREE.Vector3(IS.x, 2.6, IS.z)); }
  else if (S.mode === 'fight' && S.carry.length && (S.round === 1 && !S.endless || teachThrow)) { ct.className = 'tag'; ct.style.color = '#ffd23a'; ct.style.fontSize = '15px'; ct.textContent = S.round === 1 && !S.endless ? 'take it to the King' : 'SPACE: THROW AT HERO'; placeEl(ct, new THREE.Vector3(IS.x, 2.6, IS.z)); }
  else ct.style.display = 'none';
  {
    const rr = (el) => (el && el.style.display !== 'none' && el.offsetParent !== null ? el.getBoundingClientRect() : null);
    const keep = [];
    for (const el of [marks.catch0, marks.catch1, marks.catch2, marks.hero]) { const r = rr(el); if (r && r.width) keep.push(r); }
    for (const f of floatsLive) { const r = f.el.getBoundingClientRect(); if (r.width) keep.push(r); }
    for (const id of ['power', 'carry']) { const el = marks[id]; const r = rr(el); if (!r || !r.width) continue; if (keep.some((k) => r.left < k.right + 4 && r.right > k.left - 4 && r.top < k.bottom + 2 && r.bottom > k.top - 2)) el.style.display = 'none'; else keep.push(r); }
  }
  if (hintPending && S.rt - hintShownAt >= 1.8) { const hp = hintPending; hintPending = null; hintKey = ''; hint(hp[0], hp[1], hp[2], hp[3]); }
  if (hintKey && S.rt > hintUntil) clearHint();
}

// ---------- world visuals ----------
function animateWorld(dt) {
  for (const t of arena.torches) { const f = 0.8 + 0.2 * Math.sin(S.rt * 13 + t.ph) + 0.1 * Math.sin(S.rt * 31 + t.ph); t.pl.intensity = 7 * f * (S.mods.relic && S.mods.relic.night ? 0.6 : 1); t.f.scale.set(1, f, 1); }
  for (const b of cauldron.bub) { b.userData.ph += dt * 0.8; const p = b.userData.ph % 1; b.position.set(b.userData.x, 1.03 + p * 0.25, b.userData.z); b.scale.setScalar(1 - p); }
  cauldron.fire.scale.y = 0.8 + 0.3 * Math.sin(S.rt * 17);
  drawCones(dt); animateGolem();
}

// ---------- camera ----------
const camPos = CAM_BASE.clone(), camLook = CAM_LOOK.clone();
let dirCam = null; // film director camera: {pos, look, fov}
function updateCamera(dt, rdt) {
  if (dirCam) {
    const n = (k) => Math.sin(S.rt * 37.1 + k * 11.3) * Math.sin(S.rt * 23.7 + k * 5.1);
    S.shake = Math.max(0, S.shake - rdt * 2.2); const shk = S.shake * S.shake * 0.25 * (dirCam.shake ?? 1);
    camera.position.set(dirCam.pos[0] + n(1) * shk, dirCam.pos[1] + n(2) * shk, dirCam.pos[2]);
    camera.lookAt(dirCam.look[0], dirCam.look[1], dirCam.look[2]);
    if (dirCam.fov && camera.fov !== dirCam.fov) { camera.fov = dirCam.fov; camera.updateProjectionMatrix(); }
    S.punch = Math.max(0, S.punch - rdt * 1.6);
    return;
  }
  const tgtPos = CAM_BASE.clone(), tgtLook = CAM_LOOK.clone();
  if (S.mode === 'title') { tgtPos.x += Math.sin(S.rt * 0.25) * 2.5; tgtPos.y -= 1.2; tgtPos.z -= 3; tgtLook.set(KX + 1, 2.6, 0); }
  else {
    const fx = clamp((IS.x - CAM_LOOK.x) * 0.12, -0.8, 0.8); tgtPos.x += fx; tgtLook.x += fx * 0.8;
    if (S.punch > 0.01) { tgtPos.lerp(S.punchAt.clone().add(new THREE.Vector3(0, 2.5, 8)), S.punch * 0.45); tgtLook.lerp(S.punchAt, S.punch * 0.5); }
    if (S.mode === 'lose') { tgtPos.lerp(new THREE.Vector3(KX + 2, 4.2, 8), 0.6); tgtLook.lerp(new THREE.Vector3(KX, 3, 0), 0.6); }
  }
  S.punch = Math.max(0, S.punch - rdt * 1.6);
  camPos.x = damp(camPos.x, tgtPos.x, 5, rdt); camPos.y = damp(camPos.y, tgtPos.y, 5, rdt); camPos.z = damp(camPos.z, tgtPos.z, 5, rdt);
  camLook.x = damp(camLook.x, tgtLook.x, 6, rdt); camLook.y = damp(camLook.y, tgtLook.y, 6, rdt); camLook.z = damp(camLook.z, tgtLook.z, 6, rdt);
  S.shake = Math.max(0, S.shake - rdt * 2.2);
  const sh = S.shake * S.shake * 0.5;
  camera.position.set(camPos.x + (Math.random() - 0.5) * sh, camPos.y + (Math.random() - 0.5) * sh, camPos.z);
  camera.lookAt(camLook);
}

// ---------- input ----------
addEventListener('keydown', (e) => {
  audioInit(); voiceInit();
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  if (e.repeat && e.code === 'Space') return;
  keys.add(e.code);
  if (e.code === 'KeyM') { setMuted(!isMuted()); $('muteBtn').textContent = isMuted() ? '\u{1F507}' : '\u{1F50A}'; return; }
  const m = S.mode;
  if (m === 'title') {
    const order = ['easy', 'normal', 'hard'];
    if (['ArrowLeft', 'KeyA', 'ArrowUp', 'KeyW'].includes(e.code)) { titleSel = order[Math.max(0, order.indexOf(titleSel) - 1)]; showTitle(); }
    else if (['ArrowRight', 'KeyD', 'ArrowDown', 'KeyS'].includes(e.code)) { titleSel = order[Math.min(2, order.indexOf(titleSel) + 1)]; showTitle(); }
    else if (e.code === 'Space' || e.code === 'Enter') startRun(titleSel, titleRound);
    return;
  }
  if (m === 'fight') {
    if (e.code === 'KeyP' || e.code === 'Escape') { togglePause(); return; }
    if (paused) return;
    if (e.code === 'Space' || e.code === 'KeyE' || e.code === 'Enter') actionPress();
    return;
  }

  if (m === 'cards') { if (['ArrowLeft', 'KeyA', 'ArrowUp', 'KeyW'].includes(e.code)) { S.giftSel = Math.max(0, (S.giftSel || 0) - 1); markGift(); return; } if (['ArrowRight', 'KeyD', 'ArrowDown', 'KeyS'].includes(e.code)) { S.giftSel = Math.min(offered.length - 1, (S.giftSel || 0) + 1); markGift(); return; } let i = ['Digit1', 'Digit2', 'Digit3', 'Numpad1', 'Numpad2', 'Numpad3'].indexOf(e.code); if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') { if (S.rt - ovShownAt < 1.2) return; i = S.giftSel || 0; } if (i < 0) return; const w = 0.9 - (S.rt - ovShownAt); if (w <= 0) chooseCard(i % 3); else setTimeout(() => { if (S.mode === 'cards') chooseCard(i % 3); }, w * 1000 + 30); return; }
  if (m === 'lose' && ov.innerHTML) { if (!ovReady()) return; if (e.code === 'KeyR' || e.code === 'Enter' || e.code === 'Space') retryRound(); else if (e.code === 'KeyN') startRun(S.diff.key); else if (e.code === 'Escape') showTitle(); return; }
  if (m === 'victory') { if (!ovReady()) return; if (e.code === 'Enter' || e.code === 'Space') goEndless(); else if (e.code === 'Escape') showTitle(); }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); if (S.mode === 'fight' && !paused && !FILM && !bot.on) togglePause(); });
addEventListener('pointerdown', () => { audioInit(); voiceInit(); });
$('muteBtn').onclick = () => { audioInit(); setMuted(!isMuted()); $('muteBtn').textContent = isMuted() ? '\u{1F507}' : '\u{1F50A}'; };
$('pauseBtn').onclick = () => togglePause();

// mouse: hold the left button to run to the cursor, right button = SPACE
const mouse = { held: false, x: 0, y: 0, ndc: new THREE.Vector2(), ray: new THREE.Raycaster(), plane: new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit: new THREE.Vector3() };
renderer.domElement.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'mouse') return;
  mouse.x = e.clientX; mouse.y = e.clientY;
  if (e.button === 0) { mouse.held = true; try { renderer.domElement.setPointerCapture(e.pointerId); } catch (er) {} }
  else if (e.button === 2 && S.mode === 'fight' && !paused) actionPress();
});
renderer.domElement.addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
const mouseUp = (e) => { if (e.button === 0 || e.type !== 'pointerup') mouse.held = false; };
renderer.domElement.addEventListener('pointerup', mouseUp);
renderer.domElement.addEventListener('pointercancel', mouseUp);
renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('blur', () => { mouse.held = false; });

// touch: a stick and one button
const touch = { x: 0, y: 0 };
if (IS_TOUCH) {
  const t = $('touch');
  t.innerHTML = '<div class="tbtn" id="stick"><i></i></div><div class="tbtn" id="tAct">POP<br>THROW</div>';
  const st = $('stick'), knob = st.querySelector('i'); let sid = null, cx = 0, cy = 0;
  st.addEventListener('pointerdown', (e) => { sid = e.pointerId; const r = st.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; try { st.setPointerCapture(sid); } catch (e) {} });
  st.addEventListener('pointermove', (e) => { if (e.pointerId !== sid) return; let dx = (e.clientX - cx) / 55, dy = (e.clientY - cy) / 55; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } touch.x = dx; touch.y = dy; knob.style.transform = 'translate(' + dx * 40 + 'px,' + dy * 40 + 'px)'; });
  const end = () => { sid = null; touch.x = touch.y = 0; knob.style.transform = ''; };
  st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end);
  $('tAct').addEventListener('pointerdown', (e) => { e.preventDefault(); audioInit(); if (S.mode === 'title') startRun(titleSel || 'easy', titleRound); else actionPress(); });
}

// ---------- autoplay bot (balance tests and films, ?debug only) ----------
// skill 1: plays well; 0.5: sloppy; 0: stands still; -1 (masher): runs at random and presses SPACE all the time
const bot = { on: false, skill: 1, pressCd: 0, plan: '', throwP: 0 };
function botMove() {
  bot.react = (bot.react || 0) - STEP;
  if (bot.react > 0 && bot.last) return bot.last;
  bot.react = 0.12 + 0.35 * (1 - Math.max(0, bot.skill)) + rng() * 0.15;
  return (bot.last = botMove2());
}
function botMove2() {
  const go = (x, z, slack = 0.25) => { const dx = x - IS.x, dz = z - IS.z, d = Math.hypot(dx, dz); return d < slack ? [0, 0] : [dx / d, dz / d]; };
  if (S.mode !== 'fight') return [0, 0];
  if (bot.skill < 0) { bot.wander = bot.wander && rng() > 0.03 ? bot.wander : [rand(-1, 1), rand(-1, 1)]; const f = flyers[0]; if (f && rng() < 0.5) return go(f.land.x, f.land.z, 0.2); return bot.wander; }
  const f = flyers.slice().sort((a, b) => (a.T - a.t) - (b.T - b.t))[0];
  if (f && !S.carry.length) { bot.plan = 'catch'; return go(f.land.x, f.land.z, 0.2); }
  if (S.carry.length) {
    // keep the bone out of the gaze; go to the King's side and wait for the gaze to pass
    if (bot.skill > 0.7 && !bot.ignoreGaze && anyConeSees(IS.x, IS.z)) { bot.plan = 'dodge'; return go(IS.x - 1.5, IS.z + 1.2, 0.2); }
    bot.plan = 'pop'; return go(KX + 1.4, 1.5, 0.4);
  }
  bot.plan = 'tend'; return go(KX + 1.2, 2.6, 0.4);
}
function botAct(dt) {
  if (!bot.on || S.mode !== 'fight' || bot.skill === 0) return;
  bot.pressCd -= dt;
  if (bot.skill < 0) { if (bot.pressCd <= 0) { actionPress(); bot.pressCd = rand(0.15, 0.5); } return; }
  if (!S.carry.length || bot.pressCd > 0) return;
  if (nearKing() && (bot.ignoreGaze || !coneSeesKing() || bot.skill < 0.7)) { actionPress(); bot.pressCd = 0.25; return; }
  if (!nearKing() && bot.throwP > 0 && rng() < bot.throwP * dt) { actionPress(); bot.pressCd = 0.4; }
}

// ---------- main loop ----------
const STEP = 1 / 120;
let acc = 0, last = performance.now();
function simStep(dt) {
  S.t += dt; S.modeT += dt;
  runTimers();
  if (S.mode === 'fight' || S.mode === 'won' || S.mode === 'lose') {
    if (S.mode === 'fight') { botAct(dt); updateKing(dt); updateSidekicks(dt); updateGolem(dt); }
    updateHero(dt); updateImp(dt); updateCones(dt); updateThrown(dt); updateFlyers(dt);
  }
  updateShards(dt); updateWaves(dt);
}
function frame(rdt) {
  S.rt += rdt;
  if (S.slowLeft > 0) { S.slowLeft -= rdt; if (S.slowLeft <= 0) S.timeScale = 1; }
  const dt = rdt * S.timeScale;
  const sideways = innerHeight > innerWidth && innerWidth < (IS_TOUCH ? 700 : 600); // the rotate card covers the game
  if (!paused && !sideways) {
    acc += dt; let n = 0;
    while (acc >= STEP && n < 24) { simStep(STEP); acc -= STEP; n++; }
    if (n >= 24) acc = 0;
  }
  animateKing(dt); animateHero(dt); animateImp(dt); animateSidekicks(dt); animateWorld(dt);
  updateCamera(dt, rdt);
  if (S.mode !== 'title') updateHud();
  setIntensity(S.mode === 'fight' ? clamp(S.sus / 100 * 0.7 + S.round * 0.06, 0, 1) : 0);
  musicTick();
  renderer.render(scene, camera);
}
function loop(now) {
  const rdt = Math.min(0.15, (now - last) / 1000); last = now;
  autoQuality(now);
  if (!FILM || !filmManual) frame(rdt);
  requestAnimationFrame(loop);
}
let filmManual = false;
// slow machine (e.g. no GPU): after 3 s under 20 fps, drop the pixel ratio and the shadows once
const AQ = { t0: 0, n: 0, low: false };
function autoQuality(now) {
  if (FILM || AQ.low || document.hidden) { AQ.t0 = 0; return; }
  if (!AQ.t0) { AQ.t0 = now; AQ.n = 0; return; }
  AQ.n++;
  if (now - AQ.t0 < 3000) return;
  const fps = AQ.n * 1000 / (now - AQ.t0); AQ.t0 = 0;
  if (fps < 20) { AQ.low = true; AQ.fps = Math.round(fps); renderer.setPixelRatio(0.6); renderer.shadowMap.enabled = false; scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => (m.needsUpdate = true)); }); }
}
let dirMove = null; // film: walk the imp to a spot

// ---------- boot ----------
H.def = roundDef(1); H.x = 30; IS.x = -1; IS.z = 2.6;
resetRun();
$('boot').remove();
showTitle();
requestAnimationFrame(loop);

if (DEBUG || FILM) {
  window.__dk = {
    quality: () => ({ low: AQ.low, fps: AQ.fps || null, pixelRatio: renderer.getPixelRatio(), shadows: renderer.shadowMap.enabled }),
    vo: voMeter, voRecord, audio: () => { audioInit(); voiceInit(); return 'ok'; },
    lose: (r) => lose(r || 'sus'),
    say: (w, t, d) => say(w, t, d, true),
    quiet: (on = true) => { sayQuiet = on; },
    V3: THREE.Vector3, SQS, BDS, GO, CONE, CONES, setSpare: (n) => { const p = PART[n]; setSpare(p, true); attachPart(p); },
    goto: (x, z) => { dirMove = x == null ? null : { x, z }; },
    later: (s, f) => later(s, f),
    S, H, KS, IS, PART, parts, bot, flyers, thrown,
    start: (d = 'normal', at = 1) => startRun(d, at),
    round: (n) => { closeOverlay(); S.round = n; setupRound(); },
    relic: (id) => { const c = CARDS.find((x) => x.id === id); if (c) applyCard(c); return !!c; },
    autoplay: (skill = 1, throwP = 0) => { bot.on = true; bot.skill = skill; bot.throwP = throwP; bot.react = 0; },
    manual: (on = true) => { filmManual = on; },
    advance: (sec, fps = 30) => { const n = Math.round(sec * fps); for (let i = 0; i < n; i++) frame(1 / fps); },
    sim: (sec) => { const n = Math.round(sec / STEP); for (let i = 0; i < n; i++) simStep(STEP); },
    pickCard: (i = 0) => chooseCard(i),
    retry: () => retryRound(),
    offered: () => offered.map((c) => c.id),
    actionPress, throwBone, snap: (n) => snapPart(PART[n]), crack: (n, a) => crackPart(PART[n], a),
    coneOn: () => { S.coneFrom = S.t; },
    fetch: () => { const f = flyers.slice().sort((a, b) => (a.T - a.t) - (b.T - b.t))[0]; if (f) dirMove = { x: f.land.x, z: f.land.z }; return !!f; },
    home: () => { dirMove = { x: KX + 1.4, z: 1.5 }; },
    known: () => { Object.assign(S.tut, { catchHint: 1, caught: 1, firstSnap: 1, forced: 1, popped: 1, coneHint: 1, spareHint: 1, thrown: 1, throwHint: 1, squireHint: 1, bardHint: 1, powerHint: 1 }); },
    state: () => ({ mode: S.mode, round: S.round, sus: Math.round(S.sus), spares: S.spares, heroHp: Math.round(H.hp), heroAi: H.ai, kingAi: KS.ai, carry: S.carry.length, flyers: flyers.length, thrown: thrown.length, cone: CONE.on, coneAng: +CONE.ang.toFixed(2), stats: S.stats, relics: Object.keys(S.mods.relic || {}), parts: parts.map((p) => p.name + ':' + p.state + ':' + p.cracks.toFixed(1)).join(' '), plan: bot.plan }),
    seed: (s) => { rng = mulberry32(s); },
    cam: (pos, look, fov, shake) => { if (!pos) { dirCam = null; fitCamera(); return; } dirCam = { pos, look, fov, shake }; },
    glb: async (which = 'dynamic') => (await getFilm()).glb(which),
    logStart: async () => (await getFilm()).logStart(),
    logT: async (t) => { (await getFilm()).log.t = t; },
    logTake: async () => (await getFilm()).logTake(),
    renderAudio: async (ev, dur, music) => (await getFilm()).renderAudio(ev, dur, music),
    snapInfo: async () => { const f = await getFilm(); return { cam: f.cam(), lights: f.lights(), t: S.t }; },
    clean: (lvl = 1) => { document.body.classList.toggle('clean', lvl >= 1); document.body.classList.toggle('clean2', lvl >= 2); },
    world: () => ({ K: [KX, KZ], H: [H.x, H.z], I: [IS.x, IS.z], flyers: flyers.map((f) => { const v = new THREE.Vector3(); f.p.g.getWorldPosition(v); return [v.x, v.y, v.z, f.land.x, f.land.z]; }) }),
  };
}
