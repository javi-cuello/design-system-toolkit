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
const OPAQUE = new Set(['props', 'bindings', 'overrides', 'modes']);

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
 */
export function staleExcuses(declared, projectsDir) {
  const { projects } = require('../snapshot/projects.cjs');
  const trees = [], read = [], unreadable = [];
  for (const p of projects(projectsDir).list) {
    if (!p.repo) continue;
    if (!existsSync(p.repo)) { unreadable.push(`${p.name}: no repo at ${p.repo}`); continue; }
    const corpus = corpusOf(p.repo);
    if (corpus) { trees.push(...corpus); read.push(p.name); }
  }
  // (a key the walk still writes is not stale: a project's next snapshot records it, and gate 10 then needs its excuse)
  const walk = walkKeys();
  return { stale: checkContract(trees, declared).stale.filter((k) => !walk.has(k)), projects: read, unreadable };
}

/*
 * Every key the snapshot's walk writes on a node it records, read from the walk's own code (the plugin's code.js), so
 * a key the walk gains is known the day it is written, not when a project's next snapshot first carries it. Four times
 * a key was added to the walk and something downstream missed it, each found late by a live redraw: exposed (0.93.0),
 * strokesInLayout (0.104.0), a set's auto layout (0.102.0), nested instances (0.111.0).
 *
 * The record is `o` in walk(): its first literal's keys, every `o.<key> =`, and the same in each helper walk hands `o`
 * to (`helper(n, o)`) or merges into it (`Object.assign(o, helper(n))`). Comments, strings and regular expressions are
 * blanked first, so a brace or an `o.x =` inside one counts nothing. Top-level keys only: a key inside a value (a
 * gradient's stops) is the corpus's to show (checkContract). `src` is code.js's text, for a test to plant a key in.
 */
export function walkKeys(src = readFileSync(fileURLToPath(new URL('../../plugins/design-system-snapshot/code.js', import.meta.url)), 'utf8')) {
  const code = codeOnly(src);
  const bodyOf = (name) => {
    const m = new RegExp(`\\bfunction\\s+${name}\\s*\\(`).exec(code);
    if (!m) throw new Error(`walkKeys: no function ${name} in the walk's code`);
    const close = (from, open, shut) => { let depth = 0; for (let i = from; i < code.length; i++) { if (code[i] === open) depth++; else if (code[i] === shut && !--depth) return i; } throw new Error(`walkKeys: ${name} never closes`); };
    const params = close(code.indexOf('(', m.index), '(', ')');
    const start = code.indexOf('{', params);
    return code.slice(start, close(start, '{', '}') + 1);
  };
  const walk = bodyOf('walk');
  const helpers = new Set([...walk.matchAll(/\b(\w+)\(\s*n\s*,\s*o\s*\)/g), ...walk.matchAll(/Object\.assign\(\s*o\s*,\s*(?:await\s+)?(\w+)\(/g)].map((m) => m[1]));
  const keys = new Set();
  for (const body of [walk, ...[...helpers].map(bodyOf)]) {
    const first = /\bconst\s+o\s*=\s*\{([^{}]*)\}/.exec(body);
    if (first) for (const m of first[1].matchAll(/(?:^|,)\s*(\w+)\s*:/g)) keys.add(m[1]);
    for (const m of body.matchAll(/\bo\.(\w+)\s*(?:=(?![=>])|\|\|=|\?\?=|&&=)/g)) keys.add(m[1]);
  }
  if (!keys.has('name') || !keys.has('children')) throw new Error('walkKeys: the walk\'s record was not found where it was (const o = { name, … } and o.children)');
  return keys;
}

/* JavaScript with its comments, strings, templates and regular expressions blanked to spaces, the same length. */
function codeOnly(s) {
  let out = '', prev = '';
  const blank = (t) => t.replace(/[^\n]/g, ' ');
  for (let i = 0; i < s.length;) {
    const c = s[i], d = s[i + 1];
    let end = -1;
    if (c === '/' && d === '/') { end = s.indexOf('\n', i); if (end < 0) end = s.length; out += blank(s.slice(i, end)); i = end; continue; }
    if (c === '/' && d === '*') { end = s.indexOf('*/', i + 2) + 2; out += blank(s.slice(i, end)); i = end; continue; }
    // a string or a template (whole: what a template computes is not where the walk writes its record)
    const quoted = c === '"' || c === "'" || c === '`';
    // a regular expression, where a slash cannot be a division: after an operator or an opening bracket
    const regex = c === '/' && /^$|[(,=:[!&|?{};+\-*%<>~^]/.test(prev);
    if (quoted || regex) {
      let j = i + 1, inClass = false;
      for (; j < s.length && (inClass || s[j] !== c); j++) {
        if (s[j] === '\\') j++;
        else if (regex && s[j] === '[') inClass = true;
        else if (regex && s[j] === ']') inClass = false;
      }
      out += c + blank(s.slice(i + 1, j)) + c; i = j + 1; prev = c; continue;
    }
    out += c; if (!/\s/.test(c)) prev = c; i++;
  }
  return out;
}
