// node tools/shotsnip.mjs URL snippet.js out.png [w h touch]: run one snippet with the debug hooks, then screenshot
import { chromium } from 'playwright';
import fs from 'fs';
const [url, snip, out, w = 1280, h = 720, touch] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: +w, height: +h }, hasTouch: !!touch, isMobile: !!touch });
await page.goto(url + '?debug=dk45'); await page.waitForFunction(() => window.__dk, null, { timeout: 60000 }); await page.waitForTimeout(1500);
try { console.log('RESULT', out, await page.evaluate(fs.readFileSync(snip, 'utf8'))); } catch (e) { console.log('ERR', e.message); }
await page.waitForTimeout(300); await page.screenshot({ path: out });
await browser.close();
