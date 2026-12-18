// node tools/snapshot/test-unstored.mjs
// unstored.mjs: the in-file read run against a stub of Figma's API, and each answer's kind.
import { inFile, kindOf, unstoredOf } from './unstored.mjs';

let failed = 0, passed = 0;
const expect = (what, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (ok) passed++; else { failed++; console.log(`FAIL ${what}\n  got  ${JSON.stringify(got)}\n  want ${JSON.stringify(want)}`); }
};

// a page, a set on it with a variant, a deleted local main (no page above it), another library's main
const page = { type: 'PAGE', name: 'Select', parent: null };
const set = { type: 'COMPONENT_SET', id: '1:1', key: 'k-set', parent: page };
const nodes = {
  '1:2': { type: 'COMPONENT', name: 'Size=Large', key: 'k-var', remote: false, parent: set },
  '2:1': { type: 'COMPONENT', name: 'Old', key: 'k-old', remote: false, parent: null },
  '3:1': { type: 'COMPONENT', name: 'Lent', key: 'k-lent', remote: true, parent: null },
  '5:1': { type: 'COMPONENT', name: 'Gone', key: 'k-gone', remote: false, removed: true, parent: page },
};
const figma = { getNodeByIdAsync: async (id) => { if (id === '9:9') throw new Error('bad id'); return nodes[id] || null; } };
const run = (ids) => new Function('figma', `return (async () => {${inFile(ids)}})()`)(figma);

const got = await run(['1:2', '2:1', '3:1', '4:4', '9:9', '5:1']);
expect('a variant on a page: its set\'s key and the page', got[0], { id: '1:2', found: true, type: 'COMPONENT', name: 'Size=Large', remote: false, removed: false, key: 'k-set', page: 'Select' });
expect('the kinds, one per answer: no page, or removed, is deleted', got.map((a) => kindOf(a).kind), ['local', 'deleted', 'remote', 'missing', 'unread', 'deleted']);
expect('a node of another key at the id is not the main', kindOf(got[0], 'k-wanted').kind, 'other');
expect('…of the key recorded, it is', kindOf(got[0], 'k-set').kind, 'local');
expect('no answer at all is unread', kindOf(undefined).kind, 'unread');

// the list is one row per key and file, every component placing it named
const inst = (key, id) => ({ type: 'INSTANCE', name: 'x', instanceOf: 'Gone / Size=Large', instanceOfKey: key, instanceOfId: id });
const specs = [
  { name: 'A', folder: 'a', key: 'k-a', file: 'F1', variants: [{ name: 'Rest', children: [inst('k-gone', '2:1')] }] },
  { name: 'B', folder: 'b', key: 'k-b', file: 'F1', variants: [{ name: 'Rest', children: [inst('k-gone', '2:1')] }, { name: 'Hover', children: [inst('k-gone', '2:1')] }] },
  { name: 'C', folder: 'c', key: 'k-c', file: 'F2', variants: [{ name: 'Rest', children: [inst('k-gone', '7:7')] }] },
];
expect('one row per key and placing file (an id is its file\'s), each placing component once', unstoredOf(specs), [
  { key: 'k-gone', id: '2:1', file: 'F1', instanceOf: 'Gone / Size=Large', from: ['a', 'b'] },
  { key: 'k-gone', id: '7:7', file: 'F2', instanceOf: 'Gone / Size=Large', from: ['c'] }]);

console.log(`${failed ? 'FAIL' : 'pass'} — ${passed} of ${passed + failed} assertions`);
process.exit(failed ? 1 : 0);
