#!/usr/bin/env node
/*
 * A library snapshot taken through the official Figma MCP (`use_figma`), with no Figma app open.
 *
 *   node mcp.mjs script                          # a whole run's calls (tokens, then components, in parts), as JSON
 *   node mcp.mjs parts                           # a large library: the read-only code that plans its parts
 *   node mcp.mjs parts <plan.json>               #   the calls to make, given what the plan returned, as JSON
 *       [--project <name> [--file <key>]]        #   each sent the file's settings, as the router sends the plugin
 *   node mcp.mjs parts <plan.json> --part <json> --stopped <json>  # the call taking up where a part stopped for its time
 *   node mcp.mjs collect <project> <holder id>…  # read what the run (or every call of the parts) left, and deliver it
 *       [--file <key>]                           #   the library file it ran in, when the project routes several
 *       [--repo <dir>]                           #   into a copy of the project's repo instead: the equality proof
 *       [--save <file>]                          #   and keep the payload as a file
 *   node mcp.mjs cleanup                         # the code that removes the temporary page afterwards
 *   node mcp.mjs bridge <project>                # the run in parts made through the project's Desktop Bridge (its docs
 *       [--file <key>] [--repo <dir>] [--save <file>]  #   service), collected, delivered and cleaned up: one command
 *       [--cloud]                                #   the same run through Figma's cloud (cloud-draw.mjs), no app
 *   node mcp.mjs bridge <project> --file <screens file key>  # a screens snapshot through the Desktop Bridge: one call,
 *       [--repo <dir>] [--save <file>]           #   its payload delivered as the router delivers the plugin's /screens post
 *
 * The payload is the plugin's own: this serves plugins/design-system-snapshot/code.js, which falls back where
 * use_figma differs (loading pages, placing a node in a font the cloud lacks, measuring a line in one), never a copy
 * of its walk. What differs here (probed on a library, 2026-10-30):
 *   - the code is capped at 50 kB, so the file is served without its comments, cut to what each call reaches, and in
 *     parts past 40 kB;
 *   - there is no network, and the only answer goes to the agent, never this machine: the payload is written as shared
 *     plugin data on frames on the plugin's temporary page, in entries under Figma's 100 kB, and read back here
 *     through the REST API with the machine's Figma token;
 *   - plugin data is refused, so the file's own snapshot id is not read: the payload names the file by its key, which
 *     every project's routing records;
 *   - the tool call decodes \u escapes in the code it carries, so the code holds none (test-mcp says so);
 *   - every file is called "Document", so the name is taken from the REST answer.
 * Proved equal to the plugin's on one library version (snapshot-standard rule 26).
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { NS as DRAW_NS, LAPSE } from '../component-contract/cloud-draw.mjs';

const require = createRequire(import.meta.url);
const { limited } = require('../shared/figma-rest.cjs');
const { componentOrigin } = require('./version.cjs');
// (the drawing's own namespace: a snapshot and a drawing in one file wait for each other on its marker, CLAIM)
const DQ = JSON.stringify(DRAW_NS);
const HERE = path.dirname(fileURLToPath(import.meta.url));
export const PLUGIN = path.join(HERE, '..', '..', 'plugins', 'design-system-snapshot', 'code.js');
export const NS = 'toolkit.snapshot';
// CHUNK: one shared-plugin-data entry, under Figma's 100 kB an entry; CAP: use_figma's cap on a call's code (50 000);
// PER_NODE: entries hung on one frame, chosen, no source recorded (found 2026-12-05)
export const CHUNK = 95000;
export const PER_NODE = 40;
export const CAP = 50000;

/* Whole-line comments only (a line that starts a // or a /* … *‍/ block), so nothing inside a string or a regular
   expression is touched; indentation dropped. And the type checker's inline notes (`/** @type {…} *‍/` before a cast),
   which no string or expression of the plugin holds: they are a twentieth of what is sent. */
export function stripped(source) {
  const out = [];
  let block = false;
  for (const line of source.split('\n')) {
    let t = line.trim();
    // (code after a block's end stays: the walk's `… | null} */ let mainsRead = null;` was dropped with its comment, and
    // every cloud reading failed on the name, 2026-12-25)
    if (block) { if (!t.includes('*/')) continue; block = false; t = t.slice(t.indexOf('*/') + 2).trim(); }
    if (t.startsWith('/*')) { if (!t.includes('*/')) block = true; else if (!t.endsWith('*/')) out.push(t); continue; }
    if (!t || t.startsWith('//')) continue;
    // a trailing comment too, where nothing before it can hold a // (no string, template, regex or URL)
    const at = t.indexOf(' // ');
    let kept = at > 0 && !/['"`/]/.test(t.slice(0, at)) ? t.slice(0, at).trimEnd() : t;
    // and a /* … */ inside the line, on the same guard: nothing before it a string or a regex
    for (let i = kept.search(/\/\*.*?\*\//); i > 0 && !/['"`/]/.test(kept.slice(0, i)); i = kept.search(/\/\*.*?\*\//)) kept = kept.replace(/ ?\/\*.*?\*\/ ?/, ' ');
    out.push(kept.trimEnd());
  }
  return out.join('\n').replace(/\/\*\* @[^*]*\*\/ ?/g, '');
}

const HOLDER = 'Snapshot payload';
/* The payload, left as ASCII (so a character is a byte) in entries of CHUNK, PER_NODE to a frame, under one holder
   that says how many there are. `expr` is the payload's expression; `extra` adds to what the call returns. */
const written = (expr, extra = '', after = '') => `
globalThis.__step = 'writing the answer: its value';
const __payload = ${expr};
globalThis.__step = 'writing the answer: its text';
const __text = JSON.stringify(__payload).replace(/[^ -~]/g, (c) => String.fromCharCode(92) + 'u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
globalThis.__step = 'writing the answer: its frames';
const __holder = figma.createFrame();
__holder.name = ${JSON.stringify(HOLDER)};
// (the run and call that wrote it, as the call said them when it began (TAG): bridged finds a call's holder by them)
if (__tag) __holder.setSharedPluginData('${NS}', 'run', __tag);
scratch().appendChild(__holder);
let __n = 0, __box = null;
for (let i = 0; i < __text.length; i += ${CHUNK}) {
  if (__n % ${PER_NODE} === 0) { __box = figma.createFrame(); __box.name = 'part ' + (__n / ${PER_NODE}); __holder.appendChild(__box); }
  __box.setSharedPluginData('${NS}', 'c' + __n++, __text.slice(i, i + ${CHUNK}));
}
__holder.setSharedPluginData('${NS}', 'n', String(__n));
${after}
return { holder: __holder.id, chunks: __n, bytes: __text.length${extra}, seconds: Math.round((Date.now() - __t0) / 1000) };
`;


/* Where the plugin's window and headless entry begin: dead code here (HEADLESS is true and the epilogue calls
   collectLibrary), cut so the run stays under the cap. The plugin's own comment marks it. */
export const CUT = '// ---- the window and the headless entry:';
const plugin = () => {
  const source = fs.readFileSync(PLUGIN, 'utf8');
  if (!source.includes(CUT)) throw new Error(`the snapshot plugin no longer marks where its window code starts ("${CUT}")`);
  return source.slice(0, source.indexOf(CUT));
};
/* The spaces around an operator or a bracket dropped, on a line that holds no string, template or regular expression
   (no quote, backtick or slash), so nothing inside a literal is touched; and never between two signs (`a - -b` would
   read `a--b`), nor on a line an HTML-like comment could start on (`a < !--b`, a `-->`). A space beside a punctuator is never part of the code's meaning: about a twentieth of what is sent
   (2026-11-26: 0.91.0 was 1 786 characters over the cap without it). */
// (a line whose only literals are plain quoted strings, no backtick or slash, is tightened between them: its strings
// kept as written, each matched whole with its escapes, and the line left alone where they do not cover every quote;
// 2026-11-28: 0.96.0 was 1 373 characters over the cap without it)
const OP = / ?(===|!==|=>|&&|\|\||<=|>=|[=+\-*?:<>,{}()]) ?/g;
const STRINGS = /('(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*")/;
const between = (l) => {
  const parts = l.split(STRINGS);
  if (parts.some((x, i) => i % 2 === 0 && /['"]/.test(x))) return l;
  return parts.map((x, i) => (i % 2 ? x : x.replace(OP, '$1'))).join('');
};
export const tightened = (code) => code.split('\n').map((l) => (/[`/]/.test(l) || /[+-]\s+[+-]|<\s*!|^\s*--|--\s*>/.test(l) ? l : /['"]/.test(l) ? between(l) : l.replace(OP, '$1'))).join('\n');
/* The file's own settings, as the router sends the plugin them (projects.cjs fileSettings), put where the plugin
   declares them: percent-encoded in a double-quoted literal, as the code may carry no backslash escape (the encoding
   leaves no double quote, and an apostrophe is safe inside one). {} leaves the plugin's own empty object,
   and it reads names, saying so. */
export const withSettings = (source, settings = {}) => (!Object.keys(settings).length ? source
  : source.replace(/^let fileSettings ?= ?\{\};$/m, `let fileSettings = JSON.parse(decodeURIComponent(${JSON.stringify(encodeURIComponent(JSON.stringify(settings)))}));`));
const headless = (source, settings = {}) => withSettings(tightened(stripped(source)), settings).replace(/^const HEADLESS ?= ?.*$/m, 'const HEADLESS = true;');
const capped = (code, what, limit = CAP) => {
  if (code.length > limit) throw new Error(`the ${what} is ${code.length} characters, over ${limit === CAP ? "use_figma's" : 'its share of'} ${limit}`);
  return code;
};

// The plugin's own name for its temporary page, read from it, so a rename reaches the cleanup too.
const SCRATCH = /^const SCRATCH = '([^']+)';$/m.exec(fs.readFileSync(PLUGIN, 'utf8'))[1];
export const CLEANUP = `const p = figma.root.children.find((x) => x.name === ${JSON.stringify(SCRATCH)});
if (!p) return { removed: 0 };
// a page cannot be removed while it is the current one
if (figma.currentPage === p) await figma.setCurrentPageAsync(figma.root.children.find((x) => x !== p));
const id = p.id;
p.remove();
return { removedNodeIds: [id] };`;

/* ---- A large library, in parts. One run outlasts use_figma's time limit on a large library (64 pages, 2026-11-25:
   a generic Figma error), while parts of up to about 2 000 variant walks each took 17–132 s there. So: a read-only plan;
   a tokens call; a store call that keeps the walk on the temporary page as a function and runs the first part; and
   part calls of a few lines that run what is stored. Each leaves a holder, and collect joins them.
   500, not 1 500: on a 117-page library (2026-11-26) a part of 1 485 walks ran Figma out of memory even alone, and
   every part of 576 walks or fewer passed; parts run at once ran it out of memory too, so they run in order. On a
   233-set library (2026-11-27) a part of 589 walks did too (heavy tables and pickers), and its halves passed: a walk
   is no fixed size, so the cap keeps a margin below the largest that failed. */
export const LIMIT = 500;

/* The plugin's top-level statements, each from the line that opens it at column 0, outside a comment (a type note
   before it on the line is no comment of its own), to the line before the next: the names a declaration gives
   (`let a = 0, b = 0;` gives both), none for a statement that runs as the file loads. Four shapes it would split or
   name wrongly are refused, never cut by guess: a line at column 0 inside a template string, a declaration that names
   one without a value (`let a, b;`), a statement opening at column 0 with a bracket (an IIFE, `(async () => …)()`), and a declaration on the
   line that ends a comment of several lines, whatever its indent. */
/* Where a line leaves the template strings it is in: `stack` (carried from line to line) holds `T` for each template
   open and a brace depth for each `${` inside one. A quote's string, a regex and a trailing comment are stepped over,
   so a backtick inside one opens nothing; a comment the line leaves open is said (`comment`). A regex is told from a division by what precedes its slash. */
export function templates(line, stack = []) {
  const st = [...stack];
  let prev = '';
  for (let i = 0; i < line.length; i++) {
    const c = line[i], top = st.at(-1);
    if (top === 'T') {
      if (c === '\\') { i++; continue; }
      if (c === '`') { st.pop(); prev = '`'; continue; }
      if (c === '$' && line[i + 1] === '{') { st.push(0); i++; prev = '{'; }
      continue;
    }
    if (c === '\'' || c === '"') { let j = i + 1; while (j < line.length && line[j] !== c) j += line[j] === '\\' ? 2 : 1; i = j; prev = c; continue; }
    if (c === '/' && line[i + 1] === '/') break;
    if (c === '/' && line[i + 1] === '*') { const e = line.indexOf('*/', i + 2); if (e < 0) return Object.assign(st, { comment: true }); i = e + 1; continue; }
    if (c === '/' && (prev === '' || /[(,=:[!&|?{};+\-*%<>~^]/.test(prev) || /(?:^|[^\w$])(?:return|typeof|case|in|of)\s*$/.test(line.slice(0, i)))) {
      let j = i + 1, cls = false;
      for (; j < line.length; j++) { const d = line[j]; if (d === '\\') { j++; continue; } if (d === '[') cls = true; else if (d === ']') cls = false; else if (d === '/' && !cls) break; }
      i = j; prev = '/'; continue;
    }
    if (c === '`') { st.push('T'); continue; }
    if (typeof top === 'number') { if (c === '{') st[st.length - 1]++; else if (c === '}') { if (top === 0) { st.pop(); prev = '}'; continue; } st[st.length - 1]--; } }
    if (!/\s/.test(c)) prev = c;
  }
  return st;
}
/* A declaration line's own level: what is inside a bracket, a string or a template cut out, and what follows a bracket
   left open dropped, so `let o = { a, b,` reads `let o = ` and a name in a nested list is never taken for one it declares. */
const topLevel = (code) => {
  let out = '', depth = 0;
  for (let i = 0; i < code.length; i++) {
    const c = code[i];
    if (c === '\'' || c === '"' || c === '`') { let j = i + 1; while (j < code.length && code[j] !== c) j += code[j] === '\\' ? 2 : 1; i = j; if (!depth) out += '0'; continue; }
    if ('([{'.includes(c)) { depth++; continue; }
    if (')]}'.includes(c)) { depth = Math.max(0, depth - 1); if (!depth) out += '0'; continue; }
    if (!depth) out += c;
  }
  return depth ? out.replace(/\s*$/, ' 0') : out;
};
function statements(lines) {
  const out = [];
  let block = false, stack = [];
  const refused = (at, why) => new Error(`the snapshot plugin's line ${at + 1} ${why}: reached() cannot tell its statements apart (mcp.mjs statements)`);
  lines.forEach((l, at) => {
    const t = l.trim();
    if (block) {
      if (!t.includes('*/')) return;
      if (/^(?:\s|\/\*.*?\*\/)*(?:async |function\b|class |const |let |var )/.test(l.slice(l.indexOf('*/') + 2))) throw refused(at, 'declares a name on the line that ends a comment');
      block = false; return;
    }
    const code = l.replace(/^\/\*.*?\*\/ ?/, '');
    if (code === l && t.startsWith('/*')) { block = !t.includes('*/'); return; }
    const was = stack.length > 0;
    stack = templates(l, stack);
    block = !!stack.comment;
    if (was && /^\S/.test(l)) throw refused(at, 'starts at column 0 inside a template string');
    if (/^[([]/.test(code)) throw refused(at, 'opens a statement at column 0 with a bracket');
    if (!/^[A-Za-z_$]/.test(code)) return;
    const top = /^(?:let|var) /.test(code) ? topLevel(code) : '';
    if (top && (/^(?:let|var) [A-Za-z_$][\w$]* ?,/.test(top) || /, ?[A-Za-z_$][\w$]* ?[,;]\s*$/.test(top))) throw refused(at, 'declares a name without a value beside another');
    const d = /^(?:async function\*? |function\*? |class |const |let |var )([A-Za-z_$][\w$]*)/.exec(code);
    out.push({ at, names: !d ? [] : [d[1], ...(/^(?:const|let|var) /.test(code) ? [...code.matchAll(/, ?([A-Za-z_$][\w$]*) ?=(?![=>])/g)].map((m) => m[1]) : [])] });
  });
  return out.map((s, i) => ({ ...s, end: i + 1 < out.length ? out[i + 1].at : lines.length }));
}
/* The plugin as one call runs it, cut to what that call reaches: a walk over the plugin's own top-level names, from the
   call's own code (`entry`) and every statement that runs as the file loads, through each declaration it meets; what
   the walk never meets is cut. Any word that spells a name counts (a property's, one in a string), so the walk keeps
   too much, never too little. A name in `given` is cut too: the call hands what it would compute in its place (a whole
   run's components call is given the tokens its first call read). And unless `icons`, every `if (withIcons) {` block
   (the previews and their dark renders), cut to its closing brace at the same indent, before the walk, so what only
   those blocks reach goes with them. */
export function reached(source, entry, { given = [], icons = false } = {}) {
  const lines = source.split('\n');
  for (let a; !icons && (a = lines.findIndex((l) => /^\s+if \(withIcons\) \{$/.test(l))) >= 0;) {
    const indent = lines[a].match(/^\s+/)[0];
    const b = lines.findIndex((l, i) => i > a && l === `${indent}}`);
    if (b < 0) throw new Error('an `if (withIcons) {` block of the snapshot plugin does not close at its own indent');
    lines.splice(a, b - a + 1);
  }
  const all = statements(lines);
  const text = (s) => stripped(lines.slice(s.at, s.end).join('\n'));
  const owner = new Map(all.flatMap((s) => s.names.filter((n) => !given.includes(n)).map((n) => [n, s])));
  const kept = new Set(all.filter((s) => !s.names.length));
  for (const todo = [entry, ...[...kept].map(text)]; todo.length;) {
    for (const word of todo.pop().match(/[A-Za-z_$][\w$]*/g) || []) {
      const s = owner.get(word);
      if (s && !kept.has(s)) { kept.add(s); todo.push(text(s)); }
    }
  }
  const head = all.length ? all[0].at : lines.length;
  return [...lines.slice(0, head), ...all.filter((s) => kept.has(s)).flatMap((s) => lines.slice(s.at, s.end))].join('\n');
}

/* The sets the walk takes, page by page in the file's order, each page by its index: collectComponents' own pages
   (no icon page, no scratch page) and its own componentSets. One expression for the plan, the tokens call (which
   says what collect must find) and each part (which says what it walked). */
const PLANNED = `figma.root.children.map((p, index) => ({ p, index })).filter(({ p }) => !isIconPage(p) && !isScratchPage(p)).map(({ p, index }) => ({ index, name: p.name, sets: componentSets(p) }))`;

/* The one shaping every call's plugin code goes through, so no call can skip a step: cut to what the call's own code
   (`entry`) reaches (reached), then each top-level statement stripped of its comments, tightened, given the file's
   settings and made headless (HEADLESS true: a call never opens the plugin's window nor writes its relaunch data,
   whatever the host defines, the Desktop Bridge's __html__ among them). The statements' code, in order. */
function shaped(entry, settings = {}, options = {}) {
  const lines = reached(plugin(), entry, options).split('\n'), all = statements(lines);
  return [lines.slice(0, all.length ? all[0].at : lines.length), ...all.map((x) => lines.slice(x.at, x.end))].map((l) => headless(l.join('\n'), settings)).filter(Boolean);
}

/* The plan: read-only, per page each set's id and its walks, variants × (1 + booleans), which is what a part costs. */
export function planCode(settings = {}) {
  const body = `for (const p of figma.root.children) await p.loadAsync();
const walks = (s) => { let b = 0; try { b = Object.values(s.componentPropertyDefinitions).filter((d) => d.type === 'BOOLEAN').length; } catch (e) { b = 0; } return (s.type === 'COMPONENT_SET' ? s.children.length : 1) * (1 + b); };
return ${PLANNED}.filter((pg) => pg.sets.length).map((pg) => ({ index: pg.index, name: pg.name, sets: pg.sets.map((s) => ({ id: s.id, walks: walks(s) })) }));`;
  return capped(`${shaped(body, settings).join('\n')}\n${body}`, 'plan code');
}

/* Parts of at most `limit` walks, the plan's order kept. A set over the limit is walked in slices of its walks, each
   a part of its own (`slice`, by set id, [from, to)), never alone in one call: Figma's cloud ends a call at about 200 s
   (measured 2026-12-07), and a set of 2 170 walks ran past it where one of 1 970 took 148 s; the slices split it as
   evenly as the limit allows. A part names its pages, and its sets only where it takes part of a page (null: its pages
   whole). */
export function sized(plan, limit = LIMIT) {
  const parts = [];
  let cur = null;
  for (const pg of plan) for (const s of pg.sets) {
    if (s.walks > limit) {
      cur = null;
      const n = Math.ceil(s.walks / limit), each = Math.ceil(s.walks / n);
      for (let from = 0; from < s.walks; from += each) parts.push({ walks: Math.min(each, s.walks - from), sets: [s.id], pages: [pg.index], slice: { [s.id]: [from, Math.min(from + each, s.walks)] }, of: s.walks });
      continue;
    }
    if (!cur || (cur.walks + s.walks > limit && cur.sets.length)) parts.push(cur = { walks: 0, sets: [], pages: [] });
    cur.walks += s.walks;
    cur.sets.push(s.id);
    if (!cur.pages.includes(pg.index)) cur.pages.push(pg.index);
  }
  return parts.map((p) => {
    if (p.slice) return { pages: p.pages, scope: p.sets, walks: p.walks, slice: p.slice, of: p.of };
    const whole = p.pages.every((i) => plan.find((pg) => pg.index === i).sets.every((s) => p.sets.includes(s.id)));
    return { pages: p.pages, scope: whole ? null : p.sets, walks: p.walks };
  });
}

/* What one call leaves the next on the temporary page, and the next takes up: the names more than one collection holds,
   the count of lookups given up on, how many timed out, which variables and collections missed (so a miss is counted
   once a run and never asked again, as one whole run counts it: each call starts with empty caches), and the variables
   the tokens call read, their name, collection and values (so the components call's dark previews find every
   collection a whole run finds, without asking for any of them again). A list goes on a frame of its own in entries
   under Figma's 100 kB, as the payload does (`written`). */
const HANDOVER = `
const __put = (k, v) => { const s = scratch(); for (const f of s.children.filter((x) => x.name === 'handover ' + k)) f.remove(); const t = JSON.stringify(v), f = figma.createFrame(); f.name = 'handover ' + k; s.appendChild(f); let i = 0; do { f.setSharedPluginData('${NS}', 'c' + i, t.slice(i * ${CHUNK}, (i + 1) * ${CHUNK})); i++; } while (i * ${CHUNK} < t.length); f.setSharedPluginData('${NS}', 'n', String(i)); };
const __get = (k, d) => { const f = scratch().children.find((x) => x.name === 'handover ' + k), n = f ? Number(f.getSharedPluginData('${NS}', 'n')) || 0 : 0; if (!n) return d; let t = ''; for (let i = 0; i < n; i++) t += f.getSharedPluginData('${NS}', 'c' + i); return JSON.parse(t); };`;
const LEAVE = `scratch().setSharedPluginData('${NS}', 'unanswered', String(unanswered)); scratch().setSharedPluginData('${NS}', 'timedOut', String(timedOut)); scratch().setSharedPluginData('${NS}', 'importsTimedOut', String(importsTimedOut)); __put('missed', [...missed]);`;
const TAKE = `const __from = unanswered = Number(scratch().getSharedPluginData('${NS}', 'unanswered')) || 0; timedOut = Number(scratch().getSharedPluginData('${NS}', 'timedOut')) || 0; importsTimedOut = Number(scratch().getSharedPluginData('${NS}', 'importsTimedOut')) || 0;
for (const id of __get('missed', [])) { missed.add(id); varCache[id] = null; colCache[id] = null; }
const __shared = __get('shared', null); if (__shared) sharedNames = new Set(__shared);`;
/* The run and call bridged says to a call (globalThis.__RUN, a global since a part runs the stored walk as a new
   Function, which sees no name its call declares), taken as the call begins: a part still running from a run the bridge
   gave up on stamps its own holder with its own, never with a later call's. */
const TAG = "const __tag = typeof globalThis.__RUN === 'string' ? globalThis.__RUN : null;";
const TOKENS = `
{
globalThis.__step = 'starting';
${HANDOVER}
${TAG}
figma.skipInvisibleInstanceChildren = true;
const __t0 = Date.now();
globalThis.__step = 'loading pages';
await loadPages(true);
// (what the components bind, where this run's calls before walked it whole: BOUND; another run's, or one not finished, is
// never taken, and it is removed once read)
{ const __b = __get('bound', null); if (__b && __b.run && __tag && __b.run === __tag.split(' ')[0] && __b.at === undefined) boundGiven = boundSet(__b); for (const f of scratch().children.filter((x) => x.name === 'handover bound')) f.remove(); }
// (another library's components the parts meet, and those the last calls walked: none yet, whatever a run before left)
__put('remote', []); __put('remoteDone', []);
globalThis.__step = 'reading tokens';
const tokens = await collectTokens();
globalThis.__step = 'keeping what it read';
__put('shared', [...sharedNames]); __put('read', Object.values(varCache).filter(Boolean).map((v) => ({ id: v.id, name: v.name, key: v.key, remote: v.remote, variableCollectionId: v.variableCollectionId, valuesByMode: v.valuesByMode })));
${LEAVE}
globalThis.__step = 'reading the icon pages';
%ICONS%
${written(`{ tokens, unanswered, unread, ...(boundUnread().length && { unreadable: boundUnread() }), sets: ${PLANNED}.flatMap((pg) => pg.sets.map((s) => s.id)), iconSets: iconSets.map((s) => s.name), iconPage: iconPage ? iconPage.name : null, ...(Object.keys(iconGroups).length && { iconGroups }), ...(Object.keys(iconDescriptions).length && { iconDescriptions }) }`, ', sets: __payload.sets.length')}}`;
/* A part's time for its walks: past it, the part stops before its next walk and says where, and bridged makes the rest
   a part of its own. Figma's cloud ends a call at about 200 s (measured 2026-12-07); what is left covers writing the
   holder (a part of 483 walks wrote ~0.6 MB) and the time a call takes to start. */
export const BUDGET = 120000;
const PART = `
${HANDOVER}
${TAG}
figma.skipInvisibleInstanceChildren = true;
const __t0 = Date.now();
await loadPages(true);
${TAKE}
// (no pages: the call that walks another library's components the parts before it met, less those walked already)
const __remote = __PAGES === null;
const __names = new Set(__remote ? [] : __PAGES.map((i) => figma.root.children[i].name));
const __sets = __remote ? [] : ${PLANNED}.filter((pg) => __PAGES.includes(pg.index)).flatMap((pg) => pg.sets.filter((s) => !__SCOPE || __SCOPE.includes(s.id)).map((s) => s.id));
const __components = await collectComponents({ withIcons: false, previews: [], darkModes: async () => [], pages: { test: (n) => __names.has(n) }, scope: new Set(__sets), slice: __SLICE, until: __t0 + ${BUDGET}, ...(__remote && { remote: __get('remote', []), remoteDone: __get('remoteDone', []) }) });
// (stopped for its time: the sets it walked, the one it stopped in among them where it walked any of it)
const __stopped = cutShort;
const __walked = __stopped ? __sets.slice(0, __sets.indexOf(__stopped.id) + (__components.some((c) => c.id === __stopped.id) ? 1 : 0)) : __sets;
// (what it met of another library's components handed on, the first id of a key kept; and what it walked of them)
{ const __met = new Map(__get('remote', [])); for (const [k, id] of remoteMet) if (!__met.has(k)) __met.set(k, id); __put('remote', [...__met]); if (__remote) __put('remoteDone', [...__get('remoteDone', []), ...remoteWalked]); }
${written('{ components: __components, sets: __walked, remoteMet: [...remoteMet.keys()], remoteWalked, unrecorded: leftUnrecorded(), unreadable: [...boundUnread(), ...unreadable], unanswered: unanswered - __from, unread, ...(__stopped && { stopped: __stopped }), ...(remoteLeft && { more: true }) }', ', components: __components.length, stopped: __stopped, more: remoteLeft', LEAVE + " if (__stopped) __holder.setSharedPluginData('" + NS + "', 'stopped', JSON.stringify(__stopped));")}`;

/* The tokens call: the plugin's collectTokens, the icon names by collectLibrary's own expressions, and the sets the
   parts must cover. */
/* A cloud run's first call: every layer under the stored pages' components walked once, for the variables and the effect
   styles they use, handed to the tokens call on the temporary page. One call that walked and read the tokens too ran
   Figma's cloud out of memory wherever it stood (Atlassian, 2026-12-10: at the tokens read, then at writing its
   answer); a call is its own memory, as a part of up to 500 walks passes alone. It leaves no holder.
   And the walk itself in calls: past BOUND_BUDGET ms a call stops after the component it is in, hands over what it
   found and where it stopped (`at`, of the stored pages' components in order), and says `more`; bridged makes the same
   call again, which takes up there. Carbon's one walk ran the cloud out of memory, a bare null thrown, at 75 000 and
   78 000 layers, 46 s in (2 runs of 2, 2026-12-11, 48e118c8, once 0.130.7 built the instances Figma had not). Then
   the mains they place that are on no page of the file (another library's, one deleted) are read after them, by the same
   calls and the same time, the ones met and the ones read handed on, so each is read once a run (0.143.0). A
   call with no run's tag (an agent making the calls by hand) walks whole, as it cannot be taken up. One component
   past what a call can hold is not split. */
export const BOUND_BUDGET = 15000;
const BOUND = `
{
globalThis.__step = 'starting';
${HANDOVER}
${TAG}
figma.skipInvisibleInstanceChildren = true;
const __t0 = Date.now();
globalThis.__step = 'loading pages';
await loadPages(true);
globalThis.__step = 'walking the components';
// (stamped with its run, the tag's first word: only that run's next call takes it up, and only that run's tokens call
// takes it once finished)
const __run = __tag ? __tag.split(' ')[0] : null;
const __was = __get('bound', null), __on = __run && __was && __was.run === __run && __was.at ? __was : null;
const __roots = storedPages().flatMap((p) => p.findAllWithCriteria({ types: ['COMPONENT_SET', 'COMPONENT'] }).filter((c) => c.type === 'COMPONENT_SET' || !c.parent || c.parent.type !== 'COMPONENT_SET'));
const __b = boundSet(__on || {});
let __i = __on ? __on.at : 0;
const __from = __i, __pageOf = (n) => { while (n && n.type !== 'PAGE') n = n.parent; return n ? n.name : undefined; };
for (; __i < __roots.length && (__i === __from || !__run || Date.now() - __t0 < %BUDGET%); __i++) {
  await boundRoots([{ name: __pageOf(__roots[__i]), findAllWithCriteria: () => [__roots[__i]] }], __b);
}
// (then the mains those met that are on no page of the file, each once across the calls, where time is left or this call
// began here: what is left goes to the next)
if (__i === __roots.length && (__i === __from || !__run || Date.now() - __t0 < %BUDGET%)) await boundLent(__b, __run ? __t0 + %BUDGET% : 0);
globalThis.__step = 'handing it over';
const __more = __i < __roots.length || __b.done.size < __b.met.size;
__put('bound', { run: __run, ...boundKept(__b), ...(__more && { at: __i }) });
return { handed: __b.size, effectStyles: __b.effectStyles.size, ...(__more && { more: true, at: __i + __b.done.size, of: __roots.length + __b.met.size }) };
}`;
export const boundCode = (settings = {}, budget = BOUND_BUDGET) => { const code = BOUND.replaceAll('%BUDGET%', String(budget)); return capped(`${shaped(code, settings).join('\n')}\n${code}`, 'bound call'); };

// (in as many calls as its code takes, shipped, as the components call goes: 0.150.0 took it past SHARE)
export function tokensCalls(settings = {}) {
  const source = plugin();
  const lines = source.split('\n');
  const a = lines.findIndex((l) => l.startsWith('async function collectLibrary('));
  const own = lines.slice(a, lines.findIndex((l, i) => i > a && l.startsWith('}')));
  const icons = ['iconPage', 'iconSets', 'groupOf', 'iconGroups', 'iconDescriptions'].map((n) => {
    const line = own.find((l) => l.startsWith(`  const ${n} = `));
    if (!line) throw new Error(`collectLibrary no longer reads ${n} on one line`);
    return line.trim();
  });
  const run = TOKENS.replace('%ICONS%', icons.join('\n'));
  return shipped(shaped(run, settings), run, 'tokens call');
}

/* The second call of a whole run: the plugin's collectLibrary, icons, graphics and previews included, on the tokens the
   first call read (its shared names and the lookups it gave up on taken up from the temporary page, as a part takes
   them), leaving the components, the sets it walked and what it left unrecorded, as one part's holder does. */
const COMPONENTS = `
${HANDOVER}
${TAG}
figma.skipInvisibleInstanceChildren = true;
const __t0 = Date.now();
${TAKE}
for (const v of __get('read', [])) varCache[v.id] = v;
const __r = await collectLibrary(true, { _meta: {} });
${written(`{ components: __r.components, sets: ${PLANNED}.flatMap((pg) => pg.sets.map((s) => s.id)), remoteMet: [...remoteMet.keys()], remoteWalked, unrecorded: leftUnrecorded(), unreadable: [...boundUnread(), ...unreadable], unanswered: unanswered - __from, unread, icons: __r.icons, graphics: __r.graphics, previews: __r.previews }`, ', components: __payload.components.length')}`;
// (given the tokens the first call read, so collectLibrary's own read of them, collectTokens, never runs)
export const componentsCalls = (settings = {}) => shipped(shaped(COMPONENTS, settings, { given: ['collectTokens'], icons: true }), COMPONENTS, 'components call');

/* Code past SHARE of the cap goes in as many calls as keep each under it (2026-12-03: the components call reached
   50 084 of use_figma's 50 000 characters with its dead code already cut). The plugin's top-level statements are split
   in runs of about equal size. Each call but the last keeps its run on the temporary page as the text of a function it
   never calls (code carried as a string would need the escapes the tool call decodes), under the code's own stamp, so a
   run another version of the code kept is never joined; the last joins every run kept, in order, with its own and the
   call's code (`run`), and runs them as one body. Code within SHARE is one call, as it was. Each call is held to
   SHARE, not only to the cap. `pieces`: the statements' code, as shaped gives it. `stored` (the store call's): the
   body is not run as it is but kept whole on the temporary page as the function `__snap(<params>)`, which each later part
   runs (partCode), and run once with `args`, in one call or in the last of its parts, each held to the cap rather than
   SHARE (98baaee8: material3's store call was 50 175 characters). */
export const SHARE = 40000;
const WRAP = 1200; // (what a part adds round its statements, the last's join, at most)
export function shipped(pieces, run, what, stored = null) {
  const whole = pieces.join('\n');
  const page = `figma.root.children.find((p) => p.name === ${JSON.stringify(SCRATCH)})`;
  const keepPage = `const __page = ${page} || Object.assign(figma.createPage(), { name: ${JSON.stringify(SCRATCH)} });`;
  // (the store call is held to the cap itself, as it was sent whole up to it: no run pays a call more for it)
  const LIM = stored ? CAP : SHARE;
  const one = stored ? `async function __snap(${stored.params}) {\n${whole}\n${run}}
${keepPage}
__page.setSharedPluginData('${NS}', 'code', __snap.toString());
return await __snap(${stored.args});` : `${whole}\n${run}`;
  if (one.length <= LIM) return [capped(one, what, LIM)];
  const n = Math.ceil((whole.length + run.length) / (LIM - WRAP)), each = (whole.length + run.length) / n;
  const runs = [[]];
  let size = 0;
  for (const piece of pieces) {
    if (size && (size + piece.length > LIM - WRAP || (runs.length < n && size + piece.length > each))) { runs.push([]); size = 0; }
    runs.at(-1).push(piece); size += piece.length + 1;
  }
  // the last part carries the run too: pieces it cannot hold beside the run go in a part of their own before it
  const len = (r) => r.reduce((x, p) => x + p.length + 1, 0), last = runs.at(-1), head = [];
  while (last.length > 1 && len(last) + run.length > LIM - WRAP) head.push(last.shift());
  if (head.length) runs.splice(runs.length - 1, 0, head);
  const stamp = createHash('sha1').update(whole + run).digest('hex').slice(0, 8), key = (i) => `code ${stamp} ${i}`;
  const kept = runs.slice(0, -1).map((r, i) => capped(`${keepPage}
__page.setSharedPluginData('${NS}', '${key(i)}', (async function () {
${r.join('\n')}
}).toString());
return { kept: '${i + 1} of ${runs.length}' };`, `${what}, part ${i + 1} of ${runs.length}`, LIM));
  return [...kept, capped(`const __page = ${page};
const __runs = [];
for (let i = 0; i < ${runs.length - 1}; i++) {
const t = __page ? __page.getSharedPluginData('${NS}', 'code ${stamp} ' + i) : '';
if (!t) throw new Error('part ' + (i + 1) + ' of ${runs.length} of this code is not kept on the temporary page: make that call first');
__runs.push(t);
}
__runs.push((async function () {
${runs.at(-1).join('\n')}
${run}
}).toString());
const __body = __runs.map((t) => t.slice(t.indexOf('{') + 1, t.lastIndexOf('}'))).join(String.fromCharCode(10));
${stored ? `const __src = 'async function __snap(${stored.params}) {' + String.fromCharCode(10) + __body + String.fromCharCode(10) + '}';
__page.setSharedPluginData('${NS}', 'code', __src);
return await (new Function('return ' + __src)())(${stored.args});` : 'return await new (Object.getPrototypeOf(async () => {}).constructor)(__body)();'}`, `${what}, part ${runs.length} of ${runs.length}`, LIM)];
}

/* A whole run: the tokens call, then the components call on the tokens it read, in as many calls as its code takes
   (shipped); collect the holders the tokens call and the last components call leave. */
const tokensSteps = (/** @type {any} */ settings) => tokensCalls(settings).map((code, i, all) => (i < all.length - 1 ? { call: `tokens: its code, part ${i + 1} of ${all.length}, kept for the last`, code, keeps: true } : { call: 'tokens', code }));
export function scriptCalls(settings = {}) {
  const parts = componentsCalls(settings);
  return [...tokensSteps(settings), ...parts.map((code, i) => ({ call: i < parts.length - 1 ? `components: its code, part ${i + 1} of ${parts.length}, kept for the last` : 'components, icons, graphics and previews', code }))];
}

const args = (part) => `${JSON.stringify(part.pages)}, ${JSON.stringify(part.scope)}, ${JSON.stringify(part.slice || null)}`;
/* The store call: the walk as one function, kept as shared plugin data on the temporary page, and its first part; in
   as many calls as its code takes (shipped), each but the last keeping its share of the walk. */
export const storeCode = (first, settings = {}) => shipped(shaped(PART, settings), PART, 'store call', { params: '__PAGES, __SCOPE, __SLICE', args: args(first) });
export const partCode = (part) => capped(`const __page = figma.root.children.find((p) => p.name === ${JSON.stringify(SCRATCH)});
const __src = __page ? __page.getSharedPluginData('${NS}', 'code') : '';
if (!__src) throw new Error('no stored walk on the temporary page: make the store call first');
return await (new Function('return ' + __src)())(${args(part)});`, 'part call');

/* Every call to make, in order, given what the plan returned. */
/* The part that takes up where `part` stopped for its time (`stopped`, as the part said it): its pages, the sets from
   the one it stopped in on, that set from the walk it stopped at to where its own slice of it ends. */
export function continued(plan, part, stopped) {
  const sets = plan.filter((pg) => part.pages.includes(pg.index)).flatMap((pg) => pg.sets.map((s) => s.id)).filter((id) => !part.scope || part.scope.includes(id));
  const at = sets.indexOf(stopped.id);
  if (at < 0) throw new Error(`a part stopped in set ${stopped.id}, which it was not given`);
  const own = part.slice && part.slice[stopped.id], end = own ? own[1] : stopped.of;
  if (own && stopped.at <= own[0]) throw new Error(`a part stopped in set ${stopped.id} at walk ${stopped.at + 1}, where its slice begins: no walk was made`);
  return { pages: part.pages, scope: sets.slice(at), walks: null, slice: { [stopped.id]: [stopped.at, end] }, of: stopped.of, from: stopped };
}

// (a continuation's name, which is also its tag: its set and a count, so no two of a run share one)
export const continuedName = (call, stopped, n) => `${call.replace(/, storing the walk$/, '').replace(/, continued .*$/, '')}, continued (${n}) at walk ${stopped.at + 1} of ${stopped.of} of set ${stopped.id}`;

export function calls(plan, settings = {}) {
  const parts = sized(plan), tokens = [{ call: 'what the components bind', code: boundCode(settings), handover: true }, ...tokensSteps(settings)];
  // (a library of tokens alone: the tokens call's holder is the whole run)
  if (!parts.length) return tokens;
  const say = (p, i) => `part ${i + 1} of ${parts.length}: ${p.slice ? `walks ${Object.values(p.slice)[0][0] + 1}–${Object.values(p.slice)[0][1]} of ${p.of} of one set` : `${p.walks} walks`} on page${p.pages.length > 1 ? 's' : ''} ${p.pages.join(', ')}`;
  return [
    ...tokens,
    ...storeCode(parts[0], settings).map((code, i, all) => (i < all.length - 1 ? { call: `${say(parts[0], 0)}, storing the walk: its code, part ${i + 1} of ${all.length}, kept for the last`, code, keeps: true } : { call: `${say(parts[0], 0)}, storing the walk`, code, part: parts[0] })),
    ...parts.slice(1).map((p, i) => ({ call: say(p, i + 1), code: partCode(p), part: p })),
    // (last, another library's components the parts met, and those met inside them: made again while it answers
    // `more`, each time from where the one before stopped for its time)
    { call: REMOTE_CALL, code: partCode({ pages: null, scope: null }), remote: true },
  ];
}
/* The call that walks another library's components a run in parts met, and the file's own mains deleted from it but
   still placed (code.js remoteMet, 0.141.0): a part of no pages. */
export const REMOTE_CALL = "another library's and deleted components the parts met (made again while it answers more: true)";

/* The holders of one run in parts, joined into the payload one whole run gives (with no icon files, graphics or
   previews: the parts name icons, as a run with icons off does). Refused unless the parts walked every set the
   tokens call found, each once, in its order. */
export function join(found) {
  const heads = found.filter((p) => p.tokens);
  if (heads.length !== 1) throw new Error(`${heads.length} of the holders hold the tokens: collect the tokens call's holder, once, with every part's`);
  const head = heads[0];
  const at = new Map(head.sets.map((id, i) => [id, i]));
  // (a set walked in slices: its parts ordered by where each slice starts, then joined into one, its walks in order)
  const from = (p) => { const c = (p.components || [])[0]; return c && c.slice && c.id === (p.sets || [])[0] ? c.slice[0] : 0; };
  const parts = joinSlices(found.filter((p) => !p.tokens).sort((x, y) => ((at.get(x.sets[0]) ?? Infinity) - (at.get(y.sets[0]) ?? Infinity)) || from(x) - from(y)));
  const walked = parts.flatMap((p) => p.sets);
  const seen = new Set(walked);
  const list = (ids) => ids.slice(0, 5).join(', ') + (ids.length > 5 ? ` and ${ids.length - 5} more` : '');
  const missing = head.sets.filter((id) => !seen.has(id));
  if (missing.length) throw new Error(`no part walked ${missing.length} planned set${missing.length > 1 ? 's' : ''} (${list(missing)}): run those parts, then collect every holder`);
  const twice = [...new Set(walked.filter((id, i) => walked.indexOf(id) !== i))];
  if (twice.length) throw new Error(`${list(twice)} walked more than once: collect each part's holder once`);
  const unplanned = walked.filter((id) => !at.has(id));
  if (unplanned.length) throw new Error(`${list(unplanned)} walked but not in the file the tokens call read: run the plan and its calls again`);
  if (walked.some((id, i) => at.get(id) !== i)) throw new Error('the parts do not follow the plan\'s order: make the calls `parts <plan.json>` gives');
  // (another library's and deleted components: every key a part met walked by the last calls, once; a holder before 0.139.0 says neither)
  const metKeys = [...new Set(parts.flatMap((p) => p.remoteMet || []))], got = parts.flatMap((p) => p.remoteWalked || []);
  const unwalked = metKeys.filter((k) => !got.includes(k));
  if (unwalked.length) throw new Error(`no call walked ${unwalked.length} of another library's or deleted component${unwalked.length > 1 ? 's' : ''} the parts met (${list(unwalked)}): make the last call (${REMOTE_CALL}) until it answers no more, then collect every holder`);
  const again = [...new Set(got.filter((k, i) => got.indexOf(k) !== i))];
  if (again.length) throw new Error(`another library's or deleted ${list(again)} walked more than once: collect each call's holder once`);
  const { tokens } = head;
  // as the whole walk keeps them: every one, once, in the plan's order (a holder before 0.152.0 lists them by node)
  tokens._meta.unrecorded = [...new Set(parts.flatMap((p) => p.unrecorded.flat()))];
  // each part says how many it added, from the count the calls before it left: whatever order the parts ran in, none is lost
  const unanswered = parts.reduce((n, p) => n + p.unanswered, head.unanswered);
  if (unanswered) tokens._meta.variablesUnanswered = unanswered;
  // (and each one given up on, by id and where, as the whole walk lists them: each call lists only its own)
  const lookups = [head, ...parts].flatMap((p) => p.unread || []);
  if (lookups.length) tokens._meta.unansweredLookups = lookups.slice(0, 40);
  // as the walk lists them: a set's entry, which says its page, each time; a variant's only when no entry before it has its name
  const unreadable = [];
  for (const x of [head, ...parts].flatMap((p) => p.unreadable || [])) if (x.page !== undefined || !unreadable.some((y) => y.name === x.name)) unreadable.push(x);
  // (a whole run's components call brings the icons, graphics and previews; parts bring none)
  const all = (k) => parts.flatMap((p) => p[k] || []);
  return withLookups(lookups, { tokens, components: all('components'), icons: all('icons'), iconSets: head.iconSets, iconPage: head.iconPage, ...(head.iconGroups && { iconGroups: head.iconGroups }), ...(head.iconDescriptions && { iconDescriptions: head.iconDescriptions }), graphics: all('graphics'), previews: all('previews'), ...(unreadable.length && { unreadable }) });
}

/* Two slices' tables of the variables their walks name (code.js takeVars: name → { id, key, collectionId }, or a list of
   them where two variables share the name), as one: each variable once, by id, in the order met. */
export function joinVariables(a, b) {
  const out = { ...(a || {}) };
  for (const [name, got] of Object.entries(b || {})) {
    const all = [...[].concat(out[name] || []), ...[].concat(got)].filter((x, i, xs) => xs.findIndex((y) => y.id === x.id) === i);
    out[name] = all.length === 1 ? all[0] : all;
  }
  return out;
}

/* Parts in order, each run of parts holding slices of one set joined into one part: the set's walks concatenated in
   order, every other field the first slice's (each slice records the whole set's, and the set's whole count). Refused
   where a slice walked other than its count, where the slices leave a gap, or where they end short of the set: a slice
   that never ran, or a set changed between the plan and its parts, is said, never a set short of walks. A set no slice
   could read (its properties unreadable) is one part, its unreadable entry said once. */
export function joinSlices(parts) {
  const out = [];
  for (const p of parts) {
    // (a part's first set, where it is a slice: the rest of a set its part before walked part of, or a large set's slice)
    const c = p.components && p.components.length && p.components[0].slice ? p.components[0] : null;
    const last = out[out.length - 1], lc = last && last.components && last.components[last.components.length - 1];
    for (const x of p.components || []) if (x.slice && (x.slice.length !== 3 || x.variants.length !== x.slice[1] - x.slice[0])) throw new Error(`a slice of set ${x.id} walked ${x.variants.length} of its ${x.slice[1] - x.slice[0]} walks, or says no count of the set's (a walk before 0.116.0): run the plan and its calls again`);
    // (slices of a set no slice could read: each part names the set and holds no component)
    const bare = (x) => x && x.sets && x.sets.length === 1 && !(x.components || []).length;
    if (!c && bare(p) && bare(last) && last.sets[0] === p.sets[0]) { for (const u of p.unreadable || []) if (!last.unreadable.some((y) => JSON.stringify(y) === JSON.stringify(u))) last.unreadable.push(u); continue; }
    if (c && lc && lc.id === c.id && lc.slice) {
      if (c.slice[0] < lc.slice[1]) throw new Error(`set ${c.id}'s walks ${c.slice[0] + 1}–${Math.min(lc.slice[1], c.slice[1])} were walked twice: collect each part's holder once`);
      if (c.slice[0] > lc.slice[1]) throw new Error(`the slices of set ${c.id} leave walks ${lc.slice[1] + 1}–${c.slice[0]} unwalked: run every part, then collect each holder once`);
      lc.variants = lc.variants.concat(c.variants);
      // (the variables each slice's walks name, joined: one entry per name, a list where two variables share it, snapshot 0.135.0)
      if (c.variables) lc.variables = joinVariables(lc.variables, c.variables);
      if (c.slice[2] !== lc.slice[2]) throw new Error(`set ${c.id} counted ${lc.slice[2]} walks in one slice and ${c.slice[2]} in another: it changed between the plan and its parts; run the plan and its calls again`);
      lc.slice = [lc.slice[0], c.slice[1], c.slice[2]];
      // (the sets after it, where the part went on past it: a part that took up where another stopped for its time)
      last.components.push(...p.components.slice(1).map((x) => ({ ...x })));
      last.sets = [...last.sets, ...p.sets.filter((id) => !last.sets.includes(id))];
      for (const k of ['unrecorded', 'unreadable', 'unread', 'remoteMet', 'remoteWalked']) last[k] = (last[k] || []).concat(p[k] || []);
      last.unanswered = (last.unanswered || 0) + (p.unanswered || 0);
      continue;
    }
    // (copies: the holders read are left as read, a join run again on them gives the same)
    out.push({ ...p, components: (p.components || []).map((x) => ({ ...x })), sets: [...(p.sets || [])], unreadable: [...(p.unreadable || [])] });
  }
  // a joined set from its first walk: the slice said no more (one that starts later is a slice that never ran)
  for (const p of out) for (const c of p.components || []) if (c.slice) {
    if (c.slice[0] !== 0) throw new Error(`set ${c.id}'s walks 1–${c.slice[0]} were never walked: run every part, then collect each holder once`);
    if (c.slice[1] !== c.slice[2]) throw new Error(`set ${c.id}'s walks ${c.slice[1] + 1}–${c.slice[2]} were never walked: run every part, then collect each holder once`);
    delete c.slice;
  }
  return out;
}

/* One whole run's holder as it is; a run in parts' holders (one alone too) joined, which refuses what is missing. */
/* The whole list of lookups a run gave up on, beside the payload and never stored (the payload's own keeps 40, to say). */
const withLookups = (lookups, payload) => Object.defineProperty(payload, 'lookups', { value: lookups, enumerable: false, configurable: true });

/* A component Figma's app never answered an import of is asked of Figma's REST API: a key the API says no one here may
   see (403) or that names nothing (404) is a key no import could name, which Figma's cloud says at once ("not found")
   and its desktop app leaves unanswered (2026-12-07: a slot's 15 preferred sets, from a library this account cannot
   see, hung every import, and the breaker left 290 more lookups unasked). Each such lookup is settled: its name stays
   null, as an answered import's would be, and it leaves the count the store refuses on. One the API names takes that
   name, as the import names it (a variant by its set). Any other answer leaves it unanswered. */
export async function settleUnseen(payload, { token, send = globalThis.fetch, sleep } = {}) {
  const meta = payload.tokens && payload.tokens._meta;
  if (!meta || !meta.variablesUnanswered) return { settled: 0, named: 0 };
  // (every run mcp.mjs makes is two holders or more, joined with every lookup listed; a lone holder, an older release's
  // whole run, lists the 40 its tokens say, and what is past them stays unanswered)
  const lookups = payload.lookups || meta.unansweredLookups || [];
  const keys = [...new Set(lookups.filter((x) => x.kind === 'component').map((x) => x.id))];
  const answer = new Map();
  // (one ask of a key, version.cjs componentOrigin: a key no one here may view (403) or that names nothing (404) settles
  // with no name; a refusal of the token itself, a bad one or one short of a scope, is said with Figma's own words, so
  // the store's refusal names the key to make again rather than blame Figma's app; any other answer leaves it unanswered)
  for (const key of keys) {
    const o = await componentOrigin(key, token, { send, sleep });
    if (!o) continue;
    if (o.refused) meta.restRefused ||= o.refused;
    else answer.set(key, o.status === 200 ? o.name : null);
  }
  if (!answer.size) return { settled: 0, named: 0 };
  let named = 0;
  (function fill(o) {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o.preferred) && Array.isArray(o.preferredNames)) o.preferred.forEach((k, i) => { if (o.preferredNames[i] == null && answer.get(k)) { o.preferredNames[i] = answer.get(k); named++; } });
    for (const v of Array.isArray(o) ? o : Object.values(o)) fill(v);
  })(payload.components);
  const left = lookups.filter((x) => !(x.kind === 'component' && answer.has(x.id)));
  const settled = lookups.length - left.length;
  meta.variablesUnanswered -= settled;
  if (meta.variablesUnanswered > 0) meta.unansweredLookups = left.slice(0, 40); else { delete meta.variablesUnanswered; delete meta.unansweredLookups; }
  withLookups(left, payload);
  return { settled, named };
}

export const payloadOf = (found) => (found.length === 1 && !found[0].sets ? found[0] : join(found));

/* The payload from a holder as REST gives it: its count, and each entry wherever under it it sits. */
export function joined(node) {
  const data = {};
  const visit = (n) => { Object.assign(data, ((n.sharedPluginData || {})[NS]) || {}); for (const c of n.children || []) visit(c); };
  visit(node);
  const count = Number(data.n);
  if (!count) throw new Error(`${node.id} holds no snapshot: run the script again, then collect from the holder it returns`);
  const parts = Array.from({ length: count }, (_, i) => data[`c${i}`]);
  const missing = parts.findIndex((p) => typeof p !== 'string');
  if (missing >= 0) throw new Error(`${node.id} holds ${count} parts and part ${missing} is missing: run the script again`);
  return JSON.parse(parts.join(''));
}

/* use_figma's file is called "Document" whatever its name: the name is Figma's own, from the same answer. */
export function named(payload, name) {
  if (name && payload.tokens && payload.tokens._meta) payload.tokens._meta.file = name;
  return payload;
}

/* The library file the holder is in. A project may route several (tokens, components, icons), and reading the
   first one's key for every collect read the holder from the wrong file: with more than one, `--file` names it. */
export function libraryKey(routed, chosen) {
  const keyed = routed.filter((e) => e.key);
  if (chosen) return keyed.some((e) => e.key === chosen) ? { key: chosen } : { error: `routes no library file with the key ${chosen}; its keys: ${keyed.map((e) => e.key).join(', ') || 'none'}` };
  if (keyed.length === 1) return { key: keyed[0].key };
  if (!keyed.length) return { error: 'routes no library file with a key' };
  return { error: `routes ${keyed.length} library files: name the one the script ran in with --file <key> (${keyed.map((e) => `${e.key}${e.name ? ` ${e.name}` : ''}`).join(', ')})` };
}

/* The holders on the temporary page that are whole (each says its count last, once every chunk is written) and that
   one call of one run wrote (`tag`, the `globalThis.__RUN` bridged sets for each call). */
export const holdersCode = (tag) => `const p = figma.root.children.find((x) => x.name === ${JSON.stringify(SCRATCH)});
return p ? p.children.filter((c) => c.name === ${JSON.stringify(HOLDER)} && c.getSharedPluginData(${JSON.stringify(NS)}, 'run') === ${JSON.stringify(tag)} && c.getSharedPluginData(${JSON.stringify(NS)}, 'n')).map((c) => c.id) : [];`;
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
// (the bridge's own words for a call it gave up on, and the plugin's for one it timed out itself)
const TIMED_OUT = /plugin_timeout|timed out/i;

/* The run in parts through the Desktop Bridge rather than an agent's use_figma calls: the same plan and calls, the same
   holders, read and delivered as collect reads them, so nothing of the walk or its payload differs; only who carries
   each call. `exec(code, what, timeout)` runs one body in the library file and returns its value. The holders are
   returned for the REST read; the temporary page is the caller's to remove after it (`CLEANUP`), and is removed here
   when a call fails, so a failed run leaves nothing in the file. Each call's holder is stamped with this run and the
   call (`globalThis.__RUN`). A call that timed out may still be running in Figma: its holder is waited for, the page read every
   `every` ms (each read given `poll` ms) until `within` ms have passed by the clock; none, and the page is kept (a
   cleanup would pull it from under a part still writing), the error saying so (`kept`). */
export async function bridged(exec, settings = {}, { within = 600000, every = 15000, poll = 20000, sleep = wait, now = Date.now, run = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, guard = '', after = '' } = {}) {
  const plan = await exec(planCode(settings), 'the plan');
  const holders = [];
  const late = async (tag, call) => {
    for (const end = now() + within; ;) {
      const ids = await exec(holdersCode(tag), `${call}: waiting for its holder`, poll).catch(() => []);
      if (ids && ids.length) return ids[0];
      if (now() + every > end) return null;
      await sleep(every);
    }
  };
  try {
    // (a part that stopped for its time is followed by the part that takes up where it stopped, made at once)
    const queue = calls(plan, settings);
    let more = 0;
    for (let i = 0; i < queue.length; i++) {
      const c = queue[i];
      const tag = `${run} ${c.call}`;
      let r;
      try { r = await exec(`${guard}globalThis.__RUN = ${JSON.stringify(tag)};\ntry {\n${c.code}\n} finally { delete globalThis.__RUN;${after ? ` ${after}` : ''} }`, c.call); } catch (e) {
        // (a store call's kept part writes no holder: never waited on for one)
        if (!TIMED_OUT.test(e.message) || c.keeps) throw e;
        // (a handover call outlasting the bridge leaves the tokens call to walk for itself: nothing it holds is lost)
        if (c.handover) continue;
        const id = await late(tag, c.call);
        if (!id) throw Object.assign(new Error(`${c.call} outlasted the bridge and left no holder in ${Math.round(within / 1000)} s; it may still be writing, so the temporary page is kept: once Figma is idle, pass \`node mcp.mjs cleanup\` to the file`), { kept: true });
        // (where it stopped for its time, kept on its holder: a part recovered so is taken up where it stopped too)
        const st = await exec(`const h = await figma.getNodeByIdAsync(${JSON.stringify(id)}); return h ? h.getSharedPluginData('${NS}', 'stopped') : '';`, `${c.call}: where it stopped`, poll).catch(() => '');
        let stopped = null; try { stopped = typeof st === 'string' && st ? JSON.parse(st) : null; } catch { /* a stamp nobody can read is none */ }
        // (another library's components' call recovered so is made again: whether it had more to walk is not kept)
        r = { holder: id, ...(stopped && { stopped }), ...(c.remote && { more: true }) };
      }
      // (a call that hands its read to the next leaves no holder: BOUND, made again from where it stopped for its time
      // until it finishes, each time from further on; and a store call's part that keeps its code for the last)
      // (one that took up nowhere further, its handover lost, is left: the tokens call walks for itself, as after a timeout)
      if (c.handover && r && r.more && r.at > (c.at || 0)) queue.splice(i + 1, 0, { ...c, call: `what the components bind, from component ${r.at + 1} of ${r.of}`, at: r.at });
      if (c.handover || c.keeps) continue;
      if (!r || !r.holder) throw new Error(`${c.call} left no holder (${JSON.stringify(r).slice(0, 200)})`);
      holders.push(r.holder);
      if (c.remote && r.more) queue.splice(i + 1, 0, { ...c, call: `${REMOTE_CALL}, continued (${++more})` });
      if (r.stopped && c.part) {
        const next = continued(plan, c.part, r.stopped);
        queue.splice(i + 1, 0, { call: continuedName(c.call, r.stopped, ++more), code: partCode(next), part: next });
      }
    }
  } catch (e) { if (!e.kept) await exec(CLEANUP, 'cleanup').catch(() => {}); throw e; }
  return holders;
}

/* collect's read of the holders, tried again while Figma's copy of the file has not caught up with the bridge's writes
   (a holder written seconds before is not yet there): after `every` ms, twice as long each time, the last wait cut to
   end at `within` ms, then once more. */
export async function readSettled(readIt, { within = 120000, every = 5000, sleep = wait } = {}) {
  for (let t = 0, step = every; ; step *= 2) {
    try { return await readIt(); } catch (e) {
      if (!/is not in the file|holds no snapshot/.test(e.message) || t >= within) throw e;
      const nap = Math.min(step, within - t);
      await sleep(nap); t += nap;
    }
  }
}

/* Ctrl-C mid-run: the temporary page removed, then the exit; once (a second Ctrl-C exits at once). Returns the hook's
   remover. */
export function onInterrupt(cleanup, proc = process) {
  let once = false;
  const hook = async () => {
    if (once) return proc.exit(130);
    once = true;
    await cleanup().catch(() => {});
    proc.exit(130);
  };
  proc.on('SIGINT', hook);
  return () => proc.off('SIGINT', hook);
}

/* collect reads its holders PER_READ to a call (ids=a,b,c), not one call each: a 31-part run read in 31 calls, in
   sequence, was what Figma rate-limited (2026-11-30). Four, from what a holder weighs as REST answers it (its text
   escaped once more inside the JSON): across one large library's 26 parts (a saved payload, 2026-11-27) 1.6 MB at the
   median and 5 MB at most, so an answer of four is about 6.5 MB, and under 15 MB for the heaviest four; a single holder
   of 5 MB has been read in one answer. A 31-part run is then read in 8 calls, and the answer stays a few holders' size
   rather than the whole run's (46 MB there). */
export const PER_READ = 4;

/* The holders' payloads: one holder is a whole run's; several are the holders of a run in parts, joined. `got`
   (id → what it held) keeps every holder read whole, so readSettled's next try fetches only the ones still missing;
   a 429 is waited out by the shared rule (tools/shared/figma-rest.cjs), and says which holders it was reading. */
export async function read(fileKey, ids, token, { got = new Map(), per = PER_READ, fetch: send = globalThis.fetch, sleep } = {}) {
  const all = [].concat(ids), want = [...new Set(all)].filter((id) => !got.has(id));
  let first = null;
  for (let i = 0; i < want.length; i += per) {
    const batch = want.slice(i, i + per), list = batch.join(',');
    const r = await limited(() => send(`https://api.figma.com/v1/files/${fileKey}/nodes?ids=${encodeURIComponent(list)}&plugin_data=shared`, { headers: { 'X-Figma-Token': token }, signal: AbortSignal.timeout(120000) }), { what: batch.join(', '), sleep });
    if (!r.ok) throw new Error(`Figma answered ${r.status} reading ${batch.join(', ')}: ${(await r.text()).slice(0, 200)}`);
    const answer = await r.json();
    for (const id of batch) {
      try {
        const node = (answer.nodes || {})[id];
        if (!node || !node.document) throw new Error(`${id} is not in the file: run the script again`);
        got.set(id, { payload: joined(node.document), name: answer.name });
      } catch (e) { first ||= e; }
    }
  }
  if (first) throw first;
  const found = all.map((id) => got.get(id));
  const payload = named(payloadOf(found.map((f) => f.payload)), found[0].name);
  // the file read is the one the payload names, whether or not the cloud gave the run its key
  if (payload.tokens && payload.tokens._meta) payload.tokens._meta.fileKey ||= fileKey;
  // (each component import Figma's app left unanswered, asked of the REST API: settleUnseen)
  await settleUnseen(payload, { token, send, sleep });
  return payload;
}

async function main(argv) {
  const flag = (f) => { const i = argv.indexOf(f); return i > 0 ? argv[i + 1] : null; };
  const [cmd, name, ...ids] = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1].startsWith('--')));
  // (the file's settings, as the router answers the plugin: --project, and --file where it routes several)
  const settingsOf = () => {
    if (!flag('--project')) { console.error('mcp.mjs: no --project, so the run is sent no settings of the file: it reads its conventions from names and says so'); return {}; }
    const P = require('./projects.cjs'), p = P.projects().list.find((x) => x.name === flag('--project'));
    if (!p) { console.error(`no project called ${flag('--project')}`); process.exit(2); }
    const { key, error } = libraryKey(P.entries(p.files.library), flag('--file'));
    if (error) { console.error(`${p.name}: ${error}`); process.exit(2); }
    return P.fileSettings([p], [key]);
  };
  if (cmd === 'script') return process.stdout.write(JSON.stringify(scriptCalls(settingsOf()), null, 1) + '\n');
  if (cmd === 'cleanup') return process.stdout.write(CLEANUP + '\n');
  // (a part that answered `stopped`: the call that takes up where it stopped, given the part's own `part` as listed)
  if (cmd === 'parts' && flag('--stopped')) { const part = JSON.parse(flag('--part') || 'null'), st = JSON.parse(flag('--stopped')); if (!part) { console.error('parts <plan.json> --part <its part, as listed> --stopped <what it answered>'); process.exit(2); } const next = continued(JSON.parse(fs.readFileSync(name, 'utf8')), part, st); return process.stdout.write(JSON.stringify([{ call: continuedName('part', st, 1), code: partCode(next), part: next }], null, 1) + '\n'); }
  if (cmd === 'parts') return process.stdout.write(name ? JSON.stringify(calls(JSON.parse(fs.readFileSync(name, 'utf8')), settingsOf()), null, 1) + '\n' : planCode(settingsOf()) + '\n');
  if (cmd === 'bridge') return bridge(name, flag);
  if (cmd !== 'collect' || !name || !ids.length) { console.error('usage: mcp.mjs script (a whole run, as JSON) | parts [<plan.json>] [--project <name> [--file <key>]] | parts <plan.json> --part <json> --stopped <json> | collect <project> <holder id>… [--file <key>] [--repo <dir>] [--save <file>] | cleanup | bridge <project> [--file <key>] [--repo <dir>] [--save <file>]'); process.exit(2); }
  const contract = require('./projects.cjs');
  const { deliver } = require('./deliver.cjs');
  const { tokenFor } = require('./version.cjs');
  const project = contract.projects().list.find((p) => p.name === name);
  if (!project) { console.error(`no project called ${name}`); process.exit(2); }
  const { key: fileKey, error } = libraryKey(contract.entries(project.files.library), flag('--file'));
  if (error) { console.error(`${name}: ${error}`); process.exit(2); }
  // a toolkit branch writes no real project's store: asked before Figma is read (shared/trial.cjs, deliver.cjs's answer)
  const target = flag('--repo') ? { ...project, repo: path.resolve(flag('--repo')) } : project;
  { const no = require('./deliver.cjs').refusalOf(target); if (no) { console.error(no); process.exit(2); } }
  const token = tokenFor(project.repo, {});
  if (!token) { console.error('no Figma token: bin/set-key figma'); process.exit(2); }
  const payload = await read(fileKey, ids, token);
  if (flag('--save')) fs.writeFileSync(flag('--save'), JSON.stringify(payload));
  const r = await deliver(target, 'library', payload);
  console.log(`${name}: ${r.result}${r.why ? ` — ${r.why}` : ''}`);
  console.log('Then remove the temporary page: pass `node mcp.mjs cleanup` to use_figma.');
  process.exit(r.result === 'written' ? 0 : 1);
}

/* `bridge <project>`: the run in parts through the project's docs service, which holds the Desktop Bridge, with the
   library file open in Figma; then collect's read and delivery, and the temporary page removed. */
/* One run at a time in a file: the snapshot takes the drawing's own marker (to-figma's root plugin data
   'to-figma-running', its beat in 'to-figma-beat'), so a drawing and a snapshot in one file wait for each other rather
   than one removing the page the other writes (2026-11-30: a draw begun mid-snapshot took its holder away). A run is
   alive while it beats; one silent past LAPSE is stalled, as to-figma reads it. exec(code, what) → the code's return.
   Resolves release(), or throws with the refusal; the beat every `every` ms until released. */
// (a drawing by code from before the move to shared plugin data holds the file under the private keys: read too, where
// private plugin data is not refused)
const PRIV = (k) => `(() => { try { return figma.root.getPluginData('${k}'); } catch (e) { return ''; } })()`;
export const CLAIM = (token) => `const b = Math.max(+figma.root.getSharedPluginData(${DQ}, 'to-figma-beat') || 0, +${PRIV('to-figma-beat')} || 0), r = Math.max(+figma.root.getSharedPluginData(${DQ}, 'to-figma-running') || 0, +${PRIV('to-figma-running')} || 0);
if (r && Date.now() - Math.max(b, r) < ${LAPSE}) return { refused: 'another drawing or snapshot is still running in this file (last heard ' + Math.round((Date.now() - Math.max(b, r)) / 1000) + ' s ago); wait for it' };
figma.root.setSharedPluginData(${DQ}, 'to-figma-running', '${token}'); figma.root.setSharedPluginData(${DQ}, 'to-figma-beat', String(Date.now())); return { ok: true };`;
// (the cloud's kept parts and answers, cleared at the end of a --cloud run)
export const FORGET = `for (const k of figma.root.getSharedPluginDataKeys(${JSON.stringify(DRAW_NS)})) if (k.startsWith('part ') || k.startsWith('answer ')) figma.root.setSharedPluginData(${JSON.stringify(DRAW_NS)}, k, ''); return 1;`;
// (a beat as a statement, no return: the end of each part's call, in its finally)
export const STAMP = (token) => `if (figma.root.getSharedPluginData(${DQ}, 'to-figma-running') === '${token}') figma.root.setSharedPluginData(${DQ}, 'to-figma-beat', String(Date.now()));`;
export const BEAT = (token) => `if (figma.root.getSharedPluginData(${DQ}, 'to-figma-running') === '${token}') figma.root.setSharedPluginData(${DQ}, 'to-figma-beat', String(Date.now())); return 1;`;
export const RELEASE = (token) => `if (figma.root.getSharedPluginData(${DQ}, 'to-figma-running') === '${token}') { figma.root.setSharedPluginData(${DQ}, 'to-figma-running', ''); figma.root.setSharedPluginData(${DQ}, 'to-figma-beat', ''); } return 1;`;
// each part, first: still this run's file (a drawing that took it after the claim lapsed stops the snapshot), and a
// beat; between calls the runner beats (claimFile), and no call outlasts the lapse (LAPSE, cloud-draw.mjs). No beat from
// inside a part: a timer there broke the cloud call it ran in (2026-12-07)
export const HOLDS = (token) => `if (figma.root.getSharedPluginData(${DQ}, 'to-figma-running') !== '${token}') throw new Error('another drawing or snapshot took this file while this one was silent; run it again');\nfigma.root.setSharedPluginData(${DQ}, 'to-figma-beat', String(Date.now()));\n`;
export async function claimFile(exec, { token = Date.now(), every = 15000, forget = null } = {}) {
  const r = await exec(CLAIM(token), 'the file', 30000);
  if (!r || !r.ok) throw new Error((r && r.refused) || 'the file could not be claimed');
  let on = true;
  // (one beat at a time: behind a long call, as in the cloud where calls run one after another, ticks are skipped,
  // never queued forty deep)
  let busy = false;
  const timer = setInterval(() => { if (on && !busy) { busy = true; exec(BEAT(token), 'beat', 10000).catch(() => {}).finally(() => { busy = false; }); } }, every);
  timer.unref?.();
  // (`forget`, code run while the file is still held, before it is let go: a run that claims it next keeps what it writes)
  const release = async () => { on = false; clearInterval(timer); if (forget) await exec(forget, 'forget', 30000).catch((e) => console.error(`the kept parts were not cleared (${e.message})`)); await exec(RELEASE(token), 'release', 10000).catch(() => {}); };
  return Object.assign(release, { token });
}

/* The service a bridge run uses: the library's docs service (find), else one started for this run alone (start: as
   eval.mjs --draw starts one, the bridge only, on a free port of the plugin's range), the file then waited for, three
   minutes, to connect to it (the plugin looks for a new service every 10 s, but in a file not in front Chromium runs
   its timers about once a minute: an open plugin missed a minute's wait, 2026-12-07) (files(svc) → the file keys connected). Resolves { svc, stop } (stop ends a started one, a no-op
   otherwise); throws with what to do, having stopped what it started. A docs service another checkout runs (ours(svc)
   false: a worktree's run, the main checkout's service supervised by the login item) is passed over and left running,
   since every call to it would be refused (services.mjs vouch): one is started beside it, or one the file is already
   connected to used, said (say(startedPort, passedOver) or say(null, passedOver, used)). */
export async function serviceForRun({ find, ours = () => true, connected = async () => null, start, files, fileKey, say = () => {}, wait = 180000, poll = 1000, now = () => Date.now(), sleep = (ms) => new Promise((ok) => setTimeout(ok, ms)) }) {
  const found = find(), other = found && !(await ours(found)) ? found : null;
  if (found && !other) return { svc: found, stop: async () => {} };
  // else a running one the file is already connected to (connectedService), before one the plugin would not dial
  const near = await connected();
  // (a dashboard started on demand, kept alive while the run lives by connectedService, let go at its end)
  if (near) { if (other) say(null, other, near); return { svc: near, stop: async () => { if (near.onDemand) (await import('../figma-audit/services.mjs')).letGo(near); } }; }
  let started;
  try { started = await start(); } catch (e) { throw new Error(`no docs service for the library, and none could be started for the run: ${e.message}`); }
  const svc = { port: started.port, data: started.data };
  say(started.port, other);
  for (const t0 = now(); ; await sleep(poll)) {
    let have = []; try { have = await files(svc); } catch { /* not answering yet */ }
    if (have.includes(fileKey)) return { svc, stop: () => started.stop() };
    if (now() - t0 >= wait) { await started.stop(); throw new Error(`${fileKey} did not connect within ${wait / 1000} s: open it in Figma and run the Desktop Bridge plugin in it`); }
  }
}

/* A screens snapshot through the Desktop Bridge. The bridge has no 50 kB cap and answers over its own socket, so the
   plugin's whole file is sent as one body (HEADLESS, `SCREENS`): no temporary page, no REST read and no token, and
   nothing written in the file. `__html__` is shadowed, as the bridge has a window of its own the plugin would take
   over; the file's settings are sent as the router answers the plugin (projects.cjs fileSettings). */
/* (`ids`: the frames to read alone, the screens leg's read back; none, every screen) */
export const screensCode = (settings = {}, ids = null) => `const __html__ = undefined;\nconst SCREENS = ${ids === 'names' || (ids && ids.length) ? JSON.stringify(ids) : 'true'};\n${withSettings(fs.readFileSync(PLUGIN, 'utf8'), settings)}\nreturn __headless();\n`;
/* The run: one call (a screens file read slowly took minutes, 2026-12-04: ten allowed, as a library part is), its
   payload held to what the router holds a post to before it is delivered: the shape (payload.cjs screens, `check`), and
   the file routed to this project as its screens file (`route` → null, or why not). Throws with the refusal. */
// (and no larger than the router takes a post, `largest`, projects.cjs LARGEST: refused in the router's own words for its 413)
export async function screensRun(exec, { settings = {}, check, route, largest = require('./projects.cjs').LARGEST }) {
  const payload = await exec(screensCode(settings), 'the screens', 600000);
  if (!payload || !Array.isArray(payload.screens)) throw new Error(`the screens call returned no payload (${JSON.stringify(payload).slice(0, 200)})`);
  return held(payload, { check, route, largest });
}
/* A screens payload held to what the router holds a post to: its size, its shape, its routing. Throws with the refusal. */
function held(payload, { check, route, largest }) {
  if (Buffer.byteLength(JSON.stringify(payload)) > largest) throw new Error(`A snapshot is at most ${largest >> 20} MB, so nothing was written.`);
  const problems = check(payload);
  if (problems.length) throw new Error(`the screens payload does not match payload.cjs: ${problems.slice(0, 3).join('; ')}`);
  const no = route(payload);
  if (no) throw new Error(no);
  return payload;
}

/* A screens snapshot through Figma's cloud (report 519a5f59: one call of the whole file runs past the cloud's ~200 s
   a call): the frames listed first (`SCREENS = 'names'`), then the ready ones read by id, `per` to a call, as the
   screens leg reads its frames back; joined (joinScreens) into the payload one bridge call returns, then held to what
   screensRun holds it to. `exec(code, what)`. */
export const SCREENS_PER_CALL = 2;
export async function screensCloudRun(exec, { settings = {}, check, route, largest = require('./projects.cjs').LARGEST, per = SCREENS_PER_CALL, forget = FORGET }) {
  // (what the run kept in the screens file, its code's parts and its large answers, cleared when it ends, success or
  // failure: the file is the project's own, and a run leaves nothing behind in it, §D 29)
  try { return await screensCloudRunKept(exec, { settings, check, route, largest, per }); } finally { if (forget) await exec(forget, 'clearing what the run kept').catch((e) => console.error(`what the run kept in the screens file was not cleared (${String(e && e.message || e).split('\n')[0]})`)); }
}
async function screensCloudRunKept(exec, { settings, check, route, largest, per }) {
  const names = await exec(screensCode(settings, 'names'), 'the screens\' names');
  if (!names || !Array.isArray(names.screens)) throw new Error(`the screens' names call returned no payload (${JSON.stringify(names).slice(0, 200)})`);
  const ready = names.screens.filter((x) => x.devStatus).map((x) => x.id), parts = [];
  for (let i = 0; i < ready.length; i += per) parts.push(await exec(screensCode(settings, ready.slice(i, i + per)), `frames ${i + 1}-${Math.min(i + per, ready.length)} of ${ready.length}`));
  return held(joinScreens(names, parts), { check, route, largest });
}
/* The names call's list with each ready frame's read in its place: the payload a whole-file read returns, its _meta the
   names call's, unmarked, with every part's unrecorded and guessed kinds. A ready frame no part returned, or one a part
   did not find, throws: a snapshot missing a frame is never delivered. */
export function joinScreens(names, parts) {
  const byId = new Map(), unrecorded = new Set(names._meta.unrecorded || []), guessed = new Set(names._meta.guessed || []), unreadable = new Map();
  for (const p of parts) {
    if (!p || !Array.isArray(p.screens)) throw new Error(`a frames call returned no payload (${JSON.stringify(p).slice(0, 200)})`);
    if ((p._meta.notFound || []).length) throw new Error(`frames not found at a page's top: ${p._meta.notFound.join(', ')}`);
    for (const x of p.screens) byId.set(x.id, x);
    for (const u of p._meta.unrecorded || []) unrecorded.add(u);
    for (const u of p.unreadable || []) unreadable.set(JSON.stringify(u), u);
    for (const g of p._meta.guessed || []) guessed.add(g);
  }
  const screens = names.screens.map((x) => {
    if (!x.devStatus) return x;
    const got = byId.get(x.id);
    if (!got) throw new Error(`the ready frame ${x.page} / ${x.frame} (${x.id}) was not read`);
    return got;
  });
  const { names: _n, guessed: _g, ...meta } = names._meta;
  return { _meta: { ...meta, unrecorded: [...unrecorded], ...(guessed.size && { guessed: [...guessed] }) }, ...(unreadable.size && { unreadable: [...unreadable.values()] }), screens };
}

async function bridge(name, flag) {
  const contract = require('./projects.cjs');
  const { deliver } = require('./deliver.cjs');
  const { tokenFor } = require('./version.cjs');
  const project = name && contract.projects().list.find((p) => p.name === name);
  if (!project) { console.error(name ? `no project called ${name}` : 'usage: mcp.mjs bridge <project> [--file <key>] [--repo <dir>] [--save <file>] [--cloud]'); process.exit(2); }
  // a screens file named, by its key or its stamped id: its own route (screensBridge), the library's left as it is
  const screens = screensEntry(contract.entries(project.files.screens), flag('--file'));
  if (screens && screens.error) { console.error(`${name}: ${screens.error}`); process.exit(2); }
  if (screens) return screensBridge(project, flag, screens.key, process.argv.includes('--cloud'));
  const { key: fileKey, error } = libraryKey(contract.entries(project.files.library), flag('--file'));
  if (error) { console.error(`${name}: ${error}`); process.exit(2); }
  const token = tokenFor(project.repo, {});
  if (!token) { console.error('no Figma token: bin/set-key figma'); process.exit(2); }
  const where = contract.layout(null, contract.labelOf(project.home));
  if (where.error) { console.error(where.error); process.exit(2); }
  // (asked before the bridge draws or reads anything: shared/trial.cjs, deliver.cjs's answer)
  const target = flag('--repo') ? { ...project, repo: path.resolve(flag('--repo')) } : project;
  { const no = require('./deliver.cjs').refusalOf(target); if (no) { console.error(no); process.exit(2); } }
  // (--cloud: each call through Figma's cloud, cloud-draw's hook transport, with no Desktop Bridge and no Figma app;
  // else the project's docs service, or one started for the run)
  let run, stopStarted;
  if (process.argv.includes('--cloud')) {
    const { cloudExec, stream } = await import('../component-contract/cloud-draw.mjs');
    const st = stream(), ex = cloudExec(fileKey, token, { run: st.turn });
    run = (code, timeout) => ex(code, timeout, { does: 'reads', leaves: 'the run\'s claim, its temporary page and its kept parts, cleared when it ends' });
    // (its parts kept in the file as the calls ran, the code a call needs past one call's cap: cleared as it lets the
    // file go, under its claim, so a library it does not draw in keeps none of them, cloud-draw's keepsIn; a claim
    // refused clears nothing of the run holding the file)
    stopStarted = async () => st.close();
  } else {
    let svc;
    const { serviceFor, figmaExec, statusOf, running, connectedService, ours } = await import('../figma-audit/services.mjs');
    // no docs service for the library of this checkout: one started for this run alone (serviceForRun)
    const log = path.join((await import('node:os')).tmpdir(), `bridge-service-${process.pid}.log`);
    try {
      ({ svc, stop: stopStarted } = await serviceForRun({
        find: () => serviceFor(where.audit), ours, connected: () => connectedService([fileKey]), fileKey,
        start: async () => { const { startService, claimedPorts } = await import('../component-contract/eval.mjs'); return startService({ log, claimed: claimedPorts(contract, running), sweepList: running }); },
        files: async (s) => ((await statusOf(s, { timeout: 3000 })).files || []).map((f) => f.fileKey),
        say: (port, other, near) => console.error(`${name}: ${other ? `the docs service for ${where.audit} on port ${other.port} runs another checkout${other.server ? ` (${other.server})` : ''}, left running` : `no docs service for ${where.audit}`}: ${near ? `the service on port ${near.port}, which the file is connected to, used` : `one started for this run on port ${port}, waiting for the file to connect (run the Desktop Bridge plugin in it; its log: ${log})`}`),
      }));
    } catch (e) { console.error(`${name}: ${e.message}`); process.exit(2); }
    // (a part took up to 132 s in the cloud, 2026-11-25: ten minutes a call)
    // (allowed past the bridge's budget, services.mjs LONG_MS: each part stops itself at BUDGET's 120 s of walks, then
    // writes its holder, and the plan and token calls read the whole file)
    run = (code, timeout) => figmaExec(svc, fileKey, code, timeout, { long: 'a snapshot part stops itself at its 120 s BUDGET of walks, then writes its holder; the plan and the tokens read the whole file', does: 'reads', leaves: 'the run\'s claim, its temporary page and its kept parts, cleared when it ends' });
  }
  const exec = async (code, what, timeout = 600000) => { const t = Date.now(); const r = await run(code, timeout); console.error(`${what}: ${Math.round((Date.now() - t) / 1000)} s`); return r; };
  let release = async () => {};
  // (quiet: the claim, its beat and its release are not logged)
  try { release = await claimFile((code, what, t = 600000) => run(code, t), { forget: process.argv.includes('--cloud') ? FORGET : null }); } catch (e) { await stopStarted(); console.error(`${name}: ${e.message}`); process.exit(2); }
  const cleanup = () => exec(CLEANUP, 'cleanup').catch((e) => console.error(`the temporary page was not removed (${e.message}): pass \`node mcp.mjs cleanup\` to the file`)).then(release);
  const off = onInterrupt(cleanup);
  let holders;
  // a part that may still be writing (e.kept) is not released at once: the unbeaten claim lapses LAPSE after exit
  // (when the run began, sent as the plugin sends it: delivery counts only the file's saves from before it, so the
  // save Figma makes of the run's own temporary page is no edit after the release; report 811703aa)
  const began = new Date().toISOString();
  try { holders = await bridged(exec, contract.fileSettings([project], [fileKey]), { guard: HOLDS(release.token), after: STAMP(release.token) }); } catch (e) { if (!e.kept) await release(); await stopStarted(); throw e; }
  let payload;
  const got = new Map();
  try { payload = await readSettled(() => read(fileKey, holders, token, { got })); } catch (e) {
    // (the page is kept: what the parts wrote is still there to read)
    await release();
    await stopStarted();
    console.error(`${e.message}\nThe temporary page is kept. Read it later: node tools/snapshot/mcp.mjs collect ${name} ${holders.join(' ')}${flag('--file') ? ` --file ${flag('--file')}` : ''}`);
    process.exit(1);
  }
  await cleanup();
  off();
  await stopStarted();
  if (payload.tokens && payload.tokens._meta) payload.tokens._meta.timing = { ...(payload.tokens._meta.timing || {}), began };
  if (flag('--save')) fs.writeFileSync(flag('--save'), JSON.stringify(payload));
  const r = await deliver(target, 'library', payload);
  console.log(`${name}: ${r.result}${r.why ? ` — ${r.why}` : ''}`);
  process.exit(r.result === 'written' ? 0 : 1);
}

/* `bridge <project> --file <screens file key>`: the screens snapshot through the service the file is connected to (the
   project's own, else a running one holding the file, else one started for the run), delivered as the router delivers
   the plugin's post to /screens: the same shape check, the same routing, then deliver.cjs's write and its `after`. */
/* The project's screens entry `chosen` names, by its key or its stamped id: { key }, { error } for one with no key (the
   bridge routes a call by the key), or null when it names no screens file. */
export function screensEntry(entries, chosen) {
  if (!chosen) return null;
  const e = entries.find((x) => x.key === chosen || x.id === chosen);
  if (!e) return null;
  return e.key ? { key: e.key } : { error: `the screens file ${chosen} has no key in the project's routing, and the bridge reaches a file by its key: add it` };
}
async function screensBridge(project, flag, fileKey, cloud = false) {
  const contract = require('./projects.cjs');
  const { refusalOf } = require('./deliver.cjs');
  const schema = require('./payload.cjs');
  const where = contract.layout(null, contract.labelOf(project.home));
  if (where.error) { console.error(where.error); process.exit(2); }
  const target = flag('--repo') ? { ...project, repo: path.resolve(flag('--repo')) } : project;
  { const no = refusalOf(target); if (no) { console.error(no); process.exit(2); } }
  const settings = contract.fileSettings([project], [fileKey]);
  const check = (p) => schema.screens(p);
  const route = (p) => { const { list } = contract.projects(); const r = contract.route(list, 'screens', contract.identify(p), (p._meta || {}).fileId); return !r.project ? r.error : r.project.name !== project.name ? `the file routes to ${r.project.name}, not ${project.name}` : null; };
  // (--cloud: through Figma's cloud with no Figma app, the file's one cloud runner, as the screens leg draws and reads
  // back; its kept code is the screens file's own, cleared as cloud-draw clears it: report 519a5f59)
  // (when the run began, as the plugin sends it: delivery counts only the file's saves from before it, report 811703aa)
  const began = new Date().toISOString();
  if (cloud) {
    const { cloudRunner } = await import('../component-contract/lend.mjs');
    let runner;
    // (what it keeps in the screens file, the project's own, cleared when the run ends: screensCloudRun's forget, §D 29)
    try { runner = await cloudRunner(where.repo, fileKey, { libKey: libraryKey(contract.entries(project.files.library)).key || null, into: fileKey }); } catch (e) { console.error(`${project.name}: ${e.message}`); process.exit(2); }
    const exec = async (code, what) => { const t = Date.now(); const r = await runner(code, 600000, { does: 'reads', leaves: 'the run\'s claim, its temporary page and its kept parts, cleared when it ends' }); console.error(`${what}: ${Math.round((Date.now() - t) / 1000)} s`); return r; };
    let payload;
    try { payload = await screensCloudRun(exec, { settings, check, route }); } catch (e) { console.error(`${project.name}: ${e.message}`); process.exit(1); }
    return delivered(project, target, flag, payload, began);
  }
  const { serviceFor, figmaExec, statusOf, running, connectedService, ours } = await import('../figma-audit/services.mjs');
  const log = path.join((await import('node:os')).tmpdir(), `bridge-service-${process.pid}.log`);
  let svc, stopStarted;
  try {
    ({ svc, stop: stopStarted } = await serviceForRun({
      find: () => serviceFor(where.audit), ours, connected: () => connectedService([fileKey]), fileKey,
      start: async () => { const { startService, claimedPorts } = await import('../component-contract/eval.mjs'); return startService({ log, claimed: claimedPorts(contract, running), sweepList: running }); },
      files: async (s) => ((await statusOf(s, { timeout: 3000 })).files || []).map((f) => f.fileKey),
      say: (port, other, near) => console.error(`${project.name}: ${other ? `the docs service for ${where.audit} on port ${other.port} runs another checkout${other.server ? ` (${other.server})` : ''}, left running` : `no docs service for ${where.audit}`}: ${near ? `the service on port ${near.port}, which the screens file is connected to, used` : `one started for this run on port ${port}, waiting for the screens file to connect (run the Desktop Bridge plugin in it; its log: ${log})`}`),
    }));
  } catch (e) { console.error(`${project.name}: ${e.message}`); process.exit(2); }
  // (the screens read is one call, allowed past the bridge's budget, services.mjs LONG_MS: screensRun)
  const exec = async (code, what, timeout) => { const t = Date.now(); const r = await figmaExec(svc, fileKey, code, timeout, { long: 'the screens snapshot reads every frame in one call (screensRun)', does: 'reads', leaves: 'the run\'s claim, its temporary page and its kept parts, cleared when it ends' }); console.error(`${what}: ${Math.round((Date.now() - t) / 1000)} s`); return r; };
  let payload;
  try {
    payload = await screensRun(exec, { settings, check, route });
  } catch (e) { await stopStarted(); console.error(`${project.name}: ${e.message}`); process.exit(1); }
  await stopStarted();
  return delivered(project, target, flag, payload, began);
}
/* A screens payload, taken through the bridge or the cloud, delivered as the router delivers the plugin's post. */
async function delivered(project, target, flag, payload, began = null) {
  const { deliver } = require('./deliver.cjs');
  if (flag('--save')) fs.writeFileSync(flag('--save'), JSON.stringify(payload));
  if (began && payload && payload._meta) payload._meta.timing = { ...(payload._meta.timing || {}), began };
  const r = await deliver(target, 'screens', payload);
  console.log(`${project.name}: ${r.result}${r.why ? ` — ${r.why}` : ''} (${payload.screens.filter((x) => x.tree).length} of ${payload.screens.length} frames ready for dev, ${payload.screens.filter((x) => x.image).length} with a PNG)`);
  process.exit(r.result === 'written' ? 0 : 1);
}

if (process.argv[1] && (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url)) main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exit(1); });
