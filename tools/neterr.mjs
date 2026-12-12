// node tools/neterr.mjs URL : list failed requests and console errors on load
import { chromium } from 'playwright';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('requestfailed', (r) => console.log('FAILED', r.url(), r.failure() && r.failure().errorText));
page.on('response', (r) => { if (r.status() >= 400) console.log('STATUS', r.status(), r.url()); });
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text(), JSON.stringify(m.location())); });
await page.goto(process.argv[2]); await page.waitForTimeout(6000);
await page.keyboard.press('Space'); await page.waitForTimeout(4000);
await browser.close();
