/*
 * Whether a media query holds on screen for whoever asks for less motion, or does not: the one reader of
 * `prefers-reduced-motion`, which lint.mjs (`!important`) and component-contract/static-gates.mjs (motion with no
 * reduced form) ask. Tested by test-lint.mjs and component-contract/test-static-gates.mjs.
 */
import { splitTop } from '../parity/values.mjs';

/* A media query's words, a parenthesis kept whole, spelled one way (its words take any case and spacing). */
function wordsOf(query) {
  const out = [''];
  let depth = 0;
  for (const ch of query.toLowerCase()) {
    if (ch === '(') depth++; else if (ch === ')') depth--;
    if (/\s/.test(ch)) { if (!depth && out.at(-1)) out.push(''); else if (depth) out[out.length - 1] += ' '; } else out[out.length - 1] += ch;
  }
  return out.filter(Boolean).map((w) => w.replace(/\s+/g, ' ').replace(/ ?([:()]) ?/g, (m, c) => (c === ':' ? ':' : c === '(' ? m.trimEnd() : m.trimStart())));
}
const both = (xs) => (xs.includes(false) ? false : xs.includes(null) ? null : true), either = (xs) => (xs.includes(true) ? true : xs.includes(null) ? null : false), flip = (x) => (x === null ? null : !x);
const split = (words, by) => words.reduce((o, w) => { if (w === by) o.push([]); else o.at(-1).push(w); return o; }, [[]]);
/* Whether a media query holds on a screen where the person's motion preference is `now` (`reduce` or `no-preference`):
   true, false, or null where it hangs on what is not known here (a width). `given`: conditions known to hold. Media
   Queries 5: `not` before a media type negates the whole query and before a parenthesis that alone, `and` beside `or`
   is no query (§3); `prefers-reduced-motion` with no value asks for `reduce` (§2.4.2, §12.1). */
function holds(words, now, given) {
  if (given.has(words.join(' '))) return true;
  if (words[0] === 'only') return holds(words.slice(1), now, given);
  if (words[0] === 'not') return words.length === 2 || !(words[1] || '(').startsWith('(') ? flip(holds(words.slice(1), now, given)) : null;
  const and = split(words, 'and'), or = split(words, 'or');
  if (and.length > 1 || or.length > 1) return and.length > 1 && or.length > 1 ? null : and.length > 1 ? both(and.map((x) => holds(x, now, given))) : either(or.map((x) => holds(x, now, given)));
  const [word = ''] = words;
  if (words.length !== 1) return null;
  if (!word.startsWith('(')) return word.includes('(') ? null : word === 'all' || word === 'screen';
  const inner = wordsOf(word.slice(1, -1));
  if (inner.some((w) => w.startsWith('('))) return holds(inner, now, given);
  const [name, value = 'reduce'] = inner.join(' ').split(':');
  return name === 'prefers-reduced-motion' && ['reduce', 'no-preference'].includes(value) ? value === now : null;
}
const queriesOf = (at) => (/^@media\b/i.test(at) ? splitTop(at.slice('@media'.length)).map(wordsOf).filter((q) => q.length) : null);
const listed = (queries) => queries.map((q) => q.join(' ')).join(', ');
/* The same of every at-rule a block sits in: a layer is no condition, one that is no media query is known only where given. */
export const applies = (ats, now, given = new Set()) => both(ats.map((at) => { const qs = queriesOf(at); return !qs ? given.has(at) || null : !qs.length || given.has(listed(qs)) || either(qs.map((q) => holds(q, now, given))); }));
/* What holds wherever a block's declarations do: each at-rule it sits in, and each part of a lone query joined by `and`. */
export const givenBy = (ats) => new Set(ats.flatMap((at) => { const qs = queriesOf(at); return !qs ? [at] : [listed(qs), ...(qs.length === 1 && qs[0][0] !== 'not' && !qs[0].includes('or') ? split(qs[0].filter((w) => w !== 'only'), 'and').map((x) => x.join(' ')) : [])]; }));
