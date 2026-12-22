/*
 * The one shape of a check's number, `<n> of <m>`, fewer being better: how a script's `--count [--root <dir>]` says it
 * and how tools/toolkit-check/principles.mjs reads it (toolkit-standard §D 0).
 *
 *   counting()          → whether --count was asked
 *   countRoot(own)      → the tree to count: --root's, else the caller's own
 *   sayCount(n, of)     → prints it as the last line; refuses what is not a count
 *   readCount(output)   → { n, of } from a script's output, or null
 */
import path from 'node:path';

export const counting = (argv = process.argv) => argv.includes('--count');
export function countRoot(own, argv = process.argv) {
  const at = argv.indexOf('--root');
  if (at >= 0 && !argv[at + 1]) throw new Error('--root names no folder');
  return path.resolve(at < 0 ? own : argv[at + 1]);
}
export function sayCount(n, of) {
  if (![n, of].every((x) => Number.isInteger(x) && x >= 0)) throw new Error(`not a count: ${n} of ${of}`);
  console.log(`${n} of ${of}`);
}
export function readCount(output) {
  const m = String(output).trim().split('\n').at(-1).match(/^(\d+) of (\d+)$/);
  return m && { n: +m[1], of: +m[2] };
}
