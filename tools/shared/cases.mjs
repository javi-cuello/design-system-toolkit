/*
 * A test's cases, said and counted: `ok(name, held, got)` prints the case or stops the run, naming what was got where
 * the test hands it; `n` is how many have held. One test is one process, so the count is that test's.
 */
import assert from 'node:assert/strict';

export let n = 0;
export const ok = (name, held, got) => { n++; assert.ok(held, got === undefined ? name : `${name}: ${got}`); console.log('ok', name); };
