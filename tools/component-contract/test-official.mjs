#!/usr/bin/env node
// tools/component-contract/official.mjs: which contract is official, the switch both ways, and what Figma is behind on.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { ok, n } from '../shared/cases.mjs';


const root = fs.mkdtempSync(path.join(os.tmpdir(), 'official-'));
const home = path.join(root, 'acme', 'figma-design-system');
const comps = path.join(home, 'snapshot', 'components');
const KEY = 'a'.repeat(40), KEY2 = 'b'.repeat(40);
const chip = { contract: 1, component: 'Chip', figma: { name: 'Chip', key: KEY, id: '1:1' }, props: { size: { type: 'enum', values: ['md', 'sm'], default: 'md', figma: 'Size' } }, anatomy: { root: { kind: 'container', fill: 'Surface/raised' } }, variants: [] };
const put = (folder, c) => { fs.mkdirSync(path.join(comps, folder), { recursive: true }); fs.writeFileSync(path.join(comps, folder, 'contract.json'), JSON.stringify(c)); };
put('chip', chip);
const doc = path.join(home, 'design-system-context.md');
fs.writeFileSync(doc, '# acme\n\n```json snapshot-routing\n' + JSON.stringify({ files: { library: [{ key: 'KEYA', id: 'IDA', roles: ['components', 'tokens'] }] } }) + '\n```\n\n```json audit-settings\n' + JSON.stringify({ libraries: { KEYA: { name: 'Acme' } } }, null, 2) + '\n```\n');
const before = process.env.TOOLKIT_PROJECTS_ROOT;
process.env.TOOLKIT_PROJECTS_ROOT = root;
try {
  const { officials, behind, contracts, switchTo, figmaBrief, differences } = await import('./official.mjs');
  const where = () => createRequire(import.meta.url)('../snapshot/projects.cjs').layout(null, 'acme');

  ok('the contract is the source by default, but with no contracts folder there is nothing to hold: Figma is behind on nothing, and it is said as pending',
    officials(where()).source === 'contract' && officials(where()).held === false && behind(where()).length === 0 && officials(where()).of(chip) === chip);
  // the nowhere-to-hold case reads every contract as the Figma source does: same objects out, whatever the reader
  const KEYD = 'e'.repeat(40), KEYH = 'f'.repeat(40);
  put('dialog', { contract: 1, component: 'Dialog', figma: { name: 'Dialog', key: KEYD, id: '5:5' }, props: {}, anatomy: { root: { kind: 'container', background: 'surface/overlay', border: { width: 1, color: 'line/default' } } }, variants: [] });
  put('host', { contract: 1, component: 'Host', figma: { name: 'Host', key: KEYH, id: '6:6' }, props: {}, anatomy: { root: { kind: 'container' }, dialog: { kind: 'instance', parent: 'root', component: 'Dialog', background: 'surface/overlay' } }, variants: [] });
  const pending = JSON.stringify(contracts(where()));
  const setDoc = (lib) => fs.writeFileSync(doc, '# acme\n\n```json snapshot-routing\n' + JSON.stringify({ files: { library: [{ key: 'KEYA', id: 'IDA', roles: ['components', 'tokens'] }] } }) + '\n```\n\n```json audit-settings\n' + JSON.stringify({ libraries: { KEYA: lib } }, null, 2) + '\n```\n');
  setDoc({ name: 'Acme', source: 'figma' });
  ok('a project that rules Figma its source says so: the official contract is its reading, and Figma is behind on nothing',
    officials(where()).source === 'figma' && officials(where()).of(chip) === chip && behind(where()).length === 0);
  ok('with no contracts folder, every reader gets what the Figma source gives: contracts() is the same, byte for byte',
    JSON.stringify(contracts(where())) === pending);
  fs.rmSync(path.join(comps, 'dialog'), { recursive: true }); fs.rmSync(path.join(comps, 'host'), { recursive: true });
  setDoc({ name: 'Acme' });

  switchTo('acme', 'contract');
  const o = officials(where());
  ok('switching to the contract writes each reading as its official file, by its component key, and says so in the settings',
    o.source === 'contract' && fs.existsSync(path.join(home, 'contracts', `${KEY}.json`)) && /"source": "contract"/.test(fs.readFileSync(doc, 'utf8')));

  // the official contract changed (the editor's save), Figma not yet
  const official = { ...chip, props: { size: { ...chip.props.size, default: 'sm' } } };
  fs.writeFileSync(o.fileOf(KEY), JSON.stringify(official)); // not-shared: under TOOLKIT_PROJECTS_ROOT, set to a temp folder above
  ok('the official file is what every reader gets, never the reading', contracts(where())[0].contract.props.size.default === 'sm');
  const late = behind(where());
  ok('Figma is behind where its reading differs, and the brief names the value to change and what Figma has',
    late.length === 1 && late[0].kind === 'changed' && /props\.size\.default: sm \(Figma has md\)/.test(figmaBrief(late[0])));

  put('chip', { ...official, figma: { ...chip.figma, id: '9:9' } });
  ok('a component Figma moved to another node is not behind on that alone, and readers get its node now',
    !behind(where()).length && contracts(where())[0].contract.figma.id === '9:9');
  put('chip', chip);
  // a snapshot renames the component in Figma: its key stays, so its official contract is still found
  put('chip', { ...chip, component: 'Tag', figma: { ...chip.figma, name: 'Tag' } });
  ok('a component renamed in Figma keeps its official contract, by its key', contracts(where())[0].contract.component === 'Chip'
    && differences(official, { ...chip, component: 'Tag' }).some((d) => d.at === 'component'));

  // what only the contract says is nothing to ask of Figma, but dropping the official files would lose it
  put('chip', chip);
  fs.writeFileSync(o.fileOf(KEY), JSON.stringify({ ...chip, props: { ...chip.props, loading: { type: 'boolean', default: false, only: 'code' } } })); // not-shared: under TOOLKIT_PROJECTS_ROOT, set to a temp folder above
  const drop = switchTo('acme', 'figma');
  ok('a code-only prop is nothing Figma is behind on, and switching back to Figma is still refused, naming it', !behind(where()).length && drop.refused && drop.asks && /props\.loading/.test(drop.said) && fs.existsSync(o.dir));
  fs.writeFileSync(o.fileOf(KEY), JSON.stringify(official)); // not-shared: under TOOLKIT_PROJECTS_ROOT, set to a temp folder above

  // an official contract of over 4,096 combinations stored before a contract said which it draws: Figma's reading says them
  { const { drawnIn } = await import('./layers.mjs'), { toCss } = await import('./to-code.mjs'), drawn = [{ size: ['md'] }], old = { ...chip, invalid: null }, store = (x) => fs.writeFileSync(o.fileOf(KEY), JSON.stringify(x)); // not-shared: under TOOLKIT_PROJECTS_ROOT, set to a temp folder above
    const read = () => contracts(where())[0].contract, refusal = () => { try { drawnIn(read()); return ''; } catch (e) { return e.code === 'DRAWN_UNKNOWN' ? e.message : String(e); } };
    put('chip', { ...old, drawn });
    store({ ...old, props: { ...chip.props, loading: { type: 'boolean', default: false, only: 'code' } } });
    ok('an official contract that does not say which combinations it draws takes them from Figma\'s reading of the same props, for every reader, and Figma is not behind by them',
      JSON.stringify(read().drawn) === JSON.stringify(drawn) && !drawnIn(read())({ size: 'sm' }) && toCss(read(), 'chip').length > 0 && !behind(where()).length, JSON.stringify(behind(where())));
    store({ ...old, props: { size: { ...chip.props.size, values: ['md', 'lg'] } } });
    ok('…never where the values are not Figma\'s: refused by name, with the command, and the file where that does not settle it', read().drawn === undefined && /^Chip: .*tools\/component-contract\/write\.cjs .*contracts\/a{40}\.json.*tools\/contract-editor\/serve\.mjs/.test(refusal()), refusal());
    store({ ...old, drawn: [{ size: ['sm'] }] });
    ok('…and one that says its own keeps it', JSON.stringify(read().drawn) === '[{"size":["sm"]}]');
    put('chip', chip); store(official); }

  put('badge', { ...chip, component: 'Badge', figma: { name: 'Badge', key: KEY2, id: '2:2' } });
  fs.rmSync(path.join(comps, 'chip'), { recursive: true });
  const kinds = behind(where()).map((d) => `${d.kind}:${d.component}`).sort();
  ok('a component new in Figma, and one Figma no longer has, are each said', kinds.join() === 'gone:Chip,new:Badge');

  // two official contracts Figma no longer has, on a disk that lists its files the other way round
  fs.writeFileSync(o.fileOf('0'.repeat(40)), JSON.stringify({ ...chip, component: 'Avatar', figma: { ...chip.figma, name: 'Avatar', key: '0'.repeat(40) } })); // not-shared: under TOOLKIT_PROJECTS_ROOT, set to a temp folder above
  const gone = () => behind(where()).filter((d) => d.kind === 'gone').map((d) => d.component).join();
  const list = fs.readdirSync, straight = gone();
  fs.readdirSync = (...a) => list(...a).reverse();
  let turned; try { turned = gone(); } finally { fs.readdirSync = list; }
  fs.rmSync(o.fileOf('0'.repeat(40))); // not-shared: under TOOLKIT_PROJECTS_ROOT, set to a temp folder above
  ok('what Figma no longer has is said in one order, whatever order the disk lists the files in', straight === 'Avatar,Chip' && turned === straight);

  const refused = switchTo('acme', 'figma');
  ok('switching back is refused while Figma is behind, naming what would be lost', refused.refused && refused.asks && /Badge/.test(refused.said) && fs.existsSync(o.dir));
  switchTo('acme', 'figma', { confirm: true });
  ok('confirmed, it drops the official files and records Figma as the source', !fs.existsSync(o.dir) && /"source": "figma"/.test(fs.readFileSync(doc, 'utf8')) && officials(where()).source === 'figma');

  // a contract stored by hand is held to its component under the library's token build, as derive holds a reading: a
  // placed instance's fill from another collection the build writes per collection stays its own
  const KEY3 = 'c'.repeat(40), KEY4 = 'd'.repeat(40);
  put('dialog', { contract: 1, component: 'Dialog', figma: { name: 'Dialog', key: KEY3, id: '3:3' }, props: {}, anatomy: { root: { kind: 'container', background: 'surface/overlay', collections: { 'surface/overlay': 'Color' } } }, variants: [] });
  put('host', { contract: 1, component: 'Host', figma: { name: 'Host', key: KEY4, id: '4:4' }, props: {}, anatomy: { root: { kind: 'container' }, dialog: { kind: 'instance', parent: 'root', component: 'Dialog', background: 'surface/overlay', collections: { 'surface/overlay': 'New color' } } }, variants: [] });
  switchTo('acme', 'contract');
  const hostFill = () => contracts(where()).find((x) => x.folder === 'host').contract.anatomy.dialog.background;
  const unbuilt = hostFill();
  const { writeDtcg } = await import('../tokens/from-snapshot.mjs');
  writeDtcg({ collections: { Color: { modes: ['Light'], values: { Light: { 'surface/overlay': '#ffffff' } }, alias: {} }, 'New color': { modes: ['Light'], values: { Light: { 'surface/overlay': '#000000' } }, alias: {} } } },
    createRequire(import.meta.url)('../snapshot/projects.cjs').dtcgOf(where().paths));
  ok('a contract stored by hand holds a placed instance\'s fill from another collection under the library\'s build: kept where it writes the name per collection, the component\'s with none',
    hostFill() === 'surface/overlay' && unbuilt === undefined);

  // what a person typed into a stored reading that no drawing says, on a library whose source is Figma: write.cjs, the
  // check and the brief each read it as theirs
  const { spawnSync } = await import('node:child_process'), { fileURLToPath } = await import('node:url'), { checkSpecs } = createRequire(import.meta.url)('../snapshot/check-specs.cjs');
  const at = path.join(root, 'typed', 'figma-design-system'), dir = path.join(at, 'snapshot', 'components'), cj = path.join(dir, 'chip', 'contract.json');
  fs.mkdirSync(path.join(dir, 'chip'), { recursive: true });
  fs.writeFileSync(path.join(at, 'design-system-context.md'), '# typed\n\n```json snapshot-routing\n' + JSON.stringify({ files: { library: [{ key: 'KEYT', id: 'IDT', roles: ['components', 'tokens'] }] } }) + '\n```\n\n```json audit-settings\n' + JSON.stringify({ libraries: { KEYT: { source: 'figma' } } }) + '\n```\n');
  const layer = (name, more = {}) => ({ name, type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', align: 'MIN/MIN', ...more, children: [{ name: 'Label', type: 'TEXT', text: 'Hi', fill: 'C/text' }] });
  const drawn = (more, states = ['Rest', 'Hover']) => fs.writeFileSync(path.join(dir, 'chip', 'figma.json'), JSON.stringify(createRequire(import.meta.url)('../snapshot/spec.cjs').compact({ name: 'Chip', key: KEY, id: '1:1', props: { State: states }, defaultVariant: 'State=Rest', variants: states.map((s) => layer(`State=${s}`, more)) })));
  const write = () => { const x = spawnSync(process.execPath, [fileURLToPath(new URL('./write.cjs', import.meta.url)), dir], { encoding: 'utf8' }); return { status: x.status, out: x.stdout + x.stderr }; };
  const stored = () => JSON.parse(fs.readFileSync(cj, 'utf8')), stale = () => checkSpecs(dir, { contracts: true }).stale.length;
  drawn({}); write();
  const plainText = fs.readFileSync(cj, 'utf8'), type = (f) => { const c = stored(); f(c); fs.writeFileSync(cj, JSON.stringify(c, null, 2) + '\n'); };
  type((c) => { c.props.state.only = 'figma'; c.props.loading = { type: 'boolean', default: false, only: 'code' }; c.anatomy.root.cursor = 'pointer'; c.anatomy.root.border = { borderStyle: 'dotted' }; c.variants.push({ when: { loading: true }, set: { 'label.opacity': 0.5 } }); });
  const mine = stored(), first = write(), again = write();
  ok('what a person typed into a stored reading is there after write.cjs, twice over, and the check calls it derived', JSON.stringify(createRequire(import.meta.url)('node:util').isDeepStrictEqual(stored(), mine)) === 'true' && first.status === 0 && / 0 written, 1 unchanged/.test(again.out) && stale() === 0);
  drawn({ opacity: 0.4 }); const moved = write();
  ok('…and after the drawing changed too, beside what changed', moved.status === 0 && stored().props.loading.only === 'code' && stored().props.state.only === 'figma' && stored().anatomy.root.cursor === 'pointer' && stored().anatomy.root.border.borderStyle === 'dotted' && stored().anatomy.root.opacity === 0.4 && stored().variants.some((v) => v.when.loading) && stale() === 0, `${moved.out}${fs.readFileSync(cj, 'utf8')}`);
  type((c) => { c.props.state.values.push('press'); });
  ok('a hand edit of what Figma does say is still stale, and derived away', stale() === 1 && write().status === 0 && !stored().props.state.values.includes('press'));
  type((c) => { c.props.gone = { type: 'string', figma: 'Gone', only: 'figma' }; });
  const held = fs.readFileSync(cj, 'utf8'), clash = write();
  ok('one the drawing leaves no place for is refused with its list, the file as it was', clash.status === 1 && /props\.gone\.only: "figma".*no longer has gone/.test(clash.out) && fs.readFileSync(cj, 'utf8') === held);
  fs.writeFileSync(cj, plainText); type((c) => { c.anatomy.root.madeUp = 1; c.anatomy.root.filled = true; });
  const lost = write();
  ok('a field no list names, an older derive\'s or a person\'s, is not kept and is said', /not kept.*\n.*anatomy\.root\.madeUp: 1/.test(lost.out) && stored().anatomy.root.madeUp === undefined);

  // a library on the default, with no folder: switching takes each reading as official and records it
  fs.rmSync(path.join(home, 'contracts'), { recursive: true, force: true });
  setDoc({ name: 'Acme' });
  ok('--switch contract on a default library with no folder writes the official files and records the source',
    !officials(where()).held && /took|takes the contract/.test(switchTo('acme', 'contract').said) && officials(where()).held && /"source": "contract"/.test(fs.readFileSync(doc, 'utf8')));
  // a project with a context document but no components library, and one with no context document: Figma's reading
  const bare = path.join(root, 'bare', 'figma-design-system');
  fs.mkdirSync(bare, { recursive: true });
  fs.writeFileSync(path.join(bare, 'design-system-context.md'), '# bare\n');
  const P = createRequire(import.meta.url)('../snapshot/projects.cjs');
  const { sourceOf } = await import('./official.mjs');
  ok('a project with no components library resolves to Figma, and nothing is behind', sourceOf(P.layout(null, 'bare')) === 'figma' && sourceOf(null) === 'figma' && sourceOf({ label: 'bare' }) === 'figma' && behind(P.layout(null, 'bare')).length === 0);
} finally {
  if (before === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = before;
  fs.rmSync(root, { recursive: true, force: true });
}
console.log(`${n} passed`);
if (process.argv.includes('--count')) console.log(`count official ${n}`);
