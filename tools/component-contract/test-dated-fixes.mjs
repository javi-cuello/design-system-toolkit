// node --test tools/component-contract/test-dated-fixes.mjs — the case of a fix whose own tests cannot show it red: each is
// one report's, run by `red-first.mjs --prove <fix> --from` on the code before that fix, so it asks only through what that
// code had, its fixtures brought with it, imports inside its own case, and stands apart: here one failing case never hides the next.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { brokenMain } from './fixtures/figma-stand-ins.mjs';
import { inputOf } from './fixtures/page-stand-ins.mjs';

const require = createRequire(import.meta.url), fromCode = () => import('./from-code.mjs');

test('report d1e14a60: a readonly box saying aria-haspopup false or empty opens nothing, so it reads read-only', async () => {
  const { flagsInside } = await fromCode();
  const read = (attrs) => flagsInside({ tagName: 'DIV' }, [inputOf(attrs)], ['required', 'readonly']).join();
  assert.deepEqual(['false', '', 'dialog'].map((v) => read({ readonly: '', 'aria-haspopup': v })), ['readonly', 'readonly', '']);
});
test('report 951033fd: a held instance read again after a variant opened it by its component alone has its kind restated by no variant', async () => {
  const { foreignAsInstance } = await fromCode();
  const c = { props: { size: { type: 'enum', values: ['lg', 'md'], default: 'lg' }, tone: { type: 'enum', values: ['ok', 'warn'], default: 'ok' } },
    anatomy: { root: { kind: 'container' }, st: { kind: 'instance', parent: 'root', component: 'Base (remote kB)', key: 'kB' } },
    variants: [{ when: { tone: 'warn' }, set: { 'st.kind': 'container', 'st.foreign': 'Base' } }, { when: { size: 'md', tone: 'warn' }, set: { 'st.kind': 'instance', 'st.foreign': null }, combination: true }] };
  foreignAsInstance(c);
  assert.deepEqual(c.variants[1].set, { 'st.component': 'Base (remote kB)' });
});
test('report 46386c18: on a page made by hand, a component beside a slot its size does not draw is said and never read as the slot\'s', async () => {
  const { passedSwaps } = await fromCode();
  const slot = { component: 'Slot', props: {}, anatomy: { root: { kind: 'container' } } }, a = { component: 'Kit/Top', props: {}, anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root' } } }, lib = { slot, a };
  const large = { component: 'Large', props: { size: { type: 'enum', values: ['s', 'l'], default: 's', figma: 'Size' }, head: { type: 'instance', figma: 'head', swaps: ['shead'] } }, anatomy: { root: { kind: 'container' } },
    variants: [{ when: { size: 'l' }, add: { shead: { kind: 'instance', parent: 'root', component: 'Slot', order: 0 } } }] };
  const at = (Size) => { const said = [], read = passedSwaps(large, 'p', [{ id: 'p/x', kind: 'instance', parent: 'p', slug: 'a' }], (s) => lib[s], (n) => Object.values(lib).find((x) => x.component === n), { Size }, () => false, new Map(), (f) => said.push(f), false); return [read, said]; };
  assert.deepEqual([at('s'), at('l')], [[{}, ['head']], [{ head: 'Top' }, []]]);
});
test('report 36f44a51: a token two collections hold is read in the one the layer is bound to, not the first', () => {
  const { valueOf } = require('../snapshot/tokens.cjs');
  const two = { collections: { A: { modes: ['Light'], values: { Light: { edge: '#111' } } }, B: { modes: ['Light'], values: { Light: { edge: '#00f' } } } } };
  assert.deepEqual([valueOf(two, 'edge', 'light', 'B'), valueOf(two, 'edge', 'light', 'A')], ['#00f', '#111']);
});
test('report 36f44a51: a zero token of the design\'s part is known by the collection that part binds it in', async () => {
  const { zeroTokens } = await fromCode();
  const values = { A: 4, B: 0 }, e = { kind: 'container', background: 'F/x' };
  zeroTokens(e, { kind: 'container', background: 'F/x', radius: 'R/none', collections: { 'R/none': 'B' } }, (t, from) => (t === 'R/none' ? values[from || 'A'] : t));
  assert.equal(e.radius, 'R/none');
});
test('report 6ac98463: a mitre limit, a top border\'s weight or a padding a swapped-out icon\'s walk lists as overridden, with no walked record of the swapped one, is a gap', () => {
  const { derive, mainsFrom } = require('./derive.cjs');
  const box = { w: 20, h: 20, sizing: 'FIXED/FIXED' };
  const gapsFor = (field) => {
    const trail = { name: 'Trail', id: '9:30', props: { Icon: 'INSTANCE_SWAP' }, links: { Icon: { kind: 'mainComponent', layers: [['Icon']] } }, variants: [{ name: 'Trail', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [{ name: 'Icon', type: 'INSTANCE', instanceOf: 'Arrow', ...box, overrides: [field], children: [] }] }] };
    const more = { name: 'More', id: '9:31', props: {}, variants: [{ name: 'More', type: 'COMPONENT', ...box, children: [{ name: 'Glyph', type: 'VECTOR', w: 4, h: 16, x: 8, y: 2, sizing: 'FIXED/FIXED', constraints: 'SCALE/SCALE', fills: ['Text/strong'] }] }] };
    const row = { name: 'Row', id: '9:32', props: {}, variants: [{ name: 'Row', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [{ name: 'Trail', type: 'INSTANCE', instanceOf: 'Trail', props: { Icon: 'More' }, layout: 'HORIZONTAL', sizing: 'HUG/HUG' }] }] };
    return ((derive(row, ['Trail', 'More', 'Arrow'], { mains: mainsFrom({ Trail: trail, More: more }) }).unstated || {}).gaps || []).filter((g) => g.kind === 'swap-override-unattributed').length;
  };
  assert.deepEqual(['fills', 'strokeMiterLimit', 'stokeTopWeight', 'paddingLeft', 'name'].map(gapsFor), [1, 1, 1, 1, 0]);
});
test('report fa624f30: a placed component whose own spec derive cannot read is a gap naming it, never passed for one not held', () => {
  const { derive, mainsFrom } = require('./derive.cjs');
  const broken = brokenMain();
  const host = { name: 'Host', id: '9:91', props: {}, variants: [{ name: 'Host', type: 'COMPONENT', layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'HUG/HUG', children: [{ name: 'Part', type: 'INSTANCE', instanceOf: 'Broken', w: 8, h: 8, sizing: 'FIXED/FIXED' }] }] };
  const gaps = ((derive(host, ['Broken'], { mains: mainsFrom({ Broken: broken }) }).unstated || {}).gaps || []).map((g) => `${g.at}: ${g.why}`);
  assert.ok(gaps.some((g) => /\(Broken\): .*its tree is cut short/.test(g)), JSON.stringify(gaps));
});
test('report d71d7e6d: a set of values a prop takes is a type a screen can import, by the component\'s and the prop\'s name', async () => {
  const { toReact } = await import('./to-markup.mjs');
  const c = { contract: 1, component: 'Tag', props: { tone: { type: 'enum', values: ['calm', 'loud'], default: 'calm', figma: 'Tone' } }, anatomy: { root: { kind: 'container' } }, variants: [] };
  assert.match(toReact(c, 'tag', { naming: { kind: 'class', prefix: 'ds-', part: '__' } }), /^export type TagTone = "calm" \| "loud";$/m);
});
test('report 0fa32fd8: the fact that no CSS states Figma\'s rounding without measuring cites the CSS spec, and names the function it leaves out', () => {
  const f = JSON.parse(fs.readFileSync(new URL('./figma-facts.json', import.meta.url), 'utf8')).facts.find((x) => x.id === 'auto-width-text-rounds-up');
  assert.match(f.source, /https:\/\/drafts\.csswg\.org\/css-sizing-4\//);
  assert.match(f.fact, /calc-size\(\)/);
});
test('report 002818f4: a commit that moves only the facts of a component page of the knowledge base is among what the reading gate reads', async () => {
  const { GATE, readsAt } = await import('./reading-gate.mjs');
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'dated-fixes-')), page = 'knowledge/ui/components/box.md';
  const git = (...a) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { stdio: 'pipe' });
  const facts = (attr) => JSON.stringify({ kind: 'box', parts: [{ part: 'root', element: 'button', role: null, name: [attr], aria: [], pseudo: [], keys: [] }], sources: [] });
  const commit = (attr) => {
    for (const f of [page, ...[...GATE.entries, ...GATE.also].map((x) => path.posix.join('tools/component-contract', x))]) {
      fs.mkdirSync(path.join(repo, path.dirname(f)), { recursive: true });
      fs.writeFileSync(path.join(repo, f), f === page ? `# Box\n\n\`\`\`kb-facts\n${facts(attr)}\n\`\`\`\n` : '');
    }
    git('add', '.'); git('commit', '-qm', attr);
  };
  try {
    git('init', '-q'); commit('content'); commit('aria-label');
    assert.ok(readsAt(repo, ['HEAD~1', 'HEAD']).includes(page));
  } finally { fs.rmSync(repo, { recursive: true, force: true }); }
});
