import fs from 'node:fs';
const t = JSON.parse(fs.readFileSync('src/tree.json', 'utf8'));
const by = new Map(t.map(n => [n.id, n]));
const desc = id => by.get(id).children.reduce((s, c) => s + 1 + desc(c), 0);
const rowsH = id => {
  let h = 0;
  const walk = n => { for (const k of n.children) { const c = by.get(k); h += c.depth === 3 ? 24 : 21; walk(c); } };
  walk(by.get(id));
  return h;
};
const GROUP_GAP = 12, TITLE_H = 22, TITLE_GAP = 4;
const groupH = g => TITLE_H + TITLE_GAP + rowsH(g) + GROUP_GAP;
const bucketH = gs => gs.reduce((s, g) => s + groupH(g), 0) - GROUP_GAP;
function balance(gs, k) {
  const w = gs.map(groupH);
  const kk = Math.min(k, gs.length);
  let best = null, bc = Infinity;
  const a = new Array(gs.length).fill(0);
  const walk = i => {
    if (i === gs.length) {
      const loads = new Array(kk).fill(0); let ord = 0;
      for (let j = 0; j < gs.length; j++) { loads[a[j]] += w[j]; ord = ord * kk + a[j]; }
      const mx = Math.max(...loads), mn = Math.min(...loads);
      const cost = mx * 1000 + (mx - mn) * 10 + (loads.some(l => l === 0) ? 1e6 : 0);
      if (cost < bc - 1e-9 || (Math.abs(cost - bc) < 1e-9 && ord < best.ord)) { bc = cost; best = { a: a.slice(), ord }; }
      return;
    }
    for (let c = 0; c < kk; c++) { a[i] = c; walk(i + 1); }
  };
  walk(0);
  const b = Array.from({ length: kk }, () => []);
  best.a.forEach((c, i) => b[c].push(gs[i]));
  return b.filter(x => x.length);
}
const divs = by.get(0).children.map(id => by.get(id));
console.log('Single-col heights per lane:');
for (const d of divs) console.log(' ', d.name.padEnd(24), 'nodes', desc(d.id), 'h', Math.round(bucketH(d.children) + 46));
console.log('\nTwo cols for every lane:');
for (const d of divs) {
  const b = balance(d.children, 2);
  console.log(' ', d.name.padEnd(24), b.map(x => x.reduce((s, g) => s + 1 + desc(g), 0)).join('/').padEnd(8), 'h', Math.round(Math.max(...b.map(bucketH)) + 46), '|', b.map(x => x.map(g => by.get(g).name).join(' + ')).join('  ||  '));
}
console.log('\nFinancial System with 3 cols:');
for (const b of balance(divs[4].children, 3)) console.log(' ', b.reduce((s, g) => s + 1 + desc(g), 0), 'rows h', Math.round(bucketH(b)), '|', b.map(g => by.get(g).name).join(' + '));
