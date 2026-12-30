/*
 * Which modules a source file names, read once for every reader: importClosure's relative imports (the hashes of the
 * code that makes something), toolkit-check/shares.mjs's direct imports, and the round trip's plan rules
 * (tools/round-trip/tests/rules.mjs: no outside code, no reader reached, no browser asked). Comments are stripped first
 * by strip.mjs, which steps over strings, templates and regexes, so a module named only in a comment is not named.
 */
import { code } from './strip.mjs';

/* A file's text split into its code and its comments, each the same length and lines as the text, the other part blanked:
   strip.mjs's scanner, which steps over string, template and regex literals, so a `//` inside a string is code, not a comment. */
function codeAndNotes(text) {
  const bare = code(text, { keep: true });
  const note = text.split('').map((ch, k) => (bare[k] !== ch ? ch : ch === '\n' ? ch : ' ')).join('');
  return { code: bare, note };
}

/* Every module a file names: import/export from, import(), require(), createRequire(...)(...), quoted or in a plain template,
   and each call of a require bound by a name (`const req = createRequire(u)`, `const r = require`), a later one of a
   comma list (`const a = require('x'), r = require`) included.
   A call whose module is not a literal, or a createRequire or bound require used any other way than called, is named at run
   time: { spec: null, at }. */
function importsOf(text) {
  const out = [];
  const re = /(?:\bimport\s*(?:[\w*{}\s,$]+\s*from\s*)?|\bexport\s+[\w*{}\s,$]+\s+from\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|\bcreateRequire\s*\([^)]*\)\s*\(\s*)(['"`])([^'"`$]+)\1/g;
  for (const m of text.matchAll(re)) out.push({ spec: m[2] });
  /* a call whose argument is anything but one literal: import(x), require('a' + b), createRequire(u)(name), `${x}` */
  const call = /(?:\bimport\s*\(|\brequire\s*\(|\bcreateRequire\s*\([^)]*\)\s*\()\s*(?!(['"`])[^'"`$]+\1\s*[,)])([^)]*)\)/g;
  for (const m of text.matchAll(call)) out.push({ spec: null, at: m[0].replace(/\s+/g, ' ').slice(0, 60) });
  /* a require bound by a name: each use is a literal call (its module named), or the bound require reaches outside */
  const bound = new Set();
  for (const m of text.matchAll(/(?:\b(?:const|let|var)\s+|,\s*)([\w$]+)\s*=\s*(?:createRequire\s*\([^)]*\)(?!\s*\()|require\b(?!\s*\())/g)) bound.add(m[1]);
  for (const name of bound) {
    const esc = name.replace(/\$/g, '\\$');
    for (const m of text.matchAll(new RegExp(`(?<![\\w$.])${esc}(?![\\w$])`, 'g'))) {
      const after = text.slice(m.index + name.length);
      if (/^\s*=\s*(?:createRequire|require)\b/.test(after) && /(?:\b(?:const|let|var)\s+|,\s*)$/.test(text.slice(0, m.index))) continue;
      const lit = /^\s*(?:\.\s*resolve\s*)?\(\s*(['"`])([^'"`$]+)\1\s*\)/.exec(after);
      out.push(lit ? { spec: lit[2] } : { spec: null, at: `${name}${after.split('\n')[0]}`.replace(/\s+/g, ' ').slice(0, 60) });
    }
  }
  /* createRequire neither called at once nor bound to a name: passed or kept elsewhere, so what it loads cannot be read */
  for (const m of text.matchAll(/\bcreateRequire\s*\([^)]*\)/g)) {
    const after = text.slice(m.index + m[0].length), before = text.slice(0, m.index);
    if (/^\s*\(/.test(after) || /(?:\b(?:const|let|var)\s+|,\s*)[\w$]+\s*=\s*$/.test(before)) continue;
    out.push({ spec: null, at: m[0].replace(/\s+/g, ' ').slice(0, 60) });
  }
  return out;
}
/* `moduleNames(text)`: { names: [{ spec } | { spec: null, at }], code, note }. names: every module the code names, a
   literal spec or, when it is named at run time, null with the call's text; code and note: the text's code and its
   comments, each the same length and lines as the text with the other part blanked. */
export function moduleNames(text) {
  const { code, note } = codeAndNotes(text);
  return { names: importsOf(code), code, note };
}
