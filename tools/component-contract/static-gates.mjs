#!/usr/bin/env node
/*
 * What a generated component can be judged on with no browser, read off the self leg's own markup and sheet
 * (site.mjs drawnAll): the CSS rules its sheet breaks (tools/css-lint/lint.mjs, one key per gate), a stored icon file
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
import { byCodePoint } from '../shared/output.mjs';

const req = createRequire(import.meta.url);
/* Each css-lint gate that reads a sheet, by the key its findings are counted under: code-standard's rule number, and a
   word where one rule has two gates. Those that read a project's own templates or scripts have nothing here to read. */
export const CSS_GATES = {
  'css:4-layers': (s) => L.unlayered(s),
  'css:4-important': (s) => L.important(s),
  'css:5': (s) => [...L.descendantCombinators(s), ...L.reachesPast(s, { prefix: ELEMENT.prefix })],
  'css:9': (s) => L.stateAsAttribute(s),
  'css:11': (s) => L.containerWidthRestated(s),
  'css:16': (s) => (L.colorSchemeMissing(s) ? ['a dark tier and no color-scheme'] : []),
  'css:22-reason': (s) => L.unexplained(s),
  'css:22-token': (s, { lengths, families }) => L.literalTokens(s, lengths, families),
  'css:39': (s) => L.hookCollisions(s),
  'css:40': (s) => L.outlineNone(s),
  'css:42': (s) => L.textBoxHeights(s),
  'css:48': (s) => L.anchorResets(s),
  'css:70': (s) => L.cornerShapeSmoothing(s),
};

const REDUCED = /@media[^{;]*prefers-reduced-motion[^{;]*\{/g;
const familyOf = (prop) => (/^(?:-webkit-)?(transition|animation)(?:-|$)/.exec(prop) || [])[1] || null;
const each = (selector) => selector.split(',').map((s) => s.trim());
/* The motion a sheet and its markup's inline styles give with no reduced form. A declaration has one inside a
   prefers-reduced-motion query, or where one restates its property family at the same selector; a @keyframes, where an
   animation that has one names it. An inline style can hold no query, so its motion never has one. Which of the two
   blocks comes later in the sheet is not read. */
export function unreducedMotion(sheet, markup = '') {
  const css = L.blankComments(sheet, { line: false });
  let outside = '', inside = '', from = 0;
  for (const m of css.matchAll(REDUCED)) {
    if (m.index < from) continue;
    let depth = 1, i = m.index + m[0].length;
    for (; i < css.length && depth; i++) depth += css[i] === '{' ? 1 : css[i] === '}' ? -1 : 0;
    outside += css.slice(from, m.index); inside += `${css.slice(m.index + m[0].length, i - 1)}\n`; from = i;
  }
  outside += css.slice(from);
  const motionIn = (text) => L.parse(text).rules.flatMap((r) => r.decls.filter((d) => familyOf(d.prop) && !/^none\b/.test(d.value)).map((d) => ({ ...d, selector: r.selector })));
  const restated = new Set(L.parse(inside).rules.flatMap((r) => r.decls.filter((d) => familyOf(d.prop)).flatMap((d) => each(r.selector).map((s) => `${s}\0${familyOf(d.prop)}`))));
  const reduced = (d) => each(d.selector).every((s) => restated.has(`${s}\0${familyOf(d.prop)}`));
  const moving = motionIn(outside), kept = [...moving.filter(reduced), ...motionIn(inside)].filter((d) => familyOf(d.prop) === 'animation').flatMap((d) => d.value.split(/[\s,]+/));
  const frames = [...outside.matchAll(/@(?:-webkit-)?keyframes\s+([^\s{]+)/g)].map((m) => m[1]).filter((name) => !kept.includes(name));
  const inline = [...markup.matchAll(/["']?\bstyle["']?\s*:\s*("(?:[^"\\]|\\.)*")/g)].flatMap((m) => motionIn(`style { ${JSON.parse(m[1])} }`));
  return [...moving.filter((d) => !reduced(d)).map((d) => `${d.selector} { ${d.prop}: ${d.value} }`), ...frames.map((n) => `@keyframes ${n}`), ...inline.map((d) => `inline ${d.prop}: ${d.value}`)];
}

/* The stored icon files a component's parts name, at rest and at each variant (to-markup ownIconOf): { refused, missing },
   those its whitelist refuses, and those paths.icons does not hold, which is a gap and no refusal. */
export function iconFilesOf(c, library) {
  const I = library[ICONS];
  if (!I) return { refused: [], missing: [] };
  const ids = new Set([...Object.keys(c.anatomy || {}), ...(c.variants || []).flatMap((v) => Object.keys(v.add || {}))]);
  const files = [...new Set([...ids].flatMap((id) => { const own = ownIconOf(c, id, library); return !own ? [] : own.at ? own.at.map((x) => x.file) : own.files; }))].sort(byCodePoint);
  return { refused: files.filter((f) => I.files.has(f) && !I.svg(f)), missing: files.filter((f) => !I.files.has(f)) };
}

/* Every component drawn, and why each that is not could not be: { drawn: { folder: drawing }, failed: { folder: why } }.
   drawnAll draws all or throws, so a throw is asked again one component at a time. */
export function drawnEach(library, options = {}, draw = drawnAll) {
  try { return { drawn: draw(library, options), failed: {} }; } catch { /* one at a time, below */ }
  const drawn = {}, failed = {};
  for (const { folder } of Object.values(library)) {
    try { Object.assign(drawn, draw(library, { ...options, only: new Set([folder]) })); } catch (e) { failed[folder] = String(e.message || e).split('\n')[0]; }
  }
  return { drawn, failed };
}

/* The gates over `drawn` ({ folder: { sheet, markup } }), for the components `folders` names: { met, judged, rows: { rule: n },
   failing: [folder], quality: { folder: { rule: n } }, found: { folder: { rule: [what] } }, bytes: { folder: { sheet, markup } },
   notJudged: { folder: why }, missing: { folder: [file] } }. `lengths` and `families` are css-lint's tokenLengths and
   boundFamilies of the project. Pure but for the icon files read. */
export function staticOf({ drawn, failed = {} }, library, { folders = Object.values(library).map((c) => c.folder), lengths = new Map(), families = {} } = {}) {
  const byFolder = Object.fromEntries(Object.values(library).map((c) => [c.folder, c]));
  const o = { met: 0, judged: 0, rows: {}, failing: [], quality: {}, found: {}, bytes: {}, notJudged: {}, missing: {} };
  for (const f of folders) {
    const d = drawn[f];
    if (!d || !byFolder[f]) { o.notJudged[f] = failed[f] || 'not drawn'; continue; }
    const icons = iconFilesOf(byFolder[f], library), found = {};
    for (const [rule, gate] of Object.entries(CSS_GATES)) found[rule] = gate(d.sheet, { lengths, families });
    found['svg:refused'] = icons.refused;
    found['motion:not-reduced'] = unreducedMotion(d.sheet, d.markup);
    for (const [rule, xs] of Object.entries(found)) if (!xs.length) delete found[rule];
    if (icons.missing.length) o.missing[f] = icons.missing;
    o.judged++;
    o.found[f] = found;
    o.quality[f] = Object.fromEntries(Object.entries(found).map(([rule, xs]) => [rule, xs.length]));
    o.bytes[f] = { sheet: Buffer.byteLength(d.sheet), markup: Buffer.byteLength(d.markup) };
    for (const [rule, n] of Object.entries(o.quality[f])) o.rows[rule] = (o.rows[rule] || 0) + n;
    if (Object.keys(found).length) o.failing.push(f); else o.met++;
  }
  return o;
}

const summed = (a, b) => { const out = { ...a }; for (const [k, n] of Object.entries(b)) out[k] = (out[k] || 0) + n; return out; };
/* The self leg's accessibility (accessibilityOf's `self`) with these findings added, by component and rule, so one ledger
   line holds both. A component only one of them judged is not judged whole: left out of `quality`, as an unread one is. */
export function withStatic(ax, st) {
  const both = Object.keys(ax.quality).filter((f) => Object.hasOwn(st.quality, f)), failing = [...new Set([...ax.failing, ...both.filter((f) => Object.keys(st.quality[f]).length)])].sort(byCodePoint);
  return { ...ax, failing, met: ax.judged - failing.length, rows: both.reduce((rows, f) => summed(rows, st.quality[f]), ax.rows), quality: Object.fromEntries(both.map((f) => [f, summed(ax.quality[f], st.quality[f])])) };
}
/* qualityLines' lines, each with the bytes of the components it holds: recorded, judged by nothing, and what says the
   line holds these gates (status.mjs lacksQuality). */
export const withBytes = (lines, st) => lines.map((l) => ({ ...l, bytes: Object.fromEntries(Object.keys(l.quality).filter((f) => st.bytes[f]).map((f) => [f, st.bytes[f]])) }));

const totals = (st) => Object.values(st.bytes).reduce((t, b) => ({ sheet: t.sheet + b.sheet, markup: t.markup + b.markup }), { sheet: 0, markup: 0 });
export function staticLine(label, st) {
  const by = Object.entries(st.rows).sort((p, q) => q[1] - p[1] || byCodePoint(p[0], q[0])).map(([rule, n]) => `${n} ${rule} in ${Object.values(st.quality).filter((q) => q[rule]).length}`);
  const t = totals(st), not = Object.entries(st.notJudged), missing = Object.keys(st.missing);
  return `${label} self static: ${st.met} of ${st.judged} judged break no rule${by.length ? `; ${by.join(', ')} component(s)` : ''}; ${t.sheet} bytes of sheet, ${t.markup} of markup, held to nothing${missing.length ? `; ${missing.length} name an icon file paths.icons does not hold (${missing.slice(0, 5).join(', ')})` : ''}${not.length ? `; not judged ${not.length}: ${not.map(([f, why]) => `${f} (${why})`).join(', ')}` : ''}`;
}

/* A project's own: its contracts drawn as the self leg draws them, its tokens and what its specs bind. */
export async function staticOfProject(where, folders) {
  const { contracts } = await import('./official.mjs'), { contractLibrary } = await import('./layers.mjs'), { facesOf } = await import('./faces.mjs'), { autoLinedLibrary } = await import('./line-box.mjs');
  const library = autoLinedLibrary(withProjectIcons(contractLibrary(contracts(where).map(({ folder, contract }) => [folder, contract])), where, { framework: 'web-components' }), facesOf(where));
  const tokens = path.join(where.paths.styles, '_tokens.scss');
  return staticOf(drawnEach(library, { settingsOf: req('../snapshot/projects.cjs').librarySettingsFor(where.paths.components) }), library, { ...(folders && { folders }),
    lengths: L.tokenLengths(fs.existsSync(tokens) ? [fs.readFileSync(tokens, 'utf8')] : []), families: L.boundFamilies(req('../snapshot/store.cjs').readSpecs(where.paths.components).map((x) => x.spec)) });
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2), label = a[0] === '--project' ? a[1] : null, named = a.slice(2);
  if (!label || named.some((x) => x.startsWith('-'))) { console.error('static-gates: --project <label> [component …]'); process.exit(2); }
  const st = await staticOfProject(req('../snapshot/projects.cjs').layout(null, label), named.length ? named : undefined);
  for (const [f, rules] of named.length ? Object.entries(st.found) : []) for (const [rule, xs] of Object.entries(rules)) for (const x of xs) console.log(`${f} ${rule}: ${x}`);
  console.log(staticLine(label, st));
}
