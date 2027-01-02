// node --test tools/toolkit-check/test-real-clock.mjs — a test that sets a date against the real clock, and one that pins its own.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('./real-clock.mjs', import.meta.url));
const { clockFaults, timed } = await import('./real-clock.mjs');

const TOOL = timed('export function checkBranch(repo, { base, now = Date.now() } = {}) {}\nexport const plain = (x) => x;\n');
const faults = (body) => clockFaults(`import { checkBranch, plain } from './tool.mjs';\nimport test from 'node:test';\n${body}`, (s) => (s === './tool.mjs' ? TOOL : new Map()));

test('a test that leaves out now, or reads the real clock, beside a date literal is counted', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'test-real-clock-'));
  try {
    const put = (f, t) => { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), t); };
    execFileSync('git', ['init', '-q', root]);
    put('tools/claude-hooks/loose-ends.json', fs.readFileSync(new URL('../claude-hooks/loose-ends.json', import.meta.url)));
    put('tools/kit/tool.mjs', 'export function checkBranch(repo, { base, now = Date.now() } = {}) { return now; }\n');
    put('tools/kit/test-tool.mjs', "import test from 'node:test';\nimport { checkBranch } from './tool.mjs';\ntest('a', () => { const until = '2026-12-21T00:00:00Z'; checkBranch('.', { base: 'main' }); });\n");
    put('tools/kit/test-pinned.mjs', "import test from 'node:test';\nimport { checkBranch } from './tool.mjs';\ntest('a', () => { checkBranch('.', { base: 'main', now: Date.parse('2026-12-20T12:00:00Z') }); });\n");
    execFileSync('git', ['-C', root, 'add', '-A']);
    assert.equal(execFileSync(process.execPath, [SCRIPT, '--count', '--root', root], { encoding: 'utf8' }), '1 of 2\n', 'the test that leaves now out is counted, the pinned one not');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
  assert.deepEqual(faults("test('a', () => { const until = '2026-12-21T00:00:00Z'; checkBranch(dir, { base: 'main' }); });").map((f) => f.why), ['./tool.mjs:checkBranch with no now']);
  assert.equal(faults("test('a', () => { checkBranch(dir); ok(Date.now() < Date.parse(until)); });").length, 2);
});
test('a test that pins its own time, or reads the clock with no date beside it, is not', () => {
  assert.equal(faults("test('a', () => { checkBranch(dir, { base: 'main', now: Date.parse('2026-12-20T12:00:00Z') }); });").length, 0);
  assert.equal(faults("test('a', () => { const t0 = Date.now(); plain(1); ok(Date.now() - t0 < 100); });").length, 0);
  assert.equal(faults("test('a', () => { checkBranch(dir, opts); });\ntest('b', () => { const d = '2026-12-21'; });").length, 0);
});
