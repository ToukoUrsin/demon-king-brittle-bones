// v3 checks: node tools/v3test.mjs shots|balance  (run on drun; needs playwright and a built dist/)
import { chromium } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path';
const mode = process.argv[2] || 'shots';
const root = path.resolve('dist');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mp3': 'audio/mpeg', '.json': 'application/json' };
http.createServer((q, s) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(root, p); if (!fs.existsSync(f)) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); s.end(fs.readFileSync(f)); }).listen(4321);
const out = path.resolve('capture/out/v3'); fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const W = +(process.env.VW || 1280), Hh = +(process.env.VH || 720);
const page = await browser.newPage({ viewport: { width: W, height: Hh } });
const logs = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push('[' + m.type() + '] ' + m.text()); });
page.on('pageerror', (e) => logs.push('[pageerror] ' + e.message + ' ' + (e.stack || '').split('\n').slice(0, 4).join(' | ')));
await page.goto('http://localhost:4321/?debug=dk45&film&seed=' + (process.env.SEED || 7));
await page.waitForFunction(() => window.__dk, null, { timeout: 60000 });
const ev = (f, a) => page.evaluate(f, a);
const shot = (n) => page.screenshot({ path: path.join(out, n + '.png') }).catch((e) => logs.push('shot fail ' + n + ' ' + e.message));
if (mode === 'shots') {
  await ev(() => __dk.manual(true));
  await ev(() => __dk.advance(1, 12)); await shot('00_title');
  await ev(() => { __dk.start('normal'); __dk.autoplay(1, 0.25); });
  let t = 0; const at = (process.env.AT || '3,6,9,12,16,20,26,34,44').split(',').map(Number);
  for (const a of at) { await ev((s) => __dk.advance(s, 12), a - t); t = a; await shot('r1_' + String(a).padStart(2, '0')); logs.push('t' + a + ' ' + JSON.stringify(await ev(() => { const s = __dk.state(); delete s.stats; return s; }))); }
  // round 3 with relics: boomerang + golem, squire on
  await ev(() => { __dk.relic('boomerang'); __dk.relic('golem'); __dk.round(3); __dk.coneOn(); });
  t = 0; for (const a of [4, 9, 14, 20, 27]) { await ev((s) => __dk.advance(s, 12), a - t); t = a; await shot('r3_' + String(a).padStart(2, '0')); logs.push('r3 t' + a + ' ' + JSON.stringify(await ev(() => { const s = __dk.state(); delete s.stats; return s; }))); }
  await ev(() => { __dk.relic('night'); __dk.round(7); __dk.coneOn(); });
  t = 0; for (const a of [5, 12]) { await ev((s) => __dk.advance(s, 12), a - t); t = a; await shot('r7_' + String(a).padStart(2, '0')); }
  await ev(() => __dk.lose('sus')); await ev(() => __dk.advance(4, 12)); await shot('lose');
}
if (mode === 'balance') {
  const cfgs = (process.env.CFG || 'easy:1:0.3,easy:0.5:0.1,easy:-1:0,easy:0:0,normal:1:0.3,normal:0.5:0.1,normal:-1:0,hard:1:0.3,hard:0.5:0.1').split(',');
  const seeds = (process.env.SEEDS || '11,22,33').split(',').map(Number);
  for (const c of cfgs) {
    const [diff, skill, throwP, ign] = c.split(':');
    for (const seed of seeds) {
      const r = await ev(([diff, skill, throwP, seed, ign]) => {
        const d = window.__dk; d.start(diff); d.seed(seed); d.autoplay(+skill, +throwP); d.bot.ignoreGaze = ign === 'i';
        const res = []; let tR = d.S.t, losses = 0, lossesHere = 0;
        for (let i = 0; i < 2 * 60 * 40; i++) {
          d.sim(0.5);
          const m = d.S.mode;
          if (m === 'cards') { res.push('W' + d.S.round + '(' + Math.round(d.S.t - tR) + 's,sus' + Math.round(d.S.sus) + ',sp' + d.S.spares + ')'); d.pickCard(0); tR = d.S.t; lossesHere = 0; }
          else if (m === 'lose' && document.getElementById('overlay').innerHTML) { res.push('L' + d.S.round + '(' + Math.round(d.S.t - tR) + 's,' + d.S.loseReason + ')'); losses++; lossesHere++; if (lossesHere > 4 || losses > 14) break; d.retry(); tR = d.S.t; }
          else if (m === 'victory') { res.push('VICTORY'); break; }
        }
        return { res: res.join(' '), stats: d.S.stats, relics: Object.keys(d.S.mods.relic||{}).join('+') };
      }, [diff, skill, throwP, seed, ign]);
      logs.push(c + ' seed' + seed + ': ' + r.res + ' | catches ' + r.stats.catches + ' pops ' + r.stats.pops + ' throws ' + r.stats.throws + ' hits ' + r.stats.hits + ' shatters ' + r.stats.shatters + ' seen ' + r.stats.seen + ' dmgKing ' + Math.round(r.stats.dmgKing||0) + ' dmgThrow ' + Math.round(r.stats.dmgThrow||0) + ' dmgArm ' + Math.round(r.stats.dmgArm||0) + ' relics ' + (r.relics||''));
    }
  }
}
if (mode === 'realkeys') {
  // real key presses only: arrows/WASD to move, SPACE to act; the hooks only READ positions (a player's eyes)
  await page.waitForTimeout(1500); await page.keyboard.press('Space'); await page.waitForTimeout(800);
  const held = new Set(); const hold = async (k, on) => { if (on && !held.has(k)) { held.add(k); await page.keyboard.down(k); } else if (!on && held.has(k)) { held.delete(k); await page.keyboard.up(k); } };
  const t0 = Date.now(); let lastMode = '', n = 0;
  while (Date.now() - t0 < +(process.env.SECS || 120) * 1000) {
    const s = await ev(() => { const d = __dk, S = d.S; const f = d.flyers.map((f) => [f.land.x, f.land.z, f.T - f.t]).sort((a, b) => a[2] - b[2])[0]; return { mode: S.mode, round: S.round, ix: d.IS.x, iz: d.IS.z, f, carry: S.carry.length, sus: Math.round(S.sus), hp: Math.round(d.H.hp), cone: d.CONE.on, ov: (document.getElementById('overlay').innerText || '').slice(0, 80) }; });
    if (s.mode !== lastMode) { logs.push(((Date.now() - t0) / 1000).toFixed(1) + 's mode ' + s.mode + ' r' + s.round + ' hp' + s.hp + ' sus' + s.sus + (s.ov ? ' | ' + s.ov.replace(/\s+/g, ' ') : '')); lastMode = s.mode; await shot('rk_' + String(++n).padStart(2, '0') + '_' + s.mode); }
    if (s.mode === 'cards') { await page.waitForTimeout(1300); await page.keyboard.press('Digit1'); continue; }
    if (s.mode === 'lose') { await page.waitForTimeout(1500); await page.keyboard.press('KeyR'); continue; }
    if (s.mode !== 'fight') { for (const k of [...held]) await hold(k, false); await page.waitForTimeout(300); continue; }
    let tx = -1.0, tz = 1.6;
    if (s.f && !s.carry) { tx = s.f[0]; tz = s.f[1]; }
    const dx = tx - s.ix, dz = tz - s.iz, d = Math.hypot(dx, dz);
    await hold('ArrowLeft', d > 0.3 && dx < -0.2); await hold('ArrowRight', d > 0.3 && dx > 0.2); await hold('ArrowUp', d > 0.3 && dz < -0.2); await hold('ArrowDown', d > 0.3 && dz > 0.2);
    if (s.carry && d < 0.6) await page.keyboard.press('Space');
    await page.waitForTimeout(120);
  }
  logs.push('end ' + JSON.stringify(await ev(() => { const s = __dk.state(); return [s.mode, s.round, s.stats]; })));
}
if (mode === 'phone') {
  await ev(() => __dk.manual(true)); await ev(() => __dk.advance(1, 12)); await shot('ph_title');
  await ev(() => { __dk.start('normal'); __dk.round(2); __dk.coneOn(); __dk.autoplay(1, 0.3); }); await ev(() => __dk.advance(14, 12)); await shot('ph_fight');
}
fs.writeFileSync(path.join(out, mode + '.log'), logs.join('\n'));
console.log(logs.join('\n'));
await browser.close(); process.exit(0);
