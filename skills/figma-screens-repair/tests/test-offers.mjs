// tests/test-offers.mjs — the offered rows of a relink run, grouped and ranked (scripts/offers.mjs)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { offersOf, picksOf, unreadValues, variablesOf } from '../scripts/offers.mjs';

const V = (name, value, scopes, collection = 'Tokens') => ({ name, key: 'k' + name, collection, type: typeof value === 'number' ? 'FLOAT' : 'COLOR', value, scopes });
const variables = [V('Space/4', 4, ['GAP']), V('Space/8', 8, ['GAP']), V('Any/8', 8, ['ALL_SCOPES']), V('Prose/8', 8, ['GAP']), V('Space/12', 12, ['GAP']), V('Radius/5', 5, ['CORNER_RADIUS']),
  V('Text/strong', '#111111', ['TEXT_FILL']), V('Text/soft', '#141414', ['TEXT_FILL']), V('Text/far', '#ff0000', ['TEXT_FILL']), V('Text/glass', '#11111180', ['TEXT_FILL'])];
const S = (name, family, weight, size, lh, ls = 0) => ({ name, key: 's' + name, family, weight, size, authored: { lineHeight: { unit: 'PERCENT', value: lh }, letterSpacing: { unit: 'PERCENT', value: ls } } });
const styles = [S('Body/md', 'Inter', 'Regular', 16, 150), S('Body/sm', 'Inter', 'Regular', 14, 150), S('Body/md-bold', 'Inter', 'Bold', 16, 150), S('Heading/xl', 'Serif', 'Bold', 40, 110)];
const given = { variables, styles };
let n = 0; const row = (o) => ({ key: 'x', id: '1:' + ++n, layer: 'Screen / Layer ' + n, why: 'no variable has this value and scope', ...o });
const gap = (value, field = 'paddingLeft') => row({ field, type: 'FLOAT', value, scope: 'GAP' });
const text = (look) => row({ why: 'no text style has every property of this text', look: { family: 'Inter', weight: 'Regular', size: 16, lineHeight: { unit: 'PIXELS', value: 24 }, letterSpacing: { unit: 'PERCENT', value: 0 }, ...look } });
const run = (rule, ...offered) => offersOf([{ rows: [{ rule, id: '1:0', offered }] }], given);
const names = (r, i = 0) => r.groups[i].alternatives.map((a) => a.rank + ' ' + a.name);
let ok = 0; const test = (what, f) => { f(); ok++; console.log('ok ' + what); };

test('a number is ranked by its distance, ties one rank, a variable made for the field first', () => {
  const r = run('screen-unbound', gap(7));
  assert.deepEqual(names(r), ['1 Prose/8', '1 Space/8', '3 Any/8']);
  assert.equal(r.groups[0].alternatives[0].off, '7 → 8');
  assert.deepEqual(names(run('screen-unbound', gap(8)))[0], '1 Prose/8');
  assert.equal(run('screen-unbound', gap(8)).groups[0].alternatives[0].off, 'the same value');
});
test('a tie with the last one shown is shown too, never cut', () => {
  const many = { variables: [1, 2, 3, 4, 5].map((k) => V('Same/' + k, 8, ['GAP'])), styles };
  assert.deepEqual(offersOf([{ rows: [{ rule: 'screen-unbound', id: '1:0', offered: [gap(7)] }] }], many).groups[0].alternatives.map((a) => a.rank), [1, 1, 1, 1, 1]);
});
test('a variable of another scope is no alternative', () => assert.ok(!names(run('screen-unbound', gap(5))).join().includes('Radius')));
test('a colour is ranked by how near it looks; a far one, or another alpha, is left out', () => {
  const r = run('screen-unbound', row({ field: 'fills[0]', type: 'COLOR', scope: 'TEXT_FILL', value: '18,18,18,255' }));
  assert.deepEqual(names(r), ['1 Text/strong', '2 Text/soft']);
  assert.equal(r.groups[0].what, 'TEXT_FILL #121212');
  const none = run('screen-unbound', row({ field: 'fills[0]', type: 'COLOR', scope: 'TEXT_FILL', value: '0,200,0,255' })).groups[0];
  assert.deepEqual([none.alternatives, none.none], [[], 'nothing in the library is near']);
});
test('a text style is ranked by how many properties differ, then the size; px and percent are read alike', () => {
  const r = run('screen-text', text({ size: 15, lineHeight: { unit: 'PIXELS', value: 24 } }));
  assert.deepEqual(names(r), ['1 Body/md', '2 Body/md-bold', '2 Body/sm']);
  assert.equal(r.groups[0].alternatives[0].off, 'size 15 → 16');
  assert.equal(run('screen-text', text()).groups[0].alternatives[0].off, 'the same family, weight, size, line height, letter spacing');
  assert.match(run('screen-text', text({ lineHeight: { unit: 'AUTO' } })).groups[0].alternatives[0].off, /^line height auto → 24$/);
  assert.match(run('screen-text', text({ letterSpacing: { unit: 'PIXELS', value: 0.16 } })).groups[0].alternatives[0].off, /^letter spacing 0.01 → 0$/);
});
test('rows one answer fits are one group, the largest first', () => {
  const r = run('screen-unbound', gap(5), gap(7), gap(7, 'itemSpacing'), gap(7, 'paddingTop'));
  assert.equal(r.offered, 4);
  assert.deepEqual(r.groups.map((g) => g.layers.length), [3, 1]);
  assert.deepEqual(r.groups[0].layers.map((l) => l.field), ['paddingLeft', 'itemSpacing', 'paddingTop']);
});
test('a detached frame and a part name their component and what would differ; the same difference is one group', () => {
  const d = (screen, to) => row({ from: 'Button', to: 'Button / Size=md', why: 'the component does not look the same', differs: [{ layer: screen + ' / Button', at: '', field: 'height', from: 49, to }] });
  const r = run('screen-detached', d('A', 48), d('B', 48), d('C', 40));
  assert.deepEqual(r.groups.map((g) => g.layers.length), [2, 1]);
  assert.deepEqual(r.groups[0].alternatives, [{ rank: 1, name: 'Button / Size=md', off: 'height 49 → 48' }]);
  assert.match(run('screen-foreign', row({ from: 'Chip', to: null, why: 'no component of that name' })).groups[0].none, /^not ranked/);
});
test('a row that says nothing to rank by is its own group, said, never dropped', () => {
  const r = run('screen-unbound', row({ field: 'paddingLeft', value: null, why: 'not reached' }), row({ field: 'paddingLeft', value: null, why: 'not reached' }));
  assert.equal(r.groups.length, 2);
  assert.match(r.groups[0].none, /^not ranked/);
  assert.match(run('screen-text', text({ size: null })).groups[0].none, /^not ranked/);
});
test('the place inside a part tells two differences apart; the name a person gave a detached frame does not', () => {
  const d = (from, at) => row({ from, to: 'Button', why: 'x', differs: [{ layer: from + ' / ' + at, at, field: 'text', from: 'A', to: 'B' }] });
  assert.deepEqual(run('screen-detached', d('Button', 'Label'), d('Button', 'Icon')).groups.map((g) => g.alternatives[0].off), ['Label text A → B', 'Icon text A → B']);
  assert.equal(run('screen-detached', d('Button', 'Label'), d('Button 2', 'Label')).groups.length, 1);
  assert.equal(run('screen-foreign', d('Button', 'Label'), d('Knob', 'Label')).groups.length, 2);
});
test('a value in two kinds of field is two questions, and so is one in another mode', () => {
  assert.equal(run('screen-unbound', gap(7), row({ field: 'topLeftRadius', type: 'FLOAT', value: 7, scope: 'CORNER_RADIUS' })).groups.length, 2);
  const r = run('screen-unbound', gap(7), row({ field: 'paddingTop', type: 'FLOAT', value: 7, scope: 'GAP', modes: ['Tokens'] }));
  assert.deepEqual(r.groups.map((g) => g.alternatives.length), [3, 0]);
});
test('the colour limit is 0.03 by OKLab, on both sides of it', () => {
  const near = (value) => { const o = offersOf({ rows: [{ rule: 'screen-unbound', id: '1:0', offered: [row({ field: 'fills[0]', type: 'COLOR', scope: 'TEXT_FILL', value: '128,128,128,255' })] }] }, { variables: [V('C', value, ['TEXT_FILL'])], styles }); return o.groups[0].alternatives.map((a) => a.off); };
  assert.match(near('#888888')[0], /^#888888, 0\.02\d* away$/);
  assert.deepEqual(near('#8c8c8c'), []);
  assert.deepEqual(near('#80a080'), []);
  assert.deepEqual(near('#808080'), ['the same colour']);
});
test('of styles that differ in as many properties, the nearer size is first; what a side does not say is said', () => {
  const two = { variables, styles: [S('A/far', 'Inter', 'Regular', 30, 150), S('B/near', 'Inter', 'Regular', 18, 150)] };
  const of = (g, look) => offersOf({ rows: [{ rule: 'screen-text', id: '1:0', offered: [text(look)] }] }, g).groups[0].alternatives;
  assert.deepEqual(of(two, { lineHeight: { unit: 'PERCENT', value: 150 } }).map((a) => a.name), ['B/near', 'A/far']);
  assert.match(of({ variables, styles: [styles[0]] }, { letterSpacing: null })[0].off, /^letter spacing not known → 0$/);
});
test('a step that failed whole is said, never read as nothing to offer', () => {
  const r = offersOf({ rows: [{ rule: 'screen-text', id: '1:0', error: 'boom', left: { key: 'k', why: 'boom' } }, { rule: 'screen-unbound', id: '1:0', bound: [], offered: [] }] }, given);
  assert.deepEqual(r, { offered: 0, groups: [], notJudged: [{ screen: '1:0', rule: 'screen-text', why: 'boom' }] });
});
test('layers that came back with no row are said, and so are the differences past the first eight', () => {
  assert.deepEqual(offersOf({ rows: [{ rule: 'screen-text', id: '1:0', offered: [], short: '2 of the 3 layers' }] }, given).notJudged, [{ screen: '1:0', rule: 'screen-text', why: '2 of the 3 layers' }]);
  const part = (o) => offersOf({ rows: [{ rule: 'screen-detached', id: '1:0', offered: [{ id: '1:1', layer: 'B', from: 'B', to: 'Button', why: 'w', more: 3, ...o }] }] }, given).groups[0].alternatives.at(-1).off;
  assert.match(part({ differs: [{ layer: 'B', at: '', field: 'opacity', from: 1, to: 0 }] }), /, and 3 more$/);
});
test('a detached frame that differs is picked by key; one that would lose words, by none; a long value is cut', () => {
  const of = (o) => offersOf({ rows: [{ rule: 'screen-detached', id: '1:0', offered: [{ id: '1:1', layer: 'B', from: 'B', to: 'Button', why: 'w', ...o }] }] }, given).groups[0].alternatives;
  const differs = [{ layer: 'B', at: '', field: 'opacity', from: 1, to: 0 }], C = (name, unlike, o) => ({ name, key: name, unlike, differs, ...o });
  assert.deepEqual(of({ take: 'k', differs }).map((a) => [a.key, a.off]), [['k', 'opacity 1 → 0']]);
  assert.deepEqual(of({ candidates: [C('sm', 1), C('md', 1), C('lg', 2)] }).map((a) => [a.rank, a.key]), [[1, 'sm'], [1, 'md'], [3, 'lg']]);
  const [lost] = of({ take: 'k', differs, lost: ['words on Label'] });
  assert.ok(!lost.key && /would lose .*words on Label/.test(lost.off), lost.off);
  assert.ok(of({ take: 'k', differs: [{ layer: 'B', at: '', field: 'text', from: 'x'.repeat(500), to: 'y' }] })[0].off.length < 120);
});
{
  const part = (o) => row({ from: 'Button', to: 'Button', why: 'the official one shows it differently', ...o }), C = (name, key, o) => ({ name, key, off: 'height 30 → 32', ...o });
  const move = (o, more) => offersOf([{ to: 'L', ...more, rows: [{ rule: 'screen-foreign', id: '1:0', offered: [].concat(o) }] }], given), pick = (o, more) => { const g = move(o, more).groups[0]; return [g.pick, g.filled]; };
  const two = [C('Button', 'b1'), C('Plus', 'p1')];
  test('a move has the one official part of the name already picked, and says it was filled in', () => {
    const r = move(part({ candidates: [C('Button', 'b1')] }));
    assert.deepEqual([r.to, r.groups[0].pick, r.groups[0].filled], ['L', 'b1', true]);
    assert.deepEqual(Object.values(picksOf(r)).map((p) => p.take), ['b1']);
  });
  test('…never where two share the name, only near variants are known, or the run refused an answer', () => {
    assert.deepEqual(pick(part({ candidates: two })), [undefined, undefined]);
    assert.deepEqual(pick(part({ candidates: [C('Button', 'b1', { unlike: 1 })] })), [undefined, undefined]);
    assert.deepEqual(pick(part({ candidates: [C('Button', 'b1')], refused: 'it changed since' })), [undefined, undefined]);
  });
  test('…and an answer the person gave stands over it', () => {
    const r = move(part({ candidates: [C('Button', 'b1')], pick: 'keep' }));
    assert.deepEqual([r.groups[0].pick, r.groups[0].filled], ['keep', undefined]);
  });
  test('without a move nothing is picked, and a move fills no value or text the finder calls unbound', () => {
    const r = offersOf([{ rows: [{ rule: 'screen-foreign', id: '1:0', offered: [part({ candidates: [C('Button', 'b1')] })] }] }], given);
    assert.deepEqual([r.to, r.groups[0].pick], [undefined, undefined]);
    assert.ok(!offersOf([{ to: 'L', rows: [{ rule: 'screen-unbound', id: '1:0', offered: [gap(8)] }] }], given).groups[0].pick);
  });
}
test('a variable is offered at the value it has at rest, each collection in its own default, not in the mode its own is named after', () => {
  const t = { collections: { Hues: { id: 'C:Hues', modes: ['Dark', 'Light'], defaultMode: 'Dark', values: { Dark: { ink: 8 }, Light: { ink: 4 } }, alias: {}, aliasTo: {} },
      Part: { id: 'C:Part', modes: ['Light', 'Dark'], defaultMode: 'Light', values: { Light: { 'Part/x': 4 }, Dark: { 'Part/x': 8 } }, alias: { Light: { 'Part/x': 'ink' }, Dark: { 'Part/x': 'ink' } }, aliasTo: Object.fromEntries(['Light', 'Dark'].map((m) => [m, { 'Part/x': { id: 'v', collection: 'Hues', collectionId: 'C:Hues', modeId: '1:0', modes: 2, further: [] } }])), keys: { 'Part/x': 'kp' } } } };
  assert.deepEqual([variablesOf(t).find((v) => v.name === 'Part/x').value, unreadValues(t)], [8, []]);
});
// a token that points into a collection of several modes is read there, never as the one value stored beside it (report ccaf5c15)
test('a variable that points into another collection is offered at that one\'s default value, and one not known is said, not offered', () => {
  const t = { collections: { Part: { id: 'C:Part', modes: ['Light'], defaultMode: 'Light', values: { Light: { 'Part/x': 4 } }, alias: { Light: { 'Part/x': 'Theme/x' } }, aliasTo: { Light: { 'Part/x': { id: 'v', collection: 'Theme', collectionId: 'C:Theme', modeId: '1:0', modes: 2 } } }, keys: { 'Part/x': 'kp', 'Theme/x': 'kt' } }, Theme: { id: 'C:Theme', modes: ['Dark', 'Light'], defaultMode: 'Dark', values: { Dark: { 'Theme/x': 8 }, Light: { 'Theme/x': 4 } }, alias: {}, aliasTo: {}, keys: { 'Part/x': 'kp', 'Theme/x': 'kt' } } } };
  assert.deepEqual(variablesOf(t).map((v) => [v.name, v.value]), [['Part/x', 8], ['Theme/x', 8]]);
  delete t.collections.Theme;
  assert.deepEqual([variablesOf(t), unreadValues(t).map((u) => /Part\/x, which aliases Theme\/x/.test(u.why))], [[], [true]]);
});
test('the command reads a run and the stored tokens; a file that is no run is refused', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'offers-')), at = (f, x) => { const p = path.join(dir, f); fs.writeFileSync(p, JSON.stringify(x)); return p; };
  try {
    const tokens = { collections: { Space: { modes: ['d'], values: { d: { 'Space/8': 8 } }, keys: { 'Space/8': 'k8' }, scopes: { 'Space/8': ['GAP'] } } }, textStyles: styles };
    assert.equal(variablesOf(tokens).length, 1);
    const go = (f) => spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/offers.mjs', import.meta.url)), f, '--relink', at('t.json', tokens)], { encoding: 'utf8' });
    assert.equal(JSON.parse(go(at('run.json', [{ rows: [{ rule: 'screen-unbound', id: '1:0', offered: [gap(7)] }] }])).stdout).groups[0].alternatives[0].name, 'Space/8');
    assert.equal(go(at('audit.json', { audited: [] })).status, 2);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
test('an empty file, as a run that failed leaves, is named as no JSON, with no stack', () => {
  const r = spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/offers.mjs', import.meta.url)), '/dev/null', '--relink', '/dev/null'], { encoding: 'utf8' });
  assert.ok(r.status === 2 && /^\/dev\/null is not a JSON file this can read/.test(r.stderr) && !/\n\s+at /.test(r.stderr), 'an empty file, as a run that failed leaves, is named as no JSON, with no stack: ' + r.stderr);
});
console.log(`${ok} passed`);
