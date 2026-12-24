#!/usr/bin/env node
// node tools/parity/test-probe-properties.mjs: each CSS property parity's schema reads that no other suite shows it
// reading, in real Chrome ($CHROME, else the macOS default install; skips, saying so, without one): two elements alike but
// for that one property, read by the probe as a run reads them (plan, measure) and judged by the differ, so the one the
// design describes matches and the other is a finding under the assertion's own name.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { launch, newPage, attach, navigate, viewport, findChrome } from '../shared/cdp.mjs';
import { tagsIn } from '../component-contract/coverage.mjs';
import { KINDS, PROPS } from './schema.mjs';
import { plan } from './adapt.mjs';
import { measure } from './probe.mjs';
import { diff } from './diff.mjs';

let n = 0;
const ok = (name, cond, detail) => { n++; if (!cond && detail !== undefined) console.error(detail); assert.ok(cond, name); console.log('ok', name); };

const URL1 = "url('data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=')", FILL = 'linear-gradient(#000, #000)';
const near = (pin, x) => ({ pin, near: x, far: x, size: 10 }); // (a pin to one edge is judged by that edge alone)
const OUT = 'position: absolute; width: 10px; height: 10px';
/* property: [the value set, the kind and prop the adapter asserts it by (its own prop where none is given), what the design
   states, what both elements have besides]. `initial`: the design states the value CSS starts from, so the element
   without the property is the match and the one with it the finding. */
const ROWS = {
  'stroke-linecap': ['round', 'text', null, 'round'],
  'stroke-linejoin': ['bevel', 'text', null, 'bevel'],
  'stroke-miterlimit': ['8', 'text', null, '8'],
  'font-variation-settings': ["'opsz' 14", 'axes', null, { opsz: 14 }],
  'font-feature-settings': ["'tnum' 1", 'features', null, "'tnum' 1"],
  'font-style': ['italic', 'text', null, 'italic'],
  'margin-top': ['-4px', 'length', null, '-4px'],
  'margin-left': ['-4px', 'length', null, '-4px'],
  'align-content': ['space-between', 'text', null, 'space-between'],
  'aspect-ratio': ['16 / 9', 'aspect', null, '16 / 9'],
  'text-shadow': ['0 1px 2px rgb(0 0 0 / 0.5)', 'shadow', null, '0px 1px 2px rgba(0, 0, 0, 0.5)'],
  'grid-template-columns': ['40px 1fr', 'tracks', null, [{ type: 'FIXED', value: 40 }, { type: 'FLEX', value: 1 }], 'display: grid; width: 200px'],
  'grid-template-rows': ['40px 1fr', 'tracks', null, [{ type: 'FIXED', value: 40 }, { type: 'FLEX', value: 1 }], 'display: grid; height: 200px'],
  'grid-auto-flow': ['column', 'text', null, 'row', 'display: grid', 'initial'],
  // (its kind is the adapter's, which states no size for it today: Figma gives none, and a run says so, test-adapt-facts.mjs)
  'grid-auto-rows': ['40px', 'text', null, '40px', 'display: grid'],
  'grid-row-start': ['2', 'gridLine', null, { start: 2, span: 1 }],
  'grid-column-start': ['2', 'gridLine', null, { start: 2, span: 1 }],
  'grid-row-end': ['span 2', 'gridLine', 'grid-row-start', { start: 2, span: 2 }, 'grid-row-start: 2'],
  'grid-column-end': ['span 2', 'gridLine', 'grid-column-start', { start: 2, span: 2 }, 'grid-column-start: 2'],
  'justify-self': ['center', 'selfAlign', null, 'center'],
  'align-self': ['center', 'selfAlign', null, 'center'],
  'text-decoration-style': ['wavy', 'text', null, 'wavy'],
  'text-underline-offset': ['3px', 'length', null, '3px'],
  'text-decoration-thickness': ['3px', 'length', null, '3px'],
  'text-decoration-color': ['rgb(255, 0, 0)', 'colour', null, 'rgb(255, 0, 0)'],
  'text-decoration-skip-ink': ['none', 'text', null, 'none'],
  'text-indent': ['12px', 'length', null, '12px'],
  'text-box-trim': ['trim-both', 'text', null, 'trim-both'],
  'text-box-edge': ['cap alphabetic', 'text', null, 'cap alphabetic'],
  position: ['sticky', 'text', null, 'sticky'],
  'clip-path': ['circle(40%)', 'masked', '-masked', 'VECTOR'],
  'mask-image': [FILL, 'masked', '-masked', 'ALPHA'],
  'mask-mode': ['luminance', 'masked', '-masked', 'LUMINANCE', `mask-image: ${FILL}`],
  transform: ['scale(2)', 'scaled', '-scale', 2],
  scale: ['2', 'scaled', '-scale', 2],
  zoom: ['2', 'scaled', '-scale', 2],
  'z-index': ['1', 'stacked', '-on-top', 'under', 'position: relative', 'initial'], // (under the page's last element)
  left: ['7px', 'pinned', '-pin-h', near('MIN', 7), OUT],
  top: ['7px', 'pinned', '-pin-v', near('MIN', 7), OUT],
  isolation: ['isolate', 'isolated', '-isolated', 'isolate'],
  perspective: ['100px', 'isolated', '-isolated', 'isolate'],
  right: ['7px', 'pinned', '-pin-h', near('MAX', 7), OUT],
  bottom: ['7px', 'pinned', '-pin-v', near('MAX', 7), OUT],
  'margin-right': ['7px', 'pinned', '-pin-h', near('MAX', 7), `${OUT}; right: 0`],
  'margin-bottom': ['7px', 'pinned', '-pin-v', near('MAX', 7), `${OUT}; bottom: 0`],
  translate: ['-7px', 'pinned', '-pin-h', near('MAX', 7), `${OUT}; right: 0`],
  'background-size': ['cover', 'imageFit', '-image-fit', { fit: 'cover' }, `background-image: ${URL1}`],
  'background-repeat': ['no-repeat', 'imageFit', '-image-fit', { repeat: 'repeat' }, `background-image: ${URL1}`, 'initial'],
  'background-position': ['25% 75%', 'imageFit', '-image-fit', { size: [200, 200], position: [25, 75] }, `background-image: ${URL1}; background-size: 200% 200%`],
  'object-fit': ['cover', 'imageFit', '-image-fit', { fit: 'cover' }],
  'overflow-x': ['scroll', 'scrolls', '-scrolls', 'x', 'overflow-y: clip'],
  'overflow-y': ['scroll', 'scrolls', '-scrolls', 'y', 'overflow-x: clip'],
  'text-wrap-style': ['balance', 'wrapStyle', '-wrap-style', 'balance'],
};
/* What the schema reads and no page here can show, and why: these stay waived. */
const UNSHOWN = {
  'hanging-punctuation': 'Chrome has no such property, so its reading is empty whatever the page says',
};

/* The schema is asked, never a list: a property it reads is shown here, tagged in another suite, or named above. */
const css = new Set(JSON.parse(readFileSync(new URL('../component-contract/css-properties.json', import.meta.url), 'utf8')).properties);
const reads = [...new Set([...PROPS, ...Object.values(KINDS).flatMap((k) => k.reads || [])])].filter((p) => css.has(p));
const waived = new Set(JSON.parse(readFileSync(new URL('../component-contract/coverage.json', import.meta.url), 'utf8')).waivers.flatMap((w) => w.cells).filter((c) => c.startsWith('probe:')).map((c) => c.slice('probe:'.length)));
{ const stray = reads.filter((p) => waived.has(p) && !(p in UNSHOWN));
  ok('no property the schema reads is waived as unread, but those no page here can show', reads.length > 0 && !stray.length, stray.join(' ')); }
{ const not = [...Object.keys(ROWS), ...Object.keys(UNSHOWN)].filter((p) => !reads.includes(p)), tagged = tagsIn(readFileSync(new URL(import.meta.url), 'utf8'), 'here').flatMap((t) => t.ids);
  ok('every row is a property the schema reads, and the tag below names the rows and no other', !not.length && [...tagged].sort().join() === Object.keys(ROWS).sort().join(), JSON.stringify({ not, tagged })); }

const CHROME = findChrome();
if (!existsSync(CHROME)) {
  console.log(`skip: no Chrome at ${CHROME} — set CHROME to run tools/parity/test-probe-properties.mjs`);
  process.exit(77); // a skip: bin/check says "skip", never "ok"
}

const rows = Object.entries(ROWS).map(([p, [value, kind, prop, expected, base = '', initial]], i) => ({ p, value, kind, prop: prop || p, expected, base, initial: !!initial, i }));
const box = (r, id, style) => `<div style="position: relative; width: 100px; height: 100px">${r.p === 'object-fit' ? `<img src="data:," id="${id}" style="${style}">` : `<div id="${id}" style="${style}"></div>`}</div>`;
const PAGE = `<!doctype html><body>${rows.map((r) => box(r, `with${r.i}`, `${r.base}; ${r.p}: ${r.value}`) + box(r, `without${r.i}`, r.base)).join('')}<div id="last" style="position: relative"></div></body>`;
const browser = await launch({ chrome: CHROME });
try {
  const tab = await attach(await newPage(browser.endpoint));
  await viewport(tab, 800, 600);
  await navigate(tab, `data:text/html;charset=utf-8,${encodeURIComponent(PAGE)}`);
  const docs = rows.flatMap((r) => ['with', 'without'].map((k) => ({ layer: `${r.p} ${k}`, selector: `#${k}${r.i}`, status: 'measure', assertions: [{ kind: r.kind, prop: r.prop, expected: r.expected, from: r.p, over: ['last'] }] })));
  // (with the probe's fixed record, as a run that places any layer reads)
  const { layers } = plan(docs); layers.last = { selector: '#last', props: ['z-index'] };
  const { read, moved } = await measure(tab, { v: { scope: null, layers } }, { core: true });
  ok('the page reads the same twice', !moved.length, moved.join('\n'));
  // (what the page alone holds is said beside the judged row, never instead of it)
  const judged = diff(docs, read.v).filter((x) => x.kind !== 'pageOnly'), at = (layer) => judged.filter((x) => x.layer === layer);
  const wrong = (at) => rows.flatMap((r) => {
    const [same, other] = r.initial ? ['without', 'with'] : ['with', 'without'], a = at(`${r.p} ${same}`), b = at(`${r.p} ${other}`);
    const right = a.length === 1 && a[0].kind === 'match' && b.length === 1 && b[0].prop === r.prop && (b[0].kind === 'differs' || (b[0].kind === 'unresolved' && /^not read: /.test(b[0].detail)));
    return right ? [] : [`${r.p}: ${JSON.stringify({ a, b })}`];
  });
  const bad = wrong(at);
  // covers probe: stroke-linecap stroke-linejoin stroke-miterlimit font-variation-settings font-feature-settings font-style margin-top margin-left align-content aspect-ratio text-shadow grid-template-columns grid-template-rows grid-auto-flow grid-auto-rows grid-row-start grid-column-start grid-row-end grid-column-end justify-self align-self text-decoration-style text-underline-offset text-decoration-thickness text-decoration-color text-decoration-skip-ink text-indent text-box-trim text-box-edge position clip-path mask-image mask-mode transform scale zoom z-index left top isolation perspective right bottom margin-right margin-bottom translate background-size background-repeat background-position object-fit overflow-x overflow-y text-wrap-style
  ok('each property, set on one of two like elements, is read and the other is found and named', rows.length > 0 && !bad.length, bad.join('\n'));
  // red without the reading: the property taken out of what the probe answers, each row's two elements are told apart no more
  const blind = diff(docs, Object.fromEntries([['last', read.v.last], ...rows.flatMap((r) => ['with', 'without'].map((k) => { const without = ({ [r.p]: _, ...rest }) => rest, rec = read.v[`${r.p} ${k}`]; return [`${r.p} ${k}`, { ...without(rec), ...(rec['-asked'] && { '-asked': without(rec['-asked']) }) }]; }))])).filter((x) => x.kind !== 'pageOnly');
  const same = (r) => { const [x, y] = ['with', 'without'].map((k) => blind.find((b) => b.layer === `${r.p} ${k}`)); return x.kind === y.kind; };
  ok('…and by that property alone: with its reading taken away, neither element is told from the other', rows.every(same), rows.filter((r) => !same(r)).map((r) => r.p).join(' '));
  // what is named as not shown is asked of the browser too: the day it has the property, its row is written above
  const known = Object.keys(UNSHOWN), has = await tab.evaluate(`${JSON.stringify(known)}.filter((p) => p in document.documentElement.style)`);
  ok('what no page here can show is no property of this Chrome', !has.length, `write a row for ${has.join(' ')}, and take it out of coverage.json`);
  // each row planned by itself, the fixed record read only where its own kind asks for it: what a kind reads never hangs on
  // another layer's kind having asked (an img's object-fit was read only beside a layer that is placed)
  const alone = { true: {}, false: {} };
  for (const r of rows) { const p = plan(docs.filter((d) => d.assertions[0].from === r.p)); p.layers.last = layers.last; alone[p.core][r.p] = { scope: null, layers: p.layers }; }
  const single = {};
  for (const [core, sections] of Object.entries(alone)) if (Object.keys(sections).length) Object.assign(single, (await measure(tab, sections, { core: core === 'true' })).read);
  const own = rows.flatMap((r) => diff(docs.filter((d) => d.assertions[0].from === r.p), single[r.p]).filter((x) => x.kind !== 'pageOnly'));
  const lone = wrong((layer) => own.filter((x) => x.layer === layer));
  ok('…and each is judged so when its own question is the only one a run asks', Object.values(alone).every((x) => Object.keys(x).length) && !lone.length, lone.join('\n'));
} finally {
  await browser.close();
}
console.log(`${n} passed`);
