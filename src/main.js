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
const cauldron = buildCauldron(scene, CAUL.x, CAUL.z);
const chest = buildChest(scene, CHEST.x, CHEST.z);
const STATIC = new Set(scene.children); // the room itself (film snapshots export it once)
let filmMod = null;
const getFilm = async () => filmMod || (filmMod = (await import('./film.js')).makeFilm({ scene, camera, staticSet: STATIC }));

const K = buildKing(); K.king.position.set(KX, 0, KZ); scene.add(K.king);
const parts = K.parts;
const PART = { head: K.head, armR: K.armR, armL: K.armL, legR: K.legR, legL: K.legL };
const kind = (p) => (p.name === 'head' ? 'head' : p.name.startsWith('arm') ? 'arm' : 'leg');
const HE = buildHero(); scene.add(HE.hero); HE.hero.rotation.y = Math.PI;
const IM = buildImp(); scene.add(IM.imp); IM.imp.scale.setScalar(1.2);
// x-ray: where the King or the throne hides the imp, he shows as a flat green shape
{
  const xm = new THREE.MeshBasicMaterial({ color: 0x7dff5a, transparent: true, opacity: 0.38, depthWrite: false, depthFunc: THREE.GreaterDepth });
  const ms = []; IM.imp.traverse((m) => { if (m.isMesh) ms.push(m); });
  for (const m of ms) { m.renderOrder = 10; const x = new THREE.Mesh(m.geometry, xm); x.renderOrder = 5; x.userData.xray = true; m.add(x); }
}
const SQ = buildSquire(); scene.add(SQ.g); SQ.g.visible = false; SQ.g.rotation.y = Math.PI;
const BD = buildBard(); scene.add(BD.g); BD.g.visible = false; BD.g.rotation.y = Math.PI + 0.3;

// cover circle (where the imp hides the King from the hero)
const coverRing = new THREE.Mesh(new THREE.RingGeometry(0.78, 0.95, 36), B(0xffd23a, { transparent: true, opacity: 0.35, depthWrite: false }));
coverRing.rotation.x = -Math.PI / 2; coverRing.position.y = 0.04; scene.add(coverRing);
const coverFill = new THREE.Mesh(new THREE.CircleGeometry(0.78, 36), B(0xffd23a, { transparent: true, opacity: 0.12, depthWrite: false }));
coverFill.rotation.x = -Math.PI / 2; coverFill.position.y = 0.035; scene.add(coverFill);
// hero's gaze
const gazeMat = B(0xfff36a, { transparent: true, opacity: 0.0, depthWrite: false, side: THREE.DoubleSide });
const gaze = new THREE.Mesh(new THREE.ConeGeometry(1.4, 1, 20, 1, true), gazeMat); scene.add(gaze);
// glue beam
const beam = new THREE.Mesh(geo.cyl(0.07, 0.07, 1, 6), B(0x9dff8a, { transparent: true, opacity: 0.9 })); beam.visible = false; scene.add(beam);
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
    if (k >= 1) { scene.remove(w.m); w.m.geometry.dispose(); waves.splice(i, 1); }
  }
}
// landing markers pool
function makeMarker() {
  const g = new THREE.Group();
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
  learn: {}, sus: 0, glue: 100, glueMax: 100, spares: 3, carry: [], cape: 0, covering: false, ringPhase: 0, ringTarget: null,
  mods: {}, cardCount: {}, stats: {}, tut: {}, firstRun: true, endless: false, loseReason: '', modeT: 0,
};
const H = { x: 9, z: 0.2, ai: 'enter', t: 0, hp: 100, hpMax: 100, atkT: 3, lookT: 8, stunT: 0, flash: 0, power: null, target: null, def: null, cover: new THREE.Vector3(), walk: 0, lookN: 0, seen: 0 };
const KS = { ai: 'wait', t: 0, attack: null, chooseT: 0, n: 0, forceSnap: false, flinch: 0, bob: 0, whisperFx: 0 };
const IS = { x: -1, z: 2.6, vx: 0, vz: 0, dash: 0, dashCd: 0, face: 0, bonkCd: 0, walk: 0 };
const SQS = { on: false, t: 8, ai: 'idle', stunT: 0, x: 4.4, z: 2.9, target: null };
const BDS = { on: false, t: 9, ai: 'idle', stunT: 0, x: 5.0, z: -1.5, verseT: 0 };
const keys = new Set();
const flyers = []; // parts in the air
const shards = [];

function resetRun() {
  const d = S.diff;
  S.round = 1; S.sus = 0; S.glueMax = 100; S.glue = 100; S.spares = d.spares; S.carry = []; S.endless = false;
  S.mods = { maxC: 3, glueFix: 1, capeR: 1, speed: 1, dashCd: 0.7, magnet: 1, fall: 1, kingDmg: 1, kingCrack: 1, earT: 1, nap: false };
  S.cardCount = {};
  S.stats = { catches: 0, perfects: 0, goods: 0, splats: 0, shatters: 0, pops: 0, snaps: 0, blocks: 0, bonks: 0, t0: S.t };
  S.learn = {}; S.learned = '';
  for (const p of parts) { attachPart(p, true); p.cracks = 0; setSpare(p, false); clearGlue(p); }
  for (const f of flyers) f.marker.visible = false; flyers.length = 0;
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
  floatText('SHIELD BASH!', new THREE.Vector3(H.x, 3.6, H.z), '#ffb36a', 40); sfx.heroHit(); S.shake = Math.max(S.shake, 0.4); KS.flinch = 1;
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
  return sy > WH() - 40 || sx < 40 || sx > W() - 40;
}
function snapPart(p, src) {
  if (p.state !== 'on') return;
  S.stats.snaps++;
  const wp = new THREE.Vector3(); p.g.getWorldPosition(wp);
  const wq = new THREE.Quaternion(); p.g.getWorldQuaternion(wq);
  scene.add(p.g); p.g.position.copy(wp); p.g.quaternion.copy(wq);
  p.state = 'flying'; clearGlue(p);
  // choose where it lands: reachable but never trivial
  const tut = S.round === 1 && !S.tut.caught && KS.forceSnap;
  const T = (tut ? 2.0 : S.diff.fly * rand(0.9, 1.12) * (S.round === 1 ? 1.25 : 1)) / S.mods.fall;
  const reach = 5.2 * S.mods.speed * T * (S.diff.key === 'hard' ? 1.05 : 0.85) * (S.learn.far ? 1.15 : 1);
  let tx, tz, tries = 0;
  do {
    const a = rand(-Math.PI * 0.9, Math.PI * 0.6);
    const dist = tut ? 2.2 : rand(Math.min(2.2, reach * 0.5), reach * (S.round === 1 ? 0.7 : 1));
    tx = IS.x + Math.cos(a) * dist; tz = IS.z + Math.sin(a) * dist * 0.8;
    tries++;
  } while ((tx < BOUNDS.x0 + 0.6 || tx > BOUNDS.x1 - 0.8 || tz < BOUNDS.z0 + 0.5 || tz > BOUNDS.z1 - 0.4 || Math.hypot(tx - KX, tz - KZ) < 1.8 || Math.hypot(tx - H.x, tz - H.z) < 1.4 || underUi(tx, tz)) && tries < 40);
  tx = clamp(tx, BOUNDS.x0 + 0.6, BOUNDS.x1 - 0.8); tz = clamp(tz, BOUNDS.z0 + 0.5, BOUNDS.z1 - 0.4);
  const g = 22;
  const restY = 0.3;
  p.vel.set((tx - wp.x) / T, (restY - wp.y + 0.5 * g * T * T) / T, (tz - wp.z) / T);
  p.spin.set(rand(-8, 8), rand(-8, 8), rand(-8, 8));
  const marker = makeMarkerCached(); marker.position.set(tx, 0.05, tz); marker.visible = true;
  flyers.push({ p, t: 0, T, g, marker, land: new THREE.Vector3(tx, 0, tz) });
  sfx.snap(); S.shake = Math.max(S.shake, 0.5);
  burst(wp, 14);
  if (!S.quietSnap) floatText('SNAP!', wp.clone().add(new THREE.Vector3(0, 0.6, 0)), '#ffe14a', 62);
  // slow motion: long the first time, a beat after that
  const first = !S.tut.firstSnap; S.tut.firstSnap = true;
  slowmo(first ? 1.1 : 0.35, first ? 0.3 : 0.5);
  S.punch = first ? 1 : 0.4; S.punchAt.copy(wp);
  if (H.stunT <= 0 && S.mode === 'fight') addSus(5 * S.diff.sus, 'snap');
  const k = kind(p);
  later(0.15, () => { if (S.mode === 'fight') say('minion', LINES.minionSnap[k]); });
  later(0.9, () => { if (S.mode === 'fight' && p.state !== 'on') say('king', pick(LINES.kingSnap[k])); });
  if (!S.tut.catchHint) { S.tut.catchHint = true; hint('<b>SNAP!</b> Run to the red <b>X</b> and catch the bone before it hits the floor!' + (S.round === 1 ? ' A missing bone makes the hero <b>suspicious</b> (top bar).' : ''), S.round === 1 ? 5.5 : 4, 'catch', true); }
  // round 1: the hero always turns round soon after the first snap, so hiding matters from the start
  if (S.round === 1 && first) later(6.5, () => { if (S.mode === 'fight' && H.ai === 'idle' && !S.tut.popped) H.lookT = Math.min(H.lookT, 0.3); });
}
const markerPool = [];
function makeMarkerCached() { const m = markerPool.find((m) => !m.visible) || (markerPool.push(makeMarker()), markerPool[markerPool.length - 1]); return m; }

function updateFlyers(dt) {
  for (let i = flyers.length - 1; i >= 0; i--) {
    const f = flyers[i], p = f.p;
    f.t += dt;
    p.vel.y -= f.g * dt;
    p.g.position.addScaledVector(p.vel, dt);
    p.g.rotation.x += p.spin.x * dt; p.g.rotation.y += p.spin.y * dt; p.g.rotation.z += p.spin.z * dt;
    const k = clamp(f.t / f.T, 0, 1);
    f.marker.userData.shrink.scale.setScalar(lerp(2.2, 0.75, k));
    f.marker.children[0].material.opacity = 0.6 + 0.4 * Math.sin(S.rt * 20);
    // catch: the imp is under it while it comes down
    const dx = p.g.position.x - IS.x, dz = p.g.position.z - IS.z;
    const catchR = 0.95 * S.mods.magnet;
    const canCarry = S.carry.length < 2;
    if (p.vel.y < 0 && p.g.position.y < 2.2 && Math.hypot(dx, dz) < catchR && canCarry) {
      f.marker.visible = false; flyers.splice(i, 1);
      p.state = 'carried'; S.carry.push(p); S.stats.catches++; if (bubbles.minion) bubbles.minion.until = 0;
      sfx.catch(); if (S.rt - (S.caughtAt || -9) > 0.9) floatText('CAUGHT!', p.g.position.clone().add(new THREE.Vector3(0, 0.8, 0)), '#7dff6a', 54); S.caughtAt = S.rt;
      addSus(-8, 'catch');
      if (!S.tut.caught) { S.tut.caught = true; hint('Now <b>pop it back in</b>: run to the King and press <b>SPACE</b>', 6, 'pop'); }
      else if (kind(p) === 'head') say('king', LINES.kingCatchHead, 2.4);
      else if (rng() < 0.5) say('king', pick(LINES.kingCatch));
      continue;
    }
    if (p.g.position.y <= 0.25 || f.t > f.T + 0.4) { f.marker.visible = false; flyers.splice(i, 1); shatter(p); }
  }
}

function shatter(p) {
  if (S.mode !== 'fight') { p.state = 'shattered'; p.g.visible = false; return; }
  const wp = p.g.position.clone(); wp.y = 0.3;
  p.state = 'shattered'; p.g.visible = false; scene.add(p.g);
  burst(wp, 26, true); sfx.shatter(); S.shake = Math.max(S.shake, 0.45); S.stats.shatters++;
  floatText('SHATTERED!', wp.clone().add(new THREE.Vector3(0, 1, 0)), '#ff5a5a', 50);
  if (S.spares <= 0) { lose('bones'); return; }
  S.spares--;
  if (H.stunT <= 0) addSus(10 * S.diff.sus, 'shatter');
  if (!S.tut.shatter) { S.tut.shatter = true; hint(LINES.shatter[kind(p)] + ' <b>(left, by the throne)</b>', 6, 'chest', true); }
  else hint('Bone shattered! Grab a <b>spare</b> from the chest' + (S.spares ? '.' : '. That was your <b>last</b> spare!'), 3, 'chest');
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

function addSus(v, why) {
  if (S.mode !== 'fight') return;
  if (v > 0 && S.round === 1 && S.r1HoldAt && H.hp <= 1 && S.t - S.r1HoldAt < 20) return;
  if (v > 0) v *= (BDS.verseT > 0 ? 2 : 1) * (S.round === 1 ? 0.6 : S.round >= 8 && !S.endless ? 1.0 : 1.15) * (1 - 0.08 * (S.lossStreak || 0));
  if (v > 0 && why) { const w = (S.why = S.why || {}); const o = w[why]; w[why] = { v: (o && S.rt - o.t < 1.2 ? o.v : 0) + v, t: S.rt }; }
  S.sus = clamp(S.sus + v, 0, 100);
  // round 1: while you are still learning (first 40 s, nothing caught or popped yet) the hero cannot quite put it together
  if (S.round === 1 && S.t - (S.roundStartT || 0) < 40 && !(S.stats.catches - (S.stats0?.catches || 0)) && !(S.stats.pops - (S.stats0?.pops || 0))) S.sus = Math.min(S.sus, 80);
  // round 1 cannot be lost to suspicion in its first minute
  if (S.round === 1 && !S.endless && S.t - (S.roundStartT || 0) < 60) S.sus = Math.min(S.sus, 85);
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
function whisper(i) {
  if (S.mode !== 'fight') return;
  // pressed while he is busy: remember it and use it the moment he can listen
  if (KS.ai !== 'choose') { if (ATTACKS[i] && attackAvailable(ATTACKS[i]) && KS.queued !== i) { KS.queued = i; sfx.whisper(); updateTray(true); } return; }
  KS.queued = null;
  const a = ATTACKS[i]; if (!attackAvailable(a)) return;
  S.stats['w_' + a.key] = (S.stats['w_' + a.key] || 0) + 1;
  KS.attack = a; KS.ai = 'windup'; KS.t = 0.55; KS.n++; KS.self = false;
  sfx.whisper(); KS.whisperFx = 1;
  S.tut.whispered = (S.tut.whispered || 0) + 1;
  if (S.tut.whispered === 1) clearHint('whisper');
  startAttack();
}
function kingSelfPick() {
  const av = ATTACKS.filter(attackAvailable); if (!av.length) return;
  const sw = av.find((a) => a.key === 'swing');
  KS.attack = S.round === 1 && !S.tut.forced && KS.n >= 2 && sw ? sw : pick(av); KS.ai = 'windup'; KS.t = 0.65; KS.n++; KS.self = true;
  say('king', pick(LINES.kingSelf));
  if (!S.tut.selfHint) { S.tut.selfHint = true; hint('Without your whisper he attacks <b>sloppily</b>: half damage. Whisper with <b>1</b>, <b>2</b> or <b>3</b>!', 4, 'self'); }
  startAttack();
}
function startAttack() {
  const a = KS.attack;
  if (S.round === 1 && KS.n >= 3 && !S.tut.forced && (a.key === 'roar' ? PART.head.state === 'on' : a.key === 'swing' ? (PART.armR.state === 'on' || PART.armL.state === 'on') : PART.legR.state === 'on')) { KS.forceSnap = true; S.tut.forced = true; }
  if (a.key === 'roar') { sfx.roar(); }
  if (a.key === 'stomp') { /* lift the leg */ }
  if (!KS.forceSnap) say('king', pick(LINES.kingAttack[a.key]), 1.8);
  else say('king', 'BEHOLD MY WRATH!', 1.8);
}
function spareOf(a) { return a.key === 'roar' ? (PART.head.spare ? 'head' : null) : a.key === 'swing' ? ((PART.armR.state === 'on' ? PART.armR : PART.armL).spare ? 'arm' : null) : (PART.legR.spare || PART.legL.spare ? 'leg' : null); }
function resolveAttack() {
  const a = KS.attack; let dmg = a.dmg * S.mods.kingDmg;
  const sp = spareOf(a); if (sp) dmg *= SPARE_FX[sp].dmg;
  if (S.learn.guard === a.key) { dmg *= 0.5; later(0.25, () => floatText('SHIELDED!', new THREE.Vector3(H.x, 3.9, H.z), '#9fd0ff', 36)); }
  if (KS.self) { dmg *= 0.5; floatText('SLOPPY!', new THREE.Vector3(KX + 1.2, 5.2, KZ), '#ffb36a', 30); }
  // a King in one piece hits hard; a missing or badly cracked bone makes him weak (protecting him is how you win)
  const whole = kingWhole(); dmg *= S.round === 1 ? 0.6 + 0.4 * whole : 0.3 + 0.7 * whole;
  if (whole < 0.75 && !KS.self) { floatText('WEAK HIT', new THREE.Vector3(KX + 1.2, 5.2, KZ), '#c8b8ff', 28); if (!S.tut.weakHint && S.round >= 2) { S.tut.weakHint = true; hint('A broken King hits <b>weakly</b>. Glue his cracks and pop his bones back in to hit hard.', 4, 'weak'); } }
  const kc = S.diff.kingCrack * S.mods.kingCrack;
  if (a.key === 'roar') {
    for (let i = 0; i < 3; i++) later(i * 0.08, () => wave(KX + 1.0, KZ, 0xffe14a, 1.6, 0.7, 4.3 + K.body.position.y, true, 1));
    if (KS.forceSnap) PART.head.cracks = Math.max(PART.head.cracks, S.mods.maxC - 0.01);
    crackPart(PART.head, 0.85 * kc, 'self'); KS.forceSnap = false;
    S.shake = Math.max(S.shake, 0.25);
    stunHero(1.5 * S.mods.earT * (sp ? 1.6 : 1));
    if (sp) { burst(new THREE.Vector3(KX + 1.0, 4.4, KZ), 12); floatText('PUMPKIN SEEDS!', new THREE.Vector3(H.x, 4.4, H.z), '#ff9a2a', 34); }
  } else if (a.key === 'swing') {
    const arm = PART.armR.state === 'on' ? PART.armR : PART.armL;
    sfx.swing();
    if (KS.forceSnap) { KS.forceSnap = true; arm.cracks = Math.max(arm.cracks, S.mods.maxC - 0.95); }
    crackPart(arm, 1.0 * kc, 'self');
    if (arm === PART.armL) dmg *= 0.6;
    KS.forceSnap = false;
    if (sp) { H.burn = 2.5; floatText('HOT HOT HOT!', new THREE.Vector3(H.x, 4.4, H.z), '#ffb000', 34); later(0.6, () => say('hero', 'MY HAIR!', 1.4)); }
  } else if (a.key === 'stomp') {
    sfx.stomp(); S.shake = Math.max(S.shake, 0.6); wave(KX + 0.6, KZ + 0.4, 0xffd23a, 6, 0.55); wave(KX + 0.6, KZ + 0.4, 0xffffff, 4, 0.4);
    // two legs flying to two far X marks cannot both be caught: one stomp snaps at most one leg
    const lr = PART.legR, ll = PART.legL, lim = S.mods.maxC - 0.05;
    if (KS.forceSnap) lr.cracks = Math.max(lr.cracks, S.mods.maxC - 0.01);
    crackPart(lr, 0.6 * kc, 'self'); KS.forceSnap = false;
    if (lr.state !== 'on' && ll.state === 'on') ll.cracks = Math.min(lim, ll.cracks + 0.6 * kc); else crackPart(ll, 0.6 * kc, 'self');
    for (const f of flyers) f.p.vel.y += 1.5;
    if (sp) { wave(KX + 0.6, KZ + 0.4, 0xb07a3a, 8, 0.7); floatText('CREAK... BOOM!', new THREE.Vector3(H.x, 4.4, H.z), '#e0b070', 34); }
  }
  if (H.ai === 'enter' || H.ai === 'flee') return;
  H.hp = Math.max(0, H.hp - dmg); H.flash = 1; sfx.hit(); slowmo(0.07, 0.05);
  // every round from 2 on, a hurt hero answers with a shield bash that knocks one bone loose: there is always a catch
  if (S.round >= 2 && H.hp > 0) { const fr = H.hp / H.hpMax; for (const th of (S.round >= 7 ? [0.6, 0.3] : [0.5])) if (fr <= th && !(S.bashed || []).includes(th)) { (S.bashed = S.bashed || []).push(th); later(0.6, shieldBash); } }
  if (S.r1HoldAt && S.round === 1) floatText('NOT YET!', new THREE.Vector3(H.x, 3.2, H.z), '#ff6a6a', 40);
  if (H.ai !== 'stun' && !H.ai.startsWith('look')) { if (H.ai === 'windup' && !H.power) { H.ai = 'stagger'; H.t = 0.35; } else if (H.ai === 'idle') { H.ai = 'stagger'; H.t = 0.35; } }
  H.x = Math.min(H.x + 0.35, 3.4);
  if (rng() < 0.25) say('hero', pick(LINES.heroHit), 1.6);
  // round 1 teaches the pop: a missing bone must go back in first (suspicion is frozen meanwhile; after 20 s he falls anyway)
  if (H.hp <= 0 && S.round === 1 && !S.endless && S.t - (S.r1HoldAt || S.t) < 25 && parts.some((p) => p.state !== 'on') && (S.spares > 0 || S.carry.length || flyers.length || parts.some((p) => p.state === 'shattered'))) {
    if (!S.r1HoldAt) S.r1HoldAt = S.t; S.r1Hold = S.t - S.r1HoldAt;
    if (S.spares <= 0 && !S.carry.length && !flyers.length && parts.some((p) => p.state === 'shattered') && !S.r1Gift) { S.r1Gift = 1; S.spares = 1; later(1.2, () => hint('The Royal Infirmary slid <b>one spare bone</b> into the chest. Grab it and pop it in!', 5, 'r1gift', true)); }
    H.hp = 1; if (!S.r1HoldMsg) { S.r1HoldMsg = 1; $('heroName').textContent = 'ROUND 1 · HE CANNOT FALL WHILE THE KING IS MISSING A BONE'; hint('Almost! The King must be <b>whole</b> to finish him: pop the missing bone back in, or grab a spare from the chest.', 6, 'r1hold', true); }
    if (S.rt - (S.r1FinAt || -99) > 5) { S.r1FinAt = S.rt; hint(parts.some((p) => p.state === 'shattered') && !S.carry.length ? 'He will not fall to a King with a missing bone. Grab a <b>spare from the chest</b> (left) and pop it in to finish him!' : 'He will not fall to a King with a missing bone. <b>Pop it back in</b> to finish him!', 4, 'pop', true); }
  }
  if (H.hp <= 0) winRound();
}
function updateKing(dt) {
  const k = KS;
  k.t -= dt; k.flinch = Math.max(0, k.flinch - dt * 3); k.whisperFx = Math.max(0, k.whisperFx - dt * 2);
  if (S.mode !== 'fight') return;
  // round 1's 'King must be whole' hold: suspicion is frozen for its first 20 s, then rises again, so a neglected King can still lose round 1
  if (S.round === 1 && S.r1HoldAt && H.hp <= 1 && H.hp > 0 && S.t - S.r1HoldAt >= 20 && !S.r1Late) { S.r1Late = 1; hint('He is getting <b>suspicious</b> again! Make the King <b>whole</b> to finish him.', 5, 'r1late', true); }
  if (k.ai === 'wait') { if (H.ai !== 'enter') { k.ai = 'recover'; k.t = 0.6; } return; }
  if (k.ai === 'choose') {
    k.chooseT += dt;
    const patience = kingPatience();
    if (k.chooseT > patience) kingSelfPick();
    else if (!ATTACKS.some(attackAvailable) && k.chooseT > 1.5 && rng() < dt) say('king', 'mmf! MMF!', 1.5);
  } else if (k.ai === 'windup') {
    if (k.t <= 0) { k.ai = 'strike'; k.t = 0.18; }
  } else if (k.ai === 'strike') {
    if (k.t <= 0) { resolveAttack(); k.ai = 'recover'; k.t = 0.55; }
  } else if (k.ai === 'recover') {
    if (k.t <= 0) { k.ai = 'choose'; k.chooseT = 0; k.attack = null;
      if (k.queued != null) { const q = k.queued; k.queued = null; whisper(q); return; }
      if (S.round === 1 && !S.tut.whisperHint) { S.tut.whisperHint = true; hint('<b>Whisper</b> the King his next attack: press <b>1</b>, <b>2</b> or <b>3</b> (or click a card)', 60, 'whisper'); } }
  }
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
function stunHero(sec) {
  if (H.ai === 'enter' || H.ai === 'flee' || H.ai === 'noticed') return;
  const wasLook = H.ai === 'look' || H.ai === 'look-tell', wasPower = H.ai === 'windup' && H.power;
  // stuns close together get shorter, so spamming ROAR cannot lock him
  if (S.t - (H.lastStunAt ?? -99) < 6) sec *= 0.5; H.lastStunAt = S.t;
  H.ai = 'stun'; H.t = sec; H.stunT = sec; H.power = null;
  say('hero', pick(LINES.heroStun), 1.6);
  if (wasLook) floatText('LOOK CANCELLED', new THREE.Vector3(H.x, 4, H.z), '#ffd23a', 30);
  if (wasPower) floatText('STRIKE CANCELLED', new THREE.Vector3(H.x, 4, H.z), '#ffd23a', 30);
}
function chooseCover() {
  const mirror = H.def.mirror && (H.lookN % 2 === 1);
  if (mirror) {
    const spots = [[KX - 1.6, 2.4], [KX + 1.9, 2.9], [KX + 0.4, 3.6], [KX - 2.2, 1.4], [KX + 2.6, 1.8]];
    const ok = spots.filter((q) => !underUi(q[0], q[1])); const s = pick(ok.length ? ok : spots); H.cover.set(s[0], 0, s[1]); H.mirrorLook = true;
  } else { H.cover.set(KX + (H.x - KX) * 0.48, 0, 0.55); H.mirrorLook = false; }
}
function startLook(fromSquire) {
  if (!['idle', 'stagger'].includes(H.ai)) return false;
  H.ai = 'look-tell'; H.t = fromSquire ? 0.8 : 1.0; H.lookN++;
  chooseCover();
  sfx.look();
  if (H.mirrorLook) say('hero', pick(LINES.mirror), 1.6); else say('hero', pick(LINES.heroLook), 1.4);
  if (!S.tut.lookHint) { S.tut.lookHint = true; hint('The hero is about to <b>LOOK</b>! Stand in the <b>gold circle</b> to hide the King behind your cape', 5, 'look', true); }
  else if (H.mirrorLook && !S.tut.mirrorHint) { S.tut.mirrorHint = true; hint('<b>Mirror shield!</b> The hiding spot moves. Find the gold circle!', 4, 'mirror', true); }
  return true;
}
function exposure() {
  // what the hero would see right now
  let v = 0, what = null;
  for (const p of parts) {
    if (p.state !== 'on') { v += kind(p) === 'head' ? 26 : 15; what = what || 'missing'; }
    else if (p.cracks >= 2) { v += 4; what = what || 'crack'; }
    if (p.state === 'on' && p.spare) { v += 3; what = what || 'spare_' + kind(p); }
  }
  return { v, what };
}
function updateHero(dt) {
  const h = H; h.t -= dt;
  if (h.burn > 0 && S.mode === 'fight') { h.burn -= dt; h.hp -= 3 * dt; h.flash = Math.max(h.flash, 0.4); if (h.hp <= 0) { winRound(); return; } } h.flash = Math.max(0, h.flash - dt * 3); h.stunT = Math.max(0, h.stunT - dt);
  const home = KX + 4.4;
  if (S.mode === 'won' || h.ai === 'flee') {
    h.x += dt * 8; h.y = (h.y || 0) + (h.vy || 0) * dt; h.vy = (h.vy || 0) - 20 * dt; if (h.y < 0) { h.y = 0; h.vy = 0; }
    HE.rig.rotation.z += dt * 7; return;
  }
  if (S.mode !== 'fight') return;
  const d = h.def;
  if (h.ai === 'enter') {
    h.x = damp(h.x, home, 2.4, dt); h.walk += dt * 9;
    if (Math.abs(h.x - home) < 0.15) { h.ai = 'idle'; h.atkT = 2.2; h.lookT = rand(...d.look) + (S.round === 1 ? 6 : 0); }
    return;
  }
  if (h.ai === 'idle') {
    h.x = damp(h.x, home, 4, dt);
    h.atkT -= dt; h.lookT -= dt;
    if (h.lookT <= 0 && !S.endless && (S.round <= 1 || (S.round === 2 && S.t - (S.roundStartT || 0) < 14))) h.lookT = 1.5; // round 1 has no LOOKs; round 2 teaches glue first, then hiding
    if (h.lookT <= 0) { h.lookT = rand(...d.look) * (BDS.verseT > 0 ? 0.6 : 1) * (S.learn.soon ? 0.85 : 1); startLook(false); }
    else if (h.atkT <= 0) {
      h.atkT = d.atk * S.diff.heroAtk * rand(0.85, 1.15);
      const at = attachedParts(); if (!at.length) return;
      h.n = (h.n || 0) + 1;
      h.power = d.power && h.n % 3 === 0 ? pick(at) : null;
      h.target = h.power || weightedPart(at);
      h.ai = 'windup'; h.t = h.power ? 1.6 : 0.5;
      if (h.power) {
        say('hero', pick(LINES.heroPower).replace('{B}', kind(h.power).toUpperCase()), 1.8);
        if (!S.tut.powerHint) { S.tut.powerHint = true; hint('<b>POWER STRIKE</b> on the flashing bone! <b>Glue it</b> or <b>ROAR</b> (1) to stun him', 5, 'power', true); }
      } else if (rng() < 0.2) say('hero', pick(LINES.heroAttack), 1.2);
    }
  } else if (h.ai === 'windup') {
    if (h.t <= 0) { h.ai = 'lunge'; h.t = 0.2; }
  } else if (h.ai === 'lunge') {
    h.x = damp(h.x, KX + 2.4, 18, dt);
    if (h.t <= 0) {
      const tgt = h.target && h.target.state === 'on' ? h.target : weightedPart(attachedParts());
      if (tgt) { if (h.power) { tgt.cracks = Math.max(tgt.cracks, S.mods.maxC - 0.3); floatText('SNAP!', partMid(tgt).add(new THREE.Vector3(0, 0.8, 0)), '#ff6a6a', 44); } crackPart(tgt, (h.power ? 1.7 : d.crack) * S.diff.heroCrack * (1 - 0.08 * (S.lossStreak || 0)) * (S.round === 1 ? 0.8 : 1), 'hero'); }
      sfx.heroHit(); KS.flinch = 1; S.shake = Math.max(S.shake, h.power ? 0.4 : 0.15);
      h.power = null; h.ai = 'back'; h.t = 0.35;
    }
  } else if (h.ai === 'back' || h.ai === 'stagger') {
    h.x = damp(h.x, home, 6, dt); if (h.t <= 0) h.ai = 'idle';
  } else if (h.ai === 'stun') {
    if (h.t <= 0) { h.ai = 'idle'; h.lookT = Math.max(h.lookT, 2.5); }
  } else if (h.ai === 'look-tell') {
    if (h.t <= 0) { h.ai = 'look'; h.t = 1.9 * (BDS.verseT > 0 ? 1.4 : 1); h.seen = 0; h.blockedSaid = false; }
  } else if (h.ai === 'look') {
    const ex = exposure();
    if (S.covering) {
      if (!h.blockedSaid) { h.blockedSaid = true; S.stats.blocks++; say('hero', pick(LINES.heroBlocked), 1.8); if (ex.v > 0) floatText('BLOCKED!', new THREE.Vector3(IS.x, 2.6, IS.z), '#ffd23a', 40); }
    } else if (ex.v > 0) {
      addSus(ex.v * dt * S.diff.sus, 'look'); h.seen += dt;
      if (h.seen > 0.3 && !h.seenSaid) { h.seenSaid = true; say('hero', pick(LINES.heroSees[ex.what] || LINES.heroSees.missing), 2); }
    }
    if (h.t <= 0) {
      if (!h.seenSaid && !S.covering && ex.v === 0) { addSus(-4, 'clean'); }
      const peekAgain = S.learn.peek && h.blockedSaid && !h.peeked;
      h.seenSaid = false; h.ai = 'idle'; h.atkT = Math.min(h.atkT, 0.8);
      if (peekAgain) { h.peeked = true; h.ai = 'look-tell'; h.t = 0.55; say('hero', pick(['...and AGAIN!', 'Double check!', 'Peek-a-boo!']), 1.2); sfx.look(); }
      else h.peeked = false;
    }
  }
  // passive suspicion from missing bones (he is not blind)
  if (h.ai !== 'stun' && !h.ai.startsWith('look')) {
    let pv = 0;
    // a missing bone gets more obvious the longer it stays missing
    for (const p of parts) if (p.state !== 'on') { p.missT = (p.missT || 0) + dt; pv += (kind(p) === 'head' ? 3.2 : 1.7) * Math.min(4, 1 + p.missT / 6); }
    if (pv > 0) addSus(pv * dt * S.diff.sus, 'passive');
    else S.sus = Math.max(0, S.sus - 2.5 * dt);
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
  if (h.ai === 'look-tell' || h.ai === 'look') { shield = h.mirrorLook ? 2.4 : 1.2; lean = 0.15; headY = Math.sin(S.rt * 4) * 0.15; }
  if (h.ai === 'enter' && S.round > 1) arm = 2.6 + Math.sin(S.rt * 9) * 0.3;
  HE.armS.rotation.z = damp(HE.armS.rotation.z, arm, h.ai === 'lunge' ? 26 : 10, dt);
  HE.armH.rotation.z = damp(HE.armH.rotation.z, shield, 8, dt);
  // a raised sword leans out, away from his own head
  HE.armS.rotation.x = damp(HE.armS.rotation.x, h.ai === 'windup' || (h.ai === 'enter' && S.round > 1) ? -0.45 : 0, 10, dt);
  HE.torso.rotation.z = damp(HE.torso.rotation.z, lean, 10, dt);
  HE.headG.rotation.y = headY;
  HE.mirror.visible = !!(h.def && h.def.mirror);
  const eyeGlow = h.ai === 'look' || h.ai === 'look-tell';
  for (const e of HE.eyes) { e.material.color.setHex(eyeGlow ? 0xfff36a : 0x1d1030); e.scale.setScalar(eyeGlow ? 1.6 : 1); }
  HE.plume.material.color.setHSL((S.round * 0.13) % 1, 0.8, 0.55);
  if (S.mode !== 'won' && h.ai !== 'flee') HE.rig.rotation.z = damp(HE.rig.rotation.z, 0, 10, dt);
}

// ---------- the imp (you) ----------
function nearKing() { return Math.hypot(IS.x - (KX + 0.4), IS.z - KZ) < 3.0; }
function inCover() {
  const r = 0.95 * S.mods.capeR;
  return Math.hypot(IS.x - H.cover.x, IS.z - H.cover.z) < r;
}
function glueTarget() {
  const at = attachedParts().filter((p) => p.cracks >= 0.3);
  if (!at.length) return null;
  if (H.power && H.power.state === 'on' && H.ai === 'windup' && H.power.cracks >= 0.3) return H.power;
  return at.reduce((a, b) => (b.cracks > a.cracks ? b : a));
}
function actionPress() {
  if (S.mode !== 'fight') return;
  // 1) carrying a bone next to the King: pop it in
  if (S.carry.length && nearKing()) {
    const p = S.carry.shift();
    attachPart(p); S.stats.pops++; if (bubbles.minion) bubbles.minion.until = 0;
    sfx.pop(); S.shake = Math.max(S.shake, 0.25);
    floatText('POP!', partMid(p), '#7dff6a', 62);
    if (p.spare) say('king', LINES.kingSpare[kind(p)]); else say('king', pick(LINES.kingPop));
    addSus(-5, 'pop');
    clearHint('pop');
    if (S.round === 1 && !S.tut.popped) { S.tut.popped = true; later(2.5, () => { if (S.mode === 'fight' && H.ai === 'idle') { H.lookT = 0; } }); }
    return;
  }
  // 2) next to the King: glue on the beat
  if (nearKing() && S.ringTarget) {
    if (IS.jamT > 0) { sfx.splat(); return; }
    if (S.glue < 7) { if (S.rt - (S.glueHintAt || -99) > 6) { S.glueHintAt = S.rt; hint('Out of glue! Refill at the <b>green cauldron</b>', 2.5, 'glue', true); } sfx.splat(); return; }
    S.glue = Math.max(0, S.glue - 9 * (S.diff.glueUse || 1));
    const ph = S.ringPhase; const d = Math.abs(ph - 0.82);
    const p = S.ringTarget; const wp = partMid(p);
    let q;
    if (d < 0.08) { q = 2; S.stats.perfects++; p.cracks = Math.max(0, p.cracks - 1.25 * S.mods.glueFix); floatText('PERFECT!', wp.clone().add(new THREE.Vector3(1.7, 0.4, 0.6)), '#7dff6a', 46); addGlueBlob(p); addGlueBlob(p); }
    else if (d < 0.17) { q = 1; S.stats.goods++; p.cracks = Math.max(0, p.cracks - 0.75 * S.mods.glueFix); floatText('GOOD', wp.clone().add(new THREE.Vector3(1.7, 0.4, 0.6)), '#c8ffb8', 36); addGlueBlob(p); }
    else { q = 0; S.stats.splats++; S.glue += 5; addSus(1.0, 'splat'); S.offs = (S.offs || []).filter((t) => S.rt - t < 2.5); S.offs.push(S.rt); const fw = wp.clone().add(new THREE.Vector3(1.7, 0.4, 0.6)); if (S.offs.length >= 4 && S.round >= 2) { S.offs = []; IS.jamT = 1.6; floatText('BRUSH STUCK!', fw, '#ff9a3a', 34); if (!S.tut.stuckHint) { S.tut.stuckHint = true; hint('Mashing jams the brush! Press <b>SPACE</b> once, when the white ring meets the green one.', 4, 'beat', true); } } else floatText('OFF BEAT', fw, '#ffb36a', 30); if (!S.tut.beatHint && S.stats.splats >= 2) { S.tut.beatHint = true; hint('Press <b>SPACE</b> when the white ring <b>meets the green ring</b>. Off-beat dabs waste glue.', 4, 'beat'); } }
    if (q) { sfx.glue(q); glueSplat(wp, q === 2 ? 10 : 5); IS.brushT = 0.25; } else sfx.splat();
    S.ringPhase = 0; S.beamT = 0.18;
    S.tut.glued = true; clearHint('glue1');
    return;
  }
  // 3) anywhere else: dash
  dash();
}
function dash() {
  if (S.mode !== 'fight' || IS.dashCd > 0) return;
  IS.dash = 0.17; IS.dashCd = S.mods.dashCd; sfx.dash();
}
const glueBlobGeo = new THREE.IcosahedronGeometry(0.11, 0);
function addGlueBlob(p) {
  if (p.glueBlobs.length >= 6) return;
  const lines = p.crackLines.filter((c) => c.visible); const src = lines.length ? pick(lines) : pick(p.crackLines);
  const b = new THREE.Mesh(glueBlobGeo, glueMat); b.position.copy(src.position); b.scale.set(1.4, 0.7, 1.2); b.rotation.set(rng() * 3, rng() * 3, 0);
  p.g.add(b); p.glueBlobs.push(b);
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
  IS.dash -= dt; IS.dashCd -= dt; IS.jamT = Math.max(0, (IS.jamT || 0) - dt);
  const tvx = ix * sp, tvz = iz * sp;
  IS.vx = damp(IS.vx, tvx, 14, dt); IS.vz = damp(IS.vz, tvz, 14, dt);
  let mx = IS.vx, mz = IS.vz;
  if (IS.dash > 0) { const dl = Math.hypot(IS.vx, IS.vz) || 1; const dx = len > 0.1 ? ix : Math.cos(IS.face), dz = len > 0.1 ? iz : -Math.sin(IS.face); const n = Math.hypot(dx, dz) || 1; mx = (dx / n) * 15; mz = (dz / n) * 15; }
  const ox = IS.x, oz = IS.z;
  IS.x = clamp(IS.x + mx * dt, BOUNDS.x0, BOUNDS.x1); IS.z = clamp(IS.z + mz * dt, BOUNDS.z0, BOUNDS.z1);
  // never walk off the screen (narrow windows and phones see less of the room)
  if (!dirCam) { const [sx, sy] = scr(_v2.set(IS.x, 0.4, IS.z)); if (sx < 28 || sx > W() - 28 || sy > WH() - 14) { const [ux, uy] = scr(_v2.set(ox, 0.4, IS.z)); if (!(ux < 28 || ux > W() - 28 || uy > WH() - 14)) IS.x = ox; else { const [vx2, vy2] = scr(_v2.set(IS.x, 0.4, oz)); if (!(vx2 < 28 || vx2 > W() - 28 || vy2 > WH() - 14)) IS.z = oz; else { IS.x = ox; IS.z = oz; } } } }
  // don't walk through the King, the hero, the cauldron or the chest
  for (const [cx, cz, r] of [[KX, KZ, 1.05], [H.x, H.z, 0.6 * heroScale()], [CAUL.x, CAUL.z, 1.1], [CHEST.x, CHEST.z, 1.25]]) {
    const dx = IS.x - cx, dz = IS.z - cz, d = Math.hypot(dx, dz);
    if (d < r && d > 0.001) { IS.x = cx + (dx / d) * r; IS.z = cz + (dz / d) * r; }
  }
  if (Math.hypot(mx, mz) > 0.5) IS.face = Math.atan2(-mz, mx);
  if (S.mode !== 'fight') return;
  // refill glue
  if (Math.hypot(IS.x - CAUL.x, IS.z - CAUL.z) < 1.55 && S.glue < S.glueMax) {
    S.glue = Math.min(S.glueMax, S.glue + 75 * dt);
    if ((S.slurpT = (S.slurpT || 0) - dt) < 0) { S.slurpT = 0.3; sfx.slurp(); }
    clearHint('glue');
  }
  // spares from the chest
  const shattered = parts.filter((p) => p.state === 'shattered');
  if (shattered.length && Math.hypot(IS.x - CHEST.x, IS.z - CHEST.z) < 1.6) {
    while (shattered.length && S.carry.length < 2) {
      const p = shattered.shift(); setSpare(p, true); p.cracks = 0; p.g.visible = true; p.state = 'carried'; S.carry.push(p); sfx.catch();
      clearHint('chest');
      hint('Got a <b>' + SPARE_NAME[kind(p)].toLowerCase() + '</b>! Pop it in by the King: it turns his attack into <b>' + SPARE_FX[kind(p)].name + '</b>', 4, 'pop');
    }
  }
  // bonk sidekicks with a dash
  if (IS.dash > -0.05) {
    if (SQS.on && SQS.stunT <= 0 && Math.hypot(IS.x - SQS.x, IS.z - SQS.z) < 1.0) { SQS.stunT = S.learn.duck ? 5 : 8; SQS.ai = 'idle'; sfx.bonk(); S.stats.bonks++; say('squire', pick(LINES.squireBonk)); floatText('BONK!', new THREE.Vector3(SQS.x, 2, SQS.z), '#ffd23a', 44); clearHint('squire'); }
    if (BDS.on && BDS.stunT <= 0 && Math.hypot(IS.x - BDS.x, IS.z - BDS.z) < 1.0) { BDS.stunT = 10; BDS.verseT = 0; sfx.bonk(); S.stats.bonks++; say('bard', pick(LINES.bardBonk)); floatText('BONK!', new THREE.Vector3(BDS.x, 2.4, BDS.z), '#ffd23a', 44); clearHint('bard'); }
  }
  // the cape
  const looking = H.ai === 'look' || H.ai === 'look-tell';
  S.covering = looking && inCover();
  S.cape = damp(S.cape, S.covering ? 1 : 0, 12, dt);
  if (S.covering && !S.wasCovering) { sfx.cape(); if (rng() < 0.5) say('minion', pick(LINES.minionCover), 1.6); }
  S.wasCovering = S.covering;
  // glue ring timing
  S.ringTarget = nearKing() && !S.carry.length && (S.round >= 2 || S.endless) ? glueTarget() : null;
  if (S.ringTarget) { S.ringPhase += dt / (0.85 / (S.learn.offbeat ? 1.12 : 1)); if (S.ringPhase > 1.0) S.ringPhase = 0; }
  else S.ringPhase = 0;
  if (S.ringTarget && !S.tut.glued && !S.tut.glueHint) { S.tut.glueHint = true; hint('Cracks! Press <b>SPACE</b> when the white ring <b>closes on the green ring</b>', 8, 'glue1'); }
  if (S.glue < 20 && !S.tut.lowGlue) { S.tut.lowGlue = true; hint('Glue is low. Refill at the <b>green cauldron</b>', 4, 'glue'); }
}
function animateImp(dt) {
  const g = IM.imp; g.position.set(IS.x, 0, IS.z);
  g.rotation.y = damp(g.rotation.y, S.covering ? Math.atan2(-(H.x - IS.x) * 0 - 0, 1) + Math.atan2(-(H.z - IS.z), H.x - IS.x) : IS.face, 14, dt);
  const moving = Math.hypot(IS.vx, IS.vz) > 0.5;
  IS.walk += dt * (moving ? 16 : 3);
  IM.rig.position.y = moving ? Math.abs(Math.sin(IS.walk)) * 0.16 : Math.sin(IS.walk) * 0.03;
  IM.feet[0].position.x = 0.03 + (moving ? Math.sin(IS.walk) * 0.12 : 0); IM.feet[1].position.x = 0.03 - (moving ? Math.sin(IS.walk) * 0.12 : 0);
  IM.wings.forEach((w, i) => (w.rotation.y = Math.sin(S.rt * 18 + i * 3) * (IS.dash > 0 ? 0.9 : 0.3)));
  IM.rig.rotation.z = IS.dash > 0 ? -0.5 : damp(IM.rig.rotation.z, moving ? -0.15 : 0, 10, dt);
  IS.brushT = Math.max(0, (IS.brushT || 0) - dt);
  IM.brush.rotation.z = -0.5 + (IS.brushT > 0 ? -1.4 * Math.sin(IS.brushT * 25) : 0);
  IM.capeG.visible = S.cape > 0.03; IM.capeG.scale.set(1, Math.max(0.01, S.cape), Math.max(0.01, S.cape));
  IM.ring.material.color.setHex(S.ringTarget ? 0x7dff6a : S.carry.length ? 0xffd23a : 0x7dff6a);
  IM.ring.material.opacity = nearKing() && (S.ringTarget || S.carry.length) ? 0.95 : 0.5;
  // carried bones bob above the imp's head
  S.carry.forEach((p, i) => {
    if (p.g.parent !== scene) scene.add(p.g);
    p.g.visible = true;
    p.g.position.set(IS.x, 1.5 + i * 0.7 + Math.sin(S.rt * 6 + i) * 0.06, IS.z);
    p.g.rotation.set(0, S.rt * 2, Math.PI / 2 + Math.sin(S.rt * 4) * 0.2);
    p.g.scale.setScalar(0.62);
  });
}

// ---------- squire & bard ----------
function updateSidekicks(dt) {
  SQS.stunT = Math.max(0, SQS.stunT - dt); BDS.stunT = Math.max(0, BDS.stunT - dt); BDS.verseT = Math.max(0, BDS.verseT - dt);
  if (S.mode !== 'fight' || H.ai === 'enter') return;
  if (SQS.on && SQS.stunT <= 0) {
    SQS.t -= dt;
    if (SQS.ai === 'idle' && SQS.t <= 0) {
      const at = attachedParts(); const worst = missingParts()[0] || (at.length ? at.reduce((a, b) => (b.cracks > a.cracks ? b : a)) : null);
      if (worst && (worst.state !== 'on' || worst.cracks >= 1)) {
        SQS.ai = 'point'; SQS.t = 1.2; SQS.target = worst;
        say('squire', pick(LINES.squirePoint).replace('{B}', kind(worst).toUpperCase()), 1.8);
        if (!S.tut.squireHint) { S.tut.squireHint = true; hint('The <b>squire</b> points out cracks! <b>Dash into him</b> (SHIFT, or SPACE away from the King) to bonk him', 6, 'squire', true); }
      } else SQS.t = 2;
    } else if (SQS.ai === 'point' && SQS.t <= 0) { SQS.ai = 'idle'; SQS.t = rand(7, 10); if (!startLook(true)) H.lookT = Math.min(H.lookT, 0.6); }
  }
  if (BDS.on && BDS.stunT <= 0) {
    BDS.t -= dt;
    if (BDS.t <= 0 && BDS.verseT <= 0) {
      BDS.verseT = 4; BDS.t = rand(9, 12);
      say('bard', pick(LINES.bardVerse), 3.8);
      if (!S.tut.bardHint) { S.tut.bardHint = true; hint('While the <b>bard</b> sings, suspicion rises <b>twice as fast</b>. Dash into him!', 6, 'bard', true); }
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
  S.snap = { round: S.round, mods: Object.assign({}, S.mods), glueMax: S.glueMax, glue: S.glue, spares: S.spares, cardCount: Object.assign({}, S.cardCount), learn: Object.assign({}, S.learn), stats: Object.assign({}, S.stats), sus: S.sus, endless: S.endless, parts: parts.map((p) => ({ cracks: p.cracks, spare: p.spare, state: p.state })) };
}
function retryRound() {
  const s = S.snap; if (!s) { startRun(S.diff.key); return; }
  S.round = s.round; S.mods = Object.assign({}, s.mods); S.glueMax = s.glueMax; S.glue = s.glue; S.spares = s.spares; S.cardCount = Object.assign({}, s.cardCount); S.learn = Object.assign({}, s.learn);
  S.stats = Object.assign({}, s.stats); S.sus = s.sus; S.endless = s.endless; S.loseReason = '';
  for (const f of flyers) f.marker.visible = false; flyers.length = 0;
  parts.forEach((p, i) => { attachPart(p, true); clearGlue(p); setSpare(p, s.parts[i].spare); p.cracks = s.parts[i].cracks; if (s.parts[i].state !== 'on') p.state = s.parts[i].state; });
  S.retries = (S.retries || 0) + 1;
  // losing the same round again: the Royal Infirmary slips you a spare and the hero comes back a little weaker
  S.lossStreak = Math.min(5, (S.lossStreak || 0) + 1); S.spares += S.lossStreak;
  closeOverlay(); clearHint(); musicStart(); setupRound(true);
}
function setupRound(retry) {
  S.r1Hold = 0; S.r1HoldAt = 0; S.r1HoldMsg = 0; S.r1Late = 0; S.r1Gift = 0; S.bashed = [];
  if (!retry) snapRound();
  clearTalk();
  timers.length = 0; clearHint(); S.stats0 = Object.assign({}, S.stats); S.roundAt = S.rt; setMood(S.round);
  const d = H.def = roundDef(S.round);
  if (!retry) S.lossStreak = 0;
  H.hpMax = H.hp = Math.round(d.hp * S.diff.hp * (1 - 0.1 * (S.lossStreak || 0)));
  H.x = 9.4; H.z = 0.2; H.y = 0; H.vy = 0; H.ai = 'enter'; H.t = 0; H.power = null; H.stunT = 0; H.lastStunAt = -99; H.lookN = 0; H.n = 0; H.flash = 0; H.burn = 0;
  HE.rig.rotation.set(0, 0, 0);
  chooseCover();
  KS.ai = 'wait'; KS.attack = null; KS.n = 0; KS.forceSnap = false; KS.queued = null;
  SQS.on = !!d.squire; SQS.stunT = 0; SQS.ai = 'idle'; SQS.t = rand(6, 8);
  BDS.on = !!d.bard; BDS.stunT = 0; BDS.verseT = 0; BDS.t = rand(6, 8);
  for (const f of flyers) { f.marker.visible = false; if (f.p.state === 'flying') { f.p.state = 'shattered'; f.p.g.visible = false; } } flyers.length = 0;
  // between rounds the Royal Infirmary puts him back together
  for (const p of parts) { if (p.state !== 'on') { attachPart(p, true); p.cracks = 0; } else p.cracks = Math.max(0, p.cracks - 1); }
  S.carry = []; IS.x = KX - 1.8; IS.z = 1.9; IS.vx = IS.vz = 0;
  if (S.mods.nap) S.glue = S.glueMax; else S.glue = Math.max(S.glue, S.glueMax * 0.65);
  S.sus = Math.min(12, Math.max(0, S.sus * 0.15));
  const noSpare = S.spares < 1 && S.round > 1; if (noSpare) S.spares = 1;
  S.mode = 'fight'; S.modeT = 0; S.roundStartT = S.t;
  $('heroName').innerHTML = S.heroNameHtml = '<span class="rw">ROUND </span><span class="rs">R</span>' + S.round + ' · <span class="hn">SIR </span>BRANNOC ' + d.title.toUpperCase();
  later(2.1, () => say('hero', (S.startAt > 1 && /^Five times/.test(d.intro)) ? "I'm BACK. I've been doing push-ups." : d.intro, 3.2));
  later(3.5, () => say('king', d.king, 3));
  if (S.round === 3) later(4.2, () => say('squire', 'Hello! I am Tobias! I notice things!', 2.6));
  if (S.round === 5) later(4.2, () => say('bard', '♪ A ballad for the brave! ♪', 2.6));
  if (S.round > 1) clearHint();
  if (!retry && S.lastLearn) S.lastLearn = null;
  if (noSpare) later(11.5, () => hint('The Royal Infirmary found you <b>one spare bone</b>. Catch everything!', 4, 'spare1'));
  { const nw = S.endless ? '' : ({ 1: 'NEW: catch his falling bones', 2: 'NEW: glue on the beat, and hide him when the hero LOOKS', 3: 'NEW: a squire who spots cracks. Dash into him!' })[S.round]; banner('ROUND ' + S.round, 'Sir Brannoc ' + d.title + (nw ? '<br><b>' + nw + '</b>' : '')); }
  updateTray(true);
}
function startRun(diffKey, startAt = 1) {
  S.diff = DIFFS[diffKey] || DIFFS.normal; S.startAt = startAt;
  rng = mulberry32(+(params.get('seed') || ((Date.now() % 1e9) | 0)));
  resetRun();
  S.tutRun = S.firstRun;
  S.tut = S.firstRun ? {} : { whisperHint: true, whispered: 1, glueHint: true, glued: true, catchHint: true, caught: true, lookHint: true, firstSnap: true, forced: true, popped: true, lowGlue: true, shatter: false, spareHint: false };
  if (startAt > 1) {
    // practice start: skip the lessons and take one random gift per round skipped
    S.tut = { whisperHint: true, whispered: 1, glueHint: true, glued: true, catchHint: true, caught: true, lookHint: true, firstSnap: true, forced: true, popped: true, lowGlue: true, shatter: false, spareHint: false, selfHint: true };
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
const LEARN_SHORT = { guard: () => 'his shield blocks half of ' + (ATTACKS.find((a) => a.key === S.learn.guard) || { name: 'it' }).name + '. Mix your whispers!', soon: () => 'he looks again sooner.', peek: () => 'he peeks twice after a blocked look.', far: () => 'he hits harder and bones fly farther.', offbeat: () => 'he hums off-beat: the glue beat is faster.', duck: () => 'his squire ducks faster.' };
const WHY_TXT = { look: 'he SEES cracks or a missing bone!', passive: 'cracks showing', snap: 'a bone snapped!', shatter: 'a bone shattered!', splat: 'off-beat glue' };
function heroLearns() {
  const s = S.stats, z = S.stats0 || {}; const d = (k) => (s[k] || 0) - (z[k] || 0);
  const top = ATTACKS.map((a) => [a, d('w_' + a.key)]).sort((x, y) => y[1] - x[1])[0];
  // the shield follows your habit: mix your whispers and he drops it
  let dropped = false; if (S.learn.guard && (top[0].key !== S.learn.guard || top[1] < 5)) { S.learn.guard = null; dropped = true; }
  const opts = [
    ['guard', top[1], 5, (n) => 'you whispered ' + top[0].name + ' ' + n + ' times, so now his shield blocks half of it. Mix it up!', top[0].key],
    ['soon', d('pops'), 2, (n) => 'you popped ' + n + (n === 1 ? ' bone' : ' bones') + ' back in, so now he looks again sooner.'],
    ['peek', d('blocks'), 1, (n) => 'your cape blocked his look ' + (n === 1 ? 'once' : n + ' times') + ', so now he peeks twice.'],
    ['far', d('catches'), 1, (n) => 'bones vanished in mid-air ' + (n === 1 ? 'once' : n + ' times') + '. He blames the wind, so now he swings harder and they fly farther.'],
    ['offbeat', d('perfects'), 2, (n) => 'you landed ' + n + ' perfect glue dabs, so now he hums off-beat and the glue beat is faster.'],
    ['duck', d('bonks'), 1, (n) => 'you bonked his friends ' + n + ' times, so now his squire ducks faster.'],
  ].filter((o) => !S.learn[o[0]] && o[1] >= o[2]).sort((a, b) => b[1] / b[2] - a[1] / a[2]);
  if (!opts.length && dropped) return 'nothing. You mixed your whispers, so he dropped his shield trick.';
  if (!opts.length) return pick(['nothing he can use. He wrote it all down anyway.', 'nothing new. He blames his helmet.', 'nothing. He is very annoyed about it.']);
  S.learn[opts[0][0]] = opts[0][4] || true; S.lastLearn = opts[0][0]; return opts[0][3](opts[0][1]);
}
function winRound() {
  if (S.mode !== 'fight') return;
  if (S.r1HoldMsg && S.heroNameHtml) $('heroName').innerHTML = S.heroNameHtml;
  clearHint(); clearTalk(); S.mode = 'won'; S.modeT = 0; H.ai = 'flee'; H.vy = 10; H.power = null;
  sfx.win(); flash(0.35, '#ffd23a'); banner('ROUND WON!', parts.some((p) => p.state !== 'on') ? 'He ran before he could count the bones.' : pick(['The hero flees!', 'He suspects nothing!', 'Still in one piece!']));
  later(1.5, () => say('hero', pick(LINES.heroFlee), 2.0));
  later(2.1, () => say('king', pick(LINES.kingWin), 2.4));
  // bones still in the air when the hero flees: the Royal Infirmary collects them (no spare used)
  for (const f of flyers) { f.marker.visible = false; f.p.state = 'shattered'; f.p.g.visible = false; } flyers.length = 0;
  const rt = Math.round(S.t - (S.roundStartT || S.t));
  (S.hist = S.hist || []).push({ r: S.round, sus: Math.round(S.sus), spares: S.spares });
  S.learned = heroLearns();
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
  later(2.2, showLose);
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
  if (!titleSel) titleSel = (bestFor('easy') >= 8 || bestFor('normal') || bestFor('hard')) ? 'normal' : 'easy';
  const dcard = (k) => { const d = DIFFS[k]; const b = bestFor(k); return '<div class="diff ' + (k === titleSel ? 'sel' : '') + '" data-k="' + k + '"><div class="n">' + d.name + '</div><div class="t">' + d.blurb + '</div>' + (b ? '<div class="best">Best: ' + b + (b === 1 ? ' round won' : ' rounds won') + (b >= 8 ? ' ★' : '') + '</div>' : '') + '</div>'; };
  ov.innerHTML = '<div class="card0"><h1>THE DEMON KING<br>HAS BRITTLE BONES</h1>' +
    '<p>He is 900 years old. He insists on fighting the hero <i>himself</i>.<br>You are his imp. Keep him in one piece, and never let the hero notice.</p>' +
    '<div class="diffs">' + ['easy', 'normal', 'hard'].map(dcard).join('') + '</div>' +
    (IS_TOUCH ? '<p class="keys">stick: run · cards: whisper his attack · GLUE/POP button: glue and pop · DASH</p>' : '<p class="keys"><b>WASD</b> run · <b>1 2 3</b> whisper his attack · <b>SPACE</b> glue and pop · <b>SHIFT</b> dash</p>') +
    '<div class="starts"><span>START AT</span>' + [[1, 'Round 1'], [3, 'Round 3 · squire'], [5, 'Round 5 · bard'], [7, 'Round 7 · mirror']].map(([r, t]) => '<span class="st' + (r === titleRound ? ' sel' : '') + '" data-r="' + r + '">' + t + '</span>').join('') + '</div>' +
    (IS_TOUCH ? '<div class="go gobtn">TAP HERE TO START</div></div>' : '<div class="go">PRESS SPACE (OR CLICK HERE) TO SERVE YOUR LIEGE</div><p class="sub">mouse: hold left to run, right-click = SPACE · M mute · P pause</p></div>');
  ov.querySelectorAll('.diff').forEach((el) => (el.onclick = () => { audioInit(); if (titleSel === el.dataset.k) { startRun(titleSel, titleRound); return; } titleSel = el.dataset.k; showTitle(); }));
  const go = ov.querySelector('.go'); if (go) go.onclick = (e) => { e.stopPropagation(); audioInit(); startRun(titleSel || 'easy', titleRound); };
  // a click anywhere on the title that is not a choice starts the run
  ov.onclick = (e) => { if (S.mode !== 'title' || e.target.closest('.diff, .st, .go, button, a, input')) return; audioInit(); startRun(titleSel || 'easy', titleRound); };
  ov.querySelectorAll('.st').forEach((el) => (el.onclick = () => { titleRound = +el.dataset.r; showTitle(); }));
}
let offered = [];
function showCards() {
  document.querySelectorAll('.banner,.float').forEach((e) => e.remove());
  S.mode = 'cards'; musicStop(); ovShownAt = S.rt;
  const pool = CARDS.filter((c) => !c.max || (S.cardCount[c.id] || 0) < c.max);
  offered = [];
  while (offered.length < 3 && pool.length) offered.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  const next = roundDef(S.round + 1);
  ov.innerHTML = '<div class="card0"><h2>ROUND ' + S.round + ' WON!</h2><p>He will be back: <b>Sir Brannoc ' + next.title + '</b>.<br>The Royal Infirmary put him back together and eased every crack.<br>' + (S.learned ? '<span class="learn"><b>He learned:</b> ' + S.learned + '</span><br>' : '') + 'Pick one gift (<span class="k">1</span><span class="k">2</span><span class="k">3</span>, <span class="k">←</span><span class="k">→</span> + <span class="k">SPACE</span>, or click)</p><div class="cards">' +
    offered.map((c, i) => '<div class="c" data-i="' + i + '"><div class="i" style="background:' + c.c + ';color:' + (/^#(f|e|d)/i.test(c.c) ? '#2a1240' : '#fff') + '">' + (ICON_SVG[c.id] ? '<svg viewBox="0 0 24 24" width="58%" height="58%">' + ICON_SVG[c.id] + '</svg>' : c.icon) + '</div><div class="n">' + (i + 1) + '. ' + c.n + '</div><div class="t">' + c.t + '</div></div>').join('') + '</div></div>';
  S.giftSel = 0; markGift();
  ov.querySelectorAll('.c').forEach((el) => (el.onclick = () => { if (downAt <= ovShownAt) return; const w = 0.9 - (S.rt - ovShownAt); if (w <= 0) chooseCard(+el.dataset.i); else setTimeout(() => { if (S.mode === 'cards') chooseCard(+el.dataset.i); }, w * 1000 + 30); }));
}
function applyCard(c) {
  S.cardCount[c.id] = (S.cardCount[c.id] || 0) + 1;
  const m = S.mods;
  switch (c.id) {
    case 'calcium': m.maxC += 1; break;
    case 'glue': m.glueFix *= 1.5; S.glueMax *= 1.3; S.glue = S.glueMax; break;
    case 'femur': S.spares += 2; break;
    case 'cape': m.capeR *= 1.4; break;
    case 'sneakers': m.speed *= 1.2; m.dashCd *= 0.7; break;
    case 'magnet': m.magnet *= 2; break;
    case 'molasses': m.fall *= 0.8; break;
    case 'pep': m.kingDmg *= 1.35; m.kingCrack *= 1.15; break;
    case 'ears': m.earT *= 2; break;
    case 'marrow': for (const p of parts) p.cracks = 0; S.sus = 0; break;
    case 'nap': m.nap = true; S.glueMax *= 1.2; S.glue = S.glueMax; break;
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
  return '<div class="stats"><div>Rounds won</div><div>' + Math.max(0, (S.mode === 'lose' ? S.round - 1 : S.round) - ((S.startAt || 1) - 1)) + '</div><div>Bones caught mid-air</div><div>' + st.catches + '</div><div>Perfect glue dabs</div><div>' + st.perfects + '</div><div>Bones popped back in</div><div>' + st.pops + '</div><div>Hero looks blocked</div><div>' + st.blocks + '</div><div>Sidekicks bonked</div><div>' + st.bonks + '</div><div>Bones shattered</div><div>' + st.shatters + '</div><div>Time</div><div>' + mins + ':' + String(secs).padStart(2, '0') + '</div></div>';
}
let ovShownAt = 0;
let downAt = -99; addEventListener('pointerdown', () => { downAt = S.rt; }, true);
const ovReady = () => S.rt - ovShownAt > 1.2;
const ovClick = () => ovReady() && downAt > ovShownAt;
function loseTip() {
  const t = S.loseReason === 'sus' && S.round <= 1 && !S.endless ? 'catch every falling bone at the <b>red X</b> and pop it straight back in: a missing bone makes him suspicious, faster the longer it is gone.' : S.loseReason === 'sus' ? (S.stats.blocks < 1 ? 'when a <b>?</b> pops up over the hero he is about to <b>LOOK</b>: run into the <b>gold circle</b> so your cape hides the King.' : 'glue cracks as soon as they show (SPACE as the white ring closes on the green one) and pop missing bones back fast: cracks and gaps make him suspicious.') : 'a falling bone lands on the <b>red X</b>: stand on it to catch it, then press <b>SPACE</b> next to the King to pop it back in.';
  return IS_TOUCH ? t.replace(/press <b>SPACE<\/b>/g, 'tap <b>GLUE/POP</b>').replace('(SPACE as', '(GLUE/POP as') : t;
}
function showLose() {
  document.querySelectorAll('.banner,.float').forEach((e) => e.remove());
  musicStop(); ovShownAt = S.rt;
  const why = S.loseReason === 'sus' ? (S.round === 1 && !S.endless ? 'Sir Brannoc noticed the King has bones missing.' : 'Sir Brannoc noticed the King is held together with glue.') : 'A bone shattered and the chest had no spare left to replace it.';
  ov.innerHTML = '<div class="card0"><h1>' + (S.loseReason === 'sus' ? 'THE HERO NOTICED.' : 'OUT OF BONES.') + '</h1><p>' + why + '<br>Round ' + S.round + ': Sir Brannoc ' + H.def.title + '.</p><p class="tip"><b>Next time:</b> ' + loseTip() + '</p>' + statsHtml() +
    '<div><span class="btn" id="bRetry">R · RETRY ROUND ' + S.round + '</span> <span class="btn alt" id="bNew">N · NEW RUN</span> <span class="btn alt" id="bMenu">ESC · MENU</span></div>' + (S.round > 1 ? '<p class="sub">Retry keeps your gifts, adds spare bones and sends a weaker, less watchful hero (more each time you lose in a row).</p>' : S.diff.key === 'normal' || S.diff.key === 'hard' ? '<p class="sub">First time? APPRENTICE (menu) gives you 5 spare bones and slower falls.</p>' : '') + '</div>';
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
  if (paused) { ov.innerHTML = '<div class="card0"><h1>PAUSED</h1><p>The King is having a little sit-down.</p><div><span class="btn" id="bRes">P / ESC · RESUME</span> <span class="btn alt" id="bMenu">MENU</span></div></div>'; $('bRes').onclick = togglePause; $('bMenu').onclick = () => { paused = false; showTitle(); }; }
  else closeOverlay();
}

// ---------- whisper tray ----------
let trayKey = '';
function kingPatience() { return S.round === 1 && !S.tut.whispered ? 10 : (S.round === 1 ? 6 : 4.5); }
function selfIn() { const p = kingPatience(); return p > 1e8 ? 0 : Math.max(0, Math.ceil(p - KS.chooseT)); }
function updateTray(force) {
  const tray = $('tray');
  const show = S.mode === 'fight' && H.ai !== 'enter' && KS.ai !== 'wait';
  const state = show ? ATTACKS.map((a) => {
    const av = attackAvailable(a);
    const bones = a.key === 'roar' ? [PART.head] : a.key === 'swing' ? [PART.armR.state === 'on' ? PART.armR : PART.armL] : [PART.legR, PART.legL];
    const c = Math.max(...bones.map((p) => (p.state === 'on' ? p.cracks : 99)));
    return (av ? 1 : 0) + ':' + Math.floor(Math.min(c, 9)) + ':' + (KS.attack === a ? 1 : 0) + (KS.queued != null && ATTACKS[KS.queued] === a ? 'q' : '') + (S.learn.guard === a.key ? 'g' : '');
  }).join('|') + '|' + parts.map((p) => (p.spare ? 1 : 0)).join('') + KS.ai + (KS.ai === 'choose' && KS.chooseT > 1.2 ? 'w' : '') + S.mods.maxC : 'hide';
  // the countdown line changes every second without rebuilding the cards under your thumb
  const si0 = show && KS.ai === 'choose' && KS.chooseT > 1.2 ? selfIn() : 0;
  let sc = tray.querySelector('.selfc');
  const scOn = si0 > 0 && si0 <= 3;
  if (sc) { sc.style.display = scOn ? '' : 'none'; if (scOn) sc.textContent = 'Whisper, or he picks himself in ' + si0 + '...'; }
  document.body.classList.toggle('selfc', !!(sc && scOn));
  if (state === trayKey && !force) return;
  trayKey = state;
  if (!show) { tray.innerHTML = ''; document.body.classList.remove('selfc'); return; }
  tray.className = KS.ai === 'choose' ? (KS.chooseT > 1.2 ? 'waiting' : '') : 'dim';
  const si = KS.ai === 'choose' && KS.chooseT > 1.2 ? selfIn() : 0;
  tray.innerHTML = '<div class="selfc"' + (si > 0 && si <= 3 ? '' : ' style="display:none"') + '>Whisper, or he picks himself in ' + si + '...</div><div class="tl">WHISPER</div>' + ATTACKS.map((a, i) => {
    const av = attackAvailable(a);
    const bones = a.key === 'roar' ? [PART.head] : a.key === 'swing' ? [PART.armR.state === 'on' ? PART.armR : PART.armL] : [PART.legR, PART.legL];
    const c = Math.max(...bones.map((p) => (p.state === 'on' ? p.cracks : 0)));
    const maxC = S.mods.maxC; const fill = Math.floor(c + 0.0001);
    let pips = ''; for (let j = 0; j < maxC; j++) pips += '<i class="' + (j < fill ? (fill >= maxC - 1 ? 'red' : 'on') : '') + '"></i>';
    const risky = av && fill >= maxC - 1;
    const sx = av ? spareOf(a) : null;
    return '<div class="wcard ' + (av ? '' : 'off ') + (risky ? 'risky ' : '') + (sx ? 'spare ' : '') + (KS.attack === a || (KS.queued != null && ATTACKS[KS.queued] === a) ? 'chosen' : '') + '" data-i="' + i + '"><div class="k">' + a.label + '</div><div class="n">' + (sx ? SPARE_FX[sx].name : a.name) + '</div><div class="d">' + (av ? (S.learn.guard === a.key ? Math.round(a.dmg * (sx ? SPARE_FX[sx].dmg : 1) * 0.5) + ' dmg · he shields it!' : sx ? Math.round(a.dmg * SPARE_FX[sx].dmg) + ' dmg · ' + SPARE_FX[sx].desc : a.dmg + ' dmg · ' + a.desc) : 'NO ' + a.bone + '!') + '</div><div class="pips">' + a.bone + ' ' + pips + '</div></div>';
  }).join('');
  document.body.classList.toggle('selfc', si > 0 && si <= 3);
  tray.querySelectorAll('.wcard').forEach((el) => (el.onpointerdown = (e) => { e.preventDefault(); audioInit(); whisper(+el.dataset.i); }));
}

// ---------- HUD ----------
let hintRect = null;
function updateHud() {
  if (S.mode === 'fight') { const early = S.round === 1 && S.rt - (S.roundAt || 0) < 10; chest.sign.visible = early || parts.some((p) => p.state === 'shattered'); cauldron.sign.visible = (S.round >= 2 || S.endless) && ((S.round === 2 && S.rt - (S.roundAt || 0) < 10) || S.glue < 40); } else { chest.sign.visible = cauldron.sign.visible = S.mode === 'title'; }
  // the hint never hides what you need to see: it fades when the gold circle, a landing X or the imp is under it
  const hEl = $('hint');
  // a hint that is no longer true goes away
  if (hEl.style.display === 'block' && S.mode === 'fight' && ((hintKey === 'glue' && S.glue >= 40) || (hintKey === 'chest' && (flyers.length || !parts.some((p) => p.state === 'shattered'))) || (hintKey === 'pop' && !S.carry.length && !parts.some((p) => p.state !== 'on')))) clearHint();
  if (hEl.style.display === 'block') {
    if (!hEl.classList.contains('top')) hintRect = hEl.getBoundingClientRect();
    const r = hintRect || hEl.getBoundingClientRect(); const pts = [];
    if (H.ai === 'look-tell' || H.ai === 'look') pts.push(H.cover);
    for (const f of flyers) pts.push(f.land);
    pts.push(new THREE.Vector3(IS.x, 0.4, IS.z));
    if (S.glue < 40) pts.push(new THREE.Vector3(CAUL.x, 0.8, CAUL.z));
    hEl.classList.toggle('top', pts.some((v) => { const [x, y] = scr(v); return x > r.left - 20 && x < r.right + 20 && y > r.top - 20 && y < r.bottom + 20; }));
    // a bottom hint sits above the whisper cards, never on them
    if (!hEl.classList.contains('top')) { const tr = $('tray').getBoundingClientRect(); hEl.style.bottom = ''; const hr = hEl.getBoundingClientRect(); if (tr.height && hr.bottom > tr.top - 6) hEl.style.bottom = (WH() - tr.top + 10) + 'px'; } else hEl.style.bottom = '';
    // and it fades while the glue ring is under it
    { const rg = $('ring'); let g = false; if (rg.style.display === 'block') { const a = hEl.getBoundingClientRect(), b = rg.getBoundingClientRect(); g = a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top; } hEl.classList.toggle('ghost', g); }
  }
  $('heroHp').style.width = clamp(H.hp / H.hpMax, 0, 1) * 100 + '%';
  $('sus').style.width = S.sus + '%';
  $('susPanel').classList.toggle('hot', S.sus > 70);
  { let best = null; for (const [k, o] of Object.entries(S.why || {})) if (S.rt - o.t < 1.2 && o.v > 0.8 && (!best || o.v > best[1])) best = [k, o.v]; const sw = $('susWhy'); const txt = best && S.mode === 'fight' ? '▲ ' + (WHY_TXT[best[0]] || best[0]) : ''; if (sw.textContent !== txt) sw.textContent = txt; }
  $('glue').style.width = clamp(S.glue / S.glueMax, 0, 1) * 100 + '%';
  $('gluePanel').classList.toggle('empty', S.glue < 10);
  $('gluePanel').classList.toggle('r1', S.round === 1 && !S.endless);
  if (S.mode === 'fight' && S.glue < 9 && S.ringTarget && S.rt - (S.glueHintAt || -99) > 20) { S.glueHintAt = S.rt; hint('Out of glue! Refill at the <b>green cauldron</b>', 3, 'glue', true); }
  let sp = ''; for (let i = 0; i < Math.min(S.spares, 4); i++) sp += '<i class="bn"></i>'; if (S.spares > 4) sp += ' +' + (S.spares - 4);
  if (!S.spares) sp = '<b>NONE LEFT</b>';
  { const ch = parts.filter((p) => p.state === 'shattered').length; if (ch) sp += ' <b class="inchest">· ' + ch + ' TO FETCH</b>'; }
  $('spares').innerHTML = sp;
  updateTray();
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
  // hero marks
  const hm = markEl('hero');
  if (S.mode === 'fight' && (H.ai === 'look-tell' || H.ai === 'look')) { hm.className = 'mark look'; hm.textContent = H.ai === 'look' ? '!' : '?'; hm.style.fontSize = '58px'; placeEl(hm, new THREE.Vector3(H.x + 0.9, 2.9 * heroScale(), H.z)); }
  else if (S.mode === 'fight' && H.ai === 'stun') { hm.className = 'mark'; hm.style.fontSize = '30px'; hm.textContent = '✦ ✧ ✦'; placeEl(hm, new THREE.Vector3(H.x, 3.0 * heroScale(), H.z)); }
  else hm.style.display = 'none';
  // power-strike tag
  const pt = markEl('power', 'tag');
  if (S.mode === 'fight' && H.power && H.ai === 'windup' && H.power.state === 'on') { pt.className = 'tag'; pt.style.color = '#ff5a5a'; pt.style.fontSize = '18px'; pt.textContent = 'POWER STRIKE!'; placeEl(pt, partMid(H.power).add(new THREE.Vector3(0, 0.6, 0))); }
  else pt.style.display = 'none';
  // catch tags over landing markers
  for (let i = 0; i < 3; i++) {
    const t = markEl('catch' + i, 'tag'); const f = flyers[i];
    if (f && S.mode === 'fight') { t.className = 'tag'; t.style.fontSize = '18px'; t.textContent = 'CATCH ' + kind(f.p).toUpperCase() + '!'; const nearProp = Math.hypot(f.land.x - CAUL.x, f.land.z - CAUL.z) < 2.2 || Math.hypot(f.land.x - CHEST.x, f.land.z - CHEST.z) < 2.2; const stack = flyers.slice(0, i).filter((o) => Math.hypot(o.land.x - f.land.x, o.land.z - f.land.z) < 1.6).length; placeEl(t, f.land.clone().add(new THREE.Vector3(0, (nearProp ? 2.6 : 0.5) + stack * 0.9, 0))); }
    else t.style.display = 'none';
  }
  // carry tag
  const ct = markEl('carry', 'tag');
  if (S.mode === 'fight' && S.carry.length && !nearKing() && !(hintKey === 'pop' && $('hint').style.display === 'block')) { ct.className = 'tag'; ct.style.color = '#ffd23a'; ct.style.fontSize = '15px'; ct.textContent = 'bring it to the King'; placeEl(ct, new THREE.Vector3(IS.x, 2.4 + S.carry.length * 0.6, IS.z)); }
  else if (S.mode === 'fight' && S.carry.length && nearKing()) { ct.className = 'tag'; ct.style.color = '#7dff6a'; ct.style.fontSize = '18px'; ct.textContent = 'SPACE: POP IT IN!'; placeEl(ct, new THREE.Vector3(IS.x, 2.4 + S.carry.length * 0.6, IS.z)); }
  else ct.style.display = 'none';
  // glue ring
  const ring = $('ring');
  if (S.mode === 'fight' && S.ringTarget && S.glue >= 8) {
    ring.style.display = 'block'; placeEl(ring, partMid(S.ringTarget));
    // beside the cracked bone, not on top of it, so you can see what you are gluing
    { const rw = ring.offsetWidth || 120; ring.style.left = Math.min(W() - rw / 2 - 8, parseFloat(ring.style.left) + rw * 0.75) + 'px'; }
    const s = 1.25 - S.ringPhase * (0.85 / 0.82);
    const c = ring.querySelector('.closing'); c.style.transform = 'scale(' + Math.max(0.15, s) + ')';
    const near = Math.abs(S.ringPhase - 0.82) < 0.07; c.style.borderColor = near ? '#7dff6a' : '#fff';
  } else ring.style.display = 'none';
  // world labels never pile up: a lower-priority label that would overlap a catch marker, the ring, the hero's ? or a floating word is left out
  {
    const rr = (el) => (el && el.style.display !== 'none' && el.offsetParent !== null ? el.getBoundingClientRect() : null);
    const keep = [];
    for (const el of [marks.catch0, marks.catch1, marks.catch2, marks.hero, ring]) { const r = rr(el); if (r && r.width) keep.push(r); }
    for (const f of floatsLive) { const r = f.el.getBoundingClientRect(); if (r.width) keep.push(r); }
    for (const id of ['power', 'hide', 'carry']) { const el = marks[id]; const r = rr(el); if (!r || !r.width) continue; if (keep.some((k) => r.left < k.right + 4 && r.right > k.left - 4 && r.top < k.bottom + 2 && r.bottom > k.top - 2)) el.style.display = 'none'; else keep.push(r); }
  }
  if (hintPending && S.rt - hintShownAt >= 1.8) { const hp = hintPending; hintPending = null; hintKey = ''; hint(hp[0], hp[1], hp[2], hp[3]); }
  if (hintKey && S.rt > hintUntil) clearHint();
}

// ---------- world visuals ----------
function animateWorld(dt) {
  for (const t of arena.torches) { const f = 0.8 + 0.2 * Math.sin(S.rt * 13 + t.ph) + 0.1 * Math.sin(S.rt * 31 + t.ph); t.pl.intensity = 7 * f; t.f.scale.set(1, f, 1); }
  for (const b of cauldron.bub) { b.userData.ph += dt * 0.8; const p = b.userData.ph % 1; b.position.set(b.userData.x, 1.03 + p * 0.25, b.userData.z); b.scale.setScalar(1 - p); }
  cauldron.fire.scale.y = 0.8 + 0.3 * Math.sin(S.rt * 17);
  const gl = clamp(S.glue / S.glueMax, 0, 1);
  // cover circle and gaze
  const fighting = S.mode === 'fight' && H.ai !== 'enter';
  const looking = fighting && (H.ai === 'look' || H.ai === 'look-tell');
  coverRing.visible = coverFill.visible = fighting && (S.round >= 2 || S.endless);
  { const ht = markEl('hide', 'tag'); if (looking && !S.covering) { ht.className = 'tag'; ht.style.color = '#ffd23a'; ht.style.fontSize = '18px'; ht.textContent = 'HIDE HERE'; placeEl(ht, new THREE.Vector3(H.cover.x, 0.5, H.cover.z)); } else ht.style.display = 'none'; }
  coverRing.position.set(H.cover.x, 0.04, H.cover.z); coverFill.position.set(H.cover.x, 0.035, H.cover.z);
  const cr = S.mods.capeR || 1; coverRing.scale.setScalar(cr * (looking ? 1.05 + 0.12 * Math.sin(S.rt * 14) : 1)); coverFill.scale.setScalar(cr);
  coverRing.material.opacity = looking ? 0.95 : 0.28; coverFill.material.opacity = looking ? (S.covering ? 0.45 : 0.25) : 0.08;
  if (looking) {
    const eye = new THREE.Vector3(H.x - 0.3, 2.35 * heroScale(), H.z);
    const end = S.covering ? new THREE.Vector3(IS.x, 1.2, IS.z) : new THREE.Vector3(KX, 2.6, KZ);
    const dir = new THREE.Vector3().subVectors(eye, end); const len = dir.length(); dir.normalize();
    gaze.position.copy(end).addScaledVector(dir, len / 2); gaze.scale.set(S.covering ? 0.8 : 1.2, len, S.covering ? 0.8 : 1.2);
    gaze.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    gazeMat.opacity = H.ai === 'look' ? 0.22 + 0.06 * Math.sin(S.rt * 20) : 0.07 + 0.05 * Math.sin(S.rt * 30);
    gazeMat.color.setHex(S.covering ? 0xaaaaaa : 0xfff36a);
  } else gazeMat.opacity = 0;
  gaze.visible = gazeMat.opacity > 0.01;
  // glue beam from the brush to the bone
  S.beamT = Math.max(0, (S.beamT || 0) - dt);
  if (S.beamT > 0 && S.ringTarget) {
    const a = new THREE.Vector3(IS.x, 1.0, IS.z), b2 = partMid(S.ringTarget); const d = new THREE.Vector3().subVectors(b2, a); const l = d.length();
    beam.visible = true; beam.position.copy(a).addScaledVector(d, 0.5); beam.scale.set(1, l, 1); beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  } else beam.visible = false;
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
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') { titleSel = order[Math.max(0, order.indexOf(titleSel) - 1)]; showTitle(); }
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') { titleSel = order[Math.min(2, order.indexOf(titleSel) + 1)]; showTitle(); }
        else if (e.code === 'Space' || e.code === 'Enter') startRun(titleSel, titleRound);
    else if (e.code === 'KeyR') { const rs = [1, 3, 5, 7]; titleRound = rs[(rs.indexOf(titleRound) + 1) % rs.length]; showTitle(); }
    return;
  }
  if (m === 'fight') {
    if (e.code === 'KeyP' || e.code === 'Escape') { togglePause(); return; }
    if (paused) return;
    if (e.code === 'Space' || e.code === 'KeyE') actionPress();
    else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') dash();
    else ATTACKS.forEach((a, i) => { if (a.keys.includes(e.code)) whisper(i); });
    return;
  }
  if (m === 'cards') { if (['ArrowLeft', 'KeyA', 'ArrowUp', 'KeyW'].includes(e.code)) { S.giftSel = Math.max(0, (S.giftSel || 0) - 1); markGift(); return; } if (['ArrowRight', 'KeyD', 'ArrowDown', 'KeyS'].includes(e.code)) { S.giftSel = Math.min(offered.length - 1, (S.giftSel || 0) + 1); markGift(); return; } let i = ['Digit1', 'Digit2', 'Digit3', 'Numpad1', 'Numpad2', 'Numpad3'].indexOf(e.code); if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') i = S.giftSel || 0; if (i < 0) return; const w = 0.9 - (S.rt - ovShownAt); if (w <= 0) chooseCard(i % 3); else setTimeout(() => { if (S.mode === 'cards') chooseCard(i % 3); }, w * 1000 + 30); return; }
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

// touch: a stick, an action button and a dash button
const touch = { x: 0, y: 0 };
if (IS_TOUCH) {
  const t = $('touch');
  t.innerHTML = '<div class="tbtn" id="stick"><i></i></div><div class="tbtn" id="tAct">GLUE<br>POP</div><div class="tbtn" id="tDash">DASH</div>';
  { const lb = document.querySelector('#ring .lab'); if (lb) lb.textContent = 'TAP'; }
  const st = $('stick'), knob = st.querySelector('i'); let sid = null, cx = 0, cy = 0;
  st.addEventListener('pointerdown', (e) => { sid = e.pointerId; const r = st.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; try { st.setPointerCapture(sid); } catch (e) {} });
  st.addEventListener('pointermove', (e) => { if (e.pointerId !== sid) return; let dx = (e.clientX - cx) / 55, dy = (e.clientY - cy) / 55; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } touch.x = dx; touch.y = dy; knob.style.transform = 'translate(' + dx * 40 + 'px,' + dy * 40 + 'px)'; });
  const end = () => { sid = null; touch.x = touch.y = 0; knob.style.transform = ''; };
  st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end);
  $('tAct').addEventListener('pointerdown', (e) => { e.preventDefault(); audioInit(); if (S.mode === 'title') startRun(titleSel || 'easy', titleRound); else actionPress(); });
  $('tDash').addEventListener('pointerdown', (e) => { e.preventDefault(); dash(); });
}

// ---------- autoplay bot (balance tests and films, ?debug only) ----------
const bot = { on: false, skill: 1, pressCd: 0, plan: '' };
function botMove() {
  bot.react = (bot.react || 0) - STEP;
  if (bot.react > 0 && bot.last) return bot.last;
  bot.react = 0.12 + 0.35 * (1 - bot.skill) + rng() * 0.15;
  return (bot.last = botMove2());
}
function botMove2() {
  const go = (x, z, slack = 0.25) => { const dx = x - IS.x, dz = z - IS.z, d = Math.hypot(dx, dz); return d < slack ? [0, 0] : [dx / d, dz / d]; };
  if (S.mode !== 'fight') return [0, 0];
  const f = flyers.slice().sort((a, b) => (a.T - a.t) - (b.T - b.t))[0];
  if (f && S.carry.length < 2) { bot.plan = 'catch'; return go(f.land.x, f.land.z, 0.2); }
  if ((H.ai === 'look-tell' || H.ai === 'look') && exposure().v > 0) { bot.plan = 'cover'; return go(H.cover.x, H.cover.z, 0.3); }
  if (S.carry.length) { bot.plan = 'pop'; return go(KX + 1.5, 1.2, 0.4); }
  const sh = parts.some((p) => p.state === 'shattered');
  if (sh) { bot.plan = 'chest'; return go(CHEST.x + 1.2, CHEST.z + 0.6, 0.3); }
  if (S.glue < 22) { bot.plan = 'glue'; return go(CAUL.x + 1.1, CAUL.z, 0.3); }
  if (bot.skill > 0.7 && SQS.on && SQS.stunT <= 0 && SQS.ai === 'point' && IS.dashCd <= 0) { bot.plan = 'bonk'; const m = go(SQS.x, SQS.z, 0.1); if (Math.hypot(SQS.x - IS.x, SQS.z - IS.z) < 3) dash(); return m; }
  if (bot.skill > 0.7 && BDS.on && BDS.stunT <= 0 && BDS.verseT > 0 && IS.dashCd <= 0) { bot.plan = 'bonk'; const m = go(BDS.x, BDS.z, 0.1); if (Math.hypot(BDS.x - IS.x, BDS.z - IS.z) < 3) dash(); return m; }
  bot.plan = 'tend'; return go(H.cover.x - 0.2, H.cover.z + 0.4, 0.4);
}
function botAct(dt) {
  if (!bot.on || S.mode !== 'fight' || bot.skill < 0) return; // skill < 0: a player who does nothing at all
  bot.pressCd -= dt;
  if (KS.ai === 'choose' && KS.chooseT > 0.5 / Math.max(0.6, bot.skill)) {
    const av = ATTACKS.map((a, i) => [a, i]).filter(([a]) => attackAvailable(a));
    if (av.length) {
      let best = null, bs = -1e9;
      for (const [a, i] of av) {
        const bones = a.key === 'roar' ? [PART.head] : a.key === 'swing' ? [PART.armR.state === 'on' ? PART.armR : PART.armL] : [PART.legR, PART.legL];
        const c = Math.max(...bones.map((p) => p.cracks));
        let s = a.dmg - (c + (a.key === 'roar' ? 0.85 : a.key === 'swing' ? 1 : 0.6) >= S.mods.maxC ? 100 : c * 4);
        if (a.key === 'roar' && (H.ai === 'look-tell' || (H.ai === 'windup' && H.power))) s += 30;
        if (s > bs) { bs = s; best = i; }
      }
      if (bs > -50) whisper(best);
    }
  }
  if (bot.skill <= 0) return; // neglect bot: whispers only
  if (S.carry.length && nearKing() && bot.pressCd <= 0) { actionPress(); bot.pressCd = 0.25; return; }
  if (S.ringTarget && S.ringTarget.cracks >= 0.6 && S.glue >= 10 && bot.pressCd <= 0) {
    if (bot.want == null) bot.want = clamp(0.82 + (rng() - 0.5) * 0.5 * (1.15 - bot.skill), 0.3, 0.94);
    if (S.ringPhase >= bot.want && S.ringPhase < bot.want + 0.05) { actionPress(); bot.pressCd = 0.2; bot.want = null; }
  }
}

// ---------- main loop ----------
const STEP = 1 / 120;
let acc = 0, last = performance.now();
function simStep(dt) {
  S.t += dt; S.modeT += dt;
  runTimers();
  if (S.mode === 'fight' || S.mode === 'won' || S.mode === 'lose') {
    if (S.mode === 'fight') { botAct(dt); updateKing(dt); updateSidekicks(dt); }
    updateHero(dt); updateImp(dt); updateFlyers(dt);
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
    V3: THREE.Vector3, SQS, BDS, setSpare: (n) => { const p = PART[n]; setSpare(p, true); attachPart(p); },
    goto: (x, z) => { dirMove = x == null ? null : { x, z }; },
    later: (s, f) => later(s, f),
    S, H, KS, IS, PART, parts, bot, flyers,
    start: (d = 'normal') => startRun(d),
    round: (n) => { S.round = n; setupRound(); },
    autoplay: (skill = 1) => { bot.on = true; bot.skill = skill; bot.want = null; bot.react = 0; },
    manual: (on = true) => { filmManual = on; },
    advance: (sec, fps = 30) => { const n = Math.round(sec * fps); for (let i = 0; i < n; i++) frame(1 / fps); },
    sim: (sec) => { const n = Math.round(sec / STEP); for (let i = 0; i < n; i++) { simStep(STEP); if (S.mode === 'won' && S.modeT > 0.1) { } } },
    pickCard: (i = 0) => chooseCard(i),
    whisper, actionPress, dash, snap: (n) => snapPart(PART[n]), crack: (n, a) => crackPart(PART[n], a),
    look: () => startLook(false),
    state: () => ({ mode: S.mode, round: S.round, sus: Math.round(S.sus), glue: Math.round(S.glue), spares: S.spares, heroHp: Math.round(H.hp), heroAi: H.ai, kingAi: KS.ai, carry: S.carry.length, flyers: flyers.length, stats: S.stats, parts: parts.map((p) => p.name + ':' + p.state + ':' + p.cracks.toFixed(1)).join(' '), plan: bot.plan }),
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
