/*
 * The toolkit's own rendering of a library, with no project code: each component's web component (to-markup's
 * toElement, through the one DOM helper), its sheet (to-code's toCss) and the tokens as custom properties, on one
 * static page that exposes each component's render function as window.R[<folder>]. test-to-markup renders the sample
 * library through it; from-code reads a project's library through it (--self), so what differs there is the
 * toolkit's own translation loss, apart from the project's code.
 *
 *   const s = await serveSite(siteFiles(library, { tokensCss }));   // s.url, s.close()
 *
 * `library` is { <component>: contract with its folder }, as to-markup takes it; `tokensCss` the custom properties
 * (the project's generated _tokens.scss, which is plain CSS, or a :root block built from a sample).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { toElement, toParity, DOM, ICONS, ownIconFiles } from './to-markup.mjs';
import { sheetAndGaps, missingSaid, BASE, edgeDemandsOf, edgeHooks, placesAny, settingsOfContract } from './to-code.mjs';
import { everyLayer, swapsOf } from './layers.mjs';
import { importClosure } from '../shared/import-closure.mjs';
import { createRequire } from 'node:module';
const { byComponentName } = createRequire(import.meta.url)('./derive.cjs');

export const ELEMENT = { kind: 'element', prefix: 'ds-' };

/* What the self leg draws of one component: its markup, its sheet and its parity mapping, under its library's settings
   (`settings`, the house's where none). The one source: the site's files are written from it (siteFiles), the self
   source maps from it (from-code), and the inputs hash is taken of it (eval.mjs selfInputs), so a reading's hash moves
   with what is written. Tested by test-eval.mjs. */
export function selfDrawn(c, { library, settings, naming = ELEMENT, said = new Set(), settingsOf = null }) {
  const { drawn, lines } = drawing(c, { library, settings, naming, settingsOf });
  say(lines, said);
  return drawn;
}
// (a token it could not name, said on stderr as to-code says it, once a build however often it draws it (`said`, one
// per drawnAll: a module-wide set kept a second build in one process silent), a drawing from the cache too, and in the
// sheet's header)
const say = (lines, said) => { for (const line of lines) if (!said.has(line)) { said.add(line); console.error(`site: ${line}`); } };
function drawing(c, { library, settings, naming, settingsOf = null, hooks = null }) {
  const mapping = selfMapping(c, { library, settings, naming });
  // (and each part's selector by id, which the mapping does not write: what a holder's reading finds it by, so in the hash)
  // (the hooks its parts read, which the components placing it set: to-code's edgeHooks, `hooks` where drawnAll has them)
  const { css: sheet, missing } = sheetAndGaps(c, c.folder, { naming, settings, library, settingsOf, ...(hooks && { hooks }) });
  return { drawn: { markup: toElement(c, c.folder, { naming, library, settings, settingsOf }), sheet, mapping, parts: mapping.byId }, lines: missingSaid(c.component, missing) };
}

/* Its parity mapping alone, for a reader that needs no more (from-code's self source): selfDrawn's. */
export function selfMapping(c, { library, settings, naming = ELEMENT }) {
  return toParity(c, c.folder, { naming, library, framework: 'web-components', settings });
}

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

/* selfDrawn for every component of the library, by folder, each kept on disk between runs under the hash of what it is
   drawn from: the generator's code (site.mjs's import closure, and the house naming preferences), its settings and naming, and the contracts of it and
   every component it places (closureOf; checked on all three outside libraries, 2026-11-21: drawing a component from
   that closure alone writes the same as from the whole library). Every self reading drew the whole library, about three
   quarters of each (150 of 206 s, a library's reading, 2026-11-21). `dir` null, or TOOLKIT_SELF_DRAWN_CACHE=0, draws
   every one; a file that cannot be read or written is drawn. */
export const DRAWN_CACHE = path.join(os.tmpdir(), 'toolkit-self-drawn');
// (taken as the module loads, beside the code it hashes: taken later, a run waiting on the measuring lock while the files
// were edited kept its old drawings under the new code's hash, and every later run drew them from the cache)
// (null where a file of it cannot be read: then nothing is kept or taken from the cache, every component drawn)
export const GENERATOR = (() => { try {
  const here = fileURLToPath(import.meta.url), h = createHash('sha1');
  for (const f of importClosure([here])) h.update(path.relative(path.dirname(here), f)).update('\0').update(fs.readFileSync(f)).update('\0');
  // and the house naming preferences HOUSE is built from, read by a path importClosure does not follow (projects.cjs)
  try { h.update(fs.readFileSync(path.join(path.dirname(here), '..', '..', 'standards', 'naming-preferences.json'))); } catch { /* none */ }
  return h.digest('hex');
} catch { return null; } })();
export function drawnAll(library, { settingsOf = () => undefined, naming = ELEMENT, only = null, dir = process.env.TOOLKIT_SELF_DRAWN_CACHE === '0' ? null : DRAWN_CACHE } = {}) {
  const byFolder = Object.fromEntries(Object.values(library).map((c) => [c.folder, c]));
  const out = {}, said = new Set();
  // what each component is drawn from: the generator, its settings and naming, and the closure it places (closureOf)
  // (where no settings are given, the ones each contract carries, as the generators read them (to-code settingsOfContract):
  // a contract's own recorded settings are what its element, checked state and text entry are read from, S2 NG-b)
  const settingsAt = (f) => settingsOf(f) ?? settingsOfContract(byFolder[f]);
  // (and the project's own icons as the library takes them, to-markup's ICONS: how they are drawn, which component is
  // which, and the stored files each component draws in place, ownIconFiles)
  const I = library[ICONS], icons = JSON.stringify(I ? { call: I.call, named: [...I.named] } : null), filesOf = new Map();
  const iconFiles = (f) => { if (!filesOf.has(f)) filesOf.set(f, JSON.stringify(ownIconFiles(byFolder[f], library))); return filesOf.get(f); };
  // (each folder's part of a key, and each key, worked out once a call: every placer's key holds its whole closure, and
  // working them out again for each was most of a reading the read cache answered whole, 12 of 15 s, 2026-12-17)
  const once = (f) => { const m = new Map(); return (k) => { if (!m.has(k)) m.set(k, f(k)); return m.get(k); }; };
  // (a folder's part by its own hash, so a key hashes each placed contract once, not once per placer)
  const closure = closuresOf(library), partOf = once((f) => createHash('sha1').update(`${f}\0${JSON.stringify(byFolder[f])}\0${JSON.stringify(settingsAt(f))}\0${iconFiles(f)}`).digest('hex'));
  const keyAt = once((folder) => createHash('sha1').update([GENERATOR, JSON.stringify(settingsAt(folder)), JSON.stringify(naming), icons, ...[...closure([folder])].sort().map((f) => `${f}\0${partOf(f)}`)].join('\0')).digest('hex'));
  const keyOf = (c) => keyAt(c.folder);
  // the hooks each component sets on what it places (to-code's edgeDemandsOf), kept beside the drawings under the same
  // key, so a placed component's sheet reads the hooks the whole library sets, without drawing every placer again
  // (`only`: a component that places none of them, at any depth, sets no hook they read, so it is not asked; every one
  // that does is, wherever in the library it is: a placed component's sheet reads the hooks all its placers set)
  const reaches = (f) => !only || [...closure([f])].some((g) => only.has(g));
  const demands = (c, mains) => {
    // (one that places nothing sets none, and keeps no file)
    if (!placesAny(c) || !reaches(c.folder)) return [];
    const file = dir && GENERATOR && path.join(dir, `${keyOf(c)}.edge.json`);
    if (file) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* not kept yet */ } }
    const got = edgeDemandsOf(c, library, settingsOf, undefined, mains);
    if (file) { try { fs.mkdirSync(dir, { recursive: true }); const tmp = `${file}.${process.pid}`; fs.writeFileSync(tmp, JSON.stringify(got)); fs.renameSync(tmp, file); } catch { /* found again next time */ } }
    return got;
  };
  const hooks = edgeHooks(library, settingsOf, demands);
  // (`only`: the folders drawn, each still against the whole library, as a placed name resolves in it)
  for (const c of Object.values(library).filter((x) => !only || only.has(x.folder))) {
    const settings = settingsOf(c.folder), own = hooks.get(c.folder) || [];
    // (and the hooks it reads, which the library's placers set)
    const key = () => createHash('sha1').update([keyOf(c), JSON.stringify(own)].join('\0')).digest('hex');
    const file = dir && GENERATOR && path.join(dir, `${key()}.json`);
    // (kept with the lines it says, so a drawing from the cache says them as a fresh one does; a file without them, kept
    // before, is drawn again)
    if (file) { try { const kept = JSON.parse(fs.readFileSync(file, 'utf8')); if (kept.drawn && Array.isArray(kept.lines)) { out[c.folder] = kept.drawn; say(kept.lines, said); continue; } } catch { /* not kept yet */ } }
    const { drawn, lines } = drawing(c, { library, settings, naming, settingsOf, hooks: own });
    out[c.folder] = drawn; say(lines, said);
    if (file) { try { fs.mkdirSync(dir, { recursive: true }); const tmp = `${file}.${process.pid}`; fs.writeFileSync(tmp, JSON.stringify({ drawn, lines })); fs.renameSync(tmp, file); } catch { /* drawn again next time */ } }
  }
  return out;
}

/* The site's files, by path: { 'index.html', 'all.css', 'components/dom.js', 'components/<folder>/<folder>.js' }.
   Each component written under its library's settings (`settingsOf`, by folder: its state names), the house's where none. */
export function siteFiles(library, { tokensCss = '', stylesheets = [], naming = ELEMENT, settingsOf = () => undefined, only = null, faces = { css: '', files: {} }, drawn = drawnAll(library, { settingsOf, naming, only }) } = {}) {
  const files = { 'components/dom.js': DOM, ...faces.files };
  // the base the sheets assume first (to-code's BASE), then the tokens and each component's sheet; the tokens in a layer
  // of their own under the rest (code-standard rule 4), so a component's rule that re-declares a mode's tokens (a
  // pointer state's, to-code's pointerModesOf) wins over the mode's attribute, as it does in a layered project
  let css = `${BASE}${faces.css}${tokensCss ? `@layer tokens {\n${tokensCss}\n}\n` : ''}\n`;
  // each component's render function, by the name its file exports (to-markup's to say, not this file's to guess)
  const fn = {};
  // each drawn with the components it places as the project's build gives them (to-code's main), so a rule reaching inside one is written
  // (`only`: the folders served, each drawn against the whole library: drawn against the served few alone, a name two
  // contracts share resolves where the library leaves it unresolved, derive's byComponentName)
  // (`drawn`: drawnAll's of the same, where the caller has it)
  for (const c of Object.values(library).filter((x) => !only || only.has(x.folder))) {
    const { markup: js, sheet } = drawn[c.folder];
    files[`components/${c.folder}/${c.folder}.js`] = js;
    fn[c.folder] = (/export function (\w+)\(/.exec(js) || [])[1];
    if (!fn[c.folder]) throw new Error(`${c.component}: to-markup's file exports no render function`);
    css += sheet;
  }
  files['all.css'] = css;
  const imports = Object.entries(fn).map(([f, n], i) => `import { ${n} as C${i} } from './components/${f}/${f}.js';`).join('');
  files['index.html'] = `<!doctype html><html><head><meta charset="utf-8">${stylesheets.map((h) => `<link rel="stylesheet" href="${h}">`).join('')}<link rel="stylesheet" href="all.css"></head><body><main id="stage"></main><script type="module">${imports} window.R = { ${Object.keys(fn).map((f, i) => `${JSON.stringify(f)}: C${i}`).join(', ')} }; window.ready = true;</script></body></html>`;
  return files;
}

/* The custom property declarations in a sheet (tools/tokens/sheet.cjs, its owner): re-exported for the readers here. */
export const { customProperties } = createRequire(import.meta.url)('../tokens/sheet.cjs');

/* `tokensCss` keeping only the custom properties `from` (the sheets and markup served beside it) reaches through
   var(), and those their own values reach, at any depth; every other statement is kept as written. A name met in a
   comment or a string is kept too: more than needed, never less. Tested by test-from-code.mjs. */
export function reachedTokens(tokensCss, from) {
  const decls = customProperties(tokensCss), valueOf = new Map();
  for (const d of decls) valueOf.set(d.name, `${valueOf.get(d.name) || ''} ${d.value}`);
  const refs = (s) => [...s.matchAll(/var\(\s*(--(?:[\w-]|\\[\s\S]|[^\x00-\x7f])+)/g)].map((m) => m[1]);
  // (and whatever the sheet itself names outside the declarations found: a property of its own, `font: var(--x)`, or a
  // declaration the scanner did not take, so its var()s are followed even then)
  let rest = '', from0 = 0;
  for (const d of decls) { rest += tokensCss.slice(from0, d.start); from0 = d.end; }
  const keep = new Set(), todo = [...refs(from), ...refs(rest + tokensCss.slice(from0))];
  while (todo.length) { const v = todo.pop(); if (keep.has(v)) continue; keep.add(v); todo.push(...refs(valueOf.get(v) || '')); }
  let out = '', at = 0;
  for (const d of decls) if (!keep.has(d.name)) { out += tokensCss.slice(at, d.start); at = d.end; }
  return out + tokensCss.slice(at);
}

/* The self reading's page for one component (from-code --self): only it and the components it places (closureOf),
   with only the tokens their sheets and markup reach (reachedTokens). Every matched-styles answer matches the page's
   whole sheet and carries the whole tokens rule it inherits, so the whole library's page made each about ten times
   slower than this one (2026-11-22); the reading is the same, as nothing outside the closure styles the component.
   Tested by test-from-code.mjs. */
export function selfSiteFiles(library, folder, options) { return selfSite(library, folder, options).files; }
/* The same, with the drawings it is written from beside it (drawnAll's), drawn once for the tokens, the page and whoever
   asks whose sheet a rule stands in (from-code's sheetOwner). */
export function selfSite(library, folder, { tokensCss = '', settingsOf = () => undefined, faces } = {}) {
  const only = closureOf(library, [folder]), drawn = drawnAll(library, { settingsOf, only });
  const bare = siteFiles(library, { settingsOf, only, drawn });
  return { files: siteFiles(library, { tokensCss: reachedTokens(tokensCss, Object.values(bare).join('\n')), settingsOf, only, faces, drawn }), drawn };
}
