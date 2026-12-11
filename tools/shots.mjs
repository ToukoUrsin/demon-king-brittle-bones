// node tools/shots.mjs URL : layout screenshots (phone landscape title + fight, narrow desktop window) into capture/out/shot_*.png
import { chromium } from 'playwright';
const url = process.argv[2];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const views = [['phone_title', [844, 390], true, ''], ['phone_fight', [844, 390], true, "__dk.start('normal'); __dk.round(3); __dk.advance(6, 10);"], ['narrow_desktop', [390, 844], false, ''], ['desk_title', [1280, 720], false, '']];
for (const [name, vp, touch, js] of views) {
  const page = await browser.newPage({ viewport: { width: vp[0], height: vp[1] }, hasTouch: touch, isMobile: touch });
  await page.goto(url + (url.includes('?') ? '&' : '?') + 'debug=dk45');
  await page.waitForFunction(() => window.__dk, null, { timeout: 60000 });
  await page.waitForTimeout(2500);
  if (js) { try { await page.evaluate(js); } catch (e) { console.log('ERR', name, e.message); } await page.waitForTimeout(800); }
  await page.screenshot({ path: 'capture/out/shot_' + name + '.png' });
  console.log('SHOT', name);
  await page.close();
}
await browser.close();
