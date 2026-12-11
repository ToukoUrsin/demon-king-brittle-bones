// Film capture: node tools/film.mjs shots.json [shotId,...]   (run on drun; needs playwright and a built dist/)
// Per shot: frames stepped on the game clock (no real time), director camera, optional engine PNGs and GLB snapshots
// for the path-traced render, the sound log and the shot's sound rendered offline (sfx.wav).
import { chromium } from 'playwright';
import http from 'http';
import fs from 'fs';
import path from 'path';
const spec = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const only = process.argv[3] ? process.argv[3].split(',') : null;
const root = path.resolve('dist');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.mp3': 'audio/mpeg' };
const srv = http.createServer((q, s) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(root, p); if (!fs.existsSync(f)) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); s.end(fs.readFileSync(f)); }).listen(4322);
function findChrome() {
  const base = path.join(process.env.HOME || '', '.cache/ms-playwright');
  if (!fs.existsSync(base)) return undefined;
  const c = [];
  const walk = (d, depth) => { if (depth > 4) return; for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p, depth + 1); else if (/^(chrome-headless-shell|chrome|headless_shell)$/.test(e.name)) c.push(p); } };
  walk(base, 0); return c.sort().reverse()[0];
}
const browser = await chromium.launch({ executablePath: findChrome(), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ease = (t) => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
function keyAt(keys, f, prop) {
  const ks = keys.filter((k) => k[prop] !== undefined);
  if (!ks.length) return undefined;
  if (f <= ks[0].f) return ks[0][prop];
  for (let i = 0; i < ks.length - 1; i++) {
    const a = ks[i], b = ks[i + 1];
    if (f <= b.f) {
      const t = (b.lin ? (f - a.f) / (b.f - a.f) : ease((f - a.f) / (b.f - a.f)));
      if (typeof a[prop] === 'string' || typeof b[prop] === 'string') return t < 0.5 ? a[prop] : b[prop];
      if (Array.isArray(a[prop])) return a[prop].map((v, j) => lerp(v, b[prop][j], t));
      return lerp(a[prop], b[prop], t);
    }
  }
  return ks[ks.length - 1][prop];
}
const log = [];
for (const shot of spec.shots) {
  if (only && !only.includes(shot.id)) continue;
  let page = null, curF = 'setup';
  try {
  const t0 = Date.now();
  const out = path.resolve('capture/film', shot.id); fs.mkdirSync(out, { recursive: true });
  const fps = shot.fps || spec.fps || 24, vp = shot.vp || spec.vp || [1920, 1080];
  page = await browser.newPage({ viewport: { width: vp[0], height: vp[1] }, deviceScaleFactor: shot.dpr || spec.dpr || 1 });
  page.on('pageerror', (e) => log.push(shot.id + ' [pageerror] ' + e.message));
  await page.goto('http://localhost:4322/?debug=dk45&film&seed=' + (shot.seed || 7));
  await page.waitForFunction(() => window.__dk, null, { timeout: 30000 });
  const ev = (f, a) => page.evaluate(f, a);
  const js = (c) => ev((c) => { try { return String((0, eval)(c)); } catch (e) { return 'ERR ' + e.message; } }, c);
  await ev(() => window.__dk.manual(true));
  for (const st of shot.setup || []) {
    curF = 'setup ' + JSON.stringify(st).slice(0, 60);
    if (st[0] === 'eval') { const r = await js(st[1]); if (r.startsWith('ERR')) log.push(shot.id + ' setup ' + r); }
    else if (st[0] === 'adv') await ev(([s, f]) => window.__dk.advance(s, f), [st[1], st[2] || 24]);
  }
  await ev((l) => window.__dk.clean(l), shot.clean ?? 2);
  await ev(() => window.__dk.logStart());
  const mode = shot.export || spec.export || 'png';
  if (mode !== 'png') { const b = await ev(() => window.__dk.glb('static')); fs.writeFileSync(path.join(out, 'static.glb'), Buffer.from(b, 'base64')); }
  const N = shot.frames;
  for (let f = 1; f <= N; f++) {
    curF = f;
    await ev((t) => window.__dk.logT(t), (f - 1) / fps);
    for (const e of (shot.events || []).filter((e) => e.f === f)) { const r = await js(e.js); if (r.startsWith('ERR')) log.push(shot.id + ' f' + f + ' ' + r); }
    const k = shot.cam || [];
    let pos = keyAt(k, f, 'pos'), look = keyAt(k, f, 'look');
    if (typeof pos === 'string') pos = JSON.parse(await js(pos));
    if (typeof look === 'string') look = JSON.parse(await js(look));
    const fov = keyAt(k, f, 'fov') || 40, shake = keyAt(k, f, 'shake') ?? 1;
    if (pos && look) await ev(([p, l, fv, sh]) => window.__dk.cam(p, l, fv, sh), [pos, look, fov, shake]);
    await ev(() => window.__dk.advance(0.0001, 10000)); // apply the camera without moving the game
    if (mode !== 'glb') { let ok = false; for (let tr = 0; tr < 4 && !ok; tr++) { try { await page.screenshot({ path: path.join(out, 'f' + String(f).padStart(4, '0') + '.png'), timeout: 15000 }); ok = true; } catch (e) { log.push(shot.id + ' f' + f + ' screenshot retry ' + tr); await ev(() => window.__dk.advance(0.0001, 10000)).catch(() => {}); await new Promise((r) => setTimeout(r, 500)); } } if (!ok) throw new Error('screenshot failed 4x'); }
    if (mode !== 'png') {
      const b = await ev(() => window.__dk.glb('dynamic')); fs.writeFileSync(path.join(out, 'f' + String(f).padStart(4, '0') + '.glb'), Buffer.from(b, 'base64'));
      const info = await ev(() => window.__dk.snapInfo());
      let focus = keyAt(k, f, 'focus'); if (typeof focus === 'string') focus = JSON.parse(await js(focus));
      info.focus = focus || look; info.fstop = keyAt(k, f, 'fstop') || 4;
      fs.writeFileSync(path.join(out, 'f' + String(f).padStart(4, '0') + '.json'), JSON.stringify(info));
    }
    const speed = keyAt(shot.speed || [{ f: 1, s: 1 }], f, 's') ?? 1;
    if (speed > 0) await ev(([s, fp]) => window.__dk.advance(s / fp, fp / s), [speed, fps]);
  }
  const events = await ev(() => window.__dk.logTake());
  fs.writeFileSync(path.join(out, 'events.json'), JSON.stringify(events));
  const wav = await ev(([e, d, m]) => window.__dk.renderAudio(e, d, m), [events, N / fps, !!shot.music]);
  fs.writeFileSync(path.join(out, 'sfx.wav'), Buffer.from(wav, 'base64'));
  const st = await ev(() => window.__dk.state());
  log.push(shot.id + ' done ' + N + ' frames in ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s, ' + events.length + ' sound events; state ' + JSON.stringify(st));
  await page.close();
  } catch (e) { log.push(shot.id + ' FAILED at f' + curF + ': ' + String(e.message).split('\n')[0]); try { await page?.close(); } catch {} }
}
await browser.close(); srv.close();
console.log(log.join('\n'));
