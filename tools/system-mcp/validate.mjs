#!/usr/bin/env node
/*
 * tools/system-mcp/validate.mjs — generated code checked against one project's
 * published tokens and, where named, a component's contract. The system MCP's
 * `validate` tool calls it; as a command it is a hook an agent's output runs
 * through once generation is done:
 *
 *   node tools/system-mcp/validate.mjs <file>… (--docs <docs site URL> | --api <built site's api folder>) [--component <name>] [--from <import prefix>]… [--json]
 *
 * exits 1 when it finds something. What it holds, each a finding with what to
 * use instead where there is one:
 *   - a colour written raw (#c40d22, rgb(…)): the token that holds it, or none
 *   - a token named that the library does not have (Color/Text/…, or a CSS
 *     variable named from one, var(--color-text-…))
 *   - a contract prop given a value the contract does not have
 *   - a raw HTML element where the library has the component for it (<button>
 *     beside a Button): left alone, agents write their own components instead
 *     of the system's (Storybook's MCP trial found this)
 *   - a library component defined in the code (function Button, const Button =):
 *     a copy, which the next library release does not reach
 *   - with `from` given (the specifiers the system's components are imported
 *     from, as prefixes: '@/design-system/'), a library component imported or
 *     re-exported by name from anywhere else: Atlassian's models invented imports
 *     when told not to. `import * as` and `import type` are not read; a framework
 *     part sharing a name (Link from next/link) is listed in `from` to pass
 *   Run on code that uses the system, never on the system's own files.
 *
 *   validate(code, tokens, contract?, components?, { from? }) → [{ kind, found, use?, line }]
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseColour as colour } from '../parity/values.mjs';
import { cssName, cssFamily } from '../tokens/names.mjs';
import { composed, slug } from '../shared/slug.mjs';
import { answer } from '../shared/output.mjs';
import { nameKey } from '../shared/code-inventory.mjs';

import { realpathSync } from 'node:fs';
// (required, never imported: tools/tokens/names.mjs says why)
const req = createRequire(import.meta.url), { namesOf } = req('../snapshot/owns.cjs'), { atRest, baseMode, valueAt, unreadNote } = req('../snapshot/tokens.cjs');
// the files it reads: what an agent writes a screen in (the push gate and the evals pick files by it)
export const CODE = /\.(tsx|jsx|ts|js|mjs|vue|svelte|astro|html|php|css|scss)$/;
/* Whether validate reads a project file, by its repo-relative path and the
   project's `check.validate`: code, inside `code` when it names prefixes, and
   never the design system's own (`system`). The push gate and the session's
   Stop check (tools/claude-hooks) read the same files. */
export const inScope = (f, V = {}) => CODE.test(f) && (!V.code || V.code.some((p) => f.startsWith(p))) && !(V.system || []).some((p) => f.startsWith(p));
/* The findings a ruling (the project's rulings log, decisions.md) does not waive. A ruling waives a finding only
   when it is scoped `validate` (in backticks too) and names the very finding:
   its file, relative to the project, and what was found, each as a whole word
   (`#fff` is not `#ffffff`, `src/a.css` is not `lib/src/a.css` or `src/a.css.map`).
   The push gate and the evals both read it. `rel(f)` is the finding's file as the ruling names it. */
export function unwaived(found, rulings, rel) {
  const waivers = rulings.filter((w) => /^validate$/i.test(String(w.scope).replace(/`/g, '').trim()));
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const names = (k, s) => new RegExp(`(^|[\\s\`'"(])${esc(s)}(?=$|[\\s\`'",;:)]|\\.(\\s|$))`).test(k);
  return found.filter((f) => !waivers.some((w) => names(w.key, rel(f)) && names(w.key, f.found)));
}
// two colours the same within a channel step and a hundredth of opacity: a raw value that is a token's
const same = (a, b) => a && b && a.slice(0, 3).every((x, i) => Math.abs(x - b[i]) <= 1) && Math.abs(a[3] - b[3]) <= 0.01;

// the HTML element each kind of library component replaces, by the names libraries give it; the first
// name the library has is the one to use (an input's type picks among them); the elements that are controls or
// structure a library draws (https://html.spec.whatwg.org/multipage/indices.html#elements-3)
const REPLACES = {
  button: ['Button'], select: ['Dropdown input', 'Select', 'Dropdown'], textarea: ['Text area input', 'Text area', 'Textarea'],
  dialog: ['Dialog', 'Modal'], progress: ['Progress bar', 'Progress'], hr: ['Divider'], a: ['Link'], table: ['Table'],
  'input checkbox': ['Checkbox'], 'input radio': ['Radio', 'Radio button'], 'input range': ['Slider'],
  'input number': ['Number input'], 'input password': ['Password input'], 'input search': ['Search input'], 'input date': ['Date input', 'Date picker'],
  input: ['Text input', 'Text field', 'Input'],
};

// `folder:<name>`, the one name no two sets share: how a set is asked for when its own name is another's too
const folderIn = (name) => (/^folder:(.+)$/.exec(String(name).trim()) || [])[1];

// a name as code writes one: marks only between its words (TextInput, text_input), so `- Item` or `.Button` is none
const CODE_NAME = /^[\p{L}\p{M}\p{N}]+(?:[-_\s]+[\p{L}\p{M}\p{N}]+)*$/u;
/** Whether a library's name is the one asked for as code writes it (TextInput: Text input). */
export const codeNamed = (q) => { const key = CODE_NAME.test(composed(q)) && nameKey(q); return (name) => !!key && nameKey(name) === key; };

/**
 * What a name asks for, of api/index.json's pages: a page by its slug or title, a set by its name (its exact spelling
 * first), either as code writes it, else words inside either; or a set by its `folder:`. `page`, and `sets` where sets of it were named, not the page:
 * the one place a name asked for is resolved to its page. A private set answers its own name in any case, never a code spelling of it: code has none for it. Several pages at the first of these that answers: `page` null, and `why` names them; `none` where nothing holds the name.
 */
export function pageNamed(pages, name) {
  const q = String(name).trim(), low = (x) => String(x || '').toLowerCase(),
    // (a capital inside spells the words, TabBar: `Tabbar` is then no closer to it than `Tab bar`, and both are said)
    worded = /\p{Ll}\p{Lu}/u.test(q) && CODE_NAME.test(composed(q)), is = (x) => (worded ? x === q : low(x) === low(q)), has = (x) => low(x).includes(low(q));
  const set = (as) => (p) => p.sets.filter(as), folder = folderIn(q), coded = codeNamed(q);
  const tiers = folder ? [set((s) => s.folder === folder)] : [(p) => is(p.slug), (p) => is(p.title), set((s) => s.name === q), set((s) => is(s.name)),
    (p) => coded(p.slug) || coded(p.title), set((s) => (!s.private || low(s.name) === low(q)) && coded(s.name)), (p) => has(p.title) || p.sets.filter((s) => has(s.name))];
  const hits = tiers.map((of) => pages.map((page) => ({ page, by: of(page) })).filter(({ by }) => (Array.isArray(by) ? by.length : by))).find((h) => h.length) || [];
  if (hits.length === 1) return { page: hits[0].page, name: q, ...(Array.isArray(hits[0].by) && { sets: hits[0].by }) };
  const said = hits.map(({ page, by }) => `${page.title} (${Array.isArray(by) ? by.map((s) => (s.folder ? `folder:${s.folder}` : page.slug)).join(', ') : page.slug})`);
  return { page: null, why: hits.length ? `"${q}" is on ${hits.length} pages: ${said.join(', ')}. Ask for one by the name in brackets` : `No component matches "${q}"`, none: !hits.length };
}

/**
 * The contract what was named is held to, on its page's data (api/components/<slug>.json): `named` is pageNamed's
 * answer, so its set's, found by its folder, or by the name and path an older build writes alone, or the page's main set's where the page was named. Else null and `why`.
 */
export function contractFor(data, { name, sets }) {
  const words = (t) => slug(String(t)), keys = Object.keys(data.contracts || {});
  // (a page's main set has its title: the exact one first, as ".Button" and "Button" are two sets of the same words)
  const main = () => [(x) => String(x), (x) => String(x).toLowerCase(), words].map((as) => data.components.filter((c) => as(c.name) === as(data.title))).find((hits) => hits.length) || data.components;
  const hits = sets ? data.components.filter((c) => sets.some((s) => (s.folder ? s.folder === c.folder : s.name === c.name && s.path === c.path))) : main();
  if (hits.length > 1) return { contract: null, why: `"${name}" names ${hits.map((c) => `${c.name} (folder:${c.folder})`).join(' and ')}: ask for one by the name in brackets` };
  const [set] = hits;
  if (set && keys.includes(set.folder)) return { contract: data.contracts[set.folder], key: set.folder };
  return { contract: null, why: keys.length && set ? `${set.name} has no contract of its own; its page has ${keys.join(', ')}` : `${data.title} has no contract` };
}

// CSS's colour functions, every channel a number: one holding a variable, a calculation or another colour is not raw. The
// comma form is the older one, whose hsl() takes percentages; what CSS cannot read is another language's own call
// (https://www.w3.org/TR/css-color-4/#color-syntax)
const NUM = '[-+]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:e[-+]?\\d+)?', CH = `(?:none|${NUM}(?:%|deg|g?rad|turn)?)`, PCT = `${NUM}%`;
const SPACED = `${CH}(?:\\s+${CH}){2}(?:\\s*/\\s*(?<alpha>${CH}))?`, OLD = (rest) => `${CH}(?:\\s*,\\s*${rest}){2}(?:\\s*,\\s*(?<alpha>${CH}))?`;
const FUNCTIONS = [[`(?:rgba?|hsla?|hwb|(?:ok)?lab|(?:ok)?lch)`, SPACED], ['rgba?', OLD(CH)], ['hsla?', OLD(PCT)], ['color', `[a-z][\\w-]*\\s+${SPACED}`]].map(([name, args]) => new RegExp(`^${name}\\(\\s*${args}\\s*\\)$`, 'i'));
const RAW = /#[0-9a-f]{3,8}\b|(?<![\w-])(?:rgba?|hsla?|hwb|(?:ok)?lab|(?:ok)?lch|color)\([^()#]*\)/gi;
/** A colour as code writes it → its channels (null where parity's reader has none for its form) and whether it draws nothing; null where it is no raw colour. */
function rawColour(text) {
  const at = text[0] === '#' ? {} : FUNCTIONS.map((f) => f.exec(text)).find(Boolean);
  if (!at) return null;
  const c = colour(text.toLowerCase()), alpha = at.groups?.alpha;
  // (a hash of five or seven digits is no colour: a link to #added)
  if (text[0] === '#' && !c) return null;
  return { c, clear: c ? c[3] === 0 : alpha !== undefined && (/^none$/i.test(alpha) || parseFloat(alpha) === 0) };
}

/** How many of the colours a raw colour is held to (each collection's in its default mode, as a page nobody switched shows it) could not be read, and why, or null (a variable's type as Figma states it, else by its stored value). */
export const coloursUnread = (tokens) => unreadNote(tokens, { what: 'colour', modes: atRest(tokens), counts: (name, mode, n, stored) => { const c = tokens.collections[name]; return mode === baseMode(c) && ((c.types || {})[n] ? c.types[n] === 'COLOR' : !!colour(stored)); } });

export function validate(code, tokens, contract = null, components = [], { from = [] } = {}) {
  // the library component a name in code is: capital first, as a component is written, and a constant (BUTTON) is none,
  // save where the library's own name is all capitals (QR). Of several, the one spelled so, else all of them are said
  const byCode = Map.groupBy(components, nameKey);
  const inLibrary = (n) => {
    const all = /^\p{Lu}/u.test(n) ? (byCode.get(nameKey(n)) || []).filter((c) => /\p{Ll}/u.test(n) || !/\p{Ll}/u.test(c)) : [];
    return all.find((c) => c === n) || all.join(' or ');
  };
  const componentFor = (tag, type) => [...(type ? REPLACES[`${tag} ${type}`] || [] : []), ...(REPLACES[tag] || [])].map(inLibrary).find(Boolean);
  const out = [];
  const values = [], rest = atRest(tokens);
  for (const [name, c] of Object.entries(tokens.collections || {})) {
    const mode = rest[name];
    for (const n of Object.keys((c.values || {})[mode] || {})) values.push([n, valueAt(tokens, name, mode, n, rest).value]);
  }
  // (every mode's: a token may be held in a later one alone)
  const names = new Set(Object.values(tokens.collections || {}).flatMap(namesOf));
  // a token's name as a CSS variable, as the token build writes it (Color/Text/Neutral/primary → color-text-neutral-primary)
  const vars = new Set([...names].map((n) => cssName('', n).slice(2)));
  // the library's own families, read off its tokens: only a name in one of them is held to them
  const families = [...new Set([...names].filter((n) => n.includes('/')).map((n) => n.split('/')[0]))];
  const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const named = families.length ? new RegExp(`['"\`]((?:${families.map(esc).join('|')})\\/[^'"\`]+)['"\`]`, 'g') : null;
  const prefixes = families.map((f) => cssFamily(f).slice(2));
  const lines = String(code).split('\n');
  lines.forEach((line, i) => {
    // a comment documents code, it is not code (`<button>` in a JSDoc line)
    if (/^\s*(\/\/|\/\*|\*)/.test(line)) return;
    // a colour written raw: a hex or one of CSS's colour functions
    for (const m of line.matchAll(RAW)) {
      const raw = rawColour(m[0]);
      // fully transparent draws nothing: no token is wanted for it
      if (!raw || raw.clear) continue;
      const hit = raw.c && values.find(([, v]) => same(colour(v), raw.c));
      out.push({ kind: 'raw colour', found: m[0], ...(hit && { use: hit[0] }), line: i + 1 });
    }
    // a token named that the library does not have
    if (named) for (const m of line.matchAll(named)) if (!names.has(m[1])) out.push({ kind: 'unknown token', found: m[1], line: i + 1 });
    for (const m of line.matchAll(/var\(--([a-z0-9-]+)/g)) {
      const v = m[1];
      // only a variable named like the library's tokens is held to them (a framework's own is not ours)
      if (prefixes.some((f) => v.startsWith(f)) && !vars.has(v)) out.push({ kind: 'unknown token', found: `var(--${v})`, line: i + 1 });
    }
    // a raw element the library has a component for: lower case in JSX or HTML is the element itself
    if (components.length) for (const m of line.matchAll(/<([a-z]+)\b([^>]*)/g)) {
      const type = (m[2].match(/\btype\s*=\s*["'{]\s*["']?([a-z]+)/) || [])[1];
      // a hidden input carries a value for a form, and is no field anyone sees
      const use = m[1] === 'input' && type === 'hidden' ? null : componentFor(m[1], type);
      if (use) out.push({ kind: 'raw element', found: `<${m[1]}${type ? ` type="${type}"` : ''}>`, use, line: i + 1 });
    }
    // a library component written here instead of taken from the system
    for (const m of line.matchAll(/\b(?:function|class)\s+(\p{Lu}[\p{L}\p{M}\p{N}_$]*)|\b(?:const|let|var)\s+(\p{Lu}[\p{L}\p{M}\p{N}_$]*)\s*=/gu)) {
      const c = inLibrary(m[1] || m[2]);
      if (c) out.push({ kind: 'component copied', found: m[1] || m[2], use: c, line: i + 1 });
    }
    // a contract prop given a value it does not have
    if (contract) for (const [k, p] of Object.entries(contract.props || {})) {
      if (p.type !== 'enum') continue;
      for (const m of line.matchAll(new RegExp(`\\b${k}\\s*=\\s*["'{]\\s*["']?([A-Za-z0-9_-]+)`, 'g'))) {
        if (!p.values.map(String).includes(m[1])) out.push({ kind: 'value not in the contract', found: `${k}="${m[1]}"`, use: p.values.join(' | '), line: i + 1 });
      }
    }
  });
  // a library component imported from somewhere that is not the system: read over the whole code, since a
  // formatter wraps an import over lines; `import type` brings no component, `* as` names none
  // a commented-out import is not code either, as for the lines above: blanked, its newlines kept for the line number
  // one pass that steps over strings, so a `/*` in a glob or a `//` in a URL opens no comment
  const live = String(code).replace(/("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (c, str) => (str ? c : c.replace(/[^\n]/g, ' ')))
    // and a whole-line comment always, should a stray backtick have opened a template above it
    .replace(/^[ \t]*\/\/.*$/gm, '');
  if (from.length) for (const m of live.matchAll(/\b(import|export)\s+(?!type\b)(?:([\p{L}\p{M}\p{N}_$]+)\s*(?:,\s*)?)?(?:\{([^}]*)\}\s*)?from\s*['"]([^'"]+)['"]/gu)) {
    const spec = m[4];
    if (from.some((f) => spec.startsWith(f) || spec === f.replace(/\/$/, ''))) continue;
    // both sides of an alias: `Button as B` and `Local as Button` each bring a Button in
    const names = [m[2], ...(m[3] || '').split(',').flatMap((x) => x.trim().replace(/^type\s+.*/, '').split(/\s+as\s+/))].filter(Boolean);
    const line = live.slice(0, m.index).split('\n').length;
    for (const n of new Set(names)) if (inLibrary(n)) out.push({ kind: 'component not from the system', found: `${n} from '${spec}'`, use: from.join(' | '), line });
  }
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return realpathSync(process.argv[1]); } catch { return null; } })()) {
  const argv = process.argv.slice(2);
  const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv.splice(i, 2)[1] : null; };
  const docs = (opt('--docs') || process.env.DOCS_URL || '').replace(/\/$/, ''), api = opt('--api'), component = opt('--component');
  // --json: the findings as data, each with its file, for a caller that weighs them (project-check's gate)
  const asJson = argv.includes('--json') && argv.splice(argv.indexOf('--json'), 1);
  const from = []; for (let f; (f = opt('--from'));) from.push(f);
  const files = argv;
  if (!files.length || !(docs || api)) { console.error('usage: validate.mjs <file>… (--docs <docs site URL> | --api <built api folder>) [--component <name>] [--from <import prefix>]… [--json]'); process.exit(2); }
  // the built site's own files (a push gate, no service running) or the served site
  const get = api ? async (p) => JSON.parse(fs.readFileSync(path.join(api, p), 'utf8'))
    : async (p) => { const r = await fetch(`${docs}/api/${p}`); if (!r.ok) throw new Error(`${docs}/api/${p} answered ${r.status}`); return r.json(); };
  const tokens = await get('tokens.json');
  const { components: pages } = await get('index.json');
  let contract = null;
  if (component) {
    const named = pageNamed(pages, component);
    if (!named.page) { console.error(named.why); process.exit(2); }
    const held = contractFor(await get(`components/${named.page.slug}.json`), named);
    contract = held.contract;
    if (!contract) console.error(`props not checked: ${held.why}`);
  }
  // (a raw colour that is a token's value not read is named with no token)
  const lost = coloursUnread(tokens);
  if (lost) console.error(`raw colours not held to every token: ${lost}`);
  const unheld = `${component && !contract ? '; props not checked' : ''}${lost ? '; some colours not read' : ''}`;
  let n = 0;
  const all = [];
  for (const file of files) {
    const found = validate(fs.readFileSync(file, 'utf8'), tokens, contract, pages.map((p) => p.title), { from });
    if (asJson) all.push(...found.map((f) => ({ file, ...f })));
    else for (const f of found) console.log(`${file}:${f.line}  ${f.kind}: ${f.found}${f.use ? `  → ${f.use}` : ''}`);
    n += found.length;
  }
  if (asJson) { await answer(all); process.exit(n ? 1 : 0); }
  console.log(n ? `${n} finding(s) in ${files.length} file(s)${unheld}` : `clean (${files.length} file(s)): every colour a token, every token, value and component the library has${unheld}`);
  process.exit(n ? 1 : 0);
}
