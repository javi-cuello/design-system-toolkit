#!/usr/bin/env node
// node tools/toolkit-check/test-conflict-markers.mjs — no tracked file holds a merge's conflict markers. A merge
// committed cases.md with A145 and A146 still between <<<<<<< and >>>>>>> (6bc9fd71e, found 2026-12-05), and every
// check stayed green over it.
import assert from 'node:assert/strict';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
// an opening or closing marker at a line's start; the ======= between them alone is a Markdown underline too
export const MARKER = /^(<<<<<<<|>>>>>>>)( |$)/;
export const markers = (text) => text.split('\n').flatMap((l, i) => (MARKER.test(l) ? [i + 1] : []));

assert.deepEqual(markers('a\n<<<<<<< HEAD\nx\n=======\ny\n>>>>>>> 42d2503 (msg)\n'), [2, 6], 'both markers found');
assert.deepEqual(markers('Title\n=======\n> <<<<<<< quoted\n'), [], 'an underline and a quoted marker are not markers');

let hits = '';
try {
  hits = execFileSync('git', ['-C', REPO, 'grep', '-nI', '-E', '^(<<<<<<<|>>>>>>>)( |$)'], { encoding: 'utf8' });
} catch (e) {
  if (e.status !== 1) throw e; // 1: no match
}
assert.equal(hits.trim(), '', 'conflict markers committed:\n' + hits);
console.log('test-conflict-markers: 3 passed');
