/*
 * A component prop's name as the HTML attribute its value is written in: the
 * one rule to-code styles by (`namer().attr`), to-markup writes, and parity's
 * `-attr` check reads (adapt.mjs). Two rules once did this: to-code split
 * camelCase and prefixed `data-`, parity only kebab-cased, so parity checked an
 * attribute the generated CSS never reads (toolkit review, 2026-10-31).
 *
 *   attrWords('showIcon') → 'show-icon'   attrWords('Show icon') → 'show-icon'
 *   propAttr('size', { kind: 'class' })   → 'data-size'
 *   propAttr('tone', { kind: 'element' }) → 'tone'   ('size' → 'data-size': an HTML attribute's name)
 *   propAttr('size', null)                → 'size'   (markup written by hand: the words, a project's `rename` for the rest)
 *
 * A name is a Figma property's or a contract key's: a contract key is the
 * Figma name camelCased, and both give the same words.
 */
import { isAttribute } from './web-names.mjs';

// a prop is never spelt on a custom element as an attribute HTML has on any element (code-standard rules 9 and 10): the
// names are web-names.mjs's, from the published list; and every ARIA attribute (aria-*: https://w3c.github.io/aria/#state_prop_def), which a prop spelt so would set or
// collide with (a component's own aria-label beside a prop Aria label). An event handler content attribute is `on` and
// an event's name in one word (https://html.spec.whatwg.org/multipage/webappapis.html#event-handler-content-attributes):
// a prop's words are hyphenated wherever its name has two (onClick is on-click), so only a one-word name could be one,
// and `on` begins words that are none (one, online, only): such a name is said by no rule here
const OWNED = /^aria-./;
// a name JavaScript can bind, in any script (https://tc39.es/ecma262/#prod-IdentifierName); any other is a quoted key
export const IDENT = /^[\p{ID_Start}$_][\p{ID_Continue}$\u200c\u200d]*$/u;
// a prop key code can use as an argument's name: an identifier, or one but for the digit it starts with, which an object
// holds quoted (a key that fails it is no argument, to-markup's unusable-name gap, and no rule of to-code's is written for it)
export const USABLE = /^[\p{ID_Continue}$\u200c\u200d]+$/u;
// a name's words, hyphenated: camelCase split, then anything not a letter (with its marks) or digit, of any script, one hyphen
export const attrWords = (name) => String(name).replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, '$1-$2').trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '');

/* The attribute, by the project's `styles.naming` where to-code writes its sheets: a class-named component's props
   are `data-` attributes, a custom element's its own unless the name is taken or starts with a digit, which no
   selector's can ([2nd-icon]: https://drafts.csswg.org/css-syntax-3/#ident-token-diagram). With no naming (markup written by
   hand, which no generated sheet reads) the words alone. */
export function propAttr(name, naming) {
  const w = attrWords(name);
  if (!naming) return w;
  return naming.kind === 'element' && !isAttribute(w) && !OWNED.test(w) && !/^\p{N}/u.test(w) ? w : `data-${w}`;
}
