#!/usr/bin/env node
// tools/parity/same-as.mjs: a design prop and a code prop paired by a person, written into a compared library's mapping.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

let n = 0;
const ok = (name, cond) => { n++; assert.ok(cond, name); console.log('ok', name); };

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'same-as-'));
const home = path.join(root, 'acme', 'figma-design-system');
fs.mkdirSync(path.join(home, 'snapshot', 'components', 'chip'), { recursive: true });
fs.mkdirSync(path.join(home, 'parity'));
fs.writeFileSync(path.join(home, 'snapshot', 'components', 'chip', 'contract.json'), JSON.stringify({ contract: 1, component: 'Chip', figma: { name: 'Chip', key: 'c'.repeat(40) }, props: { size: { type: 'enum', figma: 'Size', values: ['md'] }, tone: { type: 'enum', figma: 'Tone', values: ['info'] } }, anatomy: {}, variants: [] }));
const mappings = path.join(home, 'parity', 'mappings.json');
fs.writeFileSync(mappings, JSON.stringify({ chip: { storyId: 'chip--playground', props: { Tone: { code: 'color', values: { info: 'primary' } } }, why: { Tone: 'the code calls it color' } } }));
const parity = { host: { kind: 'storybook', build: { run: 'build -o {out}', dir: 'apps/sb' } }, tiers: ['Light'], mappings: { components: { json: 'parity/mappings.json' } } };
fs.writeFileSync(path.join(home, 'design-system-context.md'), '# acme\n\n```json snapshot-routing\n' + JSON.stringify({ files: { library: [{ key: 'KEYA', id: 'IDA', roles: ['components', 'tokens'] }] } }) + '\n```\n\n```json audit-settings\n' + JSON.stringify({ libraries: { KEYA: { framework: 'mui', code: { repo: '~/elsewhere', components: 'src', parity } } } }) + '\n```\n'); // not-shared: the text of a fixture, written into a temp folder
const before = process.env.TOOLKIT_PROJECTS_ROOT;
process.env.TOOLKIT_PROJECTS_ROOT = root;
try {
  const { sameAs } = await import('./same-as.mjs');
  const { exceptionsUnsaid, contractEntry } = await import('./external.mjs');
  const read = () => JSON.parse(fs.readFileSync(mappings, 'utf8')).chip;
  ok('a pair with no why is refused, and nothing is written', /say why/.test(sameAs('acme', 'chip', 'Size', 'scale').refused) && /say why/.test(sameAs('acme', 'chip', 'Size', 'scale', '  ').refused) && !read().props.Size);
  const r = sameAs('acme', 'chip', 'Size', 'scale', 'the code calls the size its scale');
  let m = read();
  ok('the pair is written under the Figma name as { code }, beside what the mapping already held', !r.refused && m.props.Size.code === 'scale' && Object.keys(m.props.Size).length === 1 && m.storyId === 'chip--playground');
  ok('its why is written beside it, so the run does not refuse the component', m.why.Size === 'the code calls the size its scale' && !exceptionsUnsaid(m).includes('Size'));
  // what the run reads: the entry under the contract's ids (the bridge maps each Figma name to its id)
  const b = { props: { size: { figma: 'Size', values: { md: 'md' } }, tone: { figma: 'Tone', values: { info: 'info' } } }, ids: {} };
  ok('the entry written reads into the contract\'s ids as a code prop', contractEntry(m, b).props.size.code === 'scale');
  ok('a design prop named by its contract id, not its Figma name, is refused, naming the Figma names', /has no prop size; it has Size, Tone/.test(sameAs('acme', 'chip', 'size', 'scale', 'x').refused));
  sameAs('acme', 'chip', 'Tone', 'variant', 'the code calls the tone its variant');
  m = read();
  ok('a pair that held values keeps them under the new code prop, and its why is replaced', m.props.Tone.values.info === 'primary' && m.props.Tone.code === 'variant' && m.why.Tone === 'the code calls the tone its variant');
  const all = JSON.parse(fs.readFileSync(mappings, 'utf8')); all.chip.props.Size = { missing: true }; fs.writeFileSync(mappings, JSON.stringify(all));
  sameAs('acme', 'chip', 'Size', 'scale', 'the code calls the size its scale');
  ok('a prop ruled missing from the code is no longer, once paired', JSON.stringify(read().props.Size) === JSON.stringify({ code: 'scale' }));
  ok('a design prop the contract does not have is refused, naming those it has', /has no prop Shape; it has Size, Tone/.test(sameAs('acme', 'chip', 'Shape', 'x', 'y').refused));
  { const all = JSON.parse(fs.readFileSync(mappings, 'utf8')); all.chip.props.Size = { arg: 'scale', values: { md: 'medium' } }; fs.writeFileSync(mappings, JSON.stringify(all)); }
  ok('a pair over an arg the mapping already drives is refused, naming that arg, and nothing is written',
    /Size already drives scale/.test(sameAs('acme', 'chip', 'Size', 'dimension', 'y').refused || '') && JSON.stringify(read().props.Size) === '{"arg":"scale","values":{"md":"medium"}}');
  { const all = JSON.parse(fs.readFileSync(mappings, 'utf8')); all.chip.axes = { Tone: { Info: { kind: 'primary' }, Muted: { skip: 'not drawn' } } }; fs.writeFileSync(mappings, JSON.stringify(all)); }
  ok('a pair over an axis whose options drive an arg is refused, naming that arg, and nothing is written',
    /Tone already drives kind in chip's mapping \(its axes\)/.test(sameAs('acme', 'chip', 'Tone', 'variant', 'y').refused || '') && read().props.Tone.code === 'variant' && read().why.Tone === 'the code calls the tone its variant');
  ok('a component with no mapping is refused', /not one of/.test(sameAs('acme', 'badge', 'Size', 'x', 'y').refused));
} finally {
  if (before === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = before;
  fs.rmSync(root, { recursive: true, force: true });
}
console.log(`${n} passed`);
