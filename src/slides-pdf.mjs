// Prints slides.html to finance-map-slides.pdf (one 9:16 slide per page).
// Usage: node src/slides-pdf.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { Browser } = await import(pathToFileURL('C:/Users/provo/.config/opencode/skills/taste-skill/scripts/lib/cdp.mjs').href);

const html = fs.readFileSync(path.join(root, 'slides.html'));
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;

const browser = await Browser.launch({ width: 540, height: 960 });
const page = await browser.newPage({ width: 540, height: 960, dsf: 1, mobile: false });
await page.send('Emulation.setEmulatedMedia', { media: 'print' });
await page.goto(url, { settleMs: 2500 });
await page.eval(`document.fonts.ready.then(() => true)`);

const { data } = await page.send('Page.printToPDF', {
  printBackground: true,
  preferCSSPageSize: true,
  displayHeaderFooter: false,
  marginTop: 0,
  marginBottom: 0,
  marginLeft: 0,
  marginRight: 0,
  scale: 1,
}, 180000);

const out = path.join(root, 'finance-map-slides.pdf');
const buf = Buffer.from(data, 'base64');
fs.writeFileSync(out, buf);
console.log(`Wrote ${path.basename(out)}: ${(buf.length / 1024 / 1024).toFixed(2)} MB`);
await browser.close();
server.close();
