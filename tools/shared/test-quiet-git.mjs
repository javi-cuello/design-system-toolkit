// Why a git call failed, in git's own words and never its advice (quiet-git.cjs whyOf), for each that says it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { wipOf } from './machines.mjs';

const require = createRequire(import.meta.url), { quietGit, whyOf } = require('./quiet-git.cjs'), { onOrigin } = require('./green-tags.cjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'test-quiet-git-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

test('an ssh that cannot reach its host is the reason, not the advice git ends on', () => {
  const repo = path.join(tmp, 'acme-web'), ssh = path.join(tmp, 'ssh');
  fs.writeFileSync(ssh, '#!/bin/sh\necho "ssh: Could not resolve the host" >&2\nexit 255\n', { mode: 0o755 });
  execFileSync('git', ['init', '-q', repo]); execFileSync('git', ['-C', repo, 'remote', 'add', 'origin', 'ssh://git@somewhere.invalid/acme.git']);
  const env = { ...process.env, GIT_SSH_COMMAND: ssh }, WHY = 'ssh: Could not resolve the host; fatal: Could not read from remote repository.';
  assert.equal(quietGit(repo, ['ls-remote', 'origin'], { env }).why, WHY);
  const was = process.env.GIT_SSH_COMMAND; process.env.GIT_SSH_COMMAND = ssh;
  try {
    assert.equal(wipOf(repo).unread, WHY, 'the other machines\' branches');
    assert.equal(onOrigin(repo, 'green/', { scratch: () => path.join(tmp, 'scratch') }).unread, WHY, 'the green tags');
  } finally { if (was === undefined) delete process.env.GIT_SSH_COMMAND; else process.env.GIT_SSH_COMMAND = was; }
});

test('each ref a push is refused for is said, whatever git says after it', () => {
  // (the form of git-push's output for a refused ref: git-scm.com/docs/git-push, OUTPUT)
  const stderr = 'To ../origin.git\n ! [rejected]        main -> main (fetch first)\n ! [remote rejected] tag -> tag (hook declined)\nerror: failed to push some refs to \'../origin.git\'\nhint: Updates were rejected because the remote contains work that you do not\nhint: have locally.\n';
  assert.equal(whyOf({ status: 1, stderr }), '! [rejected] main -> main (fetch first); ! [remote rejected] tag -> tag (hook declined)');
});

test('with no error line its last line is the reason, with none its exit, and one past its time says so', () => {
  assert.equal(whyOf({ status: 1, stderr: 'one\n\ntwo\n' }), 'two');
  assert.equal(whyOf({ status: 3, stderr: '' }), 'git exited 3');
  assert.equal(whyOf({ status: 128, stderr: 'fatal: not a repo\n' }), 'fatal: not a repo');
  assert.equal(whyOf({ over: true, status: null, stderr: 'fatal: x' }, 20000), 'timed out after 20 s');
});
