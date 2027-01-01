/* css-pairs.mjs: the probe asks every settable field, a run is recorded only when it left nothing behind, and the stored
   pairing is what its hash says. Run: node tools/round-trip/test-css-pairs.mjs */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { fieldsToProbe, probeScript, pairsFile, joined, sum, PAIRS, RAW, PROBED_TYPES } from './css-pairs.mjs';
import { converterOf, svgConverter, FIELD_WORDS, WEIGHT_CODE, SVG_FIELD, colourOf } from './figma-words.mjs';
import { drawCode } from './draw/plugin.mjs';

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
if (failed) { console.log(`${failed} failed`); process.exit(1); }
