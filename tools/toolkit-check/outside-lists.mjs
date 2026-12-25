#!/usr/bin/env node
/*
 * How many lists of outside facts are typed in code rather than read from their versioned source (toolkit-standard §D 0,
 * principle A). One rule with test-outside-lists.mjs, whose reader and whose two ways of settling a list (`sourced`, `our words`)
 * this asks; it adds the forms that reader does not see and the names it does not know, over every tracked script.
 *
 *   node tools/toolkit-check/outside-lists.mjs --count [--root <dir>] [--items]
 *
 *   read(src) → the lists of three words or more a script writes, each { shape, words, text, line, kind, bad }
 *
 * The forms added: an array of pairs, an array of records (by each field), a string of names, a call given names, names
 * added one call at a time (`.add('a')` …), a table of names to names, and one thing compared with several names over
 * separate statements or cases. The names added: CSS properties (css-properties.json), Figma node types and fields
 * (figma-nodes.json) and ARIA roles (vendor/aria-roles.json). A CSS property or a Figma field is told by a name of more
 * than one word (`border-radius`, `itemSpacing`), since `width` or `name` is anyone's; a Figma type by its capitals.
 *
 * counts less (2026-12-25, A5): a generated block may hold another now, the mode slug's, which the older reader took for a block with the wrong end and read whole as typed by hand
 * counts less (2026-12-25, A5): a list of comparisons is named by its words in alphabetical order, so each one the older count names is still counted here, under its sorted name
 * Not opened: Python, shell, scripts inside HTML, Sass, JSON, a script's own tests and fixtures, vendored files and what
 * a generator wrote; nor a name put together at run time.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tokens, is, lists, outside } from './test-outside-lists.mjs';
import { blankGenerated } from '../../skills/figma-plugin-creator/scripts/conformance.mjs';
import { ariaRoles } from '../shared/kb-facts.mjs';
import { isElement, isAttribute } from '../shared/web-names.mjs';
import { kebab } from '../component-contract/oracle-dom.mjs';
import { countRoot, counting, sayCount } from '../shared/count.mjs';
import css from '../component-contract/css-properties.json' with { type: 'json' };
import figma from '../component-contract/figma-nodes.json' with { type: 'json' };

const CSS = new Set(css.properties), ROLES = new Set(Object.keys(ariaRoles().roles)), TYPES = new Set(Object.keys(figma.types));
const FIELDS = new Set(Object.values(figma.types).flatMap((t) => t.props));
const compound = (w) => /[a-z](-|[A-Z])/.test(w);
const isCss = (w) => CSS.has(w) || CSS.has(kebab(w)), isField = (w) => FIELDS.has(w);
// each kind of name: what is one, and what is one nobody else would write
const KINDS = {
  'Figma node types': [(w) => TYPES.has(w), (w) => TYPES.has(w)],
  'CSS properties': [isCss, (w) => isCss(w) && compound(w)],
  'Figma node fields': [isField, (w) => isField(w) && compound(w)],
  'ARIA roles': [(w) => ROLES.has(w), (w) => ROLES.has(w) && !isCss(w)],
  'HTML elements': [isElement, (w) => isElement(w) && !isCss(w)],
  'HTML or ARIA attributes': [isAttribute, (w) => isAttribute(w) && !isCss(w)],
};
// an object giving each name a value of its own is a thing being made, not a list (as test-outside-lists.mjs has it)
const kindOf = (words, shape) => (shape === 'keys' ? null : Object.entries(KINDS).find(([, [is, sure]]) => words.filter(is).length * 2 > words.length && words.filter(sure).length >= 3)?.[0] ?? null);
const isName = (w) => Object.values(KINDS).some(([is]) => is(w));

const str = (t) => !!t && t.kind === 'string';
// the lists the shared reader does not see: { shape, words, at, to }
function more(src) {
  const { out: t } = tokens(src), found = [], shut = new Map(), inside = [], open = [];
  t.forEach((x, i) => {
    inside.push(open.findLast((j) => is(t[j], '{')) ?? -1);
    if (x.kind !== 'mark') return;
    if (/[[({]/.test(x.text)) open.push(i); else if (/[\])}]/.test(x.text) && open.length) shut.set(open.pop(), i);
  });
  const add = (shape, words, a, b) => { const own = [...new Set(words)]; if (own.length >= 3) found.push({ shape, words: own, at: t[a].at, to: t[b].to }); };
  const over = new Map(), one = (key, word, a, b) => { const g = over.get(key) || { words: [], a, b }; g.words.push(word); g.a = Math.min(g.a, a); g.b = Math.max(g.b, b); over.set(key, g); };
  // what an expression that ends at i is called: `a.b`, back to where its name starts
  const named = (i) => { let j = i; while (is(t[j - 1], '.') && t[j - 2]?.kind === 'word') j -= 2; return t[i]?.kind === 'word' ? [t.slice(j, i + 1).map((x) => x.text).join(''), j] : null; };
  for (let i = 0; i < t.length; i++) {
    const end = shut.get(i);
    if (is(t[i], '[') && end) {
      const pairs = [], fields = new Map();
      for (let j = i + 1; j < end; j = (shut.get(j) ?? j) + 1) {
        if (is(t[j], '[') && str(t[j + 1]) && is(t[j + 2], ',')) pairs.push(t[j + 1].text);
        if (is(t[j], '{')) for (let k = j + 1; k < shut.get(j); k = (shut.get(k) ?? k) + 1) if (is(t[k], ':') && str(t[k + 1]) && /^(word|string)$/.test(t[k - 1].kind)) fields.set(t[k - 1].text, [...(fields.get(t[k - 1].text) || []), t[k + 1].text]);
      }
      if (!(is(t[i - 1], '(') && t[i - 2]?.text === 'Map')) add('pairs', pairs, i, end);
      for (const [name, words] of fields) add(`records by ${name}`, words, i, end);
    }
    if (is(t[i], '(') && end && t[i - 1]?.kind === 'word') {
      const own = []; for (let j = i + 1; j < end; j = (shut.get(j) ?? j) + 1) if (str(t[j]) && (is(t[j - 1], ',') || j === i + 1) && (is(t[j + 1], ',') || j + 1 === end)) own.push(t[j].text);
      add('call', own, i, end);
      // (a collection filled a name at a time; `h('div')`, `h('span')` is a thing being made)
      const of = named(i - 1); if (own.length && str(t[i + 1]) && of && /\.(add|push|set)$/.test(of[0])) one(`calls\n${inside[i]}\n${of[0]}`, own[0], of[1], end);
    }
    if (is(t[i], '{') && end) {
      const keys = [], values = []; let all = true;
      for (let j = i + 1; j < end; j += 4) { if (!/^(word|string)$/.test(t[j].kind) || !is(t[j + 1], ':') || !str(t[j + 2]) || !(is(t[j + 3], ',') || j + 3 === end)) { all = false; break; } keys.push(t[j].text); values.push(t[j + 2].text); }
      if (all && values.filter(isName).length * 2 > values.length) add('table', keys, i, end);
    }
    if (str(t[i]) && !(is(t[i + 1], '.') && t[i + 2]?.text === 'split')) {
      const words = t[i].text.trim().split(/[\s,|]+/); if (words.length > 2 && words.every(isName)) add('string', words, i, i);
    }
    if (t[i].text === 'case' && t[i].kind === 'word' && str(t[i + 1])) one(`cases\n${inside[i]}`, t[i + 1].text, i, i + 1);
    if (is(t[i], '=') && is(t[i + 1], '=') && !/^[=!]$/.test(t[i - 1]?.text)) {
      const after = is(t[i + 2], '=') ? i + 3 : i + 2, of = str(t[after]) ? named(i - 1) : null;
      if (of) one(`compared\n${inside[i]}\n${of[0]}`, t[after].text, of[1], after);
    }
  }
  for (const [key, g] of over) add(key.split('\n')[0], g.words, g.a, g.b);
  return found;
}

export function read(src) {
  const known = lists(src), judged = new Map(outside(src, known).map((x) => [x.at + x.shape, x]));
  // (a list both readers see is the shared reader's; an object it reads by its keys alone may be a table)
  const seen = new Set(known.found.filter((x) => x.shape !== 'keys').map((x) => x.words.join(' '))), all = [...known.found, ...more(src).filter((x) => !seen.has(x.words.join(' ')))];
  const wide = all.map((x) => ({ ...x, kind: judged.get(x.at + x.shape)?.kind ?? kindOf(x.words, x.shape) }));
  return wide.map((x) => ({ shape: x.shape, words: x.words, kind: x.kind, text: src.slice(x.at, x.to), line: src.slice(0, x.at).split('\n').length, bad: x.kind && !settled(src, known, x) ? 1 : 0 }));
}
// settled as test-outside-lists.mjs settles one: asked with the names it always knows standing in the list's place
function settled(src, known, x) {
  // our words (role, title, lang): three names it always knows, asked of in any list's place
  const asked = (comments) => outside(src, { found: [{ ...x, shape: 'array', words: ['role', 'title', 'lang'] }], comments })[0];
  if (asked(known.comments).sourced) return true;
  const said = known.comments.filter((c) => c.text.includes('our words (')).map((c) => ({ ...c, text: c.text.replace(/our words \(([^)]*)\)/g, (m, w) => ([...new Set(w.split(/[\s,]+/).filter(Boolean))].sort().join(' ') === [...x.words].sort().join(' ') ? 'our words (role, title, lang)' : m)) }));
  return !!asked(said).own;
}

export const scripts = (root) => execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).split('\0').filter((f) => /\.(mjs|cjs|js)$/.test(f) && !/(^|\/)(vendor|node_modules|fixtures|dist|figui3)\//.test(f) && !/(^|\/)(test-[^/]*|figui3\.js)$/.test(f) && fs.existsSync(path.join(root, f)));
/* One item per file, form and words, those one thing is compared with in no order: a condition put first is the same list (the same list twice is one item with two faults), so a list taken out is told from one no longer read. */
export function itemsOf(root) {
  const items = new Map();
  for (const file of scripts(root)) for (const x of read(blankGenerated(fs.readFileSync(path.join(root, file), 'utf8')))) {
    const what = `${x.shape}: ${(x.shape === 'compared' ? [...x.words].sort() : x.words).join(' ')}`, key = `${file} ${what}`, was = items.get(key);
    if (was) was.bad += x.bad; else items.set(key, { file, what, text: x.text, bad: x.bad, line: x.line, kind: x.kind });
  }
  if (!items.size) throw new Error(`no list found in the scripts of ${root}: nothing was counted`);
  return [...items.values()];
}

if (process.argv[1] && (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url)) {
  const items = itemsOf(countRoot(fileURLToPath(new URL('../../', import.meta.url))));
  if (!counting()) { console.error('usage: outside-lists.mjs --count [--root <dir>] [--items]'); process.exit(2); }
  if (!process.argv.includes('--items')) for (const i of items) if (i.bad) console.log(`${i.file}:${i.line}: mostly ${i.kind}: ${i.what.slice(0, 140)}`);
  sayCount(items);
}
