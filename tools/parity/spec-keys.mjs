/*
 * tools/parity/spec-keys.mjs — gate 10, the spec-key contract, part of the design-to-code parity
 * engine (README.md here; the method is skills/design-code-parity).
 *
 * Gate 10: every property the snapshot records is compared, or says why not.
 *
 * A project declares, beside its adapter, every key a spec node can carry:
 *
 *   { rule: '<the adapter rule that reads it>', dormant?: '<why nothing fires it yet>' }
 *   { why: { because: <one of REASONS>, note: '<the specifics>' } }
 *
 * The declaration is the project's, because the rules are its adapter's. The
 * gate is this one, so every project holds its declaration to the same
 * standard. Two projects wrote it separately and each caught what the other
 * missed: one closed the reasons to a list and made "elsewhere" name a file
 * that exists; the other walked screens and the values inside a fill (a
 * gradient's stops), and flagged an excuse for a key nothing records any more.
 */
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/*
 * Why an excuse must name its reason. Free text let three keys say "not yet
 * translated", which reads as a plan and works as a permanent exemption:
 * `align` was one of them, and a header drawn as a centred column and built
 * as a row passed every run. So the reasons are closed, and none means later:
 *
 *   identity     — a name or a type; there is nothing to measure
 *   elsewhere    — measured by another part of the loop, which the note names
 *   carried      — consumed by another key's rule, not on its own
 *   notDrawn     — the design does not render it
 *   unobservable — no property a browser reports corresponds to it
 *
 * A rule may be `dormant`: written, correct, and conditional on something the
 * library does not do yet. That is capability, not debt, but it is also what
 * an untested rule looks like, so the project owes a fixture that fires it.
 */
export const REASONS = ['identity', 'elsewhere', 'carried', 'notDrawn', 'unobservable'];

const require = createRequire(import.meta.url);

// Maps whose keys are Figma's own names (a component's props, a variable's
// name, a variable collection's), not properties of the node; the rules that read them read the map.
const OPAQUE = new Set(['props', 'bindings', 'overrides', 'modes', 'collections', 'bound']);

/** Every key under the given trees, nested values included. */
export function keysIn(trees) {
  const keys = new Set();
  const walk = (n) => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) return n.forEach(walk);
    for (const [k, v] of Object.entries(n)) { keys.add(k); if (!OPAQUE.has(k)) walk(v); }
  };
  trees.forEach(walk);
  return keys;
}

/**
 * The contract against the corpus: keys recorded and not declared, and
 * excuses (declared with a reason) for keys nothing records any more. A rule
 * no spec exercises yet is capability, not staleness.
 */
export function checkContract(trees, declared) {
  const keys = keysIn(trees);
  return {
    keys,
    undeclared: [...keys].filter((k) => !(k in declared)).sort(),
    stale: Object.entries(declared).filter(([k, d]) => d.why && !keys.has(k)).map(([k]) => k).sort(),
  };
}

/**
 * Each declaration is a rule or a reason from the closed list, with its
 * specifics; `elsewhere` names a file that exists (`exists(name)` answers),
 * because three keys once said "the children comparison" for a week after
 * nothing of that name ran.
 */
export function checkDeclarations(declared, exists) {
  const bad = [];
  for (const [key, d] of Object.entries(declared)) {
    if (d.rule && d.why) bad.push(`${key}: declared both a rule and a reason not to have one`);
    else if (d.dormant && !d.rule) bad.push(`${key}: dormant, but there is no rule to be dormant`);
    else if (d.rule) { if (!String(d.rule).trim()) bad.push(`${key}: an empty rule`); }
    else if (!d.why) bad.push(`${key}: declared nothing`);
    else if ('awaiting' in d && !/^\d+\.\d+\.\d+$/.test(String(d.awaiting))) bad.push(`${key}: awaits "${d.awaiting}", which is not a plugin release`);
    else if (!REASONS.includes(d.why.because)) bad.push(`${key}: "${d.why.because}" is not one of ${REASONS.join(', ')}`);
    else if (!String(d.why.note || '').trim()) bad.push(`${key}: a reason with no specifics`);
    else if (d.why.because === 'elsewhere') {
      const files = String(d.why.note).match(/[\w./-]+\.(?:m?js|cjs|php)/g) || [];
      if (!files.some(exists)) bad.push(`${key}: "elsewhere" names no file that exists — the note says "${d.why.note}"`);
    }
  }
  return bad;
}

/**
 * Every spec tree a project's snapshot holds — its components' variants and
 * its screens — at the paths its snapshot.config.json names; null for a repo
 * with no parity block (nothing there is held to the declaration).
 */
export function corpusOf(repo) {
  const file = join(repo, 'snapshot.config.json');
  if (!existsSync(file)) return null;
  const config = JSON.parse(readFileSync(file, 'utf8'));
  if (!config.parity) return null;
  const store = require('../snapshot/store.cjs');
  const paths = config.paths || {};
  const trees = [];
  const at = store.paths(repo, paths);
  for (const { spec } of store.readSpecs(paths.components && at.components)) trees.push(...spec.variants);
  for (const s of paths.screens ? store.readScreens(at.screens) : []) trees.push(s.tree);
  return trees;
}

/**
 * Excuses for keys no project's snapshot records any more. The declaration is
 * the toolkit's (adapt.mjs SPEC_KEYS) and holds every project, so one
 * project's snapshot cannot say an excuse is stale: `paragraphSpacing` is
 * recorded by one and not the other. Judged across every registered project
 * (<project home>) whose repo has a parity block, as a waiver is judged
 * across every target that declares it. A registered repo that cannot be read
 * is named in `unreadable`, because judging without it could call an excuse
 * stale that only it still needs.
 *
 * An excuse declared before any snapshot carries its key says the release it waits for (`awaiting: '0.113.0'`): it
 * is stale once every project read was snapshotted by that release or a later one (its oldest file's, `_meta`) and
 * still none records the key. A project whose release is not stamped keeps it waiting; nothing waits unbounded.
 */
export function staleExcuses(declared, projectsDir) {
  const { projects } = require('../snapshot/projects.cjs');
  const store = require('../snapshot/store.cjs');
  const trees = [], read = [], unreadable = [], releases = [];
  for (const p of projects(projectsDir).list) {
    if (!p.repo) continue;
    if (!existsSync(p.repo)) { unreadable.push(`${p.name}: no repo at ${p.repo}`); continue; }
    const corpus = corpusOf(p.repo);
    if (corpus) { trees.push(...corpus); read.push(p.name); releases.push(releaseOf(p.repo)); }
  }
  const past = (v) => releases.every((r) => r && !store.versionLess(r, v));
  return { stale: checkContract(trees, declared).stale.filter((k) => !declared[k].awaiting || past(declared[k].awaiting)), projects: read, unreadable };
}

/* The oldest plugin release that took a repo's snapshot (store.cjs oldestOf, from its tokens' `_meta`), or null. */
function releaseOf(repo) {
  const store = require('../snapshot/store.cjs');
  const config = JSON.parse(readFileSync(join(repo, 'snapshot.config.json'), 'utf8'));
  const file = store.paths(repo, config.paths || {}).tokens;
  try { return store.oldestOf({ tokens: JSON.parse(readFileSync(file, 'utf8')) }); } catch { return null; }
}

/*
 * Every key the snapshot's walk writes on a node it records, read from the walk's own code (the plugin's code.js), so
 * a key the walk gains is known the day it is written, not when a project's next snapshot first carries it. Four times
 * a key was added to the walk and something downstream missed it, each found late by a live redraw: exposed (0.93.0),
 * strokesInLayout (0.104.0), a set's auto layout (0.102.0), nested instances (0.111.0).
 *
 * `keys`, the record's own: walk()'s record `o` — its first literal, every `o.<key> =`, a record merged into it
 * (`Object.assign(o, helper(n))`, the helper's returned record), and the same in every helper `o` is handed to, at
 * whatever place and however deep — and every key a caller sets on what walk returns (a variant's `place`).
 * `nested`, the keys inside a value written there, as far as the code says them: object literals in the value, the
 * locals it names, and what the functions it calls return (an effect layer's `blur`); a value built by pushing into
 * a list is not followed, and is the corpus's to show (checkContract). An opaque map's keys (OPAQUE) are not keys.
 * A write the reading cannot follow (`o[k] =`, `Object.assign(o, { … })`) throws, never passes unread. Comments,
 * strings and regular expressions are blanked first. `src` is code.js's text, for a test to plant a key in.
 */
export function walkKeys(src = readFileSync(fileURLToPath(new URL('../../plugins/design-system-snapshot/code.js', import.meta.url)), 'utf8')) {
  const code = codeOnly(src);
  const fail = (why) => { throw new Error(`walkKeys: ${why}`); };
  const closeAt = (from) => {
    const open = code[from], shut = { '(': ')', '{': '}', '[': ']' }[open];
    let depth = 0;
    for (let i = from; i < code.length; i++) { if (code[i] === open) depth++; else if (code[i] === shut && !--depth) return i; }
    return fail(`a ${open} at ${from} never closes`);
  };
  const fns = new Map();
  for (const m of code.matchAll(/\bfunction\s+(\w+)\s*\(/g)) {
    if (fns.has(m[1])) continue;
    const p0 = code.indexOf('(', m.index), p1 = closeAt(p0), b0 = code.indexOf('{', p1);
    const params = split(code.slice(p0 + 1, p1)).map((x) => (/^\s*(\w+)/.exec(x) || [])[1]);
    fns.set(m[1], { params, body: code.slice(b0, closeAt(b0) + 1), at: b0 });
  }
  /* parts of a list at its top level, split on commas */
  function split(t) {
    const out = []; let depth = 0, from = 0;
    for (let i = 0; i < t.length; i++) {
      if ('([{'.includes(t[i])) depth++; else if (')]}'.includes(t[i])) depth--;
      else if (t[i] === ',' && !depth) { out.push(t.slice(from, i)); from = i + 1; }
    }
    out.push(t.slice(from));
    return out.filter((x) => x.trim());
  }
  const local = (body, name) => { const m = new RegExp(`\\b(?:const|let|var)\\s+${name}\\s*=`).exec(body); if (!m) return null; let i = m.index + m[0].length, depth = 0; for (; i < body.length; i++) { if ('([{'.includes(body[i])) depth++; else if (')]}'.includes(body[i])) { if (!depth) break; depth--; } else if (body[i] === ';' && !depth) break; } return body.slice(m.index + m[0].length, i); };
  const statementAfter = (body, from) => { let i = from, depth = 0; for (; i < body.length; i++) { if ('([{'.includes(body[i])) depth++; else if (')]}'.includes(body[i])) { if (!depth) break; depth--; } else if ((body[i] === ';' || body[i] === '\n') && !depth) break; } return body.slice(from, i); };

  const keys = new Set(), nested = new Set(), seen = new Set();
  /* keys of the object literals in an expression: each `{` where an object can stand, its parts named */
  function valueKeys(expr, body, into = nested, depthLeft = 6) {
    if (depthLeft < 0) return;
    const id = /^\s*(?:await\s+)?(\w+)\s*$/.exec(expr);
    if (id && body && !seen.has(`${body.length}:${id[1]}`)) { seen.add(`${body.length}:${id[1]}`); const v = local(body, id[1]); if (v) valueKeys(v, body, into, depthLeft - 1); }
    for (let i = 0; i < expr.length; i++) {
      if (expr[i] !== '{') continue;
      const before = expr.slice(0, i).replace(/\s+$/, '');
      if (before && !/[(,=:?&|[]$|=>$|\breturn$/.test(before)) continue;
      const end = expr.indexOf('}', i) < 0 ? i : (() => { let d = 0; for (let j = i; j < expr.length; j++) { if (expr[j] === '{') d++; else if (expr[j] === '}' && !--d) return j; } return expr.length - 1; })();
      for (const part of split(expr.slice(i + 1, end))) {
        const t = part.trim();
        if (t.startsWith('...')) { valueKeys(t.slice(3), body, into, depthLeft - 1); continue; }
        const kv = /^(\w+)\s*:([\s\S]*)$/.exec(t), short = /^(\w+)$/.exec(t);
        if (kv) { into.add(kv[1]); if (!OPAQUE.has(kv[1])) valueKeys(kv[2], body, nested, depthLeft - 1); }
        else if (short) { into.add(short[1]); if (!OPAQUE.has(short[1])) valueKeys(short[1], body, nested, depthLeft - 1); }
      }
      i = end;
    }
    for (const m of expr.matchAll(/\b(\w+)\s*\(/g)) if (fns.has(m[1])) returned(m[1], nested, depthLeft - 1);
  }
  /* what a function returns: its literals' keys, or the record it builds and returns */
  function returned(name, into, depthLeft = 6) {
    if (seen.has(`returns:${name}:${into === keys}`) || depthLeft < 0) return;
    seen.add(`returns:${name}:${into === keys}`);
    const { body } = fns.get(name);
    for (const m of body.matchAll(/\breturn\b/g)) {
      const expr = statementAfter(body, m.index + 6);
      const id = /^\s*(\w+)\s*$/.exec(expr);
      if (id && local(body, id[1]) !== null && /^\s*\{/.test(local(body, id[1]))) record(name, id[1], into);
      else valueKeys(expr, body, into, depthLeft);
    }
  }
  /* every key a function writes on its record `rec`, followed into each function the record is handed to */
  function record(name, rec, into = keys) {
    if (seen.has(`record:${name}:${rec}`)) return;
    seen.add(`record:${name}:${rec}`);
    const { body } = fns.get(name);
    const first = new RegExp(`\\b(?:const|let)\\s+${rec}\\s*=\\s*\\{`).exec(body);
    if (first) { const at = first.index + first[0].length - 1; valueKeys(body.slice(at, closeBrace(body, at) + 1), body, into); }
    for (const m of body.matchAll(new RegExp(`(?<![\\w.])${rec}\\s*\\[[^\\]]*\\]\\s*(?:=(?![=>])|\\|\\|=|\\?\\?=|&&=)`, 'g'))) fail(`${name} writes ${m[0].trim()}…, a key it cannot read`);
    for (const m of body.matchAll(new RegExp(`(?<![\\w.])${rec}\\.(\\w+)\\s*(?:=(?![=>])|\\|\\|=|\\?\\?=|&&=)`, 'g'))) {
      into.add(m[1]);
      if (!OPAQUE.has(m[1])) valueKeys(statementAfter(body, m.index + m[0].length), body);
    }
    for (const m of body.matchAll(new RegExp(`Object\\.assign\\(\\s*${rec}\\s*,\\s*`, 'g'))) {
      const rest = body.slice(m.index + m[0].length), call = /^(?:await\s+)?(\w+)\s*\(/.exec(rest);
      if (call && fns.has(call[1])) returned(call[1], into); else fail(`${name} merges into ${rec} something it cannot read: Object.assign(${rec}, ${rest.slice(0, 30).trim()}…`);
    }
    for (const m of body.matchAll(/\b(\w+)\s*\(/g)) {
      if (!fns.has(m[1]) || m[1] === name) continue;
      const args = split(body.slice(m.index + m[0].length - 1 + 1, closeIn(body, m.index + m[0].length - 1)));
      args.forEach((a, i) => { if (a.trim() === rec && fns.get(m[1]).params[i]) record(m[1], fns.get(m[1]).params[i], into); });
    }
  }
  const closeBrace = (t, from) => { let d = 0; for (let i = from; i < t.length; i++) { if (t[i] === '{') d++; else if (t[i] === '}' && !--d) return i; } return t.length; };
  const closeIn = (t, from) => { let d = 0; for (let i = from; i < t.length; i++) { if (t[i] === '(') d++; else if (t[i] === ')' && !--d) return i; } return t.length; };

  if (!fns.has('walk')) fail('no function walk in the walk\'s code');
  record('walk', 'o');
  // what a caller sets on a record walk returns (directly, or through a function that returns walk's): a variant's place
  const walkers = ['walk', ...[...fns].filter(([, f]) => /\breturn\s+(?:await\s+)?walk\s*\(/.test(f.body)).map(([n]) => n)];
  for (const m of code.matchAll(new RegExp(`\\b(?:const|let)\\s+(\\w+)\\s*=\\s*(?:await\\s+)?(?:${walkers.join('|')})\\s*\\(`, 'g'))) {
    let end = m.index, depth = 0;
    for (; end < code.length; end++) { if (code[end] === '{') depth++; else if (code[end] === '}' && --depth < 0) break; }
    const scope = code.slice(m.index, end);
    for (const w of scope.matchAll(new RegExp(`(?<![\\w.])${m[1]}\\.(\\w+)\\s*(?:=(?![=>])|\\|\\|=|\\?\\?=)`, 'g'))) { keys.add(w[1]); valueKeys(statementAfter(scope, w.index + w[0].length), scope); }
  }
  if (!keys.has('name') || !keys.has('children')) fail('the walk\'s record was not found where it was (const o = { name, … } and o.children)');
  for (const k of keys) nested.delete(k);
  return { keys, nested };
}

const KEYWORDS_BEFORE_REGEX = new Set(['return', 'typeof', 'in', 'of', 'case', 'void', 'delete', 'throw', 'yield', 'await', 'instanceof', 'new', 'else', 'do']);
/* JavaScript with its comments, strings, templates and regular expressions blanked to spaces, the same length. */
function codeOnly(s) {
  let out = '', prev = '', word = '';
  const blank = (t) => t.replace(/[^\n]/g, ' ');
  for (let i = 0; i < s.length;) {
    const c = s[i], d = s[i + 1];
    let end = -1;
    if (c === '/' && d === '/') { end = s.indexOf('\n', i); if (end < 0) end = s.length; out += blank(s.slice(i, end)); i = end; continue; }
    if (c === '/' && d === '*') { end = s.indexOf('*/', i + 2) + 2; out += blank(s.slice(i, end)); i = end; continue; }
    // a string or a template (whole: what a template computes is not where the walk writes its record)
    const quoted = c === '"' || c === "'" || c === '`';
    // a regular expression, where a slash cannot be a division: after an operator, an opening bracket or a keyword
    const regex = c === '/' && (/^$|[(,=:[!&|?{};+\-*%<>~^]/.test(prev) || (/\w/.test(prev) && KEYWORDS_BEFORE_REGEX.has(word)));
    if (quoted || regex) {
      let j = i + 1, inClass = false;
      for (; j < s.length && (inClass || s[j] !== c); j++) {
        if (s[j] === '\\') j++;
        else if (regex && s[j] === '[') inClass = true;
        else if (regex && s[j] === ']') inClass = false;
      }
      out += c + blank(s.slice(i + 1, j)) + c; i = j + 1; prev = c; word = ''; continue;
    }
    out += c;
    if (/[\w$]/.test(c)) word = /[\w$]/.test(prev) ? word + c : c;
    if (!/\s/.test(c)) prev = c;
    i++;
  }
  return out;
}
