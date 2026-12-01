#!/usr/bin/env node
/*
 * check-specs.cjs on a components folder written the way the store writes one
 * (a compact spec and the contract derived from it), then with each defect it
 * exists to catch planted in a copy. Run: node tools/snapshot/test-check-specs.cjs
 *
 * bin/check runs it on every project's stored specs; with no project (a fresh
 * clone, CI) nothing ran it, and on an empty folder it said "0 specs" and
 * exited 0 (review, 2026-10-31).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { compact } = require('./spec.cjs');
const { checkSpecs } = require('./check-specs.cjs');
const contract = require('../component-contract/derive.cjs');

let n = 0;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, `${name}${why ? `\n${why}` : ''}`); console.log('ok', name); };
const node = (name, type, props = {}, children) => ({ name, type, ...props, ...(children ? { children } : {}) });
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'check-specs-'));
process.on('exit', () => fs.rmSync(root, { recursive: true, force: true }));

// a two-variant component set, in the plugin's terms: a variant axis, a text property, a bound fill
const button = {
  name: 'Button', type: 'COMPONENT_SET',
  componentPropertyDefinitions: { Size: { type: 'VARIANT', defaultValue: 'md', variantOptions: ['md', 'lg'] }, 'Label#1:0': { type: 'TEXT', defaultValue: 'Label' } },
  variants: [
    node('Size=md', 'COMPONENT', { layoutMode: 'HORIZONTAL', paddingLeft: 12, paddingRight: 12, fills: [{ type: 'SOLID', variable: 'Colour/Action/primary' }] }, [node('Label', 'TEXT', { characters: 'Label', componentPropertyReferences: { characters: 'Label#1:0' } })]),
    node('Size=lg', 'COMPONENT', { layoutMode: 'HORIZONTAL', paddingLeft: 16, paddingRight: 16, fills: [{ type: 'SOLID', variable: 'Colour/Action/primary' }] }, [node('Label', 'TEXT', { characters: 'Label', componentPropertyReferences: { characters: 'Label#1:0' } })]),
  ],
};
const write = (dir, folder, spec, { contractOf = (s) => contract.derive(s, [s.name], {}) } = {}) => {
  fs.mkdirSync(path.join(dir, folder), { recursive: true });
  fs.writeFileSync(path.join(dir, folder, 'figma.json'), JSON.stringify(spec, null, 2));
  const c = contractOf(spec);
  if (c) fs.writeFileSync(path.join(dir, folder, 'contract.json'), JSON.stringify(c, null, 2));
};
const folder = (name) => { const d = path.join(root, name); fs.mkdirSync(d); return d; };

const good = folder('good');
write(good, 'button', compact(button));
const clean = checkSpecs(good);
ok('a spec stored as the store stores it, with its contract, is clean', clean.specs === 1 && clean.variants === 2 && clean.bad.length === 0, JSON.stringify(clean.bad));

const full = folder('full');
write(full, 'button', button);
ok('a spec stored in full, not as a default and deltas, is named', checkSpecs(full).bad.some((b) => /stored in full/.test(b)));

const stale = folder('stale');
write(stale, 'button', compact(button), { contractOf: (s) => ({ ...contract.derive(s, [s.name], {}), name: 'Old name' }) });
ok('a contract that is not what its spec derives is named', checkSpecs(stale).bad.some((b) => /contract\.json is not what the spec derives/.test(b)));

const none = folder('none');
write(none, 'button', compact(button), { contractOf: () => null });
ok('a spec with no contract beside it is named', checkSpecs(none).bad.some((b) => /no contract\.json beside the spec/.test(b)));

const broken = folder('broken');
const c = compact(button);
c.variants[0].delta = { ...c.variants[0].delta, layoutMode: 'HORIZONTAL' };   // a delta repeating the default: it resolves, and the writer never writes it
write(broken, 'button', c, { contractOf: () => null });
const b = checkSpecs(broken).bad;
ok('a spec the writer would not have written (its round trip differs) is named', b.some((x) => /does not reproduce the file|second round trip/.test(x)), JSON.stringify(b));

// two variants of one name (a size drawn twice under one name, each padded its own): said by name, the library's to
// rename, never only as a variant the contract cannot rebuild
// (in the stored shape, as the snapshot walk records one: the variants placed side by side in the set)
const padded = (p, x) => ({ name: 'Size=md', type: 'COMPONENT', w: 40, h: 24, layout: 'HORIZONTAL', pad: [4, p, 4, p], gap: 0, align: 'MIN/MIN', sizing: 'HUG/HUG', place: { x, y: 20 }, children: [] });
const dupSpec = compact({ name: 'Button', props: { Size: ['md'] }, variants: [padded(12, 20), padded(16, 80)] });
const dup = folder('dup');
write(dup, 'button', dupSpec);
const d = checkSpecs(dup).bad;
ok('two variants of one name are said by that name as the library\'s to rename', d.some((x) => /2 variants named "Size=md" \(at 20,20 and 80,20\).*the library's to rename one/.test(x)), JSON.stringify(d));

// …and said where no contract can be derived from the spec at all (derive throwing: stood in for here)
const derive0 = contract.derive;
contract.derive = () => { throw new Error('stand-in'); };
let thrown; try { thrown = checkSpecs(dup).bad; } finally { contract.derive = derive0; }
ok('two variants of one name are said where no contract can be derived', thrown.some((x) => /2 variants named "Size=md"/.test(x)) && thrown.some((x) => /no contract can be derived/.test(x)), JSON.stringify(thrown));

// a stale contract beside a spec whose contract cannot rebuild: both said, neither hiding the other
const both = folder('both');
write(both, 'button', dupSpec, { contractOf: (s) => ({ ...contract.derive(s, [s.name], {}), name: 'Old name' }) });
const bb = checkSpecs(both).bad;
ok('a stale contract and a contract that cannot rebuild are both said', bb.some((x) => /contract\.json is not what the spec derives/.test(x)) && bb.some((x) => /does not rebuild/.test(x)), JSON.stringify(bb));

// a combination no walked tree measures (lg draws A but walks no tree with it off, where md's two booleans move the mark
// together): said on an unmeasured line of its own, a failure, never counted as a variant the contract does not rebuild
const fixed = (name, kids) => ({ name, type: 'COMPONENT', w: 200, h: 100, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/FIXED', children: kids });
const cell = (name, x) => ({ name, type: 'FRAME', w: 10, h: 10, x, y: 0, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/FIXED' });
const markAt = (x) => ({ ...cell('Mark', x), y: 50, absolute: true, constraints: 'MIN/MIN' });
const tree = (name, off, x) => fixed(name, [...['A', 'B'].filter((l) => l !== off).map((l, i) => cell(l, i * 10)), markAt(x)]);
const gapSpec = compact({ name: 'Bar', props: { 'Show a': 'BOOLEAN', 'Show b': 'BOOLEAN', Size: ['md', 'lg'] },
  links: { 'Show a': { kind: 'visible', layers: [['A']] }, 'Show b': { kind: 'visible', layers: [['B']] } },
  variants: [tree('Size=md', null, 100), tree('Size=md, Show a=False', 'A', 90), tree('Size=md, Show b=False', 'B', 80), tree('Size=lg', null, 100), tree('Size=lg, Show b=False', 'B', 80)] });
const gaps = folder('gaps');
write(gaps, 'bar', gapSpec, { contractOf: (x) => contract.derive(x, [x.name], {}) });
const g = checkSpecs(gaps).bad;
ok('a combination no walked tree measures is said on an unmeasured line, not counted as a variant not rebuilt',
  g.some((x) => /^bar: unmeasured: 1 combination\(s\) no walked tree measures, first .*mark, no tree flips showA/.test(x)) && !g.some((x) => /does not rebuild/.test(x)), JSON.stringify(g));

// a toolkit change that moves derive (bin/land re-derives the projects' contracts after its push): a contract the base's
// derive made is listed to re-derive, never red; one neither derive made (a hand edit, a store left stale) stays red,
// and so does a spec no contract can be derived from. The base here is HEAD, whose derive wrote these files.
const { againstBase } = require('./check-specs.cjs');
const moved = folder('moved');
write(moved, 'button', compact(button));
const handed = folder('handed');
write(handed, 'button', compact(button), { contractOf: (s) => ({ ...contract.derive(s, [s.name], {}), name: 'Hand edit' }) });
const derive1 = contract.derive;
contract.derive = (...a) => ({ ...derive1(...a), movedByTheChange: true });
let mv, hd, nd;
try { mv = againstBase(moved, 'HEAD', { contracts: true }); hd = againstBase(handed, 'HEAD', { contracts: true }); } finally { contract.derive = derive1; }
contract.derive = () => { throw new Error('stand-in'); };
try { nd = againstBase(moved, 'HEAD', { contracts: true }); } finally { contract.derive = derive1; }
ok('a contract the base\'s derive made, which the change\'s derive rewrites, is listed to re-derive, not red', mv.bad.length === 0 && JSON.stringify(mv.rederive) === '["button"]', JSON.stringify(mv));
ok('a contract neither derive made (a hand edit) stays red', hd.rederive.length === 0 && hd.bad.some((x) => /^button: contract\.json is what neither this tree's derive nor its base's/.test(x)), JSON.stringify(hd));
ok('a spec no contract can be derived from stays red', nd.rederive.length === 0 && nd.bad.some((x) => /no contract can be derived/.test(x)), JSON.stringify(nd));
const same0 = againstBase(good, 'HEAD');
ok('a store the change does not move lists nothing and is clean', same0.bad.length === 0 && same0.rederive.length === 0, JSON.stringify(same0));
const nobase = againstBase(handed, 'no-such-rev');
ok('a base that cannot be read leaves a stale contract red, said', nobase.rederive.length === 0 && nobase.bad.some((x) => /base no-such-rev could not be read/.test(x)), JSON.stringify(nobase));
const j = spawnSync(process.execPath, [path.join(__dirname, 'check-specs.cjs'), handed, '--against', 'HEAD', '--contracts', '--json'], { encoding: 'utf8' });
let jo = null; try { jo = JSON.parse(j.stdout); } catch { /* said below */ }
ok('the command with --against --json gives the list and the failures, and fails on a hand edit', j.status === 1 && jo && Array.isArray(jo.rederive) && jo.bad.length === 1, j.stdout + j.stderr);
const lbl = spawnSync(process.execPath, [path.join(__dirname, 'check-specs.cjs'), good, '--against', 'HEAD', '--label', 'p'], { encoding: 'utf8' });
ok('the command with --against passes a store the change does not move', lbl.status === 0, lbl.stdout + lbl.stderr);

// the command: nothing to check is a failure, never "0 specs" and a pass
const cli = (dir) => spawnSync(process.execPath, [path.join(__dirname, 'check-specs.cjs'), dir], { encoding: 'utf8' });
ok('the command passes a clean folder and says how much it read', cli(good).status === 0 && /^1 specs, 2 variants/.test(cli(good).stdout));
ok('the command fails a folder with a defect', cli(full).status === 1);
const empty = folder('empty');
const e = cli(empty);
ok('the command fails a folder that holds no spec: nothing checked is not clean', e.status === 1 && /no spec/.test(e.stdout + e.stderr), e.stdout + e.stderr);
ok('…and a folder that is not there', cli(path.join(root, 'nowhere')).status === 1);
console.log(`${n}/${n} passed`);
