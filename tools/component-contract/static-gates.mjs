#!/usr/bin/env node
/*
 * What a generated component can be judged on with no browser, read off the self leg's own markup and sheet
 * (site.mjs drawnAll): the CSS rules its sheet breaks (tools/css-lint/lint.mjs, every gate that reads a sheet, keyed by its
 * own name there; css-lint's README says the rule each holds), a stored icon file
 * the markup's own whitelist refuses (to-markup svgTree), and motion with no reduced form. Its result has the shape of
 * eval-report.mjs accessibilityOf's one leg, so withStatic adds it to that leg and the same ledger line and the same
 * judge (reading-gate.mjs qualityWorse) hold it. A component that could not be drawn is not judged, with its reason,
 * and has no `quality`: never a pass. Bytes are recorded and judged by nothing: the judge refuses any count that grows,
 * so one byte would refuse a land, and no settings file states a budget.
 *
 *   node static-gates.mjs --project <label> [component …]     prints it; writes nothing
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import * as L from '../css-lint/lint.mjs';
import { ELEMENT, drawnAll } from './site.mjs';
import { ICONS, ownIconOf, withProjectIcons } from './to-markup.mjs';
import { placedOf } from './layers.mjs';
import { BASE } from './to-code.mjs';
import { byCodePoint } from '../shared/output.mjs';
import { cssWide } from '../shared/web-names.mjs';
import { splitTop } from '../parity/values.mjs';
import { qualityLines } from './eval-report.mjs';

const req = createRequire(import.meta.url), { rulesOf } = req('../tokens/sheet.cjs');
/* What css-lint exports that has no compiled sheet of attribute-named parts to judge, and why. Every other function it
   exports is a gate here, so one added there runs here at once, and test-static-gates.mjs fails until it has its case. */
export const NOT_A_SHEET = {
  blankComments: 'a reader', parse: 'a reader', blocksIn: 'a reader', blockOf: 'a reader', boundFamilies: 'a reader', tokenLengths: 'a reader', hiddenGlobally: 'a reader',
  reaching: 'class naming; parts named by attribute are descendantCombinators and reachesPast', unexplainedIndented: 'indented Sass',
  hiddenByScript: 'markup', emptyLabels: 'markup', presentationalAttrs: 'markup', variantCollisions: 'markup', unhidden: 'markup',
  scriptHides: 'a script', modifiedClicks: 'a script', inlineScriptForks: 'a script', needlessClient: 'a script', functionProps: 'a script',
};
/* The gates that ask more than the sheet. A dark tier is this sheet's to answer for only where nothing served with it
   (`beside`: to-code's BASE and the project's tokens) declares a color-scheme. */
const ASKS = {
  reachesPast: (s) => L.reachesPast(s, { prefix: ELEMENT.prefix }),
  stateAsAttribute: (s, { contract }) => L.stateAsAttribute(s, req('../snapshot/projects.cjs').heldStates(contract)),
  literalTokens: (s, { lengths, families }) => L.literalTokens(s, lengths, families),
  colorSchemeMissing: (s, { beside }) => (L.colorSchemeMissing(s) && L.colorSchemeMissing(`${beside}\n${s}`) ? ['a dark tier and no color-scheme'] : []),
};
export const CSS_GATES = Object.fromEntries(Object.entries(L).filter(([name, f]) => typeof f === 'function' && !Object.hasOwn(NOT_A_SHEET, name)).map(([name, f]) => [`css:${name}`, ASKS[name] || ((s) => f(s))]));

/* A media query's words, a parenthesis kept whole, spelled one way (its words take any case and spacing). */
function wordsOf(query) {
  const out = [''];
  let depth = 0;
  for (const ch of query.toLowerCase()) {
    if (ch === '(') depth++; else if (ch === ')') depth--;
    if (/\s/.test(ch)) { if (!depth && out.at(-1)) out.push(''); else if (depth) out[out.length - 1] += ' '; } else out[out.length - 1] += ch;
  }
  return out.filter(Boolean).map((w) => w.replace(/\s+/g, ' ').replace(/ ?([:()]) ?/g, (m, c) => (c === ':' ? ':' : c === '(' ? m.trimEnd() : m.trimStart())));
}
const both = (xs) => (xs.includes(false) ? false : xs.includes(null) ? null : true), either = (xs) => (xs.includes(true) ? true : xs.includes(null) ? null : false), flip = (x) => (x === null ? null : !x);
const split = (words, by) => words.reduce((o, w) => { if (w === by) o.push([]); else o.at(-1).push(w); return o; }, [[]]);
/* Whether a media query holds on a screen where the person's motion preference is `now` (`reduce` or `no-preference`):
   true, false, or null where it hangs on what is not known here (a width). `given`: conditions known to hold. Media
   Queries 5: `not` before a media type negates the whole query and before a parenthesis that alone, `and` beside `or`
   is no query (§3); `prefers-reduced-motion` with no value asks for `reduce` (§2.4.2, §12.1). */
function holds(words, now, given) {
  if (given.has(words.join(' '))) return true;
  if (words[0] === 'only') return holds(words.slice(1), now, given);
  if (words[0] === 'not') return words.length === 2 || !(words[1] || '(').startsWith('(') ? flip(holds(words.slice(1), now, given)) : null;
  const and = split(words, 'and'), or = split(words, 'or');
  if (and.length > 1 || or.length > 1) return and.length > 1 && or.length > 1 ? null : and.length > 1 ? both(and.map((x) => holds(x, now, given))) : either(or.map((x) => holds(x, now, given)));
  const [word = ''] = words;
  if (words.length !== 1) return null;
  if (!word.startsWith('(')) return word.includes('(') ? null : word === 'all' || word === 'screen';
  const inner = wordsOf(word.slice(1, -1));
  if (inner.some((w) => w.startsWith('('))) return holds(inner, now, given);
  const [name, value = 'reduce'] = inner.join(' ').split(':');
  return name === 'prefers-reduced-motion' && ['reduce', 'no-preference'].includes(value) ? value === now : null;
}
const queriesOf = (at) => (/^@media\b/i.test(at) ? splitTop(at.slice('@media'.length)).map(wordsOf).filter((q) => q.length) : null);
const listed = (queries) => queries.map((q) => q.join(' ')).join(', ');
/* The same of every at-rule a block sits in: a layer is no condition, one that is no media query is known only where given. */
const applies = (ats, now, given = new Set()) => both(ats.map((at) => { const qs = queriesOf(at); return !qs ? given.has(at) || null : !qs.length || given.has(listed(qs)) || either(qs.map((q) => holds(q, now, given))); }));
/* What holds wherever a block's declarations do: each at-rule it sits in, and each part of a lone query joined by `and`. */
const givenBy = (ats) => new Set(ats.flatMap((at) => { const qs = queriesOf(at); return !qs ? [at] : [listed(qs), ...(qs.length === 1 && qs[0][0] !== 'not' && !qs[0].includes('or') ? split(qs[0].filter((w) => w !== 'only'), 'and').map((x) => x.join(' ')) : [])]; }));
/* A sheet's blocks (tokens/sheet.cjs rulesOf), a style rule's with its declarations: { selector, decls, ats, frames }, and
   `under`: 'reduced' where it holds only for who asks for less motion, 'free' only for who does not, else 'any'. */
const blocksOf = (sheet) => rulesOf(sheet).flatMap(({ prelude, within, own }) => {
  const chain = [...within, prelude], ats = chain.filter((x) => x.startsWith('@') && !/^@layer\b/.test(x)), frames = /^@(?:-webkit-)?keyframes\s+(\S+)/.exec(prelude), selector = chain.filter((x) => !x.startsWith('@')).at(-1);
  if (frames) ats.pop(); else if (!selector || ats.some((x) => /^@(?:-webkit-)?keyframes\b/.test(x))) return [];
  const less = applies(ats, 'reduce'), free = applies(ats, 'no-preference');
  return [{ selector, ats, frames: frames && frames[1], decls: frames ? [] : (L.parse(`x { ${own} }`).rules[0] || { decls: [] }).decls, under: free === false && less !== false ? 'reduced' : less === false && free !== false ? 'free' : 'any' }];
});
const familyOf = (prop) => (/^(?:-webkit-)?(transition|animation)(?:-|$)/.exec(prop) || [])[1] || null;
/* What a declaration makes of its family's motion: true where it stops it (`none`, or every duration at most the base
   block's own 0.01ms, knowledge: accessibility in code, "The base block"), false where it gives one, or one it does not
   state as a number or that is another rule's or its parent's to say (`inherit`, `revert`, `revert-layer`: css-cascade-5
   §7.3), null where it says neither (a delay, an easing). A shorthand with no duration has the initial 0s. */
const ELSEWHERE = cssWide([], ['initial', 'unset']);
const NEAR_ZERO_MS = 0.01;
function stops({ prop, value }) {
  const v = value.replace(/\s*!\s*important$/, ''), own = prop.replace(/^-webkit-/, '');
  if (/-(?:property|name)$/.test(own)) return v === 'none' ? true : ELSEWHERE(v) ? false : null;
  if (own !== familyOf(prop) && !own.endsWith('-duration')) return null;
  if (ELSEWHERE(v)) return false;
  return v.replace(/\([^()]*\)/g, (m) => m.replace(/,/g, ' ')).split(',').every((x) => { const t = /(?<![\w.-])(\d*\.?\d+)(m?s)(?![\w-])/i.exec(x); return t ? Number(t[1]) * (t[2].toLowerCase() === 's' ? 1000 : 1) <= NEAR_ZERO_MS : !/var\(/.test(x); });
}
const each = (selector) => selector.split(',').map((s) => s.trim().replace(/^\*(?=::)/, ''));
/* The motion a sheet and its markup's inline styles give with no reduced form. A declaration has one inside a
   `no-preference` query, where a reduced-motion one stops its property family at the same selector (`stops`: a block that
   gives another motion is no reduced form, and motion given there alone is said too; one that holds only under more than
   the preference, a print sheet or a width, is one only for motion under the same), or where a universal rule in
   `beside` (the base the sheet is served with) does, `!important`, as the base layer loses to the sheet's without it
   (knowledge: accessibility in code, the base block); a @keyframes, where an animation that has one names it. An inline
   style can hold no query, so only that universal rule reduces it. Which of two blocks comes later is not read. */
export function unreducedMotion(sheet, markup = '', beside = '') {
  const blocks = blocksOf(sheet), key = (s, d) => `${s}\0${familyOf(d.prop)}`;
  const movesIn = (list) => list.flatMap((r) => r.decls.filter((d) => familyOf(d.prop) && !/^none\b/.test(d.value)).map((d) => ({ ...d, selector: r.selector, ats: r.ats || [] })));
  const motionIn = (under) => movesIn(blocks.filter((r) => r.under === under));
  const saysOf = (list, keep) => list.flatMap((r) => r.decls.flatMap((d) => { const is = familyOf(d.prop) && keep(d) ? stops(d) : null; return is === null ? [] : each(r.selector).map((s) => ({ at: key(s, d), is, ats: r.ats })); }));
  const own = saysOf(blocks, () => true), universal = saysOf(blocksOf(beside), (d) => /!\s*important$/.test(d.value));
  // (whether the blocks for who asks for less leave it stopped where `given` holds, in the order written: a later
  // declaration of the family that gives motion takes back what an earlier one stopped)
  const stopped = (says, at, given) => says.filter((x) => x.at === at && applies(x.ats, 'no-preference', given) !== true)
    .reduce((is, x) => { const on = applies(x.ats, 'reduce', given); return x.is ? is || on === true : is && on === false; }, false);
  // (a universal rule reaches a pseudo-element only by its name: `*` matches none)
  const reduced = (d) => { const given = givenBy(d.ats); return each(d.selector).every((s) => stopped(own, key(s, d), given) || stopped(universal, key((/::[\w-]+$/.exec(s) || ['*'])[0], d), given)); };
  const moving = motionIn('any'), less = motionIn('reduced'), said = new Set(moving.flatMap((d) => each(d.selector).map((s) => key(s, d))));
  const only = less.filter((d) => stops(d) === false && !reduced(d) && !each(d.selector).every((s) => said.has(key(s, d))));
  const kept = [...moving.filter(reduced), ...less, ...motionIn('free')].filter((d) => familyOf(d.prop) === 'animation').flatMap((d) => d.value.split(/[\s,]+/));
  const frames = blocks.filter((r) => r.frames && r.under === 'any').map((r) => r.frames).filter((name) => !kept.includes(name));
  const inline = [...markup.matchAll(/["']?\bstyle["']?\s*:\s*("(?:[^"\\]|\\.)*")/g)].flatMap((m) => movesIn(L.parse(`style { ${JSON.parse(m[1])} }`).rules));
  return [...moving.filter((d) => !reduced(d)).map((d) => `${d.selector} { ${d.prop}: ${d.value} }`), ...only.map((d) => `under reduced motion ${d.selector} { ${d.prop}: ${d.value} }`), ...frames.map((n) => `@keyframes ${n}`), ...inline.filter((d) => !reduced(d)).map((d) => `inline ${d.prop}: ${d.value}`)];
}

/* The stored icon files a component's parts name, at rest and at each variant (to-markup ownIconOf): { refused, missing,
   unread }: those its whitelist refuses; those paths.icons does not hold, a gap and no refusal; and the parts whose file
   nothing names, so none was read: an icon given no size that says which, or, with no icon store at all, a placed
   component the library does not hold, which may be one. */
export function iconFilesOf(c, library) {
  const I = library[ICONS], parts = [[null, c.anatomy || {}], ...(c.variants || []).map((v) => [v, v.add || {}])];
  const ids = [...new Set(parts.flatMap(([, add]) => Object.keys(add)))];
  if (!I) return { refused: [], missing: [], unread: ids.filter((id) => parts.some(([, add]) => add[id] && add[id].kind === 'instance' && !placedOf(library, add[id]))) };
  const own = ids.map((id) => [id, ownIconOf(c, id, library)]).filter(([, o]) => o);
  const filesIn = (o) => (o.at ? o.at.map((x) => x.file) : o.files), refused = (f) => I.files.has(f) && !I.svg(f), missing = (f) => !I.files.has(f);
  const files = [...new Set(own.flatMap(([, o]) => filesIn(o)))].sort(byCodePoint);
  // (one refused by ownIconOf for no file it names, the call known, is one whose size nothing says)
  return { refused: files.filter(refused), missing: files.filter(missing), unread: own.filter(([, o]) => !o.at && (!o.files.length || (I.call && !o.files.some((f) => refused(f) || missing(f))))).map(([id]) => id) };
}

/* Every component drawn, and why each that is not could not be: { drawn: { folder: drawing }, failed: { folder: why } }.
   drawnAll draws all or throws, so a throw is asked again one component at a time, of those `options.only` names (a Set
   of folders), else of all. */
export function drawnEach(library, options = {}, draw = drawnAll) {
  try { return { drawn: draw(library, options), failed: {} }; } catch { /* one at a time, below */ }
  const drawn = {}, failed = {};
  for (const { folder } of Object.values(library).filter((c) => !options.only || options.only.has(c.folder))) {
    try { Object.assign(drawn, draw(library, { ...options, only: new Set([folder]) })); } catch (e) { failed[folder] = String(e.message || e).split('\n')[0]; }
  }
  return { drawn, failed };
}

/* The gates over `drawn` ({ folder: { sheet, markup } }), for the components `folders` names: { met, judged, rows: { rule: n },
   failing: [folder], quality: { folder: { rule: n } }, found: { folder: { rule: [what] } }, bytes: { folder: { sheet, markup } },
   notJudged: { folder: why }, missing: { folder: [file] }, notRun: { folder: [rule] } }. A component is met only where it
   breaks no rule and every gate ran on it: one with a gate not run is judged, held to what ran, and never met. `lengths` is css-lint's tokenLengths of the project and
   `families` its boundFamilies of each component's own spec, by folder: a number equal to a token only another component
   binds is a coincidence. With no length, no binding in any spec of the library (never of those named alone: one component is judged the same whatever is judged beside it), or no spec read of the component's own, the token gate has
   nothing to compare, and is said as not run, never as passed; so is the icon gate where a file it names is not there. `beside` is what is served with every sheet. Pure but for the icon files read. */
export function staticOf({ drawn, failed = {} }, library, { folders = Object.values(library).map((c) => c.folder), lengths = new Map(), families = {}, beside = BASE } = {}) {
  const byFolder = Object.fromEntries(Object.values(library).map((c) => [c.folder, c]));
  const o = { met: 0, judged: 0, rows: {}, failing: [], quality: {}, found: {}, bytes: {}, notJudged: {}, missing: {}, notRun: {} };
  const bound = lengths.size > 0 && Object.values(families).some((x) => Object.keys(x || {}).length);
  for (const f of folders) {
    const d = drawn[f];
    if (!d || !byFolder[f]) { o.notJudged[f] = failed[f] || 'not drawn'; continue; }
    const icons = iconFilesOf(byFolder[f], library), found = {};
    for (const [rule, gate] of Object.entries(CSS_GATES)) found[rule] = gate(d.sheet, { lengths, families: families[f] || {}, beside, contract: byFolder[f] });
    found['svg:refused'] = icons.refused;
    found['motion:not-reduced'] = unreducedMotion(d.sheet, d.markup, beside);
    for (const [rule, xs] of Object.entries(found)) if (!xs.length) delete found[rule];
    if (icons.missing.length) o.missing[f] = icons.missing;
    const notRun = [...(bound && families[f] ? [] : ['css:literalTokens']), ...(icons.missing.length || icons.unread.length ? ['svg:refused'] : [])];
    if (notRun.length) o.notRun[f] = notRun;
    o.judged++;
    o.found[f] = found;
    o.quality[f] = Object.fromEntries(Object.entries(found).map(([rule, xs]) => [rule, xs.length]));
    o.bytes[f] = { sheet: Buffer.byteLength(d.sheet), markup: Buffer.byteLength(d.markup) };
    for (const [rule, n] of Object.entries(o.quality[f])) o.rows[rule] = (o.rows[rule] || 0) + n;
    if (Object.keys(found).length) o.failing.push(f); else if (!notRun.length) o.met++;
  }
  return o;
}

/* Every rule these gates run, by the name `quality` counts it under: on a ledger line (`rules`), so a line written before
   a gate existed is never read as clean of it (reading-gate.mjs unheldRule). */
export const STATIC_RULES = [...Object.keys(CSS_GATES), 'svg:refused', 'motion:not-reduced'];

const summed = (a, b) => { const out = { ...a }; for (const [k, n] of Object.entries(b)) out[k] = (out[k] || 0) + n; return out; };
/* The self leg's accessibility (accessibilityOf's `self`) with these findings added, by component and rule, so one ledger
   line holds both. A component only one of them judged is not judged whole: left out of `quality`, as an unread one is, and
   out of `judged` where accessibility alone found it clean (`noStatic` counts those), never met on half its rules; one
   a static gate did not run on is judged and never met (`notWhole` counts those that break nothing). */
export function withStatic(ax, st) {
  const both = Object.keys(ax.quality).filter((f) => Object.hasOwn(st.quality, f)), failing = [...new Set([...ax.failing, ...both.filter((f) => Object.keys(st.quality[f]).length)])].sort(byCodePoint);
  const noStatic = Object.keys(ax.quality).filter((f) => !both.includes(f) && !ax.failing.includes(f)).length, judged = ax.judged - noStatic;
  const notWhole = both.filter((f) => (st.notRun || {})[f] && !failing.includes(f)).length;
  return { ...ax, failing, judged, noStatic, notWhole, met: judged - failing.length - notWhole, rows: both.reduce((rows, f) => summed(rows, st.quality[f]), ax.rows), quality: Object.fromEntries(both.map((f) => [f, summed(ax.quality[f], st.quality[f])])) };
}
/* qualityLines' lines, each with the bytes of the components it holds: recorded, judged by nothing, and what says the
   line holds these gates (status.mjs lacksQuality); and where a gate did not run on one, or an icon file it names is not
   there, `notRun` and `missing`, so what the line says of it is never read as whole. */
export const withBytes = (lines, st) => lines.map((l) => {
  const of = (by) => Object.fromEntries(Object.keys(l.quality).filter((f) => (by || {})[f]).map((f) => [f, by[f]])), notRun = of(st.notRun), missing = of(st.missing);
  return { ...l, bytes: of(st.bytes), ...(Object.keys(notRun).length && { notRun }), ...(Object.keys(missing).length && { missing }) };
});

/* A round's accessibility lines, one per ledger set: accessibility and these gates as one (withStatic, qualityLines,
   withBytes), the rules run, and `read`, each component's own reading key, what binds the line to the readings it
   judged (status.mjs lacksQuality). `before` and `after` are readingKeysNow's `self` around the judging: a reading that
   moved between the two binds none (null). `ax` is accessibilityOf's `self`, `st` staticOf's, `stale` the components
   whose reading is stale. Pure. Tested by test-static-gates.mjs. */
export const qualityRoundLines = (label, at, sets, { ax, st, stale = [], before = {}, after = {} }) => withBytes(qualityLines(label, withStatic(ax, st), at, sets, stale), st)
  .map((l) => ({ ...l, rules: STATIC_RULES, read: Object.fromEntries(Object.keys(l.quality).map((c) => [c, before[c] && before[c] === after[c] ? before[c] : null])) }));

const totals = (st) => Object.values(st.bytes).reduce((t, b) => ({ sheet: t.sheet + b.sheet, markup: t.markup + b.markup }), { sheet: 0, markup: 0 });
export function staticLine(label, st) {
  const by = Object.entries(st.rows).sort((p, q) => q[1] - p[1] || byCodePoint(p[0], q[0])).map(([rule, n]) => `${n} ${rule} in ${Object.values(st.quality).filter((q) => q[rule]).length}`);
  const t = totals(st), not = Object.entries(st.notJudged), missing = Object.keys(st.missing), unrun = Object.values(st.notRun).flat().reduce((o, r) => ({ ...o, [r]: (o[r] || 0) + 1 }), {});
  return `${label} self static: ${st.met} of ${st.judged} judged break no rule, every gate run${by.length ? `; ${by.join(', ')} component(s)` : ''}; ${t.sheet} bytes of sheet, ${t.markup} of markup, held to nothing${Object.keys(unrun).length ? `; not run, nothing to read, so not met: ${Object.entries(unrun).map(([r, n]) => `${r} on ${n}`).join(', ')}` : ''}${missing.length ? `; ${missing.length} name an icon file paths.icons does not hold (${missing.slice(0, 5).join(', ')})` : ''}${not.length ? `; not judged ${not.length}: ${not.map(([f, why]) => `${f} (${why})`).join(', ')}` : ''}`;
}

/* A project's own: its contracts drawn as the self leg draws them, its tokens and what its specs bind. */
export async function staticOfProject(where, folders) {
  const { contracts } = await import('./official.mjs'), { contractLibrary } = await import('./layers.mjs'), { facesOf } = await import('./faces.mjs'), { autoLinedLibrary } = await import('./line-box.mjs');
  const library = autoLinedLibrary(withProjectIcons(contractLibrary(contracts(where).map(({ folder, contract }) => [folder, contract])), where, { framework: 'web-components' }), facesOf(where));
  const tokens = path.join(where.paths.styles, '_tokens.scss'), tokensCss = fs.existsSync(tokens) ? fs.readFileSync(tokens, 'utf8') : '';
  return staticOf(drawnEach(library, { settingsOf: req('../snapshot/projects.cjs').librarySettingsFor(where.paths.components), ...(folders && { only: new Set(folders) }) }), library, { ...(folders && { folders }),
    beside: `${BASE}\n${tokensCss}`, lengths: L.tokenLengths([tokensCss]), families: Object.fromEntries(req('../snapshot/store.cjs').readSpecs(where.paths.components).map((x) => [x.folder, L.boundFamilies([x.spec])])) });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  const a = process.argv.slice(2), label = a[0] === '--project' ? a[1] : null, named = a.slice(2);
  if (!label || named.some((x) => x.startsWith('-'))) { console.error('static-gates: --project <label> [component …]'); process.exit(2); }
  const st = await staticOfProject(req('../snapshot/projects.cjs').layout(null, label), named.length ? named : undefined);
  for (const [f, rules] of named.length ? Object.entries(st.found) : []) for (const [rule, xs] of Object.entries(rules)) for (const x of xs) console.log(`${f} ${rule}: ${x}`);
  console.log(staticLine(label, st));
}
