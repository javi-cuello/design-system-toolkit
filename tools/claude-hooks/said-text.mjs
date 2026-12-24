/*
 * What a file or a message says in words, told apart for loose-ends.mjs, which alone calls it: a code file's comments, a
 * sentence's bounds, and whether a sentence denies the words it holds or says they are done with. Its word lists are
 * loose-ends.json's `shortcut`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { code, spaces } from '../toolkit-check/strip.mjs';

const SHORT = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'loose-ends.json'), 'utf8')).shortcut;
const re = (s, f = '') => new RegExp(s, f);
export const anySpace = (s) => s.replace(/ /g, '\\s+');
export const JS_FAMILY = /\.(m?js|cjs|ts|tsx|jsx|css|scss|astro|vue|svelte)$/;
const DENIED = re(anySpace(`(?<![\\w-])${SHORT.denied}(?![\\w-])`), 'i'), SETTLED = re(anySpace(`\\b(?:${SHORT.settled})\\b`), 'i');
export const plain = (s) => s.replace(/[\s*/#]+/g, ' ').trim();
export const COMMENTS = Object.entries(SHORT.comments).filter(([k]) => k !== '_').map(([ending, stands]) => ({ ending: re(ending), stands: re(stands, 'gm') }));
export const MARK = /^\s*(?:\/\/|\/?\*+(?!\/)|#+)/gm;
/* Where one sentence ends and the next begins: a full stop, a blank line, a list item, a trailer's or a label's line. */
export const BREAK = /[.!?][)\]"'*_`]*\s+(?=[^a-z\s])|\n\s*\n|\n\s*(?:[-*+]|\d+[.)])\s|\n(?=[A-Z][\w-]*:\s)/g;

/* A code file's comments alone, each at its own line and column, everything else blank. */
export function commentsOf(file, text) {
  const own = COMMENTS.find((c) => c.ending.test(file));
  if (own) { let out = '', at = 0; for (const m of text.matchAll(own.stands)) { out += spaces(text.slice(at, m.index)) + m[0]; at = m.index + m[0].length; } return (out + spaces(text.slice(at))).replace(/<!--|-->/g, spaces).replace(MARK, spaces); }
  if (!JS_FAMILY.test(file) && !/^#!.*\bnode\b/.test(text)) return text.replace(/^.*$/gm, (l) => { const m = l.match(/^\s*#|\s#(?=\s[^'"`]*$)/); return m ? ' '.repeat(m.index + m[0].length) + l.slice(m.index + m[0].length) : ''; });
  const bare = code(text).split('\n');
  return text.split('\n').map((l, i) => { let n = 0; if (bare[i].trim()) while (n < l.length && l[n] === bare[i][n]) n++; return ' '.repeat(n) + l.slice(n); }).join('\n').replace(MARK, spaces);
}

/* Where one clause ends and the next begins, in one sentence. */
const CLAUSE = /[;:]\s|,?\s(?:but|yet|though|although)\s/g;
/* Whether a sentence says, of the words standing at [from, to] in it, that they are denied or done with. */
export function denied(sentence, from, to) {
  const cuts = [...sentence.matchAll(CLAUSE)], start = cuts.findLast((c) => c.index + c[0].length <= from), end = cuts.find((c) => c.index >= to);
  const at = start ? start.index + start[0].length : 0;
  return DENIED.test(sentence.slice(at, from)) || SETTLED.test(sentence.slice(at, end?.index));
}
