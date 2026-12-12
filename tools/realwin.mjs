// Real-input run from round 1 to the end: every action is a real key press (WASD, 1/2/3, SPACE, SHIFT, R, 1 on the gift screen).
// The debug hooks are used only to READ positions (where the bone will land, where the gold circle is), like a player's eyes.
// node tools/realwin.mjs URL [easy|normal|hard] [maxSeconds] [outdir] [perfect|human]
// perfect: acts on what it sees at once and times SPACE exactly. human: acts on what it saw 0.3 s ago and misses the beat by up to about 60 ms.
import { chromium } from 'playwright';
import fs from 'fs';
const [url, diff = 'easy', maxS = '900', out = 'capture/out/realwin', who = 'perfect'] = process.argv.slice(2);
const HUMAN = who === 'human'; const past = [];
fs.mkdirSync(out, { recursive: true });
const browser = process.env.RW_CDP ? await chromium.connectOverCDP(process.env.RW_CDP) : await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
await page.goto(url + (url.includes('?') ? '&' : '?') + 'debug=dk45');
await page.waitForFunction(() => window.__dk, null, { timeout: 60000 }); await page.waitForTimeout(1500);
const t0 = Date.now(); const T = () => ((Date.now() - t0) / 1000).toFixed(1); const log = [];
const L = (s) => { log.push(T() + ' ' + s); console.log(T() + ' ' + s); };
// pick the difficulty with the arrow keys (as a keyboard player does), start with SPACE, then check what the game really runs
const order = ['easy', 'normal', 'hard'];
for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowLeft');
for (let i = 0; i < order.indexOf(diff); i++) await page.keyboard.press('ArrowRight');
await page.waitForTimeout(300); await page.keyboard.press('Space'); await page.waitForTimeout(500);
const real = await page.evaluate(() => __dk.S.diff.key + ' (' + __dk.S.diff.name + ')');
if (!real.startsWith(diff)) { console.log('WRONG DIFFICULTY: asked ' + diff + ', game runs ' + real); process.exit(2); }
const startAt = +(process.env.RW_START || 1);
if (startAt > 1) { await page.evaluate((n) => __dk.round(n), startAt); await page.waitForTimeout(500); }
L('started from round ' + startAt + (startAt > 1 ? ' (jumped there with the debug hook, so no gifts from earlier rounds)' : '') + ' with real keys, ' + who + ' player, difficulty the game reports: ' + real);
const held = new Set();
const hold = async (k, on) => { if (on && !held.has(k)) { held.add(k); await page.keyboard.down(k); } else if (!on && held.has(k)) { held.delete(k); await page.keyboard.up(k); } };
let lastMode = '', lastRound = 0, losses = 0, wins = 0, shots = 0;
while ((Date.now() - t0) / 1000 < +maxS) {
  const s0 = await page.evaluate(() => {
    const d = __dk, S = d.S, H = d.H, I = d.IS, K = d.world().K;
    const fl = d.flyers.map((f) => ({ x: f.land.x, z: f.land.z, left: f.T - f.t })).sort((a, b) => a.left - b.left);
    const parts = d.parts.map((p) => ({ n: p.name || p.key || '', state: p.state, c: p.cracks }));
    const ov = (document.getElementById('overlay') || {}).innerText || '';
    return { mode: S.mode, lr: S.loseReason, gt: S.t, round: S.round, endless: S.endless, ix: I.x, iz: I.z, kx: K[0], kz: K[1], fl, carry: S.carry.length, hai: H.ai, cx: H.cover.x, cz: H.cover.z, covering: S.covering,
      shattered: parts.some((p) => p.state === 'shattered'), missing: parts.some((p) => p.state !== 'on'), glue: S.glue, spares: S.spares, ring: !!S.ringTarget, ph: S.ringPhase, kai: d.KS.ai,
      cards: [...document.querySelectorAll('#tray .wcard')].map((c) => !c.classList.contains('off') && !c.classList.contains('dis') && !c.classList.contains('na')),
      crack: { roar: d.PART.head ? d.PART.head.cracks : 0, swing: Math.min(d.PART.armR.state === 'on' ? d.PART.armR.cracks : 9, d.PART.armL.state === 'on' ? d.PART.armL.cracks : 9), stomp: Math.max(d.PART.legR.cracks, d.PART.legL.cracks) },
      sq: d.SQS.on && d.SQS.stunT <= 0 && d.SQS.ai === 'point' ? [d.SQS.x, d.SQS.z] : null, bd: d.BDS.on && d.BDS.stunT <= 0 && d.BDS.verseT > 0 ? [d.BDS.x, d.BDS.z] : null,
      chest: [-6.9 + 1.2, 0.2 + 0.6], caul: [-6.0 + 1.1, 3.2], ov: ov.slice(0, 160) };
  });
  past.push([Date.now(), s0]); while (past.length > 1 && Date.now() - past[1][0] >= 300) past.shift();
  const s = HUMAN && s0.mode === 'fight' && past[0][1].mode === 'fight' && past[0][1].round === s0.round ? Object.assign({}, past[0][1], { mode: s0.mode, ov: s0.ov, ring: s0.ring, ph: s0.ph + (Math.random() - 0.5) * 0.12, kai: past[0][1].kai }) : s0;
  if (s.mode !== lastMode || s.round !== lastRound) {
    L('mode ' + s.mode + ' round ' + s.round + (s.mode === 'lose' ? ' reason ' + s0.lr : '') + (s.ov ? ' | ' + s.ov.replace(/\s+/g, ' ').slice(0, 120) : ''));
    if (s.mode === 'cards' || s.mode === 'won' || s.mode === 'victory' || s.mode === 'lose') { await page.screenshot({ path: out + '/' + String(++shots).padStart(2, '0') + '_' + s.mode + '_r' + s.round + '.png' }); }
    if (s.mode === 'lose') losses++;
    lastMode = s.mode; lastRound = s.round;
  }
  if (/LONG LIVE THE KING/.test(s.ov)) { L('VICTORY after ' + T() + ' s wall clock (game clock ' + (+s0.gt).toFixed(1) + ' s), rounds lost on the way: ' + losses); break; }
  if (s.mode === 'cards') { for (const k of held) await hold(k, false); await page.waitForTimeout(1400); await page.keyboard.press('Digit1'); await page.waitForTimeout(400); continue; }
  if (s.mode === 'lose') { for (const k of held) await hold(k, false); await page.waitForTimeout(1500); await page.keyboard.press('KeyR'); await page.waitForTimeout(500); continue; }
  if (s.mode !== 'fight') { for (const k of held) await hold(k, false); await page.waitForTimeout(150); continue; }
  // where to stand
  let tx, tz, slack = 0.3, why;
  const near = (x, z) => Math.hypot(s.ix - x, s.iz - z);
  if (s.fl.length && s.carry < 2) { tx = s.fl[0].x; tz = s.fl[0].z; slack = 0.2; why = 'catch'; }
  else if ((s.hai === 'look-tell' || s.hai === 'look') && s.missing) { tx = s.cx; tz = s.cz; why = 'cover'; }
  else if (s.carry) { tx = s.kx + 1.5; tz = 1.2; slack = 0.4; why = 'pop'; }
  else if (s.shattered && s.spares > 0) { tx = s.chest[0]; tz = s.chest[1]; why = 'chest'; }
  else if (s.glue < 22 && s.round >= 2) { tx = s.caul[0]; tz = s.caul[1]; why = 'refill'; }
  else if (s.sq) { tx = s.sq[0]; tz = s.sq[1]; slack = 0.1; why = 'bonk'; }
  else if (s.bd) { tx = s.bd[0]; tz = s.bd[1]; slack = 0.1; why = 'bonk'; }
  else if (s.hai === 'look-tell' || s.hai === 'look') { tx = s.cx; tz = s.cz; why = 'cover'; }
  else { tx = s.kx + 1.2; tz = s.kz + 0.8; slack = 0.4; why = 'tend'; }
  const dx = tx - s.ix, dz = tz - s.iz, dd = Math.hypot(dx, dz);
  await hold('KeyD', dd > slack && dx > 0.15); await hold('KeyA', dd > slack && dx < -0.15);
  await hold('KeyS', dd > slack && dz > 0.15); await hold('KeyW', dd > slack && dz < -0.15);
  if (why === 'bonk' && dd < 3) await page.keyboard.press('ShiftLeft');
  if (why === 'pop' && dd < 1.2) await page.keyboard.press('Space');
  else if (s.ring && Math.abs(s.ph - 0.82) < 0.035 && why !== 'catch') await page.keyboard.press('Space');
  if (s.kai === 'choose') {
    const opts = [['roar', 0, 5], ['swing', 1, 10], ['stomp', 2, 16]].filter(([, i]) => s.cards[i] !== false);
    let best = null, bs = -1e9;
    for (const [k, i, dmg] of opts) { let sc = dmg - s.crack[k] * 6; if (k === 'roar' && (s.hai === 'look-tell' || s.hai === 'windup')) sc += 20; if (s.crack[k] >= 1.8) sc -= 100; if (sc > bs) { bs = sc; best = i; } }
    if (best !== null) await page.keyboard.press('Digit' + (best + 1));
  }
  await page.waitForTimeout(40);
}
L('end: ' + losses + ' rounds lost');
fs.writeFileSync(out + '/realwin_log.txt', log.join('\n') + '\n');
await page.screenshot({ path: out + '/' + String(++shots).padStart(2, '0') + '_end.png' });
await browser.close();
