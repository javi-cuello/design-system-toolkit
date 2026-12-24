#!/usr/bin/env node
// land.mjs's queue, end to end on the bench test-land.mjs uses: which branch waits for which commit, which is told that
// another touches its files, and what a branch withdrawn, or a red end, leaves of the queue.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { landBench } from './land-bench.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-land-order-')));
process.env.TOOLKIT_LOCK_DIR = path.join(tmp, 'lock'); // set here, not in the bench: bin/check reads from a suite whose lock it takes
const { trainCalled, calledTo, land, queued, remote, main, git, runs, wt, remoteHas, quiet } = await landBench(tmp);

// (af) a branch queued --after a commit not on origin/main stays out of every batch not carrying it, its run given up with it still
// queued, and rides, after it, in the batch that carries that commit (report 3352f258)
{ const add = (dir, file, msg) => { fs.writeFileSync(path.join(dir, file), `${file}\n`); git(dir, 'add', file); git(dir, 'commit', '-qm', msg); };
  const Z = wt('af-z'), W = wt('af-w'), G = wt('af-g');
  add(Z, 'z-after.txt', 'z: waits for the gate');
  let o = await quiet(() => land(Z, undefined, { after: 'af gate commit' }));
  assert.equal(o.code, 1, o.out);
  assert.match(o.out, /held back until af gate commit/, o.out);
  assert.ok(queued(main).some((q) => q.branch === 'worktree-af-z' && q.after === 'af gate commit'), 'Z stays queued with its after');
  assert.equal(trainCalled('stop worktree-af-z'), 0, 'held back, it stops no measure');
  add(W, 'w-after.txt', 'w: lands alone');
  o = await quiet(() => land(W)); assert.equal(o.code, 0, o.out);
  assert.throws(() => remoteHas('z-after.txt'), 'Z is not landed with W: its commit is not on main');
  add(G, 'g-after.txt', 'af gate commit');
  o = await quiet(() => land(G)); assert.equal(o.code, 0, o.out);
  assert.equal(remoteHas('z-after.txt'), 'z-after.txt', 'Z rides in the batch that carries its commit, its own run gone');
  assert.equal(trainCalled('stop worktree-af-z'), 1, 'and stops the measures then');
  assert.match(o.out, /worktree-af-z: rides with worktree-af-g, which carries af gate commit/, o.out);
  assert.doesNotMatch(o.out, /hold is dropped/, o.out);
  assert.ok(!queued(main).some((q) => q.branch === 'worktree-af-z'), 'Z is off the queue');
  // by sha: a commit a land replayed (a new sha on main) meets it by its content
  const S = wt('af-s'), Y = wt('af-y'), X = wt('af-x');
  add(S, 's-after.txt', 's: the commit waited on'); const sSha = git(S, 'rev-parse', 'HEAD');
  add(Y, 'y-after.txt', 'y: waits on a sha');
  o = await quiet(() => land(Y, undefined, { after: sSha.slice(0, 10) })); assert.equal(o.code, 1, o.out);
  o = await quiet(() => land(S)); assert.equal(o.code, 0, o.out);
  assert.ok(!git(remote, 'log', '--format=%H', 'main').split('\n').includes(sSha), 'the land replayed S: a new sha on main');
  assert.equal(remoteHas('y-after.txt'), 'y-after.txt', 'Y lands once S is on main by content, under another sha');
  // a sha met when asked is said and dropped: the branch lands at once
  add(X, 'x-after.txt', 'x: after a commit already there');
  o = await quiet(() => land(X, undefined, { after: sSha })); assert.equal(o.code, 0, o.out);
  assert.match(o.out, /on origin\/main already/, o.out);
  // a subject an older commit on main already starts with keeps the hold: only a commit made since it was queued meets it
  const V = wt('af-v'); add(V, 'v-after.txt', 'v: after a subject seen before');
  o = await quiet(() => land(V, undefined, { after: 'af gate commit' })); assert.equal(o.code, 1, o.out);
  assert.throws(() => remoteHas('v-after.txt'), 'V is held: the old commit of that subject does not meet it');
  // a red carrier with a rider: the split checks the carrier alone and refuses it; the rider stays held, never looped on
  const R = wt('af-r'), C = wt('af-c');
  add(R, 'r-after.txt', 'r: waits on a red gate');
  o = await quiet(() => land(R, undefined, { after: 'af red gate' })); assert.equal(o.code, 1, o.out);
  fs.writeFileSync(path.join(C, 'c-after.txt'), 'BAD STEP=s_suite:tools/af/test-af.mjs STEPRED=s_suite:tools/af/test-af.mjs\n'); git(C, 'add', 'c-after.txt'); git(C, 'commit', '-qm', 'af red gate');
  const before = runs();
  o = await quiet(() => land(C)); assert.equal(o.code, 1, o.out);
  assert.ok(runs() - before <= 3, `a bounded number of full checks, not a loop: ${runs() - before}`);
  assert.throws(() => remoteHas('r-after.txt'), 'the rider never lands without its carrier');
  assert.ok(queued(main).some((q) => q.branch === 'worktree-af-r' && q.after === 'af red gate'), 'the rider stays held');
  // a hex string no commit answers to is refused, never waited on as a subject
  o = await quiet(() => land(V, undefined, { after: 'deadbeef12' })); assert.equal(o.code, 2, o.out);
  assert.match(o.out, /no commit deadbeef12 here/, o.out); }

// (ov) a branch queued while another queued one touches the same file is told which, and how to order the two
// (report c75df6a7)
{ const P = wt('ov-p'), Q = wt('ov-q');
  fs.writeFileSync(path.join(P, 'ov.txt'), 'p\n'); git(P, 'add', 'ov.txt'); git(P, 'commit', '-qm', 'ov p');
  let o = await quiet(() => land(P, undefined, { after: 'ov never' })); assert.equal(o.code, 1, o.out);
  fs.writeFileSync(path.join(Q, 'ov.txt'), 'q\n'); git(Q, 'add', 'ov.txt'); git(Q, 'commit', '-qm', 'ov q');
  fs.writeFileSync(path.join(Q, 'ov2.txt'), 'q\n'); git(Q, 'add', 'ov2.txt'); git(Q, 'commit', '-qm', 'ov q2');
  o = await quiet(() => land(Q, undefined, { after: 'ov never' })); assert.equal(o.code, 1, o.out);
  assert.match(o.out, /worktree-ov-p, queued too, also touches ov\.txt: where the two conflict, the one replayed second is dropped to rebase$/m, o.out);
  // a branch stacked on another shares its commits: those are no overlap
  const S2 = wt('ov-s'); git(S2, 'reset', '-q', '--hard', git(P, 'rev-parse', 'HEAD')); fs.writeFileSync(path.join(S2, 'ov3.txt'), 's\n'); git(S2, 'add', 'ov3.txt'); git(S2, 'commit', '-qm', 'ov s');
  const os2 = await quiet(() => land(S2, undefined, { after: 'ov never' }));
  assert.doesNotMatch(os2.out, /worktree-ov-p.*touches/, os2.out);
  assert.match(os2.out, /worktree-ov-q, queued too, also touches ov\.txt/, os2.out);
  // overlaps() itself: against a branch not held, the line says how to land after it
  const T = wt('ov-t'); fs.writeFileSync(path.join(T, 'ov3.txt'), 't\n'); git(T, 'add', 'ov3.txt'); git(T, 'commit', '-qm', 'ov t');
  const { overlaps } = await import('./land.mjs');
  const said = overlaps(main, { branch: 'worktree-ov-t', sha: git(T, 'rev-parse', 'HEAD') }, [{ branch: 'worktree-ov-s', sha: git(S2, 'rev-parse', 'HEAD') }]);
  assert.ok(said.length === 1 && /to land after it, bin\/land --after [0-9a-f]{10}$/.test(said[0]) && /ov3\.txt/.test(said[0]), JSON.stringify(said));
  assert.doesNotMatch(o.out, /ov2\.txt/, o.out);
  // a queued branch already in the one queued now as other commits (amended, rebased: a stopped land's entry left
  // behind) is said, with how to withdraw it; one stacked on it, sharing its commits, is not (report 283f1542)
  assert.doesNotMatch(os2.out, /worktree-ov-p, queued too, is already in/, os2.out);
  const A2 = wt('ov-a'); git(A2, 'reset', '-q', '--hard', 'origin/main');
  fs.writeFileSync(path.join(A2, 'ov.txt'), 'p\n'); git(A2, 'add', 'ov.txt'); git(A2, 'commit', '-qm', 'ov p, amended');
  fs.writeFileSync(path.join(A2, 'ov4.txt'), 'a\n'); git(A2, 'add', 'ov4.txt'); git(A2, 'commit', '-qm', 'ov a');
  const oa = overlaps(main, { branch: 'worktree-ov-a', sha: git(A2, 'rev-parse', 'HEAD') }, [{ branch: 'worktree-ov-p', sha: git(P, 'rev-parse', 'HEAD') }]);
  assert.ok(oa.length === 1 && /^worktree-ov-p, queued too, is already in worktree-ov-a as other commits: .*bin\/land --withdraw worktree-ov-p$/.test(oa[0]), JSON.stringify(oa));
  // and withdrawn, it is off the queue, unlanded, its outcome kept for a run still waiting on it; the flag reads anywhere
  const { withdraw } = await import('./land.mjs');
  const pSha = git(P, 'rev-parse', 'HEAD');
  let w = spawnSync(process.execPath, [path.join(HERE, 'land.mjs'), 'worktree-ov-p', '--withdraw'], { cwd: P, encoding: 'utf8' });
  assert.equal(w.status, 0, w.stdout + w.stderr);
  assert.match(w.stdout, /worktree-ov-p withdrawn from the queue/, w.stdout);
  assert.ok(!queued(main).some((q) => q.branch === 'worktree-ov-p'), 'off the queue');
  assert.equal(JSON.parse(fs.readFileSync(path.join(main, '.git', 'land-queue', '.outcomes', `${encodeURIComponent('worktree-ov-p')}@${pSha}`), 'utf8')).outcome, 'withdrawn');
  assert.throws(() => remoteHas('ov.txt'), 'not landed');
  const ow = await quiet(() => withdraw(P)); assert.equal(ow.code, 0, ow.out);
  assert.match(ow.out, /worktree-ov-p is not queued: nothing to withdraw/, ow.out);
  // (report ef6a1d15, its review) what a queued branch stopped is started again when the queue ends empty with nothing
  // landed: at the last withdrawal, never while a branch is queued, and at a red end
  const rest = queued(main), n = trainCalled('measure --stopped');
  assert.ok(rest.length > 1, 'more than one queued');
  for (const q of rest.slice(1)) await quiet(() => withdraw(main, q.branch));
  await new Promise((res) => setTimeout(res, 500));
  assert.equal(trainCalled('measure --stopped'), n, 'one is queued still: its land starts them');
  await quiet(() => withdraw(main, rest[0].branch)); assert.equal(await calledTo(n + 1, 'measure --stopped'), n + 1, 'the queue emptied by a withdrawal');
  const B = wt('st-b'); fs.writeFileSync(path.join(B, 'st-b.txt'), 'BAD STEP=s_suite:tools/st/test-st.mjs STEPRED=s_suite:tools/st/test-st.mjs\n'); git(B, 'add', 'st-b.txt'); git(B, 'commit', '-qm', 'st b'); const stops = trainCalled('stop worktree-st-b');
  o = await quiet(() => land(B)); assert.equal(o.code, 1, o.out);
  assert.equal(trainCalled('stop worktree-st-b'), stops + 1, 'the measures it changes the reading of stopped as it queued');
  assert.equal(await calledTo(n + 2, 'measure --stopped'), n + 2, 'started again at its red end');
  // a messages scan ended by a signal is said as that, never "null"
  const { messagesIn } = await import('./land.mjs'), was = process.env.PATH;
  const sbin = path.join(tmp, 'sbin');
  fs.mkdirSync(sbin); fs.writeFileSync(path.join(sbin, 'sh'), '#!/bin/bash\nkill -9 $$\n', { mode: 0o755 });
  process.env.PATH = `${sbin}:${was}`; try { assert.match(messagesIn(main, 'HEAD~1..HEAD'), /could not be read: the scan was ended by SIGKILL$/); } finally { process.env.PATH = was; } }

fs.rmSync(tmp, { recursive: true, force: true });
console.log('test-land-order: passed');
