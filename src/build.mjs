import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const exists = (p) => fs.existsSync(path.join(root, p));
const draft = process.argv.includes('--draft');
const ship = process.argv.includes('--ship');

const nodes = JSON.parse(read('src/tree.json'));
const content = {};
for (const file of ['src/content.json', 'src/content-part1.json', 'src/content-part2.json']) {
  if (exists(file)) Object.assign(content, JSON.parse(read(file)));
}
const old = JSON.parse(read('src/old-desc.json'));
const missing = [];
for (const n of nodes) {
  if (!content[n.id] || !content[n.id].d || !content[n.id].e) {
    missing.push(n.id);
    content[n.id] = {
      d: (content[n.id] && content[n.id].d) || old[n.name] || 'Explainer pending.',
      e: (content[n.id] && content[n.id].e) || 'Example pending.',
    };
  }
}
if (missing.length && !draft) {
  console.error(`Missing explainers for ${missing.length} nodes: ${missing.join(', ')}`);
  process.exit(1);
}

const compact = nodes.map((n) => ({ id: n.id, n: n.name, p: n.parent, c: n.children }));
const font = fs.readFileSync(path.join(root, 'assets/fonts/ibm-plex-sans-latin.woff2')).toString('base64');
const safe = (s) => s.replace(/<\//g, '<\\/');
let html = read('src/template.html')
  .replaceAll('__FONT_B64__', font)
  .replace('/*__TREE_JSON__*/', () => safe(JSON.stringify(compact)))
  .replace('/*__CONTENT_JSON__*/', () => safe(JSON.stringify(content)));

fs.writeFileSync(path.join(root, 'index.html'), html);
if (ship) fs.writeFileSync(path.join(root, 'Finance_Map_Explorer.html'), html);
console.log(`Built ${ship ? 'index.html + Finance_Map_Explorer.html' : 'index.html'}: ${nodes.length} nodes, ${Object.keys(content).length} explainers, ${missing.length} missing, ${(html.length / 1024).toFixed(0)} KB${draft ? ' (draft)' : ''}`);
