# Finance Map

An interactive map of finance: 406 concepts across 6 divisions, every sub-section and sub-sub-section rendered in place on the map. Click any concept for a plain-English explainer and a worked example.

Live: https://frostyqatar.github.io/finance-map/

Study deck (all 406 concepts as a scroll-through slide deck, every slide with a definition and a worked example): https://frostyqatar.github.io/finance-map/slides.html

## Files

- `index.html` — the site (self-contained: inline CSS, JS, data, and embedded IBM Plex Sans; no build step to host).
- `Finance_Map_Explorer.html` — identical shipped copy of `index.html`.
- `slides.html` — self-contained scroll-snap study deck: 406 slides (one per node, depth-first tree order), per-division colour chapters, embedded IBM Plex Sans + Source Serif 4, print CSS for one 9:16 slide per page.
- `finance-map-slides.pdf` — the same deck as a 406-page vector PDF (404.9 × 720 pt, 9:16), ready for phone reading in Telegram.
- `src/template.html` — page source with placeholders for font, tree, and explainers.
- `src/tree.json` — 406-node tree (`id`, `name`, `parent`, `depth`, `children`).
- `src/content-part1.json`, `src/content-part2.json` — 406 `{d, e}` definition + example entries keyed by node id.
- `src/build.mjs` — merges the above into `index.html`; `node src/build.mjs --ship` also updates `Finance_Map_Explorer.html`.
- `src/test.mjs` — CDP interaction/coverage suite (63 checks).
- `src/slides-template.html`, `src/slides.mjs` — slide deck template + builder (`node src/slides.mjs` writes `slides.html`).
- `src/slides-check.mjs` — CDP deck suite (21 checks: coverage, fit at 320–1920 px, snap/keys, print layout; `--shots` saves screenshots).
- `src/slides-pdf.mjs` — prints `slides.html` to `finance-map-slides.pdf` via headless Chrome.
- `assets/fonts/` — embedded typefaces: `ibm-plex-sans-latin.woff2`, `source-serif-4-latin-wght-normal.woff2`, `source-serif-4-latin-wght-italic.woff2`.

## Rebuild

```powershell
node src/build.mjs --ship
node src/test.mjs
node src/slides.mjs
node src/slides-check.mjs
node src/slides-pdf.mjs
```
