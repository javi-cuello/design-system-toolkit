#!/usr/bin/env node
// reading-gate-replay.mjs: the scanner cuts files into the units a move is judged by, lands are land-gap.mjs's
// groups, and on main's own history the replay finds a land where the gate ran though nothing it reaches moved.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { tokens, units, landsAt, replayLand } from './reading-gate-replay.mjs';
import { GAP, groupLands } from '../shared/land-gap.mjs';
import { TOOLKIT } from './offline-figma.mjs';

test('the scanner: comments dropped, a template\'s ${} read as code, a backslash-newline in a template counted', () => {
  const ts = tokens('const a = `x${b}\\\ny`; // c\nfunction f() {}\n');
  assert.ok(!ts.some((t) => t.v.includes('// c')), 'comments are not tokens');
  assert.ok(ts.some((t) => t.t === 'id' && t.v === 'b'), 'the ${} inside a template is code');
  const fn = ts.find((t) => t.v === 'function');
  assert.equal(fn.line, 2, 'the backslash-newline moves the line count, so the next unit starts at column 0 of its own line');
  assert.equal(fn.col, 0);
  const us = units('import x from "y";\nconst a = 1;\nfunction f() { return a; }\nfunction g() {}\n');
  assert.deepEqual(us.map((u) => u.kind), ['import', 'decl', 'def', 'def']);
  assert.deepEqual(us[2].names, ['f']);
  assert.deepEqual(units('function f() { /* c */ return 1; }\n')[0].text, units('function f() {\n  return 1;\n}\n')[0].text,
    'comments and spacing do not make a move');
});

test('groupLands: commits within GAP of the one before are one land, a longer pause starts another', () => {
  const g = groupLands([{ ct: 1000 }, { ct: 1000 + GAP }, { ct: 1000 + 2 * GAP + 1 }, { ct: 5000 }].reverse());
  assert.deepEqual(g.map((l) => l.map((r) => r.ct)), [[1000, 1000 + GAP], [1000 + 2 * GAP + 1], [5000]]);
});

test('landsAt: a scratch repo\'s lands newest first, each with the parent of its first commit, the oldest group dropped', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rgr-'));
  try {
    const g = (env, ...a) => execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', env: { ...process.env, ...env } }).trim();
    g({}, 'init', '-q', '-b', 'main');
    const at = (s, t) => { const d = `@${t} +0000`; g({ GIT_AUTHOR_DATE: d, GIT_COMMITTER_DATE: d, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' }, 'commit', '-q', '--allow-empty', '-m', s); return g({}, 'rev-parse', 'HEAD'); };
    const c0 = at('old', 1000); at('a1', 5000); const c2 = at('a2', 5000 + GAP), c3 = at('b', 9000);
    const ls = landsAt(dir, 'HEAD', 5);
    assert.deepEqual(ls.map((l) => [l.commit, l.base, l.commits]), [[c3, c2, 1], [c2, c0, 2]], 'the oldest group is read only to be dropped');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('replayLand keys a component page as the gate does: a facts block that moved ran it, prose alone did not', () => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'rgr-page-')));
  try {
    const g = (...a) => execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...a], { encoding: 'utf8' }).trim();
    const put = (f, s) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), s); };
    const land = (page) => { put('knowledge/ui/components/box.md', page); g('add', '.'); g('commit', '-qm', 'c'); return g('rev-parse', 'HEAD'); };
    const page = (kind, prose) => `# Box\n${prose}\n\`\`\`kb-facts\n${JSON.stringify({ kind })}\n\`\`\`\n`;
    g('init', '-q', '-b', 'main');
    for (const f of ['eval.mjs', 'from-code.mjs', 'reading-gate.mjs']) put(`tools/component-contract/${f}`, 'export const RUNNER = ``;\n');
    const c0 = land(page('box', '')), c1 = land(page('box', 'A line.\n')), c2 = land(page('moved', 'A line.\n'));
    const at = (commit, base) => { const r = replayLand(dir, { commit, base, subject: '', commits: 1 }); return [r.ran, r.readMoved, r.files]; };
    assert.deepEqual(at(c1, c0), [false, false, []]);
    assert.deepEqual(at(c2, c1), [true, true, ['knowledge/ui/components/box.md']]);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

// main's history is never rewritten: 7b18dc1b moved only eval.mjs code the legs do not reach; a1df7b51 moved reached code
const has = (c) => { try { execFileSync('git', ['-C', TOOLKIT, 'cat-file', '-e', `${c}^{commit}`], { stdio: 'ignore' }); return true; } catch { return false; } };
test('replayLand on main\'s own history: a needless run and a needed one', { skip: !has('7b18dc1b7f') && 'a shallow clone' }, () => {
  const rev = (c) => execFileSync('git', ['-C', TOOLKIT, 'rev-parse', c], { encoding: 'utf8' }).trim();
  const land = (c, base) => ({ commit: rev(c), base: rev(base), subject: '', commits: 1 });
  const needless = replayLand(TOOLKIT, land('7b18dc1b7f', '7b18dc1b7f^'));
  assert.equal(needless.ran, true); assert.equal(needless.readMoved, false);
  assert.deepEqual(needless.files, ['tools/component-contract/eval.mjs']);
  const needed = replayLand(TOOLKIT, land('a1df7b512e', '7b18dc1b7f')); // (a land of four commits)
  assert.equal(needed.ran, true); assert.equal(needed.readMoved, true);
  assert.ok(needed.fns.length > 0, 'a reached function is named');
});
