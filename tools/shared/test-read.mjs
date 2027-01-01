#!/usr/bin/env node
// tools/shared/read.mjs: the one reader bin/ship runs on this Mac before it asks the door (plan wow, W1.8)
import assert from 'node:assert/strict';
import test from 'node:test';
import { changedLines, scopeOf, lookOf } from './read.mjs';

const DIFF = `diff --git a/tools/a.mjs b/tools/a.mjs
index 1..2 100644
--- a/tools/a.mjs
+++ b/tools/a.mjs
@@ -10,3 +10,4 @@ export function a() {
   keep();
-  old();
+  one();
+  two();
   tail();
diff --git a/README.md b/README.md
new file mode 100644
--- /dev/null
+++ b/README.md
@@ -0,0 +1,2 @@
+# Title
+A line.
`;
const changed = changedLines(DIFF);
assert.deepEqual([...changed['tools/a.mjs']], [11, 12], "the piece's lines: those it added, on the new side, numbered there");
assert.deepEqual([...changed['README.md']], [1, 2], 'a new file: every line');
assert.equal(scopeOf({ file: 'tools/a.mjs', line: 12 }, changed), 'within', 'a find on a line the piece wrote is within its mark');
assert.equal(scopeOf({ file: 'tools/a.mjs', line: 10 }, changed), 'beyond', 'a line it kept is beyond it');
assert.equal(scopeOf({ file: 'tools/b.mjs', line: 1 }, changed), 'beyond', 'and so is a file it never touched');
console.log('ok the mark');

const within = { file: 'tools/a.mjs', line: 11, input: 'x', got: 'y', expected: 'z', why: 'w' };
const beyond = { file: 'tools/b.mjs', line: 3, input: 'x', got: 'y', expected: 'z', why: 'v' };
assert.deepEqual(lookOf({ faults: [], changed }), { end: 'pass', returned: [], reports: [] }, 'nothing found: it goes to the door');
assert.deepEqual(lookOf({ faults: [within, beyond], changed }), { end: 'return', returned: [within], reports: [beyond] }, 'a find within: returned once; one beyond: a report, never a refusal');
assert.deepEqual(lookOf({ faults: [beyond], changed }), { end: 'pass', returned: [], reports: [beyond] }, 'only beyond: it goes, and the find is reported');
test('the one look at the fix: a find still there refuses the piece', () => {
  assert.deepEqual(lookOf({ prior: [within], faults: [], changed }), { end: 'pass', returned: [], reports: [] }, 'the look at the fix: mended, it goes');
  assert.deepEqual(lookOf({ prior: [within], faults: [within], changed }), { end: 'refuse', returned: [within], reports: [] }, 'still there at the one look: refused for good, cut it smaller');
  console.log('ok the look');
});

import { nextRead, reportArgs } from './read.mjs';
assert.deepEqual(nextRead(null, 'a1'), { act: 'read' }, 'a piece never read is read');
assert.deepEqual(nextRead({ head: 'a1', returned: [within] }, 'b2'), { act: 'look', prior: [within] }, 'a new head after finds: the one look at the fix, with them');
assert.equal(nextRead({ head: 'a1', returned: [within] }, 'a1').act, 'refuse', 'the same head again: refused with no read');
assert.equal(nextRead({ head: 'a1', returned: [within], refused: true }, 'c3').act, 'refuse', 'refused once at its look: never read again under that name');
assert.deepEqual(reportArgs(beyond, 'w18').slice(0, 3), ['open', '--where', 'tools/b.mjs:3'], 'a find beyond is a report at its file and line');
console.log('ok the record');

// the review of 2026-12-31
{ const d = changedLines('diff --git a/a b.md b/a b.md\n--- a/a b.md\t\n+++ b/a b.md\t\n@@ -1,0 +2,1 @@\n+++ i;\ndiff --git a/t.mjs b/t.mjs\n--- a/t.mjs\n+++ b/t.mjs\n@@ -5,1 +4,0 @@\n-assert(x);\ndiff --git a/old.test.mjs b/old.test.mjs\ndeleted file mode 100644\n--- a/old.test.mjs\n+++ /dev/null\n@@ -1,2 +0,0 @@\n-a\n-b\n');
  assert.deepEqual([...d['a b.md']], [2], 'a path with a space loses git\'s tab, and an added "++ i;" is a line, not a file');
  assert.equal(scopeOf({ file: 't.mjs', line: 5 }, d), 'within', 'a line taken away (a test\'s assert) is the piece\'s own');
  assert.equal(scopeOf({ file: 'old.test.mjs', line: 1 }, d), 'within', 'and so is a file it deleted');
  assert.equal(scopeOf({ file: 'piece/a b.md', line: 2 }, d), 'within', 'a find named under piece/ is read as the tree\'s');
  assert.ok(reportArgs(beyond, 'w18').includes('--impact') && !reportArgs(beyond, 'w18').includes('--new'), 'a report gives its impact, and is never filed twice'); }
assert.deepEqual(changedLines('diff --git a/q.sql b/q.sql\n--- a/q.sql\n+++ b/q.sql\n@@ -1 +1 @@\n--- x\n+++ y\n@@ -5 +4,0 @@\n-z\n'), { 'q.sql': new Set([1, 4, 5]) }, 'a line `--- x` then `+++ y` inside a hunk is content: no header starts a new file');
assert.equal(scopeOf({ file: '/private/var/x/read-ab12/piece/a b.md', line: 2 }, changedLines('--- a/a b.md\n+++ b/a b.md\n@@ -1,0 +2,1 @@\n+x\n')), 'within', 'a find named by its whole path is read as the tree\'s');
{ // a find on a line a settled report names reopens it; one open there is joined; elsewhere on the file, a new report (337b35fa)
  const { filedAt } = await import('./read.mjs'), at = (l, w) => (filedAt ? filedAt(l, w) : 'no filedAt');
  const { lines } = await import('../claude-hooks/reports.mjs'), near = [{ id: '1a2b3c4d', tool: 'tools/shared', where: 'tools/b.mjs:3', impact: 'wrong', reporters: ['p'], opened: Date.now(), status: 'settled' }, { id: '5e6f7a8b', tool: 'tools/shared', where: 'tools/b.mjs:30', impact: 'minor', reporters: ['p'], opened: Date.now(), held: 'x · y', status: 'open' }];
  // (the listing as bin/report's exit 3 writes it, from its own lines(): a change to that format reaches this case)
  const listed = `bin/report: reports already sit on this tool and file; say which:\n${lines(near).map((l, i) => `  ${l} · ${near[i].status}`).join('\n')}\n  the same gap: bin/report open … --same <id>`;
  assert.deepEqual(at(listed, 'tools/b.mjs:3'), { id: '1a2b3c4d', status: 'settled' }, 'a settled report on the same line is found, to be reopened');
  assert.deepEqual(at(listed, 'tools/b.mjs:30'), { id: '5e6f7a8b', status: 'open' }, 'an open one on the line is found whole, its held text aside');
  assert.equal(at(listed, 'tools/b.mjs:4'), null, 'no report on the line: a new one');
}
{ // a file renamed unchanged is the piece's, so a find on it is within (report cdc2936b)
  const { DIFF: READ } = await import('./read.mjs'), { execFileSync } = await import('node:child_process'), fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'read-rename-')), git = (...a) => execFileSync('git', ['-C', d, '-c', 'user.name=t', '-c', 'user.email=t@localhost', '-c', 'diff.renames=true', '-c', 'diff.noprefix=true', ...a], { encoding: 'utf8' });
  try {
    git('init', '-q'); fs.mkdirSync(path.join(d, 'b')); fs.writeFileSync(path.join(d, 'b/test-a.mjs'), 'one\ntwo\n'); git('add', '-A'); git('commit', '-qm', 'base');
    git('mv', 'b/test-a.mjs', 'b/test-b.mjs'); git('commit', '-qm', 'renamed');
    const c = changedLines(git(...(READ || ['diff', '--text', '--no-ext-diff', '--no-textconv', '--no-color']), '-U0', 'HEAD~1', 'HEAD')); // (the form before DIFF, for the red run)
    assert.equal(scopeOf({ file: 'b/test-b.mjs', line: 2 }, c), 'within', "a renamed file's lines are the piece's, even where the repo diffs renames or drops prefixes (a folder named b/ then reads as one)");
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
}
console.log('ok the review');
