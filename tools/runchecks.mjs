// node tools/runchecks.mjs CHECKS.md URL  -> runs every one-line snippet of CHECKS.md on URL?debug=dk45, one fresh page each
import { chromium } from 'playwright'; import fs from 'fs';
const [md, url] = process.argv.slice(2);
const snips = fs.readFileSync(md, 'utf8').split('\n').filter((l) => l.startsWith('(() =>'));
const browser = process.env.CDP_URL ? await chromium.connectOverCDP(process.env.CDP_URL) : await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = process.env.CDP_URL ? (browser.contexts()[0] || await browser.newContext()) : null;
let i = 0; const out = [];
for (const s of snips) {
  i++; const page = ctx ? await ctx.newPage() : await browser.newPage({ viewport: { width: 1280, height: 720 } }); if (ctx) await page.setViewportSize({ width: 1280, height: 720 }); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(url + (url.includes('?') ? '&' : '?') + 'debug=dk45', { waitUntil: 'domcontentloaded', timeout: 90000 }); await page.waitForFunction(() => window.__dk, null, { timeout: 60000 }); await page.waitForTimeout(800);
  let r; try { r = await page.evaluate(s); } catch (e) { r = 'ERROR ' + e.message.split('\n')[0]; }
  out.push('#' + i + ' ' + s.slice(0, 70) + '...\n   -> ' + JSON.stringify(r) + (errs.length ? '  pageerrors: ' + errs.join(' | ') : ''));
  await page.close();
}
fs.writeFileSync('capture/out/checks_result.txt', out.join('\n')); console.log(out.join('\n')); await browser.close(); process.exit(0);
