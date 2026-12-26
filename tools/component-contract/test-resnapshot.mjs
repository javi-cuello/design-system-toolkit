#!/usr/bin/env node
/*
 * node tools/component-contract/test-resnapshot.mjs — a library changed in Figma and snapshotted again, through the
 * delivery a live snapshot makes (deliver.cjs deliver, the router's call: store.cjs writeLibrary, at the paths the
 * project's repo names), to the official contract (official.mjs) and the code it feeds (to-code, to-markup).
 *
 * The library is walked by the snapshot plugin's own code (fixtures/walked-chip.mjs, as test-walk-derive.mjs walks
 * it), once as stored and once changed: a Size value added or removed, a property (boolean, text, instance swap) added
 * or removed, and a padding, a radius and a variant changed at once. Each time the official contract must hold exactly
 * the change and still rebuild every stored variant (selfCheck). A control delivers the changed walk with the store's
 * write stubbed (or the derive skipped) and the same assertions fail.
 *
 * The other start, a contract changed in the contract editor, is held here too, on the same library: saved through the
 * editor's server, to the code and the drawing both.
 *
 *   --count   the number of assertions, for the scenario cells' measure
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { walkChip, CHIP_KEY, FILE_KEY } from './fixtures/walked-chip.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TOOLKIT = path.resolve(HERE, '../..');
const require = createRequire(import.meta.url);

let n = 0;
const ok = (name, cond, why) => { n++; assert.ok(cond, why ? name + '\n' + why : name); console.log('ok', name); };

// no Figma: no token from the environment or the machine's file, so the delivery pins nothing and asks Figma nothing
delete process.env.FIGMA_TOKEN;
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'resnapshot-'));
process.env.FIGMA_TOKEN_FILE = path.join(root, 'no-token');
process.env.TOOLKIT_PROJECTS_ROOT = path.join(root, 'projects');
process.env.TOOLKIT_SNAPSHOT_RUNS = path.join(root, 'runs.json');
globalThis.fetch = async (u) => { throw new Error(`no network in this test: ${u}`); };
process.on('exit', () => fs.rmSync(root, { recursive: true, force: true }));

const projects = require('../snapshot/projects.cjs');
const store = require('../snapshot/store.cjs');
const { deliver } = require('../snapshot/deliver.cjs');
const { selfCheck } = require('./derive.cjs');
const { officials, behind, differences } = await import('./official.mjs');

/* A project of its own: its context document routes the library file to a repo whose snapshot.config.json names where
   the store and the generated stylesheets go; `source` is its library's ruling (figma, or the contract, the default). */
function project(label, source) {
  const home = path.join(root, 'projects', label, 'figma-design-system');
  const repo = path.join(root, 'projects', 'repos', label);
  fs.mkdirSync(home, { recursive: true });
  fs.mkdirSync(repo, { recursive: true });
  fs.writeFileSync(path.join(home, 'design-system-context.md'), `# ${label}\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: FILE_KEY, id: 'IDK', roles: ['components', 'tokens'] }] } }, null, 2)}\n\`\`\`\n\n\`\`\`json audit-settings\n${JSON.stringify({ libraries: { [FILE_KEY]: { name: 'Kit', ...(source && { source }) } } }, null, 2)}\n\`\`\`\n`);
  fs.writeFileSync(path.join(repo, 'snapshot.config.json'), JSON.stringify({ toolkit: TOOLKIT, project: label, framework: 'react', paths: { componentStyles: 'styles' }, styles: { naming: { kind: 'class', prefix: 'ds-', part: '__' } } }, null, 2));
  return label;
}
const where = (label) => projects.layout(null, label);
const listed = (label) => projects.projects().list.find((p) => p.name === label);
const quiet = { say: () => {}, under: () => {} };
/* the delivery a snapshot makes, of one walk */
async function snapshot(label, payload) {
  const r = await deliver(listed(label), 'library', payload, quiet);
  if (r.result !== 'written') throw new Error(`${label}: delivery ${r.result}: ${r.why}`);
}
/* the Chip's official contract, read as every reader reads it, and the stored spec it was derived from */
function officialChip(label) {
  const w = where(label);
  const reading = JSON.parse(fs.readFileSync(path.join(w.paths.components, store.folderOf('Chip'), 'contract.json'), 'utf8'));
  const { spec } = store.readSpecs(w.paths.components).find((x) => x.spec.name === 'Chip');
  return { contract: officials(w).of(reading, store.folderOf('Chip')), reading, spec };
}
const paths = (a, b) => differences(a, b).map((d) => d.at);


/* What moved between two official contracts, as `exactly` reads it: each differing path but the variant layers, and the
   variant layers added and taken away (by their `when`, the one thing that names a layer) */
function moved(before, after) {
  const key = (v) => JSON.stringify(v.when);
  const had = new Map((before.variants || []).map((v) => [key(v), JSON.stringify(v)]));
  const has = new Map((after.variants || []).map((v) => [key(v), JSON.stringify(v)]));
  return {
    at: paths(before, after).filter((p) => p !== 'variants').sort(),
    added: [...has].filter(([k, v]) => had.get(k) !== v).map(([k]) => k).sort(),
    removed: [...had].filter(([k, v]) => has.get(k) !== v).map(([k]) => k).sort(),
  };
}
/* Why `now` (the official contract and its stored spec) is not `before` with exactly the change `want` names (the paths
   that differ, the variant layers added and removed), or [] when it is: the stored spec rebuilt (selfCheck) and
   `holds(contract)` true too. */
function exactly(before, now, want, holds) {
  const got = moved(before, now.contract), out = [];
  for (const k of ['at', 'added', 'removed']) {
    const w = [...(want[k] || [])].sort();
    if (JSON.stringify(got[k]) !== JSON.stringify(w)) out.push(`${k}: ${JSON.stringify(got[k])}, wanted ${JSON.stringify(w)}`);
  }
  const bad = selfCheck(now.spec, now.contract);
  if (bad.length) out.push(`selfCheck: ${bad.slice(0, 3).join('; ')}`);
  if (!holds(now.contract)) out.push(`the change itself is not there: ${JSON.stringify(now.contract.props)}`);
  return out;
}
const sizeWas = (c, values) => c.props.size && c.props.size.type === 'enum' && c.props.size.values.join() === values && c.props.size.default === 'small';
const BIG = ['Small', 'Medium', 'Large'];
/* the changed walk delivered with the store's write stubbed out: the control. (deliver.cjs loads store.cjs afresh on
   every delivery, as a long-lived router must, so the stub is handed to it at its require) */
async function unwritten(label, payload) {
  const Module = require('node:module');
  const load = Module._load;
  Module._load = function (asked, parent, ...rest) {
    const m = load.call(this, asked, parent, ...rest);
    return asked === './store.cjs' && parent && /deliver\.cjs$/.test(parent.filename) ? { ...m, writeLibrary: () => ({ lines: [] }) } : m;
  };
  try { await snapshot(label, payload); } finally { Module._load = load; }
}

/* ---- a library that rules Figma its source: the official contract is the snapshot's reading of Figma ---- */
const kit = project('kit', 'figma');
await snapshot(kit, await walkChip());
const base = officialChip(kit);
ok('the library as stored: the official contract is the reading, and it rebuilds every stored variant',
  officials(where(kit)).source === 'figma' && sizeWas(base.contract, 'small,large') && selfCheck(base.spec, base.contract).length === 0);

const MEDIUM = '{"size":"medium"}';
const SIZE = ['props.size.figmaValues', 'props.size.values'];
const addMedium = { at: SIZE, added: [MEDIUM] };
const hasMedium = (c) => sizeWas(c, 'small,medium,large') && c.variants.some((v) => v.when.size === 'medium');
await snapshot(kit, await walkChip({ sizes: BIG }));
let now = officialChip(kit), off = exactly(base.contract, now, addMedium, hasMedium);
// (coverage.json scenarios: figma:add-variant)
ok('a Size value added in Figma, snapshotted again, is in the official contract: the value, its variant layer, the default kept, and nothing else', off.length === 0, off.join('\n'));
ok('…and the stored spec holds its two new variants (the new size with the icon shown and hidden)', now.spec.variants.length === 6, String(now.spec.variants.length));
const big = now.contract;

await snapshot(kit, await walkChip());
now = officialChip(kit); off = exactly(big, now, { at: SIZE, removed: [MEDIUM] }, (c) => sizeWas(c, 'small,large') && !c.variants.some((v) => v.when.size === 'medium'));
// (coverage.json scenarios: figma:remove-variant)
ok('a Size value removed in Figma is gone from the official contract, its variant layer with it, and nothing else moved', off.length === 0 && now.spec.variants.length === 4, off.join('\n'));
ok('…and the official contract is again the one the library first had', JSON.stringify(now.contract) === JSON.stringify(base.contract));

/* each property, taken out and put back: a boolean that shows the icon, a text property, an instance swap */
const PROPS = {
  showIcon: { kind: 'boolean', at: ['props.showIcon'], layers: ['{"showIcon":false}'],
    holds: (c) => c.props.showIcon && c.props.showIcon.type === 'boolean' && c.props.showIcon.default === true && c.props.showIcon.shows.join() === 'icon' && c.variants.some((v) => v.when.showIcon === false && (v.remove || []).includes('icon')) },
  label: { kind: 'text', at: ['anatomy.label.content', 'props.label'], layers: [],
    holds: (c) => c.props.label && c.props.label.type === 'string' && c.props.label.default === 'Chip' && c.props.label.sets.join() === 'label' && c.anatomy.label.content === '{label}' },
  icon: { kind: 'instance swap', at: ['props.icon'], layers: [],
    holds: (c) => c.props.icon && c.props.icon.type === 'instance' && c.props.icon.swaps.join() === 'icon' },
};
for (const [prop, p] of Object.entries(PROPS)) {
  const gone = (c) => !(prop in c.props) && sizeWas(c, 'small,large') && (prop !== 'label' || c.anatomy.label.content === 'Chip');
  await snapshot(kit, await walkChip({ props: { [prop]: false } }));
  now = officialChip(kit); off = exactly(base.contract, now, { at: p.at, removed: p.layers }, gone);
  // (coverage.json scenarios: figma:remove-prop)
  ok(`a ${p.kind} property removed in Figma is gone from the official contract, and nothing else moved`, off.length === 0, off.join('\n'));
  const lacking = now.contract;
  await snapshot(kit, await walkChip());
  now = officialChip(kit); off = exactly(lacking, now, { at: p.at, added: p.layers }, p.holds);
  // (coverage.json scenarios: figma:add-prop)
  ok(`a ${p.kind} property added in Figma is in the official contract with its default and what it drives, and nothing else moved`, off.length === 0, off.join('\n'));
}

// the control: the same Size value added, delivered with the store's write stubbed, and the same check says it never arrived
await unwritten(kit, await walkChip({ sizes: BIG }));
const missed = exactly(base.contract, officialChip(kit), addMedium, hasMedium);
ok('(control: with the store\'s write stubbed out, the same check finds the added value missing)', missed.some((l) => /^at:/.test(l)) && missed.some((l) => /not there/.test(l)), missed.join('\n'));

/* ---- a library on the contract (the default), its official contracts taken: Figma's change is said, never taken
   silently; take-figma (the contract editor, test-serve.mjs) makes it official ---- */
const held = project('held');
await snapshot(held, await walkChip());
const { switchTo } = await import('./official.mjs');
switchTo(held, 'contract');
const heldBase = officialChip(held);
ok('a library on the contract takes the reading as its official file, by the component\'s key', officials(where(held)).held && fs.existsSync(officials(where(held)).fileOf(CHIP_KEY)) && sizeWas(heldBase.contract, 'small,large'));
await snapshot(held, await walkChip({ sizes: BIG, props: { label: false } }));
const late = behind(where(held));
const said = late.length === 1 && late[0].kind === 'changed' ? moved(late[0].official, late[0].figma) : null;
ok('there, a Size value added and a property removed in Figma are what Figma is said to differ on, exactly, and the official file is untouched',
  !!said && JSON.stringify(said.at) === JSON.stringify(['anatomy.label.content', 'props.label', ...SIZE].sort()) && said.added.join() === MEDIUM && !said.removed.length
  && JSON.stringify(officialChip(held).contract) === JSON.stringify(heldBase.contract), JSON.stringify(said));

/* ---- what a person typed into a stored reading, on a library whose source is Figma: the next snapshot keeps it, and one
   the drawing leaves no place for stops that contract alone, said ---- */
{ const typed = project('typed', 'figma'), file = () => path.join(where(typed).paths.components, store.folderOf('Chip'), 'contract.json'), read = () => JSON.parse(fs.readFileSync(file(), 'utf8'));
  await snapshot(typed, await walkChip());
  const type = (f) => { const c = read(); f(c); fs.writeFileSync(file(), JSON.stringify(c, null, 2) + '\n'); }; // not-shared: under TOOLKIT_PROJECTS_ROOT, set to a temp folder above
  type((c) => { c.props.loading = { type: 'boolean', default: false, only: 'code' }; c.props.label.only = 'figma'; c.anatomy.root.cursor = 'pointer'; });
  await snapshot(typed, await walkChip({ sizes: BIG }));
  const now = read();
  ok('a snapshot keeps what a person typed into a stored contract that no drawing says, beside what changed in Figma', now.props.loading?.only === 'code' && now.props.label.only === 'figma' && now.anatomy.root.cursor === 'pointer' && now.props.size.values.length === 3, JSON.stringify(now.props));
  await snapshot(typed, await walkChip({ sizes: BIG, props: { label: false } }));
  ok('…and leaves the contract as it was where Figma no longer has the prop it marked', JSON.stringify(read()) === JSON.stringify(now), JSON.stringify(read().props)); }

/* ---- a library changed and snapshotted again, through to the code it feeds: to-code's sheets and to-markup's markup
   are generated once, then the library changes (a Size value added, a padding rebound, the radius) and is delivered
   again; the contract moves, the sheet is stale until regenerated, then clean, with the new values in it ---- */
const coded = project('coded', 'figma');
const repoOf = (label) => where(label).repo;
const tool = (name, label, ...a) => spawnSync(process.execPath, [path.join(HERE, name), '--repo', repoOf(label), ...a], { encoding: 'utf8', env: process.env });
const sheet = (label) => fs.readFileSync(path.join(repoOf(label), 'styles', 'chip.css'), 'utf8');
const markup = (label) => fs.readFileSync(path.join(where(label).paths.components, 'chip', 'chip.tsx'), 'utf8');
await snapshot(coded, await walkChip());
const wrote = [tool('to-code.mjs', coded), tool('to-markup.mjs', coded)];
ok('the library delivered once, its sheets and markup are generated, and to-code --check finds them current',
  wrote.every((r) => r.status === 0) && tool('to-code.mjs', coded, '--check').status === 0, wrote.map((r) => r.stderr).join('\n'));
const sheetBefore = sheet(coded), markupBefore = markup(coded), contractBefore = officialChip(coded).contract;
const CHANGED = { sizes: BIG, radius: 6, pads: { Large: 'v-space-m', Medium: 'v-space-l' } };

await unwritten(coded, await walkChip(CHANGED));
ok('(control: with the store\'s write stubbed out, the re-snapshot moves nothing, and to-code --check finds nothing stale)', tool('to-code.mjs', coded, '--check').status === 0);
await snapshot(coded, await walkChip(CHANGED));
const after = officialChip(coded);
const m = moved(contractBefore, after.contract);
ok('the library changed and delivered again: the official contract moves (the Size value, the rebound padding, the radius), and rebuilds every stored variant',
  hasMedium(after.contract) && m.at.some((x) => /radius/.test(x)) && m.added.includes('{"size":"large"}') && selfCheck(after.spec, after.contract).length === 0, JSON.stringify(m));
const stale = tool('to-code.mjs', coded, '--check');
ok('to-code --check reports the sheet stale before it is regenerated', stale.status === 1 && /chip\.css differs from what the contract generates/.test(stale.stderr), stale.stderr + stale.stdout);
const again = [tool('to-code.mjs', coded), tool('to-markup.mjs', coded)];
// (coverage.json scenarios: library:update)
ok('regenerated, to-code --check is clean', again.every((r) => r.status === 0) && tool('to-code.mjs', coded, '--check').status === 0, again.map((r) => r.stderr).join('\n'));
const css = sheet(coded);
ok('the sheet now carries each change: a rule for the new Size value, the rebound padding, the new radius',
  /\[data-size="medium"\]\)? \{\s*padding: var\(--space-300\)/.test(css) && !/medium/.test(sheetBefore) && /padding: var\(--space-250\)/.test(css) && !/space-250/.test(sheetBefore)
  && /border-radius: 6px/.test(css) && !/border-radius: 6px/.test(sheetBefore) && /border-radius: 4px/.test(sheetBefore), css);
ok('…and the markup the contract feeds offers the new Size value', /medium/.test(markup(coded)) && !/medium/.test(markupBefore), markup(coded));

/* ---- a library on the contract, its contract changed in the contract editor: the draft saved by the editor's own
   server (serve.mjs save-official), then both outputs made from the official file, the sheet and markup
   (to-code, to-markup) and the drawing (offline-figma.mjs, on its stand-in Figma). Each change must be in both, be all
   that moved, and be gone from both once undone ---- */
const { drawLibrary, shapeDiff } = await import('./offline-figma.mjs');
const begun = project('begun');
await snapshot(begun, await walkChip());
switchTo(begun, 'contract');
const server = spawn(process.execPath, [path.join(TOOLKIT, 'tools/contract-editor/serve.mjs'), '--port', '0', '--project', begun], { stdio: ['ignore', 'pipe', 'inherit'], env: process.env });
process.on('exit', () => server.kill());
const url = await new Promise((res, rej) => { server.stdout.on('data', (d) => { const at = String(d).match(/http:\/\/localhost:\d+/); if (at) res(at[0]); }); server.on('exit', () => rej(new Error('the editor\'s server stopped'))); });
// (this file's fetch is refused above, so a Figma read cannot pass for an offline one: the editor is asked over node:http)
const http = await import('node:http');
const ask = (at, body) => new Promise((res, rej) => { const r = http.request(url + at, { method: body ? 'POST' : 'GET', headers: { origin: url } }, (m) => { let t = ''; m.on('data', (d) => { t += d; }); m.on('end', () => res(JSON.parse(t))); }); r.on('error', rej); r.end(body && JSON.stringify(body)); });
const chipIn = async () => (await ask(`/project.json?label=${begun}`)).contracts.find((c) => c.component === 'Chip');
/* both outputs as they stand, made from the official contract */
async function outputs() {
  const made = [tool('to-code.mjs', begun), tool('to-markup.mjs', begun)];
  if (made.some((r) => r.status !== 0)) throw new Error(made.map((r) => r.stdout + r.stderr).join('\n'));
  return { css: sheet(begun), tsx: markup(begun), drawn: (await drawLibrary(begun, { only: ['chip'] })).chip };
}
const save = async (change) => { const was = await chipIn(), draft = JSON.parse(JSON.stringify(was)); change(draft); return ask('/sync', { label: begun, action: 'save-official', base: was, contract: draft }); };
const lines = (a, b) => { const left = b.split('\n'); return a.split('\n').filter((l) => { const i = left.indexOf(l); if (i >= 0) left.splice(i, 1); return i < 0 && l.trim(); }).map((l) => l.trim()); };
const step = (was, is) => ({ css: [lines(is.css, was.css), lines(was.css, is.css)], tsx: [lines(is.tsx, was.tsx), lines(was.tsx, is.tsx)], drawn: shapeDiff(was.drawn, is.drawn) });
const first = await outputs();
/* one edit saved, both outputs made, and what moved in each, against what the change alone moves: `css` and `tsx` the
   lines [added, taken away], `drawn(rows)` true of the drawing's rows. Then the edit taken back the same way: both
   outputs are again what they first were. Answers why not, for each way. */
async function edited(change, { css, tsx, drawn }, keep = save) {
  const was = await chipIn(), there = [], back = [];
  const saved = await keep(change);
  if (!saved.ok) there.push(saved.output);
  const got = step(first, await outputs());
  for (const [k, want] of [['css', css], ['tsx', tsx]]) if (JSON.stringify(got[k]) !== JSON.stringify(want)) there.push(`${k}: ${JSON.stringify(got[k])}, wanted ${JSON.stringify(want)}`);
  if (!drawn(got.drawn)) there.push(`drawn: ${JSON.stringify(got.drawn)}`);
  const undone = await save((c) => { for (const k of Object.keys(c)) delete c[k]; Object.assign(c, was); });
  if (!undone.ok) back.push(undone.output);
  const left = step(first, await outputs());
  if (JSON.stringify(left) !== JSON.stringify({ css: [[], []], tsx: [[], []], drawn: [] })) back.push(JSON.stringify(left));
  return { there: there.join('\n'), back: back.join('\n') };
}
const only = (rows, want) => JSON.stringify(rows.map((r) => `${r.at} ${r.field}`).sort()) === JSON.stringify([...want].sort());
const VARIANTS = ['Chip/Size=Small', 'Chip/Size=Large'];
const definitions = (rows) => { const r = rows.find((x) => x.at === 'Chip' && x.field === 'defs'); return r ? [r.was, r.now].map((d) => (typeof d === 'string' ? JSON.parse(d) : d)) : [{}, {}]; };

const CORNERS = ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius'];
const rounder = (c) => { c.anatomy.root.radius = 6; }, ROUNDER = {
  css: [['border-radius: 6px; /* no token in the design */'], ['border-radius: 4px; /* no token in the design */']], tsx: [[], []],
  drawn: (rows) => only(rows, VARIANTS.flatMap((v) => CORNERS.map((k) => `${v} ${k}`))) && rows.every((r) => r.was === 4 && r.now === 6),
};
let went = await edited(rounder, ROUNDER);
// (coverage.json scenarios: contract:change)
ok('a radius changed in the contract editor is in the code and in the drawing of every variant, and nothing else moved', !went.there, went.there);
ok('…and changed back, both are what they were', !went.back, went.back);
went = await edited(rounder, ROUNDER, async () => ({ ok: true }));
ok('(control: a draft never saved is in neither the code nor the drawing, and the same check says so)', /^css: /m.test(went.there) && /^drawn: /m.test(went.there), went.there);

/* a value of an axis: Medium, drawn as Large is but for its gap. The set's own size and its variants' places are the
   stored ones only while every variant has one, so a new variant leaves them unstated */
const PLACED = new Set(['x', 'y', 'index', 'width', 'height', 'layoutMode']);
const chosen = (values) => `/* Chosen by: size: data-size="${values}" (default small, or none); showIcon: data-show-icon. */`;
went = await edited((c) => {
  c.props.size.values.splice(1, 0, 'medium'); c.props.size.figmaValues.splice(1, 0, 'Medium');
  const v = JSON.parse(JSON.stringify(c.variants.find((x) => x.when.size === 'large')));
  v.when.size = 'medium'; v.set['root.layout'].gap = 8;
  c.variants.unshift(v);
}, {
  css: [[chosen('small|medium|large'), '.ds-chip:where([data-size="medium"]) {', 'gap: 0.5rem; /* no token in the design */', 'padding: var(--space-300);', '}'], [chosen('small|large')]],
  tsx: [['export type ChipSize = "small" | "medium" | "large";'], ['export type ChipSize = "small" | "large";']],
  drawn: (rows) => { const [a, b] = definitions(rows), fresh = rows.filter((r) => r.field === '(node)').map((r) => r.at);
    return b.Size?.variantOptions.join() === 'Small,Medium,Large' && JSON.stringify({ ...a, Size: 0 }) === JSON.stringify({ ...b, Size: 0 })
      && fresh.sort().join() === ['', '/Icon', '/Label'].map((p) => `Chip/Size=Medium${p}`).join()
      && rows.every((r) => r.field === '(node)' || r.field === 'defs' || r.field === 'missing' || (['Chip', ...VARIANTS].includes(r.at) && PLACED.has(r.field))); },
});
// (coverage.json scenarios: contract:add-variant)
ok('a Size value added in the contract editor is in the code (its rule, its prop\'s type) and is a variant of the drawing, and no other variant changed', !went.there, went.there);
// (coverage.json scenarios: contract:remove-variant)
ok('a Size value removed in the contract editor is gone from the code and from the drawing, which are what they were before it', !went.back, went.back);

/* a property, taken out and put back: a boolean that shows the icon, a text */
const signature = (own) => `export function Chip({ size = "small", ${own}icon = "Glyph", className, ...rest }: ChipProps) {`;
// (its default, a graphic of the library's own, is drawn as that component; any other name is a mark: to-markup-insides.mjs)
const glyphs = 'icon == null || icon === "Glyph"';
const TAKEN = {
  'Show icon': { change: (c) => { delete c.props.showIcon; c.variants = c.variants.filter((v) => !('showIcon' in v.when)); }, layer: 'Icon',
    css: [['/* Chosen by: size: data-size="small|large" (default small, or none). */'], [chosen('small|large'), 'order: 1;', 'order: 2;', '.ds-chip:where([data-show-icon="false"]) > .ds-chip__label {', 'order: 1;', 'z-index: 1;', '}']],
    tsx: [[signature('label = "Chip", '), '<span {...rest} className={cx("ds-chip", className)} data-size={size}>', `{(${glyphs}) && (`, `{(!(${glyphs})) && (`],
      ['/** @default true */', 'showIcon?: boolean;', signature('showIcon = true, label = "Chip", '), '<span {...rest} className={cx("ds-chip", className)} data-size={size} data-show-icon={String(showIcon)}>', `{(showIcon && (${glyphs})) && (`, `{(showIcon && !(${glyphs})) && (`]] },
  Label: { change: (c) => { delete c.props.label; c.anatomy.label.content = 'Chip'; }, layer: 'Label', css: [[], []],
    tsx: [[signature('showIcon = true, '), '<span className="ds-chip__label">{"Chip"}</span>'], ['/** @default "Chip" */', 'label?: string;', signature('showIcon = true, label = "Chip", '), '{label != null && label !== "" && (', '<span className="ds-chip__label">{label}</span>', ')}']] },
};
for (const [prop, p] of Object.entries(TAKEN)) {
  went = await edited(p.change, { css: p.css, tsx: p.tsx, drawn: (rows) => { const [a, b] = definitions(rows); const { [prop]: gone, ...rest } = a;
    return only(rows, ['Chip defs', ...VARIANTS.map((v) => `${v}/${p.layer} componentPropertyReferences`)]) && !!gone && JSON.stringify(rest) === JSON.stringify(b); } });
  // (coverage.json scenarios: contract:remove-prop)
  ok(`the ${prop} property removed in the contract editor is gone from the code and from the drawing, and nothing else moved`, !went.there, went.there);
  // (coverage.json scenarios: contract:add-prop)
  ok(`the ${prop} property added in the contract editor is in the code and in the drawing, which are what they were with it`, !went.back, went.back);
}
server.kill();

if (process.argv.includes('--count')) console.log(n);
else console.log(`${n}/${n} passed`);
