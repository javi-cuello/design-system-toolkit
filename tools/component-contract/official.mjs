#!/usr/bin/env node
/*
 * Which contract is a component's official one. A project's components library takes the contract as its source by
 * default; Figma is the source only where the project's own ruling says so (`"source": "figma"` in the library's audit
 * settings), and then its official contract is the reading of Figma the snapshot writes beside each spec (contract.json).
 * One that takes the contract as its source (the default, or `"source": "contract"`) keeps its official contracts in its
 * home, one file per component named by its Figma component key (contracts/<key>.json), written when it switches and
 * when the contract editor saves one, never by a snapshot; so a component renamed in Figma keeps its contract, and
 * Figma's reading, still written on every snapshot, is compared with it: where they differ, Figma is behind.
 *
 * Every tool that reads a component's contract reads it through `officials(where).of(contract.json's contract)`.
 *
 *   node tools/component-contract/official.mjs --project <label>                     which source, and what Figma is behind on
 *   node tools/component-contract/official.mjs --project <label> --switch contract   the contracts as they are become the official ones
 *   node tools/component-contract/official.mjs --project <label> --switch figma      lists what would be lost; with --confirm, drops the official files
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { libraryOf } from '../parity/project.mjs';

import { realpathSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { same, askedOf, readingOf } from './stated.mjs';
import { drawnKnown } from './layers.mjs';
export { same };

/* A contract's fingerprint: a reading taken of another contract than today's is stale (eval.mjs). */
export const hashOf = (contract) => createHash('sha1').update(JSON.stringify(contract)).digest('hex').slice(0, 12);
const require = createRequire(import.meta.url);
const projects = require('../snapshot/projects.cjs');

export const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));

/* The project's components library's source, read from the context document `where` names (a worktree's own, where
   its home is in the repo): 'figma' where the library's audit settings say so (the project's own ruling), else
   'contract'. With no context document or no components library there is nothing to hold a setting or a contract:
   Figma's reading is then the only contract there is. */
export function sourceOf(where) {
  if (!where || !where.label || !where.doc) return 'figma';
  const { libKey } = libraryOf(where.label);
  const lib = libKey && projects.auditContext(where.doc).libraries[libKey];
  if (!lib) return 'figma';
  return projects.sourceIn(lib);
}

/* A checkout's own project, for its official contracts: the checkout's home where the home is in the repo, so a
   worktree or an eval's copy reads its own; else the registered home. Null for a repo no project names. */
export function homeIn(repo) {
  const at = projects.locate(repo);
  const home = at.error ? null : projects.layout(null, at.project);
  if (!home || home.error) return null;
  const own = path.join(repo, path.basename(home.projectDir));
  return fs.existsSync(path.join(own, 'design-system-context.md'))
    ? { label: at.project, projectDir: own, doc: path.join(own, 'design-system-context.md') }
    : { label: at.project, projectDir: home.projectDir, doc: home.doc };
}

/* An official contract with the combinations it draws. One of over 4,096 stored before a contract said them (`invalid: null`,
   no `drawn`) is never derived again, so it takes them from Figma's reading of the component, a canvas fact, where the props
   Figma draws by are the same and their values too. Where they are not, it is left unsaid, and refused by name where it is
   asked (layers.mjs drawnIn). */
const withDrawn = (o, reading) => {
  const axes = (c) => Object.fromEntries(Object.entries(c.props || {}).filter(([, p]) => p && p.only !== 'code' && (p.type === 'enum' || p.type === 'boolean')).map(([k, p]) => [k, p.type === 'boolean' ? 'boolean' : [...(p.values || [])].sort()]));
  return !drawnKnown(o) && Array.isArray(reading.drawn) && same(axes(o), axes(reading)) ? { ...o, drawn: reading.drawn } : o;
};
/* `where` is the project's layout (projects.cjs). `of(c)` is the official contract of the component Figma's reading `c`
   is of: its file where the project takes the contract as its source and has one, else `c` itself. */
export function officials(where) {
  const source = sourceOf(where);
  const dir = where && where.projectDir ? path.join(where.projectDir, 'contracts') : null;
  // the contract holds as the source only where its files can be: with no contracts folder (not yet taken, or nowhere
  // to put one) every reader below behaves as the Figma source does, so what is generated does not change
  const held = !!(dir && fs.existsSync(dir));
  const active = source === 'contract' && held;
  // the one way a key names a file: Figma's hex key, nothing a path could be made of
  const fileOf = (key) => (dir && key && /^[0-9a-f]{20,64}$/.test(key) ? path.join(dir, `${key}.json`) : null);
  const of = (c) => {
    if (!active || !c) return c;
    const f = fileOf(c.figma && c.figma.key);
    return f && fs.existsSync(f) ? withDrawn(readJson(f), c) : c;
  };
  // every official contract, by its key
  const all = () => (active ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => readJson(path.join(dir, f))) : []);
  // an official contract stored by hand (source: contract) is read in the one spelling every reader writes (derive's normalForm)
  const spelt = (o) => (o && active ? inOneSpelling(o) : o);
  // (and read under its library's settings, by the folder the store holds it in: projects.cjs recordSettings, which
  // to-code's entryOf, controlOf and controlsOf read back; once, here, for every loader)
  const P = createRequire(import.meta.url)('../snapshot/projects.cjs');
  const settingsOf = where && where.paths && where.paths.components ? P.librarySettingsFor(where.paths.components) : null;
  const recorded = (o, folder) => (o && folder && settingsOf ? P.recordSettings(o, settingsOf(folder)) : o);
  return { source, held, dir, fileOf, of: (c, folder = null) => { const o = spelt(of(c)); return recorded(o && c && o !== c ? { ...o, figma: c.figma } : o, folder); }, all };
}

/* Figma's readings, one per component folder that has one. */
export function readings(where) {
  const dir = where.paths && where.paths.components;
  if (!dir || !fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).sort().map((folder) => ({ folder, file: path.join(dir, folder, 'contract.json') })).filter((x) => fs.existsSync(x.file)).map((x) => ({ folder: x.folder, contract: readJson(x.file) }));
}

/* Every component's official contract, by its folder: what the tools that read a whole library read. */
/* A contract with its anatomy, each variant's added layers and each stroke a variant sets in derive's one spelling. */
export function inOneSpelling(c) {
  const { normalForm } = createRequire(import.meta.url)('./derive.cjs');
  const copy = JSON.parse(JSON.stringify(c));
  // (a part a variant sizes, strokes or shadows keeps its corners in the base and the add it is drawn from: derive's
  // normalForm sees only one form at a time here)
  const sized = new Set((copy.variants || []).flatMap((v) => Object.keys(v.set || {}).map((k) => /^(.+)\.(width|height|border|shadow)$/.exec(k)).filter(Boolean).map((m) => m[1])));
  normalForm(copy.anatomy || {}, sized);
  for (const v of copy.variants || []) {
    if (v.add) normalForm(v.add, sized);
    for (const [k, val] of Object.entries(v.set || {})) if (k.endsWith('.border') && val && typeof val === 'object') v.set[k] = normalForm({ x: { border: val } }).x.border ?? null;
  }
  return copy;
}

export function contracts(where) {
  const { of, source, held } = officials(where);
  const out = readings(where).map((r) => ({ folder: r.folder, contract: of(r.contract, r.folder) }));
  // a contract stored by hand is held to the rest as derive holds a reading: a placed instance's own styling is its component's
  if (source === 'contract' && held) {
    const { ownStyling, byComponentName } = createRequire(import.meta.url)('./derive.cjs');
    // (under the library's token build, as derive holds a reading: the settings each was read under, byComponentName's)
    const mainOf = byComponentName(out.map((x) => x.contract));
    // a base instance a variant sets anything on (its props, a radius) is left whole: held to its component at the base's
    // props alone, a value equal there and not under the variant's would be lost (derive cuts per combination instead)
    for (const x of out) {
      if (!x.contract) continue;
      const touched = new Set((x.contract.variants || []).flatMap((v) => Object.keys(v.set || {}).map((k) => k.slice(0, k.lastIndexOf('.')))));
      ownStyling(Object.fromEntries(Object.entries(x.contract.anatomy || {}).filter(([id]) => !touched.has(id))), mainOf);
      for (const v of x.contract.variants || []) if (v.add) ownStyling(Object.fromEntries(Object.entries(v.add).filter(([id]) => !touched.has(id))), mainOf);
    }
  }
  return out;
}

/* What a library on the contract by default, with no official contracts taken yet, is told once, in place of a brief
   for each component. */
export const PENDING = "No official contracts yet; Figma's reading is used. Run official.mjs --switch contract to take them, or set source figma.";

/* Where Figma is behind the official contracts: a component whose reading differs (`changed`), one Figma has that has no
   official contract yet (`new`), one with an official contract Figma no longer has (`gone`). Empty in figma mode, and where no official contracts are taken yet (PENDING).
   What only the contract says is no difference (stated.mjs): `asked` is the official contract as Figma could say it, which
   the brief is made from. `whole` counts those too: what dropping the official contracts would lose. */
export function behind(where, { whole = false } = {}) {
  const o = officials(where);
  if (o.source !== 'contract' || !o.held) return [];
  const read = readings(where);
  const byKey = new Map(read.map((r) => [r.contract.figma && r.contract.figma.key, r]));
  const out = [];
  for (const r of read) {
    const f = o.fileOf(r.contract.figma && r.contract.figma.key);
    if (!f || !fs.existsSync(f)) { out.push({ kind: 'new', component: r.contract.component, folder: r.folder, figma: r.contract, official: null }); continue; }
    // in the one spelling, as Figma's reading is: a spelling is no change to ask a designer for
    const official = inOneSpelling(withDrawn(readJson(f), r.contract));
    // where Figma keeps the component (its node, its name there) is Figma's to say, not a difference
    const bare = (c) => ({ ...c, figma: { ...c.figma, id: null, name: null } });
    // (what a person typed into the stored reading is none of Figma's)
    const figma = readingOf(r.contract), asked = whole ? official : askedOf(official, figma);
    if (!same(bare(asked), bare(figma))) out.push({ kind: 'changed', component: official.component, folder: r.folder, figma, official, asked });
  }
  for (const official of o.all()) if (!byKey.has(official.figma && official.figma.key)) out.push({ kind: 'gone', component: official.component, folder: null, figma: null, official });
  return out;
}

/* Each value that differs between two contracts, by its path: `props.size.default`, `anatomy.content/label.color`. */
export function differences(official, figma) {
  const out = [];
  const walk = (a, b, at) => {
    if (same(a, b)) return;
    const objs = a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b);
    if (!objs) { out.push({ at: at.join('.'), official: a, figma: b }); return; }
    for (const k of [...new Set([...Object.keys(a), ...Object.keys(b)])]) walk(a[k], b[k], [...at, k]);
  };
  walk(official, figma, []);
  return out;
}

/* What the library's designer is asked to change in Figma, said as the code brief is: one line a difference. */
export function figmaBrief(d) {
  const say = (v) => (v === undefined ? 'nothing' : typeof v === 'string' ? v : JSON.stringify(v));
  if (d.kind === 'new') return `${d.component}: in Figma, not in the official contracts. Take it as official in the contract editor, or remove it from the library.`;
  if (d.kind === 'gone') return `${d.component}: in the official contracts, no longer in the library. Draw it (the contract editor's Push to Figma), or drop its official contract.`;
  const lines = differences(d.asked || d.official, d.figma).filter((x) => x.at !== 'figma.id' && x.at !== 'figma.name');
  return [`${d.component} in Figma, to match the official contract:`, ...lines.map((x) => `- ${x.at}: ${say(x.official)} (Figma has ${say(x.figma)})`)].join('\n');
}

/* The library's audit settings with `source` set, written back into the context document: stated either way, since an
   absent setting now means the contract and Figma's is the project's ruling to record. */
const setSource = (where, libKey, source) => projects.setLibrary(where.doc, libKey, (lib) => { lib.source = source; });

/* The source the library's settings state, '' where they state none (the default, the contract, then holds). */
const lib = (where) => { const { libKey } = libraryOf(where.label); const l = libKey && projects.auditContext(where.doc).libraries[libKey]; return (l && l.source) || ''; };

/* Into contract mode: each component's contract as it is becomes its official file, and the setting says so. Back to
   figma mode: refused while a contract says anything Figma's reading does not, unless confirmed, since the official files are then dropped
   (`asks`: this refusal alone is lifted by confirming, the guard's never). */
export function switchTo(label, to, { confirm = false } = {}) {
  const where = projects.layout(null, label);
  if (where.error) throw new Error(where.error);
  const { libKey } = libraryOf(label);
  if (!libKey) throw new Error(`${label} has no components library`);
  const o = officials(where);
  // (a toolkit branch writes no real project's contracts or context document: shared/trial.cjs)
  const guard = () => require('../shared/trial.cjs').projectWriteRefusal(where);
  if (to === 'contract') {
    if (o.held && lib(where) === 'contract') return { said: `${label} already takes the contract as its source.` };
    { const no = guard(); if (no) return { refused: true, said: no }; }
    fs.mkdirSync(o.dir, { recursive: true });
    let n = 0;
    for (const r of readings(where)) {
      const f = o.fileOf(r.contract.figma && r.contract.figma.key);
      if (!f) continue;
      fs.writeFileSync(f, JSON.stringify(r.contract, null, 2) + '\n');
      n++;
    }
    setSource(where, libKey, 'contract');
    return { said: `${label} takes the contract as its source: ${n} official contracts in ${o.dir}.` };
  }
  if (to !== 'figma') throw new Error(`--switch figma or --switch contract, not ${to}`);
  if (o.source !== 'contract') return { said: `${label} already takes Figma as its source.` };
  const lost = o.held ? behind(where, { whole: true }) : [];
  if (!lost.length || confirm) { const no = guard(); if (no) return { refused: true, said: no }; }
  if (lost.length && !confirm) return { refused: true, asks: true, said: `Figma's reading differs on ${lost.length} component(s); switching back drops the official contracts, and with them:\n${lost.map(figmaBrief).join('\n')}\nRun again with --confirm to switch anyway.` };
  fs.rmSync(o.dir, { recursive: true, force: true });
  setSource(where, libKey, 'figma');
  return { said: `${label} takes Figma as its source again${lost.length ? `; ${lost.length} difference(s) dropped` : ''}.` };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return realpathSync(process.argv[1]); } catch { return null; } })()) {
  const argv = process.argv.slice(2);
  const flag = (n) => { const i = argv.indexOf(n); return i < 0 ? null : argv[i + 1]; };
  const label = flag('--project');
  if (!label) { console.error('official: --project <label>'); process.exit(2); }
  try {
    if (flag('--switch')) {
      // a switch writes the project's official contracts and its context document: refused from a toolkit branch (shared/trial.cjs)
      require('../shared/trial.cjs').refuseLabelWrite(label);
      const r = switchTo(label, flag('--switch'), { confirm: argv.includes('--confirm') });
      console.log(r.said);
      process.exit(r.refused ? 1 : 0);
    }
    const where = projects.layout(null, label);
    if (where.error) throw new Error(where.error);
    const o = officials(where);
    const list = behind(where);
    console.log(`${label}: ${o.source === 'contract' ? `the contract is the source (${o.dir})` : 'Figma is the source'}`);
    if (o.source === 'contract' && !o.held) console.log(PENDING);
    for (const d of list) console.log(figmaBrief(d));
    if (o.held && !list.length) console.log('Figma matches every official contract.');
  } catch (e) { console.error(`official: ${e.message}`); process.exit(2); }
}
