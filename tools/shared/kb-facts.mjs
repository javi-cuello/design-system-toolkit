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
 * Run as a script, it prints each error and exits 1 if there is one.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const COMPONENTS = 'knowledge/ui/components';
export const A11Y_PAGES = { 'code-a11y': 'knowledge/code/accessibility.md', 'design-a11y': 'knowledge/ui/design/accessibility.md' };

const FENCE = /^```kb-facts\n([\s\S]*?)\n```$/gm;
const TAGGED = /^- \[(strong|moderate|weak|contested|required)\] /;
const ID = /\s<!-- id: ([a-z0-9-]+(?:\.[a-z0-9-]+)+) -->$/;
const VOCAB = JSON.parse(fs.readFileSync(new URL('./kb-facts-vocab.json', import.meta.url), 'utf8'));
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

function idsOf(text, prefix, rel) {
  const out = [];
  let section = '';
  for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
    if (line.startsWith('## ')) section = line.slice(3);
    const t = line.match(TAGGED);
    if (!t) continue;
    const id = line.match(ID);
    out.push({ id: id ? id[1] : null, page: rel, prefix, section, tag: t[1], text: line.replace(ID, '') });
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
  const errors = validate(root);
  for (const e of errors) console.log(e);
  console.log(errors.length ? `kb-facts: ${errors.length} error(s)` : 'kb-facts: every block and id is sound');
  process.exit(errors.length ? 1 : 0);
}
