// Runs tools/checks_run.json snippets the way a reviewer would: live URL, ?debug=dk45 only, one fresh page per snippet, real frame loop running.
// node tools/livecheck.mjs URL
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
const url = process.argv[2];
const steps = JSON.parse(fs.readFileSync(process.argv[3] || 'tools/checks_run.json', 'utf8')).steps;
function findChrome() {
  const base = path.join(process.env.HOME || '', '.cache/ms-playwright');
  if (!fs.existsSync(base)) return undefined;
  const c = [];
  const walk = (d, depth) => { if (depth > 4) return; for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p, depth + 1); else if (/^(chrome-headless-shell|chrome|headless_shell)$/.test(e.name)) c.push(p); } };
  walk(base, 0); return c.sort().reverse()[0];
}
const browser = await chromium.launch({ executablePath: findChrome(), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
let i = 0;
for (const [, js, opt = {}] of steps) {
  i++;
  const vp = opt.viewport || [1280, 720];
  const page = await browser.newPage({ viewport: { width: vp[0], height: vp[1] }, hasTouch: !!opt.touch, isMobile: !!opt.touch });
  await page.goto(url + (url.includes('?') ? '&' : '?') + 'debug=dk45');
  await page.waitForFunction(() => window.__dk, null, { timeout: 60000 });
  await page.waitForTimeout(2000);
  let r; try { r = await page.evaluate(js); } catch (e) { r = 'ERR ' + e.message; }
  console.log('CHECK ' + i + ' ' + String(r).slice(0, 700));
  fs.appendFileSync(process.env.LC_OUT || 'capture/out/livecheck.jsonl', JSON.stringify({ i, r: String(r) }) + '\n');
  await page.close();
}
await browser.close();
