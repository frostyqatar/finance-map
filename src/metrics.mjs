import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { Browser, sleep } = await import(pathToFileURL('C:/Users/provo/.config/opencode/skills/taste-skill/scripts/lib/cdp.mjs').href);
const html = fs.readFileSync(path.join(root, 'index.html'));
const server = http.createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(html); });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const browser = await Browser.launch({ width: 1440, height: 900 });
const page = await browser.newPage({ width: 1440, height: 900, dsf: 1 });
await page.goto(`http://127.0.0.1:${server.address().port}/`, { settleMs: 1200 });
const data = await page.eval(`(() => {
  const cv = document.createElement('canvas').getContext('2d');
  const names = ['Personal Finance','Corporate Finance','Public Finance','Investment and Trading','Financial System','Specialized Fields'];
  const out = {};
  for (const size of [15, 14.5, 14]) { cv.font = '600 ' + size + 'px "IBM Plex Sans"'; out[size] = names.map(n => Math.ceil(cv.measureText(n).width)); }
  const countW = (() => { cv.font = '500 12px "IBM Plex Sans"'; return [60,65,58,66,96,54].map(n => Math.ceil(cv.measureText(String(n)).width)); })();
  return { names, out, countW, mapW: document.getElementById('map').clientWidth };
})()`);
console.log(JSON.stringify(data, null, 1));
for (const w of [1344, 1366, 1400, 1440, 1600, 1920]) {
  await page.setViewport({ width: w, height: 900, dsf: 1 });
  await sleep(500);
  const m = await page.eval(`(() => ({ mapW: document.getElementById('map').clientWidth, layout: document.getElementById('map').dataset.layout, heads: [...document.querySelectorAll('.lane-head')].map(h => { const n = h.querySelector('.lane-name'); return { name: n.textContent, h: Math.round(h.getBoundingClientRect().height), nameH: Math.round(n.getBoundingClientRect().height), nameW: Math.round(n.getBoundingClientRect().width) }; }) }))()`);
  console.log(w, JSON.stringify(m));
}
await browser.close(); server.close();
