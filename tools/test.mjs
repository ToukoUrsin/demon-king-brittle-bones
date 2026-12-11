// Headless checks: node tools/test.mjs [shots|balance]  (run on drun: needs playwright)
import { chromium } from 'playwright';
import http from 'http';
import fs from 'fs';
import path from 'path';
const mode = process.argv[2] || 'shots';
const root = path.resolve('dist');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const srv = http.createServer((q, s) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(root, p); if (!fs.existsSync(f)) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); s.end(fs.readFileSync(f)); }).listen(4321);
const out = path.resolve('capture/out'); fs.mkdirSync(out, { recursive: true });
function findChrome() {
  const base = path.join(process.env.HOME || '', '.cache/ms-playwright');
  if (!fs.existsSync(base)) return undefined;
  const c = [];
  const walk = (d, depth) => { if (depth > 4) return; for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p, depth + 1); else if (/^(chrome-headless-shell|chrome|headless_shell)$/.test(e.name)) c.push(p); } };
  walk(base, 0); return c.sort().reverse()[0];
}
const browser = await chromium.launch({ executablePath: findChrome(), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, ...(process.env.TOUCH ? { hasTouch: true, isMobile: true } : {}) });
const logs = [];
page.on('console', (m) => logs.push('[' + m.type() + '] ' + m.text()));
page.on('pageerror', (e) => logs.push('[pageerror] ' + e.message + ' ' + (e.stack || '').split('\n').slice(0, 3).join(' | ')));
const seed = process.argv[3] || '7';
await page.goto('http://localhost:4321/?debug=dk45&film&seed=' + seed);
await page.waitForFunction(() => window.__dk, null, { timeout: 30000 });
const ev = (f, a) => page.evaluate(f, a);
const shot = async (n) => { for (let k = 0; k < 4; k++) { try { await page.screenshot({ path: path.join(out, n + '.png'), timeout: 20000 }); return; } catch (e) { logs.push('SHOT RETRY ' + n + ' ' + k); await ev(() => window.__dk.advance(0.0001, 10000)).catch(() => {}); await new Promise((r) => setTimeout(r, 800)); } } logs.push('SHOT FAILED ' + n); };
await ev(() => window.__dk.manual(true));
if (mode === 'shots') {
  await ev(() => window.__dk.advance(1.0, 12)); await shot('01_title');
  await ev(() => window.__dk.start('normal')); await ev(() => window.__dk.advance(2.5, 12)); await shot('02_enter');
  await ev(() => window.__dk.advance(2.5, 12)); await shot('03_whisper');
  await ev(() => { window.__dk.whisper(1); }); await ev(() => window.__dk.advance(0.5, 12)); await shot('04_swing');
  await ev(() => window.__dk.advance(1.2, 12));
  // move the imp next to the king and glue
  await ev(() => { const d = window.__dk; d.IS.x = -0.6; d.IS.z = 1.2; d.crack('armR', 1.2); });
  await ev(() => window.__dk.advance(0.4, 12)); await shot('05_glue_ring');
  await ev(() => { window.__dk.S.ringPhase = 0.82; window.__dk.actionPress(); }); await ev(() => window.__dk.advance(0.15, 12)); await shot('06_glue_hit');
  await ev(() => window.__dk.snap('armR')); await ev(() => window.__dk.advance(0.25, 12)); await shot('07_snap');
  await ev(() => window.__dk.advance(0.5, 12)); await shot('08_flying');
  await ev(() => { const f = window.__dk.flyers[0]; if (f) { window.__dk.IS.x = f.land.x; window.__dk.IS.z = f.land.z; } }); await ev(() => window.__dk.advance(1.5, 12)); await shot('09_caught');
  await ev(() => { const d = window.__dk; d.IS.x = -0.6; d.IS.z = 1.2; d.actionPress(); }); await ev(() => window.__dk.advance(0.3, 12)); await shot('10_pop');
  await ev(() => { const d = window.__dk; d.snap('legL'); }); await ev(() => window.__dk.advance(3, 12)); await shot('11_shatter');
  await ev(() => { const d = window.__dk; d.look(); }); await ev(() => window.__dk.advance(1.3, 12)); await shot('12_look_exposed');
  await ev(() => { const d = window.__dk; d.IS.x = d.H.cover.x; d.IS.z = d.H.cover.z; }); await ev(() => window.__dk.advance(0.5, 12)); await shot('13_look_blocked');
  await ev(() => window.__dk.round(5)); await ev(() => window.__dk.advance(5, 12)); await shot('14_round5');
  await ev(() => window.__dk.autoplay(1)); await ev(() => window.__dk.advance(8, 12)); await shot('15_auto');
  
  const st = await ev(() => window.__dk.state()); logs.push('STATE ' + JSON.stringify(st));
}
if (mode === 'script') {
  // node tools/test.mjs script SEED file.json : {"viewport":[w,h],"steps":[["eval","js"],["adv",sec,fps],["shot","name"]]}
  const sc = JSON.parse(fs.readFileSync(process.argv[4], 'utf8'));
  if (sc.viewport) await page.setViewportSize({ width: sc.viewport[0], height: sc.viewport[1] });
  for (const st of sc.steps) {
    if (st[0] === 'eval') { const r = await ev((c) => { try { return String((0, eval)(c)); } catch (e) { return 'ERR ' + e.message; } }, st[1]); if (r && r !== 'undefined') logs.push('EVAL ' + r); }
    else if (st[0] === 'adv') await ev(([s, f]) => window.__dk.advance(s, f), [st[1], st[2] || 12]);
    else if (st[0] === 'shot') await shot(st[1]);
    else if (st[0] === 'mouse') { const [, act, x, y, btn] = st; await page.mouse.move(x, y); if (act === 'down') await page.mouse.down({ button: btn || 'left' }); else if (act === 'up') await page.mouse.up({ button: btn || 'left' }); }
    else if (st[0] === 'tap' || st[0] === 'click') { try { await page[st[0]](st[1], { timeout: 15000 }); logs.push('EVAL ' + st[0] + ' ok ' + st[1]); } catch (e) { logs.push('EVAL ' + st[0] + ' FAILED ' + st[1] + ' ' + e.message.split('\n')[0]); } }
    else if (st[0] === 'sleep') await new Promise((r) => setTimeout(r, st[1]));
    else if (st[0] === 'wav') { const b = await ev(([e, d]) => window.__dk.renderAudio(e, d, true), [st[2], st[3]]); fs.writeFileSync(path.join(out, st[1] + '.wav'), Buffer.from(b, 'base64')); logs.push('WAV ' + st[1]); }
    else if (st[0] === 'glb') { const b = await ev((w) => window.__dk.glb(w), st[2] || 'dynamic'); fs.writeFileSync(path.join(out, st[1] + '.glb'), Buffer.from(b, 'base64')); const info = await ev(() => window.__dk.snapInfo()); fs.writeFileSync(path.join(out, st[1] + '.json'), JSON.stringify(info)); }
  }
  logs.push('STATE ' + JSON.stringify(await ev(() => window.__dk.state())));
}
if (mode === 'balance') {
  const res = [];
  for (const diff of ['easy', 'normal', 'hard']) for (const skill of (process.env.SKILLS || '0.9,0.6,0.35,0').split(',').map(Number)) for (const sd of [1, 2, 3, 4]) {
    const r = await ev(([diff, skill, sd]) => {
      const d = window.__dk; d.seed(sd * 977); d.start(diff); d.autoplay(skill);
      const rounds = []; let t0 = d.S.t;
      for (let i = 0; i < 2400; i++) {
        d.sim(0.5);
        const s = d.S.mode;
        if (s === 'cards') { rounds.push(Math.round(d.S.t - t0)); t0 = d.S.t; d.pickCard(Math.floor(Math.random() * 3)); }
        if (s === 'victory' || s === 'lose') break;
      }
      const st = d.state();
      return { diff, skill, sd, end: d.S.mode, reason: d.S.loseReason, round: d.S.round, rounds, stats: st.stats, sus: st.sus, spares: st.spares };
    }, [diff, skill, sd]);
    res.push(r); logs.push('BAL ' + JSON.stringify(r));
  }
  fs.writeFileSync(path.join(out, 'balance.json'), JSON.stringify(res, null, 1));
}
fs.writeFileSync(path.join(out, 'log.txt'), logs.join('\n'));
await browser.close(); srv.close();
console.log(logs.filter((l) => /error|STATE|BAL/i.test(l)).join('\n'));
