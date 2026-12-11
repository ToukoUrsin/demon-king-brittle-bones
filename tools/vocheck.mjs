import { chromium } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path';
const root = path.resolve('dist');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.mp3': 'audio/mpeg' };
http.createServer((q, s) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(root, p); if (!fs.existsSync(f)) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); s.end(fs.readFileSync(f)); }).listen(4322);
function findChrome() { const base = path.join(process.env.HOME || '', '.cache/ms-playwright'); const c = []; const walk = (d, depth) => { if (depth > 4) return; for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p, depth + 1); else if (/^(chrome-headless-shell|chrome|headless_shell)$/.test(e.name)) c.push(p); } }; walk(base, 0); return c.sort().reverse()[0]; }
const browser = await chromium.launch({ executablePath: findChrome(), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const reqs = []; page.on('request', (r) => { if (r.url().includes('/vo/')) reqs.push(r.url()); });
const logs = []; page.on('console', (m) => logs.push(m.type() + ' ' + m.text())); page.on('pageerror', (e) => logs.push('pageerror ' + e.message));
await page.goto('http://localhost:4322/?seed=5');
await page.waitForTimeout(4000);
console.log('before click vo requests', reqs.length);
await page.mouse.click(640, 400); await page.waitForTimeout(500);
await page.locator('.diff[data-k="normal"]').click();
for (let i = 0; i < 6; i++) { await page.waitForTimeout(5000); console.log('t+' + (i + 1) * 5 + 's vo requests', reqs.length, reqs.slice(-2).map((u) => u.split('/').pop()).join(',')); }
console.log(logs.slice(0, 20).join('\n'));
await browser.close(); process.exit(0);
