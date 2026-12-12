// node tools/probe2.mjs URL : bubbles inside the screen, lose tip, gift keys, phone hint (software WebGL)
import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const go = async (vp, touch) => { const page = await browser.newPage({ viewport: { width: vp[0], height: vp[1] }, hasTouch: touch, isMobile: touch }); await page.goto(url + (url.includes('?') ? '&' : '?') + 'debug=dk45'); await page.waitForFunction(() => window.__dk, null, { timeout: 60000 }); await page.waitForTimeout(1500); return page; };
const bub = (page) => page.evaluate(() => [...document.querySelectorAll('.bubble')].filter((e) => e.style.display !== 'none').map((e) => { const r = e.getBoundingClientRect(); return [e.className, e.textContent.slice(0, 24), Math.round(r.top), Math.round(r.bottom), innerHeight]; }));
if (!process.env.ONLY) for (const vp of [[1280, 720], [844, 390]]) {
  const touch = vp[0] === 844; const page = await go(vp, touch);
  await page.evaluate(() => { __dk.start('normal'); __dk.round(1); });
  let seen = [];
  for (let i = 0; i < 12; i++) { await page.waitForTimeout(700); const b = await bub(page); if (b.length) seen.push(b); }
  console.log('BUB', vp.join('x'), JSON.stringify(seen.slice(0, 4)), 'inside', seen.flat().every((b) => b[2] >= 0 && b[3] <= b[4]));
  await page.screenshot({ path: 'capture/out/p2_bub_' + vp[0] + '.png' });
  await page.evaluate(() => __dk.state && 0);
  await page.close();
}
// lose screen with tip, phone and desktop
for (const vp of [[1280, 720], [844, 390]]) {
  const touch = vp[0] === 844; const page = await go(vp, touch);
  await page.evaluate((why) => { __dk.start('normal'); __dk.round(1); __dk.advance(2, 10); __dk.lose(why); __dk.advance(3, 30); }, vp[0] === 844 ? 'bones' : 'sus');
  await page.waitForTimeout(3500);
  const t = await page.evaluate(() => (document.querySelector('.card0 .tip') || {}).textContent || document.getElementById('overlay').innerText.slice(0, 200));
  console.log('LOSE', vp.join('x'), t);
  await page.screenshot({ path: 'capture/out/p2_lose_' + vp[0] + '.png' });
  await page.close();
}
// gift keys: arrows + space pick card 2
{ const page = await go([1280, 720], false);
  await page.evaluate(() => { __dk.start('normal'); __dk.round(2); __dk.H.hp = 2; __dk.autoplay(1); for (let k = 0; k < 40 && __dk.state().mode !== 'cards'; k++) __dk.sim(2); });
  console.log('MODE', JSON.stringify(await page.evaluate(() => __dk.state().mode)));
  await page.waitForTimeout(1200);
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(200);
  const sel = await page.evaluate(() => [...document.querySelectorAll('.cards .c')].map((e) => e.classList.contains('sel')));
  await page.screenshot({ path: 'capture/out/p2_gift.png' });
  await page.keyboard.press('Space'); await page.waitForTimeout(800);
  console.log('GIFT', JSON.stringify(sel), JSON.stringify(await page.evaluate(() => [__dk.state().mode, __dk.state().round])));
  await page.close();
}
// R1 hold never stalls: 31 s into the hold with the hero at 1 HP he falls even if the King never swings
{ const page = await go([1280, 720], false);
  const r = await page.evaluate(() => { __dk.start('normal'); __dk.round(1); __dk.advance(1, 30); __dk.H.hp = 1; __dk.S.t += 40; __dk.S.r1HoldAt = __dk.S.t - 31; __dk.advance(0.5, 30); return __dk.state().mode; });
  console.log('HOLD', r);
  // a shattered bone shows as +1 IN CHEST in the HUD
  const sp = await page.evaluate(() => { __dk.start('normal'); __dk.round(2); __dk.advance(1, 30); __dk.S.spares = 0; __dk.parts[0].state = 'shattered'; __dk.advance(0.3, 30); return document.getElementById('spares').innerText; });
  console.log('SPARES', sp);
  await page.close();
}
await browser.close();
