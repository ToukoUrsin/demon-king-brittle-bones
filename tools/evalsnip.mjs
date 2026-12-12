// node tools/evalsnip.mjs URL 'js'|file : run one snippet with the debug hooks
import { chromium } from 'playwright';
import fs from 'fs';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(process.argv[2] + '?debug=dk45'); await page.waitForFunction(() => window.__dk, null, { timeout: 60000 }); await page.waitForTimeout(1500);
try { console.log('RESULT', await page.evaluate(fs.existsSync(process.argv[3]) ? fs.readFileSync(process.argv[3], 'utf8') : process.argv[3])); } catch (e) { console.log('ERR', e.message); }
await browser.close();
