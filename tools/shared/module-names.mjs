/*
 * Which modules a source file names, read once for every reader: importClosure's relative imports (the hashes of the
 * code that makes something), toolkit-check/shares.mjs's direct imports, and the round trip's plan rules
 * (tools/round-trip/tests/rules.mjs: no outside code, no reader reached, no browser asked). Comments are stripped first
 * by a scanner that steps over strings, templates and regexes, so a module named only in a comment is not named.
 */

/* A file's text split into its code and its comments, each the same length and lines as the text, the other part blanked:
   a scanner that steps over string, template and regex literals, so a `//` inside a string is code, not a comment. */
function codeAndNotes(text) {
  const code = [...text], note = [...text].map((ch) => (ch === '\n' ? ch : ' '));
  const blank = (a, b) => { for (let k = a; k < b; k++) if (text[k] !== '\n') { note[k] = text[k]; code[k] = ' '; } };
  const depth = []; /* for each open template's ${, the brace depth it opened at */
  let i = 0, braces = 0, last = '';
  const regexMay = () => !last || /[(,=:[!&|?{};+\-*%<>~^]$/.test(last) || /\b(?:return|typeof|case|do|else|in|of|void|yield|await)$/.test(last);
  const template = () => { /* from just inside a backtick to its end, or to a ${ */
    while (i < text.length) {
      if (text[i] === '\\') { i += 2; continue; }
      if (text[i] === '`') { i++; return; }
      if (text[i] === '$' && text[i + 1] === '{') { i += 2; depth.push(braces); braces++; return; }
      i++;
    }
  };
  while (i < text.length) {
    const ch = text[i], next = text[i + 1];
    if (ch === '/' && next === '/') { const e = text.indexOf('\n', i); const end = e < 0 ? text.length : e; blank(i, end); i = end; continue; }
    if (ch === '/' && next === '*') { const e = text.indexOf('*/', i + 2); const end = e < 0 ? text.length : e + 2; blank(i, end); i = end; continue; }
    if (ch === '"' || ch === "'") { i++; while (i < text.length && text[i] !== ch && text[i] !== '\n') i += text[i] === '\\' ? 2 : 1; i++; last = 'x'; continue; }
    if (ch === '`') { i++; template(); last = 'x'; continue; }
    if (ch === '/' && regexMay()) { i++; let cls = false; while (i < text.length && text[i] !== '\n' && (cls || text[i] !== '/')) { if (text[i] === '\\') i++; else if (text[i] === '[') cls = true; else if (text[i] === ']') cls = false; i++; } i++; last = 'x'; continue; }
    if (ch === '{') braces++;
    if (ch === '}') { braces--; if (depth.length && braces === depth[depth.length - 1]) { depth.pop(); i++; template(); last = 'x'; continue; } }
    if (!/\s/.test(ch)) last = /[\w$]/.test(ch) ? (/[\w$]/.test(last.slice(-1)) ? last + ch : ch) : ch;
    i++;
  }
  return { code: code.join(''), note: note.join('') };
}

/* Every module a file names: import/export from, import(), require(), createRequire(...)(...), quoted or in a plain template,
   and each call of a require bound by a name (`const req = createRequire(u)`, `const r = require`).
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
  for (const m of text.matchAll(/\b(?:const|let|var)\s+([\w$]+)\s*=\s*(?:createRequire\s*\([^)]*\)(?!\s*\()|require\b(?!\s*\())/g)) bound.add(m[1]);
  for (const name of bound) {
    const esc = name.replace(/\$/g, '\\$');
    for (const m of text.matchAll(new RegExp(`(?<![\\w$.])${esc}(?![\\w$])`, 'g'))) {
      const after = text.slice(m.index + name.length);
      if (/^\s*=\s*(?:createRequire|require)\b/.test(after) && /(?:const|let|var)\s+$/.test(text.slice(0, m.index))) continue;
      const lit = /^\s*(?:\.\s*resolve\s*)?\(\s*(['"`])([^'"`$]+)\1\s*\)/.exec(after);
      out.push(lit ? { spec: lit[2] } : { spec: null, at: `${name}${after.split('\n')[0]}`.replace(/\s+/g, ' ').slice(0, 60) });
    }
  }
  /* createRequire neither called at once nor bound to a name: passed or kept elsewhere, so what it loads cannot be read */
  for (const m of text.matchAll(/\bcreateRequire\s*\([^)]*\)/g)) {
    const after = text.slice(m.index + m[0].length), before = text.slice(0, m.index);
    if (/^\s*\(/.test(after) || /\b(?:const|let|var)\s+[\w$]+\s*=\s*$/.test(before)) continue;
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
