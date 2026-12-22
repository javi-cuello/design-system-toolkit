#!/usr/bin/env node
/*
 * A name the web platform keeps is read from its published list, never typed by hand (toolkit-standard §D 15).
 *
 *   node tools/toolkit-check/test-outside-lists.mjs [--count] [--root <dir>]
 *
 * Finds, in the tracked scripts under tools/, each array, Set, `'a b c'.split(' ')`, object's keys and regex
 * alternation whose words are mostly HTML elements, HTML attributes, ARIA's attributes or CSS's words for every
 * property, and refuses it: shared/web-names.mjs answers those questions from the published lists. No file is let
 * off by name. A literal that is a real subset, a choice of its own among those names, says so in a comment beside
 * it (on its line, or right above) with the address of the page that settles which names are in it. A test's own
 * words are its cases, and vendored files are the published lists: neither is read. `--count`: the last line is
 * `<refused> of <lists found>`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { CSS_WIDE, isElement, isAttribute } from '../shared/web-names.mjs';
import css from '../component-contract/css-properties.json' with { type: 'json' };

// the code of a script as tokens: strings, regexes, words and marks, each with where it starts; comments apart
export function tokens(src) {
  const out = [], comments = [], nest = [];
  // (a / starts a regex where a value cannot have just ended)
  const ended = () => { const t = out[out.length - 1]; return t && (/^(string|regex|template)$/.test(t.kind) || (t.kind === 'word' && !/^(return|typeof|case|in|of|do|else|void|delete|throw|new|await|yield)$/.test(t.text)) || /^[)\]}]$/.test(t.text)); };
  for (let i = 0; i < src.length;) {
    const c = src[i], until = (e, n) => (e < 0 ? src.length : e + n);
    if (/\s/.test(c)) { i++; continue; }
    if ((c === '#' && i === 0) || (c === '/' && src[i + 1] === '/')) { const to = until(src.indexOf('\n', i), 0); comments.push({ at: i, to, text: src.slice(i, to) }); i = to; continue; }
    if (c === '/' && src[i + 1] === '*') { const to = until(src.indexOf('*/', i + 2), 2); comments.push({ at: i, to, text: src.slice(i, to) }); i = to; continue; }
    if (c === "'" || c === '"') { let j = i + 1; while (j < src.length && src[j] !== c) j += src[j] === '\\' ? 2 : 1; out.push({ kind: 'string', text: src.slice(i + 1, j), at: i, to: j + 1 }); i = j + 1; continue; }
    if (c === '`' || (c === '}' && nest[nest.length - 1] === '`')) {
      if (c === '}') { nest.pop(); out.push({ kind: 'mark', text: ')', at: i, to: i + 1 }); }
      let j = i + 1; while (j < src.length && src[j] !== '`' && !(src[j] === '$' && src[j + 1] === '{')) j += src[j] === '\\' ? 2 : 1;
      out.push({ kind: 'template', text: '', at: i, to: j + 1 });
      if (src[j] === '$') { nest.push('`'); out.push({ kind: 'mark', text: '(', at: j, to: j + 2 }); i = j + 2; } else i = j + 1;
      continue;
    }
    if (c === '/' && !ended()) {
      let j = i + 1, set = false;
      while (j < src.length && src[j] !== '\n' && (set || src[j] !== '/')) { if (src[j] === '\\') j++; else if (src[j] === '[') set = true; else if (src[j] === ']') set = false; j++; }
      if (src[j] === '/') { out.push({ kind: 'regex', text: src.slice(i + 1, j), at: i, to: j + 1 }); i = j + 1; while (/[a-z]/.test(src[i] || '')) i++; continue; }
    }
    const w = /^[\w$]+/.exec(src.slice(i, i + 200));
    if (w) { out.push({ kind: 'word', text: w[0], at: i, to: i + w[0].length }); i += w[0].length; continue; }
    if (c === '{') nest.push('{'); else if (c === '}') nest.pop();
    out.push({ kind: 'mark', text: c, at: i, to: i + 1 }); i++;
  }
  return { out, comments };
}

// the lists of three words or more a script writes: { shape, words, at, to }
export function lists(src) {
  const { out: t, comments } = tokens(src), found = [], is = (x, text) => !!x && x.kind === 'mark' && x.text === text;
  const add = (shape, words, at, to) => { const own = [...new Set(words)]; if (own.length >= 3) found.push({ shape, words: own, at, to }); };
  for (let i = 0; i < t.length; i++) {
    if (is(t[i], '[')) {
      const words = []; let j = i + 1;
      while (t[j] && t[j].kind === 'string') { words.push(t[j].text); j++; if (is(t[j], ',')) j++; }
      if (is(t[j], ']')) add('array', words, t[i].at, t[j].to);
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
    if (t[i].kind === 'regex') for (const m of t[i].text.matchAll(/(?:^|[(^:=!])([a-zA-Z][\w-]*(?:\|[a-zA-Z][\w-]*)+)/g)) add('regex', m[1].split('|'), t[i].at, t[i].to);
  }
  return { found, comments };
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
// whether a comment beside the literal (in it, on its line, or the block right above its line) names a page
const sourced = (src, x, comments) => {
  const end = src.indexOf('\n', x.to), to = end < 0 ? src.length : end;
  let from = src.lastIndexOf('\n', x.at) + 1; for (const c of [...comments].reverse()) if (c.to <= from && !src.slice(c.to, from).trim()) from = c.at;
  return comments.some((c) => c.at >= from && c.at < to && /https?:\/\/\S/.test(c.text));
};
export function outside(src) {
  const { found, comments } = lists(src);
  return found.map((x) => ({ ...x, kind: kindOf(x.words, x.shape), line: src.slice(0, x.at).split('\n').length, sourced: sourced(src, x, comments) })).filter((x) => x.kind);
}
export const scripts = (root) => execFileSync('git', ['ls-files', '--', 'tools'], { cwd: root, encoding: 'utf8' }).split('\n').filter((f) => /\.(mjs|cjs|js)$/.test(f) && !/(^|\/)(vendor|node_modules|fixtures|dist)\//.test(f) && !/(^|\/)test-[^/]*$/.test(f));

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  const at = process.argv.indexOf('--root'), root = at > 0 ? path.resolve(process.argv[at + 1] || '') : fileURLToPath(new URL('../../', import.meta.url));
  let failed = 0, n = 0;
  if (!process.argv.includes('--count')) {
    const ok = (name, cond, got) => { n++; if (!cond) failed++; console.log(`${cond ? 'ok' : 'FAIL'} ${name}${cond ? '' : `: ${JSON.stringify(got)}`}`); };
    const read = (src) => outside(src).map((x) => `${x.shape} ${x.line}${x.sourced ? ' sourced' : ''}`).join(), case_ = (name, src, want) => ok(name, read(src) === want, read(src));
    case_('a Set of attribute names typed by hand', "const TAKEN = new Set(['role', 'title', 'lang', 'type']);", 'array 1');
    case_('the same as an object of flags, a split string and a regex', "const a = { role: 1, title: 1, lang: 1 };\nconst b = 'role title lang'.split(' ');\nconst c = /^(role|title|lang)$/;", 'flags 1,split 2,regex 3');
    case_('a list of elements, and of the words every CSS property takes', "const a = ['button', 'textarea', 'select'];\nif (/^(unset|initial|inherit|auto)$/.test(v)) go();", 'array 1,regex 2');
    case_('a comment beside it that names a page settles it; one that names none, or stands elsewhere, does not',
      "// https://example.org/a\nconst a = ['role', 'title', 'lang'];\n\n// a reason\nconst b = ['role', 'title', 'lang'];\nconst c = ['role', 'title', 'lang']; // https://example.org/c", 'array 2 sourced,array 5,array 6 sourced');
    case_('an address in a string is no comment', "const a = ['role', 'title', 'lang'], b = 'https://example.org';", 'array 1');
    case_('no list: a box\'s sizes (CSS\'s names too), a record with a type and a name, words mostly a tool\'s own, two words, words in a comment',
      "const a = ['width', 'height', 'border'];\nconst b = { type: 'x', name: n, title: t, id: 4 };\nconst c = ['role', 'part', 'tone', 'emphasis', 'voice'];\nconst d = ['role', 'title'];\n// ['role', 'title', 'lang']", '');
    case_('a quote in a regex, a template and a division hide no list after them', "const q = /['\"`]/; const t = `a ${b ? `'` : '}'} '`; const h = w / 2;\nconst a = ['role', 'title', 'lang'];", 'array 2');
  }
  const files = scripts(root), read = files.map((f) => [f, fs.readFileSync(path.join(root, f), 'utf8')]);
  const bad = read.flatMap(([f, src]) => outside(src).filter((x) => !x.sourced).map((x) => ({ f, ...x }))), all = read.reduce((k, [, src]) => k + lists(src).found.length, 0);
  for (const x of bad) console.log(`${x.f}:${x.line}: ${x.words.length} words typed by hand, mostly ${x.kind} (${x.words.slice(0, 6).join(', ')}): ask tools/shared/web-names.mjs, or say beside it, with its address, the page that settles which are in it`);
  if (!all) { console.log(`no list found in ${files.length} scripts under ${root}: nothing was checked`); process.exit(1); }
  if (process.argv.includes('--count')) console.log(`${bad.length} of ${all}`);
  else console.log(failed || bad.length ? `${failed} case(s) and ${bad.length} list(s) failed` : `${n}/${n} passed, ${all} lists read in ${files.length} scripts`);
  if (failed || bad.length) process.exitCode = 1;
}
