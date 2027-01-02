/* css-pairs.mjs: the probe asks every settable field, a run is recorded only when it left nothing behind, and the stored
   pairing is what its hash says. Run: node tools/round-trip/test-css-pairs.mjs */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { tripOf, unwrittenOf, loadTrips, loadBrowser, browserCasesOf, tripsSummed, casesOf, TRIP_LOST, isCssRow } from './trips.mjs';
import { declaredOf } from './defaults.mjs';
import { fieldsToProbe, probeScript, pairsFile, joined, sum, PAIRS, RAW, PROBED_TYPES } from './css-pairs.mjs';
import { converterOf, svgConverter, FIELD_WORDS, WEIGHT_CODE, SVG_FIELD, colourOf } from './figma-words.mjs';
import { drawCode } from './draw/plugin.mjs';
import { tableFaults } from './table.mjs';
import { generate, sourceFaults, givenRow, physical, reach, expand, loadSources, longhandsFile } from './table-sources.mjs';
import { initials } from './defaults.mjs';
const json = (f) => JSON.parse(fs.readFileSync(new URL(`./${f}`, import.meta.url), 'utf8'));
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { take } from './take.mjs';
import { figmaEntries, tripLost } from './losses.mjs';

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
test('sum is FNV-1a 32-bit in hex, and an answer whose sum is not its results\' is refused', () => {
  assert.equal(sum(''), '811c9dc5');
  assert.equal(sum('a'), 'e40c292c');
  assert.equal(sum('foobar'), 'bf9cf968');
  const results = { FRAME: { name: { css: {}, set: 1, tried: 1 } } };
  assert.deepEqual(joined([{ results, left: 0, apiVersion: '1.0.0', sum: sum(JSON.stringify(results)) }]).results, results);
  assert.throws(() => joined([{ results, left: 0, sum: sum(JSON.stringify(results)) + '0' }]), /not the one Figma summed/);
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
/* The recording css-pairs.json is made from, consistent in itself: one answer per probed type, each the one Figma summed,
   with every field the probe asks that type and nothing left behind (what css-pairs.mjs --record refuses otherwise). */
test('css-pairs-raw.json holds one answer per probed type, each the one Figma summed, with every field the probe asks and nothing left behind', () => {
  const raw = JSON.parse(fs.readFileSync(RAW, 'utf8')), { fields } = fieldsToProbe();
  assert.deepEqual(raw.answers.flatMap((a) => Object.keys(a.results)).sort(), [...PROBED_TYPES].sort());
  for (const a of raw.answers) {
    assert.equal(a.sum, sum(JSON.stringify(a.results)), 'an answer is not the one Figma summed');
    assert.equal(a.left, 0);
    for (const [ty, got] of Object.entries(a.results)) {
      assert.deepEqual(Object.keys(got), fields[ty].map((f) => f.field), ty);
      for (const [f, r] of Object.entries(got)) assert.ok(r.set <= r.tried, `${ty}.${f} set more often than tried`);
    }
  }
});
/* The webref pair, made again from the installed package by the tool's own makers and compared whole. The package is a
   devDependency of this folder: where it is not installed, resolve throws and the case fails. */
/* webref's css.json, read only as the bytes the made files name by sha256: a read any case makes goes through here. */
const webrefAt = () => createRequire(import.meta.url).resolve('@webref/css/css.json');
function webrefJson() {
  const bytes = fs.readFileSync(webrefAt()), sha = createHash('sha256').update(bytes).digest('hex');
  assert.equal(JSON.parse(fs.readFileSync(new URL('./css-initials.json', import.meta.url), 'utf8')).sha256, sha, 'the installed css.json is not the one the made files name');
  return { bytes, sha, json: JSON.parse(bytes) };
}
test('css-longhands.json and css-initials.json are what the pinned @webref/css css.json makes', () => {
  const at = webrefAt(), { bytes, sha } = webrefJson();
  const webref = `@webref/css ${JSON.parse(fs.readFileSync(path.join(path.dirname(at), 'package.json'), 'utf8')).version}`;
  const [longhands, inits] = ['css-longhands.json', 'css-initials.json'].map((f) => fs.readFileSync(new URL(`./${f}`, import.meta.url), 'utf8'));
  for (const text of [longhands, inits]) {
    const head = JSON.parse(text);
    assert.equal(head.sha256, sha, 'the installed css.json is not the one the file was made from');
    assert.equal(head.from, webref);
  }
  assert.equal(`${JSON.stringify(longhandsFile(JSON.parse(bytes), sha, webref), null, 1)}\n`, longhands, 'css-longhands.json differs from what table-sources.mjs --webref writes');
  assert.equal(`${JSON.stringify(initials(at), null, 1)}\n`, inits, 'css-initials.json differs from what defaults.mjs --webref writes');
});
/* Chrome's recorded answers, consistent in themselves: every element html-names.json names, and svg, each answered on every
   CSS name the table holds, under the engine and the day it was recorded, each name declared by a rule of the engine's own stylesheet or computed, never both. */
test('browser-answers.json answers every element on every CSS name the table holds, each declared or computed, never both, under the engine and date it was recorded', () => {
  const b = JSON.parse(fs.readFileSync(new URL('./browser-answers.json', import.meta.url), 'utf8'));
  const html = JSON.parse(fs.readFileSync(new URL('../ui-check/vendor/html-names.json', import.meta.url), 'utf8')).names;
  const rows = JSON.parse(fs.readFileSync(new URL('./table.json', import.meta.url), 'utf8')).rows;
  const tableCss = new Set(rows.flatMap((r) => [].concat(r.css ?? [])));
  assert.deepEqual(b.elements, [...html, 'svg'].sort());
  assert.ok(b.machine.startsWith(`${b.engine} on `));
  let names;
  for (const e of b.elements) {
    const declared = Object.keys(b.declared[e] ?? {}), computed = Object.keys(b.computed[e] ?? {});
    assert.deepEqual(declared.filter((n) => computed.includes(n)), [], `${e}: declared and computed`);
    const all = [...declared, ...computed].sort().join();
    names ??= all;
    assert.equal(all, names, `${e} answers other names`);
    for (const v of Object.values(b.declared[e] ?? {})) assert.ok(v.source.includes(b.engine), `${e}: a source not of ${b.engine}`);
  }
  assert.deepEqual(names.split(',').filter((n) => !tableCss.has(n)), [], 'a name the table does not hold');
  const unanswered = [...tableCss].filter((n) => !names.split(',').includes(n)).sort();
  assert.deepEqual(unanswered, [], `names the table holds and the recording does not answer, ${unanswered.join(', ')}: record it again with defaults.mjs --browser`);
  assert.deepEqual(Object.keys(b.declared).filter((e) => !b.elements.includes(e)), []);
  assert.deepEqual(Object.keys(b.attributes).filter((e) => !b.elements.includes(e)), []);
  assert.match(b.recorded?.on ?? '', /^\d{4}-\d{2}-\d{2}$/, 'the head records no date');
  assert.equal(b.recorded.from, `chrome ${b.engine.match(/[\d.]+$/)[0]}`, 'the head names another browser');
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
  const own = new Set(casesOf([]).map((c) => c.key)), failing = structuredClone(loadTrips());
  for (const c of casesOf([cited[0]]).filter((x) => !own.has(x.key))) delete failing[c.key];
  const { rows, record } = generate(cited, src, failing);
  assert.match(record.dropped['pad-block'].lost, /no trip measured/);
  assert.ok(!rows.some((r) => r.word === 'pad-block'), 'a cited row with a sample that does not hold is dropped, though it also names a field it never writes');
  assert.deepEqual(record.narrowed, {});
  assert.deepEqual(rows[0], { word: 'pad-start', css: ['padding-inline-start', 'padding-left'], figma: 'paddingLeft', joined: ['padding-left'] });
  const alone = rows.find((r) => r.word === 'padding-block-start');
  assert.deepEqual([alone.css, alone.figma], [['padding-block-start', 'padding-top'], 'paddingTop']);
  assert.ok(rows.some((r) => r.word === 'opacity' && r.given));
  assert.ok(!rows.some((r) => r.word === 'display'), 'layoutMode moves more than display: owns none');
  assert.deepEqual(record.rows, ['opacity', 'padding-block-start']);
  assert.deepEqual(generate(rows, src, failing).rows, rows, 'made again from its own output, the same');
});
test('a cited row whose round trip holds but never writes a field it names keeps the fields it writes, each unwritten one named with why', () => {
  const trips = loadTrips(), cited = [{ word: 'edge', css: 'border', figma: ['strokes', 'strokeWeight', 'strokeAlign'] }, { word: 'grows', css: 'flex', figma: ['layoutGrow', 'layoutSizingHorizontal'] }];
  assert.deepEqual(cited.map((r) => unwrittenOf(r, trips)), [['strokeAlign'], ['layoutSizingHorizontal']]);
  assert.match(tripOf(cited[0], trips), /^the row names strokeAlign, which its round trip never writes/);
  const { rows, record } = generate(cited, src);
  assert.deepEqual(rows.filter((r) => !r.given), [{ word: 'edge', css: 'border', figma: ['strokes', 'strokeWeight'], narrowed: ['strokeAlign'] }, { word: 'grows', css: 'flex', figma: 'layoutGrow', narrowed: ['layoutSizingHorizontal'] }]);
  assert.deepEqual(Object.keys(record.narrowed), ['edge', 'grows']);
  assert.match(record.narrowed.edge.strokeAlign, /never writes it \(the row's trip holds strokes, strokeWeight\)/);
  assert.match(record.narrowed.grows.layoutSizingHorizontal, /never writes it/);
  assert.deepEqual(record.dropped, {});
  assert.equal(unwrittenOf({ word: 'see', css: 'opacity', figma: ['opacity', 'visible'] }, {}), null, 'a sample that does not hold is no narrowing');
  const again = generate(rows, src);
  assert.deepEqual([again.rows, again.record.narrowed], [rows, record.narrowed], 'made again from its own output, the same');
  const none = generate([{ word: 'edge', css: 'border', figma: 'strokeAlign' }], src);
  assert.ok(!none.rows.some((r) => r.word === 'edge'), 'a row whose trip writes none of its fields is no narrowing');
  assert.match(none.record.dropped.edge?.lost || '', /^its round trip does not hold: the row names strokeAlign, which its round trip never writes/);
});
test('isCssRow takes a row with a CSS side and a Figma side, and no contract or exception', () => {
  assert.ok(isCssRow({ word: 'see', css: 'opacity', figma: 'opacity' }));
  assert.ok(isCssRow({ word: 'pad', css: ['padding-top'], figma: ['paddingTop'] }));
  assert.ok(!isCssRow({ word: 'see', css: [], figma: 'opacity' }));
  assert.ok(!isCssRow({ word: 'see', css: 'opacity' }));
  assert.ok(!isCssRow({ word: 'see', css: 'opacity', figma: 'opacity', contract: 'x' }));
  assert.ok(!isCssRow({ word: 'see', css: 'opacity', figma: 'opacity', exception: 3 }));
  assert.ok(!isCssRow(null) && !isCssRow('opacity'));
});
test('svgConverter maps an svg attribute\'s one field both ways, and gives none for a row with no svg field', () => {
  const cap = svgConverter({ word: 'stroke-linecap', css: 'stroke-linecap', figma: 'strokeCap' });
  assert.deepEqual(cap.samples, ['butt', 'round', 'square']);
  assert.deepEqual(cap.put('round'), { bound: {}, fields: { strokeCap: 'ROUND' } });
  assert.match(cap.put('wide').why, /wide has no StrokeCap/);
  assert.deepEqual(cap.get({ strokeCap: 'NONE' }), { v: 'butt' });
  assert.deepEqual(cap.get({}), { why: 'nothing read' });
  assert.deepEqual(svgConverter({ word: 'dash', css: 'stroke-dasharray', figma: 'dashPattern' }).put('4 2'), { bound: {}, fields: { dashPattern: [4, 2] } });
  assert.equal(svgConverter({ word: 'see', css: 'opacity', figma: 'opacity' }), undefined);
  assert.equal(svgConverter({ word: 'two', css: 'stroke', figma: ['strokes', 'fills'] }), undefined);
});
/* What Figma gave back for each path set on a vector (the Desktop Bridge, 2027-01-01): the read the writer forecasts. */
const FIGMA_READ = {
  'M 0 0 L 7 7 Z': 'M 0 0 L 7 7 L 0 0 Z',
  'M 0 0 L 7 7 L 0 0 Z': 'M 0 0 L 7 7 L 0 0 Z',
  'M 0 0 L 7 7 Z M 10 10 L 14 10 L 10 10 Z': 'M 0 0 L 7 7 L 0 0 Z M 10 10 L 14 10 L 10 10 Z',
  'M 0 0 L 7 7 L 0 7 L 0 0': 'M 0 0 L 7 7 L 0 7 L 0 0 Z',
  'M 0 0 C 1 1 2 2 0 0': 'M 0 0 C 1 1 2 2 0 0 Z',
  'M 0 0 L 7 7 L 0 7': 'M 0 0 L 7 7 L 0 7',
  'M 0 0 Q 3 3 0 0 Z': 'M 0 0 C 2 2 2 2 0 0 Z',
};
test('a path comes back from Figma as written, or the writer keeps its shape and names what does not come back lost', () => {
  const { put, get } = SVG_FIELD.vectorPaths;
  for (const [d, read] of Object.entries(FIGMA_READ)) {
    const r = put(d), back = get([{ windingRule: 'NONZERO', data: read }]).v;
    assert.equal(r.fields?.vectorPaths[0].data, d, `${d} is written whole`);
    if (back === d) assert.equal(r.why, undefined, `${d} comes back, and no loss is named`);
    else assert.match(r.why || '', /comes back/, `${d} comes back ${back}, and no loss is named`);
  }
});
test('each field of FIELD_WORDS has its own converter, which writes that field alone and reads its sample back; a field outside it has none', () => {
  assert.ok(FIELD_WORDS.includes('paddingTop') && FIELD_WORDS.includes('opacity'));
  for (const field of FIELD_WORDS) {
    const c = converterOf({ word: 'w', css: 'x', figma: field });
    const put = c.put(c.samples[0], {});
    assert.deepEqual(Object.keys(put.fields), [field], field);
    assert.deepEqual(c.get(put.fields, put.bound), { v: c.samples[0] }, field);
  }
  assert.equal(converterOf({ word: 'w', css: 'x', figma: 'rotation' }), undefined);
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
/* take on one in-memory contract, each fact wrapped with a source as a hand-written start states it. */
const takeOf = (d, rows = JSON.parse(fs.readFileSync(new URL('./table.json', import.meta.url), 'utf8')).rows) => {
  const S = (v) => ({ value: v, source: 'test' });
  const doc = { form: 1, id: 'x', name: S('X'), folder: S('x'), kind: { is: S('generic') }, props: Object.fromEntries(Object.entries(d.props ?? {}).map(([k, p]) => [k, Object.fromEntries(Object.entries(p).map(([a, b]) => [a, S(b)]))])),
    parts: d.parts.map((q, i) => ({ id: q.id, order: S(i), ...Object.fromEntries(['parent', 'element', 'text'].filter((k) => Object.hasOwn(q, k)).map((k) => [k, S(q[k])])) })),
    looks: d.looks.map((l) => ({ ...l, untokened: 'test', set: Object.fromEntries(Object.entries(l.set).map(([k, v]) => [k, S(v)])) })) };
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'take-one-'));
  try { fs.mkdirSync(path.join(tmp, 'contracts')); fs.writeFileSync(path.join(tmp, 'contracts', 'X.contract.json'), JSON.stringify(doc)); return take(tmp, rows); } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
};
const filledOn = (r, part) => Object.fromEntries(r.facts.filter((f) => f.kind === 'look' && f.part === part && f.when == null).map((f) => [f.word, f.value]));
const held = (r) => r.faults.filter((f) => /Figma holds one/.test(f));
const DIV = [{ id: 'root', element: 'div' }];
test('two names of one row on one part under one condition, to different values, are refused by name', () => {
  const twins = held(takeOf({ parts: DIV, looks: [{ part: 'root', set: { 'padding-top': '4px', 'padding-block-start': '8px' } }] }));
  assert.equal(twins.length, 1, twins.join('\n'));
  assert.match(twins[0], /padding-block-start "8px" and padding-top "4px" .*paddingTop/);
  assert.equal(held(takeOf({ parts: DIV, looks: [{ part: 'root', set: { gap: '4px' } }, { part: 'root', set: { 'column-gap': '8px' } }] })).length, 1);
  assert.deepEqual(held(takeOf({ parts: DIV, looks: [{ part: 'root', set: { gap: '4px', 'column-gap': '4px' } }] })), []);
});
test('one condition written with its keys in another order is one condition', () => {
  const props = { a: { type: 'boolean' }, b: { type: 'boolean' } };
  const r = takeOf({ props, parts: DIV, looks: [{ part: 'root', when: { prop: { a: true, b: true } }, set: { 'padding-block': '8px' } }, { part: 'root', when: { prop: { b: true, a: true } }, set: { 'padding-block-start': '4px' } }] });
  assert.equal(held(r).length, 1, held(r).join('\n'));
});
test('a fill never lands on a longhand a stated declaration reaches: the rest of the row is filled through its own rows', () => {
  const got = filledOn(takeOf({ parts: DIV, looks: [{ part: 'root', set: { 'padding-block-start': '8px', 'border-color': 'red' } }] }), 'root');
  assert.equal(got['pad-block'], undefined);
  assert.equal(got.edge, undefined);
  assert.deepEqual([got['padding-block-start'], got['padding-block-end'], got['edge-tint']], ['8px', '0', 'red']);
});
test('a shorthand whose own initial webref states is filled with it, never one built from its longhands', () => {
  assert.equal(filledOn(takeOf({ parts: DIV, looks: [{ part: 'root', set: { opacity: '1' } }] }), 'root').shade, 'none');
});
test('a row\'s browser answer is looked up under every CSS name it covers, a narrower one filling its own longhand', () => {
  const r = takeOf({ parts: [{ id: 'opt', element: 'option' }], looks: [{ part: 'opt', set: { opacity: '1' } }] });
  const got = filledOn(r, 'opt');
  assert.equal(got['pad-block'], undefined);
  assert.equal(got['padding-block-start'], '0px');
});
test('a browser answer that is Chrome\'s own internal value is refused by name, never filled', () => {
  const r = takeOf({ parts: [{ id: 'opt', element: 'option' }], looks: [{ part: 'opt', set: { opacity: '1' } }] });
  assert.ok(r.faults.some((f) => /padding-bottom .*-internal-auto-base\(1px, 0\), is Chrome's own internal value/.test(f)), r.faults.join('\n'));
  assert.ok(!Object.values(filledOn(r, 'opt')).some((v) => String(v).startsWith('-internal-')));
});
test('flex or grid is read from the display value\'s keywords, never a word inside another value', () => {
  const lays = (display) => takeOf({ parts: [{ id: 'root', element: 'div' }, { id: 'in', parent: 'root', element: 'span' }], looks: [{ part: 'root', set: { display } }] }).told.some((t) => /it lays its parts out as/.test(t));
  assert.ok(lays('inline-flex'));
  assert.ok(lays('block grid'));
  assert.ok(!lays('-internal-auto-base(block, flex)'));
});
test('the drawer fills its code before its data, and reads no pattern in the data', () => {
  const set = { name: '__WEIGHT__', description: 'say $& and $1 and __DATA__', contract: 'c', properties: {}, variants: [{ name: '__WEIGHT__=a', node: { children: [] } }] };
  const { code } = drawCode({ collections: [], variables: [], sets: [set] }, { page: 'P' });
  const first = code.split('\n')[0];
  assert.ok(first.startsWith('const F = ') && first.endsWith(';'), first.slice(0, 80));
  const F = JSON.parse(first.slice('const F = '.length, -1));
  assert.equal(F.sets[0].name, '__WEIGHT__');
  assert.equal(F.sets[0].description, 'say $& and $1 and __DATA__');
  assert.equal(F.sets[0].variants[0].name, '__WEIGHT__=a');
  assert.equal(code.split(WEIGHT_CODE).length, 2, 'the weight code is in the code once');
});
test('an alpha is a byte only as the byte\'s decimal or its 32-bit float, never near one', () => {
  assert.deepEqual(colourOf('rgba(18, 52, 86, 0.2)'), { color: '#123456', opacity: 0.2 });
  assert.deepEqual(colourOf('rgba(18, 52, 86, 0.20000000298023224)'), { color: '#123456', opacity: 0.20000000298023224 });
  assert.match(colourOf('rgba(18, 52, 86, 0.20000005)').why || '', /no whole byte/);
});
test('each logical longhand webref groups stands for a physical one of its group, inset, overflow, corner and background-position too', () => {
  const web = loadSources().web;
  assert.deepEqual(['inset-inline-start', 'inset-block-end', 'overflow-inline', 'overscroll-behavior-block', 'background-position-inline', 'corner-start-start-shape'].map((n) => physical(n, web)), ['left', 'bottom', 'overflow-x', 'overscroll-behavior-y', 'background-position-x', 'corner-top-left-shape']);
  assert.deepEqual(Object.keys(web).filter((n) => web[n].group && /inline|block|start|end/.test(n) && /inline|block|start|end/.test(physical(n, web))), []);
  assert.deepEqual([...expand('inset-inline', '1px 2px', web)], [['left', '1px'], ['right', '2px']]);
});
test('table.json and table-sources.json are what table-sources.mjs writes from them, a cited row whose trip does not hold dropped with why', () => {
  const t = json('table.json'), s = json('table-sources.json'), { rows, record } = generate([...t.rows, ...TRIP_LOST]);
  assert.deepEqual(rows, t.rows);
  assert.deepEqual({ joined: s.joined, rows: s.rows, lost: s.lost, narrowed: s.narrowed, dropped: s.dropped }, record);
  for (const w of Object.keys(s.dropped)) assert.ok(!t.rows.some((r) => r.word === w) && TRIP_LOST.some((r) => r.word === w), w);
  for (const r of t.rows.filter(isCssRow)) assert.equal(tripOf(r, trips), null, r.word);
});
test('css-initials.json holds every property webref lists, an initial or an inherited webref does not state named, never false', () => {
  const p = json('css-initials.json').properties, web = webrefJson().json.properties.filter((x) => !x.legacyAliasOf);
  assert.equal(Object.keys(p).length, web.length);
  assert.deepEqual([p['column-width'].initial, p['column-width'].notStated.initial], [null, 'webref\'s css.json gives it no initial']);
  for (const x of web) assert.equal(p[x.name].inherited, x.inherited === 'yes' ? true : x.inherited === 'no' ? false : null, x.name);
  assert.ok(Object.values(p).every((v) => (v.inherited === null) === Boolean(v.notStated?.inherited)));
});
test('a user-agent rule\'s !important is its priority, inherit in a shorthand entry declares nothing, an -internal- value is not stated', () => {
  const rule = (props, shorts = []) => ({ rule: { origin: 'user-agent', style: { cssProperties: props, shorthandEntries: shorts } } });
  const got = declaredOf([rule([{ name: 'display', value: 'none !important' }, { name: 'padding-block', value: '-internal-auto-base(1px, 2px)' }], [{ name: 'border-color', value: 'inherit' }])], ['display', 'padding-block', 'border-color'], 'ua');
  assert.deepEqual(got.display, { value: 'none', important: true, source: 'ua' });
  assert.equal(got['border-color'], undefined);
  assert.equal(got['padding-block'].value, null);
  assert.match(got['padding-block'].source, /internal, no CSS value: not stated/);
});
test('inherit or unset with !important declares nothing either', () => {
  const rule = (value) => [{ rule: { origin: 'user-agent', style: { cssProperties: [{ name: 'display', value }], shorthandEntries: [] } } }];
  assert.deepEqual(declaredOf(rule('inherit !important'), ['display'], 'ua'), {});
  assert.deepEqual(declaredOf(rule('UNSET'), ['display'], 'ua'), {});
  assert.deepEqual(declaredOf(rule('none !important'), ['display'], 'ua'), { display: { value: 'none', important: true, source: 'ua' } });
});
test('border joins its three entries only where each declares, at one priority', () => {
  const rule = (w, st, c) => [{ rule: { origin: 'user-agent', style: { cssProperties: [], shorthandEntries: [{ name: 'border-width', value: w }, { name: 'border-style', value: st }, { name: 'border-color', value: c }] } } }];
  assert.deepEqual(declaredOf(rule('inherit !important', 'solid', 'red'), ['border'], 'ua'), {});
  assert.deepEqual(declaredOf(rule('INHERIT', 'solid', 'red'), ['border'], 'ua'), {});
  assert.deepEqual(declaredOf(rule('2px !important', 'solid', 'red'), ['border'], 'ua'), {});
  assert.equal(declaredOf(rule('2px !important', 'solid !important', 'red !important'), ['border'], 'ua').border.value, '2px solid red');
  assert.equal(declaredOf(rule('2px !important', 'solid !important', 'red !important'), ['border'], 'ua').border.important, true);
});
test('a field a kept row\'s trip never writes is a loss by table-sources.json\'s narrowed why, never "no row carries it"', () => {
  const list = { names: ['strokeAlign', 'zzUnheld'], deprecated: new Set(), readonly: new Set() };
  const got = figmaEntries(list, new Set(), { edge: { strokeAlign: 'its round trip never writes it (the row\'s trip holds strokes)' } });
  assert.equal(got.losses.find((l) => l.name === 'strokeAlign').why, 'narrowed: the row edge keeps the fields its round trip writes, and this one its round trip never writes it (the row\'s trip holds strokes)');
  assert.match(got.losses.find((l) => l.name === 'zzUnheld').why, /^unsupported:/);
  const narrowed = json('table-sources.json').narrowed, file = json('losses.json').losses;
  for (const [word, fields] of Object.entries(narrowed)) for (const f of Object.keys(fields)) assert.match(file.find((l) => l.list === 'figma' && l.name === f)?.why ?? '', new RegExp(`^narrowed: the row ${word} `), f);
});
test('a fill looks up the name it fills first, and names of one row the browser answers differently are refused, in either list order', () => {
  const rows = json('table.json').rows, flipped = rows.map((r) => (Array.isArray(r.css) ? { ...r, css: [...r.css].reverse() } : r));
  const d = { parts: [{ id: 'in', element: 'input' }], looks: [{ part: 'in', set: { opacity: '1' } }] };
  const [a, b] = [takeOf(d), takeOf(d, flipped)];
  const pads = (r) => ['pad-start', 'pad-end'].map((w) => filledOn(r, 'in')[w]);
  assert.deepEqual([pads(a), pads(b)], [[undefined, undefined], [undefined, undefined]]);
  assert.ok(b.faults.some((f) => /padding-left 0px, padding-inline-start 2px|padding-inline-start 2px, padding-left 0px/.test(f)), b.faults.join('\n'));
  assert.ok(a.faults.some((f) => /padding-inline-start 2px, padding-left 0px/.test(f)), a.faults.join('\n'));
});
test('an inherited text property comes from the nearest part that states it or whose element a browser rule sets it for', () => {
  const r = takeOf({ parts: [{ id: 'root', element: 'div' }, { id: 'btn', parent: 'root', element: 'button' }, { id: 'label', parent: 'btn', element: 'span', text: 'label' }], looks: [{ part: 'root', set: { color: 'red' } }] });
  assert.equal(filledOn(r, 'btn').ink, 'buttontext');
});
test('a name a measured round trip lost is told with tripOf\'s why, as losses.mjs builds it', () => {
  if (!TRIP_LOST.length) { console.log('not checked: no row of the table is lost by its round trip (table-sources.json dropped)'); return; }
  const name = [TRIP_LOST[0].css].flat()[0], r = takeOf({ parts: DIV, looks: [{ part: 'root', set: { [name]: '1px' } }] });
  assert.ok(r.told.some((t) => t.endsWith(`${name} is a loss, kept and not carried: ${tripLost('css').get(name)}`)), r.told.join('\n'));
});
test('whether a text property inherits is mdn-data\'s, the Figma writer\'s reader: white-space, which webref leaves unstated', () => {
  const rows = [...json('table.json').rows, { word: 'ws', node: 'TEXT', css: 'white-space', figma: 'x' }];
  const r = takeOf({ parts: [{ id: 'root', element: 'div' }, { id: 'label', parent: 'root', element: 'span', text: 'label' }], looks: [{ part: 'root', set: { opacity: '1' } }] }, rows);
  assert.ok(r.told.some((t) => /states no white-space .*inherited from the page/.test(t)), r.told.join('\n'));
});
const plateWord = converterOf({ word: 'plate' }), opacityWord = converterOf({ word: 'w', css: 'opacity', figma: 'opacity' });
const solid = (opacity) => ({ fills: [{ type: 'SOLID', color: '#123456', opacity }] });
test('an opacity Figma holds that is no byte\'s alpha reads back as a why, never as another colour', () => {
  assert.match(plateWord.get(solid(Math.fround(0.123))).why || '', /no byte's alpha/);
  assert.match(plateWord.get(solid(0.2000000000005)).why || '', /no byte's alpha/);
  assert.deepEqual(plateWord.get(solid(Math.fround(0.3))), { v: 'rgba(18, 52, 86, 0.3)' }, 'what Figma holds once 0.3 is put');
});
test('put takes every alpha get writes: a byte\'s b/255 reads back as CSS Color 4\'s shortest word, and that word is put again', () => {
  for (let b = 0; b <= 255; b++) {
    for (const held of [b / 255, Math.fround(b / 255)]) {
      const g = plateWord.get(solid(held));
      assert.equal(g.why, undefined, `byte ${b}: ${g.why}`);
      const p = plateWord.put(g.v, {});
      assert.equal(p.why, undefined, `byte ${b}: ${g.v} is refused: ${p.why}`);
      assert.deepEqual(plateWord.get(p.fields), g, `byte ${b}`);
      if (!p.fields.fills[0].opacity) continue;
      assert.deepEqual(plateWord.get(solid(Math.fround(p.fields.fills[0].opacity))), g, `byte ${b}, as Figma holds it`);
    }
  }
});
test('an alpha is exact: one a hair off a byte is refused, as is one outside 0 to 1', () => {
  assert.match(colourOf('rgba(18, 52, 86, 0.2000000000005)').why || '', /no whole byte/);
  assert.match(colourOf('rgba(0, 0, 0, 2)').why || '', /outside 0 to 1/);
  assert.match(converterOf({ word: 'shade' }).put('rgba(0, 0, 0, 2) 1px 2px 3px 4px').why || '', /outside 0 to 1/);
});
test('a number Figma holds as a 32-bit float reads back as the shortest decimal of that float, and a value it does not hold comes back changed', () => {
  assert.deepEqual(opacityWord.get({ opacity: Math.fround(0.2) }), { v: '0.2' });
  const pad = converterOf({ word: 'w', css: 'x', figma: 'paddingTop' });
  assert.deepEqual(pad.get({ paddingTop: Math.fround(7.1) }, {}), { v: '7.1px' });
  assert.deepEqual(converterOf({ word: 'shade' }).get({ effects: [{ type: 'DROP_SHADOW', color: '#123456', offset: { x: Math.fround(0.1), y: 2 }, radius: 3, spread: 4, visible: true, blendMode: 'NORMAL' }] }), { v: '#123456 0.1px 2px 3px 4px' });
  const p = opacityWord.put('0.1234567891');
  assert.notEqual(opacityWord.get(p.fields).v, '0.1234567891', 'the writer names it lost');
  assert.deepEqual(opacityWord.get({ opacity: Math.fround(0.1234567891) }), opacityWord.get(p.fields));
});
test('a path keeps every digit a 32-bit float holds, and names the ones it does not', () => {
  const { put, get } = SVG_FIELD.vectorPaths;
  const r = put('M 0 0 L 0.1234567 1e-7 Z');
  assert.equal(r.fields.vectorPaths[0].data, 'M 0 0 L 0.1234567 1e-7 Z');
  assert.equal(get([{ windingRule: 'NONZERO', data: `M 0 0 L ${Math.fround(0.1234567)} ${Math.fround(1e-7)} L 0 0 Z` }]).v, 'M 0 0 L 0.1234567 1e-7 Z');
  assert.match(put('M 0 0 L 0.1234567891 1 Z').why || '', /0\.1234567891 comes back 0\.12345679/);
  assert.equal(put('m 0.1 0.2 l 0.2 0').why, undefined, 'a relative sum is the decimal it states');
});
test('a stroke weight or miter limit is a decimal number, and a dash length\'s unit lost is named', () => {
  for (const v of ['', '0x10', ' ', '1e', 'Infinity']) {
    assert.equal(SVG_FIELD.strokeWeight.put(v).why, 'not a number', JSON.stringify(v));
    assert.match(SVG_FIELD.strokeMiterLimit.put(v).why || '', /not a number/, JSON.stringify(v));
  }
  assert.deepEqual(SVG_FIELD.strokeWeight.put('2'), { fields: { strokeWeight: 2 } });
  assert.match(SVG_FIELD.strokeWeight.put('0.1234567891').why || '', /comes back "0.12345679"/);
  const d = SVG_FIELD.dashPattern.put('4px 2px');
  assert.deepEqual(d.fields, { dashPattern: [4, 2] });
  assert.match(d.why || '', /comes back "4 2"/);
  assert.deepEqual(SVG_FIELD.dashPattern.put('4 2'), { fields: { dashPattern: [4, 2] } });
});
test('an svg paint comes back word for word, or its put names what comes back instead; a hidden or blended paint reads back as a why', () => {
  const { put, get } = SVG_FIELD.fills;
  for (const v of ['#123456', 'rgba(18, 52, 86, 0.2)', 'transparent', 'none']) {
    const p = put(v);
    assert.equal(p.why, undefined, v);
    assert.deepEqual(get(p.fields.fills), { v }, v);
  }
  for (const [v, b] of [['#ABCDEF', '#abcdef'], ['#abc', '#aabbcc'], ['rgb(1, 2, 3)', '#010203']]) {
    const p = put(v);
    assert.deepEqual(get(p.fields.fills), { v: b }, v);
    assert.match(p.why || '', new RegExp(`comes back "${b}"`), v);
  }
  const solid = (o) => [{ type: 'SOLID', color: '#123456', opacity: 1, ...o }];
  assert.match(get(solid({ visible: false })).why || '', /hidden/);
  assert.match(get(solid({ blendMode: 'MULTIPLY' })).why || '', /MULTIPLY/);
  assert.match(plateWord.get({ fills: solid({ visible: false }) }).why || '', /hidden/);
  assert.match(plateWord.get({ fills: solid({ blendMode: 'MULTIPLY' }) }).why || '', /MULTIPLY/);
  assert.deepEqual(plateWord.get({ fills: solid({ visible: true, blendMode: 'NORMAL' }) }), { v: '#123456' });
});
test('a relative path sums exactly, a lost digit and a changed spelling are both named, and a path must begin with a moveto', () => {
  const { put } = SVG_FIELD.vectorPaths;
  assert.match(put('M 1 0 l 0.000000000000001 5').why || '', /1\.000000000000001 comes back 1/);
  assert.equal(put('M 0.1 0 l 0.2 5 Z').why, undefined, 'a relative sum a 32-bit float holds');
  assert.match(put('M 0 0 L 0.10000000000000000001 1').why || '', /0\.10000000000000000001 comes back 0\.1/);
  const both = put('M 0 0 L 0.1234567891 1 L 0 0 Z').why || '';
  assert.match(both, /0\.1234567891 comes back/);
  assert.match(both, /spells every closed subpath/);
  for (const d of ['L 1 1', 'Q 1 1 2 2', 'z']) assert.match(put(d).why || '', /begins with a moveto/, d);
});
test('a value outside its field\'s range is refused, naming the range\'s source; a border\'s colour may hold spaces; a word is found only as an own key', () => {
  const w = (word) => converterOf({ word });
  for (const [word, v] of [['edge', '-1px solid #123456'], ['shade', '#123456 1px 2px -3px 4px'], ['corner', '-4px'], ['across', '-7px'], ['down', '-7px'], ['type-size', '-1px'], ['type-size', '0.5px'], ['type-weight', '0'], ['type-weight', '99999']]) {
    assert.match(w(word).put(v, {}).why || '', /plugin-api\.d\.ts|css-fonts-4/, `${word} ${v}`);
  }
  assert.match(converterOf({ word: 'w', css: 'x', figma: 'width' }).put('-7px', {}).why || '', /0\.01/);
  assert.match(SVG_FIELD.strokeWeight.put('-1').why || '', /non-negative/);
  assert.match(SVG_FIELD.dashPattern.put('-4 2').why || '', /negative/);
  assert.equal(w('shade').put('#123456 1px 2px 3px -4px', {}).why, undefined, 'a negative spread shrinks the shadow');
  assert.equal(w('type-weight').put('1000', {}).why, undefined);
  const e = w('edge').put('1px solid rgba(18, 52, 86, 0.2)', {});
  assert.equal(e.why, undefined);
  assert.deepEqual(w('edge').get(e.fields, e.bound), { v: '1px solid rgba(18, 52, 86, 0.2)' });
  for (const v of ['constructor', 'toString', '__proto__']) {
    assert.match(w('main-place').put(v).why || '', /no Figma place/, v);
    assert.match(w('cross-place').put(v).why || '', /no Figma place/, v);
    assert.match(SVG_FIELD.strokeCap.put(v).why || '', /no StrokeCap/, v);
    assert.match(SVG_FIELD.strokeJoin.put(v).why || '', /no StrokeJoin/, v);
    assert.equal(converterOf({ word: v }), undefined, v);
    assert.equal(svgConverter({ word: 'w', figma: v }), undefined, v);
  }
});
if (failed) { console.log(`${failed} failed`); process.exit(1); }
