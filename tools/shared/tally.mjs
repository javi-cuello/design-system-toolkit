/*
 * A test file's cases, counted: `ok(name, cond, out)` fails naming the case, with what the run said, or prints it passed;
 * `count()` is how many ran.
 */
import assert from 'node:assert/strict';

export const tally = () => {
  let n = 0;
  return { ok: (name, cond, out = '') => { n++; assert.ok(cond, `${name}\n${out}`); console.log('ok', name); }, count: () => n };
};
