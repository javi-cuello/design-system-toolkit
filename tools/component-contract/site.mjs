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
import { fileURLToPath } from 'node:url';
import { toElement, toParity, DOM } from './to-markup.mjs';
import { sheetAndGaps, missingSaid, BASE } from './to-code.mjs';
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
function drawing(c, { library, settings, naming, settingsOf = null }) {
  const mapping = selfMapping(c, { library, settings, naming });
  // (and each part's selector by id, which the mapping does not write: what a holder's reading finds it by, so in the hash)
  const { css: sheet, missing } = sheetAndGaps(c, c.folder, { naming, settings, library, settingsOf });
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
  // (`only`: the folders drawn, each still against the whole library, as a placed name resolves in it)
  for (const c of Object.values(library).filter((x) => !only || only.has(x.folder))) {
    const settings = settingsOf(c.folder);
    const key = () => createHash('sha1').update([GENERATOR, JSON.stringify(settings ?? null), JSON.stringify(naming), ...[...closureOf(library, [c.folder])].sort().map((f) => `${f}\0${JSON.stringify(byFolder[f])}\0${JSON.stringify(settingsOf(f) ?? null)}`)].join('\0')).digest('hex');
    const file = dir && GENERATOR && path.join(dir, `${key()}.json`);
    // (kept with the lines it says, so a drawing from the cache says them as a fresh one does; a file without them, kept
    // before, is drawn again)
    if (file) { try { const kept = JSON.parse(fs.readFileSync(file, 'utf8')); if (kept.drawn && Array.isArray(kept.lines)) { out[c.folder] = kept.drawn; say(kept.lines, said); continue; } } catch { /* not kept yet */ } }
    const { drawn, lines } = drawing(c, { library, settings, naming, settingsOf });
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

/* The project's own faces, served to the page from the project and never from the machine (code-standard 35): every
   @font-face rule in its stylesheets (snapshot.config.json's paths.stylesheets, where the docs site takes them too),
   each url() read from beside its sheet (a root-relative one from `publicDir`, paths.public) and served under fonts/ by
   its content's hash. Refused, by sheet and rule: a local() source (a face of this machine's under that name), a rule
   with no url() source, a remote source, a file outside the project (`root`) or not there, Sass inside a rule, and a
   sheet with no rule of its own that imports another (not followed). Returns { css, files }, siteFiles' `faces`.
   Tested by test-faces.mjs. */
export function projectFaces(stylesheets = [], { root = null, publicDir = null } = {}) {
  const files = {};
  let css = '';
  for (const sheet of stylesheets) {
    // (comments, a Sass line comment too, taken out in one pass that steps over strings and url()s)
    const sass = /\.s[ac]ss$/i.test(sheet);
    const text = fs.readFileSync(sheet, 'utf8').replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|url\(\s*(?:"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[^)]*)\s*\)|\/\*[\s\S]*?\*\/|\/\/[^\n]*/gi, (m) => (m.startsWith('/*') ? ' ' : m.startsWith('//') && sass ? '' : m));
    const rules = [...text.matchAll(/@font-face\s*\{[^}]*\}/g)].map(([r]) => r);
    if (!rules.length && /@(import|use|forward)\b/.test(text)) throw new Error(`${sheet}: holds no @font-face of its own and imports another sheet, which is not followed: list the sheet that holds the faces in paths.stylesheets`);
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
        const file = at.startsWith('/') ? path.join(publicDir, at) : path.resolve(path.dirname(sheet), at);
        const rel = root && path.relative(root, file);
        if (root && (rel.startsWith('..') || path.isAbsolute(rel))) no(`names ${u}, which is outside the project (${file})`);
        let bytes; try { bytes = fs.readFileSync(file); } catch { no(`names ${u}, which is not at ${file}`); }
        const served = `fonts/${createHash('sha1').update(bytes).digest('hex').slice(0, 16)}${path.extname(file).toLowerCase()}`;
        files[served] = bytes;
        return `url("${served}")`;
      })}\n`;
    }
  }
  return { css, files };
}
/* A project's faces as its layout states them (projectFaces): its stylesheets, its repo, its public folder. */
export const facesOf = (where) => projectFaces(where.paths.stylesheets || [], { root: where.repo || path.dirname(where.projectDir), publicDir: typeof where.paths.public === 'string' ? where.paths.public : null });

/* What of the text inside `sel` no face the project serves draws, each as `<family> <weight> <style> <stretch>: why`.
   Every text the page draws is taken in its own font: a text node with a box of its own (display: contents too), a
   ::before, ::after or ::marker string, a text entry's value (a password's mask) or else its ::placeholder, a button
   input's label, a closed select's chosen option, each as its text-transform shows it. Its stack, up to the first
   generic family, is held to what the page serves: a generic family first is the machine's by definition; a family no
   @font-face names, or whose file did not load, is missing; a face served at another weight, style or stretch than the
   text asks (the browser would make the bold or italic up) is too. Then every grapheme cluster (Chrome picks a face per
   cluster) is measured on a canvas in that stack followed by each of the two sentinels (face.mjs SENTINELS, passed as
   `sentinels`: every code point, at two advances), and by each sentinel alone: a cluster whose width moves with the
   sentinel fell through the stack, and one the sentinels alone draw alike went past them too, to a face the system
   picks for it (its emoji font). A page function: it travels as its source. Tested by test-faces.mjs. */
export async function facesMissing(sel, sentinels) {
  const names = Object.keys(sentinels);
  if (!window.__sentinels) {
    for (const [name, b64] of Object.entries(sentinels)) { const f = new FontFace(name, Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))); document.fonts.add(f); await f.load(); }
    window.__sentinels = true;
  }
  const root = document.querySelector(sel) || document.body, runs = new Map(), refused = [];
  // (what is not known whole is refused, never modelled: a transform, an emoji presentation, a mask beyond these)
  const MASK = { none: null, disc: '•', circle: '◦', square: '■' };
  const take = (s, text, el) => {
    if (!text || !text.trim()) return;
    const key = `${s.fontFamily} ${s.fontWeight} ${s.fontStyle} ${s.fontStretch}`, no = (why) => { refused.push(`${key}: ${why}`); };
    if (!['none', 'uppercase', 'lowercase', 'capitalize'].includes(s.textTransform)) return no(`text-transform ${s.textTransform}, which this check does not apply`);
    if (/^(emoji|unicode)$/.test(s.fontVariantEmoji || '')) return no(`font-variant-emoji ${s.fontVariantEmoji}`);
    const sec = s.webkitTextSecurity || 'none';
    if (!(sec in MASK)) return no(`-webkit-text-security ${sec}`);
    if (MASK[sec]) text = MASK[sec];
    const lang = (el && el.closest('[lang]') || {}).lang || undefined, up = text.toLocaleUpperCase(lang);
    const shown = s.textTransform === 'uppercase' ? up : s.textTransform === 'lowercase' ? text.toLocaleLowerCase(lang) : s.textTransform === 'capitalize' || s.fontVariantCaps !== 'normal' ? text + up : text;
    const run = runs.get(key) || { stack: s.fontFamily, weight: s.fontWeight, style: s.fontStyle, stretch: s.fontStretch, text: '' };
    run.text += shown; runs.set(key, run);
  };
  // (generated content's strings; one that also says attr(), a counter or a quote is refused, not resolved)
  const strings = (s) => (/attr\(|counter|-quote/.test(s.content) ? (refused.push(`${s.fontFamily} ${s.fontWeight} ${s.fontStyle} ${s.fontStretch}: generated content ${s.content}, which this check does not resolve`), '')
    : [...s.content.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1].replace(/\\(.)/g, '$1')).join(''));
  const az = 'abcdefghijklmnopqrstuvwxyz.', MARKS = { disc: '•', circle: '◦', square: '▪', 'disclosure-open': '▾', 'disclosure-closed': '▸', decimal: '0123456789.', 'decimal-leading-zero': '0123456789.',
    'lower-alpha': az, 'lower-latin': az, 'upper-alpha': az.toUpperCase(), 'upper-latin': az.toUpperCase(), 'lower-roman': 'ivxlcdm.', 'upper-roman': 'IVXLCDM.', 'lower-greek': 'αβγδεζηθικλμνξοπρστυφχψω.' };
  for (let w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), t; (t = w.nextNode());) {
    const r = document.createRange(); r.selectNodeContents(t);
    if (t.parentElement && r.getClientRects().length) take(getComputedStyle(t.parentElement), t.data, t.parentElement);
  }
  for (const el of [root, ...root.querySelectorAll('*')]) {
    if (!el.getClientRects().length) continue;
    for (const p of ['::before', '::after']) { const s = getComputedStyle(el, p); if (s.display !== 'none') take(s, strings(s), el); }
    const own = getComputedStyle(el), fl = getComputedStyle(el, '::first-letter'), font = (x) => `${x.fontFamily} ${x.fontWeight} ${x.fontStyle} ${x.fontStretch} ${x.textTransform}`;
    if (font(fl) !== font(own)) take(fl, [...el.textContent.trim()].slice(0, 2).join(''), el);
    if (/list-item/.test(own.display) && own.listStyleType !== 'none') {
      const m = getComputedStyle(el, '::marker'), said = strings(m), typed = /^["']/.test(own.listStyleType) ? own.listStyleType.slice(1, -1) : MARKS[own.listStyleType];
      if (said || typed) take(m, said || typed, el);
      else refused.push(`${m.fontFamily} ${m.fontWeight} ${m.fontStyle} ${m.fontStretch}: a ${own.listStyleType} list marker, whose text this check does not know`);
    }
    if (el.matches('textarea, input:is(:not([type]), [type=text], [type=search], [type=url], [type=tel], [type=email], [type=password], [type=number])')) {
      if (el.value) take(own, el.value, el); else take(getComputedStyle(el, '::placeholder'), el.placeholder, el);
    }
    if (el.matches('input:is([type=date], [type=datetime-local], [type=month], [type=week], [type=time], [type=file])')) refused.push(`${own.fontFamily} ${own.fontWeight} ${own.fontStyle} ${own.fontStretch}: a ${el.type} input, whose text the browser writes`);
    // (a button input with no value says the browser's own label, in the pinned locale's words)
    if (el.matches('input:is([type=submit], [type=reset], [type=button])')) take(own, el.value || { submit: 'Submit', reset: 'Reset' }[el.type] || '', el);
    if (el.matches('select:not([multiple])') && el.size <= 1 && el.selectedOptions[0]) take(own, el.selectedOptions[0].text, el);
  }
  const STRETCH = { 50: 'ultra-condensed', 62.5: 'extra-condensed', 75: 'condensed', 87.5: 'semi-condensed', 100: 'normal', 112.5: 'semi-expanded', 125: 'expanded', 150: 'extra-expanded', 200: 'ultra-expanded' };
  const pct = (v) => (/%$/.test(v) ? parseFloat(v) : +(Object.entries(STRETCH).find(([, k]) => k === v) || [100])[0]);
  const span = (v, num) => { const [a, b = a] = String(v).trim().split(/\s+/).map(num); return [a, b]; };
  const GENERIC = /^(serif|sans-serif|monospace|cursive|fantasy|system-ui|ui-serif|ui-sans-serif|ui-monospace|ui-rounded|emoji|math|fangsong|-webkit-[\w-]+)$/i;
  const q = (f) => `"${f.replace(/["\\]/g, '\\$&')}"`;
  const ctx = document.createElement('canvas').getContext('2d'), clusters = new Intl.Segmenter('en', { granularity: 'grapheme' }), missing = [...refused];
  for (const { stack, weight, style, stretch, text } of runs.values()) {
    const say = (why) => missing.push(`${stack.split(',')[0].trim()} ${weight} ${style} ${stretch}: ${why}`);
    // the stack up to its first generic family, each entry unquoted
    const entries = [...stack.matchAll(/\s*("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[^,]+)\s*(,|$)/g)].map((m) => m[1].trim()).filter(Boolean);
    const families = [];
    for (const e of entries) { if (!/^["']/.test(e) && GENERIC.test(e)) break; families.push(/^["']/.test(e) ? e.slice(1, -1).replace(/\\(.)/g, '$1') : e); }
    if (!families.length) { say('a generic family, the machine\'s own'); continue; }
    const kw = STRETCH[pct(stretch)];
    if (!kw) { say('a stretch canvas cannot measure'); continue; }
    // (Chrome's canvas reads oblique as italic and drops an angle: measured, it would be another style)
    if (/^oblique/.test(style)) { say('an oblique style, which a canvas reads as italic or drops'); continue; }
    const head = `${style} ${weight} ${kw} 100px`;
    let wrong = null;
    for (const family of families) {
      const ours = [...document.fonts].filter((f) => f.family.replace(/^(["'])(.*)\1$/, '$2').toLowerCase() === family.toLowerCase());
      if (!ours.length) { wrong = `${q(family)}: no face the project serves`; break; }
      const faces = await document.fonts.load(`${head} ${q(family)}`, text).catch(() => []);
      if (faces.some((f) => f.status !== 'loaded') || (!faces.length && ours.some((f) => f.status === 'error'))) { wrong = `${q(family)}: its face did not load`; break; }
      wrong = faces.map((f) => {
        const [lo, hi] = span(f.weight, (x) => (x === 'normal' ? 400 : x === 'bold' ? 700 : +x));
        if (+weight < lo || +weight > hi) return `${q(family)}: drawn from a ${lo === hi ? lo : f.weight} face (the browser would make the weight up)`;
        const upright = style === 'normal' && /^oblique\s/.test(f.style) && (([x, y = x]) => x <= 0 && y >= 0)(f.style.slice(8).split(/\s+/).map(parseFloat));
        if (f.style.split(' ')[0] !== style.split(' ')[0] && !upright) return `${q(family)}: drawn from a ${f.style} face (the browser would make the style up)`;
        const [a, b] = span(f.stretch, pct);
        return pct(stretch) < a || pct(stretch) > b ? `${q(family)}: drawn from a ${f.stretch} face` : null;
      }).find(Boolean);
      if (wrong) break;
    }
    if (wrong) { say(wrong.startsWith(q(families[0])) && families.length === 1 ? wrong.slice(q(families[0]).length + 2) : wrong); continue; }
    // (a font the canvas does not parse is ignored without a word: it is set over a known one and read back)
    const measure = (font, list) => {
      ctx.font = '10px serif'; ctx.font = font; ctx.fontStretch = kw;
      if (ctx.font === '10px serif' || !ctx.font.includes(names[0].slice(0, 8)) || (style !== 'normal' && !ctx.font.includes(style.split(' ')[0]))) return null;
      return list.map((c) => ctx.measureText(c).width);
    };
    const list = [...new Set([...clusters.segment(text.replace(/[\n\r\t]/g, ''))].map((x) => x.segment))].filter((c) => !/^\p{Default_Ignorable_Code_Point}+$/u.test(c));
    const [sa, sb, a, b] = [[...families.map(q), q(names[0])], [...families.map(q), q(names[1])], [q(names[0])], [q(names[1])]].map((fs) => measure(`${head} ${fs.join(', ')}`, list));
    if (!sa || !sb || !a || !b) { say(`a font the canvas does not read (${head})`); continue; }
    const cp = (c) => [...c].map((x) => `U+${x.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`).join(' ');
    const name = (cs) => `${cs.slice(0, 5).map((c) => `${cp(c)} "${c}"`).join(', ')}${cs.length > 5 ? ` and ${cs.length - 5} more` : ''}`;
    const fell = list.filter((c, i) => Math.abs(sa[i] - sb[i]) > 0.01), past = list.filter((c, i) => Math.abs(sa[i] - sb[i]) <= 0.01 && Math.abs(a[i] - b[i]) <= 0.01 && a[i] > 0 && Math.abs(sa[i] - a[i]) <= 0.01);
    if (fell.length) say(`${name(fell)} not in its faces, drawn by the next one`);
    if (past.length) say(`${name(past)} drawn by the system's own face for it (its emoji font), past every face named`);
  }
  return missing;
}

/* Served from memory on a free local port. */
export async function serveSite(files) {
  const FONT = { '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf' };
  const type = (p) => (p.endsWith('.js') ? 'text/javascript' : p.endsWith('.css') ? 'text/css' : FONT[path.extname(p)] || 'text/html');
  const server = http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\//, '') || 'index.html';
    if (!(p in files)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': type(p) });
    res.end(files[p]);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => new Promise((r) => { server.closeAllConnections(); server.close(r); }) }; // a spare connection never closes itself (Node 22)
}
