#!/usr/bin/env node
// tools/shared/gate-base.mjs: whether a branch began before a gate landed, so the gate warns on it instead of refusing.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { predates, checkBase } from './gate-base.mjs';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-base-'));
const g = (...a) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' }).trim();
let n = 0;
const ok = (name, cond) => { n++; assert.ok(cond, name); console.log('ok', name); };
try {
  g('init', '-q');
  fs.writeFileSync(path.join(repo, 'a'), '1'); g('add', 'a'); g('commit', '-q', '-m', 'old main');
  ok('no origin/main to read: never warn-only, the gate refuses', predates(repo, 'tools/x/gate.mjs') === false);
  g('update-ref', 'refs/remotes/origin/main', 'HEAD');
  g('checkout', '-q', '-b', 'old-branch'); fs.writeFileSync(path.join(repo, 'b'), '1'); g('add', 'b'); g('commit', '-q', '-m', 'work');
  ok('a branch whose base lacks the gate predates it', predates(repo, 'tools/x/gate.mjs') === true);
  g('checkout', '-q', '-'); g('checkout', '-q', 'refs/remotes/origin/main');
  fs.mkdirSync(path.join(repo, 'tools/x'), { recursive: true }); fs.writeFileSync(path.join(repo, 'tools/x/gate.mjs'), '');
  g('add', 'tools'); g('commit', '-q', '-m', 'the gate lands'); g('update-ref', 'refs/remotes/origin/main', 'HEAD');
  g('checkout', '-q', '-b', 'new-branch'); fs.writeFileSync(path.join(repo, 'c'), '1'); g('add', 'c'); g('commit', '-q', '-m', 'work');
  ok('a branch begun after it landed does not', predates(repo, 'tools/x/gate.mjs') === false);
  ok('…and the old branch still does, judged by its own tip', predates(repo, 'tools/x/gate.mjs', 'old-branch') === true);

  // checkBase: the base a bin/check run judges from; TOOLKIT_CHECK_BASE is read only at main's own tip (new-branch: its
  // base is the commit the gate landed in, so the value is ignored there)
  const usual = g('merge-base', 'HEAD', 'refs/remotes/origin/main'), tipNow = g('rev-parse', 'HEAD'), first = g('rev-list', '--max-parents=0', 'HEAD');
  ok('unset: the usual base, the merge base with origin/main', checkBase(repo, { given: undefined }).base === usual && checkBase(repo, { given: undefined }).bad === null);
  ok('on a branch an older main commit given is ignored, so a red fixed since cannot be brought back', checkBase(repo, { given: first }).base === usual);
  ok('on a branch its own tip given is ignored, so its reds stay reds', checkBase(repo, { given: tipNow }).base === usual);
  ok('on a branch a value that is not a commit is ignored too: the usual base', checkBase(repo, { given: 'no-such-commit' }).base === usual);
  const cli = (env) => spawnSync(process.execPath, [fileURLToPath(new URL('./gate-base.mjs', import.meta.url)), '--check-base'], { cwd: repo, encoding: 'utf8', env: { ...process.env, ...env } });
  g('checkout', '-q', 'refs/remotes/origin/main');
  ok('at main\'s tip an ancestor given: judged from it (bin/after-main, the last green)', checkBase(repo, { given: first }).base === first);
  const ahead = checkBase(repo, { given: 'new-branch' });
  ok('at main\'s tip a commit no ancestor of it judges nothing', ahead.base === null && /no ancestor/.test(ahead.bad));
  const nope = checkBase(repo, { given: 'no-such-commit' });
  ok('at main\'s tip a value that is not a commit judges nothing: no base, and said', nope.base === null && /not a commit/.test(nope.bad));
  ok('at main\'s tip a value set but empty judges nothing', checkBase(repo, { given: '' }).bad !== null);
  ok('an option given as a value judges nothing', checkBase(repo, { given: '--all' }).bad !== null);
  const self = checkBase(repo, { given: g('rev-parse', 'HEAD') });
  ok('at main\'s tip the tip itself given judges nothing: it would compare the tip with itself', self.base === null && /tip itself/.test(self.bad));
  fs.writeFileSync(path.join(repo, 'a'), 'dirty');
  ok('at main\'s tip with uncommitted files the value is ignored: an older base cannot excuse a red in them', checkBase(repo, { given: first }).base === g('rev-parse', 'HEAD'));
  g('checkout', '-q', '--', 'a');
  const good = cli({ TOOLKIT_CHECK_BASE: first }), badRun = cli({ TOOLKIT_CHECK_BASE: 'no-such-commit' });
  ok('--check-base prints the base, exit 0 (bin/check s_specs)', good.status === 0 && good.stdout.trim() === first);
  ok('--check-base on a value that is not a commit: exit 1, said, so the step fails', badRun.status === 1 && /not a commit/.test(badRun.stdout));
} finally { fs.rmSync(repo, { recursive: true, force: true }); }
console.log(`${n}/${n} passed`);
