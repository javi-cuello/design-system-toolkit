/* css-pairs.mjs: the probe asks every settable field, a run is recorded only when it left nothing behind, and the stored
   pairing is what its hash says. Run: node tools/round-trip/test-css-pairs.mjs */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { tripOf, loadTrips, loadBrowser, browserCasesOf, tripsSummed, casesOf, TRIP_LOST } from './trips.mjs';
import { fieldsToProbe, probeScript, pairsFile, joined, PAIRS, RAW, PROBED_TYPES } from './css-pairs.mjs';
import { tableFaults } from './table.mjs';
import { generate, sourceFaults, givenRow, physical, reach, expand, loadSources } from './table-sources.mjs';
import os from 'node:os';
import path from 'node:path';
import { take } from './take.mjs';

let failed = 0;
const test = (name, fn) => { try { fn(); console.log(`ok: ${name}`); } catch (e) { failed++; console.log(`FAIL: ${name}: ${e.message}`); } };

const nodes = { typings: '9.9.9', types: { FRAME: { props: ['a', 'b', 'id'], readonly: ['id'] }, TEXT: { props: ['c'], readonly: [] }, COMPONENT: { props: ['a'], readonly: [] } }, values: { FRAME: { b: ['X', 'Y'] } } };
test('every settable field of each probed type is asked, with its words, and no read-only one', () => {
  const { fields, typings } = fieldsToProbe(nodes);
  assert.equal(typings, '9.9.9');
  assert.deepEqual(fields.FRAME, [{ field: 'a', words: null }, { field: 'b', words: ['X', 'Y'] }]);
  assert.deepEqual(Object.keys(fields), PROBED_TYPES);
});
test('the plugin code carries the fields it asks and removes what it made', () => {
  const s = probeScript(fieldsToProbe(nodes).fields);
  assert.match(s, /"field":"b","words":\["X","Y"\]/);
  assert.match(s, /\.remove\(\)/);
  assert.match(s, /getCSSAsync/);
});
/* A recorded sample, the shape the bridge answered on 2026-12-31. */
const sample = { apiVersion: '1.0.0', left: 0, results: { FRAME: { itemSpacing: { css: { gap: ['auto'] }, set: 3, tried: 3 }, name: { css: {}, set: 3, tried: 3 }, fillStyleId: { css: {}, set: 0, tried: 3, refused: 'dynamic-page' }, constraints: { css: {}, set: 0, tried: 0 } } } };
test('a field that changed CSS is paired, one that changed none is listed, one never set says why', () => {
  const out = pairsFile(sample, { date: '2026-12-31', typings: '9.9.9' });
  assert.deepEqual(out.types.FRAME.pairs, { itemSpacing: { gap: ['auto'] } });
  assert.deepEqual(out.types.FRAME.none, ['name']);
  assert.equal(out.types.FRAME.unset.fillStyleId, 'dynamic-page');
  assert.match(out.types.FRAME.unset.constraints, /no value/);
  assert.equal(out.probed, '2026-12-31');
});
test('a run that left a node behind is not recorded', () => {
  assert.throws(() => pairsFile({ ...sample, left: 1 }, { date: 'd', typings: 't' }), /left nodes behind/);
});
test('css-pairs.json is what the answers in css-pairs-raw.json make', () => {
  const j = JSON.parse(fs.readFileSync(PAIRS, 'utf8'));
  const raw = JSON.parse(fs.readFileSync(RAW, 'utf8'));
  assert.deepEqual(pairsFile(joined(raw.answers), { date: j.probed, typings: j.typings }), j);
  assert.equal(createHash('sha256').update(JSON.stringify(j.types)).digest('hex').slice(0, 16), j.hash);
  assert.match(j.probed, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(j.figmaApi && j.typings);
  for (const ty of PROBED_TYPES) assert.ok(j.types[ty], `no ${ty}`);
});
/* table-sources.mjs over a made pairing and webref's longhands as css-longhands.json holds them. */
const web = { padding: { longhands: ['padding-top', 'padding-left'] }, 'padding-block': { longhands: ['padding-block-start'] }, 'padding-top': { group: 'padding' }, 'padding-left': { group: 'padding' }, 'padding-block-start': { group: 'padding' }, 'padding-inline-start': { group: 'padding' }, opacity: {}, gap: {}, display: {} };
const src = { web, pairs: { FRAME: { pairs: { paddingTop: { 'padding-top': ['auto'] }, paddingLeft: { 'padding-left': ['auto'] }, opacity: { opacity: ['alone'] }, layoutMode: { display: ['auto'], gap: ['auto'] } }, none: ['width'] }, COMPONENT: { pairs: { paddingTop: { 'padding-top': ['auto'] }, paddingLeft: { 'padding-left': ['auto'] }, opacity: { opacity: ['alone'] } }, none: [] }, TEXT: { pairs: {}, none: [] } } };
test('a logical longhand stands for its physical twin of the same group, a shorthand for its longhands', () => {
  assert.equal(physical('padding-inline-start', web), 'padding-left');
  assert.equal(physical('padding-block-start', web), 'padding-top');
  assert.deepEqual(reach('padding-block', web), ['padding-top']);
});
test('a CSS name Figma pairs with a field is paired with it; a field the probe never set excuses the row', () => {
  assert.deepEqual(sourceFaults([{ word: 'see', css: 'opacity', figma: 'opacity' }], src), []);
  assert.match(sourceFaults([{ word: 'see', css: 'opacity', figma: 'paddingTop' }], src)[0], /^see: Figma pairs opacity with opacity on a FRAME/);
  assert.deepEqual(sourceFaults([{ word: 'see', css: 'opacity', figma: 'minWidth' }], src), []);
  assert.ok(givenRow({ word: 'see', css: 'opacity', figma: 'opacity' }, src));
  assert.ok(!givenRow({ word: 'down', css: 'opacity', figma: ['opacity', 'width'] }, src));
});
test('a longhand a field owns joins the row of exactly its fields, or stands as its own row when its round trip holds; else it is lost', () => {
  const cited = [{ word: 'pad-block', css: 'padding-block', figma: ['paddingTop', 'paddingLeft'] }, { word: 'pad-start', css: 'padding-inline-start', figma: 'paddingLeft' }];
  const { rows, record } = generate(cited, src);
  assert.deepEqual(rows[1], { word: 'pad-start', css: ['padding-inline-start', 'padding-left'], figma: 'paddingLeft', joined: ['padding-left'] });
  const own = rows.find((r) => r.word === 'padding-block-start');
  assert.deepEqual([own.css, own.figma], [['padding-block-start', 'padding-top'], 'paddingTop']);
  assert.ok(rows.some((r) => r.word === 'opacity' && r.given));
  assert.ok(!rows.some((r) => r.word === 'display'), 'layoutMode moves more than display: owns none');
  assert.deepEqual(record.rows, ['opacity', 'padding-block-start']);
  assert.deepEqual(generate(rows, src).rows, rows, 'made again from its own output, the same');
});
const trips = loadTrips();
test('a row holds only by its round trip measured through Figma: each sample read back the same, the fields it names the ones written', () => {
  assert.equal(tripOf({ word: 'pad-start', css: 'padding-inline-start', figma: 'paddingLeft' }, trips), null);
  assert.match(tripOf({ word: 'pad-start', css: 'padding-inline-start', figma: 'paddingRight' }, trips), /names paddingRight, which its round trip never writes/);
  assert.equal(tripOf({ word: 'leastwide', css: 'min-width', figma: 'minWidth' }, trips), null);
  assert.match(tripOf({ word: 'text-transform', css: 'text-transform', figma: 'textCase', node: 'TEXT' }, trips), /no converter/);
  assert.match(tripOf({ word: 'see', css: 'opacity', figma: 'opacity' }, {}), /no trip measured/);
});
test('a sample Figma reads back otherwise or refuses, or the browser does not take, computes otherwise again, or computes as another sample, does not hold', () => {
  const see = { word: 'see', css: 'opacity', figma: 'opacity' }, k = '["FRAME",{"opacity":0.5}]', b = loadBrowser(), bk = 'FRAME opacity: 0.5';
  assert.equal(tripOf(see, trips), null);
  const changed = structuredClone(trips); changed[k].back.opacity = 0.123;
  assert.match(tripOf(see, changed), /came back from Figma 0.123/);
  assert.match(tripOf(see, { ...trips, [k]: { error: 'no' } }), /Figma refused it: no/);
  assert.match(tripOf(see, trips, { ...b, [bk]: { ...b[bk], specified: false } }), /the browser does not take it/);
  assert.match(tripOf(see, trips, { ...b, [bk]: { ...b[bk], again: '1' } }), /computes 0.5, then 1 from that/);
  assert.match(tripOf(see, trips, {}), /no browser trip measured/);
  assert.equal(tripOf({ word: 'show', css: 'display', figma: ['layoutMode', 'visible'] }, trips), null, 'display: none reads back in the browser, visible false in Figma');
  const place = { word: 'cross-place', css: 'align-items', figma: 'counterAxisAlignItems' };
  const [c1, c2] = ['CENTER', 'MIN'].map((v) => `["FRAME",{"counterAxisAlignItems":"${v}"}]`);
  assert.equal(tripOf(place, trips), null);
  const [b1, b2] = ['center', 'start'].map((v) => `FRAME align-items: ${v}`);
  assert.match(tripOf(place, trips, { ...b, [b2]: b[b1] }), /computes both as center/);
});
test('trips.json holds every case of the table, each answer the one Figma summed', () => {
  assert.ok(tripsSummed());
  const rows = JSON.parse(fs.readFileSync(new URL('./table.json', import.meta.url), 'utf8')).rows;
  assert.deepEqual(casesOf([...rows, ...TRIP_LOST]).filter((c) => !trips[c.key]).map((c) => c.key), []);
  const b = loadBrowser();
  assert.deepEqual(browserCasesOf([...rows, ...TRIP_LOST]).filter((c) => !b[`${c.type} ${c.prop}: ${c.v}`]), []);
});
test('table.json\'s generated rows are what the generator makes today', () => {
  const t0 = JSON.parse(fs.readFileSync(new URL('./table.json', import.meta.url), 'utf8')).rows;
  assert.deepEqual(generate(t0).rows, t0);
});
test('a hand row carries no joined or given: the table holds them only as generate() makes them', () => {
  const t0 = JSON.parse(fs.readFileSync(new URL('./table.json', import.meta.url), 'utf8')).rows;
  const forged = /its joined or given is not what table-sources.mjs generate\(\) makes/;
  assert.ok(!tableFaults(t0).some((f) => forged.test(f)));
  const j = structuredClone(t0); j.find((r) => r.joined).joined.push('padding-top');
  assert.ok(tableFaults(j).some((f) => forged.test(f)));
  const g = structuredClone(t0); g[0] = { ...g[0], given: 'by hand' };
  assert.ok(tableFaults(g).some((f) => f.startsWith(`${g[0].word}: `) && forged.test(f)));
});
test('a shorthand\'s word and its longhand\'s own row stated for one part under one condition to different values are refused, naming both places', () => {
  const rows = JSON.parse(fs.readFileSync(new URL('./table.json', import.meta.url), 'utf8')).rows;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'take-overlap-'));
  try {
    const c = path.join(tmp, 'contracts'); fs.mkdirSync(c);
    const doc = { form: 1, id: 'x', name: 'X', folder: 'x', props: { big: { type: 'boolean' } }, parts: [{ id: 'root', element: 'div' }],
      looks: [{ part: 'root', set: { 'padding-block': '8px' } }, { part: 'root', set: { 'padding-block-start': '4px', 'padding-block-end': '8px' } }, { part: 'root', when: { prop: { big: true } }, set: { 'padding-block-start': '2px' } }] };
    fs.writeFileSync(path.join(c, 'X.contract.json'), JSON.stringify(doc));
    const over = take(tmp, rows).faults.filter((f) => /Figma holds one/.test(f));
    assert.deepEqual(over.length, 1, over.join('\n'));
    assert.match(over[0], /\/looks\/1\/set\/padding-block-start: .*#\/looks\/0\/set\/padding-block .*paddingTop/);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
test('expand gives each longhand the value its shorthand gives it where webref\'s syntax is one value per longhand, and says nothing where it is not', () => {
  const web = loadSources().web;
  assert.deepEqual([...expand('padding', '1px 2px 3px', web)], [['padding-top', '1px'], ['padding-right', '2px'], ['padding-bottom', '3px'], ['padding-left', '2px']]);
  assert.deepEqual([...expand('padding-inline', '{a.b} calc(1px + 2px)', web)], [['padding-left', '{a.b}'], ['padding-right', 'calc(1px + 2px)']]);
  assert.equal(expand('gap', '1px 2px', web), null);
  assert.equal(expand('padding-block', '1px 2px 3px', web), null);
});
test('a shorthand and its longhand agree when the shorthand gives that longhand the longhand\'s value, whatever the whole strings; a real disagreement is still refused', () => {
  const rows = JSON.parse(fs.readFileSync(new URL('./table.json', import.meta.url), 'utf8')).rows;
  const clash = (set1, set2) => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'take-agree-'));
    try {
      const c = path.join(tmp, 'contracts'); fs.mkdirSync(c);
      const doc = { form: 1, id: 'x', name: 'X', folder: 'x', parts: [{ id: 'root', element: 'div' }], looks: [{ part: 'root', set: set1 }, { part: 'root', set: set2 }] };
      fs.writeFileSync(path.join(c, 'X.contract.json'), JSON.stringify(doc));
      return take(tmp, rows).faults.filter((f) => /Figma holds one/.test(f));
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  };
  assert.deepEqual(clash({ 'padding-block': '8px 4px' }, { 'padding-block-start': '8px' }), []);
  assert.deepEqual(clash({ 'padding-block': '4px 8px' }, { 'padding-block-end': '8px' }), []);
  const real = clash({ 'padding-block': '8px 4px' }, { 'padding-block-start': '6px' });
  assert.equal(real.length, 1, real.join('\n'));
  assert.match(real[0], /padding-block-start "6px" and \S+ "8px 4px" at .*#\/looks\/0\/set\/padding-block .*paddingTop/);
});
if (failed) { console.log(`${failed} failed`); process.exit(1); }
