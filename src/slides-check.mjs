// Verification + screenshot pass for slides.html (scroll deck).
// Usage: node src/slides-check.mjs [--shots]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { Browser, sleep } = await import(pathToFileURL('C:/Users/provo/.config/opencode/skills/taste-skill/scripts/lib/cdp.mjs').href);
const shotsDir = path.join(root, '.taste-skill', 'slides-shots');
fs.mkdirSync(shotsDir, { recursive: true });
const TAKE_SHOTS = process.argv.includes('--shots');

const html = fs.readFileSync(path.join(root, 'slides.html'));
const server = http.createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(html); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;

const results = [];
const check = (name, cond, detail = '') => {
  results.push({ name, ok: !!cond, detail });
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
};

const browser = await Browser.launch({ width: 390, height: 844 });
const page = await browser.newPage({ width: 390, height: 844, dsf: 1, mobile: true });
await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
await page.goto(url, { settleMs: 1500 });

async function setView(w, h, mobile) {
  await page.setViewport({ width: w, height: h, dsf: 1, mobile: !!mobile });
  await page.eval(`window.scrollTo({ top: 0, behavior: 'instant' })`);
  await sleep(550);
}
async function goSlide(id) {
  await page.eval(`(() => { const el = document.querySelector('#s-${id}'); window.scrollTo({ top: el.offsetTop, behavior: 'instant' }); })()`);
  await sleep(450);
}
async function shot(name) {
  await page.screenshot({ path: path.join(shotsDir, name), format: 'jpeg', quality: 82 });
}

/* ---------- 1. structure ---------- */
const base = await page.eval(`(() => {
  const slides = [...document.querySelectorAll('.slide')];
  const ids = slides.map(s => Number(s.id.slice(2)));
  const titles = slides.map(s => (s.querySelector('.title') || {}).textContent || '');
  const defs = slides.map(s => (s.querySelector('.def') || {}).textContent || '');
  const exs = slides.map(s => (s.querySelector('.ex-text') || {}).textContent || '');
  const labels = slides.map(s => (s.querySelector('.ex-label') || {}).textContent || '');
  const counts = slides.map(s => (s.querySelector('.count') || {}).textContent || '');
  const bars = slides.map(s => s.querySelectorAll('.chapters i').length);
  const onBars = slides.map(s => s.querySelectorAll('.chapters i.on').length);
  const empty = slides.map((s, i) => (!titles[i].trim() || !defs[i].trim() || !exs[i].trim() || !labels[i].includes('Example')) ? i : -1).filter(i => i >= 0);
  const idSet = new Set(ids);
  const css = getComputedStyle(document.documentElement);
  const fonts = ['IBM Plex Sans', 'Source Serif 4'].map(f => ({ f, ok: [...document.fonts].some(x => x.family.includes(f) && x.status === 'loaded') }));
  return {
    slides: slides.length, unique: idSet.size, missingTree: __TREE_IDS__.filter(id => !idSet.has(id)), extra: ids.filter(id => !__TREE_IDS__.includes(id)),
    empty, labelsOk: labels.every(l => l.trim() === 'Example'),
    countsOk: counts.every((c, i) => c.replace(/\\s+/g, ' ').trim() === String(i + 1).padStart(3, '0') + ' / 406'),
    barsOk: bars.every(b => b === 6), onBarsOk: onBars.every((b, i) => b === (i === 0 ? 0 : 1)),
    snippet: { t0: titles[0], t1: titles[1], lastTitle: titles[titles.length - 1], crumbLast: (slides[slides.length - 1].querySelector('.crumb') || {}).textContent || '' },
    snap: css.scrollSnapType, scrollBehavior: css.scrollBehavior, fonts,
    titleFont: getComputedStyle(slides[3].querySelector('.title')).fontFamily,
    defFont: getComputedStyle(slides[3].querySelector('.def')).fontFamily,
    exStyle: getComputedStyle(slides[3].querySelector('.ex-text')).fontStyle,
    overflowX: document.documentElement.scrollWidth > innerWidth,
    pageH: document.documentElement.scrollHeight,
  };
})()`.replaceAll('__TREE_IDS__', JSON.stringify(JSON.parse(fs.readFileSync(path.join(root, 'src/tree.json'), 'utf8')).map((n) => n.id))));
check('406 slides, every tree node once, in tree order', base.slides === 406 && base.unique === 406 && base.missingTree.length === 0 && base.extra.length === 0, `${base.slides} slides`);
check('every slide has title, definition, Example label and example text', base.empty.length === 0 && base.labelsOk, `empty ${base.empty.slice(0, 5).join(',')}`);
check('every slide is numbered 001..406 / 406', base.countsOk);
check('each slide carries 6 chapter bars, active one only off the cover', base.barsOk && base.onBarsOk, '6 bars per slide; one active bar off the cover');
check('fonts loaded: IBM Plex Sans + Source Serif 4 (roman + italic example)', base.fonts.every((f) => f.ok) && base.titleFont.includes('Source Serif 4') && base.defFont.includes('Source Serif 4') && base.exStyle === 'italic', JSON.stringify(base.fonts));
check('scroll-snap y mandatory + smooth scrolling active', base.snap.includes('y') && base.snap.includes('mandatory') && base.scrollBehavior === 'smooth', `${base.snap} / ${base.scrollBehavior}`);
check('no horizontal overflow on phone', !base.overflowX);
console.log('SNIPPET', JSON.stringify(base.snippet));

/* ---------- 2. mobile fit across screens (no clipped slides) ---------- */
for (const [w, h, mob] of [[390, 844, true], [360, 740, true], [320, 568, true], [768, 1024, false]]) {
  await setView(w, h, mob);
  const fit = await page.eval(`(() => {
    const slides = [...document.querySelectorAll('.slide')];
    const bad = [];
    slides.forEach((s, i) => {
      const over = s.scrollHeight - s.clientHeight;
      if (over > 1) bad.push({ i: i + 1, name: s.querySelector('.title').textContent, over });
    });
    return { badCount: bad.length, worst: bad.sort((a, b) => b.over - a.over).slice(0, 4), overX: document.documentElement.scrollWidth > innerWidth };
  })()`);
  check(`${w}x${h}: every slide fits its screen (no clipping)`, fit.badCount === 0 && !fit.overX, fit.badCount ? JSON.stringify(fit.worst) : 'all fit');
}

/* ---------- 3. desktop fit ---------- */
for (const [w, h] of [[1440, 900], [1280, 800], [1024, 768], [1920, 1080]]) {
  await setView(w, h, false);
  const fit = await page.eval(`(() => {
    const slides = [...document.querySelectorAll('.slide')];
    const bad = [];
    slides.forEach((s, i) => { const over = s.scrollHeight - s.clientHeight; if (over > 1) bad.push({ i: i + 1, name: s.querySelector('.title').textContent, over }); });
    const cols = getComputedStyle(slides[15].querySelector('.body')).gridTemplateColumns.split(' ').length;
    return { badCount: bad.length, worst: bad.sort((a, b) => b.over - a.over).slice(0, 3), cols, overX: document.documentElement.scrollWidth > innerWidth };
  })()`);
  check(`${w}x${h}: desktop two-column slides fit + no overflow`, fit.badCount === 0 && !fit.overX && fit.cols === 2, `${fit.badCount ? JSON.stringify(fit.worst) : 'all fit'}; cols=${fit.cols}`);
}

/* ---------- 4. scroll, snap, progress, keyboard ---------- */
await setView(390, 844, true);
const st0 = await page.eval(`({ y: Math.round(scrollY), bar: document.getElementById('bar').style.transform, color: document.getElementById('bar').style.backgroundColor })`);
await page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 195, y: 420, deltaX: 0, deltaY: 700 });
await sleep(900);
const st1 = await page.eval(`({ y: Math.round(scrollY), top2: document.querySelectorAll('.slide')[1].offsetTop, bar: document.getElementById('bar').style.transform, color: document.getElementById('bar').style.backgroundColor })`);
check('one downward wheel gesture lands exactly on slide 2', Math.abs(st1.y - st1.top2) <= 2, `y=${st0.y} -> ${st1.y} (slide 2 top ${st1.top2})`);
check('progress bar advances from 0 and switches to the new chapter colour', st0.bar.includes('scaleX(0)') && !st1.bar.includes('scaleX(0)') && st1.color !== st0.color, `${st0.color} -> ${st1.color} | ${st1.bar}`);

await page.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'ArrowDown', code: 'ArrowDown', windowsVirtualKeyCode: 40, nativeVirtualKeyCode: 40 });
await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowDown', code: 'ArrowDown', windowsVirtualKeyCode: 40, nativeVirtualKeyCode: 40 });
await sleep(950);
const st2 = await page.eval(`({ y: Math.round(scrollY), top3: document.querySelectorAll('.slide')[2].offsetTop })`);
check('ArrowDown moves to slide 3', Math.abs(st2.y - st2.top3) <= 2, `y=${st2.y} (slide 3 top ${st2.top3})`);

await page.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'End', code: 'End', windowsVirtualKeyCode: 35, nativeVirtualKeyCode: 35 });
await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'End', code: 'End', windowsVirtualKeyCode: 35, nativeVirtualKeyCode: 35 });
await sleep(1600);
const st3 = await page.eval(`(() => { const s = [...document.querySelectorAll('.slide')].pop(); return { y: Math.round(scrollY), top: s.offsetTop, title: s.querySelector('.title').textContent, bar: document.getElementById('bar').style.transform }; })()`);
check('End jumps to slide 406 (last)', Math.abs(st3.y - st3.top) <= 2 && st3.title === base.snippet.lastTitle, `${st3.title} @${st3.y} bar=${st3.bar}`);

await page.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Home', code: 'Home', windowsVirtualKeyCode: 36, nativeVirtualKeyCode: 36 });
await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Home', code: 'Home', windowsVirtualKeyCode: 36, nativeVirtualKeyCode: 36 });
await sleep(1600);
const st4 = await page.eval(`({ y: Math.round(scrollY) })`);
check('Home returns to the cover', st4.y <= 2, `y=${st4.y}`);

/* ---------- 5. screenshots ---------- */
if (TAKE_SHOTS) {
  const mobileShots = [
    ['m-01-cover.jpg', 0], ['m-02-division.jpg', 1], ['m-04-group.jpg', 2], ['m-05-concept.jpg', 3],
    ['m-sub-concept.jpg', 4], ['m-deep-ipo.jpg', 268], ['m-division-system.jpg', 254], ['m-specialized.jpg', 351], ['m-long-title.jpg', 349], ['m-last.jpg', 405],
  ];
  await setView(390, 844, true);
  for (const [name, id] of mobileShots) { await goSlide(id); await shot(name); }
  await setView(360, 640, true);
  await goSlide(268); await shot('m-small-ipo.jpg');
  await setView(1440, 900, false);
  for (const [name, id] of [['d-01-cover.jpg', 0], ['d-02-division.jpg', 1], ['d-05-concept.jpg', 3], ['d-deep-ipo.jpg', 268], ['d-long-title.jpg', 349], ['d-group.jpg', 2], ['d-division-system.jpg', 254]]) { await goSlide(id); await shot(name); }
}

/* ---------- 6. print-layout fit (540x960 pages) ---------- */
await page.send('Emulation.setEmulatedMedia', { media: 'print' });
await page.setViewport({ width: 540, height: 960, dsf: 1, mobile: false });
await sleep(500);
const pfit = await page.eval(`(() => {
  const slides = [...document.querySelectorAll('.slide')];
  const bad = [];
  slides.forEach((s, i) => { const over = s.scrollHeight - s.clientHeight; if (over > 1) bad.push({ i: i + 1, name: s.querySelector('.title').textContent, over, h: s.scrollHeight }); });
  const s = slides[3];
  return { badCount: bad.length, worst: bad.sort((a, b) => b.over - a.over).slice(0, 5), h: s.getBoundingClientRect().height, w: s.getBoundingClientRect().width, title: getComputedStyle(s.querySelector('.title')).fontSize, def: getComputedStyle(s.querySelector('.def')).fontSize, bg: getComputedStyle(s).backgroundColor };
})()`);
check('print layout: 540x960 pages, every slide fits one page', pfit.badCount === 0 && Math.round(pfit.h) === 960 && Math.round(pfit.w) === 540, pfit.badCount ? JSON.stringify(pfit.worst) : `h=${pfit.h} w=${pfit.w} title=${pfit.title} def=${pfit.def}`);
await page.send('Emulation.setEmulatedMedia', { media: '' });
if (TAKE_SHOTS) {
  await page.setViewport({ width: 540, height: 960, dsf: 1, mobile: false });
  await sleep(300);
  // stay in print emulation for print-styled screenshots
  await page.send('Emulation.setEmulatedMedia', { media: 'print' });
  for (const [name, id] of [['p-cover.jpg', 0], ['p-division.jpg', 1], ['p-concept.jpg', 3], ['p-ipo.jpg', 268], ['p-long-title.jpg', 349]]) {
    await page.eval(`(() => { const el = document.querySelector('#s-${id}'); window.scrollTo({ top: el.offsetTop, behavior: 'instant' }); })()`);
    await sleep(300);
    await page.screenshot({ path: path.join(shotsDir, name), format: 'jpeg', quality: 84 });
  }
  await page.send('Emulation.setEmulatedMedia', { media: '' });
}

console.log('\nCONSOLE ERRORS:', page.consoleErrors.length ? page.consoleErrors : 'none');
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed${failed.length ? ' — FAILED: ' + failed.map((f) => f.name).join('; ') : ''}`);
fs.writeFileSync(path.join(shotsDir, 'report.json'), JSON.stringify({ base, results, pfit, consoleErrors: page.consoleErrors }, null, 2));
await browser.close();
server.close();
process.exit(failed.length ? 1 : 0);
