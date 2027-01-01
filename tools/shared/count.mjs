/*
 * The one shape of a check's number: the items a script read and which of them are bad, fewer bad being better. How a
 * script's `--count [--root <dir>]` says it and how tools/toolkit-check/principles.mjs reads it (toolkit-standard §D 0).
 *
 *   counting()          → whether --count was asked
 *   countRoot(own)      → the tree to count: --root's, else the caller's own
 *   textIn(root)        → a reader of that tree's files, each by its repo-relative path
 *   sayCount(items)     → prints `<bad> of <all>` as the last line, or with --items the items as JSON; done once a pipe
 *                         has it all, so a caller that calls process.exit awaits it first
 *   readItems(output)   → the items from a script's --items output, or null
 *   tally(items)        → { n: how many are bad, of: how many there are }
 *   keyOf(item)         → what names it in both trees: its id, else its file and what of it
 *   (placesOf(item), inside: the files its faults are in: its `at`'s where it has one, else its file)
 *   whose(item, touched) → why a fault is a stage's, or null (status.mjs)
 *
 * An item is { file, what?, id?, text?, at?, bad }: the repo-relative file it lives in; which of that file's things it is,
 * where there are several; a name of its own, where it may move to another file; a text the file holds while the item
 * is still there; where its faults are, each `<file>` or `<file>:<line> …`, where `file` only stands in for them, and
 * `[]` where they are in no one file; and how many faults it has (0: none). A
 * stage's exit lets a fault go, or holds it, by the files its faults are in (status.mjs), so a counter whose `file`
 * stands in says `at`, or has its faults held. Items, never totals, are compared between two trees, so an item
 * that left with its file is told from one no longer counted.
 */
import fs from 'node:fs';
import path from 'node:path';

export const counting = (argv = process.argv) => argv.includes('--count');
export function countRoot(own, argv = process.argv) {
  const at = argv.indexOf('--root');
  if (at >= 0 && !argv[at + 1]) throw new Error('--root names no folder');
  return path.resolve(at < 0 ? own : argv[at + 1]);
}
export const textIn = (root) => (file) => fs.readFileSync(path.join(root, file), 'utf8');
export const keyOf = (i) => i.id || i.file + (i.what ? ` · ${i.what}` : '');
const placesOf = (i) => (i.at ? i.at.map((x) => x.replace(/:\d+(?: .*)?$/, '')) : [i.file]);
// whose(item, touched): why a fault is the stage's (in a file one of its commits changed, in no one file, or an item not
// found: whose it is cannot be told, so held), or null when it is in none of those files and so is let go (status.mjs).
export const whose = (item, touched) => {
  if (!item) return 'its counter does not list it, so whose it is cannot be told';
  const at = placesOf(item), f = touched.find((x) => at.includes(x));
  return !at.length ? 'its counter places it in no one file, so whose it is cannot be told' : f ? `in ${f}, which a commit on its "Its commits" line changed` : null;
};
export const tally = (items) => ({ n: items.filter((i) => i.bad).length, of: items.length });
function wrongItem(items) {
  const seen = new Set();
  for (const i of Array.isArray(items) ? items : [items]) {
    if (!i || typeof i.file !== 'string' || !i.file || path.isAbsolute(i.file) || !Number.isInteger(i.bad) || i.bad < 0 || (i.at !== undefined && !(Array.isArray(i.at) && i.at.every((x) => typeof x === 'string' && x && !path.isAbsolute(x))))) return `not an item: ${JSON.stringify(i)}`;
    if (seen.has(keyOf(i))) return `counted twice: ${keyOf(i)}`;
    seen.add(keyOf(i));
  }
  return Array.isArray(items) ? '' : 'not a list';
}
export function sayCount(items, argv = process.argv) {
  const wrong = wrongItem(items);
  if (wrong) throw new Error(wrong);
  const { n, of } = tally(items);
  return new Promise((done) => { process.stdout.write(`${argv.includes('--items') ? JSON.stringify(items) : `${n} of ${of}`}\n`, done); });
}
export function readItems(output) {
  try { const items = JSON.parse(String(output).trim().split('\n').at(-1)); return wrongItem(items) ? null : items; } catch { return null; }
}
