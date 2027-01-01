// A file's code without its comments: what a check's string must be found in, so a
// check deleted with only its comment left behind no longer counts. One stripper,
// for every tool that reads code apart from its comments (toolkit-check's checks, the hooks, module-names.mjs).
import { basename } from "node:path";

// Where a `/` opens a regex and where it divides, for every reader of code here. `saw` is told the code as it is read, its
// comments left out, a string, a template or a regex by its mark alone; `begins` says whether a value may begin next. It may
// after an operator, an opening bracket or a word no value is named by, after the `)` that closes an if's, a while's, a for's
// or a with's own brackets, and after a block's `}`; never after `++` or `--`, a name, a number (`5.` whole), another `)` or the
// `}` of an object, a function or a class that stands where a value is due. A `!` right after a
// value, on its line, is TypeScript's and says nothing; a line ends at "\n" alone, here and in each reader. A word after a dot is a name.
// (the second class is every letter, digit, `_`, `$`, `#` and character past ASCII that is no space, said by what it leaves out)
const TOKEN = /\d[\w.]*|[^\0-"%-/:-@[-^`{-\x7f\s]+|\+\+|--|\.\.\.|\n|\S/g, MARK = /^(?:[(,=:[!&|?{;+\-*%<>~^]|\.\.\.)$/;
const OPENS = /^(?:return|typeof|case|in|of|delete|void|throw|new|else|do|await|yield|default|instanceof|debugger)$/, HEAD = /^(?:if|while|for|with)$/;
/** The one token that begins at i, as the judge takes it. */
export const tokenAt = (src, i) => { TOKEN.lastIndex = i; const t = TOKEN.exec(src)?.[0] || ""; TOKEN.lastIndex = 0; return t; };
export function slashes() {
  // A level is what a bracket opened: `block` (statements stand in it), `after` (a value may begin once it closes), `asks`
  // (its ?s with no colon yet), `body` (a function or class that is a value has its braces to come).
  // (every token of every file read passes here, in most checks: no list made and no pattern tried for one that says nothing)
  const open = [{ block: true, asks: 0 }]; let next = true, label = false, late = false, fresh = true; // (late: an `async` stood where a value is due; fresh: a line began)
  let was = "", was2 = "", was3 = ""; // the last three tokens, the last first
  const begins = () => !was || (was === ")" || was === "}" ? next : MARK.test(was) || (was2 !== "." && OPENS.test(was)));
  // Whether a value is due, where a statement may not begin: a brace there is an object, a function there a value.
  const due = (here) => was !== "" && was !== ")" && was !== "}" && was !== ";" && begins() && !(was2 !== "." && (was === "else" || was === "do")) && !(was === "{" && here.block) && !(was === ":" && label);
  const shift = (t) => { was3 = was2; was2 = was; was = t; };
  const read = (t) => {
    if (t.length > 1 && t !== "async" && t !== "function" && t !== "class") { fresh = false; shift(t); return; }
    if (t === "\n") { fresh = true; return; }
    if (t === "!" && !fresh && !begins()) return;
    fresh = false;
    const here = open[open.length - 1];
    if (t === "(") open.push({ asks: 0, after: (was2 !== "." && HEAD.test(was)) || (was === "await" && was3 !== "." && HEAD.test(was2)) });
    else if (t === "{") {
      const object = due(here) && !(was === ">" && was2 === "="), value = here.body;
      here.body = false;
      open.push({ asks: 0, block: value || !object, after: !value && !object });
    } else if (t === ")" || t === "}") next = open.length > 1 ? open.pop().after : t === "}";
    else if (t === "?") here.asks += was === "?" ? -1 : 1; // (`??` asks nothing, nor does `?.` before a name)
    else if (t === ".") { if (was === "?") here.asks--; }
    else if (t === ":") { label = !here.asks && !!here.block; if (here.asks) here.asks--; }
    else if ((t === "async" || t === "function" || t === "class") && was !== ".") {
      const value = was === "async" ? late : due(here) && !(was === "default" && was2 === "export");
      if (t === "async") late = value; else if (value) here.body = true;
    }
    shift(t);
  };
  return {
    begins,
    saw(text) { if (text.length === 1 && text > " " && text < "\x7f") read(text); else for (const t of text.match(TOKEN) || []) read(t); },
  };
}

/** A text with every character but its line ends a space, so what is left beside it keeps its line and column. */
export const spaces = (s) => s.replace(/[^\n]/g, ' ');

// Comments are prose and may cite anything; strings and regexes are code.
// A small scanner rather than a regex: `//` inside a string is not a comment, and a comment may hold quotes.
// Templates nest through ${}: a stack of what each level is, "`" in a template's text or a number (the open braces) in
// a ${}; the inner backtick of `x${b ? `${p}/*` : id}` ended the outer template, and its /* blanked 65 lines of code
// as a comment (to-code.mjs, 2026-11-24).
const IN_QUOTE = /[^\\'"\n]+/y, IN_TEMPLATE = /[^\\`$]+/y, IN_CODE = /[^/`'"{}()]+/y;
// With `blank`, what a string, a template's text or a regex says is spaces, its marks and lines kept, so the two answers
// line up character by character: a word found in the second is code, never quoted. With `keep`, a comment is spaces
// rather than gone, so the code is the text's length and its comments are where it differs (module-names.mjs's note).
export function code(src, { blank = false, keep = false } = {}) {
  let out = "", q = null;
  const stack = [], at = slashes(), said = blank ? (x) => spaces(x || "") : (x) => x || "";
  const gone = keep ? spaces : (x) => x.replace(/[^\n]/g, "");
  // a run of characters that mean nothing here is copied whole
  const run = (re, i, quoted) => { re.lastIndex = i; const m = re.exec(src); if (m) { out += quoted ? said(m[0]) : m[0]; if (!quoted) at.saw(m[0]); } return m ? re.lastIndex : i; };
  for (let i = 0; i < src.length; i++) {
    i = run(q ? IN_QUOTE : stack[stack.length - 1] === "`" ? IN_TEMPLATE : IN_CODE, i, q || stack[stack.length - 1] === "`");
    if (i >= src.length) break;
    const ch = src[i], two = src.slice(i, i + 2), top = stack[stack.length - 1];
    if (q) { if (ch === "\\") out += said(ch) + said(src[++i]); else { out += ch === q || ch === "\n" ? ch : said(ch); if (ch === q || ch === "\n") q = null; } continue; }
    if (top === "`") {
      out += ch === "`" ? ch : said(ch);
      if (ch === "\\") out += said(src[++i]);
      else if (ch === "`") { stack.pop(); at.saw(ch); }
      else if (two === "${") { out += "{"; i++; stack.push(0); at.saw("{"); }
      continue;
    }
    if (typeof top === "number") {
      if (ch === "{") stack[stack.length - 1]++;
      else if (ch === "}") { if (top === 0) { stack.pop(); at.saw(ch); out += ch; continue; } stack[stack.length - 1]--; }
    }
    if (two === "/*") { const e = src.indexOf("*/", i + 2); const end = e < 0 ? src.length : e + 2, left = gone(src.slice(i, end)); out += left; if (left.includes("\n")) at.saw("\n"); i = end - 1; continue; }
    if (two === "//" && src[i - 1] !== ":") { const e = src.indexOf("\n", i); const end = e < 0 ? src.length : e; out += gone(src.slice(i, end)); i = end - 1; continue; }
    // A regex literal is code, copied whole: a quote inside one (/`([^`]+)`/) opened a string that swallowed
    // the comments after it. A `/` starts one where a value may begin, not after a value (a division).
    if (ch === "/" && at.begins()) {
      let j = i + 1, cls = false;
      for (; j < src.length && src[j] !== "\n"; j++) {
        if (src[j] === "\\") { j++; continue; }
        if (src[j] === "[") cls = true; else if (src[j] === "]") cls = false; else if (src[j] === "/" && !cls) break;
      }
      if (src[j] === "/") { out += `/${said(src.slice(i + 1, j))}/`; i = j; at.saw("/"); continue; }
    }
    at.saw(ch);
    if (ch === "`") stack.push("`");
    else if (ch === '"' || ch === "'") q = ch;
    out += ch;
  }
  return out;
}

// By file type: JavaScript through `code`, shell and Python line comments, CSS blocks; escaped quotes unescaped.
export function stripComments(rel, src) {
  const un = (x) => x.replace(/\\(['"`])/g, "$1");
  if (/\.(m?js|cjs|astro|ts)$/.test(rel)) return un(code(src));
  // A shell or Python comment: a whole line, or a trailing `#` after a space with no quote after it.
  if (/\.(sh|py)$/.test(rel) || !/\./.test(basename(rel))) return un(src).split("\n").filter((l) => !/^\s*#(?!!)/.test(l)).map((l) => l.replace(/\s#[^'"`]*$/, "")).join("\n");
  if (/\.css$/.test(rel)) return un(src).replace(/\/\*[\s\S]*?\*\//g, "");
  return un(src);
}

/* The regex literals in code (comments already stripped), read left to right so a slash inside a string never opens
   one: '/checkout'); … new Error('/' read as one regex quoting "Error" (2026-11-24). A quote string ends at its line, and
   a template never closed is no template, so neither hides what follows; a template's ${} is code, read the same way,
   strings in it included (a backtick or a brace in one ends nothing). */
// (a character class may hold an escaped bracket: /[\]/]Rest/)
const REGEX_AT = /\/(?![*/])((?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n])+)\/[gimsuy]*/y;
export function regexes(src) {
  const out = [];
  // a quote string's end, or -1 when its line ends first
  const quoted = (i) => { for (let j = i + 1; j < src.length; j++) { if (src[j] === "\\") j++; else if (src[j] === "\n") return -1; else if (src[j] === src[i]) return j + 1; } return -1; };
  // a template's end, or -1 when it never closes; its ${} read as code
  // a template or a ${} read once per place it starts, its finds kept with its end: a minified file with backticks left
  // open re-read the same text for every one of them and never finished (axe.min.js)
  const memo = (fn) => { const seen = new Map(); return (i) => {
    const hit = seen.get(i);
    if (hit) { out.push(...hit.found); return hit.end; }
    const mark = out.length, end = fn(i);
    seen.set(i, { end, found: out.slice(mark) });
    return end;
  }; };
  const template = memo((i) => {
    for (let j = i + 1; j < src.length; j++) {
      if (src[j] === "\\") j++;
      else if (src[j] === "`") return j + 1;
      else if (src[j] === "$" && src[j + 1] === "{") { const e = expr(j + 2); if (e < 0) return -1; j = e - 1; }
    }
    return -1;
  });
  // code from i: in a ${}, up to and past its closing brace (-1 when none); else to the end. What a template's ${}
  // finds is dropped when the template never closes, and its text is read again as code.
  const scan = (i, inExpr) => {
    let depth = 0;
    const at = slashes();
    while (i < src.length) {
      const c = src[i];
      if (c === "'" || c === '"') { const e = quoted(i); at.saw(c); i = e < 0 ? i + 1 : e; continue; }
      if (c === "`") { const mark = out.length, e = template(i); at.saw(c); if (e < 0) { out.length = mark; i++; } else i = e; continue; }
      // (`N / 2, \`${a}/` read as one regex swallowed a backtick, and every regex after it in test-oklch.js)
      if (c === "/" && at.begins()) { REGEX_AT.lastIndex = i; const m = REGEX_AT.exec(src); if (m) { out.push(m[1]); at.saw(c); i = REGEX_AT.lastIndex; continue; } }
      IN_CODE.lastIndex = i; const plain = IN_CODE.exec(src);
      if (plain) { at.saw(plain[0]); i = IN_CODE.lastIndex; continue; }
      at.saw(c);
      if (inExpr) { if (c === "{") depth++; else if (c === "}") { if (depth === 0) return i + 1; depth--; } }
      i++;
    }
    return inExpr ? -1 : i;
  };
  const expr = memo((i) => scan(i, true));
  scan(/^#!.*/.exec(src)?.[0].length || 0, false); // (a script's first line names its program by a path)
  return out;
}
