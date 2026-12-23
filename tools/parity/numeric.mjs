/*
 * tools/parity/numeric.mjs — which props of the differ's table (schema.mjs PROPS) are a number: part of the
 * design-to-code parity engine (README.md here).
 *
 * The props whose assertion is a number — a length, a hugged length, a
 * position, a ratio, a font size, a stroke's width — so a waiver on one must
 * say how far it excuses (`within`): an open waiver on a number absorbed a 3.5px
 * difference and would absorb 30 (waivers.mjs `checkWaiver`).
 *
 * A CSS property is one where every type it takes (css-values.json) is a measure and one is a length or a percentage.
 * Apart from schema.mjs because the contract editor's page loads that one, and is not served css-values.json.
 */
import CSS from '../component-contract/css-values.json' with { type: 'json' };
import { PROPS } from './schema.mjs';

const MEASURES = ['<length>', '<percentage>', '<number>', '<angle>'];
const measured = (prop) => {
  const types = (CSS.properties[prop] || CSS.experimental[prop] || []).filter((v) => v.startsWith('<'));
  return types.every((t) => MEASURES.includes(t)) && types.some((t) => t === '<length>' || t === '<percentage>');
};

export const NUMERIC = new Set([
  // a radius is bounded by its largest per-corner difference, a turn in
  // degrees (KINDS radius.off, rotation.off): left out until 2 Oct, a waiver
  // on either excused 8px against 999px, or any turn, forever
  ...[...PROPS].filter(measured), 'rotate',
  // the probe's own questions that answer with a number
  '-ring-width', '-ring-offset', '-ring-radius', '-inner-ring-width', '-x', '-y', '-paragraph-gap', '-item-gap', '-scale',
]);
