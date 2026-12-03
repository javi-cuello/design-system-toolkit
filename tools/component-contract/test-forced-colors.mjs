#!/usr/bin/env node
/* tools/component-contract/test-forced-colors.mjs — a stroke css.mjs draws as a box-shadow still draws in forced
   colours, where it drew before. Forced colours drop every shadow and paint outlines in the system colour (MDN,
   forced-colors), so css.mjs writes a transparent outline beside each all-round shadow ring; this renders one box per
   alignment in headless Chrome with forced colours off and on, and compares the dark pixels across its middle row. */
import fs from 'node:fs';
import { toCss } from './to-code.mjs';
import { findChrome, launch, pageTarget, attach, navigate, media, viewport, screenshot } from '../shared/cdp.mjs';
import { png } from '../parity/shots.mjs';

let n = 0, bad = 0;
const ok = (name, cond, more = '') => { n++; if (!cond) bad++; console.log(`${cond ? 'ok' : 'not ok'} ${name}${cond ? '' : ` ${more}`}`); };
if (!fs.existsSync(findChrome())) { console.log('skip: no Chrome'); process.exit(0); }

const naming = { naming: { kind: 'class', prefix: 'ds-', part: '__' } };
// (the outside ring beside an effect style is a shadow layer; alone it is an outline already, nothing to test)
const cases = [['inside', 2, null], ['center', 1.5, null], ['outside', 2, 'Elevation/none']];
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
    const row = {};
    for (const fc of ['none', 'active']) {
      await media(tab, { 'forced-colors': fc });
      const { width: W, channels, data } = png(Buffer.from(await screenshot(tab), 'base64'));
      // the dark pixels across the box's middle row: where its left and right edges are drawn
      row[fc] = [];
      for (let x = 0; x < W; x++) { const i = (60 * W + x) * channels; if (data[i] + data[i + 1] + data[i + 2] < 384) row[fc].push(x); }
    }
    const span = (r) => (r.length ? [Math.min(...r), Math.max(...r)] : null);
    ok(`${align}: forced colours draw the stroke`, row.active.length > 0, JSON.stringify(row));
    // the outline lands where the shadow did: the outer extent the same (a centred width not whole snaps to whole px)
    const [a, b] = [span(row.none), span(row.active)];
    ok(`${align}: where the shadow drew it, within a pixel`, a && b && Math.abs(a[0] - b[0]) <= 1 && Math.abs(a[1] - b[1]) <= 1, JSON.stringify({ shadow: a, outline: b }));
  }
} finally { await browser.close(); }
console.log(`test-forced-colors: ${n - bad} of ${n} passed`);
process.exit(bad ? 1 : 0);
