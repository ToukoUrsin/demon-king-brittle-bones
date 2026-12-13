// dry run of a film spec: same steps as film.mjs, no screenshots; logs state each second and at events
import { chromium } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path';
const spec = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const only = process.argv[3] ? process.argv[3].split(',') : null;
const root = path.resolve('dist');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.mp3': 'audio/mpeg' };
http.createServer((q, s) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(root, p); if (!fs.existsSync(f)) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); s.end(fs.readFileSync(f)); }).listen(4323);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const shot of spec.shots) {
  if (only && !only.includes(shot.id)) continue;
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  page.on('pageerror', (e) => console.log(shot.id, 'pageerror', e.message));
  await page.goto('http://localhost:4323/?debug=dk45&film&seed=' + (shot.seed || 7));
  await page.waitForFunction(() => window.__dk, null, { timeout: 30000 });
  const ev = (f, a) => page.evaluate(f, a);
  const js = (c) => ev((c) => { try { return String((0, eval)(c)); } catch (e) { return 'ERR ' + e.message; } }, c);
  await ev(() => window.__dk.manual(true));
  for (const st of shot.setup || []) { if (st[0] === 'eval') { const r = await js(st[1]); if (r.startsWith('ERR')) console.log(shot.id, 'setup', r); } else await ev(([s, f]) => window.__dk.advance(s, f), [st[1], st[2] || 24]); }
  const st = () => ev(() => { const d = __dk, s = d.state(); return 'mode ' + s.mode + ' hp ' + s.heroHp + ' hai ' + s.heroAi + ' sus ' + s.sus + ' carry ' + s.carry + ' fly ' + s.flyers + ' thr ' + s.thrown + ' cone ' + s.cone + ' ang ' + s.coneAng + ' imp ' + d.IS.x.toFixed(1) + ',' + d.IS.z.toFixed(1) + ' kingSeen ' + d.CONES.some((c) => c.alarm > 0.5) + ' | ' + s.parts; });
  console.log(shot.id, 'f0', await st());
  for (let f = 1; f <= shot.frames; f++) {
    for (const e of (shot.events || []).filter((e) => e.f === f)) { const r = await js(e.js); console.log(shot.id, 'f' + f, 'EVENT', e.js, '->', r, '|', await st()); }
    await ev(() => window.__dk.advance(1 / 24, 24));
    if (f % 24 === 0) console.log(shot.id, 'f' + f, await st());
  }
  console.log(shot.id, 'end', await st());
  await page.close();
}
await browser.close(); process.exit(0);
