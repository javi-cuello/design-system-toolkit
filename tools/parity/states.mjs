/*
 * tools/parity/states.mjs — the state a variant is held in while it is measured, as the browser forces it: a
 * pseudo-class of CSS's, never a word of the design's read by its spelling (toolkit-standard §D 15).
 *
 *   pseudoOf(word, settings) → the pseudo-class, bare (`focus-visible`); the word itself where nothing says it
 *   isPseudo(word)                      whether CSS has it (css-values.json, mdn-data's list), one that takes no argument
 *   heldOn(selector, rendered)          what forceState holds for one rendered state (`within`: its page's part)
 *   isFocus(word)                       whether it is one of the pseudo-classes of focus
 */
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { slug } = require('../snapshot/spec.cjs');

const PSEUDO = new Set(require('../component-contract/css-values.json').selectors.filter((s) => /^:[^:()]+$/.test(s)).map((s) => s.slice(1)));
const bareOf = (word) => String(word ?? '').replace(/^:/, '');
export const isPseudo = (word) => PSEUDO.has(bareOf(word));
export const isFocus = (word) => isPseudo(word) && /^focus(-|$)/.test(bareOf(word));

/* The target cdp.mjs forceState takes for a state a mapping renders ({ pseudo, plain }): `plain` is the focus a pointer
   gives, of a component that draws keyboard focus apart (fold-states.mjs plainFocus). Every caller asks this one. */
export const heldOn = (selector, { pseudo, plain }, within) => ({ selector, pseudo, ...(plain && { plain: true }), ...(within && { within }) });

/* What a mapping writes is CSS's name, with its colon or without, or the design's own word for the state, which the
   component's settings answer (`pseudoClasses`, its rulings applied where its contract has the value: projects.cjs
   librarySettingsFor, which reads the contract; to-code reads the same). A word neither says is returned as it is, which adapt.mjs says is unresolved. */
export function pseudoOf(word, settings) {
  const bare = bareOf(word);
  if (isPseudo(bare)) return bare;
  const said = Object.entries((settings || {}).pseudoClasses || {}).find(([k]) => slug(k) === slug(word));
  return said ? said[1].replace(/^:/, '') : word;
}
