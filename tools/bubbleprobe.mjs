// node tools/bubbleprobe.mjs URL : where do speech bubbles land on screen (software WebGL)
import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const vp of [[1280, 720], [1920, 1080]]) {
  const page = await browser.newPage({ viewport: { width: vp[0], height: vp[1] } });
  await page.goto(url + (url.includes('?') ? '&' : '?') + 'debug=dk45');
  await page.waitForFunction(() => window.__dk, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { __dk.start('normal'); __dk.round(1); });
  for (let i = 0; i < 16; i++) {
    await page.waitForTimeout(1000);
    const r = await page.evaluate(() => {
      const o = { q: __dk.quality && __dk.quality(), ih: innerHeight, tray: JSON.stringify(document.getElementById('tray').getBoundingClientRect()), hud: document.getElementById('hud').getBoundingClientRect().bottom, b: [] };
      for (const el of document.querySelectorAll('.bubble')) o.b.push([el.className, el.style.display, el.style.top, el.offsetHeight, el.textContent.slice(0, 30), Math.round(el.getBoundingClientRect().top)]);
      return o;
    });
    console.log(vp.join('x'), i, JSON.stringify(r));
  }
  await page.screenshot({ path: 'capture/out/probe_' + vp[0] + '.png' });
  await page.close();
}
await browser.close();
