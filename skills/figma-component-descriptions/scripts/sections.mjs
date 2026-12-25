#!/usr/bin/env node
// sections.mjs - SKILL.md step 5: the Behaviour, Composition and Accessibility
// lists of a full-tier description, generated from what the component's interface,
// scripts/composition.js and the toolkit KB's component pages determine (toolkit-standard §D 23). The agent writes
// the purpose paragraph, Usage, Don't and Code gen notes, plus only the lines
// this script names in `unstated.gaps` and `prompts`; it never rewords a generated line.
//
//   node scripts/sections.mjs --composition <composition.js result>.json
//        [--settings <settings>.json] [--file-key <key>] [--language en-GB|en-US]
//        [--context <context document>.md] [--recipes <recipes>.json]
//   node scripts/sections.mjs ... --separator " / "     (virtual sets, step 2c)
//   node scripts/sections.mjs ... --check <descriptions>.json
//
// --composition  composition.js's return value: an array of subjects, each with
//                `name`, `variantCount`, `variantNames`, `parts`, `unstated` and `properties`
// --settings     what `node tools/snapshot/projects.cjs settings <project> <fileKey>`
//                prints: `stateAxis` and `disabledAxis` from its TOKENS, and the
//                resting state as the first option of SCALES[stateAxis]. Absent,
//                no state line is generated and `unstated.gaps` says so. Its `a11yTarget` (absent:
//                WCAG 2.2 AA) decides which WCAG criteria the Accessibility lines cite.
// --file-key     which library's entry of --settings to read; needed only when the
//                settings name more than one library, and refused when it names none of them
// --context      the project's context document: its `Component kinds` table (Set ·
//                Kind, and optional Part · Name · States) maps a set whose name is no KB
//                page to its kind, the text property that names it, and which value of
//                which prop is which state (`Selected=True → aria-pressed`)
// --language     `language` from the context document's audit-settings; absent
//                means en-GB. Only the heading differs between the two.
// --separator    the library's group separator: members of a virtual set (two or more
//                sharing the stem before it) come back as one entry, `ids` and `members`
//                beside it, the union of their lines, each line only some have saying which
// --recipes      what `node tools/snapshot/recipes.cjs --repo <project repo>` prints: a
//                component a stored screen is built on gets a generated Usage line naming
//                those reference screens, so the names follow the snapshot, never a hand copy
// --check        { "<id>": "<descriptionMarkdown>" }: exits 1 naming every
//                generated line a written description lacks or reworded, and
//                every subject the file has no description for.
//
// Prints JSON: [{ id, name, kind, behaviour[], composition[], accessibility[], usage[], markdown, unstated, prompts[] }].
// `unstated` (toolkit-standard §D 15): `gaps` ({ at, kind, why }), what no source settles, so no line says it; and
// `assisted`, the values a rule chose where the source names none: `part` (the KB's part taken) and `WCAG level`.
// `prompts` are what the writer adds or reports that is no unread fact: runtime behaviour, a one-option axis.
// Behaviour also says the size an axis decides, from composition.js's `sizes`.
// Accessibility: one `Key: value (source: …)` line per key, Element · Name · States · Keyboard ·
// Focus, for an interactive component whose kind has a KB page (knowledge/ui/components/<kind>.md,
// its kb-facts block); a key the native element covers is left out. A kind with no page is a gap
// that names the KB gap, never a guess.
// Plain node; its imports are the toolkit's variant-name reader (tools/shared/names.js) and KB
// reader (tools/shared/kb-facts.mjs), skill-standard §A clause H, which bin/get takes with it.
// tests/test-sections.mjs runs it on a fixture.
import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { variantValues } from '../../../tools/shared/names.js';
import { componentBlocks, componentKinds, implicitRole, kindOf, kindPart, kindRow, VOCAB, wcagCriteria } from '../../../tools/shared/kb-facts.mjs';

export const GENERATED_BY = 'skills/figma-component-descriptions/scripts/sections.mjs';
const HEADINGS = { 'en-GB': 'Behaviour', 'en-US': 'Behavior' };

const q = (s) => '`' + s + '`';
// "`A`", "`A` or `B`", "`A`, `B` or `C`" — the joiner is the caller's
const NAMED = 5;   // the variant names one line carries: a paragraph's limit of code spans (tools/toolkit-check/readability.mjs)
const list = (xs, last = 'and') => xs.length < 2 ? xs.map(q).join('') : xs.slice(0, -1).map(q).join(', ') + ' ' + last + ' ' + q(xs[xs.length - 1]);
// A part is ordered by what is said of it: a swap-bound one by its props, never by its default's hidden name.
const shownName = (x) => (x.swappedBy || []).length ? x.swappedBy.join(' ') : x.name;
const byName = (a, b) => shownName(a).localeCompare(shownName(b), 'en');
// A part a swap prop is bound to is said by that prop: its name is only the default's, often another
// library's component, which verify.js cannot know (report 142e3795).
const partRef = (x) => (x.swappedBy || []).length ? 'the ' + list(x.swappedBy) + (x.swappedBy.length > 1 ? " props'" : " prop's") + ' instance' : q(x.name);

// "Size=Small, State=Rest" -> { Size: "Small", State: "Rest" }
// a variant's name as its values: the toolkit's one reader
const axesOf = variantValues;

/*
 * The variants a part appears in, said as a condition on the axes when one
 * says it exactly: every axis whose values among those variants are fewer than
 * the set offers is restricted, and the restriction stands only if the
 * variants it selects are the part's variants and no others. Otherwise the
 * count stands and the run says which.
 */
function conditionOf(part, variantNames) {
  const all = variantNames.map(axesOf);
  const has = new Set(part.variants);
  const mine = variantNames.filter((v) => has.has(v)).map(axesOf);
  const axes = [...new Set(all.flatMap(Object.keys))];
  const restricted = [];
  for (const a of axes) {
    const offered = [...new Set(all.map((v) => v[a]))];
    const held = offered.filter((x) => mine.some((v) => v[a] === x));
    if (held.length < offered.length) restricted.push([a, held]);
  }
  const selects = (v) => restricted.every(([a, held]) => held.includes(v[a]));
  const exact = restricted.length && variantNames.every((name, i) => selects(all[i]) === has.has(name));
  return exact ? 'where ' + restricted.map(([a, held]) => q(a) + ' is ' + list(held, 'or')).join(' and ') : null;
}

/*
 * The size an axis decides: a line only where the variants' sides differ in kind between the
 * axis's options (fixed against growing with the content) and each option builds one size. A
 * Size axis whose options differ only in numbers says nothing here, so no library's existing
 * descriptions gain a line they lack.
 */
function sizeLines(subject, axes) {
  const sizes = subject.sizes || {}, names = subject.variantNames || [];
  if (!names.length || !names.every((v) => sizes[v])) return [];
  const kind = (z) => (z.w === 'hug' ? 'h' : 'f') + (z.h === 'hug' ? 'h' : 'f');
  const say = ({ w, h }) => w !== 'hug' && h !== 'hug' ? w + ' × ' + h
    : w !== 'hug' ? w + ' wide and grows with its content in height'
    : h !== 'hug' ? h + ' high and grows with its content in width' : 'sized by its content';
  const lines = [];
  for (const a of axes) {
    const per = a.options.map((o) => {
      const zs = names.filter((v) => axesOf(v)[a.name] === o).map((v) => sizes[v]);
      return zs.length && zs.every((z) => JSON.stringify(z) === JSON.stringify(zs[0])) ? zs[0] : null;
    });
    if (per.some((z) => !z) || new Set(per.map(kind)).size < 2) continue;
    lines.push('At ' + q(a.name) + ' ' + a.options.map((o, i) => (i ? 'at ' : '') + q(o) + ' it is ' + say(per[i])).join('; '));
  }
  return lines;
}

/*
 * The reference screens built on this component, from the snapshot's screen recipe
 * (tools/snapshot/recipes.cjs `templates`, each with the `names` of its screens). A template is
 * keyed by the name the snapshot records, which can carry a path before the component's own.
 */
function referenceScreens(subject, recipes, gap) {
  const all = (recipes && recipes.templates) || [];
  const exact = all.filter((x) => x.component === subject.name);
  const hits = exact.length ? exact : all.filter((x) => String(x.component).endsWith('/' + subject.name));
  if (hits.length > 1) { gap(subject.name, 'usage', 'which reference screens, since ' + list(hits.map((x) => x.component)) + ' all end in its name'); return []; }
  const t = hits[0];
  return t && (t.names || []).length ? ['Start from the reference screen closest to the new one: ' + list(t.names, 'or')] : [];
}

/*
 * ── Accessibility ──
 * The KB's blocks (tools/shared/kb-facts.mjs componentBlocks) from the toolkit this file is in, read once; null where
 * the pages are not there (a copy taken without them). A page that is there and does not parse is thrown, never hidden.
 */
let KB;
const kbBlocks = () => {
  if (KB !== undefined) return KB;
  try { return (KB = componentBlocks(fileURLToPath(new URL('../../../', import.meta.url)))); } catch (e) { if (e.code === 'ENOENT') return (KB = null); throw e; }
};

/* The project's target (TOKENS.a11yTarget, `WCAG 2.2 AA`): its level read as projects.cjs reads it, its version where it
   names one, absent meaning WCAG 2.2 AA. A criterion is cited only where it is in that version and at or under that
   level (tools/ui-check/vendor/wcag-sc.json, W3C's list). */
const LEVELS = ['A', 'AA', 'AAA'];
function targetOf(a11yTarget, assist) {
  const said = String(a11yTarget || '').trim();
  const level = said.match(/(?<![\w])(A{1,3})(?![\w])/), version = said.match(/\b(2\.[0-2])\b/);
  if (said && !level) assist('WCAG level', said);
  return { version: version ? version[1] : '2.2', level: level ? level[1] : 'AA' };
}
/* Which criterion each key answers to: Name and States 4.1.2 Name, Role, Value; Keyboard 2.1.1 Keyboard; Focus 2.4.7
   Focus Visible and, at AAA, 2.4.13 Focus Appearance. */
const CRITERIA = { name: ['4.1.2'], states: ['4.1.2'], keyboard: ['2.1.1'], focus: ['2.4.7', '2.4.13'] };
const cite = (key, target) => {
  const w = wcagCriteria();
  return CRITERIA[key].filter((sc) => { const c = w.criteria[sc]; return c && c.versions.includes(target.version) && LEVELS.indexOf(c.level) <= LEVELS.indexOf(target.level); });
};
/* Keys every native control answers to: on an element, a part whose keys are only these needs no Keyboard line. */
const NATIVE_KEYS = ['Enter', 'Space', 'Tab', 'Shift+Tab'];
const VISIBLE_NAME = ['content', 'label', 'legend'];
const ON = /^(true|on|yes)$/i, OFF = /^(false|off|no)$/i;
/* A Component kinds Kind that says the set is no interactive kind (a static chip, a state-layer overlay): no section, no gap. */
const NO_KIND = /^(none|-|—|–)$/i;   // componentKinds reads a dash as `none`; a row built by hand may still carry one
/* A nested part by its name as the table writes it: whole (`_Label / Default`), or its base without the private mark and
   the variant (`Label`). */
/* The KB page's primary sources, by the names a reader outside the toolkit knows: the WAI-ARIA APG pattern of the kind
   (`WAI-ARIA APG Button`) and HTML-AAM, else WAI-ARIA 1.2, else MDN. The KB page is how the toolkit holds them, never
   what a description cites. */
const APG = /\/apg\/patterns\/([a-z-]+)\/?$/;
export function sourcesOf(block, kind) {
  const urls = block.sources || [];
  // APG's own titles where a slug's words do not say them
  const TITLES = { 'dialog-modal': 'Dialog (Modal)' };
  const title = (slug) => TITLES[slug] || slug.charAt(0).toUpperCase() + slug.slice(1).replace(/-/g, ' ');
  // the pattern of the kind: its words, singular, the same as the kind's or holding them (`dialog-modal` for
  // `modal-dialog`, `breadcrumb` for `breadcrumbs`); a pattern cited by an example page's URL is not read
  const words = (x) => x.split('-').map((w) => w.replace(/s$/, ''));
  const holds = (a, b) => words(b).every((w) => words(a).includes(w));
  const pats = urls.map((u) => (u.match(APG) || [])[1]).filter(Boolean);
  const same = pats.filter((x) => holds(x, kind) && holds(kind, x));
  const apg = same.length ? same : pats.filter((x) => holds(x, kind));
  const out = apg.map((x) => 'WAI-ARIA APG ' + title(x));
  if (urls.some((u) => /\/html-aam-/.test(u))) out.push('HTML-AAM');
  if (!out.length && urls.some((u) => /\/wai-aria-1\.2\//.test(u))) out.push('WAI-ARIA 1.2');
  if (!out.length && urls.some((u) => /developer\.mozilla\.org/.test(u))) out.push('MDN');
  return out;
}
/* What a line the project's Component kinds row decided cites: the document it lives in. */
const CONTEXT = 'design system context';
const partNamed = (parts, n) => parts.find((x) => x.name === n) || parts.find((x) => x.name.split(/\s*\/\s*/)[0].replace(/^[_.]+/, '').trim().toLowerCase() === String(n).toLowerCase());

/* A States entry's attribute as written: a bare one is its true state, so only beside a true-ish value; any other value
   names the attribute's own (`aria-pressed=false`). Null where it cannot be said. */
function attrOf(attr, value) {
  const [k, v] = attr.split('=');
  if (v !== undefined) return k.startsWith('aria-') ? k + '="' + v + '"' : k + '="' + v + '"';
  if (value !== null && value !== true && !ON.test(String(value))) return null;
  return k.startsWith('aria-') ? k + '="true"' : k;
}

function accessibility(subject, props, { stateAxis, disabledAxis, restState, pointerStates, kinds, a11yTarget, blocks }, gap, assist) {
  const row = kindRow(subject.name, kinds);
  if (row && NO_KIND.test(row.kind || '')) return { kind: null, lines: [] };
  const hinted = props.some((p) => (p.name === stateAxis && p.type === 'VARIANT') || p.name === disabledAxis);
  if (!blocks) { if (hinted || row) gap(subject.name, 'accessibility', 'the KB\'s component pages (knowledge/ui/components) are not beside this script, so the section is not generated'); return { kind: null, lines: [] }; }
  const kind = kindOf(subject.name, blocks, kinds);
  if (!kind) {
    if (row && row.kind) gap(subject.name, 'accessibility', 'KB gap, no page for kind `' + row.kind + '`: write each line from primary sources (APG, HTML-AAM, WCAG 2.2) citing them, or "no source", and file a draft kb-facts block (SKILL.md step 5)');
    else if (hinted) gap(subject.name, 'accessibility', 'no KB kind for `' + subject.name + '`: record it in the context document\'s Component kinds table (Set → Kind); a kind the KB has no page for is a KB gap');
    return { kind: null, lines: [] };
  }
  const block = blocks[kind];
  const keyed = (p) => p.keys.length > 0 || p.pseudo.includes(':focus-visible');
  // (Part `none`: the set's root is only a box, so the section is of the layer the row's Layers name)
  const boxed = !!row && row.part === 'none', at = kindPart(row, block.parts, kind);
  for (const l of (row && row.layers) || []) if (!block.parts.some((p) => p.part === l.part)) gap(l.layer, 'accessibility', 'Component kinds gives the `' + l.layer + '` layer the part `' + l.part + '`, which the KB\'s ' + kind + ' has not (it has ' + list(block.parts.map((p) => p.part)) + ')');
  if (!at) { gap(subject.name, 'accessibility', 'Component kinds says the set\'s root is no part of the ' + kind + ' (Part `none`), and its Layers name no layer that is one: add `<layer> → <part>`'); return { kind, lines: [] }; }
  const { part, layer } = at;
  if (row && row.part && !boxed && part.part !== row.part) gap(row.part, 'accessibility', 'the KB\'s ' + kind + ' has no part `' + row.part + '` (it has ' + list(block.parts.map((p) => p.part)) + ')');
  // neither the part recorded nor the kind's own: the one taken by rule is said
  if ((boxed ? row.layers.length > 1 : part.part !== ((row && row.part) || kind)) && block.parts.length > 1) assist('part', kind + ' > ' + part.part);
  // a part that takes no focus takes no keys, no focus line and no states
  const focusable = keyed(part);
  // (a state the row gives a layer inside, `on <layer>`, is that layer's, whatever the part described takes)
  const inside = (e) => !!e.on && e.on !== 'root';
  const mapped = (row && row.states) || [];
  if (!focusable && !hinted && !mapped.some(inside)) return { kind, lines: [] };
  const target = targetOf(a11yTarget, assist);
  const kb = sourcesOf(block, kind);
  const src = (key, extra = []) => ' (source: ' + [...kb, ...extra].concat(key ? cite(key, target).map((c) => 'WCAG ' + c) : []).join('; ') + ')';
  const lines = [];

  // the role only where the element does not already have it (HTML-AAM's implicit role, aria-query's elementRoles)
  const role = part.role && (!part.element || implicitRole(part.element) !== part.role) ? part.role : null;
  lines.push('Element: ' + (part.element ? q(part.element) + (role ? ', role ' + q(role) : '') : 'role ' + q(part.role)) + (boxed ? ', on the ' + q(layer) + ' layer' : '') + src(null, boxed ? [CONTEXT] : []));

  const texts = props.filter((p) => p.type === 'TEXT').map((p) => p.name);
  const via = part.name.find((n) => VISIBLE_NAME.includes(n));
  const holding = (t) => (via === 'content' ? 'its content, the ' + q(t) + ' text property' : 'a ' + q(via || 'label') + ' holding the ' + q(t) + ' text property');
  const holdingPart = (x) => (via === 'content' ? 'its content, the ' + q(x.name) + ' part\'s text' : 'a ' + q(via || 'label') + ' holding the ' + q(x.name) + ' part\'s text');
  const parts = subject.parts || [];
  // a label or legend drawn as a nested part in every variant (`_Label / Default`) is the visible name, ahead of the
  // set's own text properties (a field's Value and Helper text name nothing); one a boolean hides is not always there
  const own = via && via !== 'content' && parts.find((x) => x.inEvery && !(x.toggledBy || []).length && partNamed([x], via));
  if (boxed) {
    // (the set's own text properties may be any layer's, so the name is what the KB's part takes, on that layer)
    if (row.name) gap(row.name, 'accessibility', 'Component kinds names `' + row.name + '` for the name, and its Part `none` says the set\'s root is no part: nothing there takes a name');
    if (part.name.length) lines.push('Name: ' + list(part.name, 'or').replace(q('content'), 'its content') + ', on the ' + q(layer) + ' layer' + src('name'));
  } else if (row && row.name) {
    const named = !texts.includes(row.name) && partNamed(parts, row.name);
    if (/^aria-label$/i.test(row.name)) lines.push('Name: an ' + q('aria-label') + ' set in code' + src('name', [CONTEXT]));
    else if (/^aria-labelledby$/i.test(row.name)) lines.push('Name: an ' + q('aria-labelledby') + ' pointing at the visible label, set in code' + src('name', [CONTEXT]));
    else if (texts.includes(row.name)) lines.push('Name: ' + holding(row.name) + src('name', [CONTEXT]));
    else if (named) lines.push('Name: ' + holdingPart(named) + src('name', [CONTEXT]));
    else gap(row.name, 'accessibility', 'Component kinds names `' + row.name + '` for the name, which is no text property or nested part of the set');
  } else if (part.name.length) {
    const rest = part.name.filter((n) => !VISIBLE_NAME.includes(n));
    if (own) lines.push('Name: ' + holdingPart(own) + src('name'));
    else if (via && texts.length === 1) lines.push('Name: ' + holding(texts[0]) + src('name'));
    else if (via && texts.length > 1) gap(subject.name, 'accessibility', 'which text property names it, of ' + list(texts, 'or') + ' (a Name in Component kinds)');
    else if (rest.length) lines.push('Name: ' + list(rest, 'or') + (via ? ', as it shows no text' : '') + src('name'));
    else lines.push('Name: a ' + q(via) + ' outside the component' + src('name'));
  }

  if (focusable || mapped.some(inside)) {
    // what the KB's part takes for a state: the native attribute where it has the pseudo-class, else the aria one
    const takes = (s) => (part.pseudo.includes(':' + s) ? s : (part.aria.find((a) => a.split('=')[0] === 'aria-' + s) || null));
    const takesList = () => (part.aria.length || part.pseudo.length ? list([...part.aria, ...part.pseudo], 'or') : 'none');
    // a state-axis option code supplies as a pseudo-class (the settings' pointerStates, else one the part's pseudo-classes name)
    const pointer = (o) => (pointerStates ? pointerStates.includes(o) : part.pseudo.some((x) => x.slice(1).startsWith(o.toLowerCase())));
    const byAttr = new Map();   // one entry per attribute: every value that sets it, in the order met
    const add = (attr, said) => { const a = byAttr.get(attr) || byAttr.set(attr, []).get(attr); if (!a.includes(said)) a.push(said); };
    let fromRow = false;
    for (const e of mapped) if (!props.some((p) => p.name === e.prop)) gap(e.prop, 'accessibility', 'Component kinds maps `' + e.prop + '`, which is no prop of the set');
    for (const p of props.filter((p) => p.type === 'VARIANT' || p.type === 'BOOLEAN')) {
      const mine = mapped.filter((e) => e.prop === p.name);
      const values = p.type === 'BOOLEAN' ? ['true', 'false'] : p.options;
      const s = p.name === disabledAxis ? 'disabled' : /^[a-z]+$/i.test(p.name) ? p.name.toLowerCase() : null;
      if (!focusable && !mine.some(inside)) continue;
      const isState = p.name === stateAxis || mine.length || (s && (takes(s) || VOCAB.aria.includes('aria-' + s)));
      if (!isState) continue;
      for (const v of values) {
        // (a value the table names is said whatever it is; else the rest and off values are no state, and on the state
        // axis Disabled is the one attribute: any other option code supplies is a pointer state)
        const exact = mine.filter((e) => e.value === v || (p.type === 'BOOLEAN' && (v === 'true' ? ON : OFF).test(e.value || '')));
        if (!exact.length && (p.name === stateAxis ? v === restState || (!/^disabled$/i.test(v) && pointer(v)) : OFF.test(v))) continue;
        const said = q(p.name) + '=' + q(v);
        // (every entry of the value: one value may set a state on several layers; a boolean's is written `True` or `true`)
        const entries = exact.length ? exact : mine.filter((e) => e.value === null);
        for (const entry of entries) {
          const attr = attrOf(entry.attr, entry.value === null ? (p.type === 'BOOLEAN' ? true : v) : entry.value);
          if (boxed && !inside(entry)) gap(p.name + '=' + v, 'accessibility', 'Component kinds maps ' + said + ' to `' + entry.attr + '` on the set\'s root, which its Part `none` says is no part: name the layer that takes it, `' + entry.attr + ' on <layer>`');
          else if (attr) { fromRow = true; add(q(attr) + (inside(entry) ? ' on the ' + q(entry.on) + ' layer' : ''), said); } else gap(p.name + '=' + v, 'accessibility', 'Component kinds maps ' + said + ' to a bare `' + entry.attr + '`, which says its true state: write `' + entry.attr + '=<value>`');
        }
        if (entries.length || !focusable) continue;
        // the state the value names: the prop's own for a true-ish value, else the value's (Indeterminate, Disabled)
        const st = p.name !== stateAxis && (p.type === 'BOOLEAN' || ON.test(v)) ? s : /^[a-z]+$/i.test(v) ? v.toLowerCase() : null;
        const attr = st && (p.name !== stateAxis || st === 'disabled') ? takes(st) : null;
        if (attr) add(q(attrOf(attr, true)) + (boxed ? ' on the ' + q(layer) + ' layer' : ''), said);
        else gap(p.name + '=' + v, 'accessibility', 'which state ' + said + ' is: the KB\'s ' + kind + ' takes ' + takesList() + (p.name === stateAxis ? ', or a pointer state (pointerStates)' : '') + ' (a States entry in Component kinds)');
      }
    }
    const states = [...byAttr].map(([attr, who]) => who.join(' or ') + ' → ' + attr);
    if (states.length) lines.push('States: ' + states.join('; ') + src('states', fromRow ? [CONTEXT] : []));
    if (focusable && part.keys.length && !(part.element && part.keys.every((k) => NATIVE_KEYS.includes(k)))) lines.push('Keyboard: ' + part.keys.map(q).join(', ') + src('keyboard'));
    if (focusable && cite('focus', target).length) lines.push('Focus: a visible focus indicator (source: ' + cite('focus', target).map((c) => 'WCAG ' + c).join('; ') + ')');
  }
  return { kind, lines };
}

export { componentKinds };
export function sections(subject, { stateAxis = null, stateless = false, disabledAxis = null, restState = null, pointerStates = null, language = 'en-GB', recipes = null, kinds = null, a11yTarget = null, blocks = kbBlocks() } = {}) {
  if (!HEADINGS[language]) throw new Error('generated lists are English (en-GB or en-US); for ' + language + ' they are written by hand');
  const gaps = [], assisted = {}, prompts = [];
  const gap = (at, kind, why) => gaps.push({ at, kind, why });
  const assist = (kind, at) => (assisted[kind] = assisted[kind] || []).push(at);
  if (subject.error) return { id: subject.id, name: subject.name || null, kind: null, behaviour: [], composition: [], accessibility: [], usage: [], markdown: '', unstated: { gaps: [{ at: subject.id, kind: 'interface', why: subject.error }], assisted }, prompts };
  if (!Array.isArray(subject.properties)) gap(subject.name, 'interface', 'the interface could not be read (Figma refused the set\'s definitions): both lists are written by hand');
  const props = subject.properties || [];
  const parts = (subject.parts || []).slice();

  // ── Behaviour ──
  const behaviour = [];
  for (const p of props.filter((p) => p.type === 'VARIANT' && p.name !== stateAxis && p.name !== disabledAxis)) {
    if (p.options.length < 2) { prompts.push('the ' + q(p.name) + ' axis has one option: an interface defect, reported rather than documented'); continue; }
    behaviour.push('The ' + q(p.name) + ' axis offers ' + list(p.options));
  }
  behaviour.push(...sizeLines(subject, props.filter((p) => p.type === 'VARIANT' && p.name !== stateAxis && p.name !== disabledAxis && p.options.length > 1)));
  for (const p of props.filter((p) => p.type === 'BOOLEAN' && p.name !== disabledAxis)) {
    // (two parts one swap prop is bound to, with different defaults, are one instance to the reader)
    const shown = [...new Set(parts.filter((x) => (x.toggledBy || []).includes(p.name)).sort(byName).map(partRef))];
    const own = ((subject.shows || {})[p.name] || []).slice().sort((a, b) => a.localeCompare(b, 'en'));
    if (own.length) shown.push('the ' + list(own) + (own.length > 1 ? ' layers' : ' layer'));
    if (shown.length) behaviour.push('The ' + q(p.name) + ' boolean shows or hides ' + (shown.length < 2 ? shown[0] : shown.slice(0, -1).join(', ') + ' and ' + shown[shown.length - 1]));
    if (!subject.shows) gap(p.name, 'behaviour', 'which layers the ' + q(p.name) + ' boolean shows or hides (this composition was saved before layers were read: run composition.js again)');
    else if (!shown.length) gap(p.name, 'behaviour', 'what the ' + q(p.name) + ' boolean shows or hides (no layer carries it)');
  }
  const state = stateAxis && props.find((p) => p.type === 'VARIANT' && p.name === stateAxis);
  const disabled = disabledAxis && props.find((p) => (p.type === 'VARIANT' || p.type === 'BOOLEAN') && p.name === disabledAxis);
  if (props.some((p) => p.type === 'VARIANT') && !stateAxis && !stateless) gap(subject.name, 'behaviour', 'no stateAxis setting: the interactive-states line is not generated');
  let states = null;
  if (state) {
    if (restState && state.options.includes(restState)) states = state.options.filter((o) => o !== restState);
    else gap(stateAxis, 'behaviour', 'the resting state of ' + q(stateAxis) + ' is not known (SCALES.' + stateAxis + '[0]): the interactive-states line is not generated');
  }
  const CODE = 'managed by code and not applied in static designs';
  if (states && states.length) behaviour.push('Interactive states on the ' + q(stateAxis) + ' axis (' + states.map(q).join(', ') + ')' + (disabled ? ' and ' + q(disabledAxis) : '') + ' are ' + CODE);
  else if (disabled) behaviour.push('The ' + q(disabledAxis) + ' state is ' + CODE);
  prompts.push('Behaviour: runtime behaviour the code owns (opening, animation, focus, sorting), if any');

  // ── Composition ──
  const composition = [];
  const names = subject.variantNames || null;
  const ordered = parts.filter((x) => x.inEvery).sort(byName).concat(parts.filter((x) => !x.inEvery).sort(byName));
  for (const x of ordered) {
    const by = x.swappedBy || [];
    let line = by.length ? 'The ' + list(by) + (by.length > 1 ? ' props swap' : ' prop swaps') + ' a nested instance' : 'Contains ' + q(x.name);
    if (!x.inEvery) {
      const cond = names ? conditionOf(x, names) : null;
      if (cond) line += ' ' + cond;
      else {
        // no axis condition selects exactly these: they are named, by whichever side is shorter, while a line can hold them
        const not = (names || []).filter((v) => !x.variants.includes(v)), few = not.length && not.length < x.variants.length ? not : x.variants;
        if (few.length <= NAMED) line += (few === not ? ' in every variant except ' : ' in ') + list(few);
        else {
          line += ' in ' + x.variants.length + (names ? ' of ' + names.length : '') + ' variants';
          gap(x.name, 'composition', 'what selects the variants holding ' + q(x.name) + ' (no axis condition does, and they are too many to name in a line): ' + (few === not ? 'every variant except ' : '') + list(few));
        }
      }
    }
    if ((x.toggledBy || []).length) line += ', revealed by the ' + list(x.toggledBy) + ' prop';
    if (!composition.includes(line)) composition.push(line);
  }
  for (const p of props.filter((p) => p.type === 'INSTANCE_SWAP'))
    if (!parts.some((x) => (x.swappedBy || []).includes(p.name))) {
      composition.push('The ' + q(p.name) + ' prop swaps a nested instance');
      gap(p.name, 'composition', 'what the ' + q(p.name) + ' prop swaps (no nested component is bound to it)');
    }
  for (const p of props.filter((p) => p.type === 'SLOT'))
    composition.push('The ' + q(p.name) + ' slot takes any custom content, passed in rather than hardcoded');
  for (const g of ((subject.unstated || {}).gaps || []).filter((x) => x.kind === 'nested instance'))
    gap(g.at, g.kind, g.why + ': reported, never documented');

  const a11y = accessibility(subject, props, { stateAxis, disabledAxis, restState, pointerStates, kinds, a11yTarget, blocks }, gap, assist);
  const usage = referenceScreens(subject, recipes, gap);
  return { id: subject.id, name: subject.name, kind: a11y.kind, behaviour, composition, accessibility: a11y.lines, usage, markdown: markdownOf(behaviour, composition, a11y.lines, usage, language), unstated: { gaps, assisted }, prompts };
}

/*
 * A virtual set (SKILL.md step 2c): one description for every member, built from the union of
 * their generated lines. A line every member has stands as it is; a line only some have says
 * which subparts, by the name after the stem ("in the `Default` subpart"), so no axis one member
 * has is claimed for the set. Lines keep the order they first appear in, member by member.
 */
export function union(results, separator, language = 'en-GB') {
  const sep = String(separator);
  const sub = (r) => r.name.slice(r.name.indexOf(sep) + sep.length).trim();
  const stem = results[0].name.slice(0, results[0].name.indexOf(sep)).trim();
  const merge = (key) => {
    const seen = new Map();
    for (const r of results) for (const l of r[key]) (seen.get(l) || seen.set(l, []).get(l)).push(sub(r));
    return [...seen].map(([l, who]) => who.length === results.length ? l
      : l + ' (in the ' + list(who) + (who.length > 1 ? ' subparts' : ' subpart') + ')');
  };
  const behaviour = merge('behaviour'), composition = merge('composition'), accessibility = merge('accessibility'), usage = merge('usage');
  // what every member shares is said once; the rest says whose it is
  const shared = (of, said) => {
    const out = [], all = results.map((r) => of(r).map((x) => JSON.stringify(x)));
    results.forEach((r, i) => of(r).forEach((x, j) => {
      const common = all.every((l) => l.includes(all[i][j]));
      if (!common) out.push(said(sub(r), x)); else if (i === 0) out.push(x);
    }));
    return out;
  };
  const whose = (who, x) => who + ': ' + x;
  const gaps = shared((r) => r.unstated.gaps, (who, g) => ({ ...g, at: whose(who, g.at) }));
  const assisted = Object.fromEntries([...new Set(results.flatMap((r) => Object.keys(r.unstated.assisted)))].map((k) => [k, shared((r) => r.unstated.assisted[k] || [], whose)]));
  const prompts = shared((r) => r.prompts, whose);
  prompts.push('the purpose paragraph opens with the group, not a member, and names each subpart and what it is for (guide, "Writing for a virtual set")');
  const kinds = [...new Set(results.map((r) => r.kind))];
  return { id: results[0].id, ids: results.map((r) => r.id), name: stem, members: results.map((r) => r.name), kind: kinds.length === 1 ? kinds[0] : null, behaviour, composition, accessibility, usage, markdown: markdownOf(behaviour, composition, accessibility, usage, language), unstated: { gaps, assisted }, prompts };
}

// The generated sections in the description's order; the writer's Usage lines follow the generated one.
function markdownOf(behaviour, composition, accessibility, usage, language) {
  const md = [];
  if (behaviour.length) md.push('## ' + HEADINGS[language], ...behaviour.map((l) => '- ' + l), '');
  if (composition.length) md.push('## Composition', ...composition.map((l) => '- ' + l), '');
  if (accessibility.length) md.push('## Accessibility', ...accessibility.map((l) => '- ' + l), '');
  if (usage.length) md.push('## Usage', ...usage.map((l) => '- ' + l), '');
  return md.join('\n').trim();
}

// Subjects whose names share a stem before the separator, two or more of them: the virtual sets.
export function virtualGroups(subjects, separator) {
  const by = new Map();
  for (const s of subjects) {
    const i = s.name ? s.name.indexOf(separator) : -1;
    if (i < 1 || s.error) continue;
    const stem = s.name.slice(0, i).trim();
    (by.get(stem) || by.set(stem, []).get(stem)).push(s);
  }
  return [...by.values()].filter((g) => g.length > 1);
}

// Every generated line a written description lacks under its heading, verbatim.
export function check(markdown, generated, language = 'en-GB') {
  const section = (h) => {
    // every section under that heading: a writer's own `## Usage` may sit beside the generated one
    return String(markdown || '').split(/\n(?=## )/).filter((s) => s.replace(/^\n+/, '').startsWith('## ' + h + '\n') || s.trim() === '## ' + h)
      .flatMap((m) => m.split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2).trim()));
  };
  const missing = [];
  for (const [h, lines] of [[HEADINGS[language], generated.behaviour], ['Composition', generated.composition], ['Accessibility', generated.accessibility || []], ['Usage', generated.usage || []]]) {
    const have = section(h);
    for (const l of lines) if (!have.includes(l)) missing.push(h + ': ' + l);
  }
  return missing;
}

// What a settings file printed by projects.cjs gives this script.
// One component's: its own state axis where the settings name one (variants.stateAxes, by the one resolver), at rest at that axis's own first option.
export function settingsOf(opts, name) {
  if (!opts.stateAxes) return opts;
  const { stateAxisIn } = createRequire(import.meta.url)('../../../tools/snapshot/projects.cjs'), stateAxis = stateAxisIn(opts, name);
  // (said to have none: its own line says null, so a library's axis would not be taken for it)
  return { ...opts, stateAxis, restState: restOf(opts.scales, stateAxis), stateless: stateAxisIn({ ...opts, stateAxis: 'any' }, name) === null };
}
const restOf = (scales, axis) => (axis && Array.isArray((scales || {})[axis]) ? scales[axis][0] : null);
export function settingsFrom(printed, fileKey) {
  const keys = Object.keys(printed || {});
  const k = fileKey || (keys.length === 1 ? keys[0] : null);
  if (!k || !printed[k]) throw new Error('name the library with --file-key: ' + keys.join(', '));
  const t = printed[k].TOKENS || {}, scales = printed[k].SCALES || {};
  // (the project's accessibility target and the state-axis options code supplies, where its TOKENS say them)
  return { stateAxis: t.stateAxis || null, disabledAxis: t.disabledAxis || null,
           restState: restOf(scales, t.stateAxis), ...(t.stateAxes && { stateAxes: t.stateAxes, scales }),
           ...(t.a11yTarget && { a11yTarget: t.a11yTarget }), ...(Array.isArray(t.pointerStates) && { pointerStates: t.pointerStates }) };
}

if (process.argv[1] && (() => { try { return realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const arg = (n) => { const i = args.indexOf(n); return i > -1 ? args[i + 1] : null; };
  // a missing or unreadable input is one line naming it, never a stack (as tools/figma-audit/scores.mjs)
  const json = (f) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch (e) { console.error(`${f}: ${e.code === 'ENOENT' ? 'no such file' : e.code === 'EISDIR' ? 'a folder, not a file' : 'not JSON (' + e.message + ')'}`); process.exit(1); } };
  const text = (f) => { try { return readFileSync(f, 'utf8'); } catch (e) { console.error(`${f}: ${e.code === 'ENOENT' ? 'no such file' : e.code === 'EISDIR' ? 'a folder, not a file' : e.message}`); process.exit(1); } };
  if (!arg('--composition')) { console.error('usage: sections.mjs --composition <file> [--settings <file>] [--file-key <key>] [--language en-GB|en-US] [--context <file>] [--recipes <file>] [--check <file>] [--separator <sep>]'); process.exit(2); }
  let kinds = null;
  try { kinds = arg('--context') ? componentKinds(text(arg('--context'))) : null; } catch (e) { console.error(`${arg('--context')}: ${e.message}`); process.exit(1); }
  const opts = Object.assign(arg('--settings') ? settingsFrom(json(arg('--settings')), arg('--file-key')) : {}, { language: arg('--language') || 'en-GB', recipes: arg('--recipes') ? json(arg('--recipes')) : null, kinds });
  const subjects = [].concat(json(arg('--composition')));
  let out = subjects.map((s) => Object.assign({ generatedBy: GENERATED_BY }, sections(s, settingsOf(opts, s.name))));
  // --separator: each virtual set's members become one entry, their union (step 2c)
  if (arg('--separator')) {
    const groups = virtualGroups(subjects, arg('--separator'));
    const grouped = new Set(groups.flat().map((s) => s.id));
    out = out.filter((g) => !grouped.has(g.id)).concat(groups.map((g) => Object.assign({ generatedBy: GENERATED_BY },
      union(g.map((s) => out.find((o) => o.id === s.id)), arg('--separator'), opts.language))));
  }
  if (arg('--check')) {
    const written = json(arg('--check'));
    // a virtual set's text is checked on every member, each of which carries it
    const each = out.flatMap((g) => (g.ids || [g.id]).map((id) => Object.assign({}, g, { id, name: g.ids ? g.name + ' (' + id + ')' : g.name })));
    const absent = each.filter((g) => !(g.id in written));
    const bad = each.flatMap((g) => g.id in written ? check(written[g.id], g, opts.language).map((m) => g.name + ' — ' + m) : []);
    for (const g of absent) console.log('missing: ' + (g.name || g.id) + ' (' + g.id + ') has no description in ' + arg('--check'));
    for (const b of bad) console.log('missing or reworded: ' + b);
    if (absent.length) console.log(absent.length + ' subject(s) with no description');
    console.log(bad.length ? bad.length + ' generated line(s) not in the written descriptions' : 'every generated line is in its description');
    process.exit(bad.length || absent.length ? 1 : 0);
  }
  console.log(JSON.stringify(out, null, 2));
}
