/*
 * The one shape of a check's number: the items a script read and which of them are bad, fewer bad being better. How a
 * script's `--count [--root <dir>]` says it and how tools/toolkit-check/principles.mjs reads it (toolkit-standard §D 0).
 *
 *   counting()          → whether --count was asked
 *   countRoot(own)      → the tree to count: --root's, else the caller's own
 *   sayCount(items)     → prints `<bad> of <all>` as the last line, or with --items the items as JSON
 *   readItems(output)   → the items from a script's --items output, or null
 *   tally(items)        → { n: how many are bad, of: how many there are }
 *   keyOf(item)         → what names it in both trees: its id, else its file and what of it
 *
 * An item is { file, what?, id?, text?, bad }: the repo-relative file it lives in; which of that file's things it is,
 * where there are several; a name of its own, where it may move to another file; a text the file holds while the item
 * is still there; and how many faults it has (0: none). Items, never totals, are compared between two trees, so an item
 * that left with its file is told from one no longer counted.
 */
import path from 'node:path';

export const counting = (argv = process.argv) => argv.includes('--count');
// Each write of a count is done before the next line runs. A full pipe otherwise keeps the rest in the program: a number
// written past it came out ahead of its list, and a caller that exits loses what is kept. Set before the first write, as
// node itself does on Windows; a file and a terminal have no such call and need none.
if (counting()) process.stdout._handle?.setBlocking?.(true);
export function countRoot(own, argv = process.argv) {
  const at = argv.indexOf('--root');
  if (at >= 0 && !argv[at + 1]) throw new Error('--root names no folder');
  return path.resolve(at < 0 ? own : argv[at + 1]);
}
export const keyOf = (i) => i.id || i.file + (i.what ? ` · ${i.what}` : '');
export const tally = (items) => ({ n: items.filter((i) => i.bad).length, of: items.length });
function wrongItem(items) {
  const seen = new Set();
  for (const i of Array.isArray(items) ? items : [items]) {
    if (!i || typeof i.file !== 'string' || !i.file || path.isAbsolute(i.file) || !Number.isInteger(i.bad) || i.bad < 0) return `not an item: ${JSON.stringify(i)}`;
    if (seen.has(keyOf(i))) return `counted twice: ${keyOf(i)}`;
    seen.add(keyOf(i));
  }
  return Array.isArray(items) ? '' : 'not a list';
}
export function sayCount(items, argv = process.argv) {
  const wrong = wrongItem(items);
  if (wrong) throw new Error(wrong);
  const { n, of } = tally(items);
  console.log(argv.includes('--items') ? JSON.stringify(items) : `${n} of ${of}`);
}
export function readItems(output) {
  try { const items = JSON.parse(String(output).trim().split('\n').at(-1)); return wrongItem(items) ? null : items; } catch { return null; }
}
