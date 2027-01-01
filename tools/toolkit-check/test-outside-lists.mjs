#!/usr/bin/env node
/*
 * A name the web platform keeps is read from its published list, never typed by hand (toolkit-standard §D 15).
 *
 *   node tools/toolkit-check/test-outside-lists.mjs [--count] [--root <dir>]
 *
 * Finds, in the tracked scripts under tools/, each array, Set, `'a b c'.split(' ')`, object's or Map's keys, regex
 * alternation (a literal or `new RegExp`), chain of comparisons (`x === 'a' || x === 'b'`) and run of `case`s whose
 * words are mostly HTML elements, HTML attributes, ARIA's attributes or CSS's words for every property, and refuses
 * it: shared/web-names.mjs answers those questions from the published lists. No file is let off by name. In a comment
 * beside the literal (on its line, or right above), one of two things settles it:
 *   - a real subset, a choice of its own among those names: the https address of the public page that settles it;
 *   - words of our own that happen to be names there too: `our words (name, type, value, label): <what they are>`.
 *     It names every word, so it fails once the list is gone or holds other words.
 * A test's own words are its cases, and vendored files are the published lists: neither is read. Nor is a part
 * written elsewhere (a spread, a variable, a call, `${…}`): a list holding one is read for the words it adds itself,
 * and the last line counts them. `--count`: the last line is `<refused> of <lists found>`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { CSS_WIDE, isElement, isAttribute } from '../shared/web-names.mjs';
import { code, slashes, tokenAt } from '../shared/strip.mjs';
import { ok, counted } from '../shared/fixtures/checks.mjs';
import css from '../component-contract/css-properties.json' with { type: 'json' };
import { read as counter } from './outside-lists.mjs'; // (the counter, which imports this reader: each asks the other inside a function alone)

// the code of a script as tokens: strings, regexes, words and marks, each with where it starts; comments apart
export function tokens(src) {
  const out = [], comments = [], nest = [], at = slashes();
  // (whether a / starts a regex is strip.mjs's to say)
  // (it is told `++`, `...` and a private name whole, where a token here is one mark or a plain word)
  let told = 0;
  const put = (t) => {
    out.push(t);
    if (t.kind !== 'word' && t.kind !== 'mark') return at.saw(t.kind === 'regex' ? '/' : '"');
    if (src[t.at] !== t.text[0]) return at.saw(t.text); // (a template's ${ and its end, brackets here)
    if (t.at >= told) { const whole = tokenAt(src, t.at); told = t.at + whole.length; at.saw(whole); }
  };
  for (let i = 0; i < src.length;) {
    const c = src[i], until = (e, n) => (e < 0 ? src.length : e + n);
    if (/\s/.test(c)) { if (c === '\n') at.saw(c); i++; continue; } // (a line's end is a mark to the judge: a `!` that opens a line is no value's)
    if ((c === '#' && i === 0) || (c === '/' && src[i + 1] === '/')) { const to = until(src.indexOf('\n', i), 0); comments.push({ at: i, to, text: src.slice(i, to) }); i = to; continue; }
    if (c === '/' && src[i + 1] === '*') { const to = until(src.indexOf('*/', i + 2), 2); comments.push({ at: i, to, text: src.slice(i, to) }); if (src.slice(i, to).includes('\n')) at.saw('\n'); i = to; continue; }
    if (c === "'" || c === '"') { let j = i + 1; while (j < src.length && src[j] !== c) j += src[j] === '\\' ? 2 : 1; put({ kind: 'string', text: src.slice(i + 1, j), at: i, to: j + 1 }); i = j + 1; continue; }
    if (c === '`' || (c === '}' && nest[nest.length - 1] === '`')) {
      if (c === '}') { nest.pop(); put({ kind: 'mark', text: ')', at: i, to: i + 1 }); }
      let j = i + 1; while (j < src.length && src[j] !== '`' && !(src[j] === '$' && src[j + 1] === '{')) j += src[j] === '\\' ? 2 : 1;
      // (a template nothing is put into is a string)
      put({ kind: c === '`' && src[j] !== '$' ? 'string' : 'template', text: src.slice(i + 1, j), at: i, to: j + 1 });
      if (src[j] === '$') { nest.push('`'); put({ kind: 'mark', text: '(', at: j, to: j + 2 }); i = j + 2; } else i = j + 1;
      continue;
    }
    if (c === '/' && at.begins()) {
      let j = i + 1, set = false;
      while (j < src.length && src[j] !== '\n' && (set || src[j] !== '/')) { if (src[j] === '\\') j++; else if (src[j] === '[') set = true; else if (src[j] === ']') set = false; j++; }
      if (src[j] === '/') { put({ kind: 'regex', text: src.slice(i + 1, j), at: i, to: j + 1 }); i = j + 1; while (/[a-z]/.test(src[i] || '')) i++; continue; }
    }
    const w = /^[\w$]+/.exec(src.slice(i, i + 200));
    if (w) { put({ kind: 'word', text: w[0], at: i, to: i + w[0].length }); i += w[0].length; continue; }
    if (c === '{') nest.push('{'); else if (c === '}') nest.pop();
    put({ kind: 'mark', text: c, at: i, to: i + 1 }); i++;
  }
  return { out, comments };
}

// whether a token is that mark
export const is = (t, text) => !!t && t.kind === 'mark' && t.text === text;
// where the bracket opened at i closes, and where the one closed at i opened
const OPEN = /^[[({]$/, SHUT = /^[\])}]$/;
const pair = (t, i, step) => { let d = 0; for (let j = i; t[j]; j += step) if (t[j].kind === 'mark') { if (OPEN.test(t[j].text)) d += step; else if (SHUT.test(t[j].text)) d -= step; if (d === 0) return j; } return -1; };
// what stands between the commas inside the brackets from i to end: [first token, last token] each
const parts = (t, i, end) => {
  const out = []; let from = i + 1;
  for (let j = i + 1; j <= end; j++) {
    if (j < end && t[j].kind === 'mark' && OPEN.test(t[j].text)) { j = pair(t, j, 1); if (j < 0) break; continue; }
    if (j === end || (t[j].kind === 'mark' && t[j].text === ',')) { if (j > from) out.push([from, j - 1]); from = j + 1; }
  }
  return out;
};
const alternations = (text) => [...text.matchAll(/(?:^|[(^:=!|])([a-zA-Z][\w-]*(?:\|[a-zA-Z][\w-]*)+)/g)].map((m) => m[1].split('|'));

// each comparison with a string: { of: what is compared, word, from, to } (the first and last token)
function comparisons(t) {
  const found = [], mark = (j, text) => !!t[j] && t[j].kind === 'mark' && t[j].text === text, text = (a, b) => t.slice(a, b + 1).map((x) => x.text).join(' ');
  const back = (j) => { for (;;) { if (mark(j, ')') || mark(j, ']')) { j = pair(t, j, -1); if (j < 0) return -1; if (t[j - 1] && (t[j - 1].kind === 'word' || mark(j - 1, ')') || mark(j - 1, ']'))) { j--; continue; } return j; } if (!t[j] || t[j].kind !== 'word') return -1; if (!mark(j - 1, '.')) return j; j -= mark(j - 2, '?') ? 3 : 2; } };
  const ahead = (j) => { if (!t[j] || t[j].kind !== 'word') return -1; for (;;) { if (mark(j + 1, '(') || mark(j + 1, '[')) { j = pair(t, j + 1, 1); if (j < 0) return -1; } else if (mark(j + 1, '.') && t[j + 2]) j += 2; else if (mark(j + 1, '?') && mark(j + 2, '.') && t[j + 3]) j += 3; else return j; } };
  for (let i = 0; i < t.length; i++) {
    if (!(mark(i, '=') || mark(i, '!')) || !mark(i + 1, '=') || mark(i - 1, '=') || mark(i - 1, '!')) continue;
    const after = mark(i + 2, '=') ? i + 3 : i + 2, left = t[i - 1], right = t[after];
    if (right && right.kind === 'string') { const from = back(i - 1); if (from >= 0) found.push({ of: text(from, i - 1), word: right.text, from, to: after }); }
    else if (left && left.kind === 'string') { const to = ahead(after); if (to >= 0) found.push({ of: text(after, to), word: left.text, from: i - 1, to }); }
  }
  return found;
}

// the lists of three words or more a script writes: { shape, words, at, to }; `partly`: how many literals hold a part written elsewhere
export function lists(src) {
  const { out: t, comments } = tokens(src), found = [];
  const add = (shape, words, at, to) => { const own = [...new Set(words)]; if (own.length >= 3) found.push({ shape, words: own, at, to }); };
  let partly = 0;
  for (let i = 0; i < t.length; i++) {
    if (is(t[i], '[')) {
      const end = pair(t, i, 1), own = end < 0 ? [] : parts(t, i, end), alone = own.filter(([a, b]) => a === b && t[a].kind === 'string');
      if (alone.length) { add('array', alone.map(([a]) => t[a].text), t[i].at, t[end].to); if (alone.length < own.length) partly++; }
      if (is(t[i - 1], '(') && t[i - 2] && t[i - 2].text === 'Map' && end > 0) {
        const keys = own.filter(([a]) => is(t[a], '[') && t[a + 1].kind === 'string' && is(t[a + 2], ','));
        add('map', keys.map(([a]) => t[a + 1].text), t[i].at, t[end].to); if (keys.length && keys.length < own.length) partly++;
      }
    }
    if (t[i].kind === 'word' && t[i].text === 'RegExp' && is(t[i + 1], '(')) {
      const end = pair(t, i + 1, 1), [first] = end < 0 ? [] : parts(t, i + 1, end), own = first ? t.slice(first[0], first[1] + 1) : [];
      const written = own.filter((x) => /^(string|template)$/.test(x.kind));
      for (const x of written) for (const words of alternations(x.text.replace(/\\\\/g, '\\'))) add('regex', words, x.at, x.to);
      if (written.length && own.some((x) => x.kind === 'word')) partly++;
    }
    if (t[i].kind === 'word' && t[i].text === 'case' && !(t[i - 3] && t[i - 3].text === 'case' && t[i - 2].kind === 'string')) {
      let j = i; while (t[j] && t[j].text === 'case' && t[j + 1] && t[j + 1].kind === 'string' && is(t[j + 2], ':')) j += 3;
      if (j > i) add('cases', t.slice(i, j).filter((x) => x.kind === 'string').map((x) => x.text), t[i].at, t[j - 1].to);
    }
    if (t[i].kind === 'string' && is(t[i + 1], '.') && t[i + 2] && t[i + 2].text === 'split') add('split', t[i].text.split(/[\s,|]+/).filter(Boolean), t[i].at, t[i].to);
    if (is(t[i], '{')) {
      const keys = [], values = new Set(); let d = 0, end = null;
      for (let j = i; j < t.length; j++) {
        const x = t[j];
        if (x.kind !== 'mark') { if (d === 1 && /^(string|word)$/.test(x.kind) && (is(t[j - 1], '{') || is(t[j - 1], ',')) && is(t[j + 1], ':')) { keys.push(x.text); values.add(is(t[j + 3], ',') || is(t[j + 3], '}') ? t[j + 2].text : keys.length); } continue; }
        if (/[[({]/.test(x.text)) d++; else if (/[\])}]/.test(x.text) && --d === 0) { end = x.to; break; }
      }
      // (`flags`: every value the same, a set of words written as an object)
      if (end) add(values.size === 1 && keys.length > 1 ? 'flags' : 'keys', keys, t[i].at, end);
    }
    if (t[i].kind === 'regex') for (const words of alternations(t[i].text)) add('regex', words, t[i].at, t[i].to);
  }
  // (one chain: the same thing compared again, with an `||` or `&&` between and no end of the condition)
  const open = new Map(), chains = [];
  for (const c of comparisons(t)) {
    const last = open.get(c.of), between = last ? t.slice(last.to + 1, c.from).filter((x) => x.kind === 'mark').map((x) => x.text).join('') : '';
    if (last && /\|\||&&/.test(between) && !/[;{},:]/.test(between)) { last.words.push(c.word); last.to = c.to; } else { const chain = { words: [c.word], from: c.from, to: c.to }; open.set(c.of, chain); chains.push(chain); }
  }
  for (const c of chains) add('chain', c.words, t[c.from].at, t[c.to].to);
  return { found: found.sort((a, b) => a.at - b.at), comments, partly };
}

const CSS_PROPERTIES = new Set(css.properties), camel = (w) => (/^[a-z]/.test(w) ? w.toLowerCase() : w);
const KINDS = { 'HTML elements': isElement, 'HTML or ARIA attributes': (w) => isAttribute(camel(w)), "CSS's words for every property": (w) => CSS_WIDE.includes(w) };
/* What a list's words mostly are, or null: more than half of them, and three at least that are no CSS property's name
   too (width, height and border are a box's, whoever keeps them). An object is a list of attributes only where it is a
   set (`flags`): one giving each a value of its own is an element being made, or a record with a type and a name. */
export function kindOf(words, shape = 'array') {
  for (const [kind, is] of Object.entries(KINDS)) {
    if (shape === 'keys' && kind === 'HTML or ARIA attributes') continue;
    const hits = words.filter(is);
    if (hits.length * 2 > words.length && hits.filter((w) => !CSS_PROPERTIES.has(w)).length >= 3) return kind;
  }
  return null;
}
// the comments beside the literal: in it, on its line, or the block right above its line
const beside = (src, x, comments) => {
  const end = src.indexOf('\n', x.to), to = end < 0 ? src.length : end;
  let from = src.lastIndexOf('\n', x.at) + 1; for (const c of [...comments].reverse()) if (c.to <= from && !src.slice(c.to, from).trim()) from = c.at;
  return comments.filter((c) => c.at >= from && c.at < to);
};
// an https address anyone can open: a host with a dot, no number for a name, and no ending kept for private or made-up
// hosts (https://www.iana.org/assignments/special-use-domain-names/special-use-domain-names.xhtml)
const PRIVATE = /\.(localhost|local|internal|test|invalid|example|onion|alt|arpa)$/;
const publicPage = (text) => (text.match(/https:\/\/[^\s)>\]`'"]+/g) || []).some((u) => { let host; try { host = new URL(u).hostname.replace(/\.$/, ''); } catch { return false; } return /\.[a-z][a-z0-9-]*$/.test(host) && !PRIVATE.test(host); });
// `our words (a, b, c): <reason>` → the words it names, sorted; null where it gives no reason
const OURS = /\bour words \(([^)]*)\)(?::[ \t]*([^\n]*))?/, same = (words) => [...new Set(words)].sort().join(' ');
const ours = (text) => { const m = OURS.exec(text); return m && /[a-z]/i.test((m[2] || '').replace(/\*\/.*$/, '')) ? same(m[1].split(/[\s,]+/).filter(Boolean)) : null; };
export function outside(src, { found, comments } = lists(src)) {
  return found.map((x) => ({ ...x, kind: kindOf(x.words, x.shape) })).filter((x) => x.kind).map((x) => {
    const by = beside(src, x, comments);
    return { ...x, line: src.slice(0, x.at).split('\n').length, sourced: by.some((c) => publicPage(c.text)), own: by.find((c) => ours(c.text) === same(x.words)) || null };
  });
}
// the lines of the allowances that let nothing through: no reason, or no list beside them holding just those words, one that only the
// counter (outside-lists.mjs) reads included: there an allowance lets a list through where taking it out is one fault more (report 65d8d2a0)
const faults = (src) => counter(src).reduce((n, x) => n + x.bad, 0), said = (src, c, text) => faults(src.slice(0, c.at) + text.replaceAll('https:', '') + src.slice(c.to)); // (its addresses taken out on both sides: one settles the list by itself, whatever the words say)
export function stale(src, read = lists(src), out = outside(src, read)) {
  const used = new Set(out.map((x) => x.own && x.own.at));
  return read.comments.filter((c) => OURS.test(c.text) && !used.has(c.at) && (ours(c.text) === null || said(src, c, c.text.replace('our words (', '(')) <= said(src, c, c.text))).map((c) => src.slice(0, c.at).split('\n').length);
}
export const scripts = (root) => execFileSync('git', ['ls-files', '--', 'tools'], { cwd: root, encoding: 'utf8' }).split('\n').filter((f) => /\.(mjs|cjs|js)$/.test(f) && !/(^|\/)(vendor|node_modules|fixtures|dist)\//.test(f) && !/(^|\/)test-[^/]*$/.test(f));

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  const at = process.argv.indexOf('--root'), root = at > 0 ? path.resolve(process.argv[at + 1] || '') : fileURLToPath(new URL('../../', import.meta.url));
  if (!process.argv.includes('--count')) {
    // (2026-12-24: a regex after a condition's `)` was read as a division, and the backtick in it opened a template that turned text and code round)
    const misread = tokens("if (a.if(x) / 2) y; if (f(x)) /`/.test(s); for await (const l of x) /`/.test(l);\n// one\nconst t = `\n// words\n`;\n// two"), texts = misread.comments.map((c) => c.text).join();
    const told = (src) => tokens(src).out.map((x) => `${x.kind} ${x.text}`).join(', '), after = "; const d = 'e';", rest = ', mark ;, word const, word d, mark =, string e, mark ;';
    const opens = (gap) => told(`a = b()${gap}!/'/.test(c)${after}`);
    ok('a regex after a ! that opens a line is a regex, its quote opening no string, be the line ended by itself, a comment or in one', ['\n', ' // c\n', ' /* c\n */ '].every((gap) => opens(gap).includes("mark !, regex ', mark .") && opens(gap).endsWith(rest)), opens('\n'));
    const bare = code("a = b() /* c\n */ !/'/.test(c); // d");
    ok('…for strip.mjs too: the comment after that regex is no code', bare === "a = b() \n !/'/.test(c); ", bare);
    ok('…and a ! right after a value, on its line, is TypeScript\'s: the / divides', !told(`a = b()! / c / 2${after}`).includes('regex') && told(`a = b()! / c / 2${after}`).endsWith(rest), told(`a = b()! / c / 2${after}`));
    ok("a regex right after a condition is a regex: a backtick in it opens no template, and a template's words are no comment", texts === '// one,// two' && misread.out.filter((x) => x.kind === 'regex').map((x) => x.text).join() === '`,`', texts);
    const kinds = (s) => tokens(s).out.map((x) => x.kind).join(' '), TOLD = { "f(.../'/[Symbol.split](b), 'q')": ['regex', 1], "i++ / 2, 'q'": ['string', 0], "this.#in / 2, 'q'": ['string', 0], "\u00e9in / 2, 'q'": ['string', 0], "`${a}` / 2, 'q'": ['string', 0] }, off = Object.entries(TOLD).filter(([s, [, n]]) => (kinds(s).match(/regex/g) || []).length !== n || !kinds(s).includes('string'));
    ok('…and a spread, a ++ and a private name are told whole, so what follows is read for what it is', !off.length, off.map(([s]) => [s, kinds(s)]));
    const read = (src) => outside(src).map((x) => `${x.shape} ${x.line}${x.sourced ? ' sourced' : ''}`).join(), case_ = (name, src, want) => ok(name, read(src) === want, read(src));
    case_('a Set of attribute names typed by hand', "const TAKEN = new Set(['role', 'title', 'lang', 'type']);", 'array 1');
    case_('the same as an object of flags, a split string and a regex', "const a = { role: 1, title: 1, lang: 1 };\nconst b = 'role title lang'.split(' ');\nconst c = /^(role|title|lang)$/;", 'flags 1,split 2,regex 3');
    case_('a list of elements, and of the words every CSS property takes', "const a = ['button', 'textarea', 'select'];\nif (/^(unset|initial|inherit|auto)$/.test(v)) go();", 'array 1,regex 2');
    case_('a comment beside it that names a page settles it; one that names none, or stands elsewhere, does not',
      "// https://example.org/a\nconst a = ['role', 'title', 'lang'];\n\n// a reason\nconst b = ['role', 'title', 'lang'];\nconst c = ['role', 'title', 'lang']; // https://example.org/c", 'array 2 sourced,array 5,array 6 sourced');
    case_('an address in a string is no comment', "const a = ['role', 'title', 'lang'], b = 'https://example.org';", 'array 1');
    case_('no list: a box\'s sizes (CSS\'s names too), a record with a type and a name, words mostly a tool\'s own, two words, words in a comment',
      "const a = ['width', 'height', 'border'];\nconst b = { type: 'x', name: n, title: t, id: 4 };\nconst c = ['role', 'part', 'tone', 'emphasis', 'voice'];\nconst d = ['role', 'title'];\n// ['role', 'title', 'lang']", '');
    case_('a spread array: the words it adds, whatever else stands among them', "const a = [...OWN, 'role', 'title', 'lang'];\nconst b = ['role', other, 'title', f('x'), 'lang'];", 'array 1,array 2');
    case_('an array of template strings, and one template split', 'const a = [`role`, `title`, `lang`];\nconst b = `role title\nlang`.split(/\\s/);', 'array 1,split 2');
    case_('new RegExp from a string, joined strings or a template', "const a = new RegExp('^(role|title|lang)$');\nconst b = RegExp('^(?:' + 'role|title|lang' + ')\\\\b', 'i');\nconst c = new RegExp(`^(${x}|role|title|lang)$`);", 'regex 1,regex 2,regex 3');
    case_('a Map by its keys', "const a = new Map([['role', 1], ['title', f(2, 3)], ['lang', [4]]]);", 'map 1');
    case_('a chain of comparisons, either way round, and cases that share a body', "if (x === 'role' || x === 'title' || x === 'lang') go();\nif (a.b[0] !== 'role' && 'title' !== a.b[0] && a.b[0] != 'lang') go();\nswitch (x) { case 'role': case 'title': case 'lang': go(); }", 'chain 1,chain 2,cases 3');
    case_('no chain: another thing compared, two words, a tool\'s own', "if (x === 'role' || y === 'title' || z === 'lang') go();\nif (x === 'role' || x === 'title') go();\nif (x === 'part' || x === 'tone' || x === 'voice') go();", '');
    case_('an address settles a list only where it is https at a public host', ['http://example.org/a', 'https://localhost/a', 'https://localhost:3000', 'https://127.0.0.1/a', 'https://[::1]/a', 'https://box.local/a', 'https://intranet/a', 'https://example.org/a).'].map((u) => `const a = ['role', 'title', 'lang']; // (${u}`).join('\n'), 'array 1,array 2,array 3,array 4,array 5,array 6,array 7,array 8 sourced');
    const own = (src) => { const r = outside(src).filter((x) => !x.sourced && !x.own).length, s = stale(src); return `${r} refused, ${s.length} stale`; }, own_ = (name, src, want) => ok(name, own(src) === want, own(src));
    const LIST = "const a = ['name', 'type', 'value', 'label'];";
    own_('our own words, named beside the list with a reason, pass', `// our words (name, type, value, label): the columns of the table a contract prints\n${LIST}`, '0 refused, 0 stale');
    own_('the same with no reason is refused', `// our words (name, type, value, label):\n${LIST}`, '1 refused, 1 stale');
    own_('a word added to the list, or taken from it, and its allowance fails', `// our words (name, type, value, label): a table's columns\nconst a = ['name', 'type', 'value', 'label', 'title'];\n\n// our words (name, type, value, label): a table's columns\nconst b = ['name', 'type', 'label'];`, '2 refused, 2 stale');
    own_('the list gone, or moved away from it, and its allowance fails', `// our words (name, type, value, label): a table's columns\nconst a = 1;\n\n${LIST}`, '1 refused, 1 stale');
    case_('a quote in a regex, a template and a division hide no list after them', "const q = /['\"`]/; const t = `a ${b ? `'` : '}'} '`; const h = w / 2;\nconst a = ['role', 'title', 'lang'];", 'array 2');
  }
  const { n, failed } = counted();
  const files = scripts(root), read = files.map((f) => [f, fs.readFileSync(path.join(root, f), 'utf8')]);
  const bad = [], old = []; let all = 0, partly = 0, own = 0;
  for (const [f, src] of read) {
    const l = lists(src), out = outside(src, l); all += l.found.length; partly += l.partly;
    for (const x of out) if (x.own) own++; else if (!x.sourced) bad.push({ f, ...x });
    for (const line of stale(src, l, out)) old.push({ f, line });
  }
  for (const x of bad) console.log(`${x.f}:${x.line}: ${x.words.length} words typed by hand, mostly ${x.kind} (${x.words.slice(0, 6).join(', ')}): ask tools/shared/web-names.mjs, or say beside it, with its https address, the page that settles which are in it, or, where they are words of our own, \`our words (${x.words.join(', ')}): <what they are>\``);
  for (const x of old) console.log(`${x.f}:${x.line}: "our words (…)" lets nothing through: give its reason, and name every word of the list beside it, or take it out with the list`);
  if (!all) { console.log(`no list found in ${files.length} scripts under ${root}: nothing was checked`); process.exit(1); }
  if (process.argv.includes('--count')) console.log(`${bad.length} of ${all}`);
  else console.log(failed || bad.length || old.length ? `${failed} case(s), ${bad.length} list(s) and ${old.length} allowance(s) failed` : `${n}/${n} passed, ${all} lists read in ${files.length} scripts, ${own} of our own words; ${partly} literals hold a part written elsewhere, not read`);
  if (failed || bad.length || old.length) process.exitCode = 1;
}
