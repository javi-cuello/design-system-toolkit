/*
 * The hooks each component of a library sets on what it places (to-code's edgeDemandsOf), kept on disk between runs and
 * asked only of the components that place what is written: the one owner of both, for the command that writes a sheet
 * (to-code.mjs) and the toolkit's own rendering (site.mjs drawnAll). Asked of the whole library, one component's sheet
 * cost 215 s on a library of 381 (2026-12-24, report 091e55a8). Also what a component is drawn from (closureOf) and the
 * hash of the code that draws it (generatorOf), which key what is kept: with what its kind asks of it (to-markup's
 * kindAsks), so an edited knowledge page or Component kinds row is drawn again. Tested by test-edge-store.mjs, test-to-code.mjs
 * and test-eval.mjs.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { edgeDemandsOf, edgeHooks, placesAny, settingsOfContract } from './to-code.mjs';
import { ICONS, ownIconFiles } from './to-markup.mjs';
import { kindAsks } from './to-markup-props.mjs';
import { everyLayer, swapsOf } from './layers.mjs';
import { FOLD } from './fold-states.mjs';
import { importClosure } from '../shared/import-closure.mjs';
const { byComponentName } = createRequire(import.meta.url)('./derive.cjs');

/* The folders of `folders` and every component they place, transitively (`library` by component name, each with its
   folder): what a component's drawing and reading are made from, beside it (drawnAll's key, eval.mjs selfInputs). */
// (placed: an instance's `component`, or a variant's swap of one, `<part>.component` in its set, each with its `key`
// beside it, resolved as the drawing resolves it, derive's byComponentName: by key first, then by name in any case; the
// exact name too, so the closure is never narrower than either)
export function closureOf(library, folders) { return closuresOf(library)(folders); }
// (closureOf over one library asked many times, what each component places found once: `library` left unchanged meanwhile)
export function closuresOf(library) {
  const byFolder = Object.fromEntries(Object.values(library).map((c) => [c.folder, c])), main = byComponentName(Object.values(library));
  const placedAt = new Map(), placed = (f) => {
    if (placedAt.has(f)) return placedAt.get(f);
    const out = new Set(), take = (name, key) => { for (const m of [main(name, key ?? null), library[name]]) if (m && m.folder) out.add(m.folder); };
    JSON.stringify(byFolder[f], function (k, v) {
      // (a contract's own name at its root is itself, not a part it places: read as one, it took the name's other copy)
      if (typeof v === 'string' && k === 'component' && this !== byFolder[f]) take(v, this.key);
      return v;
    });
    for (const x of swapsOf(byFolder[f])) take(x.component, x.key);
    // (and a main a variant places by its key alone, the part's name kept: to-markup's instanceOut draws it there)
    const c = byFolder[f] || {}, all = everyLayer(c);
    for (const v of c.variants || []) for (const [k, key] of Object.entries(v.set || {})) { const id = k.slice(0, -'.key'.length); if (k.endsWith('.key') && typeof key === 'string' && !(`${id}.component` in v.set) && all[id] && all[id].component) take(all[id].component, key); }
    placedAt.set(f, out);
    return out;
  };
  return (folders) => {
    const seen = new Set();
    const visit = (f) => { if (seen.has(f) || !byFolder[f]) return; seen.add(f); for (const g of placed(f)) visit(g); };
    for (const f of folders) visit(f);
    return seen;
  };
}

/* The hash of the code a module runs through, and of the files it reads by a path importClosure does not follow: each data
   file a module of it names from its own folder (`new URL('./x.json', import.meta.url)`: HTML's content index, WAI-ARIA's
   words), found in its text, and the house naming preferences HOUSE is built from (projects.cjs); null where a file of it cannot be read: then nothing is kept or taken. */
export function generatorOf(file) { try {
  const h = createHash('sha1');
  const take = (f, body) => h.update(path.relative(path.dirname(file), f)).update('\0').update(body).update('\0'), code = importClosure([file]), data = new Set([path.join(path.dirname(file), '..', '..', 'standards', 'naming-preferences.json')]);
  for (const f of code) { const body = fs.readFileSync(f); take(f, body); for (const m of String(body).matchAll(/new URL\((['"])(\.{1,2}\/[^'"]+\.json)\1, import\.meta\.url\)/g)) data.add(path.resolve(path.dirname(f), m[2])); }
  for (const f of [...data].filter((x) => !code.includes(x)).sort()) try { take(f, fs.readFileSync(f)); } catch { /* none */ }
  return h.digest('hex');
} catch { return null; } }
// (taken as the module loads, as site.mjs's GENERATOR is, and for its reason)
const DEMANDS = generatorOf(fileURLToPath(import.meta.url));

/* One key of several texts, for what is kept between runs. */
export const sha = (xs) => createHash('sha1').update(xs.join('\0')).digest('hex');
/* Where what is drawn is kept between runs; null, nothing kept, under TOOLKIT_SELF_DRAWN_CACHE=0. */
export const keptDir = () => (process.env.TOOLKIT_SELF_DRAWN_CACHE === '0' ? null : path.join(os.tmpdir(), 'toolkit-self-drawn'));
/* One file kept, whole or not at all; one that cannot be written is worked out again next time. */
export function keep(file, value) {
  const tmp = `${file}.${process.pid}`;
  try { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(tmp, JSON.stringify(value)); fs.renameSync(tmp, file); } catch { try { fs.rmSync(tmp, { force: true }); } catch { /* nothing was written there */ } }
}
const rowsIn = (x) => Array.isArray(x) && x.every((r) => Array.isArray(r) && r.length >= 4 && r.slice(0, 4).every((v) => typeof v === 'string'));

/* The store over one library, left unchanged meanwhile. `settingsOf`, each folder's settings; `sheetSettings`, those a
   component's own sheet is written with where they are not its library's (to-code's command). Gives `keyAt(folder)`, the
   hash of what a component is drawn from; `of(c, mains)`, the hooks it sets, worked out once; `hooks(only)`, the hooks each
   component reads (edgeHooks), asked of the components that place one of `only` at any depth, wherever in the library they
   are (null: of every one). `generator` and `work` are what a test hands in. */
export function edgeStore(library, { settingsOf = null, sheetSettings = null, dir = keptDir(), generator = DEMANDS, work = edgeDemandsOf } = {}) {
  const byFolder = Object.fromEntries(Object.values(library).map((c) => [c.folder, c]));
  // (each folder's part of a key, and each key, worked out once: every placer's key holds its whole closure, and working
  // them out again for each was most of a reading the read cache answered whole, 12 of 15 s, 2026-12-17)
  const once = (f) => { const m = new Map(); return (k) => { if (!m.has(k)) m.set(k, f(k)); return m.get(k); }; };
  // (where no settings are given, the ones each contract carries, as the generators read them (to-code settingsOfContract):
  // a contract's own recorded settings are what its element, checked state and text entry are read from, S2 NG-b)
  const settingsAt = (f) => (settingsOf && settingsOf(f)) ?? settingsOfContract(byFolder[f]);
  // (and the project's own icons as the library takes them, to-markup's ICONS: how they are drawn, which component is
  // which, and the stored files each component draws in place, ownIconFiles)
  const I = library[ICONS], icons = JSON.stringify(I ? { call: I.call, named: [...I.named] } : null);
  // (and what the rest of the library says of a component's instances, which no contract it places holds: the components
  // that share a name or key it places, so which one it is or that it is none (layers.mjs placedOf), and the colours
  // recorded for an icon it holds no contract for (placedGlyphIn))
  const about = new Map(), tell = (k, x) => about.set(k, [...(about.get(k) || []), x]);
  for (const c of Object.values(library)) {
    tell(`name:${String(c.component).toLowerCase()}`, [c.folder, c.component]);
    if (c.figma && c.figma.key) tell(`key:${c.figma.key}`, c.folder);
    for (const g of Array.isArray(c.glyphs) ? c.glyphs : []) if (g && g.key) tell(`glyph:${g.key}`, g);
  }
  const outside = (f) => {
    const asked = new Set();
    JSON.stringify(byFolder[f], (k, v) => { if (typeof v === 'string') { if (/(^|\.)component$/.test(k)) asked.add(`name:${v.toLowerCase()}`); if (/(^|\.)key$/.test(k)) asked.add(`key:${v}`).add(`glyph:${v}`); } return v; });
    return JSON.stringify([...asked].sort().filter((k) => about.has(k)).map((k) => [k, about.get(k)]));
  };
  // (a folder's part by its own hash, so a key hashes each placed contract once, not once per placer; with what a contract
  // carries out of its JSON: the settings it was read under and its fold; and what its kind asks of it, as the markup is
  // written from it, kindAsks: its knowledge page's facts and WAI-ARIA's for the role, one reading for both)
  const closure = once((f) => closures([f])), closures = closuresOf(library);
  const partOf = once((f) => { const c = byFolder[f]; return sha([f, JSON.stringify(c), JSON.stringify(settingsAt(f)), JSON.stringify([c[Symbol.for('toolkit.librarySettings')], c[FOLD]]), JSON.stringify(kindAsks(c)), JSON.stringify(ownIconFiles(c, library)), outside(f)]); });
  const keyAt = once((f) => sha([JSON.stringify(settingsAt(f)), icons, ...[...closure(f)].sort().map((g) => `${g}\0${partOf(g)}`)]));
  const got = new Map();
  const of = (c, mains) => {
    // (one that places nothing sets none, and keeps no file)
    if (!placesAny(c)) return [];
    if (got.has(c.folder)) return got.get(c.folder);
    const own = sheetSettings ? sheetSettings(c) : undefined;
    const file = dir && generator && path.join(dir, `${sha([generator, JSON.stringify(own ?? null), keyAt(c.folder)])}.edge.json`);
    let rows = null;
    if (file) { try { const kept = JSON.parse(fs.readFileSync(file, 'utf8')); if (rowsIn(kept)) rows = kept; } catch { /* not kept yet */ } }
    if (!rows) { rows = work(c, library, settingsOf, own, mains); if (file) keep(file, rows); }
    got.set(c.folder, rows);
    return rows;
  };
  const reaches = (f, only) => !only || [...closure(f)].some((g) => only.has(g));
  return { keyAt, of, hooks: (only = null) => edgeHooks(library, settingsOf, (c, mains) => (placesAny(c) && reaches(c.folder, only) ? of(c, mains) : [])) };
}
