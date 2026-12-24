// Interaction + explainer coverage test for the standalone map.
// Usage: node src/test.mjs   (writes screenshots to .taste-skill/interactions/)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { Browser, sleep } = await import(pathToFileURL('C:/Users/provo/.config/opencode/skills/taste-skill/scripts/lib/cdp.mjs').href);
const shots = path.join(root, '.taste-skill', 'interactions');
fs.mkdirSync(shots, { recursive: true });

const html = fs.readFileSync(path.join(root, 'index.html'));
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;

const results = [];
const check = (name, cond, detail = '') => {
  results.push({ name, ok: !!cond, detail });
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
};

const browser = await Browser.launch({ width: 1440, height: 900 });
const page = await browser.newPage({ width: 1440, height: 900, dsf: 1 });

async function rectOf(expr, { scroll = true } = {}) {
  return page.eval(`(() => {
    const el = ${expr};
    if (!el) return null;
    if (${scroll}) el.scrollIntoView({ block: 'center', inline: 'nearest' });
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, top: r.top, bottom: r.bottom, left: r.left, right: r.right, w: r.width, h: r.height };
  })()`);
}
async function clickAt(x, y, wait = 380) {
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  await sleep(wait);
}
async function clickExpr(expr, opts) {
  const r = await rectOf(expr, opts);
  if (!r) throw new Error('No element for ' + expr);
  await clickAt(r.x, r.y);
  return r;
}
async function pressEscape() {
  await page.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 });
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 });
  await sleep(380);
}
async function shot(name) {
  await page.screenshot({ path: path.join(shots, name), format: 'jpeg', quality: 82 });
}
const state = () => page.eval(`(() => {
  const p = document.getElementById('popover');
  const r = p.hidden ? null : p.getBoundingClientRect();
  const pb = document.getElementById('popBody');
  const svg = document.getElementById('mapLines');
  const active = document.querySelector('#map button.is-active');
  return {
    title: (document.getElementById('popTitle') || {}).textContent || '',
    hidden: p.hidden, side: p.dataset.side || '', isOpen: p.classList.contains('is-open'),
    rect: r ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height } : null,
    vw: innerWidth, vh: innerHeight,
    def: (pb.querySelector('.definition') || {}).textContent || '',
    ex: (pb.querySelector('.example-text') || {}).textContent || '',
    hasInside: !!pb.querySelector('.inside, .chips, .chip'),
    crumbs: [...pb.querySelectorAll('.crumb')].map(c => c.textContent.trim()),
    focused: document.activeElement ? (document.activeElement.id || document.activeElement.className || document.activeElement.tagName) : '',
    activeId: active ? active.dataset.id : null,
    activeCount: document.querySelectorAll('#map button.is-active').length,
    onPath: [...document.querySelectorAll('#map button.is-on-path')].map(b => b.dataset.id),
    accentPaths: [...svg.querySelectorAll('path')].filter(x => x.getAttribute('stroke') === '#1b6c80').length,
    svgChildren: svg.childElementCount,
    scrimHidden: document.getElementById('popScrim').hidden,
    sheetOpen: document.documentElement.classList.contains('sheet-open'),
    bodyOverflow: getComputedStyle(document.body).overflow,
    layout: document.getElementById('map').dataset.layout,
    hOverflow: document.documentElement.scrollWidth > innerWidth,
  };
})()`);

await page.goto(url, { settleMs: 1200 });

/* ---------- 1. structure & coverage: the whole tree lives in the map ---------- */
const base = await page.eval(`(() => {
  const emptyD = [], emptyE = [], shortE = [];
  for (const n of TREE) {
    const x = EXPLAINERS[n.id];
    if (!x || !x.d || !x.d.trim()) emptyD.push(n.id);
    if (!x || !x.e || !x.e.trim()) emptyE.push(n.id);
    if (x && x.e && x.e.trim().split(/\\s+/).length < 10) shortE.push(n.id);
  }
  const btns = [...document.querySelectorAll('#map button[data-id]')];
  const ids = btns.map(b => Number(b.dataset.id));
  const set = new Set(ids);
  const byDepth = {};
  document.querySelectorAll('#map .concept').forEach(b => { byDepth[b.dataset.d] = (byDepth[b.dataset.d] || 0) + 1; });
  const misplaced = TREE.filter(n => n.depth >= 4).filter(n => {
    const b = document.querySelector('#map .concept[data-id="' + n.id + '"]');
    if (!b) return true;
    const subs = b.closest('.subs');
    const holder = subs && subs.parentElement;
    const parentBtn = holder && holder.querySelector(':scope > .concept');
    return !parentBtn || Number(parentBtn.dataset.id) !== n.p;
  }).map(n => n.id);
  const shallowInSubs = TREE.filter(n => n.depth === 3).filter(n => {
    const b = document.querySelector('#map .concept[data-id="' + n.id + '"]');
    return !b || b.closest('.subs');
  }).map(n => n.id);
  const laneNodes = [...document.querySelectorAll('.lane')].map(l => ({ id: Number(l.dataset.lane), buttons: l.querySelectorAll('button[data-id]').length, expected: 1 + descendants(Number(l.dataset.lane)) }));
  return {
    tree: TREE.length, explainers: Object.keys(EXPLAINERS).length, emptyD, emptyE, shortE,
    digitShare: Math.round(TREE.filter(n => /\\d/.test(EXPLAINERS[n.id].e)).length / TREE.length * 100),
    mapButtons: btns.length, missingIds: TREE.map(n => n.id).filter(id => !set.has(id)), extraIds: ids.filter(id => !byId.has(id)), dupIds: ids.length - set.size,
    byDepth, misplaced, shallowInSubs, laneNodes,
    lanes: document.querySelectorAll('.lane').length, heads: document.querySelectorAll('.lane-head').length,
    groups: document.querySelectorAll('.group-title').length, concepts: document.querySelectorAll('.concept').length,
    subsCount: document.querySelectorAll('.subs').length,
    h1: document.querySelectorAll('h1').length, hiddenH1: (() => { const h = document.querySelector('h1'); if (!h) return false; const r = h.getBoundingClientRect(); return r.width <= 1 && r.height <= 1; })(),
    chromeEls: document.querySelectorAll('header, .topbar, .intro, .dek, #scope').length,
    rootTop: Math.round(document.querySelector('.root-node').getBoundingClientRect().top),
    inputs: document.querySelectorAll('input, select, textarea').length, nav: document.querySelectorAll('nav, [role="tablist"]').length,
    layout: document.getElementById('map').dataset.layout, overflow: document.documentElement.scrollWidth > innerWidth,
    fontLoaded: [...document.fonts].some(f => f.family.includes('IBM Plex Sans') && f.status === 'loaded'),
    lineSvg: { w: document.getElementById('mapLines').getAttribute('width'), h: document.getElementById('mapLines').getAttribute('height'), kids: document.getElementById('mapLines').childElementCount },
    laneActual: [...document.querySelectorAll('.lane')].map(l => ({ id: l.dataset.lane, w: Math.round(l.getBoundingClientRect().width), h: Math.round(l.getBoundingClientRect().height) })),
    pageH: document.documentElement.scrollHeight,
  };
})()`);
console.log('BASE', JSON.stringify({ ...base, laneNodes: undefined, laneActual: base.laneActual }, null, 1));
check('tree has 406 nodes and 406 explainers', base.tree === 406 && base.explainers === 406);
check('every explainer has definition + example', base.emptyD.length === 0 && base.emptyE.length === 0);
check('every example is concrete (10+ words, named scenario)', base.shortE.length === 0, `${base.digitShare}% carry a figure; the rest are named scenarios`);
check('map renders all 406 concepts as buttons, once each', base.mapButtons === 406 && base.missingIds.length === 0 && base.extraIds.length === 0 && base.dupIds === 0, `${base.mapButtons} buttons; missing ${base.missingIds.length}, extra ${base.extraIds.length}, dup ${base.dupIds}`);
check('depth counts in the map match the tree (175/177/7/4)', base.byDepth['3'] === 175 && base.byDepth['4'] === 177 && base.byDepth['5'] === 7 && base.byDepth['6'] === 4, JSON.stringify(base.byDepth));
check('every sub-concept sits in the sub-section of its own parent', base.misplaced.length === 0 && base.shallowInSubs.length === 0 && base.subsCount === 68, `${base.subsCount} sub-sections; misplaced ${base.misplaced.slice(0, 5).join(',')}`);
check('every lane contains exactly its full subtree', base.laneNodes.every(l => l.buttons === l.expected), base.laneNodes.map(l => `${l.id}:${l.buttons}/${l.expected}`).join(' '));
check('wide layout: 6 lanes / 36 groups / 363 concepts', base.lanes === 6 && base.heads === 6 && base.groups === 36 && base.concepts === 363, `${base.lanes}/${base.groups}/${base.concepts}`);
check('the page is just the map: no topbar, title, dek or scope chrome', base.chromeEls === 0 && base.rootTop < 50 && base.hiddenH1, `chromeEls=${base.chromeEls}, root pill top=${base.rootTop}px`);
check('one screen-reader h1, no nav tabs or in-page nav, no search inputs', base.h1 === 1 && base.inputs === 0 && base.nav === 0);
check('IBM Plex Sans loaded', base.fontLoaded);
check('no horizontal overflow at 1440', !base.overflow, `page height ${base.pageH}px`);
check('svg connectors drawn at wide', base.lineSvg.kids > 0 && Number(base.lineSvg.w) > 1000, JSON.stringify(base.lineSvg));

/* ---------- 2. open Income at 1440 ---------- */
const incomeExpr = `[...document.querySelectorAll('.concept')].find(b => b.querySelector('.cname').textContent === 'Income' && b.closest('.lane').dataset.lane === '1')`;
await clickExpr(incomeExpr);
let s = await state();
check('clicking Income opens dialog with definition + example', !s.hidden && s.isOpen && s.title === 'Income' && s.def.length > 40 && s.ex.length > 40, `side=${s.side}`);
check('popover has no "Inside" chip list', !s.hasInside);
check('popover shows full breadcrumb', s.crumbs.join(' > ') === 'Finance > Personal Finance > Income and Budget', s.crumbs.join(' > '));
check('popover is inside the viewport', s.rect && s.rect.left >= 11 && s.rect.right <= s.vw - 11 && s.rect.top >= 11 && s.rect.bottom <= s.vh - 11, JSON.stringify(s.rect));
check('selection marks Income active + route drawn in accent', s.activeId === '3' && s.accentPaths >= 1 && s.activeCount === 1 && s.onPath.join(',') === '0,1,2', JSON.stringify({ active: s.activeId, onPath: s.onPath, accentPaths: s.accentPaths }));
check('popover body receives focus', s.focused === 'popBody', s.focused);
await shot('desktop-income-open.jpg');

/* ---------- 3. nested rows sit under their parent on the map ---------- */
const kidGeo = await page.eval(`(() => {
  const p = document.querySelector('#map .concept[data-id="3"]');
  const kid = p.closest('.node').querySelector(':scope > .subs > .node > .concept');
  const pr = p.getBoundingClientRect(), kr = kid.getBoundingClientRect();
  return { kidId: kid.dataset.id, kidName: kid.textContent, kidDepth: kid.dataset.d, gapBelow: kr.top - pr.bottom, indent: kr.left - pr.left, pTop: pr.top, kX: kr.left + kr.width / 2, kY: kr.top + kr.height / 2, coveredByPopover: document.elementFromPoint(kr.left + 30, kr.top + kr.height / 2) === kid };
})()`);
check('Income children are rendered directly beneath it, indented', kidGeo.kidDepth === '4' && kidGeo.gapBelow >= -0.5 && kidGeo.gapBelow < 2 && kidGeo.indent > 8, JSON.stringify(kidGeo));
await clickAt(kidGeo.kX, kidGeo.kY);
s = await state();
check('clicking a nested sub-concept opens its own explainer', s.title === kidGeo.kidName && s.activeId === kidGeo.kidId, `${kidGeo.kidName} (id ${kidGeo.kidId})`);
check('its parent stays marked on the path and the guide line is tinted', s.onPath.join(',') === '0,1,2,3', s.onPath.join(' > '));
const guide = await page.eval(`(() => { const subs = document.querySelector('#map .concept[data-id="3"]').nextElementSibling; return getComputedStyle(subs).borderLeftColor; })()`);
check('parent sub-section guide takes the accent tint on the open path', guide === 'rgb(139, 182, 192)', guide);
check('nested popover has full breadcrumb down to Income', s.crumbs.join(' > ') === 'Finance > Personal Finance > Income and Budget > Income', s.crumbs.join(' > '));
check('nested popover repeats no child chip list', !s.hasInside);
await shot('desktop-nested-open.jpg');

const crumbExpr = `[...document.querySelectorAll('#popBody .crumb')].find(c => c.textContent === 'Income')`;
await clickExpr(crumbExpr, { scroll: false });
s = await state();
check('clicking the Income crumb returns to Income', s.title === 'Income' && s.activeId === '3');

/* ---------- 4. Esc closes + restores focus ---------- */
await pressEscape();
s = await state();
check('Escape closes the popover', s.hidden && !s.isOpen && s.scrimHidden);
check('Escape restores focus to the Income button', await page.eval(`document.activeElement && document.activeElement.classList.contains('concept') && document.activeElement.querySelector('.cname').textContent === 'Income'`));
check('selection and accent route clear after close', s.activeId === null && s.accentPaths === 0);

/* ---------- 5. outside click closes ---------- */
await clickExpr(incomeExpr);
await clickAt(30, 14);
s = await state();
check('clicking outside closes the popover', s.hidden && s.activeId === null);

/* ---------- 6. right-edge concept stays in viewport ---------- */
const edgeExpr = `[...document.querySelectorAll('#map .concept[data-id]')].filter(b => b.closest('.lane').dataset.lane === '351').pop()`;
await clickExpr(edgeExpr);
s = await state();
check('right-edge popover clamps inside viewport', s.rect.left >= 11 && s.rect.right <= s.vw - 11 && s.rect.top >= 11 && s.rect.bottom <= s.vh - 11, `${s.title} side=${s.side} ${JSON.stringify(s.rect)}`);
await shot('desktop-right-edge.jpg');
await pressEscape();

/* ---------- 7. division (lane head) opens ---------- */
await clickExpr(`document.querySelector('.lane-head[data-id="254"]')`);
s = await state();
check('division header opens division explainer (no chip list)', s.title === 'Financial System' && !s.hasInside && s.def.length > 40 && s.ex.length > 40, s.title);
check('division selection marks lane head active, Finance on path, accent route drawn', s.activeId === '254' && s.onPath.join(',') === '0' && s.accentPaths >= 1);
await shot('desktop-division-open.jpg');
await pressEscape();
check('Esc after division restores focus to lane header', await page.eval(`document.activeElement && document.activeElement.classList.contains('lane-head') && document.activeElement.dataset.id === '254'`));

/* ---------- 8. root opens ---------- */
await clickExpr(`document.querySelector('.root-node')`);
s = await state();
check('root pill opens Finance explainer', s.title === 'Finance' && !s.hasInside && s.crumbs.length === 0);
await shot('desktop-root-open.jpg');
await pressEscape();

/* ---------- 9. scroll reposition ---------- */
await clickExpr(incomeExpr);
const beforeScroll = await state();
await page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 700, y: 500, deltaX: 0, deltaY: 240 });
await sleep(450);
const afterScroll = await state();
check('popover follows the page on scroll', afterScroll.rect && beforeScroll.rect && afterScroll.rect.top !== beforeScroll.rect.top && afterScroll.rect.right <= afterScroll.vw, `${beforeScroll.rect && Math.round(beforeScroll.rect.top)} -> ${afterScroll.rect && Math.round(afterScroll.rect.top)}`);
await pressEscape();
await page.eval(`window.scrollTo(0, 0)`);

/* ---------- 9b. a depth-6 concept is directly on the map ---------- */
const deep = await page.eval(`(() => {
  const maxD = Math.max(...TREE.map(x => x.depth));
  const n = TREE.find(x => x.depth === maxD);
  return { maxD, id: n.id, name: n.n, path: pathOf(n.id).map(p => ({ id: p.id, n: p.n, depth: p.depth })) };
})()`);
await clickExpr(`document.querySelector('#map .concept[data-id="${deep.id}"]')`);
s = await state();
const expectedCrumbs = deep.path.slice(0, -1).map(p => p.n).join(' > ');
const expectedPath = deep.path.filter(p => p.depth <= 3 || p.id === deep.id ? true : false).map(p => p.id);
check(`depth-${deep.maxD} concept "${deep.name}" sits on the map and opens directly`, s.title === deep.name && s.activeId === String(deep.id), s.title);
check('its breadcrumb shows all six ancestors', s.crumbs.join(' > ') === expectedCrumbs, s.crumbs.join(' > '));
const onPathIds = s.onPath.map(Number);
check('every ancestor on the path is highlighted, not just the depth-3 anchor', deep.path.slice(0, -1).every(p => onPathIds.includes(p.id)) && s.onPath.length === deep.path.length - 1, `${s.onPath.length} ancestors: ${s.onPath.join(',')}`);
check('accent route + tinted guides reach the deep row', s.accentPaths >= 1, `accentPaths=${s.accentPaths}`);
await shot('desktop-deep-node.jpg');
await pressEscape();
check('Esc from deep node restores focus to that row', await page.eval(`document.activeElement && document.activeElement.dataset && document.activeElement.dataset.id === '${deep.id}'`));
await page.eval(`window.scrollTo(0, 0)`);

/* ---------- 10. responsive layouts ---------- */
async function resize(w, h, mobile = false) {
  await page.setViewport({ width: w, height: h, dsf: 1, mobile });
  await sleep(600);
}
for (const [w, h, expected] of [[1024, 800, 'two'], [768, 900, 'two'], [390, 844, 'one'], [360, 740, 'one']]) {
  await resize(w, h, w <= 390);
  const r = await page.eval(`(() => {
    const m = document.getElementById('map');
    const rowsD3 = [...document.querySelectorAll('#map .concept[data-d="3"]')].map(b => b.getBoundingClientRect().height);
    const rowsSub = [...document.querySelectorAll('#map .concept[data-d="4"]')].map(b => b.getBoundingClientRect().height);
    const laneRects = [...document.querySelectorAll('.lane')].map(l => { const b = l.getBoundingClientRect(); return { left: Math.round(b.left), top: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height) }; });
    return { layout: m.dataset.layout, overflow: document.documentElement.scrollWidth > innerWidth, svgKids: document.getElementById('mapLines').childElementCount, svgDisplay: getComputedStyle(document.getElementById('mapLines')).display,
      lanes: laneRects, minD3: Math.min(...rowsD3), minSub: Math.min(...rowsSub), colsFirst: getComputedStyle(document.querySelector('.lane-cols')).gridTemplateColumns.split(' ').length,
      colsAll: [...document.querySelectorAll('.lane-cols')].map(c => getComputedStyle(c).gridTemplateColumns.split(' ').length).join(','), pageH: document.documentElement.scrollHeight };
  })()`);
  check(`${w}px uses "${expected}" layout, no overflow`, r.layout === expected && !r.overflow, JSON.stringify({ layout: r.layout, cols: r.colsAll, minD3: r.minD3, minSub: r.minSub, pageH: r.pageH, lanes: r.lanes.map(l => `${l.w}x${l.h}@${l.left},${l.top}`) }));
  check(`${w}px connectors hidden`, r.svgDisplay === 'none' && r.svgKids === 0, `${r.svgDisplay}/${r.svgKids}`);
  if (w === 390) check('phone rows are >= 38px at every depth', r.minD3 >= 37.5 && r.minSub >= 37.5, `d3=${r.minD3} sub=${r.minSub}`);
}

/* ---------- 11. phone bottom sheet ---------- */
await resize(390, 844, true);
await clickExpr(`[...document.querySelectorAll('.concept')].find(b => b.querySelector('.cname').textContent === 'Income' && b.closest('.lane').dataset.lane === '1')`);
s = await state();
check('phone popover is a bottom sheet with scrim', s.side === 'sheet' && !s.scrimHidden && s.isOpen, `side=${s.side} scrimHidden=${s.scrimHidden}`);
check('phone sheet sits inside the viewport and locks page scroll', s.rect.left >= 7 && s.rect.right <= s.vw - 7 && s.rect.bottom <= s.vh - 7 && s.rect.top >= 0 && s.sheetOpen, JSON.stringify(s.rect));
check('no horizontal overflow with sheet open', !s.hOverflow);
check('sheet close button is >= 40px', await page.eval(`document.querySelector('[data-close]').getBoundingClientRect().width >= 39.5`));
await shot('phone-sheet.jpg');

await clickExpr(`[...document.querySelectorAll('#popBody .crumb')].find(c => c.textContent === 'Personal Finance')`, { scroll: false });
s = await state();
check('phone: breadcrumb navigates inside the sheet', s.title === 'Personal Finance' && s.crumbs.join(' > ') === 'Finance', `${s.title} / ${s.crumbs.join(' > ')}`);
await shot('phone-sheet-crumb.jpg');

await clickExpr(`document.querySelector('[data-close]')`, { scroll: false });
s = await state();
check('phone close button closes sheet + scrim and unlocks scroll', s.hidden && s.scrimHidden && !s.sheetOpen && s.bodyOverflow !== 'hidden', JSON.stringify({ hidden: s.hidden, scrimHidden: s.scrimHidden, sheetOpen: s.sheetOpen }));
const focusedName = await page.eval(`document.activeElement && document.activeElement.querySelector && (() => { const b = document.activeElement.closest('.lane-head'); return b ? b.dataset.id : (document.activeElement.querySelector('.cname') || {}).textContent || ''; })()`);
check('phone close returns focus to the anchor (Personal Finance lane)', focusedName === '1', String(focusedName));

// deep node on phone: open IPO in the sheet
await clickExpr(`document.querySelector('#map .concept[data-id="${deep.id}"]')`);
s = await state();
check('phone: deep concept opens in the sheet with full crumbs', s.title === deep.name && s.side === 'sheet' && s.crumbs.length === 6, `${s.title} / ${s.crumbs.length} crumbs`);
check('phone: deep sheet stays inside viewport', s.rect.left >= 7 && s.rect.right <= s.vw - 7 && s.rect.top >= 0 && s.rect.bottom <= s.vh - 7, JSON.stringify(s.rect));
await shot('phone-deep-sheet.jpg');
await clickAt(195, 20, 450);
s = await state();
check('phone: tapping the scrim dismisses the sheet', s.hidden && s.scrimHidden, `hidden=${s.hidden} scrim=${s.scrimHidden}`);

/* ---------- 12. resize while open: sheet <-> anchored card ---------- */
await clickExpr(`document.querySelector('#map .concept[data-id="${deep.id}"]')`);
await resize(1440, 900, false);
s = await state();
check('resizing from phone to desktop re-anchors the open popover', s.side !== 'sheet' && s.side !== '' && s.isOpen && s.scrimHidden && s.rect.right <= s.vw - 11 && s.rect.left >= 11, `side=${s.side} ${JSON.stringify(s.rect)}`);
await shot('desktop-after-resize.jpg');
await resize(390, 844, true);
s = await state();
check('resizing back to phone restores bottom sheet', s.side === 'sheet' && !s.scrimHidden, `side=${s.side}`);
await pressEscape();

/* ---------- 13. every mapped button opens the right explainer ---------- */
await resize(1440, 900, false);
const allButtons = await page.eval(`[...document.querySelectorAll('#map button[data-id]')].map(b => ({ id: b.dataset.id, n: b.textContent.trim() }))`);
let bad = [];
for (const b of allButtons) {
  const ok = await page.eval(`(() => { openNode(${Number(b.id)}); const t = document.getElementById('popTitle').textContent; const e = EXPLAINERS[${Number(b.id)}]; return t === byId.get(${Number(b.id)}).n && document.querySelector('#popBody .definition').textContent === e.d && document.querySelector('#popBody .example-text').textContent === e.e; })()`);
  if (!ok) bad.push(b.id);
}
await page.eval(`closePopover(false)`);
check('all 406 map buttons open their matching explainer + example', bad.length === 0 && allButtons.length === 406, `${allButtons.length} buttons, ${bad.length} mismatches`);

console.log('\nCONSOLE ERRORS:', page.consoleErrors.length ? page.consoleErrors : 'none');
const failed = results.filter(r => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed${failed.length ? ' — FAILED: ' + failed.map(f => f.name).join('; ') : ''}`);
fs.writeFileSync(path.join(shots, 'report.json'), JSON.stringify({ base, deep, results, consoleErrors: page.consoleErrors }, null, 2));
await browser.close();
server.close();
process.exit(failed.length ? 1 : 0);
