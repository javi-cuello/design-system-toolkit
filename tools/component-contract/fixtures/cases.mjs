// One count of what passed, for the suites split from one: derive.cjs's (test-contract.mjs, test-contract-facts.mjs) and
// to-figma.mjs's, through drawn-offline.mjs.
import assert from 'node:assert/strict';

let n = 0;
export const ok = (name, cond, detail) => { n++; if (!cond && detail !== undefined) console.error(detail); assert.ok(cond, name); console.log('ok', name); };
export const passed = () => console.log(`${n}/${n} passed`);
