// Real-input run on the public build: no ?debug hooks, only mouse and keyboard, reads only what a player sees on screen (DOM text).
// node tools/realplay.mjs URL ROUND SECONDS OUTDIR
import { chromium } from 'playwright';
import fs from 'fs';
const [url, round = '3', secs = '75', out = 'capture/out/realplay'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: out, size: { width: 960, height: 540 } } });
const page = await ctx.newPage();
await page.goto(url);
await page.waitForSelector('.st', { timeout: 60000 });
await page.waitForTimeout(1500);
const log = [];
const t0 = Date.now();
const T = () => ((Date.now() - t0) / 1000).toFixed(1);
await page.click('.st[data-r="' + round + '"]');
await page.waitForTimeout(300);
await page.mouse.click(640, 508); // the start line on the title card
log.push(T() + ' clicked START AT Round ' + round + ' and the start line');
const seen = new Set();
const shots = new Set();
let n = 0;
const kingXY = [560, 330];
while ((Date.now() - t0) / 1000 < +secs) {
  const s = await page.evaluate(() => {
    const vis = (el) => el && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden' && +getComputedStyle(el).opacity > 0.3;
    const ring = document.getElementById('ring'); const c = ring && ring.querySelector('.closing'), g = ring && ring.querySelector('.target');
    const ratio = vis(ring) && c && g ? c.getBoundingClientRect().width / Math.max(1, g.getBoundingClientRect().width) : null;
    const texts = [...document.querySelectorAll('.bubble, .float, #hint, #heroName, #ov')].filter(vis).map((e) => (e.className ? e.className.split(' ')[0] + ':' : e.id + ':') + e.innerText.replace(/\s+/g, ' ').trim()).filter((x) => x.length > 3);
    const floats = [...document.body.querySelectorAll('div')].filter((d) => d.style && d.style.position === 'absolute' && /^[A-Z !?]{3,}$/.test(d.innerText || '') && vis(d)).map((d) => 'float:' + d.innerText);
    return { ratio, texts: texts.concat(floats) };
  });
  for (const x of s.texts) if (!seen.has(x)) { seen.add(x); log.push(T() + ' ' + x.slice(0, 220)); for (const k of ['squire', 'bard', 'mirror', 'SHIELD BASH', 'WEAK HIT', 'He learned', 'shields', 'WON', 'LONG LIVE']) if (x.includes(k) && !shots.has(k)) { shots.add(k); await page.screenshot({ path: out + '/r' + round + '_' + k.replace(/ /g, '_') + '.png' }); } }
  if (s.ratio !== null && s.ratio < 1.12) { await page.keyboard.press('Space'); }
  if (n % 25 === 0) { await page.keyboard.press(String(1 + ((n / 25) % 3))); }
  if (n % 40 === 0) { await page.mouse.move(kingXY[0] + (Math.random() - 0.5) * 120, kingXY[1] + (Math.random() - 0.5) * 60); await page.mouse.down(); }
  if (n % 40 === 30) await page.mouse.up();
  if (await page.evaluate(() => /RETRY|press R|again/i.test(document.getElementById('ov')?.innerText || ''))) { await page.keyboard.press('KeyR'); }
  if (await page.evaluate(() => /Pick one gift/i.test(document.getElementById('ov')?.innerText || ''))) { await page.keyboard.press('Digit1'); }
  n++;
  await page.waitForTimeout(80);
}
log.push(T() + ' end');
fs.writeFileSync(out + '/r' + round + '_log.txt', log.join('\n') + '\n');
console.log(log.join('\n'));
await ctx.close(); await browser.close();
