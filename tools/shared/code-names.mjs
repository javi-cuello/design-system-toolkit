/*
 * The names a generated component function binds, per language, each held here once: the arguments and values it binds
 * for itself, how it binds a prop's name beside them, and what name a prop gives way to. The writers (to-markup), the
 * readers (from-code) and the contract editor's warning all ask here, so no two of them settle a name apart.
 * It runs in a page as in Node (the contract editor imports it).
 *
 *   JS.ref('tone')        → 'tone'
 *   JS.ref('parts')       → 'parts_'      (its caller still says `parts`)
 *   takenFrom({ name: 'type', type: 'enum' }, ['button'], JS)  → { name: 'type', of: 'HTML', on: 'button' }
 *
 * Tested by component-contract/test-to-markup.mjs, which generates a component with a prop of every name in `bound` and
 * `args` and parses it, and holds every name the generated files bind to these sets.
 */
import { clashOf, isElement, handlers } from './web-names.mjs';

export const phpStr = (s) => `'${String(s).replace(/[\\']/g, (m) => `\\${m}`)}'`;

// the handlers every element takes in React (web-names.mjs handlers, from its published types): one is the element's own,
// passed with the rest; another on- name (onPress, onOpenChange, a dialog's onClose) is the component's own event, a gap
export const HANDLERS = new Set(handlers());

const parses = (n) => { try { new Function(`"use strict"; return async (${n}) => {};`); return true; } catch { return false; } };
// a name as the function binds it: one it cannot (`taken`) with an underscore after it. A name that is such a one with
// underscores already after it takes one more, so no two names are ever bound under one
const apart = (taken) => (n) => (taken(n.replace(/_+$/, '')) || taken(n) ? `${n}_` : n);

/* `ref`: a prop's name as the function binds it, its caller's name kept. `event`: an event's, bound so it reaches no
   element and used nowhere. `framework`: the one whose kept names a prop gives way to (web-names.mjs; the web component's
   markup takes React's, so a prop has one name in both). `own`: the names of the function's own that a prop named by
   Figma or the contract gives way to. `bound`: every name the generated file binds or reads that no caller says, a prop's
   bound beside it. `args`: the arguments it takes for its element where no prop has the name. `kept`: the names no caller
   can pass a prop by. */
const JS_BOUND = new Set(['rest', 'cx', 'h', 'String', 'Object', 'undefined', 'host', 'parts', 'titleId', 'useId', 'uid', 'dressed', 'placed', 'figma', 'ownIcon']);
// (a component's own function and each it places: a capital first, React's rule for one, or `render` and the same)
const COMPONENT = /^(render)?[A-Z]/;
const jsName = apart((n) => JS_BOUND.has(n) || COMPONENT.test(n) || !parses(n));
export const JS = {
  // (an event is bound with an underscore before it, so a prop that starts with one is bound apart from every event)
  // (and one that starts with a digit, which no variable does, its caller's key quoted)
  ref: (n) => (/^\$*[_\p{N}]/u.test(n) ? `$${n}` : jsName(n)), event: (n) => `_${n}`, str: JSON.stringify, framework: 'react',
  own: new Set(['host']), bound: JS_BOUND, args: new Set(['type', 'className', 'style', 'onClick']), kept: new Set(),
};
// (what a generated file says at its top beside its imports: React's types and its own, the globals it reads)
export const FILE_BOUND = new Set(['Own', 'OwnIconName', 'ReactNode', 'ComponentPropsWithRef', 'Omit', 'Array', 'Boolean', 'String', 'Object']);
/* What a generated file binds each component it imports to, asked as each is placed: `at` its file, `name` what that file
   exports, `mark` what the name starts with there (a function's `render`). Its own name; where the file has that already
   (`taken`: its own component, its types; a global it reads; another file's component of one name in code), the same
   after `Placed` (`PlacedIconButton`, `renderPlacedIconButton`), which COMPONENT keeps off every prop. */
export function importNames(taken = [], mark = '') {
  const has = new Set([...FILE_BOUND, ...taken]), by = new Map();
  return (at, name) => {
    const key = `${at} ${name}`;
    if (!by.has(key)) { let to = name; while (has.has(to)) to = `${mark}Placed${to.slice(mark.length)}`; has.add(to); by.set(key, to); }
    return by.get(key);
  };
}
/* An import's words: its name, and the one it is bound to where that is another. */
export const importSaid = (name, to) => (to === name ? name : `${name} as ${to}`);
const PHP_BOUND = new Set(['restAttrs', 'hostAttrs', 'titleId', '__paragraph']);
const phpName = apart((n) => PHP_BOUND.has(n));
export const PHP = {
  ref: (n) => `$${phpName(n)}`, str: phpStr, php: true, framework: 'kirby',
  own: new Set(['attrs', 'host', 'restAttrs', 'hostAttrs', 'GLOBALS']), bound: PHP_BOUND, args: new Set(['type']),
  // (`attrs` and `host` are what a caller adds; PHP assigns neither `$this` nor `$GLOBALS`,
  // https://www.php.net/manual/en/language.variables.basics.php; `$slot` and `$slots` are Kirby's own,
  // https://getkirby.com/docs/guide/templates/snippets)
  kept: new Set(['attrs', 'host', 'this', 'GLOBALS', 'slot', 'slots']),
};
/* The language a framework's component is written in: Kirby's a PHP snippet, every other a JavaScript module. */
export const langOf = (framework) => (framework === PHP.framework ? PHP : JS);
/* A framework not known: no name of its own is asked for, only what the elements and the DOM keep. */
export const UNSTATED = { framework: null, own: new Set(), kept: new Set() };
/* Whether a snippet or a function can take a prop by this name. */
export const passable = (n, lang) => !lang.kept.has(n) && !(lang.php && !/^[A-Za-z_\x80-\u{10ffff}][\w\x80-\u{10ffff}]*$/u.test(n));
/* A prop's name as the language can hold it: a snippet's data are variables, and none starts with a digit
   (https://www.php.net/manual/en/language.variables.basics.php), so `2ndIcon` is `_2ndIcon` there; JavaScript's is a quoted key. */
export const heldName = (n, lang) => (lang.php && /^[0-9]/.test(n) ? `_${n}` : n);

/* What a prop's name would take from the elements it reaches, from the framework, or from the generated function:
   { name, of, on }, or null (code-standard rule 9). None for a prop that is that very attribute (a button's own disabled,
   an input's placeholder and value). Words are content as a slot is, so a text named Children is React's
   own `children` (https://react.dev/reference/react-dom/components/common#common-props); a field's placeholder is an
   attribute, and is not. An element HTML does not have (a settings' misspelling) takes what every element does. */
export function takenFrom(x, elements, lang = JS) {
  if (lang.own.has(x.name)) return { name: x.name, of: 'the generated function', on: elements[0] };
  if (HANDLERS.has(x.name)) return { name: x.name, of: 'the DOM', on: elements[0] };
  if ((x.native && x.name === 'disabled') || x.input === x.name || (x.type === 'value' && x.name === 'value')) return null;
  for (const el of elements) { const hit = clashOf(x.name, isElement(el) || el.includes('-') ? el : 'div', lang.framework, { content: x.type === 'node' || (x.type === 'string' && !x.input) }); if (hit) return hit; }
  return null;
}

/* The swaps that are one prop in code: Figma keeps one for each size of one part (Icon (16), Icon (20)), code one icon.
   `all`: the component's props in order, { key, name, part, coded }, `part` the part an icon's swap fills, null for any
   other prop; `apart`: whether two of one part each stay their own (to-markup-props.mjs swapsApart). Each group:
   { key, others, name }, `key` the first, which stays, `others` those merged into it, `name` its name in code: without
   the size, unless code named it or another prop has that name. */
export function mergedSwaps(all, apart = () => false) {
  const first = new Map(), others = new Map(), gone = new Set();
  for (const x of all) {
    if (!x.part) continue;
    const f = first.get(x.part);
    if (!f) { first.set(x.part, x); others.set(x, []); } else if (!apart(f.key, x.key)) { others.get(f).push(x.key); gone.add(x.key); }
  }
  const names = new Map(all.filter((x) => !gone.has(x.key)).map((x) => [x.key, x.name]));
  return [...first.values()].filter((x) => others.get(x).length).map((x) => {
    const bare = x.key.replace(/\d+$/, '');
    if (!x.coded && bare && ![...names.values()].includes(bare)) names.set(x.key, bare);
    return { key: x.key, others: others.get(x), name: names.get(x.key) };
  });
}

// a text as a regular expression finds it, letter for letter
export const literalRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
