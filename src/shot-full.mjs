// Full-page screenshot helper for visual review at a given width.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { Browser, sleep } = await import(pathToFileURL('C:/Users/provo/.config/opencode/skills/taste-skill/scripts/lib/cdp.mjs').href);
const html = fs.readFileSync(path.join(root, 'index.html'));
const server = http.createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(html); });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;
const out = path.join(root, '.taste-skill', 'full');
fs.mkdirSync(out, { recursive: true });
const browser = await Browser.launch({ width: 1440, height: 900 });
const page = await browser.newPage({ width: 1440, height: 900, dsf: 1 });
await page.goto(url, { settleMs: 1200 });
const widths = process.argv.slice(2).map(Number).filter(Boolean);
for (const w of (widths.length ? widths : [1440, 768, 390])) {
  await page.setViewport({ width: w, height: 900, dsf: 1, mobile: w <= 420 });
  await sleep(700);
  const m = await page.eval(`({ h: document.documentElement.scrollHeight, w: innerWidth })`);
  const scale = Math.min(1, 1600 / m.h, 1440 / m.w);
  const { data } = await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 85, captureBeyondViewport: true, clip: { x: 0, y: 0, width: m.w, height: m.h, scale } }, 60000);
  const file = path.join(out, `full-${w}.jpg`);
  fs.writeFileSync(file, Buffer.from(data, 'base64'));
  console.log(file, `${m.w}x${m.h}`, 'scale', scale.toFixed(3));
}
await browser.close(); server.close();
