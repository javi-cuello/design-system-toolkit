#!/usr/bin/env node
/*
 * tools/shared/kb-facts.mjs — the knowledge base's facts a tool reads, and the
 * one check that they keep their shape (toolkit-standard §D 21, §D 10).
 *
 *   componentBlocks(root) → { <kind>: block } from each page in
 *                          knowledge/ui/components: the one fenced `kb-facts`
 *                          JSON block it holds
 *   blockIn(text)        → the block one page's text holds, or null: what a judgement takes of a page
 *                          (the reading gate keys a page by it, at a commit too)
 *   factIds(root)        → [{ id, page, section, tag, text }] for every tagged
 *                          item of the two accessibility pages, each ending in
 *                          `<!-- id: <page>.<section>.<n> -->`
 *   validate(root)       → [error, …]; empty when every block and id is sound
 *   componentKinds(md)   → { <set name>: { kind, part, name, states } } from a context document's
 *                          `Component kinds` tables (Set · Kind, optional Part · Name · States · Layers, the last
 *                          `<layer> → <part>` entries, given as `layers` on a row that states them). Part `none`: the
 *                          set's own root is no part of the kind, a box round the layers that are. A States entry's
 *                          `on <layer>` gives the state to that layer, `on` in the entry; without it, to the root
 *   kindRow(name, kinds) → a set's row in them, by its name or its name's slug, or null
 *   slugOf(name), kindOf(name, blocks, kinds) → the kind a component is: its Component kinds row's,
 *                          where it has one (the project outranks a name), else the page its name names
 *                          as a slug (`Text input` → text-input), or null (tools/parity, the descriptions skill)
 *   kindPart(row, parts, kind) → { part, layer }: the one part of its kind a set is described and audited as: its row's
 *                          Part, else the kind's own, else the first with a key or a focus style, else the first; `layer`
 *                          null. Part `none`: the first part with a key or a focus style its Layers name, else the first
 *                          they name, and its `layer`; null where they name none. The markup takes no such fallback
 *                          (component-contract/control-kinds.mjs)
 *   implicitRole(selector) → the role HTML-AAM gives a kb-facts `element` (aria-query's elementRoles; HTML_ARIA's for an
 *                                element aria-query lacks), or null
 *   variants(part)       → [{ when, …part }] each of a part's `or` forms merged over it ([] for none)
 *
 * A block:
 *   { "kind": "<the page's file name>",
 *     "parts": [{ "part", "element", "role", "name": [], "aria": [], "pseudo": [], "keys": [], "focus": [], "or"?: [] }],
 *     "sources": ["https://…"] }
 * `element` is the native element (a CSS selector such as `input[type=checkbox]`)
 * or null; `role` the ARIA role it has or is given, or null; one of the two is
 * set. `name` lists where the accessible name comes from, preferred first.
 * `aria`, `pseudo` and `keys` list what the part takes in any of the forms the
 * page owns (a toggle button's `aria-pressed`, a menu button's
 * `aria-expanded`): a reader treats them as what to cover, not as required on
 * every instance. Which of `aria` are states and which properties is WAI-ARIA 1.2's
 * own marking, in the vocabulary's `states` (ariaSplit), never a second list on a page.
 * A key is a named key, F1 to F12, a letter (`A`), `*` or `Printable` (any character typed), after up to two
 * modifiers in the order Control, Alt, Meta, Shift (`Control+Shift+Home`). A fact the page's prose states and these
 * lists cannot hold is added to the list, never left off the block unsaid.
 * `focus` says how keyboard focus reaches the part, preferred first, where a
 * pattern allows two (APG, "Keyboard Navigation Inside Components"): "self", the
 * part is a tab stop of its own; "roving", it is one of a set whose single tab
 * stop moves among them (roving tabindex): the items carry it, and so does the
 * composite whose script manages them (a native radio group's fieldset, which the
 * browser manages, takes []); "active-descendant", the part holds DOM focus and
 * points at its active item with aria-activedescendant: the composite carries it
 * (a listbox, a combobox), never the item, and only on a role WAI-ARIA lets take
 * aria-activedescendant (aria-roles.json; it also lets row and group take it, so
 * the check refuses a role, never an item on a permitted one); "script", the part is no tab stop and takes focus
 * only when code moves it there (tabindex="-1": a dialog's title, focused on open); [] no focus.
 * Required on every part; written 2026-12-23 for the contract's semantics (S15).
 * `or`, optional, lists the part's other forms: each `{ "when": "<condition>", … }` states any of element, role,
 * name, aria, pseudo, keys and focus, and a key it states replaces the part's while one it leaves out is inherited
 * (variants(part) merges them). `when` is one of WHEN: "href", the instance has a destination (a button that
 * navigates is an `a[href]`). A form states at least one key besides `when`, never `part` or `or`, and two forms of a
 * part never share a `when`; the merged form is checked as a part is. Written 2026-12-24, after the markup generator
 * wrote a navigating button as <button>, losing its href, because no fact said a control may be a link.
 * An id is frozen once written: a new item takes the section's next number,
 * and a removed item's number is never reused. Written 2026-12-04 for the
 * coverage guard, which counts what a component must do from here rather than
 * from its own copy.
 *
 * Roles, aria attributes and pseudo-classes are checked against the closed
 * lists in kb-facts-vocab.json, read from WAI-ARIA 1.2 and MDN.
 *
 * A fact may point at the spec rules it restates, after its id: `<!-- id: <id> spec: <pointer> [<pointer> …] -->`.
 * The pointer grammar, all of it (anything else is unresolvable, and red):
 *
 *   axe:<rule-id>                a rule id of the pinned axe-core (tools/ui-check/vendor/axe.min.js)
 *   aria:<role>.<prop>           <prop> (aria-…) in aria-query's roles.get(role).requiredProps or .props
 *   aria:<role>.context-<role2>  <role2> in the role's requiredContextRole
 *   aria:<role>.owns-<role2>     <role2> in the role's requiredOwnedElements
 *   aria:<role>.childrenPresentational   the role's childrenPresentational is true
 *   wcag:<sc>                    a success criterion of WCAG 2.2 (W3C's wcag.json, vendored as wcag-sc.json: its
 *                                source and version are in the file), e.g. wcag:1.4.11; 4.1.1, obsolete in 2.2, is red
 *
 * An axe pointer resolves only to a rule axe tags wcag* (normative); one tagged best-practice or experimental alone is
 * red: it is no spec rule, and a fact restating it stays guidance with no pointer.
 *
 * A line that only cites WCAG or code-standard numbers, and states no fact of its own, says so before any pointer:
 * `<!-- id: <id> kind: cite -->` (KINDS); coverage.mjs counts it as no cell.
 *
 * aria-query is read through tools/ui-check/vendor/aria-roles.json, made from its pinned package (`--aria-from`). Each
 * source's version is in one place: axe's and aria-query's in vendor/package.json, WCAG's in wcag-sc.json.
 * validate checks each pointer's shape; `--spec` that it resolves; coverage.mjs counts the fact covered where a test
 * tags each of its pointers (`// covers spec: …`).
 *
 * Run as a script, it prints each error and exits 1 if there is one; with --spec, each pointer that does not resolve.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

export const COMPONENTS = 'knowledge/ui/components';
export const A11Y_PAGES = { 'code-a11y': 'knowledge/code/accessibility.md', 'design-a11y': 'knowledge/ui/design/accessibility.md' };

const FENCE = /^```kb-facts\n([\s\S]*?)\n```$/gm;
const TAGGED = /^- \[(strong|moderate|weak|contested|required)\] /;
const ID = /\s<!-- id: ([a-z0-9-]+(?:\.[a-z0-9-]+)+)(?: kind: ([a-z]+))?(?: spec: ([^>]*?))? -->$/;
export const KINDS = ['cite'];
/* A fact's pointers, in the grammar the header gives: the forms, and the role each aria pointer names. */
export const SPEC = /^(axe:[a-z0-9-]+|aria:[a-z]+\.(aria-[a-z]+|context-[a-z]+|owns-[a-z]+|childrenPresentational)|wcag:\d+\.\d+\.\d+)$/;
const ROLES_FILE = new URL('../ui-check/vendor/aria-roles.json', import.meta.url);
const WCAG_FILE = new URL('../ui-check/vendor/wcag-sc.json', import.meta.url);
export const VOCAB = JSON.parse(fs.readFileSync(new URL('./kb-facts-vocab.json', import.meta.url), 'utf8'));
const ROLES = new Set(VOCAB.roles), ARIA = new Set(VOCAB.aria), PSEUDO = new Set(VOCAB.pseudo);
// what gives an element its accessible name (https://www.w3.org/TR/html-aam-1.0/#accessible-name-and-description-computation)
const NAMES = new Set(['content', 'label', 'aria-labelledby', 'aria-label', 'title', 'alt', 'legend', 'caption', 'figcaption']);
// a key as the header gives it: up to two modifiers in one order, so a chord has one spelling, then one key
const KEY = /^(?!(?:[A-Z][a-z]+\+){3})(Control\+)?(Alt\+)?(Meta\+)?(Shift\+)?(Enter|Space|Tab|Escape|ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Home|End|PageUp|PageDown|Delete|Backspace|Printable|F[1-9]|F1[0-2]|[A-Z]|\*)$/;
const PART_KEYS = ['part', 'element', 'role', 'name', 'aria', 'pseudo', 'keys', 'focus'];
export const WHEN = ['href'];
/* Each of a part's `or` forms merged over it, as a part with its `when`: a key the form states replaces the part's. */
export function variants(part) {
  const { or, ...base } = part || {};
  return (Array.isArray(or) ? or : []).map((v) => ({ ...base, ...v }));
}
export const FOCUS = ['self', 'roving', 'active-descendant', 'script'];
const STATES = new Set(VOCAB.states);
/* A part's aria split by WAI-ARIA 1.2's own marking: { states, properties }, each as the page wrote it. */
export const ariaSplit = (part) => {
  const a = (part && part.aria) || [];
  return { states: a.filter((x) => STATES.has(x.split('=')[0])), properties: a.filter((x) => !STATES.has(x.split('=')[0])) };
};

const unix = (text) => text.replace(/\r\n?/g, '\n');
const read = (root, rel) => unix(fs.readFileSync(path.join(root, rel), 'utf8'));
const pages = (root) => fs.readdirSync(path.join(root, COMPONENTS)).filter((f) => f.endsWith('.md')).sort();

function blocksOf(text) {
  return [...text.matchAll(FENCE)].map((m) => m[1]);
}

/* The scanner's optional constant, `const KBLOCKS = {…};` ahead of its script, so a live scan checks what a component's
   kind needs (skills/figma-components-audit/scanner/audit.js); "" where the pages cannot be read, and the scanner says
   so. One builder for the dashboard's service and a session's audit: the session's had none, and its scans skipped
   the kind checks (2026-12-09). */
export function kbConstant(root) {
  try { return `const KBLOCKS = ${JSON.stringify(componentBlocks(root))};\n`; } catch { return ''; }
}

export function blockIn(text) {
  const [body] = blocksOf(unix(text));
  return body ? JSON.parse(body) : null;
}
export function componentBlocks(root) {
  const out = {};
  for (const f of pages(root)) {
    const block = blockIn(read(root, `${COMPONENTS}/${f}`));
    if (block) out[f.replace(/\.md$/, '')] = block;
  }
  return out;
}

/* The kind a component is: its row in the project's Component kinds, where it has one (a row naming a kind the knowledge
   base has no page for is null: a KB gap, never the name's guess), else the page its name names, as a slug
   (`Text input` → text-input). The scanner (skills/figma-components-audit/scanner/audit.js) runs these three and kindPart in Figma,
   which imports nothing, written in by sync-kind-rule.mjs: keep them to
   what Figma's sandbox runs (hasOwnProperty, not Object.hasOwn). */
export const slugOf = (name) => String(name || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export function kindRow(name, kinds) {
  if (!kinds) return null;
  if (Object.prototype.hasOwnProperty.call(kinds, name)) return kinds[name];
  const slug = slugOf(name), key = Object.keys(kinds).find((k) => slugOf(k) === slug);
  return key ? kinds[key] : null;
}
export function kindOf(name, blocks, kinds = null) {
  const row = kindRow(name, kinds);
  if (row && row.kind) return Object.prototype.hasOwnProperty.call(blocks, row.kind) ? row.kind : null;
  const slug = slugOf(name);
  return Object.prototype.hasOwnProperty.call(blocks, slug) ? slug : null;
}

export function kindPart(row, parts, kind) {
  const named = (n) => parts.find((p) => p.part === n);
  const keyed = (p) => (p.keys || []).length > 0 || (p.pseudo || []).includes(':focus-visible');
  if (row && row.part === 'none') {
    const placed = (row.layers || []).filter((l) => named(l.part));
    const at = placed.find((l) => keyed(named(l.part))) || placed[0];
    return at ? { part: named(at.part), layer: at.layer } : null;
  }
  const part = (row && row.part && named(row.part)) || named(kind) || parts.find(keyed) || parts[0];
  return part ? { part, layer: null } : null;
}
/* One row of a table split into its cells, as every table of the document is (projects.cjs cells): a `|` in a set's own
   name, in backticks or escaped, is text. Audit lite's copy of componentKinds runs beside its own copy of `cells`. */
const splitRow = (line) => createRequire(import.meta.url)('../snapshot/projects.cjs').cells(line);
/* `Prop=Value → attr` entries, `;`-separated, as a Component kinds States cell writes them (backticks gone); `… → attr on
   <layer>` where a layer inside takes it, never the set's own root. */
export function statesOf(cell) {
  return String(cell || '').split(';').map((e) => e.trim()).filter(Boolean).map((e) => {
    const m = e.match(/^(.+?)(?:\s*=\s*(.+?))?\s*(?:→|->)\s*(\S+)(?:\s+on\s+(.+))?$/);
    if (!m) throw new Error('Component kinds: a States entry is `Prop=Value → attribute`, or `Prop=Value → attribute on layer`, not `' + e + '`');
    return { prop: m[1].trim(), value: m[2] ? m[2].trim() : null, attr: m[3], ...(m[4] && { on: m[4] }) };
  });
}
/* `layer → part` entries, `;`-separated, as a Component kinds Layers cell writes them (backticks gone): which part of the
   kind each layer is, so no part is ever matched by a layer's name. A part may be several words (`close button`); a second
   arrow is two entries with no `;` between them, refused. */
export function layersOf(cell) {
  const out = String(cell || '').split(';').map((e) => e.trim()).filter(Boolean).map((e) => {
    const m = e.match(/^(.+?)\s*(?:→|->)\s*(.+)$/);
    if (!m || /→|->/.test(m[2])) throw new Error('Component kinds: a Layers entry is `layer → part`, not `' + e + '`');
    return { layer: m[1], part: m[2] };
  });
  const twice = out.find((x, i) => out.findIndex((y) => y.layer === x.layer) < i);
  if (twice) throw new Error('Component kinds: a Layers cell gives `' + twice.layer + '` two parts');
  return out;
}
/* Every `Component kinds` table of a context document (one per library section, or one for the project), merged. */
export function componentKinds(markdown) {
  const lines = String(markdown || '').replace(/\r\n?/g, '\n').split('\n');
  const out = {};
  lines.forEach((l, at) => {
    if (!/^#{2,6}\s+Component kinds\s*$/i.test(l)) return;
    let i = at + 1;
    while (i < lines.length && !lines[i].trim().startsWith('|')) { if (/^#{1,6}\s/.test(lines[i])) return; i++; }
    if (i >= lines.length) return;
    const cells = (x) => splitRow(x).map((c) => c.trim().replace(/`/g, '').replace(/\\([\\|])/g, '$1'));
    const head = cells(lines[i]).map((h) => h.toLowerCase());
    if (!head.includes('set') || !head.includes('kind')) throw new Error('Component kinds: the table needs a Set and a Kind column, it has ' + head.join(', '));
    for (let j = i + 2; j < lines.length && lines[j].trim().startsWith('|'); j++) {
      const c = cells(lines[j]);
      const get = (n) => (head.indexOf(n) > -1 ? c[head.indexOf(n)] || '' : '');
      if (!get('set') || /^\{.*\}$/.test(get('set'))) continue;
      // a dash says the set is no interactive kind, as `none` does (slugOf would read it as no Kind at all)
      const layers = layersOf(get('layers'));
      out[get('set')] = { kind: /^[-–—]$/.test(get('kind')) ? 'none' : get('kind') ? slugOf(get('kind')) : null, part: /^none$/i.test(get('part')) ? 'none' : get('part') || null, name: get('name') || null, states: statesOf(get('states')), ...(layers.length && { layers }) };
    }
  });
  return out;
}

/* The implicit role of a kb-facts element selector (`button`, `a[href]`, `input[type=checkbox]`; a list's first), from
   aria-query's elementRoles: the entry of that tag whose attribute conditions the selector meets, the most specific
   first. Null for a selector of no plain tag. */
export function implicitRole(selector, roles = ariaRoles()) {
  const m = String(selector || '').split(',')[0].trim().match(/^([a-z][a-z0-9]*)((?:\[[^\]]+\])*)$/);
  if (!m) return null;
  const attrs = Object.fromEntries([...m[2].matchAll(/\[([a-z-]+)(?:=([^\]]+))?\]/g)].map(([, k, v]) => [k, v === undefined ? true : v.replace(/^["']|["']$/g, '')]));
  const meets = (a) => (a.constraints || []).includes('undefined') ? !(a.name in attrs)
    : a.value !== undefined ? attrs[a.name] === a.value : a.name in attrs;
  /* aria-query's entries first; an element it holds no entry for is read from HTML_ARIA's. */
  const of = (list) => list.filter(([e]) => e.name === m[1]);
  const own = of(roles.elements || []);
  const hits = (own.length ? own : of(HTML_ARIA.elements)).filter(([e]) => e.attributes.every(meets)).sort((a, b) => b[0].attributes.length - a[0].attributes.length);
  return hits.length ? hits[0][1][0] : null;
}

/* The implicit roles aria-query 5.3.2's elementRoles lacks, each from ARIA in HTML's document conformance table, in
   elementRoles' shape: its version and its row's words beside each. Read by implicitRole only for an element aria-query
   holds no entry for, so its own entries stay the one source where they exist. */
export const HTML_ARIA = {
  source: 'ARIA in HTML, W3C Recommendation 11 August 2026, https://www.w3.org/TR/2026/REC-html-aria-20260811/ (section 4, document conformance requirements)',
  elements: [
    /* svg: "role=graphics-document as defined by SVG AAM". */
    [{ name: 'svg', attributes: [] }, ['graphics-document']],
  ],
};

function idsOf(text, prefix, rel) {
  const out = [];
  let section = '';
  for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
    if (line.startsWith('## ')) section = line.slice(3);
    const t = line.match(TAGGED);
    if (!t) continue;
    const id = line.match(ID);
    out.push({ id: id ? id[1] : null, page: rel, prefix, section, tag: t[1], text: line.replace(ID, ''), kind: id && id[2] ? id[2] : null, spec: id && id[3] ? id[3].trim().split(/\s+/) : [] });
  }
  return out;
}

export function factIds(root) {
  return Object.entries(A11Y_PAGES).flatMap(([prefix, rel]) => idsOf(read(root, rel), prefix, rel));
}

const list = (v, test) => Array.isArray(v) && v.every((x) => typeof x === 'string' && test(x));

/* A part's values held to the shape: the part as written, or one of its `or` forms merged over it. */
function checkPart(p, name, at, roles) {
  if (p.element !== null && typeof p.element !== 'string') at(`${name}: element is a selector or null`);
  if (p.role !== null && !ROLES.has(p.role)) at(`${name}: role "${p.role}" is not a WAI-ARIA 1.2 role`);
  if (p.element == null && p.role == null) at(`${name}: neither element nor role`);
  if (!list(p.name, (x) => NAMES.has(x))) at(`${name}: name takes only ${[...NAMES].join(', ')}`);
  if (!list(p.aria, (x) => /^aria-[a-z]+(=[a-z0-9-]+)?$/.test(x) && ARIA.has(x.split('=')[0]))) at(`${name}: aria lists WAI-ARIA 1.2 attributes, each optionally =value`);
  if (!list(p.pseudo, (x) => /^:[a-z-]+(\([^)]*\))?$/.test(x) && PSEUDO.has(x.replace(/\(.*$/, '')))) at(`${name}: pseudo lists pseudo-classes MDN indexes`);
  if (!list(p.keys, (x) => KEY.test(x))) at(`${name}: keys are key names (Enter, Space, ArrowDown, F8, A, *, Printable …) after up to two of Control, Alt, Meta, Shift, in that order; one the list lacks is added to KEY, never left off the page`);
  if (!list(p.focus, (x) => FOCUS.includes(x)) || new Set(p.focus).size !== (p.focus || []).length) at(`${name}: focus lists ${FOCUS.join(', ')}, each once, preferred first ([] for none)`);
  else if (p.focus.includes('active-descendant')) {
    const role = p.role || implicitRole(p.element, roles), r = role && roles.roles[role];
    const said = role ? `role "${role}"` : `"${p.element}", whose role is not read`;
    if (!r || ![...r.requiredProps, ...r.props].includes('aria-activedescendant')) at(`${name}: focus active-descendant on ${said}, which takes no aria-activedescendant in aria-query ${roles.version}`);
  }
}

function checkBlock(kind, b, roles = ariaRoles()) {
  const e = [];
  const at = (s) => e.push(`${COMPONENTS}/${kind}.md: ${s}`);
  if (!b || typeof b !== 'object' || Array.isArray(b)) return [`${COMPONENTS}/${kind}.md: kb-facts is not a JSON object`];
  const extra = Object.keys(b).filter((k) => !['kind', 'parts', 'sources'].includes(k));
  if (extra.length) at(`unknown key ${extra.join(', ')}`);
  if (b.kind !== kind) at(`kind "${b.kind}" is not the page's name "${kind}"`);
  if (!Array.isArray(b.parts) || !b.parts.length) at('no parts');
  for (const p of Array.isArray(b.parts) ? b.parts : []) {
    if (!p || typeof p !== 'object' || Array.isArray(p)) { at('a part that is not an object'); continue; }
    const name = `part "${p.part}"`;
    const unknown = Object.keys(p).filter((k) => !PART_KEYS.includes(k) && k !== 'or');
    if (unknown.length) at(`${name}: unknown key ${unknown.join(', ')}`);
    const missing = PART_KEYS.filter((k) => !(k in p));
    if (missing.length) at(`${name}: missing ${missing.join(', ')}`);
    if (typeof p.part !== 'string' || !p.part) at('a part with no name');
    checkPart(p, name, at, roles);
    if (!('or' in p)) continue;
    if (!Array.isArray(p.or) || !p.or.length) { at(`${name}: or lists its other forms, each an object with a when`); continue; }
    const whens = [];
    for (const v of p.or) {
      if (!v || typeof v !== 'object' || Array.isArray(v)) { at(`${name}: an or form that is not an object`); continue; }
      const form = `${name} when "${v.when}"`;
      if (!WHEN.includes(v.when)) at(`${name}: an or form's when "${v.when}" is none of ${WHEN.join(', ')}`);
      whens.push(v.when);
      const own = Object.keys(v).filter((k) => k !== 'when');
      const inner = own.filter((k) => k === 'part' || k === 'or');
      if (inner.length) at(`${form}: a form states no ${inner.join(' or ')}`);
      const off = own.filter((k) => !PART_KEYS.includes(k) && k !== 'or');
      if (off.length) at(`${form}: unknown key ${off.join(', ')}`);
      if (!own.length) at(`${form}: states nothing besides when`);
      const { when, part, or, ...rest } = v;
      checkPart({ ...p, ...rest }, form, at, roles);
    }
    if (new Set(whens).size !== whens.length) at(`${name}: two or forms share a when`);
  }
  const parts = (Array.isArray(b.parts) ? b.parts : []).map((p) => p && p.part);
  if (new Set(parts).size !== parts.length) at('two parts share a name');
  if (!list(b.sources, (x) => /^https:\/\/\S+$/.test(x)) || !b.sources.length) at('sources lists https URLs');
  return e;
}

// The text each accessibility page had at git's HEAD, for the frozen-id check;
// none where git or the file is not there (a fixture), which skips it.
export function priorPages(root) {
  const out = {};
  for (const rel of Object.values(A11Y_PAGES)) {
    try { out[rel] = execFileSync('git', ['show', `HEAD:${rel}`], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { /* no history */ }
  }
  return out;
}

/* Each spec pointer that does not resolve (the grammar above): `rules` the pinned axe-core's rule ids (a Set, tools/ui-check/
   axe-standards.mjs axeStandards), `roles` aria-roles.json's (ariaRoles()). */
export const ariaRoles = () => JSON.parse(fs.readFileSync(ROLES_FILE, 'utf8'));
export const wcagCriteria = () => JSON.parse(fs.readFileSync(WCAG_FILE, 'utf8'));
export function resolves(p, { rules, roles, wcag }) {
  if (!SPEC.test(p)) return 'is no pointer of the grammar (kb-facts.mjs\'s header)';
  if (p.startsWith('axe:')) {
    const tags = rules.get(p.slice(4));
    if (!tags) return 'names no rule of the pinned axe-core';
    return tags.some((t) => /^wcag/.test(t)) ? null : `is no spec rule: axe tags it ${tags.join(', ')}, no wcag*`;
  }
  if (p.startsWith('wcag:')) {
    const c = wcag.criteria[p.slice(5)];
    if (!c) return `names no success criterion of WCAG ${wcag.version}`;
    return c.versions.includes(wcag.version) ? null : `is no success criterion of WCAG ${wcag.version} (it is in ${c.versions.join(', ')})`;
  }
  const [, role, what] = p.match(/^aria:([a-z]+)\.(.+)$/), r = roles.roles[role];
  if (!r) return `names no role aria-query ${roles.version} has`;
  if (what.startsWith('context-')) return r.context.includes(what.slice(8)) ? null : `${role}'s required context is ${r.context.join(', ') || 'none'} in aria-query ${roles.version}`;
  if (what === 'childrenPresentational') return r.childrenPresentational ? null : `${role}'s children are not presentational in aria-query ${roles.version}`;
  if (what.startsWith('owns-')) return r.owns.includes(what.slice(5)) ? null : `${role} requires owning ${r.owns.join(', ') || 'none'} in aria-query ${roles.version}`;
  return r.requiredProps.includes(what) || r.props.includes(what) ? null : `${role} takes no ${what} in aria-query ${roles.version}`;
}
export function unresolved(root, sources) {
  const out = [];
  for (const f of factIds(root)) for (const p of f.spec) { const why = resolves(p, sources); if (why) out.push(`${f.page}: ${f.id}: ${p} ${why}`); }
  return out;
}

export function validate(root, prior = priorPages(root)) {
  const errors = [], roles = ariaRoles();
  for (const f of pages(root)) {
    const kind = f.replace(/\.md$/, '');
    const blocks = blocksOf(read(root, `${COMPONENTS}/${f}`));
    if (blocks.length !== 1) { errors.push(`${COMPONENTS}/${f}: ${blocks.length} kb-facts blocks, one wanted`); continue; }
    let b;
    try { b = JSON.parse(blocks[0]); } catch (err) { errors.push(`${COMPONENTS}/${f}: kb-facts is not JSON (${err.message})`); continue; }
    errors.push(...checkBlock(kind, b, roles));
  }
  const seen = new Map();
  for (const f of factIds(root)) {
    if (!f.id) { errors.push(`${f.page}: a ${f.tag} item in "${f.section}" has no id: ${f.text.slice(0, 80)}`); continue; }
    if (!f.id.startsWith(`${f.prefix}.`)) errors.push(`${f.page}: id ${f.id} does not start ${f.prefix}.`);
    if (seen.has(f.id)) errors.push(`${f.page}: id ${f.id} is used twice`);
    seen.set(f.id, f);
    if (f.kind && !KINDS.includes(f.kind)) errors.push(`${f.page}: ${f.id}'s kind "${f.kind}" is none of ${KINDS.join(', ')}`);
    for (const p of f.spec) {
      if (!SPEC.test(p)) errors.push(`${f.page}: ${f.id}'s spec pointer "${p}" is no pointer of the grammar (kb-facts.mjs's header)`);
      else if (p.startsWith('aria:') && !ROLES.has(p.slice(5).split('.')[0])) errors.push(`${f.page}: ${f.id}'s spec pointer "${p}" names no WAI-ARIA 1.2 role`);
    }
  }
  // frozen: an id that was not there before takes a number past its section's highest
  for (const [prefix, rel] of Object.entries(A11Y_PAGES)) {
    if (prior[rel] === undefined) continue;
    const was = idsOf(prior[rel], prefix, rel).filter((f) => f.id);
    const before = new Set(was.map((f) => f.id));
    const top = {};
    for (const f of was) { const k = f.id.replace(/\.\d+$/, ''); top[k] = Math.max(top[k] || 0, Number(f.id.split('.').pop())); }
    for (const f of factIds(root).filter((x) => x.page === rel && x.id && !before.has(x.id))) {
      const k = f.id.replace(/\.\d+$/, ''), n = Number(f.id.split('.').pop());
      if (k in top && !(n > top[k])) errors.push(`${rel}: new id ${f.id} reuses a number; the section's next is ${k}.${top[k] + 1}`);
    }
  }
  return errors;
}

const self = (() => { try { return fs.realpathSync(process.argv[1] || '') === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
// The CLI's body runs in an async function, never a top-level await: parity's project.mjs imports this module, and
// derive.cjs require()s to-code.mjs, whose graph reaches it; require() refuses an ESM graph holding a top-level await.
if (self) (async () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  if (process.argv[2] === '--aria-from') {
    // aria-roles.json made again, by hand, from an aria-query package folder at the version vendor/package.json pins
    const dir = process.argv[3];
    if (!dir) { console.error('--aria-from <aria-query package folder>'); process.exit(2); }
    const aq = createRequire(path.join(path.resolve(dir), 'package.json'));
    const { roles, elementRoles } = aq('./lib/index.js'), version = aq('./package.json').version;
    const flat = (x) => [...new Set((x || []).flat(Infinity))].sort();
    const out = Object.fromEntries(roles.keys().sort().map((k) => { const r = roles.get(k); return [k, { requiredProps: Object.keys(r.requiredProps || {}).sort(), props: Object.keys(r.props || {}).sort(), context: flat(r.requiredContextRole), owns: flat(r.requiredOwnedElements), childrenPresentational: r.childrenPresentational === true, nameFrom: [...r.nameFrom], accessibleNameRequired: r.accessibleNameRequired }]; }));
    // (and its elementRoles, HTML-AAM's implicit roles: [{ name, attributes }, roles], read by implicitRole)
    const elements = [...elementRoles.entries()].map(([k, v]) => [{ name: k.name, attributes: (k.attributes || []).map((a) => ({ name: a.name, ...(a.value !== undefined && { value: a.value }), ...(a.constraints && { constraints: a.constraints }) })) }, [...v].sort()]);
    fs.writeFileSync(ROLES_FILE, JSON.stringify({ source: `aria-query's lib roles (its version: vendor/package.json, and the version field here, held to it by test-kb-facts): requiredProps, props, requiredContextRole, requiredOwnedElements (flattened), childrenPresentational, nameFrom, accessibleNameRequired; and its elementRoles, the implicit role of each element`, version, roles: out, elements }, null, 1) + '\n');
    console.log(`aria-roles.json: ${Object.keys(out).length} roles from aria-query ${version}`);
    process.exit(0);
  }
  if (process.argv[2] === '--spec') {
    const st = await (await import('../ui-check/axe-standards.mjs')).axeStandards(), roles = ariaRoles(), wcag = wcagCriteria();
    const bad = unresolved(root, { rules: st.rules, roles, wcag }), n = factIds(root).reduce((a, f) => a + f.spec.length, 0);
    for (const e of bad) console.log(e);
    const said = `axe-core ${st.version}, aria-query ${roles.version} and WCAG ${wcag.version}`;
    console.log(bad.length ? `kb-facts --spec: ${bad.length} of ${n} pointer(s) do not resolve in ${said}` : `kb-facts --spec: ${n} pointer(s), each resolving in ${said}`);
    process.exit(bad.length ? 1 : 0);
  }
  const errors = validate(root);
  for (const e of errors) console.log(e);
  console.log(errors.length ? `kb-facts: ${errors.length} error(s)` : 'kb-facts: every block and id is sound');
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
