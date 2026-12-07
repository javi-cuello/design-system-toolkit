#!/usr/bin/env node
/*
 * tools/shared/kb-facts.mjs — the knowledge base's facts a tool reads, and the
 * one check that they keep their shape (toolkit-standard §D 21, §D 10).
 *
 *   componentBlocks(root) → { <kind>: block } from each page in
 *                          knowledge/ui/components: the one fenced `kb-facts`
 *                          JSON block it holds
 *   factIds(root)        → [{ id, page, section, tag, text }] for every tagged
 *                          item of the two accessibility pages, each ending in
 *                          `<!-- id: <page>.<section>.<n> -->`
 *   validate(root)       → [error, …]; empty when every block and id is sound
 *   slugOf(name), kindOf(name, blocks) → the kind a component is: the page its name names as a slug
 *                          (`Text input` → text-input), or null (tools/parity/ax.mjs, the descriptions skill)
 *
 * A block:
 *   { "kind": "<the page's file name>",
 *     "parts": [{ "part", "element", "role", "name": [], "aria": [], "pseudo": [], "keys": [] }],
 *     "sources": ["https://…"] }
 * `element` is the native element (a CSS selector such as `input[type=checkbox]`)
 * or null; `role` the ARIA role it has or is given, or null; one of the two is
 * set. `name` lists where the accessible name comes from, preferred first.
 * `aria`, `pseudo` and `keys` list what the part takes in any of the forms the
 * page owns (a toggle button's `aria-pressed`, a menu button's
 * `aria-expanded`): a reader treats them as what to cover, not as required on
 * every instance.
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
const NAMES = new Set(['content', 'label', 'aria-labelledby', 'aria-label', 'title', 'alt', 'legend', 'caption', 'figcaption']);
const KEY = /^((Shift|Control|Alt|Meta)\+)?(Enter|Space|Tab|Escape|ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Home|End|PageUp|PageDown|Delete|Backspace|Printable)$/;
const PART_KEYS = ['part', 'element', 'role', 'name', 'aria', 'pseudo', 'keys'];

const read = (root, rel) => fs.readFileSync(path.join(root, rel), 'utf8').replace(/\r\n?/g, '\n');
const pages = (root) => fs.readdirSync(path.join(root, COMPONENTS)).filter((f) => f.endsWith('.md')).sort();

function blocksOf(text) {
  return [...text.matchAll(FENCE)].map((m) => m[1]);
}

export function componentBlocks(root) {
  const out = {};
  for (const f of pages(root)) {
    const [body] = blocksOf(read(root, `${COMPONENTS}/${f}`));
    if (body) out[f.replace(/\.md$/, '')] = JSON.parse(body);
  }
  return out;
}

/* The kind a component is: the knowledge base page its name names, as a slug (`Text input` → text-input). */
export const slugOf = (name) => String(name || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export function kindOf(name, blocks) {
  const slug = slugOf(name);
  return Object.hasOwn(blocks, slug) ? slug : null;
}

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

function checkBlock(kind, b) {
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
    const unknown = Object.keys(p).filter((k) => !PART_KEYS.includes(k));
    if (unknown.length) at(`${name}: unknown key ${unknown.join(', ')}`);
    const missing = PART_KEYS.filter((k) => !(k in p));
    if (missing.length) at(`${name}: missing ${missing.join(', ')}`);
    if (typeof p.part !== 'string' || !p.part) at('a part with no name');
    if (p.element !== null && typeof p.element !== 'string') at(`${name}: element is a selector or null`);
    if (p.role !== null && !ROLES.has(p.role)) at(`${name}: role "${p.role}" is not a WAI-ARIA 1.2 role`);
    if (p.element == null && p.role == null) at(`${name}: neither element nor role`);
    if (!list(p.name, (x) => NAMES.has(x))) at(`${name}: name takes only ${[...NAMES].join(', ')}`);
    if (!list(p.aria, (x) => /^aria-[a-z]+(=[a-z0-9-]+)?$/.test(x) && ARIA.has(x.split('=')[0]))) at(`${name}: aria lists WAI-ARIA 1.2 attributes, each optionally =value`);
    if (!list(p.pseudo, (x) => /^:[a-z-]+(\([^)]*\))?$/.test(x) && PSEUDO.has(x.replace(/\(.*$/, '')))) at(`${name}: pseudo lists pseudo-classes MDN indexes`);
    if (!list(p.keys, (x) => KEY.test(x))) at(`${name}: keys are key names (Enter, Space, ArrowDown, Shift+Tab, Printable …)`);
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
  const errors = [];
  for (const f of pages(root)) {
    const kind = f.replace(/\.md$/, '');
    const blocks = blocksOf(read(root, `${COMPONENTS}/${f}`));
    if (blocks.length !== 1) { errors.push(`${COMPONENTS}/${f}: ${blocks.length} kb-facts blocks, one wanted`); continue; }
    let b;
    try { b = JSON.parse(blocks[0]); } catch (err) { errors.push(`${COMPONENTS}/${f}: kb-facts is not JSON (${err.message})`); continue; }
    errors.push(...checkBlock(kind, b));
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
if (self) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  if (process.argv[2] === '--aria-from') {
    // aria-roles.json made again, by hand, from an aria-query package folder at the version vendor/package.json pins
    const dir = process.argv[3];
    if (!dir) { console.error('--aria-from <aria-query package folder>'); process.exit(2); }
    const { createRequire } = await import('node:module');
    const aq = createRequire(path.join(path.resolve(dir), 'package.json'));
    const { roles } = aq('./lib/index.js'), version = aq('./package.json').version;
    const flat = (x) => [...new Set((x || []).flat(Infinity))].sort();
    const out = Object.fromEntries(roles.keys().sort().map((k) => { const r = roles.get(k); return [k, { requiredProps: Object.keys(r.requiredProps || {}).sort(), props: Object.keys(r.props || {}).sort(), context: flat(r.requiredContextRole), owns: flat(r.requiredOwnedElements), childrenPresentational: r.childrenPresentational === true }]; }));
    fs.writeFileSync(ROLES_FILE, JSON.stringify({ source: `aria-query's lib roles (its version: vendor/package.json, and the version field here, held to it by test-kb-facts): requiredProps, props, requiredContextRole, requiredOwnedElements (flattened), childrenPresentational`, version, roles: out }, null, 1) + '\n');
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
}
