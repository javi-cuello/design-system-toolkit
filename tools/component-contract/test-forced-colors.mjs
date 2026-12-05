#!/usr/bin/env node
/* tools/component-contract/test-forced-colors.mjs — a stroke css.mjs draws as a box-shadow still draws in forced
   colours, where it drew before. Forced colours drop every shadow and paint outlines in the system colour (MDN,
   forced-colors), so css.mjs writes a transparent outline beside each all-round shadow ring; this renders one box per
   alignment in headless Chrome with forced colours off and on, and compares the dark pixels across its middle row:
   each edge drawn (each run of them), where it was. And a box ringed while focused by a box of its own (::after) keeps
   that transparent outline at focus, so forced colours still draw its stroke beside the ring. */
import fs from 'node:fs';
import { toCss } from './to-code.mjs';
import { findChrome, launch, pageTarget, attach, navigate, media, viewport, screenshot, forceState } from '../shared/cdp.mjs';
import { png } from '../parity/shots.mjs';

let n = 0, bad = 0;
const ok = (name, cond, more = '') => { n++; if (!cond) bad++; console.log(`${cond ? 'ok' : 'not ok'} ${name}${cond ? '' : ` ${more}`}`); };
if (!fs.existsSync(findChrome())) { console.log('skip: no Chrome'); process.exit(77); } // a skip: bin/check says "skip", never "ok"

const naming = { naming: { kind: 'class', prefix: 'ds-', part: '__' } };
// (the outside ring beside an effect style is a shadow layer; alone it is an outline already, nothing to test)
const cases = [['inside', 2, null], ['center', 1.5, null], ['outside', 2, 'Elevation/none']];
// the dark pixels across a row, as runs: each edge drawn, [first x, last x]
const runs = (shot, y) => {
  const { width: W, channels, data } = png(Buffer.from(shot, 'base64')), out = [];
  for (let x = 0; x < W; x++) { const i = (y * W + x) * channels; if (data[i] + data[i + 1] + data[i + 2] < 384) { const r = out.at(-1); if (r && r[1] === x - 1) r[1] = x; else out.push([x, x]); } }
  return out;
};
// every edge where the other drew it, within a pixel (a centred width not whole snaps to whole px)
const same = (a, b) => a.length > 0 && a.length === b.length && a.every((r, i) => Math.abs(r[0] - b[i][0]) <= 1 && Math.abs(r[1] - b[i][1]) <= 1);
// the forced-colours palette follows the system's light or dark mode (Chrome, probed 2026-12-03: a dark Mac
// paints the canvas black and every row reads as a stroke), so the scheme is pinned beside it (code-standard rule 35)
const browser = await launch({});
try {
  const tab = await attach(await pageTarget(browser.endpoint));
  await viewport(tab, 200, 120);
  for (const [align, width, shadow] of cases) {
    const c = { props: {}, anatomy: { root: { kind: 'container', width: 80, height: 40, border: { color: 'C/line', width, align }, ...(shadow ? { shadow } : {}) } }, variants: [] };
    const css = toCss(c, 'box', naming);
    ok(`${align}: the shadow ring has a transparent outline beside it`, /outline: [^;]+ solid transparent/.test(css), css);
    const page = `<!doctype html><style>:root{--c-line:#000;--elevation-none:0 0 0 0 transparent}body{margin:0;background:#fff}.ds-box{position:absolute;left:60px;top:40px}${css}</style><div class="ds-box"></div>`;
    await navigate(tab, `data:text/html,${encodeURIComponent(page)}`);
    // the box's middle row: where its left and right edges are drawn
    const row = {};
    for (const fc of ['none', 'active']) { await media(tab, { 'forced-colors': fc, 'prefers-color-scheme': 'light' }); row[fc] = runs(await screenshot(tab), 60); }
    ok(`${align}: forced colours draw the stroke`, row.active.length > 0, JSON.stringify(row));
    // (the control: the same sheet without its transparent outline draws nothing there, so the emulation drops shadows
    // and the test above is not passing on a forced-colours mode that never came on)
    await navigate(tab, `data:text/html,${encodeURIComponent(page.replace(/outline: [^;]+ solid transparent;/g, '').replace(/outline-offset: [^;]+;/g, ''))}`);
    await media(tab, { 'forced-colors': 'active', 'prefers-color-scheme': 'light' });
    ok(`${align}: without the transparent outline, forced colours draw no stroke`, runs(await screenshot(tab), 60).length === 0);
    // the outline lands where the shadow did, each edge
    ok(`${align}: both edges where the shadow drew them, within a pixel`, row.none.length === 2 && same(row.none, row.active), JSON.stringify({ shadow: row.none, outline: row.active }));
  }
  {
    // focused, ringed by a box of its own (a painted box whose corners are not the ring's): no `outline: 0` at focus, so
    // the shadow ring's transparent outline stays, and forced colours draw the stroke beside the ring
    const ring = { kind: 'graphic', parent: 'root', position: 'absolute', absolute: { x: -4, y: -4, end: -4, bottom: -4 }, constraints: { horizontal: 'stretch', vertical: 'stretch' }, border: { color: 'C/focus', width: 2 }, radius: 12 };
    const c = { props: { state: { type: 'enum', role: 'interaction', values: ['rest', 'focus'], default: 'rest', pointer: ['focus'] } }, anatomy: { root: { kind: 'container', width: 80, height: 40, background: 'C/bg', radius: 4, border: { color: 'C/line', width: 2, align: 'inside' } } }, variants: [{ when: { state: 'focus' }, add: { ring } }] };
    const css = toCss(c, 'box', naming);
    ok('focused: the ring is a box of its own, and the box keeps its transparent outline', /::after \{[^}]*outline:/.test(css) && !/outline: (0|none)/.test(css), css);
    const page = `<!doctype html><style>:root{--c-line:#000;--c-focus:#000;--c-bg:#fff}body{margin:0;background:#fff}.ds-box{position:absolute;left:60px;top:40px}${css}</style><div class="ds-box" tabindex="0"></div>`;
    await navigate(tab, `data:text/html,${encodeURIComponent(page)}`);
    await forceState(tab, [{ selector: '.ds-box', pseudo: 'focus-visible' }]);
    const row = {};
    for (const fc of ['none', 'active']) { await media(tab, { 'forced-colors': fc, 'prefers-color-scheme': 'light' }); row[fc] = runs(await screenshot(tab), 60); }
    // four edges across the row: the ring's left, the stroke's left, the stroke's right, the ring's right
    ok('focused: the ring and the stroke both drawn, forced colours off', row.none.length === 4, JSON.stringify(row));
    ok('focused, forced colours on: the stroke still draws beside the ring, each edge where it was, within a pixel', same(row.none, row.active), JSON.stringify(row));
  }
  {
    // a state that differs from rest by its fill alone: forced colours replace the fill, so hover would show nothing; it
    // takes an outline there, in the system's colour, and rest takes none
    const c = { props: { state: { type: 'enum', role: 'interaction', values: ['rest', 'hover'], default: 'rest', pointer: ['hover'] } }, anatomy: { root: { kind: 'container', width: 80, height: 40, background: 'C/bg' } }, variants: [{ when: { state: 'hover' }, set: { 'root.background': 'C/hover' } }] };
    const css = toCss(c, 'box', naming);
    ok('fill-only hover: the sheet says what forced colours draw for it', /@media \(forced-colors: active\)/.test(css) && /hover/.test(css), css);
    const page = `<!doctype html><style>:root{--c-bg:#fff;--c-hover:#eee}body{margin:0;background:#fff}.ds-box{position:absolute;left:60px;top:40px}${css}</style><div class="ds-box"></div>`;
    await navigate(tab, `data:text/html,${encodeURIComponent(page)}`);
    await media(tab, { 'forced-colors': 'active', 'prefers-color-scheme': 'light' });
    const rest = runs(await screenshot(tab), 60);
    await forceState(tab, [{ selector: '.ds-box', pseudo: 'hover' }]);
    const hover = runs(await screenshot(tab), 60);
    ok('fill-only hover, forced colours on: rest draws no edge and hover draws its outline', rest.length === 0 && hover.length > 0, JSON.stringify({ rest, hover }));
  }
  {
    // the same for a focus state that changes only the fill: the outline stands in for the ring the design never drew
    const c = { props: { state: { type: 'enum', role: 'interaction', values: ['rest', 'focus'], default: 'rest', pointer: ['focus'] } }, anatomy: { root: { kind: 'container', width: 80, height: 40, background: 'C/bg' } }, variants: [{ when: { state: 'focus' }, set: { 'root.background': 'C/hover' } }] };
    const css = toCss(c, 'box', naming);
    const page = `<!doctype html><style>@layer base, components;@layer base{.ds-box{outline:0}}:root{--c-bg:#fff;--c-hover:#eee}body{margin:0;background:#fff}.ds-box{position:absolute;left:60px;top:40px}${css}</style><div class="ds-box" tabindex="0"></div>`;
    await navigate(tab, `data:text/html,${encodeURIComponent(page)}`);
    await media(tab, { 'forced-colors': 'active', 'prefers-color-scheme': 'light' });
    const rest = runs(await screenshot(tab), 60);
    await forceState(tab, [{ selector: '.ds-box', pseudo: 'focus-visible' }]);
    const focus = runs(await screenshot(tab), 60);
    ok('fill-only focus, forced colours on: rest draws no edge and focus draws its outline', /forced-colors: active[^}]*\n?[^}]*focus/.test(css) && rest.length === 0 && focus.length > 0, JSON.stringify({ rest, focus, css }));
  }
} finally { await browser.close(); }
console.log(`test-forced-colors: ${n - bad} of ${n} passed`);
process.exit(bad ? 1 : 0);
