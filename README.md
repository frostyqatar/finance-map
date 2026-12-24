# Finance Map

An interactive map of finance: 406 concepts across 6 divisions, every sub-section and sub-sub-section rendered in place on the map. Click any concept for a plain-English explainer and a worked example.

Live: https://frostyqatar.github.io/finance-map/

## Files

- `index.html` — the site (self-contained: inline CSS, JS, data, and embedded IBM Plex Sans; no build step to host).
- `Finance_Map_Explorer.html` — identical shipped copy of `index.html`.
- `src/template.html` — page source with placeholders for font, tree, and explainers.
- `src/tree.json` — 406-node tree (`id`, `name`, `parent`, `depth`, `children`).
- `src/content-part1.json`, `src/content-part2.json` — 406 `{d, e}` definition + example entries keyed by node id.
- `src/build.mjs` — merges the above into `index.html`; `node src/build.mjs --ship` also updates `Finance_Map_Explorer.html`.
- `src/test.mjs` — CDP interaction/coverage suite (62 checks).
- `assets/fonts/ibm-plex-sans-latin.woff2` — embedded typeface.

## Rebuild

```powershell
node src/build.mjs --ship
node src/test.mjs
```
