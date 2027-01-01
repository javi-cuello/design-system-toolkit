// node tools/contract-editor/test-serve.mjs — the server opens a snapshot folder no project registers, read where the store says.
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, existsSync, readFileSync, chmodSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { importClosure } from '../shared/import-closure.mjs';
import { isDeepStrictEqual } from 'node:util';
import { fromContract, toContract } from './props.mjs';
import { fromAnatomy } from './anatomy.mjs';

let n = 0;
// (what each action's asserts are, counted: an assert counts under the action last sent to /sync, or the group a test names; `--count` prints them, the measure the scenario cells name)
const counts = {};
let group = null;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, `${name}${why ? `\n${why}` : ''}`); console.log('ok  ' + name); if (group) counts[group] = (counts[group] || 0) + 1; };
const contract = (component) => JSON.stringify({ component, props: { size: { type: 'enum', values: ['sm', 'md'], default: 'md' } } });

// a bare snapshot folder, in the canonical layout, and a repo that moves its components elsewhere
const dir = mkdtempSync(join(tmpdir(), 'contract-editor-serve-'));
const bare = join(dir, 'kit');
mkdirSync(join(bare, 'components', 'tag'), { recursive: true });
writeFileSync(join(bare, 'components', 'tag', 'contract.json'), contract('Tag'));
writeFileSync(join(bare, 'tokens.json'), JSON.stringify({ collections: [] }));
// a preview the snapshot drew of it, light and dark
mkdirSync(join(bare, 'previews'));
writeFileSync(join(bare, 'previews', 'tag.png'), 'light');
writeFileSync(join(bare, 'previews', 'tag.dark.png'), 'dark');
// a library whose two bound opacities are 1 and less where Figma read them, one aliasing a number that is 40 in its other mode, beside one none of it binds; and the same with no 40
const dims = [40, 0.4].map((far, i) => { const at = join(dir, `dim${i}`), of = (modes, values, more) => ({ modes, defaultMode: modes[0], values, alias: {}, aliasTo: {}, ...more });
  mkdirSync(join(at, 'components', 'tag'), { recursive: true });
  writeFileSync(join(at, 'components', 'tag', 'contract.json'), JSON.stringify({ component: 'Tag', props: {}, anatomy: { root: { kind: 'container', opacity: 'Fade/led' } }, variants: [{ when: {}, set: { 'root.opacity': 'Fade/own' } }] }));
  writeFileSync(join(at, 'tokens.json'), JSON.stringify({ collections: {
    Use: of(['Only'], { Only: { 'Fade/led': 1, 'Fade/own': 0.5, 'Loose/a': 0.2, 'Loose/b': 60 } }, { id: 'C:Use', alias: { Only: { 'Fade/led': 'n' } }, aliasTo: { Only: { 'Fade/led': { id: 'v', collection: 'Raw', collectionId: 'C:Raw', modeId: '1:0', modes: 2, further: [] } } } }),
    Raw: of(['Off', 'On'], { Off: { n: 1 }, On: { n: far } }, { id: 'C:Raw' }) } }));
  return at; });
const stranger = join(dir, 'home');
mkdirSync(stranger);
const repo = join(dir, 'repo');
mkdirSync(join(repo, 'design', 'parts', 'chip'), { recursive: true });
writeFileSync(join(repo, 'design', 'parts', 'chip', 'contract.json'), contract('Chip'));
writeFileSync(join(repo, 'snapshot.config.json'), JSON.stringify({ toolkit: '~/Projects/toolkit', project: 'sample', paths: { components: 'design/parts' } })); // machine-path: the config's text, never read as a path here

// a registered project whose library takes the contract as its source: its official Chip says sm, Figma's reading md
const KEY = 'a'.repeat(40);
const home = join(dir, 'projects', 'acme', 'figma-design-system');
const chip = (dflt) => ({ contract: 1, component: 'Chip', figma: { name: 'Chip', key: KEY, id: '1:1' }, props: { size: { type: 'enum', values: ['sm', 'md'], default: dflt } }, anatomy: { root: { kind: 'container' } }, variants: [] });
mkdirSync(join(home, 'snapshot', 'components', 'chip'), { recursive: true });
mkdirSync(join(home, 'contracts'));
writeFileSync(join(home, 'snapshot', 'components', 'chip', 'contract.json'), JSON.stringify(chip('md')));
writeFileSync(join(home, 'contracts', `${KEY}.json`), JSON.stringify(chip('sm')));
// and one Figma no longer has, redrawn there under a new key with the same name
writeFileSync(join(home, 'contracts', `${'b'.repeat(40)}.json`), JSON.stringify({ ...chip('md'), component: 'Gone', figma: { name: 'Gone', key: 'b'.repeat(40), id: '2:2' } }));
mkdirSync(join(home, 'snapshot', 'components', 'gone'));
writeFileSync(join(home, 'snapshot', 'components', 'gone', 'contract.json'), JSON.stringify({ ...chip('md'), component: 'Gone', figma: { name: 'Gone', key: 'c'.repeat(40), id: '3:3' } }));
writeFileSync(join(home, 'design-system-context.md'), '# acme\n\n```json snapshot-routing\n' + JSON.stringify({ files: { library: [{ key: 'KEYA', id: 'IDA', roles: ['components', 'tokens'] }] } }) + '\n```\n\n```json audit-settings\n' + JSON.stringify({ libraries: { KEYA: { source: 'contract' } } }) + '\n```\n');
// a second library on the contract by default with no contracts folder: nothing is behind, said once
const pend = join(dir, 'projects', 'pend', 'figma-design-system');
mkdirSync(join(pend, 'snapshot', 'components', 'chip'), { recursive: true });
writeFileSync(join(pend, 'snapshot', 'components', 'chip', 'contract.json'), JSON.stringify(chip('md')));
writeFileSync(join(pend, 'design-system-context.md'), '# pend\n\n```json snapshot-routing\n' + JSON.stringify({ files: { library: [{ key: 'KEYA', id: 'IDA', roles: ['components', 'tokens'] }] } }) + '\n```\n\n```json audit-settings\n' + JSON.stringify({ libraries: { KEYA: {} } }) + '\n```\n');
// a third whose screens file is registered: a file no other project's drawings may go into
const shop = join(dir, 'projects', 'shop', 'figma-design-system');
mkdirSync(shop, { recursive: true });
writeFileSync(join(shop, 'design-system-context.md'), '# shop\n\n```json snapshot-routing\n' + JSON.stringify({ files: { library: [{ key: 'SHOPLIB01234', id: 'IDS', roles: ['components', 'tokens'] }], screens: [{ key: 'SHOPSCREENS1', id: 'IDT' }] } }) + '\n```\n\n```json audit-settings\n' + JSON.stringify({ libraries: { SHOPLIB01234: {} } }) + '\n```\n');

// one whose context document names no library: nowhere to keep a library's settings
const nolib = join(dir, 'projects', 'nolib', 'figma-design-system');
mkdirSync(nolib, { recursive: true });
writeFileSync(join(nolib, 'design-system-context.md'), '# nolib\n\n```json snapshot-routing\n' + JSON.stringify({ files: { screens: [{ key: 'NOLIBSCREENS', id: 'IDN' }] } }) + '\n```\n\n```json audit-settings\n' + JSON.stringify({ libraries: {} }) + '\n```\n');
// and the toolkit's own copy of a public library, in a public root, named as its own scratch file
const pub = join(dir, 'public'), copy = join(pub, 'copy', 'figma-design-system');
mkdirSync(copy, { recursive: true });
writeFileSync(join(pub, '.round-trip-public'), '');
writeFileSync(join(dir, 'roots'), pub + '\n');
writeFileSync(join(copy, 'design-system-context.md'), '# copy\n\n```json snapshot-routing\n' + JSON.stringify({ files: { library: [{ key: 'COPYLIB01234', id: 'IDC', roles: ['components', 'tokens'] }] } }) + '\n```\n\n```json audit-settings\n' + JSON.stringify({ libraries: { COPYLIB01234: { draw: { scratch: 'COPYLIB01234' } } } }) + '\n```\n');

async function serve(at, fn, args = ['--snapshot', at], env = {}) {
  const server = spawn(process.execPath, [fileURLToPath(new URL('./serve.mjs', import.meta.url)), '--port', '0', ...args], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, TOOLKIT_PROJECTS_ROOT: join(dir, 'projects'), TOOLKIT_ROUND_TRIP_ROOTS: join(dir, 'none'), ...env } });
  // however this process ends, the server ends with it: one left running holds the caller's output open, and bin/check waits on it for ever
  const end = () => server.kill(); process.on('exit', end);
  const url = await new Promise((res, rej) => {
    server.stdout.on('data', (d) => { const m = String(d).match(/http:\/\/localhost:\d+/); if (m) res(m[0]); });
    server.on('exit', () => rej(new Error('the server stopped')));
  });
  try { await fn(url); } finally { end(); process.off('exit', end); }
}

try {
  { const percents = []; for (const at of dims) await serve(at, async (url) => { const { tokens } = await (await fetch(url + '/project.json?label=snapshot')).json(); percents.push(tokens.lengths.filter((t) => t.percent && /^(Fade|Loose)/.test(t.name)).map((t) => t.name).join()); });
    ok('an opacity counts to 100 where any the library binds is over 1 in any mode it is read through, all of them alike; else only one that is itself', JSON.stringify(percents) === '["Fade/led,Fade/own,Loose/a,Loose/b","Loose/b"]', JSON.stringify(percents)); }
  await serve(bare, async (url) => {
    const list = await (await fetch(url + '/projects.json')).json();
    ok('a snapshot folder is listed beside the projects, and a first visit starts on it', list.start === 'snapshot' && list.projects.some((p) => p.label === 'snapshot' && p.name === 'kit'));
    const facts = await (await fetch(url + '/project.json?label=snapshot')).json();
    ok('its contracts are read from its components folder', facts.contracts.map((c) => c.component).join() === 'Tag' && facts.project === 'kit');
    ok('with no project, the house settings apply', Object.keys(facts.settings).length > 0);
    ok('each component\'s preview is listed by its folder', JSON.stringify(facts.previews) === '{"Tag":{"file":"tag","dark":true}}');
    const png = async (q) => { const r = await fetch(url + '/preview.png?label=snapshot&' + q); return [r.status, r.status === 200 ? await r.text() : null]; };
    ok('and served, in the page\'s scheme; a name it did not list, or a path, is not', JSON.stringify([await png('file=tag'), await png('file=tag&dark=1'), (await png('file=other'))[0], (await png('file=..%2Ftokens'))[0]]) === '[[200,"light"],[200,"dark"],404,404]');
    // (every module the page's imports reach comes back, or the page draws nothing: one left off the server's list by hand did that)
    const missed = [];
    for (const f of importClosure([fileURLToPath(new URL('editor.js', import.meta.url))])) if ((await fetch(`${url}/${relative(fileURLToPath(new URL('..', import.meta.url)), f).replace(/^contract-editor\//, '')}`)).status !== 200) missed.push(f);
    ok('each module the page imports is served', missed.length === 0, missed.join('\n'));
    // (counted in the server itself: each time it reads editor.js as text is one reading of all the page's imports)
    const counter = join(dir, 'count-reads.cjs'), reads = join(dir, 'reads.txt');
    writeFileSync(counter, `const fs = require('fs'), read = fs.readFileSync; fs.readFileSync = function (f, as) { if (as === 'utf8' && /contract-editor.editor\\.js$/.test(String(f))) fs.appendFileSync(${JSON.stringify(reads)}, 'x'); return read.apply(this, arguments); };`);
    writeFileSync(reads, '');
    const after = [], shared = importClosure([fileURLToPath(new URL('editor.js', import.meta.url))]).map((f) => relative(fileURLToPath(new URL('..', import.meta.url)), f)).filter((f) => !f.startsWith('contract-editor/'));
    await serve(bare, async (at) => { for (const page of ['/', '/index.html']) { await fetch(at + page); for (const f of shared) await (await fetch(`${at}/${f}`)).text(); after.push(readFileSync(reads, 'utf8').length); } }, ['--snapshot', bare], { NODE_OPTIONS: `--require ${JSON.stringify(counter)}` });
    ok('the page\'s imports are read once each time it is opened, not for each module it asks for', shared.length > 1 && after.join() === '1,2', `${shared.length} modules, readings after each load: ${after}`);
    const layers = await fetch(url + '/component-contract/layers.mjs');
    ok('the module that draws a variant is served to the page as script; the folder\'s other files are not', layers.status === 200 && /javascript/.test(layers.headers.get('content-type')) && /export function expand/.test(await layers.text())
      && (await fetch(url + '/component-contract/derive.cjs')).status === 404 && (await fetch(url + '/shared/slug.mjs')).status === 200);
    ok('nothing to draw into or read code from', facts.toFigma === false && facts.hasCode === false);
    const r = await fetch(url + '/sync', { method: 'POST', headers: { origin: url }, body: JSON.stringify({ action: 'push-figma', label: 'snapshot', contract: { component: 'Tag' }, into: 'abcdefghij12' }) });
    ok('Push to Figma is refused for it', r.status === 400 && /--project/.test((await r.json()).output));
    const t = await fetch(url + '/sync', { method: 'POST', headers: { origin: url }, body: JSON.stringify({ action: 'settings', label: 'snapshot', scratch: 'abcdefghij12' }) });
    ok('and so are settings: a snapshot folder has no context document to keep them', t.status === 400);
  });
  await serve(repo, async (url) => {
    const facts = await (await fetch(url + '/project.json?label=snapshot')).json();
    ok('a repo is read where its snapshot.config.json says, and named by its project', facts.contracts.map((c) => c.component).join() === 'Chip' && facts.project === 'sample');
  });
  await serve(null, async (url) => {
    const facts = await (await fetch(url + '/project.json?label=acme')).json();
    const sync = async (body) => { group = body.action; const r = await fetch(url + '/sync', { method: 'POST', headers: { origin: url }, body: JSON.stringify({ label: 'acme', ...body }) }); return { status: r.status, ...(await r.json()) }; };
    ok('where the contract is the source, the official contracts are served, and what Figma is behind on with its brief',
      facts.source === 'contract' && facts.contracts.find((c) => c.component === 'Chip').props.size.default === 'sm'
      && facts.behind.map((d) => d.kind).sort().join() === 'changed,gone,new' && /props\.size\.default: sm \(Figma has md\)/.test(facts.behind.find((d) => d.kind === 'changed').brief));
    ok('a draft made from an official contract that changed since is refused', (await sync({ action: 'save-official', base: chip('md'), contract: chip('md') })).status === 409);
    const saved = await sync({ action: 'save-official', base: chip('sm'), contract: { ...chip('sm'), props: { size: { type: 'enum', values: ['sm', 'md', 'lg'], default: 'sm' } } } });
    ok('a linked draft is saved as the official contract, its Figma identity kept', saved.ok && saved.facts.contracts.find((c) => c.component === 'Chip').props.size.values.length === 3
      && saved.facts.contracts.find((c) => c.component === 'Chip').figma.key === KEY);
    const took = await sync({ action: 'take-figma', component: 'Chip', key: KEY });
    ok("taking Figma's version makes it official, and Figma is no longer behind on it", took.ok && took.facts.contracts.find((c) => c.component === 'Chip').props.size.default === 'md' && !took.facts.behind.some((d) => d.component === 'Chip'));
    const dropped = await sync({ action: 'drop-official', component: 'Gone', key: 'b'.repeat(40) });
    ok('the official contract of a component Figma no longer has is dropped by its key, beside the one of its name Figma has now',
      dropped.ok && dropped.facts.behind.map((d) => d.kind).join() === 'new' && dropped.facts.contracts.filter((c) => c.component === 'Gone').length === 1);
    ok('a file already gone is not said to be dropped', !(await sync({ action: 'drop-official', component: 'Gone', key: 'b'.repeat(40) })).ok);
  }, ['--project', 'acme']);
  await serve(null, async (url) => {
    const pf = await (await fetch(url + '/project.json?label=pend')).json();
    ok('a library on the contract by default with no official contracts yet: Figma read, nothing behind, and one line says so', pf.source === 'figma' && pf.behind.length === 0 && /No official contracts yet/.test(pf.pending) && pf.contracts.length === 1);
    const r = await fetch(url + '/sync', { method: 'POST', headers: { origin: url }, body: JSON.stringify({ label: 'pend', action: 'take-figma', component: 'Chip', key: KEY }) });
    ok('and taking one as official is refused with the same line', r.status === 400 && /No official contracts yet/.test((await r.json()).output));
  }, ['--project', 'pend']);

  // the actions that draw into Figma and read the code run tools only a Figma file or a browser can really answer: the server is
  // started with stand-ins for them (TOOLKIT_CONTRACT_TOOLS) that record what they are asked, so what the server asks of them,
  // what it keeps and what it says back are read here, without either
  const tools = join(dir, 'tools'), LOG = join(dir, 'asked.jsonl');
  mkdirSync(tools);
  writeFileSync(join(tools, 'to-figma.mjs'), `import fs from 'node:fs'; const a = process.argv.slice(2);
// (the real gate asked of what it was given, as to-figma asks it before it writes: the files are gone once the run ends)
import { patchRefusal } from ${JSON.stringify(new URL('../shared/draw-target.mjs', import.meta.url).href)};
const said = (f) => a[a.indexOf(f) + 1], gate = a.includes('--base') && patchRefusal(said('--project'), said('--into'), { base: said('--base'), target: said('--patch'), contract: a[0] });
fs.appendFileSync(${JSON.stringify(LOG)}, JSON.stringify({ tool: 'to-figma', gate, args: a.slice(1), update: process.env.TOOLKIT_LIBRARY_UPDATE, clears: process.env.TOOLKIT_CLEARS_KEPT, contract: JSON.parse(fs.readFileSync(a[0], 'utf8')) }) + '\\n'); console.log('drew ' + a.slice(1).join(' '));
const fails = ${JSON.stringify(join(dir, 'fails'))}; if (fs.existsSync(fails) && fs.readFileSync(fails, 'utf8') === (a.includes('--verify') ? 'verify' : 'draw')) { console.error('the stand-in failed'); process.exit(1); }
if (fs.existsSync(${JSON.stringify(join(dir, 'hangs'))})) { console.log('drew half'); setInterval(() => {}, 1000); }`);
  writeFileSync(join(tools, 'from-code.mjs'), `import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const a = process.argv.slice(2), where = createRequire(import.meta.url)(${JSON.stringify(fileURLToPath(new URL('../snapshot/projects.cjs', import.meta.url)))}).layout(null, a[1]);
fs.appendFileSync(${JSON.stringify(LOG)}, JSON.stringify({ tool: 'from-code', args: a }) + '\\n'); fs.mkdirSync(path.join(where.parity, 'from-code'), { recursive: true });
fs.writeFileSync(path.join(where.parity, 'from-code', a[2] + '.json'), JSON.stringify({ asFigma: { component: 'Chip', props: { read: { type: 'boolean', default: true } } } })); console.log('read ' + a[2]);`);
  const asked = () => (existsSync(LOG) ? readFileSync(LOG, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
  const official = (key) => JSON.parse(readFileSync(join(home, 'contracts', `${key}.json`), 'utf8'));
  await serve(null, async (url) => {
    const sync = async (body) => { group = body.action; const r = await fetch(url + '/sync', { method: 'POST', headers: { origin: url }, body: JSON.stringify({ label: 'acme', ...body }) }); return { status: r.status, ...(await r.json()) }; };
    const facts = async () => (await (await fetch(url + '/project.json?label=acme')).json());
    const chipNow = async () => (await facts()).contracts.find((c) => c.component === 'Chip');
    const snap = join(home, 'snapshot', 'components');
    // pull-figma: the snapshot read again reaches the facts the page shows (Figma now says lg)
    await facts();
    writeFileSync(join(snap, 'chip', 'contract.json'), JSON.stringify(chip('lg')));
    const pulled = await sync({ action: 'pull-figma' });
    ok('pulling from Figma reads the snapshot again: what changed there is in the facts, with the brief naming it', pulled.ok && pulled.facts.behind.some((d) => d.kind === 'changed' && /Figma has lg/.test(d.brief)), JSON.stringify(pulled.facts && pulled.facts.behind));
    const took = await sync({ action: 'take-figma', component: 'Chip', key: KEY });
    ok('a change made in Figma reaches the official contract once taken: the contract file says it, and nothing is behind', took.ok && official(KEY).props.size.default === 'lg' && !took.facts.behind.some((d) => d.kind === 'changed'));
    writeFileSync(join(snap, 'chip', 'contract.json'), JSON.stringify(chip('md')));
    await sync({ action: 'pull-figma' });
    await sync({ action: 'take-figma', component: 'Chip', key: KEY });
    group = 'take-figma';
    // a component created in Figma is new; taking it makes its official contract from Figma's reading
    const KEYD = 'd'.repeat(40);
    mkdirSync(join(snap, 'badge'));
    writeFileSync(join(snap, 'badge', 'contract.json'), JSON.stringify({ ...chip('md'), component: 'Badge', figma: { name: 'Badge', key: KEYD, id: '7:7' } }));
    ok('a component created in Figma is said new, with no official contract', (await sync({ action: 'pull-figma' })).facts.behind.some((d) => d.kind === 'new' && d.component === 'Badge') && !existsSync(join(home, 'contracts', `${KEYD}.json`)));
    const made = await sync({ action: 'take-figma', component: 'Badge', key: KEYD });
    ok('a component created in Figma is taken as official: its contract file is made from Figma\'s reading, and nothing is behind on it', made.ok && existsSync(join(home, 'contracts', `${KEYD}.json`)) && official(KEYD).component === 'Badge' && !made.facts.behind.some((d) => d.component === 'Badge'));
    rmSync(join(snap, 'badge'), { recursive: true });
    ok('a component deleted in Figma is said gone, and dropping its official contract removes the file', (await sync({ action: 'pull-figma' })).facts.behind.some((d) => d.kind === 'gone' && d.component === 'Badge')
      && (await sync({ action: 'drop-official', component: 'Badge', key: KEYD })).ok && !existsSync(join(home, 'contracts', `${KEYD}.json`)));
    /* What only the contract says, each kind a person can state in the editor, written beside a reading of Figma that has none of
       it: Figma is not behind for it, and after Figma changes something else and its version is taken, it is all still there.
       `says`: what cannot be kept beside what Figma has now, refused and said, the official contract as it was. */
    const rest = { contract: 1, component: 'Chip', figma: { name: 'Chip', key: KEY, id: '1:1' },
      props: { size: { type: 'enum', values: ['sm', 'md'], figmaValues: ['sm', 'md'], default: 'md', figma: 'Size' }, state: { type: 'enum', values: ['rest', 'hover'], figmaValues: ['Rest', 'Hover'], default: 'rest', figma: 'State', role: 'interaction', pointer: ['hover'] }, label: { type: 'string', figma: 'Label', sets: ['label'] }, icon: { type: 'instance', figma: 'Icon' } },
      anatomy: { root: { kind: 'container', layout: { direction: 'row' }, background: 'C/a' }, label: { kind: 'text', parent: 'root', order: 0, content: '{label}' }, note: { kind: 'text', parent: 'root', order: 1, content: 'Hi' } },
      variants: [{ when: { state: 'hover' }, set: { 'root.background': 'C/b' } }], invalid: [{ size: 'sm', state: 'hover' }],
      unstated: { gaps: [{ at: 'label.typography', kind: 'text-style', why: 'x' }, { at: 'props.label.default', kind: 'text-default', why: 'x' }], assisted: {} } };
    const of = (change) => { const c = JSON.parse(JSON.stringify(rest)); change(c); return c; };
    const put = (offic, read) => { writeFileSync(join(home, 'contracts', `${KEY}.json`), JSON.stringify(offic)); writeFileSync(join(snap, 'chip', 'contract.json'), JSON.stringify(read)); };
    const lateNow = async () => (await sync({ action: 'pull-figma' })).facts.behind.find((d) => d.key === KEY && d.kind === 'changed');
    const take = () => sync({ action: 'take-figma', component: 'Chip', key: KEY });
    const loading = { type: 'boolean', default: false, only: 'code' };
    const only = {
      'a code-only on/off': (c) => { c.props = { loading, ...c.props }; },
      'a code-only event': (c) => { c.props.onRemove = { type: 'event', only: 'code' }; },
      'a code-only number': (c) => { c.props.maxLength = { type: 'number', default: 40, only: 'code' }; },
      'a prop marked Figma only': (c) => { c.props.state.only = 'figma'; },
      'a default Figma\'s reading could not say': (c) => { c.props.label.default = 'Tag'; c.unstated.gaps.pop(); },
      'a swap\'s default, which no reading states': (c) => { c.props.icon.default = 'Icon/check'; },
      'a part\'s field the reading could not read': (c) => { c.anatomy.label.typography = 'Body/sm'; },
      'a part\'s field Figma has none for': (c) => { c.anatomy.root.cursor = 'pointer'; },
      'one of a variant\'s': (c) => { c.variants[0].set['root.cursor'] = 'pointer'; },
      'one inside a part\'s field': (c) => { c.anatomy.root.layout.grid = { gridTemplateAreas: 'a b' }; c.anatomy.root.border = { borderStyle: 'dotted' }; },
      'one inside a variant\'s': (c) => { c.variants[0].set['root.border'] = { width: 1, color: 'C/l', borderStyle: 'dotted' }; },
      'a key of the contract\'s own no reading writes': (c) => { c.handoff = { note: 'x' }; },
      'words from a code-only prop': (c) => { c.props.hint = { type: 'string', only: 'code', sets: ['note'] }; c.anatomy.note.content = '{hint}'; },
      'a layer at a code-only prop\'s value': (c) => { c.props.loading = loading; c.variants.push({ when: { loading: true }, set: { 'label.opacity': 0.5 } }); },
      'a layer at its default alone': (c) => { c.props.loading = loading; c.variants[0].when.loading = false; },
      'a combination ruled out at its value': (c) => { c.props.loading = loading; c.invalid.push({ size: 'sm', loading: true }); },
      'a part drawn only at its value': (c) => { c.props.loading = loading; c.when = { note: { loading: [false] } }; },
    };
    // (a variant's own border is Figma's too, so its reading has it: what the contract says inside it is its own)
    const reads = (what) => (what === 'one inside a variant\'s' ? of((c) => { c.variants[0].set['root.border'] = { width: 1, color: 'C/l' }; }) : rest);
    const moved = (c) => { c.anatomy.root.radius = 'R/1'; };
    const failed = [];
    for (const [what, change] of Object.entries(only)) {
      put(of(change), reads(what));
      const calm = await lateNow();
      { const now = JSON.parse(JSON.stringify(reads(what))); moved(now); put(of(change), now); }
      const late = await lateNow(), t = await take(), want = of((c) => { change(c); moved(c); }), left = official(KEY), after = await lateNow();
      const c = of(change), open = fromContract(c), saved = toContract(open.component, open.drafts, open.base, fromAnatomy(c.anatomy, open.drafts, c.props));
      if (!isDeepStrictEqual(saved, c)) failed.push(`${what}: opened in the editor and saved: ${JSON.stringify(saved)}`);
      if (calm) failed.push(`${what}: said behind: ${calm.brief}`);
      if (!late || late.brief.split('\n').length !== 2 || !/anatomy\.root\.radius: nothing \(Figma has R\/1\)/.test(late.brief)) failed.push(`${what}: the brief: ${late && late.brief}`);
      const flat = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) && k !== 'props' ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
      if (!t.ok || flat(left) !== flat(want) || after) failed.push(`${what}: after the take ${t.output}\n${flat(left)}\nwanted\n${flat(want)}\n${after ? after.brief : ''}`);
    }
    ok('what only the contract says is never what Figma is behind on, and is still there once opened and saved, and after Figma\'s version is taken, each kind the editor writes', !failed.length, failed.join('\n'));
    // what Figma can say is Figma's once taken, and said in the brief before
    const both = { 'an option added': [(c) => { c.props.size.values.push('lg'); c.props.size.figmaValues.push('lg'); }, /props\.size\.values/], 'an option removed': [(c) => { c.props.state.values.pop(); c.props.state.figmaValues.pop(); c.props.state.pointer = []; c.variants = []; delete c.invalid; }, /props\.state\.values/],
      'a prop added': [(c) => { c.props.wide = { type: 'boolean', default: false, figma: 'Wide' }; }, /props\.wide/], 'a prop removed': [(c) => { delete c.props.icon; }, /props\.icon/], 'a prop\'s Figma name': [(c) => { c.props.icon.figma = 'icon'; }, /props\.icon\.figma/], 'its kind': [(c) => { c.props.icon.type = 'slot'; }, /props\.icon\.type/],
      'layout': [(c) => { c.anatomy.root.layout = { direction: 'column', gap: 'S/2', padding: { start: 'S/1' } }; }, /anatomy\.root\.layout\.direction/], 'paint': [(c) => { c.anatomy.root.background = 'C/z'; c.anatomy.root.border = { width: 1, color: 'C/l' }; }, /anatomy\.root\.border/], 'type': [(c) => { c.anatomy.note.typography = 'Body/lg'; }, /anatomy\.note\.typography/], 'a size': [(c) => { c.anatomy.root.width = 'fill'; }, /anatomy\.root\.width/],
      'a part added': [(c) => { c.anatomy.dot = { kind: 'graphic', parent: 'root', order: 2, shape: 'ellipse' }; }, /anatomy\.dot/], 'a part removed': [(c) => { delete c.anatomy.note; }, /anatomy\.note/], 'a part\'s place': [(c) => { c.anatomy.note.order = 0; c.anatomy.label.order = 1; }, /anatomy\.note\.order/],
      'a variant\'s value': [(c) => { c.variants[0].set['root.background'] = 'C/q'; }, /variants/], 'a layer added': [(c) => { c.variants.push({ when: { size: 'sm' }, remove: ['note'] }); }, /variants/], 'a combination ruled out': [(c) => { c.invalid.push({ size: 'md', state: 'hover' }); }, /invalid/] };
    const unlike = [], mine = (c) => { c.props.loading = loading; c.props.size.only = 'figma'; c.anatomy.root.cursor = 'pointer'; };
    // each way round: the contract has it and Figma does not, and Figma has it and the contract does not
    for (const [what, [change, at]] of Object.entries(both)) for (const [side, offic, reading] of [['the contract\'s', of((c) => { change(c); mine(c); }), rest], ['Figma\'s', of(mine), of(change)]]) {
      put(offic, reading);
      const late = await lateNow(), t = await take(), want = JSON.parse(JSON.stringify(reading)); mine(want);
      if (!late || !at.test(late.brief) || /loading|only|cursor/.test(late.brief)) unlike.push(`${what}, ${side}: the brief: ${late && late.brief}`);
      if (!t.ok || !isDeepStrictEqual(official(KEY), want)) unlike.push(`${what}, ${side}: taken: ${t.output} ${JSON.stringify(official(KEY))}`);
    }
    ok('each kind of thing Figma can say, changed on either side, is in the brief and is Figma\'s once taken, what only the contract says kept beside it', !unlike.length, unlike.join('\n'));
    put(of((c) => { c.props.size.default = 'sm'; c.anatomy.root.background = 'C/z'; c.props.loading = loading; }), rest);
    const brief = (await lateNow()).brief;
    ok('beside it, what both can say is in the brief and becomes Figma\'s', /props\.size\.default: sm \(Figma has md\)/.test(brief) && /anatomy\.root\.background: C\/z/.test(brief) && !/loading/.test(brief)
      && (await take()).ok && official(KEY).props.size.default === 'md' && official(KEY).anatomy.root.background === 'C/a' && official(KEY).props.loading.only === 'code', brief);
    const clash = {
      'a code-only prop Figma now has': [(c) => { c.props.loading = loading; }, (c) => { c.props.loading = { type: 'boolean', default: true, figma: 'Loading' }; }, /props\.loading: code only .* Figma has a prop of that name/],
      'a Figma-only prop Figma no longer has': [(c) => { c.props.state.only = 'figma'; }, (c) => { delete c.props.state; c.variants = []; delete c.invalid; }, /props\.state\.only: "figma".*no longer has state/],
      'a field of a part no longer drawn': [(c) => { c.anatomy.note.cursor = 'pointer'; }, (c) => { delete c.anatomy.note; }, /anatomy\.note\.cursor: "pointer".*no longer has note/],
      'one inside a field Figma took away': [(c) => { c.anatomy.note.border = { width: 1, color: 'C/l', borderStyle: 'dotted' }; }, () => {}, /anatomy\.note: border\.borderStyle.*is another now/],
      'a layer on one': [(c) => { c.props.loading = loading; c.variants.push({ when: { loading: true }, set: { 'note.opacity': 0.5 } }); }, (c) => { delete c.anatomy.note; }, /the layer at loading true: note is no longer in Figma/],
      'a default of a prop of another kind now': [(c) => { c.props.label.default = 'Tag'; }, (c) => { c.props.label = { type: 'slot', figma: 'Label' }; }, /props\.label\.default: "Tag".*cannot take now/],
      'a layer at a code-only default Figma redrew': [(c) => { c.props.loading = loading; c.variants[0].when.loading = false; }, (c) => { c.variants[0].set['root.background'] = 'C/q'; }, /the layer at state hover, loading false: Figma draws another/],
      'words both now give': [(c) => { c.props.hint = { type: 'string', only: 'code', sets: ['note'] }; c.anatomy.note.content = '{hint}'; }, (c) => { c.anatomy.note.content = '{label}'; }, /anatomy\.note\.content: \{hint\}.*\{label\} in Figma/],
    };
    const quiet = [];
    for (const [what, [mine, theirs, says]] of Object.entries(clash)) {
      put(of(mine), of(theirs));
      const kept = readFileSync(join(home, 'contracts', `${KEY}.json`), 'utf8');
      await sync({ action: 'pull-figma' });
      const t = await take();
      if (t.status !== 409 || !says.test(t.output) || readFileSync(join(home, 'contracts', `${KEY}.json`), 'utf8') !== kept) quiet.push(`${what}: ${t.status} ${t.output}`);
    }
    ok('what cannot be kept beside what Figma has now is refused and said, the official contract as it was', !quiet.length, quiet.join('\n'));
    put(chip('md'), chip('md')); await sync({ action: 'pull-figma' });
    // Push as new: only into the project's own scratch file, as the round trip's gate decides (draw-target.mjs)
    const draft = { ...chip('md'), component: 'Draft', figma: undefined };
    const push = (into) => sync({ action: 'push-figma', contract: draft, into });
    const refused = (r, re) => r.status === 400 && re.test(r.output) && !asked().some((a) => a.tool === 'to-figma');
    const none = await push('abcdefghij12');
    ok('Push as new is refused where the project names no scratch file, whatever file is asked for, and nothing is drawn', refused(none, /acme: no Scratch file in its library settings/), none.output);
    ok('the scratch file is set', (await sync({ action: 'settings', scratch: 'abcdefghij12' })).ok);
    for (const [what, into] of [['the library', 'KEYA'], ['a file no project registers', 'zzzzzzzzzz12']]) {
      const r = await push(into);
      ok(`Push as new is refused into ${what}, which is not the scratch file, saying so, and nothing is drawn`, refused(r, new RegExp(`${into} is not its scratch file`)), r.output);
    }
    // (a scratch file written into the context document by hand, past Settings)
    const doc = join(home, 'design-system-context.md'), kept = readFileSync(doc, 'utf8');
    writeFileSync(doc, kept.replace('abcdefghij12', 'SHOPSCREENS1'));
    const byHand = await push('SHOPSCREENS1');
    ok('Push as new is refused where the scratch file named is one a project registers, and nothing is drawn', kept.includes('abcdefghij12') && refused(byHand, /SHOPSCREENS1 is a file a project registers/), byHand.output);
    writeFileSync(doc, kept);
    // the draft reaches the drawing tool whole, into the scratch file, and what the tool says comes back
    const pushed = await push('abcdefghij12');
    const drew = asked().filter((a) => a.tool === 'to-figma').pop();
    ok('Push as new draws the draft in the project\'s scratch file: the tool is asked --run into it with the draft whole, and its answer comes back', pushed.ok && /drew .*--run --project acme --into abcdefghij12/.test(pushed.output) && drew.args.includes('--run') && drew.contract.component === 'Draft' && drew.contract.props.size.default === 'md');
    // Update the library component: the draft becomes the official contract, then the tool patches the node it names and verifies
    const base = await chipNow();
    const edited = { ...base, props: { ...base.props, size: { ...base.props.size, default: 'sm' } } };
    const before = asked().length;
    for (const confirm of [undefined, false, 'yes']) {
      const unsaid = await sync({ action: 'patch-figma', contract: edited, base, ...(confirm !== undefined && { confirm }) });
      ok(`an update the request does not say the person confirmed (${confirm}) is refused, and nothing is drawn nor saved`, unsaid.status === 409 && unsaid.refused === true && /confirm/.test(unsaid.output) && asked().length === before && official(KEY).props.size.default === base.props.size.default, unsaid.output);
    }
    const patched = await sync({ action: 'patch-figma', contract: edited, base, confirm: true });
    const [patch, verify] = asked().slice(before);
    ok('Update the library component patches the node the snapshot names, held to the base, then verifies; the draft is saved as the official contract',
      patched.ok && patched.saved === true && patch.args.join(' ').startsWith('--patch 1:1 --base ') && patch.args.slice(-4).join(' ') === '--project acme --into KEYA' && verify.args.includes('--verify') && patch.contract.props.size.default === 'sm' && official(KEY).props.size.default === 'sm');
    ok('the library update alone carries the person\'s yes, to this very update, and the gate takes it: not its read back, nor Push as new', patch.gate === null && /^[0-9a-f]{64}$/.test(patch.update) && verify.update === undefined && drew.update === undefined, JSON.stringify(patch));
    // (what the two keep in the library file is cleared after them, so they alone are told it is: a new component's draw goes to a scratch file, which keeps its parts)
    ok('the library update and its read back are told the editor clears what they keep in the file, Push as new is not', /^contract-editor \d+ KEYA$/.test(patch.clears) && verify.clears === patch.clears && drew.clears === undefined);
    // Figma took the change or it did not, and what it drew is the draft or it is not: two answers, never one
    const failing = async (at) => { writeFileSync(join(dir, 'fails'), at); const held = await chipNow(); try { return await sync({ action: 'patch-figma', contract: held, base: held, confirm: true }); } finally { rmSync(join(dir, 'fails')); } };
    ok('an update Figma took and its read back confirmed is ok and updated', patched.ok === true && patched.updated === true && !/did not confirm/.test(patched.output));
    const unheld = await failing('verify');
    ok('an update whose read back failed is not ok: the answer says the library was changed and is not confirmed, with what the read back said', unheld.ok === false && unheld.updated === true && /library was updated, but reading it back did not confirm/.test(unheld.output) && /the stand-in failed/.test(unheld.output), JSON.stringify(unheld));
    const from = asked().length, undone = await failing('draw');
    ok('an update that failed is neither ok nor updated, and nothing is read back', undone.ok === false && undone.updated === false && /the stand-in failed/.test(undone.output) && asked().slice(from).length === 1, JSON.stringify(undone));
    // each request refused before anything is written or drawn, by its own reason
    const still = async (name, body, status, re) => { const at = asked().length, was = readFileSync(join(home, 'contracts', `${KEY}.json`), 'utf8'), r = await sync(body);
      ok(`${name}, and nothing is drawn nor saved`, r.status === status && r.ok === false && re.test(r.output) && asked().length === at && readFileSync(join(home, 'contracts', `${KEY}.json`), 'utf8') === was, JSON.stringify(r)); };
    for (const [what, contract] of [['no contract', undefined], ['a contract that names no component', { props: {} }]]) await still(`Push as new with ${what} is refused`, { action: 'push-figma', contract, into: 'abcdefghij12' }, 400, /^No contract to draw\.$/);
    for (const [what, more] of [['no draft', { base }], ['no library component the draft was made from', { contract: edited }], ['a library component with no name', { contract: edited, base: {} }]]) await still(`an update with ${what} is refused`, { action: 'patch-figma', confirm: true, ...more }, 400, /^No draft, or no library component it was made from\.$/);
    const lost = { ...base, component: 'Lost', figma: { ...base.figma, key: 'f'.repeat(40) } };
    await still('an update of a component the library no longer has is refused, naming it', { action: 'patch-figma', confirm: true, contract: lost, base: lost }, 400, /^Lost is no longer in acme's library\.$/);
    // (a snapshot whose component carries no node id: nothing says which node to update)
    const KEYN = '9'.repeat(40), noNode = { ...chip('md'), component: 'Nodeless', figma: { name: 'Nodeless', key: KEYN } };
    mkdirSync(join(snap, 'nodeless')); writeFileSync(join(snap, 'nodeless', 'contract.json'), JSON.stringify(noNode));
    await still('an update of a component the snapshot names no node for is refused', { action: 'patch-figma', confirm: true, contract: noNode, base: noNode }, 400, /^The snapshot names no node for Nodeless/);
    rmSync(join(snap, 'nodeless'), { recursive: true }); await sync({ action: 'pull-figma' });
    const askedBefore = asked().length;
    const late = await sync({ action: 'patch-figma', confirm: true, contract: edited, base: { ...base, props: { size: { type: 'enum', values: ['sm', 'md'], default: 'md' } } } });
    group = 'concurrent-draft-library';
    ok('an update made from a draft the library has moved past is refused, and nothing is drawn nor saved', late.status === 409 && /has changed in the library since this draft was made/.test(late.output) && asked().length === askedBefore && official(KEY).props.size.default === 'sm');
    // Pull from code: the code tool is asked for the component's folder and its reading is what comes back; a cached one is read, not asked again
    const readTimes = () => asked().filter((a) => a.tool === 'from-code').length;
    const r0 = readTimes(), read = await sync({ action: 'pull-code', component: 'Chip' });
    ok('Pull from code asks the code tool for the component\'s folder and returns its reading as the draft', read.ok && readTimes() === r0 + 1 && asked().filter((a) => a.tool === 'from-code').pop().args.join(' ') === '--project acme chip' && read.contract.props.read.default === true, JSON.stringify(read));
    ok('a reading already kept is returned without asking the tool again', (await sync({ action: 'pull-code', component: 'Chip', cached: true })).contract.props.read.default === true && readTimes() === r0 + 1);
    ok('a component the library does not have is not read', (await sync({ action: 'pull-code', component: 'Nothing' })).status === 400);
    // Props, variants and anatomy edits arrive as the draft Save keeps: each edit is in the official contract the facts serve
    const save = async (g, change) => { const b = await chipNow(); const c = change(JSON.parse(JSON.stringify(b))); const r = await sync({ action: 'save-official', contract: c, base: b }), now = await chipNow(); group = g; return { r, now }; };
    const added = await save('edit-props', (c) => { c.props.tone = { type: 'enum', values: ['a', 'b'], default: 'a' }; return c; });
    ok('a prop added is kept in the official contract', added.r.ok && added.now.props.tone.default === 'a' && added.now.props.size);
    const renamed = await save('edit-props', (c) => { c.props.scale = c.props.size; delete c.props.size; return c; });
    ok('a prop renamed is kept under its new name and the old is gone', renamed.r.ok && renamed.now.props.scale.values.join() === 'sm,md' && !renamed.now.props.size);
    const varied = await save('edit-variants', (c) => { c.anatomy.label = { kind: 'text', parent: 'root', content: 'x' }; c.variants = [{ when: { scale: 'sm' }, remove: ['label'] }]; return c; });
    ok('a variant layer that deletes a part where a prop has a value is kept', varied.r.ok && JSON.stringify(varied.now.variants) === '[{"when":{"scale":"sm"},"remove":["label"]}]');
    const parted = await save('edit-anatomy', (c) => { c.variants = []; delete c.anatomy.label; return c; });
    ok('a part removed from the anatomy is gone from the official contract, its variant layer with it', parted.r.ok && !parted.now.anatomy.label && parted.now.variants.length === 0);
  }, ['--project', 'acme'], { TOOLKIT_CONTRACT_TOOLS: tools });
  // a project's tree this checkout may not write (shared/trial.cjs: a copy made by hand, which its mark names another root
  // for): the draft would become the official contract first, so the update stops there, before Figma
  {
    const mark = join(home, '.trial-copy'), file = join(home, 'contracts', `${KEY}.json`);
    writeFileSync(mark, join(dir, 'elsewhere') + '\n');
    await serve(null, async (url) => {
      const base = (await (await fetch(url + '/project.json?label=acme')).json()).contracts.find((c) => c.figma.key === KEY), at = asked().length, was = readFileSync(file, 'utf8');
      const r = await fetch(url + '/sync', { method: 'POST', headers: { origin: url }, body: JSON.stringify({ label: 'acme', action: 'patch-figma', confirm: true, contract: { ...base, props: {} }, base }) }), said = await r.json();
      ok('an update that would save the draft in a tree this checkout may not write is refused, and nothing is drawn nor saved', r.status === 409 && said.ok === false && /a copy made by hand/.test(said.output) && asked().length === at && readFileSync(file, 'utf8') === was, JSON.stringify(said));
    }, ['--project', 'acme'], { TOOLKIT_CONTRACT_TOOLS: tools, TOOLKIT_WRITE_PROJECT: '1' });
    rmSync(mark);
  }
  // a tool that never ends is stopped at the server's limit, its answer saying so under what the tool had said
  { writeFileSync(join(dir, 'hangs'), '');
    await serve(null, async (url) => {
      const r = await (await fetch(url + '/sync', { method: 'POST', headers: { origin: url }, body: JSON.stringify({ label: 'acme', action: 'push-figma', contract: { ...chip('md'), component: 'Draft', figma: undefined }, into: 'abcdefghij12' }) })).json();
      ok('a tool stopped at its time limit is not ok, and the answer says the limit stopped it, with what the tool had said', r.ok === false && /drew half/.test(r.output) && /to-figma\.mjs was stopped: it had not ended in 1\.5 s/.test(r.output), JSON.stringify(r));
    }, ['--project', 'acme'], { TOOLKIT_CONTRACT_TOOLS: tools, TOOLKIT_CONTRACT_LIMIT: '1500' });
    rmSync(join(dir, 'hangs')); }
  // by the cloud, the update's parts are kept in the library file: cleared by the server when it ends, and said where they were not
  {
    mkdirSync(join(dir, 'snapshot'), { recursive: true });
    writeFileSync(join(dir, 'snapshot', 'mcp.mjs'), `export const FORGET = 'forget';`);
    writeFileSync(join(tools, 'lend.mjs'), `import fs from 'node:fs'; export const cloudRunner = async (repo, key, how) => async (code) => { fs.appendFileSync(${JSON.stringify(LOG)}, JSON.stringify({ tool: 'cloud', key, code, keep: how.keep }) + '\\n'); if (fs.existsSync(${JSON.stringify(join(dir, 'uncleared'))})) throw new Error('the cloud is away'); };`);
    await serve(null, async (url) => {
      const update = async () => { const base = (await (await fetch(url + '/project.json?label=acme')).json()).contracts.find((c) => c.figma.key === KEY), at = asked().length; const r = await (await fetch(url + '/sync', { method: 'POST', headers: { origin: url }, body: JSON.stringify({ label: 'acme', action: 'patch-figma', confirm: true, contract: base, base }) })).json(); return { r, did: asked().slice(at) }; };
      const cleared = await update();
      ok('an update by the cloud clears what it kept in the library file, after its read back', cleared.r.ok && cleared.did.map((x) => x.tool).join() === 'to-figma,to-figma,cloud' && cleared.did[2].key === 'KEYA' && cleared.did[2].code === 'forget' && cleared.did[2].keep === false && !/not cleared/.test(cleared.r.output), JSON.stringify(cleared));
      writeFileSync(join(dir, 'uncleared'), '');
      const left = await update();
      ok('what an update kept in the library file and could not clear is said in its answer', left.r.updated === true && /What the update kept in KEYA was not cleared \(the cloud is away\)/.test(left.r.output), JSON.stringify(left));
    }, ['--project', 'acme'], { TOOLKIT_CONTRACT_TOOLS: tools, TOOLKIT_DRAW_ROUTE: 'cloud' });
  }
  // two of one name (store.cjs foldersOf: the second under a suffix of its key): each is addressed by its folder or key
  const twins = join(dir, 'projects', 'twins', 'figma-design-system');
  const tracker = (key, id) => ({ contract: 1, component: 'Tracker', figma: { name: 'Tracker', key, id }, props: {}, anatomy: { root: { kind: 'container' } }, variants: [] });
  for (const [f, key, id] of [['tracker', 'd'.repeat(40), '1:1'], ['tracker-eeeeee', 'e'.repeat(40), '2:2']]) {
    mkdirSync(join(twins, 'snapshot', 'components', f), { recursive: true });
    writeFileSync(join(twins, 'snapshot', 'components', f, 'contract.json'), JSON.stringify(tracker(key, id)));
  }
  mkdirSync(join(twins, 'snapshot', 'previews'));
  writeFileSync(join(twins, 'snapshot', 'previews', 'tracker.png'), 'flush');
  writeFileSync(join(twins, 'snapshot', 'previews', 'tracker-eeeeee.png'), 'icon');
  writeFileSync(join(twins, 'design-system-context.md'), '# twins\n\n```json snapshot-routing\n' + JSON.stringify({ files: { library: [{ key: 'KEYT', id: 'IDT', roles: ['components', 'tokens'] }] } }) + '\n```\n\n```json audit-settings\n' + JSON.stringify({ libraries: { KEYT: {} } }) + '\n```\n');
  await serve(null, async (url) => {
    const sync = async (body) => { group = body.action; const r = await fetch(url + '/sync', { method: 'POST', headers: { origin: url }, body: JSON.stringify({ label: 'twins', ...body }) }); return { status: r.status, ...(await r.json()) }; };
    const facts = await (await fetch(url + '/project.json?label=twins')).json();
    ok('two of one name are both listed, and each preview by its own key', facts.contracts.length === 2 && facts.previews['d'.repeat(40)].file === 'tracker' && facts.previews['e'.repeat(40)].file === 'tracker-eeeeee', JSON.stringify(facts.previews));
    const read = await sync({ action: 'pull-code', component: 'Tracker', key: 'e'.repeat(40) });
    ok('Pull from code asks for the folder of the key the page names, never its namesake\'s', read.ok && asked().filter((a) => a.tool === 'from-code').pop().args.join(' ') === '--project twins tracker-eeeeee', JSON.stringify(read));
  }, ['--project', 'twins'], { TOOLKIT_CONTRACT_TOOLS: tools });
  const post = async (url, body) => { group = body.action; const r = await fetch(url + '/sync', { method: 'POST', headers: { origin: url }, body: JSON.stringify(body) }); return { status: r.status, ...(await r.json()) }; };
  await serve(null, async (url) => {
    const doc = join(nolib, 'design-system-context.md'), was = readFileSync(doc, 'utf8');
    const r = await post(url, { label: 'nolib', action: 'settings', scratch: 'abcdefghij12' });
    ok('where the context document names no library, a scratch file is not saved: the answer says why and what to add, and nothing is written', r.status === 400 && /names no library/.test(r.output) && /snapshot-routing/.test(r.output) && r.output.includes(doc) && readFileSync(doc, 'utf8') === was, r.output);
    // what it says to add, added as it says it
    writeFileSync(doc, was.replace(/\{"files".*/, `{${r.output.match(/"files": \{.*?\}\] \}/)[0].replace(/<.*?>/, 'NOLIBKEY0123')}}`));
    const then = await post(url, { label: 'nolib', action: 'settings', scratch: 'abcdefghij12' });
    ok('and with what it says to add added, the scratch file is saved', then.ok && then.facts.scratch === 'abcdefghij12', then.output);
    // a component of a project that names no library file: nothing says which file to update
    writeFileSync(doc, was);
    mkdirSync(join(nolib, 'snapshot', 'components', 'chip'), { recursive: true }); writeFileSync(join(nolib, 'snapshot', 'components', 'chip', 'contract.json'), JSON.stringify(chip('md')));
    const drawn = asked().length, homeless = await post(url, { label: 'nolib', action: 'patch-figma', confirm: true, contract: chip('sm'), base: chip('md') });
    ok('an update in a project that names no library file is refused, and nothing is drawn', homeless.status === 400 && /or nolib names no library file\.$/.test(homeless.output) && asked().length === drawn, homeless.output);
  }, ['--project', 'nolib'], { TOOLKIT_CONTRACT_TOOLS: tools });
  await serve(null, async (url) => {
    const drawn = asked().filter((a) => a.tool === 'to-figma').length, no = /COPYLIB01234 is the project's own library/;
    const pushed = await post(url, { label: 'copy', action: 'push-figma', contract: { ...chip('md'), component: 'Draft', figma: undefined }, into: 'COPYLIB01234' });
    ok('the toolkit\'s copy of a public library, named as its own scratch file, is not drawn into from here', pushed.status === 400 && no.test(pushed.output) && asked().filter((a) => a.tool === 'to-figma').length === drawn, pushed.output);
    const saved = await post(url, { label: 'copy', action: 'settings', scratch: 'COPYLIB01234' });
    ok('nor saved as its scratch file, the field called what the page calls it', saved.status === 400 && no.test(saved.output) && /Scratch file/.test(saved.output) && !/draw\.scratch/.test(saved.output), saved.output);
  }, ['--project', 'copy'], { TOOLKIT_CONTRACT_TOOLS: tools, TOOLKIT_PROJECTS_ROOT: pub, TOOLKIT_ROUND_TRIP_ROOTS: join(dir, 'roots') });
  await serve(null, async (url) => {
    const sync = async (body) => { group = body.action; const r = await fetch(url + '/sync', { method: 'POST', headers: { origin: url }, body: JSON.stringify({ label: '', ...body }) }); return { status: r.status, ...(await r.json()) }; };
    ok('started on no project, it serves none', (await (await fetch(url + '/projects.json')).json()).projects.length === 0);
    ok('a project is not made for a file another project claims', /acme already claims/.test((await sync({ action: 'create', project: 'newco', library: 'OTHERKEY0123456', id: 'IDA' })).output));
    const placed = [];
    for (const [field, asked] of [['project', { project: 'Not A Label', library: 'NEWKEY0123456789' }], ['project', { project: 'acme', library: 'NEWKEY0123456789', id: 'fnewco01' }], ['library', { project: 'newco', library: 'figma.com' }], ['id', { project: 'newco', library: 'NEWKEY0123456789', id: 'not an id!' }]]) { const r = await sync({ action: 'create', ...asked }); if (r.ok || r.field !== field) placed.push(`${JSON.stringify(asked)}: ${r.field}: ${r.output}`); }
    ok('a project refused names the field to put right', !placed.length, placed.join('; '));
    const made = await sync({ action: 'create', project: 'newco', library: 'NEWKEY0123456789', id: 'fnewco01' });
    const list = await (await fetch(url + '/projects.json')).json();
    ok('a project made from it is served from then on, its settings in its own context document',
      made.ok && list.start === 'newco' && list.projects.some((p) => p.label === 'newco') && (await (await fetch(url + '/project.json?label=newco')).json()).settingsDoc === true);
    const scratch = await sync({ label: 'newco', action: 'settings', scratch: 'abcdefghij12' });
    ok('and its settings are saved there', scratch.ok && scratch.facts.scratch === 'abcdefghij12');
    for (const [what, key, re] of [['the project\'s own library', 'NEWKEY0123456789', /NEWKEY0123456789 is the project's own library/], ['a file a project registers', 'SHOPSCREENS1', /SHOPSCREENS1 is a file a project registers/]]) {
      const r = await sync({ label: 'newco', action: 'settings', scratch: key, source: 'figma' });
      const now = await (await fetch(url + '/project.json?label=newco')).json();
      ok(`a scratch file that is ${what} is not saved, saying why, nor is what was asked with it`, r.status === 400 && re.test(r.output) && now.scratch === 'abcdefghij12' && !/"source"/.test(readFileSync(join(dir, 'projects', 'newco', 'figma-design-system', 'design-system-context.md'), 'utf8')), r.output);
    }
    // a local repo connected as its code repo, shown dry first, then a draft's stylesheet written into it
    const code = join(dir, 'newco-code');
    mkdirSync(code);
    execFileSync('git', ['-C', code, 'init', '-q']);
    const dry = await sync({ label: 'newco', action: 'connect-repo', repo: code });
    ok('connecting a repo shows what init would write, and writes nothing', dry.ok && /would write/.test(dry.output) && !existsSync(join(code, 'snapshot.config.json')));
    ok('a repo another project names is refused', /sample's repo already/.test((await sync({ label: 'newco', action: 'connect-repo', repo, confirm: true })).output));
    const odd = join(dir, 'newco-odd');
    mkdirSync(odd);
    execFileSync('git', ['-C', odd, 'init', '-q']);
    writeFileSync(join(odd, 'snapshot.config.json'), JSON.stringify({ paths: {} }));
    ok('a repo whose config every tool would refuse is refused before init routes to it', /names no "toolkit" and "project"/.test((await sync({ label: 'newco', action: 'connect-repo', repo: odd, confirm: true })).output));
    const joined = await sync({ label: 'newco', action: 'connect-repo', repo: code, confirm: true });
    ok('a project with a code repo is not given a second', /code repo is .* already/.test((await sync({ label: 'newco', action: 'connect-repo', repo: odd })).output));
    ok('confirmed, the repo is the project\'s code repo', joined.ok && joined.facts.code && joined.facts.code.styles === null);
    ok('and its config finds the toolkit where this checkout is, not under a home it assumed', JSON.parse(readFileSync(join(code, 'snapshot.config.json'), 'utf8')).toolkit === fileURLToPath(new URL('../..', import.meta.url)).replace(/\/$/, ''));
    ok('a styles folder outside the repo, absolute, or in a hidden one, is refused', !(await sync({ label: 'newco', action: 'settings', styles: '../out' })).ok && !(await sync({ label: 'newco', action: 'settings', styles: '.git/x' })).ok && !(await sync({ label: 'newco', action: 'settings', styles: '/tmp/x' })).ok);
    const both = await sync({ label: 'newco', action: 'settings', scratch: 'zzzzzzzzzz12', prefix: 'BAD' });
    ok('a refused field leaves the others unwritten', !both.ok && (await (await fetch(url + '/project.json?label=newco')).json()).scratch === 'abcdefghij12');
    const set = await sync({ label: 'newco', action: 'settings', styles: 'src/styles/components', prefix: 'nc-' });
    ok('its styles folder and class prefix are kept in the repo\'s config', set.ok && set.facts.code.styles === 'src/styles/components' && set.facts.code.prefix === 'nc-');
    const fresh = { component: 'Fresh Tag', props: {}, anatomy: { root: { kind: 'container', order: 0, layout: { direction: 'row', gap: 4 } } }, variants: [] };
    const pushed = await sync({ label: 'newco', action: 'push-code', contract: fresh });
    ok('Push to code writes the draft\'s stylesheet there, in its naming', pushed.ok && /\.nc-fresh-tag/.test(readFileSync(join(code, 'src', 'styles', 'components', 'fresh-tag.css'), 'utf8')), pushed.output);
    ok('and no markup while the repo names no framework', !existsSync(join(code, 'figma-design-system', 'snapshot', 'components', 'fresh-tag', 'fresh-tag.tsx')));
    const named = [];
    for (const [field, body] of [['styles', { styles: '../out' }], ['prefix', { prefix: 'BAD' }], ['framework', { framework: 'vue' }], ['scratch', { scratch: 'short' }], ['scratch', { scratch: 'NEWKEY0123456789' }], ['source', { source: 'code' }], ['prefix', { framework: 'web-components', prefix: 'nc' }]]) { const r = await sync({ label: 'newco', action: 'settings', ...body }); if (r.ok || r.field !== field) named.push(`${JSON.stringify(body)}: ${r.field}`); }
    ok('a refused setting names its field, so the page can say why right there', !named.length, named.join('; '));
    ok('a framework that is not one to-markup writes is refused', !(await sync({ label: 'newco', action: 'settings', framework: 'vue' })).ok);
    ok('the framework is kept in the repo\'s config', (await sync({ label: 'newco', action: 'settings', framework: 'react' })).facts.code.framework === 'react');
    const built = await sync({ label: 'newco', action: 'push-code', contract: fresh });
    const tsx = join(code, 'figma-design-system', 'snapshot', 'components', 'fresh-tag', 'fresh-tag.tsx');
    ok('with one, Push to code writes the component, its parity mapping and its story beside its spec', built.ok && existsSync(tsx) && /className=\{cx\("nc-fresh-tag", className\)\}/.test(readFileSync(tsx, 'utf8')) && existsSync(join(code, 'figma-design-system', 'snapshot', 'components', 'fresh-tag', 'parity.mjs')), built.output);
    const cfg = () => JSON.parse(readFileSync(join(code, 'snapshot.config.json'), 'utf8'));
    ok('React keeps the class naming, its part separator included', cfg().styles.naming.kind === 'class' && cfg().styles.naming.part === '__');
    const was = (await (await fetch(url + '/project.json?label=newco')).json()).scratch;
    const noHyphen = await sync({ label: 'newco', action: 'settings', framework: 'web-components', prefix: 'nc', scratch: 'yyyyyyyyyy12' });
    ok('web components with a prefix a custom element\'s name cannot take is refused, saying why, and nothing is saved, the scratch file asked for with it neither', !noHyphen.ok && /hyphen/.test(noHyphen.output) && cfg().framework === 'react' && (await (await fetch(url + '/project.json?label=newco')).json()).scratch === was);
    const wc = await sync({ label: 'newco', action: 'settings', framework: 'web-components', prefix: 'my-ds-' });
    ok('web components take element naming under the prefix given, a two-word one too, never one swapped in unsaid', wc.ok && cfg().styles.naming.kind === 'element' && cfg().styles.naming.prefix === 'my-ds-');
    const cleared = await sync({ label: 'newco', action: 'settings', framework: '', prefix: 'ds' });
    ok('with the framework cleared, element naming still refuses a prefix with no hyphen', !cleared.ok && /hyphen/.test(cleared.output) && cfg().framework === 'web-components');
    ok('a prefix saved later that the framework cannot carry is refused too', !(await sync({ label: 'newco', action: 'settings', prefix: '' })).ok && cfg().styles.naming.prefix === 'my-ds-');
    const wcPushed = await sync({ label: 'newco', action: 'push-code', contract: { ...fresh, component: 'Fresh Chip' } });
    ok('Push to code then writes the web component and the one helper it builds with', wcPushed.ok && existsSync(join(code, 'figma-design-system', 'snapshot', 'components', 'fresh-chip', 'fresh-chip.js')) && existsSync(join(code, 'figma-design-system', 'snapshot', 'components', 'dom.js')), wcPushed.output);
    ok('back to React, the part separator it had is there again', (await sync({ label: 'newco', action: 'settings', framework: 'react' })).ok && cfg().styles.naming.kind === 'class' && cfg().styles.naming.part === '__');
    ok('and no second project is made by the same server', /serves newco/.test((await sync({ action: 'create', project: 'other', library: 'OTHERKEY0123456', id: 'fother01' })).output));
  // a stranger's machine: an empty home, so nothing from create to Push to code reads ours (no ~/Projects, no key, no label)
  }, ['--no-router'], { HOME: stranger, TOOLKIT_UNCLAIMED: join(dir, 'none') });
  // a library snapshot the router kept for a file no project claims: a project made of it, by a name alone, has it
  const keptDir = join(dir, 'kept');
  // this user's alone, as the router makes it: one another may write into is read as empty
  mkdirSync(keptDir, { mode: 0o700 });
  writeFileSync(join(keptDir, 'K7M2QX.meta.json'), JSON.stringify({ id: 'fkept01', key: 'KEPTKEY0123456', name: 'Kit library' }));
  writeFileSync(join(keptDir, 'K7M2QX.json'), JSON.stringify({ tokens: { _meta: { file: 'Kit library', fileId: 'fkept01', fileKey: 'KEPTKEY0123456', snapshot: '2026-10-30' }, collections: { Base: { modes: ['Mode 1'], values: { 'Mode 1': { 'Spacing/4': 4 } }, alias: {} } }, textStyles: [], paintStyles: [], effects: [] }, components: [], icons: [], iconSets: [] }));
  await serve(null, async (url) => {
    const sync = async (body) => { group = body.action; const r = await fetch(url + '/sync', { method: 'POST', headers: { origin: url }, body: JSON.stringify({ label: '', ...body }) }); return { status: r.status, ...(await r.json()) }; };
    const list = await (await fetch(url + '/projects.json')).json();
    ok('started on no project, it says a snapshot is kept, and nothing of it', list.kept === true && !JSON.stringify(list).includes('K7M2QX') && !JSON.stringify(list).includes('fkept01'));
    ok('a project is made of a kept snapshot only by its code', /No snapshot is kept under that code/.test((await sync({ action: 'create', project: 'kit', code: 'AAAAAA', library: 'KEPTKEY0123456' })).output));
    ok('a kept snapshot is taken only for the library the person names', /came from another file/.test((await sync({ action: 'create', project: 'kit', code: 'K7M2QX', library: 'OTHERKEY0123456' })).output));
    chmodSync(keptDir, 0o755);
    ok('a folder of kept snapshots others may read is read as holding none', (await (await fetch(url + '/projects.json')).json()).kept === false);
    chmodSync(keptDir, 0o700);
    const made = await sync({ action: 'create', project: 'kit', code: 'k7m2qx', library: 'KEPTKEY0123456' });
    ok('a project made of one, by a name, its address and the code, has the snapshot written into it, and it is kept no longer', made.ok && /with its library/.test(made.output) && existsSync(join(dir, 'projects', 'kit', 'figma-design-system', 'snapshot', 'tokens.json')) && !existsSync(join(keptDir, 'K7M2QX.json')) && !existsSync(join(keptDir, 'K7M2QX.meta.json')), made.output);
  }, ['--no-router'], { HOME: stranger, TOOLKIT_UNCLAIMED: keptDir });
  // a port something already holds: said, with the way round it, not a stack
  {
    const { createServer } = await import('node:net');
    const held = createServer().listen(0, '127.0.0.1');
    await new Promise((r) => held.once('listening', r));
    const { spawnSync } = await import('node:child_process');
    const r = spawnSync(process.execPath, [fileURLToPath(new URL('./serve.mjs', import.meta.url)), '--port', String(held.address().port), '--no-router'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: join(dir, 'projects') }, timeout: 20000 });
    held.close();
    ok('a taken port is said with --port, not thrown', r.status === 1 && /already in use: .*--port <n>/.test(r.stderr) && !/at Server/.test(r.stderr), r.stderr);
  }
} finally { rmSync(dir, { recursive: true, force: true }); }
console.log(`\n${n} ok`);
if (process.argv.includes('--count')) for (const [g, c] of Object.entries(counts).sort()) console.log(`count ${g} ${c}`);
