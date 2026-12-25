// One count of what passed, for the suites split from one: derive.cjs's (test-contract.mjs, test-contract-facts.mjs) and
// to-figma.mjs's, through drawn-offline.mjs.
import assert from 'node:assert/strict';

let n = 0;
export const ok = (name, cond, detail) => { n++; if (!cond && detail !== undefined) console.error(detail); assert.ok(cond, name); console.log('ok', name); };
// what a function given a `say` told it, in order
export const heard = () => { const said = []; return { said, say: (l) => said.push(l) }; };
// what a call that throws says, or '' where it does not throw
export const thrown = (f) => { try { f(); return ''; } catch (e) { return e.message; } };
// an enum prop of two options, a and b, of this Figma name
export const twoOptions = (figma) => ({ type: 'enum', values: ['a', 'b'], default: 'a', figma });
// a switch, and words of one part, each of this Figma name
export const flag = (figma) => ({ type: 'boolean', default: false, figma });
export const words = (figma, value, part) => ({ type: 'string', default: value, figma, sets: [part] });
// a layer at its place in the one that holds it
export const within = (parent, order, e) => ({ ...e, parent, order });
export const passed = () => console.log(`${n}/${n} passed`);
