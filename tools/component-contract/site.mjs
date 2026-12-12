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
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import zlib from 'node:zlib';
import { fontsAnswered } from '../parity/hosts.mjs';
import { fileURLToPath } from 'node:url';
import { toElement, toParity, DOM } from './to-markup.mjs';
import { sheetAndGaps, missingSaid, BASE, edgeDemandsOf, edgeHooks, placesAny, settingsOfContract } from './to-code.mjs';
import { swapsOf } from './layers.mjs';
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
export function closureOf(library, folders) {
  const byFolder = Object.fromEntries(Object.values(library).map((c) => [c.folder, c])), main = byComponentName(Object.values(library));
  const placed = (c) => {
    const out = new Set(), take = (name, key) => { for (const m of [main(name, key ?? null), library[name]]) if (m && m.folder) out.add(m.folder); };
    JSON.stringify(c, function (k, v) {
      if (typeof v === 'string' && k === 'component') take(v, this.key);
      return v;
    });
    for (const x of swapsOf(c)) take(x.component, x.key);
    return out;
  };
  const seen = new Set();
  const visit = (f) => { if (seen.has(f) || !byFolder[f]) return; seen.add(f); for (const g of placed(byFolder[f])) visit(g); };
  for (const f of folders) visit(f);
  return seen;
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
  const keyOf = (c) => createHash('sha1').update([GENERATOR, JSON.stringify(settingsAt(c.folder)), JSON.stringify(naming), ...[...closureOf(library, [c.folder])].sort().map((f) => `${f}\0${JSON.stringify(byFolder[f])}\0${JSON.stringify(settingsAt(f))}`)].join('\0')).digest('hex');
  // the hooks each component sets on what it places (to-code's edgeDemandsOf), kept beside the drawings under the same
  // key, so a placed component's sheet reads the hooks the whole library sets, without drawing every placer again
  const demands = (c) => {
    // (one that places nothing sets none, and keeps no file)
    if (!placesAny(c)) return [];
    const file = dir && GENERATOR && path.join(dir, `${keyOf(c)}.edge.json`);
    if (file) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* not kept yet */ } }
    const got = edgeDemandsOf(c, library, settingsOf);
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
export function siteFiles(library, { tokensCss = '', stylesheets = [], naming = ELEMENT, settingsOf = () => undefined, only = null, faces = { css: '', files: {} } } = {}) {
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
  const drawn = drawnAll(library, { settingsOf, naming, only });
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
export function selfSiteFiles(library, folder, { tokensCss = '', settingsOf = () => undefined, faces } = {}) {
  const only = closureOf(library, [folder]);
  const bare = siteFiles(library, { settingsOf, only });
  return siteFiles(library, { tokensCss: reachedTokens(tokensCss, Object.values(bare).join('\n')), settingsOf, only, faces });
}

/* A sheet's text with its comments taken out (a space each), a Sass line comment too where `sass`, in one pass that steps
   over strings and url()s, so a comment's marks inside one are kept. */
export function withoutComments(text, sass = false) {
  return text.replace(new RegExp(String.raw`"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|url\(\s*(?:"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[^)]*)\s*\)|\/\*[\s\S]*?\*\/${sass ? '|\\/\\/[^\\n]*' : ''}`, 'gi'), (m) => (m.startsWith('/*') ? ' ' : m.startsWith('//') ? '' : m));
}
/* The project's own faces, served to the page from the project and never from the machine (code-standard 35): every
   @font-face rule in its stylesheets (snapshot.config.json's paths.stylesheets, where the docs site takes them too),
   each url() read from where the browser resolves it, beside the stylesheet that is served: a plain CSS sheet is served
   as itself; a Sass sheet (often a partial in a folder of its own) is compiled into `served`, and Sass leaves a url() as
   written, so it resolves against that sheet, never the partial. A root-relative url() is read from `publicDir`
   (paths.public). Each file is served under fonts/ by its content's hash; an indented-syntax (.sass) rule is read as the
   braces one. Refused, by sheet and rule: a local() source (a face of this machine's under that name), a rule with no
   url() source, a remote source, a file outside the project (`root`) or not there, Sass inside a rule, a Sass sheet's
   relative url() with no served sheet known, an @font-face not taken apart, and a sheet with no rule of its own that
   imports another (not followed). Returns { css, files }, siteFiles' `faces`. Tested by test-faces.mjs. */
export function projectFaces(stylesheets = [], { root = null, publicDir = null, served = null } = {}) {
  const files = {};
  let css = '';
  for (const sheet of stylesheets) {
    const sass = /\.s[ac]ss$/i.test(sheet);
    const indented = /\.sass$/i.test(sheet), raw = fs.readFileSync(sheet, 'utf8');
    const text = indentedFaces(withoutComments(indented ? indentedComments(raw) : raw, sass), indented);
    const rules = [...text.matchAll(/@font-face\s*\{[^}]*\}/g)].map(([r]) => r);
    if (rules.length < (text.match(/@font-face\b/g) || []).length) throw new Error(`${sheet}: an @font-face not written as one plain block, so not read: write each as @font-face { … } (in .sass, its declarations indented under it)`);
    if (!rules.length && /@(import|use|forward)\b/.test(text)) throw new Error(`${sheet}: holds no @font-face of its own and imports another sheet, which is not followed: list the sheet that holds the faces in paths.stylesheets`);
    // (a relative url() resolves beside the sheet the browser loads)
    const from = sass ? served && path.dirname(served) : path.dirname(sheet);
    for (const rule of rules) {
      const no = (why) => { throw new Error(`${sheet}: an @font-face ${why}: ${rule.replace(/\s+/g, ' ')}`); };
      if (/\blocal\s*\(/i.test(rule)) no('with a local() source draws whatever this machine installed under that name; serve the file by url() alone');
      if (/#\{|\$[\w-]/.test(rule)) no('written with Sass cannot be served as written; write it as plain CSS');
      if (!/\bsrc\s*:[^;}]*\burl\(/i.test(rule)) no('has no url() source, so no file of the project\'s draws it');
      css += `${rule.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (_, __, u) => {
        if (/^data:/i.test(u)) return `url("${u}")`;
        if (/^([a-z][\w+.-]*:|\/\/)/i.test(u)) no(`names ${u}, which is not the project's to serve`);
        const at = decodeURIComponent(u.split(/[?#]/)[0]);
        if (at.startsWith('/') && !publicDir) no(`names ${u}, a path from the site's root, and the project states no paths.public to find it in`);
        if (!at.startsWith('/') && !from) no(`names ${u}, which resolves against the stylesheet this Sass is compiled into, and the project states none: name it in snapshot.config.json's styles.compiled`);
        const file = at.startsWith('/') ? path.join(publicDir, at) : path.resolve(from, at);
        const rel = root && path.relative(root, file);
        if (root && (rel.startsWith('..') || path.isAbsolute(rel))) no(`names ${u}, which is outside the project (${file})`);
        let bytes; try { bytes = fs.readFileSync(file); } catch { no(`names ${u}, which is not at ${file}${sass ? ` (beside ${served}, the stylesheet it is compiled into)` : ''}`); }
        const name = `fonts/${createHash('sha1').update(bytes).digest('hex').slice(0, 16)}${path.extname(file).toLowerCase()}`;
        files[name] = bytes;
        return `url("${name}")`;
      })}\n`;
    }
  }
  return { css, files };
}
/* An indented-syntax sheet with its comments that start a line taken out: a `//` or a `/*` (closed or not) and every
   line indented under it, as Sass reads them; each kept as an empty line. */
function indentedComments(text) {
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const m = /^([ \t]*)\/[/*]/.exec(lines[i]);
    if (!m) continue;
    lines[i] = '';
    while (i + 1 < lines.length && (!lines[i + 1].trim() || /^[ \t]*/.exec(lines[i + 1])[0].length > m[1].length)) lines[++i] = '';
  }
  return lines.join('\n');
}
/* An indented-syntax sheet's @font-face blocks (the at-rule on a line of its own, its declarations indented under it)
   written as braces ones, so one reader takes both syntaxes; the rest of the sheet is kept as it is. */
function indentedFaces(text, indented) {
  if (!indented) return text;
  const lines = text.split('\n'), out = [];
  for (let i = 0; i < lines.length; i++) {
    const m = /^([ \t]*)@font-face[ \t]*$/.exec(lines[i]);
    if (!m) { out.push(lines[i]); continue; }
    const decls = [];
    while (i + 1 < lines.length && (!lines[i + 1].trim() || /^[ \t]*/.exec(lines[i + 1])[0].length > m[1].length)) { i++; if (lines[i].trim()) decls.push(lines[i].trim().replace(/;$/, '')); }
    out.push(`${m[1]}@font-face { ${decls.join('; ')}; }`);
  }
  return out.join('\n');
}
/* The stylesheet a project serves, the one its Sass is compiled into: snapshot.config.json's styles.compiled, else the
   output its own package.json scripts write with sass (`sass <entry> <out.css>` or `<entry>:<out.css>`, a line's
   commands split at `&`, `|` and `;`). `one`: refused where the scripts write more than one output (the sheet the faces
   are read from), else where they write into more than one folder (the folder a Sass url() resolves against). A
   snapshot.config.json that is not valid JSON is refused. Null where nothing says; never looked for elsewhere. */
export function servedSheet(repo, { one = false } = {}) {
  if (!repo) return null;
  const { config, error, missing } = createRequire(import.meta.url)('../shared/repo-config.cjs').readRepoConfig(repo);
  if (error && !missing) throw new Error(error);
  const S = (config && config.styles) || {};
  if (typeof S.compiled === 'string') return path.resolve(repo, S.compiled);
  let scripts = {};
  try { scripts = JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8')).scripts || {}; } catch { /* no build of its own */ }
  const outs = new Set();
  for (const cmd of Object.values(scripts)) for (const part of String(cmd).split(/[&|;]+/)) {
    const [bin, ...rest] = part.trim().split(/\s+/), args = rest.filter((x) => !x.startsWith('-'));
    if (!/(^|\/)sass$/.test(bin || '')) continue;
    for (const a of args) { const pair = /^[^:]+:(.+\.css)$/.exec(a); if (pair) outs.add(pair[1]); }
    if (args.length === 2 && /\.css$/.test(args[1]) && !args[0].includes(':')) outs.add(args[1]);
  }
  const dirs = new Set([...outs].map((o) => path.dirname(path.resolve(repo, o))));
  if (one ? outs.size > 1 : dirs.size > 1) throw new Error(`${repo}/package.json: its sass commands write more than one ${one ? 'stylesheet' : 'folder'} (${[...outs].join(', ')}), so which one is served is not known: name it in snapshot.config.json's styles.compiled`);
  return outs.size ? path.resolve(repo, [...outs][0]) : null;
}
/* A project's faces as its layout states them (projectFaces): its stylesheets, its repo, its public folder, and the
   stylesheet it serves (servedSheet), which a Sass sheet's url()s resolve against. A project that lists no stylesheets
   has its faces read from that served sheet itself, the one the site serves, as the browser reads them, so it needs no
   line of config for them; which sheet is said once a run, on stderr. With none found (or not built), none is served,
   and each text is refused at its render. */
const facesSaid = new Set();
export const facesOf = (where) => {
  const listed = where.paths.stylesheets || [], sass = listed.some((s) => /\.s[ac]ss$/i.test(s));
  const served = listed.length && !sass ? null : servedSheet(where.repo, { one: !listed.length });
  const sheets = listed.length ? listed : served && fs.existsSync(served) ? [served] : [];
  // (said once a run, by where it came from or why none was found)
  const said = !listed.length && (sheets.length ? `faces: read from ${served}, the stylesheet the site serves`
    : `faces: none served for ${where.repo || where.projectDir}: no paths.stylesheets, and ${served ? `the served stylesheet ${served} is not built` : 'no served stylesheet (no styles.compiled in snapshot.config.json, and no sass build script in package.json)'}`);
  if (said && !facesSaid.has(said)) { facesSaid.add(said); console.error(said); }
  return projectFaces(sheets, { root: where.repo || path.dirname(where.projectDir), publicDir: typeof where.paths.public === 'string' ? where.paths.public : null, served });
};

/* Which characters a font's cmap table gives a glyph: a function of a code point, true where a Unicode subtable (platform
   0, or Windows' encodings 1 and 10) of format 4, 12 or 13 maps it to a glyph other than 0 (.notdef); null where the
   table has no such subtable, so nothing is known (OpenType cmap,
   https://learn.microsoft.com/en-us/typography/opentype/spec/cmap). Tested by test-faces.mjs. */
export function cmapCovers(cmap) {
  const cut = (at, len) => { if (at < 0 || at + len > cmap.length) throw new Error(`the cmap runs past its end (${at}+${len} of ${cmap.length} bytes)`); return cmap.subarray(at, at + len); };
  const subs = [];
  for (let i = 0, o = 4; i < cut(0, 4).readUInt16BE(2); i++, o += 8) {
    const r = cut(o, 8), platform = r.readUInt16BE(0), encoding = r.readUInt16BE(2), at = r.readUInt32BE(4);
    if (!(platform === 0 || (platform === 3 && (encoding === 1 || encoding === 10)))) continue;
    const format = cut(at, 2).readUInt16BE(0);
    if (format === 4) {
      const seg = cut(at, 14).readUInt16BE(6) / 2, u = (k, i2) => cut(at + 14 + (k * seg + (k ? 1 : 0)) * 2 + i2 * 2, 2).readUInt16BE(0);
      // (endCode, startCode, idDelta, idRangeOffset, each segCount long, a pad after endCode; a range offset counts from its own place)
      subs.push((cp) => {
        if (cp > 0xffff) return false;
        for (let i2 = 0; i2 < seg; i2++) {
          if (cp > u(0, i2)) continue;
          if (cp < u(1, i2)) return false;
          const off = u(3, i2), delta = u(2, i2);
          if (!off) return ((cp + delta) & 0xffff) !== 0;
          const g = cut(at + 14 + (3 * seg + 1) * 2 + i2 * 2 + off + 2 * (cp - u(1, i2)), 2).readUInt16BE(0);
          return g !== 0 && ((g + delta) & 0xffff) !== 0;
        }
        return false;
      });
    } else if (format === 12 || format === 13) {
      const n = cut(at, 16).readUInt32BE(12), groups = Array.from({ length: n }, (_, k) => { const g = cut(at + 16 + 12 * k, 12); return [g.readUInt32BE(0), g.readUInt32BE(4), g.readUInt32BE(8)]; });
      subs.push((cp) => groups.some(([a, b, g]) => cp >= a && cp <= b && (format === 13 ? g : g + cp - a) !== 0));
    }
  }
  return subs.length ? (cp) => subs.some((f) => f(cp)) : null;
}

/* The names a font file gives itself, as Chrome reports a web font that drew (CSS.getPlatformFontsForNode's familyName
   and postScriptName): its family (name IDs 1 and 16), its PostScript names (6; and for a variable font, one with an
   fvar table, the variations prefix, 25, and each named instance's), each named instance's subfamily (`instances`), its
   axes' tags (`axes`), whether it is variable, and which characters it has a glyph for (`covers`, cmapCovers), from a TrueType or
   OpenType file, a WOFF (each table deflated) or a WOFF2 (one Brotli stream; name and fvar are never transformed, W3C
   WOFF2 §5); null for a file that is none of these, or a WOFF2 collection. Of a TrueType or OpenType collection
   (.ttc, .otc, header version 1.0 or 2.0) its first font's alone: the one Chrome draws from a collection served by
   @font-face, whatever the rule's weight or a fragment in its url, an index (#1) or a PostScript name (#PSName, RFC 8081
   §4.2) alike (all three probed 2026-11-29; projectFaces drops a fragment besides), so another member that drew came
   from elsewhere. Names are read where Unicode (platform 0, and
   Windows' encodings 0, 1 and 10, as UTF-16BE) or Mac Roman (1, 0, read as Latin-1); the rest is passed over. A file
   whose tables run past its end, or a count past its table, throws. Tested by test-faces.mjs. */
export function fontNames(buf) {
  const cut = (b, at, len) => { if (at < 0 || len < 0 || at + len > b.length) throw new Error(`a table or record runs past the end (${at}+${len} of ${b.length} bytes)`); return b.subarray(at, at + len); };
  const tag = buf.toString('latin1', 0, 4), tables = {};
  if (tag === 'wOFF') {
    for (let i = 0, o = 44; i < buf.readUInt16BE(12); i++, o += 20) {
      const t = buf.toString('latin1', o, o + 4), len = buf.readUInt32BE(o + 8), orig = buf.readUInt32BE(o + 12);
      if (t === 'name' || t === 'fvar' || t === 'cmap') tables[t] = len < orig ? zlib.inflateSync(cut(buf, buf.readUInt32BE(o + 4), len), { maxOutputLength: orig }) : cut(buf, buf.readUInt32BE(o + 4), len);
    }
  } else if (tag === 'wOF2') {
    if (buf.toString('latin1', 4, 8) === 'ttcf') return null;
    let o = 48;
    const base128 = () => { let v = 0, b; do { b = cut(buf, o++, 1)[0]; v = v * 128 + (b & 127); } while (b & 128); return v; };
    const list = Array.from({ length: buf.readUInt16BE(12) }, () => {
      const flags = cut(buf, o++, 1)[0], known = flags & 63, t = known === 63 ? cut(buf, (o += 4) - 4, 4).toString('latin1') : ({ 0: 'cmap', 5: 'name', 10: 'glyf', 11: 'loca', 47: 'fvar' })[known] || '';
      const orig = base128(), v = flags >> 6, transformed = t === 'glyf' || t === 'loca' ? v !== 3 : v !== 0;
      return { t, len: transformed ? base128() : orig };
    });
    const total = list.reduce((n, x) => n + x.len, 0), data = zlib.brotliDecompressSync(cut(buf, o, buf.readUInt32BE(20)), { maxOutputLength: Math.min(total, buf.readUInt32BE(16)) });
    let at = 0;
    for (const x of list) { if (x.t === 'name' || x.t === 'fvar' || x.t === 'cmap') tables[x.t] = cut(data, at, x.len); at += x.len; }
  } else if (tag === '\0\x01\0\0' || tag === 'OTTO' || tag === 'true' || tag === 'ttcf') {
    // (a collection's first font: its table directory at the header's first offset, its tables' offsets from the file's
    // start; a header of another version than 1.0 or 2.0, or a first font that is no TrueType or OpenType font, is none)
    const d = tag !== 'ttcf' ? 0 : ![0x10000, 0x20000].includes(cut(buf, 4, 4).readUInt32BE(0)) || !cut(buf, 8, 4).readUInt32BE(0) ? -1 : cut(buf, 12, 4).readUInt32BE(0);
    if (d < 0 || !['\0\x01\0\0', 'OTTO', 'true'].includes(cut(buf, d, 4).toString('latin1'))) return null;
    for (let i = 0, o = d + 12; i < cut(buf, d, 12).readUInt16BE(4); i++, o += 16) { const t = cut(buf, o, 16).toString('latin1', 0, 4); if (t === 'name' || t === 'fvar' || t === 'cmap') tables[t] = cut(buf, buf.readUInt32BE(o + 8), buf.readUInt32BE(o + 12)); }
  } else return null;
  const name = tables.name;
  if (!name) return null;
  const byId = new Map(), strings = name.readUInt16BE(4);
  for (let i = 0, o = 6; i < name.readUInt16BE(2); i++, o += 12) {
    const [platform, encoding, , id, len, off] = [0, 2, 4, 6, 8, 10].map((k) => name.readUInt16BE(o + k)), raw = cut(name, strings + off, len);
    const wide = platform === 0 || (platform === 3 && [0, 1, 10].includes(encoding));
    if (!(wide && len % 2 === 0) && !(platform === 1 && encoding === 0)) continue;
    if (!byId.has(id)) byId.set(id, new Set());
    byId.get(id).add(wide ? Buffer.from(raw).swap16().toString('utf16le') : raw.toString('latin1'));
  }
  const of = (...ids) => new Set(ids.flatMap((id) => [...(byId.get(id) || [])]));
  const names = { family: of(1, 16), ps: of(6), variable: !!tables.fvar, axes: [], instances: new Set(), covers: null };
  // (a cmap that cannot be read says nothing of its characters, never fails the names read before it)
  try { names.covers = tables.cmap ? cmapCovers(tables.cmap) : null; } catch { names.covers = null; }
  if (tables.fvar) {
    // (fvar: its axes, then its instances, each a PostScript name ID after its coordinates where the record has room)
    const f = tables.fvar, axesAt = f.readUInt16BE(4), axes = f.readUInt16BE(8), axisSize = f.readUInt16BE(10), count = f.readUInt16BE(12), size = f.readUInt16BE(14);
    for (let i = 0; i < axes; i++) names.axes.push(cut(f, axesAt + i * axisSize, 4).toString('latin1'));
    // (and each instance's subfamily name, first in its record: Chrome names a variable font drawn at an instance that
    // gives no PostScript name by its PostScript name, `_`, and that subfamily with its spaces as hyphens, Inter_Semi-Bold,
    // probed 2026-12-01)
    for (let i = 0, o = axesAt + axes * axisSize; i < count; i++, o += size) {
      const rec = cut(f, o, size);
      if (size >= 2) for (const x of of(rec.readUInt16BE(0))) names.instances.add(x);
      if (size >= 6 + 4 * axes) for (const x of of(rec.readUInt16BE(4 + 4 * axes))) names.ps.add(x);
    }
    for (const x of of(25)) names.ps.add(x);
  }
  return names;
}

/* What of the text inside `sel` a face the project does not serve drew, or a served face drew at a weight, style or
   stretch it does not have, each as `<family>: why, in <node>`. Chrome is asked what drew the text: CSS.getPlatformFontsForNode
   gives each platform font used, whether it is a web font (isCustomFont), its names and how many glyphs it drew
   (https://chromedevtools.github.io/devtools-protocol/tot/CSS/#method-getPlatformFontsForNode), for a text node that
   text exactly (an ellipsis, a hyphen at a break, a ::first-line in it included), for an element its own and some of
   its children's. Every node under `sel` is asked, shadow roots, form controls' insides and frames included
   (DOM.describeNode with pierce); one Chrome gives no node id is named as not known. Each font is said at the deepest
   nodes that report it: its text nodes, else an element none of whose
   descendants does (a marker, alt text). A font not the page's that drew a glyph anywhere is named. A web font is
   traced to the served @font-face rules (grouping rules and imported sheets included) of the node's stack whose file
   (`faces.files`, or a data: source, by fontNames) is that font, a variable one by its PostScript name and the axis
   values Chrome appends (`<name>_wght…`, seen in Chrome on macOS 2026-11-29), or at a named instance with no PostScript
   name of its own, its subfamily with spaces as hyphens (`<name>_Semi-Bold`, macOS; Linux gives `<name>` alone,
   2026-12-01), and their weight, style and stretch held
   to the text's: its element's, and each a ::first-line or ::first-letter of it or an ancestor sets otherwise. None
   of them fitting is a face the browser made up; some fitting and some not, none traced, or a file of no known names
   beside another, is refused as not known. A stack that starts with a generic family is named. Not seen: a served face
   drawing its .notdef (tofu) for a character it lacks. Runs on the page as it stands, a forced state held. Takes the
   tab (cdp.mjs attach) and the faces served (projectFaces); `own(text)` says a text node is the reader's own (a slot's
   stand-in), passed over. Tested by test-faces.mjs.
   A machine's face that drew a text holding a character no served face of its stack has a glyph for (by the files'
   cmaps, fontNames covers) is the project's fact, not the page's fault: its faces lack the glyph, and every browser
   then draws it in a face of the machine's (CSS Fonts 4 §5.2, system font fallback,
   https://www.w3.org/TR/css-fonts-4/#font-matching-algorithm). It is said apart, on the list's `lacks`, never in it.
   Its limit: the rest of that text drawn by the machine's face beside the lacking character (Chrome keeps a run's
   neighbours in one face) is taken in with it, unweighed. */
export async function facesMissing(tab, sel, faces, { own = () => false } = {}) {
  // (the faces the page asks for loaded, as every read waits for them (parity/hosts.mjs fontsAnswered: one still loading
  // after 5 s stops the read, as it would draw the fallback meanwhile), and layout brought up to date, a forced state's
  // included)
  await tab.evaluate('void document.documentElement.offsetHeight'); // (laid out first, so the faces its text asks for are asked)
  await fontsAnswered(tab, `the text under ${sel}`);
  await tab.evaluate('void document.documentElement.offsetHeight');
  const { result } = await tab.send('Runtime.evaluate', { expression: `document.querySelector(${JSON.stringify(sel)})` });
  if (result.subtype === 'null') throw new Error(`facesMissing: nothing on the page matches ${sel}`);
  // (a node id without fetching the document again where it was fetched, which drops forced states from the browser's record, shared/cdp.mjs releaseStates)
  const request = async () => (await tab.send('DOM.requestNode', { objectId: result.objectId })).nodeId;
  const top = (await request()) || (await tab.send('DOM.getDocument', { depth: 0 }), await request());
  const { node } = await tab.send('DOM.describeNode', { nodeId: top, depth: -1, pierce: true });
  const all = [];
  (function walk(n, owner) {
    all.push(Object.assign(n, { owner }));
    n.kids = [...(n.pseudoElements || []), ...(n.shadowRoots || []), ...(n.contentDocument ? [n.contentDocument] : []), ...(n.children || [])];
    for (const k of n.kids) walk(k, n.nodeType === 1 ? n : owner);
  })(node, null);
  const { nodeIds } = await tab.send('DOM.pushNodesByBackendIdsToFrontend', { backendNodeIds: all.map((n) => n.backendNodeId) });
  const label = (n, text = '') => `${n.pseudoType ? `::${n.pseudoType}` : n.localName}${text.trim() ? ` "${text.trim().slice(0, 24)}"` : ''}`;
  const missing = new Set(), lacks = new Set();
  all.forEach((n, i) => { n.nodeId = nodeIds[i]; if (!n.nodeId && (n.nodeType === 1 || n.nodeType === 3)) missing.add(`${n.nodeType === 3 ? label(n.owner, n.nodeValue) : label(n)}: Chrome gave it no node id, so what drew there is not known`); });
  const asked = all.filter((n) => n.nodeId && (n.nodeType === 1 || n.nodeType === 3) && (n.nodeType === 1 || n.owner.nodeId));
  const F = ['font-family', 'font-weight', 'font-style', 'font-stretch'];
  await Promise.all(asked.map(async (n) => {
    n.fonts = (await tab.send('CSS.getPlatformFontsForNode', { nodeId: n.nodeId })).fonts.filter((f) => f.glyphCount > 0);
    if (n.nodeType === 1) n.cs = Object.fromEntries((await tab.send('CSS.getComputedStyleForNode', { nodeId: n.nodeId })).computedStyle.filter((p) => F.includes(p.name) || p.name === '-webkit-text-security').map((p) => [p.name, p.value]));
  }));
  // (each font at the deepest nodes reporting it: a text node, or an element no descendant of which reports it; keyed
  // by the font alone, as an element's count takes in its children's glyphs at their own style, so a child bold in a
  // face served would be judged again at the element's weight)
  const key = (f) => [f.isCustomFont, f.familyName, f.postScriptName].join('\0');
  const at = (n) => (n.nodeType === 3 ? n.owner : n);
  (function below(n) { n.below = new Set(); for (const k of n.kids) { below(k); for (const x of [...(k.fonts || []).map(key), ...k.below]) n.below.add(x); } })(node);
  const drawn = asked.flatMap((n) => n.fonts.filter((f) => n.nodeType === 3 || !n.below.has(key(f))).map((f) => ({ at: at(n), text: n.nodeType === 3 ? n.nodeValue : '', f, served: n.fonts.some((x) => x.isCustomFont) })));
  // (the styles its text is drawn in: its element's, and each a ::first-line or ::first-letter of it or an ancestor
  // sets otherwise, in the element's own values elsewhere, with how many steps up that ancestor is)
  const lines = new Map(await Promise.all([...new Set(drawn.map((d) => d.at))].map(async (n) => {
    if (n.pseudoType) return [n, [{ cs: n.cs }]];
    const { object } = await tab.send('DOM.resolveNode', { nodeId: n.nodeId });
    const { result: r } = await tab.send('Runtime.callFunctionOn', { objectId: object.objectId, returnByValue: true, functionDeclaration: `function () {
      const F = ${JSON.stringify(F)}, own = getComputedStyle(this), out = [];
      for (let a = this, up = 0; a; a = a.parentElement || (a.getRootNode() instanceof ShadowRoot ? a.getRootNode().host : null), up++) for (const pseudo of ['::first-line', '::first-letter']) {
        const s = getComputedStyle(a, pseudo), base = getComputedStyle(a), changed = F.filter((k) => s.getPropertyValue(k) !== base.getPropertyValue(k));
        if (changed.length) out.push({ up, pseudo, cs: Object.fromEntries(F.map((k) => [k, (changed.includes(k) ? s : own).getPropertyValue(k)])) });
      }
      return out;
    }` });
    return [n, [{ cs: n.cs }, ...r.value]];
  })));
  // (an option's ::checkmark, which Chrome lists as no node while its picker is shut, set in a font other than its
  // option's: what would draw it is not known; ::picker-icon, ::scroll-marker and ::scroll-button() are nodes, seen in
  // Chrome 2026-11-29)
  for (const o of await tab.evaluate(`[...document.querySelector(${JSON.stringify(sel)}).querySelectorAll('option')].filter((o) => { const c = getComputedStyle(o, '::checkmark'), s = getComputedStyle(o); return !/^(none|normal)$/.test(c.content) && ${JSON.stringify(F)}.some((k) => c.getPropertyValue(k) !== s.getPropertyValue(k)); }).map((o) => o.textContent.trim().slice(0, 24))`)) missing.add(`::checkmark of option "${o}": set in another font than its option, and Chrome shows it as no node, so what would draw it is not known`);
  // (the page's @font-face rules, each with the names its files give themselves; a file `faces` does not serve unknown)
  const unquote = (x) => (/^["']/.test(x) ? x.slice(1, -1).replace(/\\(.)/g, '$1') : x).toLowerCase();
  const rules = (await tab.evaluate(String.raw`(() => {
    const seen = new Set(), walk = (list, base) => [...list].flatMap((r) => r instanceof CSSFontFaceRule ? [{ family: r.style.getPropertyValue('font-family'), weight: r.style.getPropertyValue('font-weight') || 'normal', style: r.style.getPropertyValue('font-style') || 'normal', stretch: r.style.getPropertyValue('font-stretch') || 'normal', files: [...r.style.getPropertyValue('src').matchAll(/url\(\s*(?:"([^"]+)"|'([^']+)'|([^)\s]+))/g)].map((m) => m[1] || m[2] || m[3]).map((u) => (/^data:/.test(u) ? u : new URL(u, base).pathname.slice(1))) }]
      : r instanceof CSSImportRule ? (r.styleSheet && !seen.has(r.styleSheet) && seen.add(r.styleSheet) ? walk(r.styleSheet.cssRules, r.styleSheet.href || base) : []) : r.cssRules ? walk(r.cssRules, base) : []);
    return [...document.styleSheets].filter((s) => !seen.has(s) && seen.add(s)).flatMap((s) => walk(s.cssRules, s.href || location.href));
  })()`)).map((r) => ({ ...r, names: r.files.map((x) => {
    const m = /^data:[^,]*?(;base64)?,(.*)$/s.exec(x);
    // (a data: source's bytes: base64, or each percent escape a byte and every other character its own)
    try { const bytes = !m ? faces.files[x] : m[1] ? Buffer.from(m[2], 'base64') : Buffer.from([...m[2].matchAll(/%([0-9a-f]{2})|[^]/gi)].map((c) => (c[1] ? parseInt(c[1], 16) : c[0].charCodeAt(0) & 255))); return bytes ? fontNames(bytes) : null; } catch (e) { throw new Error(`${m ? 'a data: source' : x} of @font-face ${r.family}: ${e.message}`); }
  }) }));
  const STRETCH = { 'ultra-condensed': 50, 'extra-condensed': 62.5, condensed: 75, 'semi-condensed': 87.5, normal: 100, 'semi-expanded': 112.5, expanded: 125, 'extra-expanded': 150, 'ultra-expanded': 200 };
  const span = (v, num) => { const [a, b = a] = String(v).trim().split(/\s+/).map(num); return [a, b]; };
  const pct = (v) => STRETCH[v] ?? parseFloat(v);
  // (a style as normal, italic or an oblique's angles, a bare oblique 14deg: an oblique face that takes in 0deg serves
  // upright text, any oblique face italic text (CSS Fonts 4 §5.2, italic falls back to oblique), an italic one an oblique
  // past 0deg, an oblique face an oblique in its range)
  const slant = (s) => { const [k, ...a] = String(s).trim().split(/\s+/); return k !== 'oblique' ? k : a.length ? span(a.join(' '), parseFloat) : [14, 14]; };
  const slants = (face, want) => {
    const f = slant(face), w = slant(want), in_ = (x) => Array.isArray(f) && f[0] <= x && x <= f[1];
    return w === 'normal' ? f === 'normal' || in_(0) : w === 'italic' ? f === 'italic' || Array.isArray(f) : Array.isArray(w) ? in_(w[0]) || (f === 'italic' && w[0] > 0) || (f === 'normal' && w[0] === 0) : f === w;
  };
  const fits = (r, cs) => { const [lo, hi] = span(r.weight, (x) => (x === 'normal' ? 400 : x === 'bold' ? 700 : +x)), [a, b] = span(r.stretch, pct), w = +cs['font-weight'], st = pct(cs['font-stretch']); return w >= lo && w <= hi && slants(r.style, cs['font-style']) && st >= a && st <= b; };
  // (a file's PostScript name as Chrome gives it, a variable one's with the axis values it was drawn at after a `_`, or
  // at a named instance with no PostScript name of its own, that instance's subfamily, fontNames; spaces as hyphens is
  // probed on macOS, where Chrome names it so; on Linux it gives the face's own PostScript name, matched plainly (CI,
  // 2026-12-01); other punctuation is not probed, and a name unmatched is refused as not known, never passed)
  const drawnAt = (n, rest) => n.axes.some((t) => rest.startsWith(t)) || [...n.instances].some((x) => rest === x.trim().replace(/\s+/g, '-'));
  const is = (f, n) => (f.postScriptName ? [...n.ps].some((p) => f.postScriptName === p || (f.postScriptName.startsWith(`${p}_`) && drawnAt(n, f.postScriptName.slice(p.length + 1)))) : n.family.has(f.familyName));
  // (a font in a style: null where no served face of the stack is that font, else whether one fits and why not)
  const familiesOf = (family) => [...family.matchAll(/\s*("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[^,]+)\s*(,|$)/g)].map((m) => m[1].trim()).filter(Boolean);
  const judge = (f, cs) => {
    const entries = familiesOf(cs['font-family']);
    if (entries.length && !/^["']/.test(entries[0]) && /^(serif|sans-serif|monospace|cursive|fantasy|system-ui|ui-[\w-]+|emoji|math|fangsong|-webkit-[\w-]+)$/i.test(entries[0])) return { why: `${entries[0]}: a generic family, the machine's own` };
    // (the served rules of this stack whose file is the font that drew; a file of no known names could be it)
    const stack = entries.map(unquote), want = `${cs['font-weight']} ${cs['font-style']} ${cs['font-stretch']}`, font = `${f.familyName} (${f.postScriptName})`;
    const traced = rules.filter((r) => stack.includes(unquote(r.family)) && r.names.some((n) => !n || is(f, n))), fit = traced.map((r) => fits(r, cs));
    if (!traced.length) return null;
    if (traced.length > 1 && traced.some((r) => r.names.some((n) => !n))) return { why: `${font}: a served face of ${cs['font-family']} whose file gives no names could be it, so which face drew is not known` };
    if (!fit.some(Boolean)) return { why: `${traced[0].family} (${f.postScriptName}): no face at ${want} (the browser made it up from another)` };
    if (!fit.every(Boolean)) return { why: `${font}: of the served faces that could be it some are at ${want} and some not, so whether the browser made it up is not known` };
    return { ok: true };
  };
  // (each font fits a style it is drawn in: one of its rows; and each ::first-line or ::first-letter style is drawn by
  // a font that fits it somewhere under the element it is of, or outside `sel` anywhere in it)
  // (the characters of a text no served face of its stack has a glyph for, by their files' cmaps; none where the stack
  // has no served face, or one whose file says nothing of its characters: then nothing is known to be the project's lack.
  // A character drawn as nothing by default (a soft hyphen, a joiner, a variation selector) is no lack)
  const lacking = (text, family) => {
    const stack = familiesOf(family).map(unquote), files = rules.filter((r) => stack.includes(unquote(r.family))).flatMap((r) => r.names);
    if (!files.length || files.some((n) => !n || !n.covers)) return [];
    try { return [...new Set([...text].filter((c) => !/\p{Default_Ignorable_Code_Point}/u.test(c)))].filter((c) => !files.some((n) => n.covers(c.codePointAt(0)))); } catch { return []; }
  };
  const under = (e, o) => { for (let x = e; x; x = x.owner) if (x === o) return true; return !o; };
  const pseudos = new Map();
  for (const { at: el, text, f, served } of drawn) {
    // (text the reader put there itself, a slot's stand-in, is not the project's: no face of its is asked of it)
    if (text && own(text.trim())) continue;
    const where = label(el, text), glyphs = `${f.glyphCount} glyph${f.glyphCount === 1 ? '' : 's'}`;
    if (!f.isCustomFont) {
      // (only text drawn as it is written: a masked field draws its mask, not its value; and only where a served face drew
      // the rest of it, or every grapheme of it holds one the faces lack (Chrome falls back a whole cluster, an accented
      // letter's base with its accent): a node all in the machine's face for want of one glyph would hide a face never served)
      const chars = text && !/^(none)?$/.test(el.cs['-webkit-text-security'] || '') ? [] : text ? lacking(text, el.cs['font-family']) : [];
      const graphemes = text ? [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(text)].map((x) => x.segment).filter((g) => /[^\s\p{Default_Ignorable_Code_Point}]/u.test(g)) : [];
      const lack = chars.length && (served || graphemes.every((g) => [...g].some((c) => chars.includes(c)))) ? chars : [];
      if (lack.length) lacks.add(`${f.familyName}: drew ${glyphs} in ${where}, where no face the project serves of ${el.cs['font-family']} has a glyph for ${lack.map((c) => `"${c}" (U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')})`).join(', ')}`);
      else missing.add(`${f.familyName}: not a face the project serves, drew ${glyphs} in ${where}, asked for ${el.cs['font-family']}`);
      continue;
    }
    const rows = lines.get(el), said = rows.map((r) => judge(f, r.cs));
    for (const r of rows.filter((x) => x.pseudo)) { let o = el; for (let i = 0; i < r.up && o; i++) o = o.owner; const k = `${r.pseudo}\0${JSON.stringify(r.cs)}`; if (!pseudos.has(o)) pseudos.set(o, new Map()); pseudos.get(o).set(k, r); }
    if (said.some((v) => v && v.ok)) continue;
    if (!said.some(Boolean)) missing.add(`${f.familyName} (${f.postScriptName}): drew ${glyphs} in ${where}, but no served face of ${el.cs['font-family']} is that font, so which face drew is not known`);
    for (const v of new Set(said.filter(Boolean).map((x) => x.why))) missing.add(`${v}, in ${where}`);
  }
  for (const [o, rows] of pseudos) for (const r of rows.values()) {
    const said = drawn.filter((d) => d.f.isCustomFont && under(d.at, o)).map((d) => judge(d.f, r.cs)).filter(Boolean);
    if (said.length && !said.some((v) => v.ok)) for (const v of new Set(said.map((x) => x.why))) missing.add(`${v}, in the ${r.pseudo} of ${o ? label(o) : `what holds ${sel}`}`);
  }
  return Object.assign([...missing], { lacks: [...lacks] });
}

/* Served from memory on a free local port. */
export async function serveSite(files) {
  const FONT = { '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf', '.ttc': 'font/collection', '.otc': 'font/collection' };
  const type = (p) => (p.endsWith('.js') ? 'text/javascript' : p.endsWith('.css') ? 'text/css' : FONT[path.extname(p)] || 'text/html');
  const server = http.createServer((req, res) => {
    // only this machine's own names: a page elsewhere that points its name here (DNS rebinding) reads nothing
    if (!/^(127\.0\.0\.1|localhost):\d+$/.test(req.headers.host || '')) { res.writeHead(421).end(); return; }
    let p; // a path that does not decode (`/%`) is a bad request, never a throw that ends the server
    try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\//, '') || 'index.html'; } catch { res.writeHead(400).end(); return; }
    if (!(p in files)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': type(p) });
    res.end(files[p]);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => new Promise((r) => { server.closeAllConnections(); server.close(r); }) }; // a spare connection never closes itself (Node 22)
}
