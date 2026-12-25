// Builds slides.html: the whole Finance Map as a 406-card scroll deck.
// Usage: node src/slides.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const tree = JSON.parse(read('src/tree.json'));
const content = {};
for (const file of ['src/content.json', 'src/content-part1.json', 'src/content-part2.json']) {
  if (fs.existsSync(path.join(root, file))) Object.assign(content, JSON.parse(read(file)));
}
const byId = new Map(tree.map((n) => [n.id, n]));
const divisions = (byId.get(0).children || []).map((id) => byId.get(id));

// One accent per division. `c` accent, `cd` deep ground for the division title card, `t` tint for section cards.
const PAL = {
  1: { c: '#0d6b5b', cd: '#0b4f45', t: '#e2efe9' },
  62: { c: '#3548a4', cd: '#27357d', t: '#e6e9f6' },
  128: { c: '#a3560f', cd: '#84430a', t: '#f4e8d8' },
  187: { c: '#a82c48', cd: '#852037', t: '#f6e2e6' },
  254: { c: '#1b5a86', cd: '#12425f', t: '#e1edf4' },
  351: { c: '#733e92', cd: '#572c70', t: '#eee5f4' },
};
const PAPER = '#f6f1e6';
const INK = '#14161a';
const MINT = '#8fdcc9';
const DIV_TXT = '#f7f1e5';

const KINDS = { 2: 'Section', 3: 'Concept', 4: 'Sub-concept', 5: 'Sub-sub-concept', 6: 'Detail' };

const pathOf = (id) => {
  const p = [];
  let n = byId.get(id);
  while (n) { p.unshift(n); n = n.parent == null ? null : byId.get(n.parent); }
  return p;
};

const flat = [];
(function walk(id) {
  flat.push(byId.get(id));
  for (const k of byId.get(id).children || []) walk(k);
})(0);

const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const pad3 = (n) => String(n).padStart(3, '0');

function chaptersHtml(activeIdx) {
  const bars = divisions.map((d, i) => `<i${i === activeIdx ? ' class="on"' : ''} style="--ch:${PAL[d.id].c}"></i>`).join('');
  return `<span class="chapters${activeIdx < 0 ? ' all' : ''}" aria-hidden="true">${bars}</span>`;
}

const CUE = `<span class="cue">Scroll to begin <svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2.6v10.2M3.6 8.6 8 13l4.4-4.4"/></svg></span>`;

function slideHtml(node, idx) {
  const depth = node.depth;
  const full = pathOf(node.id);
  const div = depth === 0 ? null : full[1];
  const divIdx = div ? divisions.findIndex((d) => d.id === div.id) : -1;
  const pal = div ? PAL[div.id] : null;
  const exp = content[node.id] || { d: '', e: '' };
  const dark = depth <= 1;

  const bg = depth === 0 ? INK : depth === 1 ? pal.cd : depth === 2 ? pal.t : PAPER;
  const accent = depth === 0 ? MINT : depth === 1 ? DIV_TXT : pal.c;
  const barC = depth === 0 ? MINT : depth === 1 ? DIV_TXT : pal.c;
  const style = `--bg:${bg};--c:${accent};--bar:${barC}`;
  const classes = `slide ${dark ? 'dark' : 'light'} d${depth}`;

  const where = depth === 0
    ? 'Finance Map'
    : esc(div.name);
  const rubric = depth === 0 ? 'Study deck' : depth === 1 ? `Division ${divIdx + 1} of ${divisions.length}` : KINDS[depth];

  const anc = full.slice(2, -1);
  const crumb = anc.length
    ? `<p class="crumb">${anc.map((a, i) => `${i ? '<span class="sep" aria-hidden="true">›</span>' : ''}<span${i === anc.length - 1 ? ' class="near"' : ''}>${esc(a.name)}</span>`).join('')}</p>`
    : '';

  const num = pad3(idx + 1);
  const foot = chaptersHtml(divIdx) + (depth === 0 ? CUE : '');

  return `<article class="${classes}" id="s-${node.id}" data-i="${idx + 1}" data-d="${depth}" data-div="${div ? div.id : 0}" data-bar="${barC}" style="${style}" aria-labelledby="t-${node.id}">`
    + `<span class="ghost" aria-hidden="true">${num}</span>`
    + `<header class="top"><span class="where"><i class="dot" aria-hidden="true"></i>${where}</span><span class="count"><b>${num}</b> / ${flat.length}</span></header>`
    + `<div class="body">`
    + `<div class="copy"><p class="rubric">${rubric}</p><h2 class="title" id="t-${node.id}">${esc(node.name)}</h2>${crumb}<p class="def">${esc(exp.d)}</p></div>`
    + `<div class="ex"><p class="ex-label"><i aria-hidden="true"></i>Example</p><p class="ex-text">${esc(exp.e)}</p></div>`
    + `</div>`
    + `<footer class="foot">${foot}</footer>`
    + `</article>`;
}

const missing = flat.filter((n) => !content[n.id] || !content[n.id].d || !content[n.id].e).map((n) => n.id);
if (missing.length) {
  console.error(`Missing explainers/examples for ${missing.length} nodes: ${missing.join(', ')}`);
  process.exit(1);
}

const slidesHtml = flat.map(slideHtml).join('\n');
const b64 = (p) => fs.readFileSync(path.join(root, p)).toString('base64');
const sans = b64('assets/fonts/ibm-plex-sans-latin.woff2');
const serif = b64('assets/fonts/source-serif-4-latin-wght-normal.woff2');
const serifIt = b64('assets/fonts/source-serif-4-latin-wght-italic.woff2');

const html = read('src/slides-template.html')
  .replace('__SANS__', () => sans)
  .replace('__SERIF_IT__', () => serifIt)
  .replace('__SERIF__', () => serif)
  .replace('/*__SLIDES__*/', () => slidesHtml);

fs.writeFileSync(path.join(root, 'slides.html'), html);
console.log(`Built slides.html: ${flat.length} slides, ${missing.length} missing, ${(html.length / 1024).toFixed(0)} KB`);
