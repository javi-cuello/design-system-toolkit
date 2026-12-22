// tests/test-offers.mjs — the offered rows of a relink run, grouped and ranked (scripts/offers.mjs)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { offersOf } from '../scripts/offers.mjs';
import { variablesOf } from '../scripts/session.mjs';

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
  assert.equal(run('screen-text', text()).groups[0].alternatives[0].off, 'the same type');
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
  const d = (screen, to) => row({ from: 'Button', to: 'Button / Size=md', why: 'the component does not look the same', differs: [{ layer: screen + ' / Button', field: 'height', from: 49, to }] });
  const r = run('screen-detached', d('A', 48), d('B', 48), d('C', 40));
  assert.deepEqual(r.groups.map((g) => g.layers.length), [2, 1]);
  assert.deepEqual(r.groups[0].alternatives, [{ rank: 1, name: 'Button / Size=md', off: 'Button height 49 → 48' }]);
  assert.match(run('screen-foreign', row({ from: 'Chip', to: null, why: 'no component of that name' })).groups[0].none, /^not ranked/);
});
test('a row that says nothing to rank by is its own group, said, never dropped', () => {
  const r = run('screen-unbound', row({ field: 'paddingLeft', value: null, why: 'not reached' }), row({ field: 'paddingLeft', value: null, why: 'not reached' }));
  assert.equal(r.groups.length, 2);
  assert.match(r.groups[0].none, /^not ranked/);
  assert.match(run('screen-text', text({ size: null })).groups[0].none, /^not ranked/);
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
console.log(`${ok} passed`);
