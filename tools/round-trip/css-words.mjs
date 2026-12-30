/* The CSS side's own spellings, one owner read by the CSS writer and the CSS reader, so what one writes the other reads
   back the same: a token's custom property, a token's type as `@property`'s syntax, and an svg attribute's value as its
   property's. Nothing here names a component: each rule holds for any token, part or attribute of any library. */

/* A token's custom property: its path's steps joined by `--`, so a step's own `-` stays readable and the path comes back
   whole (a custom property's name is any ident, css-variables-1 §2). A step that is empty, holds `--` or starts or ends
   with `-` would read back as another path: → { why }. */
export function customProperty(token) {
  const steps = String(token).split('.');
  const bad = steps.find((s) => !s || s.includes('--') || s.startsWith('-') || s.endsWith('-'));
  if (bad !== undefined) return { why: `the step ${JSON.stringify(bad)} of ${token} is empty, holds -- or starts or ends with -, so its custom property would read back as another path` };
  const name = `--${steps.join('--')}`;
  return /^--[A-Za-z0-9_-]+$/.test(name) ? { name } : { why: `the token ${token} gives ${name}, not a custom property name` };
}
/* The path a custom property names, the inverse of customProperty. */
export const tokenOfProperty = (name) => name.slice(2).split('--').join('.');

/* A token's type as `@property`'s syntax, for the DTCG types that have one, one to one so it reads back: a choice among
   the DTCG types (https://www.designtokens.org/tr/drafts/format/#types) of those whose values are one CSS syntax
   component name (https://www.w3.org/TR/css-properties-values-api-1/#supported-names). A type with no entry is written
   unregistered, and its type is a named loss. */
export const SYNTAX = { color: '<color>', dimension: '<length>', number: '<number>', duration: '<time>' };
export const typeOfSyntax = (s) => Object.keys(SYNTAX).find((t) => SYNTAX[t] === s);
/* A registered property's initial value must be computationally independent
   (https://www.w3.org/TR/css-properties-values-api-1/#computationally-independent): a literal of its syntax, no var(),
   no unit relative to a font or the viewport. → whether `v` is one for `type`; the units are css-values-4 §6.2's
   absolute lengths (https://www.w3.org/TR/css-values-4/#absolute-lengths) and §7.1's times. */
const LITERAL = {
  color: /^(#[0-9a-fA-F]{3,4}|#[0-9a-fA-F]{6}|#[0-9a-fA-F]{8}|(rgba?|hsla?|hwb|lab|lch|oklab|oklch)\([^()]*\)|[a-z]+)$/,
  dimension: /^-?(\d+\.?\d*|\.\d+)(px|cm|mm|q|in|pt|pc)$|^0$/i,
  number: /^-?(\d+\.?\d*|\.\d+)(e-?\d+)?$/,
  duration: /^-?(\d+\.?\d*|\.\d+)(ms|s)$/,
};
export const independent = (type, v) => Boolean(LITERAL[type]?.test(String(v).trim())) && !/currentcolor/i.test(String(v));

/* An svg attribute written as its presentation property (SVG 2, https://www.w3.org/TR/SVG2/styling.html#PresentationAttributes):
   the value is the same text, save `d`, whose property takes the path data inside path()
   (https://www.w3.org/TR/SVG2/paths.html#TheDProperty). */
export const FORM = { d: { write: (v, str) => `path(${str(v)})`, read: (v) => { const m = /^path\(\s*("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')\s*\)$/.exec(v); return m ? unquote(m[1]) : null; } } };
/* A CSS string's text (css-syntax-3 §4.3.5): its quotes off, each escape undone. */
export function unquote(s) {
  return s.slice(1, -1).replace(/\\([0-9a-fA-F]{1,6}) ?|\\([\s\S])/g, (_, hex, ch) => (hex ? String.fromCodePoint(parseInt(hex, 16)) : ch));
}
