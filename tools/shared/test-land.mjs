#!/usr/bin/env node
// land.mjs, end to end in a scratch repo with its own remote: sessions in their own worktrees land through one queue,
// one full check per batch, nothing uncommitted anywhere decides anything, a conflict or a red branch holds no one else.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { landBench } from './land-bench.mjs';
import { cleared } from './scratch-repo.mjs';
import { parted } from './part.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-land-')));
process.env.TOOLKIT_LOCK_DIR = path.join(tmp, 'lock'); // set here, not in the bench: bin/check reads from a suite whose lock it takes
const { trainCalled, events, land, queued, judgeInForTest, readingsKept, remote, main, count, git, READS, runs, wt, edit, remoteHas, quiet } = await landBench(tmp);
// (three runs of cases, each going on from the one before it: a part begins one on a repo of its own)
const { mine } = parted();
let r;

if (mine()) {
// (PS2 re-review M2) a freeze past its budget is stopped with every process it started, the root unset and the reason said:
// never "not frozen (exit null)" with a child of it still writing
{ const F = path.join(tmp, 'freeze-hang'), pidFile = path.join(tmp, 'freeze-hang.pid');
  fs.mkdirSync(path.join(F, 'tools', 'shared'), { recursive: true });
  fs.writeFileSync(path.join(F, 'tools', 'shared', 'trial.cjs'), `const k = require('child_process').spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' }); require('fs').writeFileSync(${JSON.stringify(pidFile)}, String(k.pid)); setInterval(() => {}, 1000);\n`);
  const was = process.env.TOOLKIT_FREEZE_BUDGET_S; process.env.TOOLKIT_FREEZE_BUDGET_S = '1';
  const t0 = Date.now(), h = await quiet(() => judgeInForTest(F, 'HEAD'));
  if (was === undefined) delete process.env.TOOLKIT_FREEZE_BUDGET_S; else process.env.TOOLKIT_FREEZE_BUDGET_S = was;
  const kid = fs.existsSync(pidFile) ? +fs.readFileSync(pidFile, 'utf8') : 0;
  const alive = kid > 0 && !(await cleared(kid));
  if (alive) process.kill(kid, 'SIGKILL');
  assert.equal(h.code, '', h.out);
  assert.match(h.out, /not frozen \(its freeze ran over its 2 s and was stopped, with every process it started\)/, h.out);
  assert.ok(Date.now() - t0 < 30000, `${Date.now() - t0} ms`);
  assert.ok(kid > 0 && !alive, `the freeze's own child ${kid} still ran`);
  assert.equal(process.env.TOOLKIT_JUDGED_ROOT, undefined);
  // (and named to bin/check, which freezes no second time and gives it as s_judged_copies' reason)
  assert.match(process.env.TOOLKIT_FREEZE_RAN_OVER || '', /^its freeze ran over its 2 s/);
  assert.match(h.out, /bin\/check does not freeze again/, h.out);
  delete process.env.TOOLKIT_FREEZE_RAN_OVER; }

// (review 2026-12-15, finding 1) trial.cjs's own over-budget path exits 2 saying "ran over", with no timeout here: named to
// bin/check all the same, which freezes no second time
{ const F = path.join(tmp, 'freeze-over'), was = process.env.TOOLKIT_FREEZE_RAN_OVER;
  fs.mkdirSync(path.join(F, 'tools', 'shared'), { recursive: true });
  fs.writeFileSync(path.join(F, 'tools', 'shared', 'trial.cjs'), `console.error("its contracts' re-derive ran over the freeze's 1 s budget and was stopped, with every process it started"); process.exit(2);\n`);
  const h = await quiet(() => judgeInForTest(F, 'HEAD'));
  assert.match(process.env.TOOLKIT_FREEZE_RAN_OVER || '', /ran over the freeze's 1 s budget/, h.out);
  assert.match(h.out, /bin\/check does not freeze again/, h.out);
  // (and a plain failure is not that: bin/check freezes its own)
  fs.writeFileSync(path.join(F, 'tools', 'shared', 'trial.cjs'), `console.error("no copies"); process.exit(2);\n`);
  await quiet(() => judgeInForTest(F, 'HEAD'));
  assert.equal(process.env.TOOLKIT_FREEZE_RAN_OVER, undefined);
  if (was !== undefined) process.env.TOOLKIT_FREEZE_RAN_OVER = was; }
// (finding 2) a suite's own nested bin/check never reads the land's over-budget word
{ const chk = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'bin', 'check'), 'utf8');
  // (one runner for every kind of suite, python, sh or node, which unsets them and gives the suite an empty projects root)
  assert.match(chk, /OUT=\$\(unset TOOLKIT_CHECK_RERUN_FILE TOOLKIT_JUDGED_ROOT TOOLKIT_FREEZE_RAN_OVER TOOLKIT_ORIGIN_READS TOOLKIT_JUDGED_KEY_FILE TOOLKIT_OWED_FILE; R=\$\(mktemp -d\); export TOOLKIT_PROJECTS_ROOT="\$R"; \$run /, "s_suite unsets TOOLKIT_FREEZE_RAN_OVER beside TOOLKIT_JUDGED_ROOT, and the run's shared origin reads and key file (2026-12-16: a suite's stand-in repo took an earlier case's read of origin), under an empty projects root, for every suite");
  assert.equal((chk.match(/unset TOOLKIT_CHECK_RERUN_FILE TOOLKIT_JUDGED_ROOT TOOLKIT_FREEZE_RAN_OVER TOOLKIT_ORIGIN_READS TOOLKIT_JUDGED_KEY_FILE TOOLKIT_OWED_FILE;/g) || []).length, 1, 'one runner, never a second that forgets them'); }

// (a freeze is made fresh for each land, owned by the land: its pid given to the freeze, and every root it owns removed
// once its step is done, whatever the outcome)
{ const F = path.join(tmp, 'freeze-owned'), JD = process.env.TOOLKIT_JUDGED_DIR;
  fs.mkdirSync(path.join(F, 'tools', 'shared'), { recursive: true });
  fs.writeFileSync(path.join(F, 'tools', 'shared', 'trial.cjs'), `const p = require('path').join(process.env.TOOLKIT_JUDGED_DIR, 'frozen-' + process.env.TOOLKIT_FREEZE_OWNER + '-x', 'copies'); require('fs').mkdirSync(p, { recursive: true }); console.error('frozen'); console.log(p);\n`);
  const h = await quiet(() => judgeInForTest(F, 'HEAD'));
  assert.equal(process.env.TOOLKIT_JUDGED_ROOT, path.join(JD, `frozen-${process.pid}-x`, 'copies'), h.out);
  delete process.env.TOOLKIT_JUDGED_ROOT; }

// the double readings a joined tree lacks are made before it is checked, by its own principles.mjs; one not made is said, and a tree without the flag is left alone
{ const F = path.join(tmp, 'readings'), f = path.join(F, 'tools/toolkit-check/principles.mjs'), asked = path.join(tmp, 'asked');
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const says = (code, ms) => { fs.writeFileSync(f, code); fs.rmSync(asked, { force: true }); return quiet(() => readingsKept(F, ms)); }, made = () => fs.existsSync(asked) && fs.readFileSync(asked, 'utf8');
  const note = `import fs from 'node:fs'; if (process.argv.includes('--record')) fs.writeFileSync(${JSON.stringify(asked)}, process.cwd());`;
  assert.equal((await says(note)).out.trim(), ''); assert.equal(made(), F);
  assert.match((await says(`${note} console.log('B4 here: no browser'); process.exit(1);`)).out, /the double readings were not made: B4 here: no browser/);
  await says(`import fs from 'node:fs'; fs.writeFileSync(${JSON.stringify(asked)}, '');`); assert.equal(made(), false);
  const kid = path.join(tmp, 'readings-kid'), over = await says(`import fs from 'node:fs'; import { spawn } from 'node:child_process'; if (process.argv.includes('--record')) { fs.writeFileSync(${JSON.stringify(kid)}, String(spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore', detached: true }).pid)); setInterval(() => {}, 1000); }`, 3000);
  assert.match(over.out, /not made: stopped after 3 s, with all they started/); assert.ok(await cleared(fs.readFileSync(kid, 'utf8')), 'a reading in a group of its own is ended too');
  // (a land ended by a signal, waiting on them: it ends by that signal, and leaves neither the reading nor its folder)
  const at = path.join(tmp, 'readings-tmp'); fs.mkdirSync(at);
  for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP']) {
    fs.rmSync(kid, { force: true });
    const own = spawn(process.execPath, ['-e', `import(${JSON.stringify(path.join(HERE, 'land.mjs'))}).then((m) => m.readingsKept(${JSON.stringify(F)}))`], { stdio: 'ignore', env: { ...process.env, TMPDIR: at } }), ended = new Promise((r) => own.on('exit', (code, by) => r(by)));
    for (const t0 = Date.now(); !(fs.existsSync(kid) && fs.readFileSync(kid, 'utf8')) && Date.now() - t0 < 60000;) await new Promise((r) => setTimeout(r, 50));
    own.kill(sig); assert.equal(await ended, sig, 'the land ends by the signal it was sent');
    assert.ok(await cleared(fs.readFileSync(kid, 'utf8')), `${sig}: the reading is ended with the land`);
    assert.deepEqual(fs.readdirSync(at).filter((d) => d.startsWith('land-readings-')), [], `${sig}: its folder is gone`);
  }
  // (…an ending that throws is said, and what was begun before it ends all the same, by a signal as by an exit)
  for (const [how, by] of [['process.exit(3)', 3], ["process.kill(process.pid, 'SIGTERM'); setInterval(() => {}, 1e6)", 'SIGTERM']]) {
    const c = spawnSync(process.execPath, ['--input-type=module', '-e', `import { endsWithMe } from ${JSON.stringify(path.join(HERE, 'owned-run.mjs'))}; endsWithMe(() => console.log('first ended')); endsWithMe(() => { throw new Error('a full disk'); }); ${how};`], { encoding: 'utf8', timeout: 60000 });
    assert.deepEqual([c.stdout.trim(), c.stderr.trim(), c.signal || c.status], ['first ended', 'not ended whole with this process: a full disk', by]);
  } }

// (finding 3) a frozen folder that cannot be removed (EACCES stands for EBUSY/EPERM): said, the land still lands and its lock is released
const locked = path.join(tmp, 'judged', `frozen-${process.pid}-a-locked`);
fs.mkdirSync(path.join(locked, 'sub'), { recursive: true }); fs.writeFileSync(path.join(locked, 'sub', 'f'), 'x'); fs.chmodSync(path.join(locked, 'sub'), 0o555);
// (a) A lands while B has an uncommitted file: B's dirt decides nothing, and A's worktree and the main checkout follow
const A = wt('a'), B = wt('b');
edit(A, 'a.txt', 'a1\n');
fs.writeFileSync(path.join(B, 'b.txt'), 'half-written BAD\n');
r = await quiet(() => land(A));
assert.equal(r.code, 0, r.out);
assert.equal(remoteHas('a.txt'), 'a1', 'A is on the remote main');
assert.equal(runs(), 1, 'one full check');
assert.ok(!fs.existsSync(path.join(tmp, 'judged', `frozen-${process.pid}-x`)), 'the root the land owned is removed once its step is done');
assert.match(r.out, /a frozen folder could not be removed/, r.out);
assert.ok(fs.existsSync(locked), 'the folder that could not go is left for the sweep');
fs.chmodSync(path.join(locked, 'sub'), 0o755); fs.rmSync(locked, { recursive: true, force: true });
assert.equal(git(A, 'rev-parse', 'HEAD'), git(remote, 'rev-parse', 'main'), "A's branch now is main");
assert.equal(git(main, 'rev-parse', 'HEAD'), git(remote, 'rev-parse', 'main'), 'the main checkout was fast-forwarded');
// the tip it checked whole is tagged green on origin, the only commits a project may pin (pin.mjs, PS4)
{ const tags = git(remote, 'tag', '--points-at', 'main').split('\n');
  assert.ok(tags.some((t) => /^green\/\d{8}T\d{6}Z$/.test(t)), `main's tip carries a green/<UTC time> tag: ${tags}`); }
// its history line carries when it was queued and how long the deciding step held the lock (S0b's measure)
{ const h = fs.readFileSync(path.join(main, '.git', 'land-history.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((e) => e.branch === 'worktree-a').pop();
  assert.equal(h.outcome, 'landed');
  assert.ok(Number.isInteger(h.queued) && h.queued <= h.at, `queued is a time at or before the land: ${JSON.stringify(h)}`);
  assert.ok(Number.isInteger(h.held) && h.held >= 0 && h.held <= h.at - h.queued + 1, `held (whole seconds, each rounded) is the step's seconds, within queued → landed: ${JSON.stringify(h)}`);
  assert.equal(h.checked, true, 'its step ran the full check');
  assert.ok(Number.isInteger(h.step) && h.step >= h.queued, 'the step it landed in is named'); }
fs.writeFileSync(path.join(B, 'b.txt'), 'b\n');

// (its line carries the numbers its check left for the commit it pushed, though main moved on right after: here the tag's
// push, the first thing after main's, finds another land's commit on origin/main)
{ const N = wt('n'), hook = path.join(main, '.git', 'hooks', 'pre-push'), other = git(main, 'rev-parse', 'origin/main');
  edit(N, 'e.txt', 'n1\n');
  const dir = path.join(process.env.TOOLKIT_LOCK_DIR, 'principles'), left = (rev, n) => fs.writeFileSync(path.join(dir, `tree-${git(N, 'rev-parse', `${rev}^{tree}`)}.json`), JSON.stringify({ F1: [n, 9] }));
  fs.mkdirSync(dir, { recursive: true }); left('HEAD', 3); left(other, 8);
  fs.writeFileSync(hook, `#!/bin/sh\ncase "$(cat)" in *refs/tags/green*) git update-ref refs/remotes/origin/main ${other};; esac\n`, { mode: 0o755 });
  r = await quiet(() => land(N)); fs.rmSync(hook);
  assert.equal(r.code, 0, r.out);
  const h = JSON.parse(fs.readFileSync(path.join(main, '.git', 'land-history.jsonl'), 'utf8').trim().split('\n').pop());
  assert.deepEqual([h.branch, h.counts], ['worktree-n', { F1: [3, 9] }], 'the numbers of the commit it pushed');
  edit(N, 'e.txt', 'e\n'); r = await quiet(() => land(N)); assert.equal(r.code, 0, r.out); fs.writeFileSync(count, 'x\n'); }

// (b) two sessions queued land in one batch with one check; the waiter finds its branch landed
git(B, 'merge', '-q', '--ff-only', 'origin/main');
const C = wt('c');
edit(B, 'b.txt', 'b1\n'); edit(C, 'c.txt', 'c1\n');
fs.mkdirSync(path.join(main, '.git', 'land-queue'), { recursive: true });
fs.writeFileSync(path.join(main, '.git', 'land-queue', 'worktree-c'), JSON.stringify({ branch: 'worktree-c', sha: git(C, 'rev-parse', 'HEAD'), at: Date.now() }));
r = await quiet(() => land(B));
assert.equal(r.code, 0, r.out);
assert.equal(remoteHas('b.txt') + remoteHas('c.txt'), 'b1c1', 'both landed');
assert.equal(runs(), 2, 'two branches, one check');
assert.equal(queued(main).length, 0, 'the queue is empty');
r = await quiet(() => land(C));
assert.equal(r.code, 0, 'C, landed by B\'s holder, has nothing left');
assert.equal(runs(), 2, 'and costs no check');

// (c) a conflict: the branch is dropped and told; main and the remote stay as they were
const before = git(remote, 'rev-parse', 'main');
const D = wt('d');
git(D, 'reset', '-q', '--hard', git(main, 'rev-list', '--max-parents=0', 'HEAD')); // started before a1 landed
edit(D, 'a.txt', 'a-other\n');
r = await quiet(() => land(D));
assert.equal(r.code, 1);
assert.match(r.out, /does not apply on main \(a\.txt\)/, 'the conflicting file is named');
assert.equal(git(remote, 'rev-parse', 'main'), before, 'the remote did not move');
assert.equal(queued(main).length, 0, 'and the branch left the queue');

// (d) a red branch in a batch holds no one: the batch is halved, the green one lands
const E = wt('e'), F = wt('f');
edit(E, 'e.txt', 'e1\n'); edit(F, 'd.txt', 'BAD\n');
fs.writeFileSync(path.join(main, '.git', 'land-queue', 'worktree-f'), JSON.stringify({ branch: 'worktree-f', sha: git(F, 'rev-parse', 'HEAD'), at: Date.now() }));
r = await quiet(() => land(E));
assert.equal(r.code, 0, r.out);
assert.match(r.out, /worktree-f is red on main/, 'the red branch is told');
assert.equal(remoteHas('e.txt'), 'e1', 'the green one landed');
assert.equal(remoteHas('d.txt'), 'd', 'the red one did not');

// (e) a branch committed on after it was queued keeps its new work; the next landing brings only that
edit(E, 'e.txt', 'e2\n');
r = await quiet(() => land(E));
assert.equal(r.code, 0, r.out);
assert.match(r.out, /landed worktree-e \(1 commit\)/, 'only the new commit');
assert.equal(remoteHas('e.txt'), 'e2');
{ const t0 = Date.now(), n0 = trainCalled(); while (trainCalled() === n0 && Date.now() - t0 < 5000) await new Promise((res) => setTimeout(res, 50));
  assert.match(r.out, /the queue is empty: bin\/train measure asked, which starts what is due/, r.out);
  assert.ok(trainCalled() >= 1, 'a green land that empties the queue calls bin/train measure'); }

// (f) a landed tree is recorded: pushing it again checks nothing
const n = runs();
const at = spawnSync('node', [path.join(HERE, 'check-cache.mjs'), '--commit', main, 'origin/main'], { encoding: 'utf8' });
assert.equal(at.status, 0, at.stderr);
assert.equal(runs(), n, 'the pre-push check of a landed commit is answered from the record');

// (g) main itself never lands: it holds whatever anyone committed there
r = await quiet(() => land(main));
assert.equal(r.code, 2); assert.match(r.out, /main itself does not land/);
{ const e = events().pop(); assert.equal(e?.kind, 'land'); assert.equal(e.outcome, 'refused'); assert.equal(e.session, 'test-land-session'); assert.match(e.why, /main itself does not land/); assert.ok(Date.now() - Date.parse(e.at) < 60_000, 'its time'); }
// (g2) a run that leaves its branch queued, waiting on --after, has not failed: it records no event
{ const AW = wt('aw'), AX = wt('ax'); edit(AW, 'e.txt', 'aw\n'); edit(AX, 'd.txt', 'ax\n');
  const n0 = events().length; r = await quiet(() => land(AX, undefined, { after: git(AW, 'rev-parse', 'HEAD') }));
  assert.notEqual(r.code, 0, r.out); assert.match(r.out, /stays queued/);
  assert.equal(events().length, n0, 'a land left queued writes no failure event');
  git(main, 'worktree', 'remove', '--force', AW); git(main, 'worktree', 'remove', '--force', AX); fs.rmSync(path.join(main, '.git', 'land-queue', 'worktree-ax'), { force: true }); }

// (h) a queued commit that no longer exists is dropped and holds no one; a corrupt queue file empties nothing
const G = wt('g');
edit(G, 'c.txt', 'c2\n');
fs.writeFileSync(path.join(main, '.git', 'land-queue', 'worktree-gone'), JSON.stringify({ branch: 'worktree-gone', sha: 'f'.repeat(40), at: 1 }));
fs.writeFileSync(path.join(main, '.git', 'land-queue', 'half'), '{"branch":');
r = await quiet(() => land(G));
assert.equal(r.code, 0, r.out);
assert.match(r.out, /worktree-gone: commit ffffffff no longer exists: dropped/);
assert.equal(remoteHas('c.txt'), 'c2');

// (i) a branch queued again at a newer commit while the holder handles the older one stays queued
const H = wt('h');
edit(H, 'b.txt', 'b2\n');
const old = git(H, 'rev-parse', 'HEAD');
edit(H, 'b.txt', 'b3\n');
fs.writeFileSync(path.join(main, '.git', 'land-queue', 'worktree-h'), JSON.stringify({ branch: 'worktree-h', sha: git(H, 'rev-parse', 'HEAD'), at: Date.now() }));
const { unqueueForTest } = await import('./land.mjs');
unqueueForTest(main, { branch: 'worktree-h', sha: old }, 'landed');
assert.equal(queued(main).find((q) => q.branch === 'worktree-h')?.sha, git(H, 'rev-parse', 'HEAD'), 'the newer entry is kept');

// (j) a push the remote refuses while main has not moved (a hook) is said whole, once, never retried as "main moved"
{ const J = wt('j');
  edit(J, 'e.txt', 'e1\n');
  const hook = path.join(remote, 'hooks', 'pre-receive');
  fs.writeFileSync(hook, '#!/bin/sh\necho "refused: a commit names a project" >&2\necho "second line of why" >&2\nexit 1\n', { mode: 0o755 });
  const before = runs();
  r = await quiet(() => land(J));
  fs.rmSync(hook);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /refused: a commit names a project/, 'the remote\'s reason is said');
  assert.doesNotMatch(r.out, /main moved/, r.out);
  // (case (i)'s newer h is still queued, and this hook refuses every push: h and j are each refused alone)
  assert.equal(runs() - before, 3, `a check for the batch, then one each: ${r.out}`);
  assert.match(r.out, /worktree-j: not landed/, r.out);
  assert.equal(queued(main).some((q) => q.branch === 'worktree-j'), false, 'off the queue'); }
// (j2) a local pre-push hook's reason, written to stdout as the toolkit's own is, is said too
{ const J2 = wt('j2');
  edit(J2, 'a.txt', 'a-j2\n');
  const hook = path.join(main, '.git', 'hooks', 'pre-push');
  fs.writeFileSync(hook, '#!/bin/sh\necho "pre-push: these commit messages name a project"\nexit 1\n', { mode: 0o755 });
  r = await quiet(() => land(J2));
  fs.rmSync(hook);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /pre-push: these commit messages name a project/, `the hook's reason is said: ${r.out}`);
  assert.equal(queued(main).some((q) => q.branch === 'worktree-j2'), false, 'off the queue'); }
// (k) in a batch of three, the refusal falls on the branch that carries it, queued last; the others land
{ const K = wt('k'), L = wt('l'), M = wt('m');
  edit(K, 'd.txt', 'd-NAMED\n'); edit(L, 'a.txt', 'a-ok\n'); edit(M, 'e.txt', 'e-ok\n');
  fs.writeFileSync(path.join(main, '.git', 'land-queue', 'worktree-m'), JSON.stringify({ branch: 'worktree-m', sha: git(M, 'rev-parse', 'HEAD'), at: Date.now() - 500 }));
  const hook = path.join(remote, 'hooks', 'pre-receive');
  fs.writeFileSync(hook, '#!/bin/sh\nwhile read o n r; do git log --format=%s "$o..$n" 2>/dev/null | grep -q NAMED && { echo "refused: NAMED" >&2; exit 1; }; done; exit 0\n', { mode: 0o755 });
  fs.writeFileSync(path.join(main, '.git', 'land-queue', 'worktree-l'), JSON.stringify({ branch: 'worktree-l', sha: git(L, 'rev-parse', 'HEAD'), at: Date.now() - 1000 }));
  r = await quiet(() => land(K));
  fs.rmSync(hook);
  assert.equal(r.code, 1, r.out);
  assert.equal(remoteHas('a.txt'), 'a-ok', `the other branch landed: ${r.out}`);
  assert.equal(remoteHas('e.txt'), 'e-ok', `the second other branch landed: ${r.out}`);
  assert.match(r.out, /worktree-k: not landed/, r.out);
  assert.equal(queued(main).length, 0, 'the refused branch, last in the queue, is refused, not left queued'); }

// (l) one red branch among six: the batch is halved, not each tried alone (7 checks), and every check is its own hold
{ const dirs = ['n1', 'n2', 'n3', 'n4', 'n5', 'n6'].map((x) => wt(x));
  // each adds its own file, so none conflicts; n6's says BAD
  dirs.forEach((d, i) => { fs.writeFileSync(path.join(d, `n${i + 1}.txt`), i === 5 ? 'BAD\n' : `n${i + 1}\n`); git(d, 'add', '.'); git(d, 'commit', '-qm', `n${i + 1}`); });
  const before = runs();
  const t0 = Date.now();
  dirs.slice(1).forEach((d, i) => fs.writeFileSync(path.join(main, '.git', 'land-queue', `worktree-n${i + 2}`), JSON.stringify({ branch: `worktree-n${i + 2}`, sha: git(d, 'rev-parse', 'HEAD'), at: t0 + i + 1 })));
  r = await quiet(() => land(dirs[0]));
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /trying it in halves of 3 and 3/, r.out);
  assert.match(r.out, /worktree-n6 is red on main/, r.out);
  const used = runs() - before;
  // red 6, green 3 (lands), the other 3 the red tree again (no check), red 2, green 1, red 1 (always checked), green 1
  assert.equal(used, 6, `halving costs 6 checks here, each alone cost 7, and it grows as log2(n), not n: ${used}\n${r.out}`);
  assert.match(r.out, /the same tree as the red batch before it: red, not checked again/, r.out);
  const holds = fs.readFileSync(count, 'utf8').split('\n').filter(Boolean).slice(-used).map((l) => l.split(' ')[1]);
  assert.equal(new Set(holds).size, used, `each check under its own hold of the lock: ${holds.join(',')}`);
  assert.equal(queued(main).length, 0, 'the queue is empty');
  assert.equal(fs.existsSync(path.join(main, '.git', 'land-queue', '.split')), false, 'and no split is left');
  // (m) the red branch, unchanged, is not queued or checked again
  const n0 = runs();
  r = await quiet(() => land(dirs[5]));
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /was red on main at .*: commit a fix/, r.out);
  assert.equal(runs(), n0, 'no check');
  assert.equal(queued(main).length, 0, 'not queued');
  assert.match(r.out, /a red you believe a flake: bin\/land --again/, 'the refusal names the way to check it once more');
  // (m1) the same red commit, asked again (--again: a red a rerun may pass), is checked again
  r = await quiet(() => land(dirs[5], undefined, { again: true }));
  assert.match(r.out, /was red on main at .*: checked again, as asked \(--again\)/, r.out);
  assert.ok(runs() > n0, 'checked again');
  // (m2) the same red commit, once a project the check reads has moved since (its print differs), is checked again
  const kept = path.join(main, '.git', 'land-queue', '.outcomes', `${encodeURIComponent('worktree-n6')}@${git(dirs[5], 'rev-parse', 'HEAD')}`);
  fs.writeFileSync(kept, JSON.stringify({ ...JSON.parse(fs.readFileSync(kept, 'utf8')), outside: 'a print the projects no longer have' }));
  r = await quiet(() => land(dirs[5]));
  assert.match(r.out, /was red on main at .*, and a project it reads has moved since: checked again/, r.out);
  assert.ok(runs() > n0, 'checked again');
  assert.match(r.out, /worktree-n6 is red on main/, r.out); }
}
if (mine()) {
  fs.mkdirSync(path.join(main, '.git', 'land-queue', '.outcomes'), { recursive: true }); // a case below writes an outcome before any land here has
// (n) a waiter whose branch another holder lands ends then, not when the lock comes free (2026-11-22: an hour after)
{ const D = wt('n7'); fs.writeFileSync(path.join(D, 'n7.txt'), 'n7\n'); git(D, 'add', '.'); git(D, 'commit', '-qm', 'n7');
  // (it holds the lock until it is stopped below: 2026-11-30 a 60 s holder ended first under load; its exit is
  // recorded, so a holder that does die early says how and when)
  const t00 = Date.now();
  const other = spawn(process.execPath, [path.join(HERE, 'lock.mjs'), '--run', 'another land', '--', 'sleep', '86400'], { stdio: 'ignore', env: process.env, detached: true });
  // (and never outlives the test, whichever assertion fails first)
  process.on('exit', () => { try { process.kill(-other.pid); } catch { /* gone */ } });
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => process.exit(1)); // (so 'exit' runs when killed)
  let otherEnd = null; other.on('exit', (code, signal) => { otherEnd = { code, signal, after: Date.now() - t00 }; });
  // wait on the lock itself (the holder note of earlier cases is still there)
  const held = () => spawnSync(process.execPath, [path.join(HERE, 'lock.mjs'), '--who'], { encoding: 'utf8', env: process.env }).stdout.includes('another land');
  for (let i = 0; i < 100 && !held(); i++) await new Promise((r) => setTimeout(r, 100));
  assert.ok(held(), 'the other holder took the lock');
  const sha = git(D, 'rev-parse', 'HEAD'), t0 = Date.now(), n0 = runs();
  // the other holder lands it: off the queue, outcome kept, once it is queued (2026-12-03: a fixed 1 s timer fired
  // before a loaded machine's quick check had queued it, so the land then waited for the lock until the holder died)
  const q = path.join(main, '.git', 'land-queue');
  let landedAt = 0;
  const lands = setInterval(() => { if (!fs.existsSync(path.join(q, 'worktree-n7'))) return; clearInterval(lands); landedAt = Date.now();
    fs.rmSync(path.join(q, 'worktree-n7'), { force: true });
    fs.writeFileSync(path.join(q, '.outcomes', `worktree-n7@${sha}`), JSON.stringify({ outcome: 'landed', at: Date.now() })); }, 100);
  r = await quiet(() => land(D));
  const alive = other.exitCode === null; try { process.kill(-other.pid); } catch {} // its sleep too (gone already: said by `alive`)
  assert.equal(r.code, 0, r.out);
  assert.ok(alive, `the other holder still held the lock (it ended ${JSON.stringify(otherEnd)}, the land took ${Date.now() - t0} ms)`);
  clearInterval(lands);
  assert.ok(landedAt && Date.now() - landedAt < 10000, `ended within seconds of being landed: ${landedAt ? Date.now() - landedAt : 'never landed'} ms`);
  assert.equal(runs(), n0, 'no check of its own');
  assert.equal(fs.readdirSync(process.env.TOOLKIT_LOCK_DIR).filter((f) => f.startsWith('want-')).length, 0, 'no waiter note left'); }

// (o) a lock that cannot be taken lands nothing: no check, no push (2026-11-22: a lander run without it pushed another's tree)
{ const E = wt('n8'); fs.writeFileSync(path.join(E, 'n8.txt'), 'n8\n'); git(E, 'add', '.'); git(E, 'commit', '-qm', 'n8');
  const dir = process.env.TOOLKIT_LOCK_DIR, n0 = runs(), head = git(remote, 'rev-parse', 'main');
  process.env.TOOLKIT_LOCK_DIR = path.join(tmp, 'a-file'); fs.writeFileSync(process.env.TOOLKIT_LOCK_DIR, '');
  r = await quiet(() => land(E));
  process.env.TOOLKIT_LOCK_DIR = dir;
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /could not be taken three times: not landed/, r.out);
  assert.equal(runs(), n0, 'no check');
  assert.equal(git(remote, 'rev-parse', 'main'), head, 'nothing pushed'); }

// (p) the integration worktree moved during the check (a second lander in it): that tree is never pushed; checked again
{ const F = wt('n9'); fs.writeFileSync(path.join(F, 'n9.txt'), 'n9\n'); git(F, 'add', '.'); git(F, 'commit', '-qm', 'n9');
  process.env.LAND_MOVE = path.join(tmp, 'move'); fs.writeFileSync(process.env.LAND_MOVE, '');
  const n0 = runs();
  r = await quiet(() => land(F));
  delete process.env.LAND_MOVE;
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /changed during the check: checking again/, r.out);
  assert.equal(runs() - n0, 2, 'checked again');
  assert.equal(remoteHas('n9.txt'), 'n9');
  assert.throws(() => remoteHas('moved.txt'), 'the moved tree was not pushed'); }

// (q) the lock's helper dies during the check (the flock is free for anyone): that check's tree is not pushed; again
{ const G = wt('n10'); fs.writeFileSync(path.join(G, 'n10.txt'), 'n10\n'); git(G, 'add', '.'); git(G, 'commit', '-qm', 'n10');
  process.env.LAND_KILL = path.join(tmp, 'kill'); fs.writeFileSync(process.env.LAND_KILL, '');
  r = await quiet(() => land(G));
  delete process.env.LAND_KILL;
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /lock was lost during the check: not pushed/, r.out);
  assert.equal(remoteHas('n10.txt'), 'n10'); }

// (r) a red quick check refuses to queue, naming what failed, before any wait for the lock or a full check
// (2026-11-24: two lands went red on quick-check steps after 13 minutes each)
{ const H = wt('n11'); fs.writeFileSync(path.join(H, 'n11.txt'), 'QUICKBAD\n'); git(H, 'add', '.'); git(H, 'commit', '-qm', 'n11');
  const n0 = runs(), quick = () => fs.readFileSync(`${count}.quick`, 'utf8').split('\n').filter(Boolean).length, q0 = quick(), e0 = events().length;
  r = await quiet(() => land(H));
  assert.equal(r.code, 1, r.out);
  assert.deepEqual(events().slice(e0).map((e) => `${e.kind} ${e.outcome}`), ['land red'], 'one failure, one event: the land\'s, never its quick check\'s too');
  assert.match(r.out, /not queued: the quick check is red: every README and skill reads plainly/, r.out);
  assert.match(r.out, /t\.md: too long/, `the failure's detail is shown: ${r.out}`);
  assert.equal(runs(), n0, 'no full check');
  assert.equal(quick() - q0, 1, 'one quick check');
  assert.equal(queued(main).some((q) => q.branch === 'worktree-n11'), false, 'not queued');
  // (S78: 130 of 650 lands were red, and the history named no check)
  { const h = fs.readFileSync(path.join(main, '.git', 'land-history.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((e) => e.branch === 'worktree-n11').pop();
    assert.deepEqual([h?.outcome, h?.failed], ['quick', ['every README and skill reads plainly']], 'the history names the check that stopped it before the queue'); }
  { const e = events().filter((x) => x.kind === 'land').pop(); assert.equal(e?.outcome, 'red', 'a red quick check is a red land'); assert.match(e.why, /quick check is red/); }
  // fixed, it is checked quick again and lands
  fs.writeFileSync(path.join(H, 'n11.txt'), 'n11\n'); git(H, 'commit', '-qam', 'n11 fixed');
  process.env.LAND_WAITS = 'another quick check';
  try { r = await quiet(() => land(H)); } finally { delete process.env.LAND_WAITS; }
  assert.match(r.out, /measuring lock: waiting for another quick check/, 'a land whose quick check waits for the lock says so');
  assert.equal(r.code, 0, r.out);
  assert.equal(remoteHas('n11.txt'), 'n11');
  assert.equal(fs.readdirSync(path.join(main, '.claude', 'worktrees')).filter((f) => f.startsWith('.at-')).length, 0, 'no temporary worktree left'); }

// (s) stale dashboards are restarted before queuing, outside the lock, by the main checkout's check-services --heal,
// and again after landing, the main checkout moved;
// the full check under the lock only judges them (2026-11-24: stale dashboards failed a land that had nothing to do with them)
{ const fake = path.join(main, 'tools', 'figma-audit', 'check-services.mjs'), said = path.join(tmp, 'healed');
  fs.mkdirSync(path.dirname(fake), { recursive: true });
  fs.writeFileSync(fake, `import fs from 'node:fs'; fs.appendFileSync(${JSON.stringify(said)}, process.argv.slice(2).join(' ') + '\\n'); console.log('dashboards: 1 stale service(s) restarted, idle, on the files on disk: p');`);
  const S = wt('n12'); fs.writeFileSync(path.join(S, 'n12.txt'), 'n12\n'); git(S, 'add', '.'); git(S, 'commit', '-qm', 'n12');
  r = await quiet(() => land(S));
  fs.rmSync(path.join(main, 'tools'), { recursive: true, force: true });
  assert.equal(r.code, 0, r.out);
  assert.equal(fs.readFileSync(said, 'utf8').trim(), '--heal\n--heal', 'asked to heal before queuing, and again once main moved, so the next land meets none stale');
  assert.match(r.out, /1 stale service\(s\) restarted/, r.out); }

// (t) the quick check reads the branch with main merged in: a step red when it branched and fixed on main since
// does not refuse it
{ git(main, 'fetch', '-q', 'origin'); git(main, 'merge', '-q', '--ff-only', 'origin/main');
  fs.writeFileSync(path.join(main, 'q.txt'), 'QUICKBAD\n'); git(main, 'add', 'q.txt'); git(main, 'commit', '-qm', 'q red'); git(main, 'push', '-q', 'origin', 'main');
  const T = wt('n13');
  fs.writeFileSync(path.join(main, 'q.txt'), 'q fixed\n'); git(main, 'commit', '-qam', 'q fixed'); git(main, 'push', '-q', 'origin', 'main');
  fs.writeFileSync(path.join(T, 'n13.txt'), 'n13\n'); git(T, 'add', '.'); git(T, 'commit', '-qm', 'n13');
  r = await quiet(() => land(T));
  assert.equal(r.code, 0, r.out);
  assert.equal(remoteHas('n13.txt'), 'n13'); }

// (u) a merge with main that fails for another reason than a conflict says that reason, never "conflict"
{ const U = wt('n14'); git(U, 'checkout', '-q', '--orphan', 'worktree-orphan'); git(U, 'commit', '-qm', 'orphan');
  r = await quiet(() => land(U));
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /unrelated histories/, r.out);
  assert.doesNotMatch(r.out, /\(conflict\)/, r.out); }

{ // the messages a land would push: no origin/main is a refusal, never an empty range read clean
  const { messagesWhy } = await import('./land.mjs');
  const why = messagesWhy(tmp, '', 'HEAD');
  assert.match(why || '', /origin\/main does not resolve/, 'a land with no origin/main refuses its messages');
  // (a trailer git does not read, glued to the body, refuses the land; set apart, it passes)
  const g = path.join(tmp, 'glued'); fs.mkdirSync(g);
  const gg = (...a) => execFileSync('git', ['-C', g, '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { encoding: 'utf8' }).trim();
  gg('init', '-q'); gg('commit', '-q', '--allow-empty', '-m', 'base'); const at = gg('rev-parse', 'HEAD');
  gg('commit', '-q', '--allow-empty', '-m', 'glued\n\n- a change\nToolkit: tools/x.mjs');
  assert.match(messagesWhy(g, at, 'HEAD') || '', /Toolkit: a trailer git does not read/, 'a land whose trailer git does not read is refused');
  gg('commit', '-q', '--amend', '--allow-empty', '-m', 'set apart\n\n- a change\n\nToolkit: tools/x.mjs');
  assert.equal(messagesWhy(g, at, 'HEAD'), null, 'the same trailer set apart passes');
  // (a shell that exports a branch's CHECK_SAVING lands nothing it would only save)
  const clean = gg('rev-parse', 'HEAD'); gg('commit', '-q', '--allow-empty', '--date', '2099-01-01T12:00:00Z', '-m', 'half\n\nUnfinished: the rows are not written.'); // (past the kind's own warning days)
  process.env.CHECK_SAVING = '1';
  try { assert.match(messagesWhy(g, at, 'HEAD') || '', /Unfinished: the rows are not written/, 'a land is never told it is a save'); } finally { delete process.env.CHECK_SAVING; }
  gg('reset', '-q', '--hard', clean);
  // a branch's own messages: only what a land replays; a glued commit main already holds by content never refuses it
  { const { ownMessagesWhy } = await import('./land.mjs');
    gg('checkout', '-q', '-b', 'side', at); fs.writeFileSync(path.join(g, 'f.txt'), 'f\n'); gg('add', 'f.txt');
    gg('commit', '-q', '-m', 'f\n\n- a change\nToolkit: tools/x.mjs'); const side = gg('rev-parse', 'HEAD');
    gg('checkout', '-q', '-b', 'm', at); gg('cherry-pick', side); gg('commit', '-q', '--amend', '-m', 'f, reworded on main');
    gg('update-ref', 'refs/remotes/origin/main', 'HEAD');
    assert.equal(ownMessagesWhy(g, gg('rev-parse', 'origin/main'), side), null, 'held by main under another sha: not read');
    gg('checkout', '-q', side); gg('commit', '-q', '--allow-empty', '-m', 'g\n\n- more\nToolkit: tools/x.mjs');
    assert.match(ownMessagesWhy(g, gg('rev-parse', 'origin/main'), 'HEAD') || '', /trailer git does not read/, 'a new one is'); }
}

// (w) blame first: a red batch whose failed step covers one branch's files checks that branch alone and the rest
// together, one round, never halves (2026-12-03: a batch of 7 took three red rounds, 59 minutes)
{ const dirs = ['w1', 'w2', 'w3'].map((x) => wt(x));
  fs.writeFileSync(path.join(dirs[0], 'w1.txt'), 'w1\n');
  fs.mkdirSync(path.join(dirs[1], 'pkg')); fs.writeFileSync(path.join(dirs[1], 'pkg', 'package.json'), 'BAD STEP=s_suite:tools/toolkit-check/test-dependabot.mjs STEPRED=s_suite:tools/toolkit-check/test-dependabot.mjs\n');
  fs.writeFileSync(path.join(dirs[2], 'w3.txt'), 'w3\n');
  dirs.forEach((d, i) => { git(d, 'add', '.'); git(d, 'commit', '-qm', `w${i + 1}`); });
  const t0 = Date.now(), n0 = runs();
  dirs.slice(1).forEach((d, i) => fs.writeFileSync(path.join(main, '.git', 'land-queue', `worktree-w${i + 2}`), JSON.stringify({ branch: `worktree-w${i + 2}`, sha: git(d, 'rev-parse', 'HEAD'), at: t0 + i + 1 })));
  r = await quiet(() => land(dirs[0]));
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /the batch of 3 is red on tools\/toolkit-check\/test-dependabot\.mjs, which only worktree-w2 touches: it alone, the other 2 together/, r.out);
  assert.equal(runs() - n0, 2, `red 3, then the other 2 green and landed: one red round\n${r.out}`);
  assert.equal(remoteHas('w1.txt'), 'w1'); assert.equal(remoteHas('w3.txt'), 'w3');
  // the blamed one, alone, when its own bin/land holds the lock
  r = await quiet(() => land(dirs[1]));
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /worktree-w2 is red on main/, r.out);
  assert.equal(runs() - n0, 3, 'and one check of it alone');
  assert.equal(queued(main).length, 0, 'the queue is empty');
  // a step a branch in the batch touches is never taken for a flake: not run again, blamed
  assert.doesNotMatch(fs.existsSync(`${count}.step`) ? fs.readFileSync(`${count}.step`, 'utf8') : '', /test-dependabot/); }

// (rg) a batch red at the reading gate suspects only the branches that touch what the gate reads (reading-gate.mjs
// --reads: its reader's, its own and the re-derive's code), never a folder's neighbours, and never halves for a
// culprit outside tools/component-contract/ (report cc0e6ef0: "red on s_reading_gate, which no one branch accounts
// for", halved, each half read again). Four branches, one culprit: rg1 a README beside the reader, rg2 the reader
// (innocent), rg3 tools/parity/hosts.mjs (the culprit, red), rg4 a file of its own. Before: 6 full checks, 3 cold
// readings; now 4 checks, the red batch's own reading and one more.
{ fs.mkdirSync(path.join(main, 'tools', 'component-contract'), { recursive: true });
  fs.writeFileSync(path.join(main, 'tools', 'component-contract', 'reading-gate.mjs'), `if (process.argv[2] === '--reads') console.log(${JSON.stringify(READS.split(' ').join('\n'))});\n`);
  fs.writeFileSync(path.join(main, 'tools', 'component-contract', 'reader.mjs'), 'reader\n');
  git(main, 'add', 'tools'); git(main, 'commit', '-qm', 'the stand-in reading gate'); git(main, 'push', '-q', 'origin', 'HEAD:main');
  fs.writeFileSync(`${count}.seen`, `${execFileSync('sh', ['-c', `git ls-tree HEAD ${READS} | git hash-object --stdin`], { cwd: main, encoding: 'utf8' }).trim()}\n`);
  const lines = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).length : 0);
  const dirs = ['rg1', 'rg2', 'rg3', 'rg4'].map((x) => wt(x));
  const put = (d, f, text) => { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), text); git(d, 'add', '.'); git(d, 'commit', '-qm', `${path.basename(d)}${/component-contract\/.*\.mjs$/.test(f) ? '\n\nOld-tool: a stand-in of the reader' : ''}`); };
  put(dirs[0], 'tools/component-contract/README.md', 'rg1\n');
  put(dirs[1], 'tools/component-contract/reader.mjs', 'reader, rg2\n');
  put(dirs[2], 'tools/parity/hosts.mjs', 'BAD STEP=s_reading_gate STEPRED=s_reading_gate:\n');
  put(dirs[3], 'rg4.txt', 'rg4\n');
  const t0 = Date.now(), n0 = runs(), r0 = lines(`${count}.read`), c0 = lines(`${count}.cold`);
  dirs.slice(1).forEach((d, i) => fs.writeFileSync(path.join(main, '.git', 'land-queue', `worktree-rg${i + 2}`), JSON.stringify({ branch: `worktree-rg${i + 2}`, sha: git(d, 'rev-parse', 'HEAD'), at: t0 + i + 1 })));
  r = await quiet(() => land(dirs[0]));
  const r3 = await quiet(() => land(dirs[2]));
  const checks = runs() - n0, read = lines(`${count}.read`) - r0, cold = lines(`${count}.cold`) - c0;
  console.log(`test-land: reading gate, a batch of 4 with one culprit: ${checks} full checks, ${read} readings, ${cold} cold`);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /the batch of 4 is red on s_reading_gate, which only worktree-rg2, worktree-rg3 touch: each alone, the other 2 together/, r.out);
  assert.doesNotMatch(r.out, /halves/, r.out);
  for (const f of ['tools/component-contract/README.md', 'tools/component-contract/reader.mjs', 'rg4.txt']) assert.ok(remoteHas(f), `${f} landed`);
  assert.equal(r3.code, 1, r3.out); assert.match(r.out + r3.out, /worktree-rg3 is red on main/, r3.out);
  assert.deepEqual({ checks, read, cold }, { checks: 4, read: 3, cold: 2 }, r.out);
  assert.equal(queued(main).length, 0, 'the queue is empty');
  // a green branch moving what the gate reads queues at once, never waiting for its warm; as it goes to take the lock
  // (TOOLKIT_LOCK_SLOTS=2: the warm on the spare slot, the land on slot 0) the warm is stopped once the lock is the land's,
  // its process gone (report 48ec009a)
  const warmSeen = path.join(tmp, 'warm-seen'), warmPid = `${warmSeen}.pid`;
  fs.writeFileSync(path.join(main, 'tools', 'component-contract', 'reading-gate.mjs'), `import fs from 'node:fs';\nif (process.argv[2] === '--reads') console.log(${JSON.stringify(READS.split(' ').join('\n'))});\nif (process.argv[2] === '--warm') { fs.writeFileSync(${JSON.stringify(warmPid)}, String(process.pid)); await new Promise((r) => setTimeout(r, 600000)); }\n`);
  git(main, 'commit', '-qam', 'a gate whose warm never starts reading'); git(main, 'push', '-q', 'origin', 'HEAD:main');
  const gw = wt('rgw'); put(gw, 'tools/component-contract/reader.mjs', 'reader, rgw\n');
  const sw = process.env.TOOLKIT_LOCK_SLOTS; process.env.TOOLKIT_LOCK_SLOTS = '2';
  process.env.WARM_SEEN = warmSeen;
  const tw = Date.now(); r = await quiet(() => land(gw));
  delete process.env.WARM_SEEN;
  if (sw === undefined) delete process.env.TOOLKIT_LOCK_SLOTS; else process.env.TOOLKIT_LOCK_SLOTS = sw;
  // (the stub check, run under the lock, read the warm's pid: gone, so settleWarm stopped it before the land's check)
  assert.equal(fs.existsSync(warmSeen) && fs.readFileSync(warmSeen, 'utf8').trim(), 'gone', 'the warm was stopped once the lock was the land\'s, before its check ran');
  assert.equal(r.code, 0, r.out); assert.ok(Date.now() - tw < 300000, `the land never waited on its warm (${Date.now() - tw} ms)`);
  assert.ok(fs.existsSync(warmPid), 'the warm ran');
  assert.throws(() => process.kill(+fs.readFileSync(warmPid, 'utf8'), 0), 'the warm was stopped as the land went to take the lock, no process left');
  // a gate that cannot say what it reads (an older tree, one a branch broke): said, and its folder blames as before
  fs.writeFileSync(path.join(main, 'tools', 'component-contract', 'reading-gate.mjs'), 'process.exit(1);\n');
  git(main, 'commit', '-qam', 'a gate with no --reads'); git(main, 'push', '-q', 'origin', 'HEAD:main');
  const fb = ['rg5', 'rg6'].map((x) => wt(x));
  put(fb[0], 'tools/component-contract/notes.md', 'rg5\n');
  put(fb[1], 'tools/parity/hosts.mjs', 'BAD STEP=s_reading_gate STEPRED=s_reading_gate:\n');
  fs.writeFileSync(path.join(main, '.git', 'land-queue', 'worktree-rg6'), JSON.stringify({ branch: 'worktree-rg6', sha: git(fb[1], 'rev-parse', 'HEAD'), at: Date.now() }));
  r = await quiet(() => land(fb[0]));
  assert.match(r.out, /the reading gate could not say which files it reads \(reading-gate\.mjs --reads\): its red is blamed by its folder/, r.out);
  assert.match(r.out, /which only worktree-rg5 touches: it alone, the other 1 together/, r.out);
  assert.match(r.out, /worktree-rg6 is red on main/, r.out);
  assert.equal(remoteHas('tools/component-contract/notes.md'), 'rg5'); assert.throws(() => remoteHas('tools/parity/hosts.mjs'), 'the culprit never lands');
  assert.equal(queued(main).length, 0, 'the queue is empty');
  const { covers } = await import('./land.mjs');
  assert.ok(covers('s_reading_gate', 'tools/parity/hosts.mjs', { homes: { s_reading_gate: new Set(READS.split(' ')) } }));
  assert.ok(!covers('s_reading_gate', 'tools/component-contract/README.md', { homes: { s_reading_gate: new Set(READS.split(' ')) } }), 'a file beside the reader that it does not read');
  assert.ok(covers('s_reading_gate', 'bin/check', { homes: { s_reading_gate: new Set() } }), 'the check itself covers every step'); }
}
if (mine()) {
// (x) a .split group follows its branch to the commit it is queued at now, and a branch queued since the split rides
// with an open first group: both land in one check (2026-12-03: a branch queued again with its fix sat in no group)
{ const A = wt('x1'), B = wt('x2'), C = wt('x3');
  fs.writeFileSync(path.join(C, 'x3.txt'), 'x3\n'); git(C, 'add', '.'); git(C, 'commit', '-qm', 'x3');
  fs.writeFileSync(path.join(A, 'x1.txt'), 'x1 old\n'); git(A, 'add', '.'); git(A, 'commit', '-qm', 'x1'); const old = git(A, 'rev-parse', 'HEAD');
  fs.writeFileSync(path.join(A, 'x1.txt'), 'x1\n'); git(A, 'commit', '-qam', 'x1 fixed');
  fs.writeFileSync(path.join(B, 'x2.txt'), 'x2\n'); git(B, 'add', '.'); git(B, 'commit', '-qm', 'x2');
  const q = path.join(main, '.git', 'land-queue');
  fs.mkdirSync(q, { recursive: true }); // (a part may run this case before any land made the queue)
  // (a later group waits behind it: before, the stale member fell out and that group went first)
  fs.writeFileSync(path.join(q, '.split'), JSON.stringify([{ m: [{ branch: 'worktree-x1', sha: old }], open: true }, { m: [{ branch: 'worktree-x3', sha: git(C, 'rev-parse', 'HEAD') }] }]));
  fs.writeFileSync(path.join(q, 'worktree-x3'), JSON.stringify({ branch: 'worktree-x3', sha: git(C, 'rev-parse', 'HEAD'), at: Date.now() - 2000 }));
  fs.writeFileSync(path.join(q, 'worktree-x2'), JSON.stringify({ branch: 'worktree-x2', sha: git(B, 'rev-parse', 'HEAD'), at: Date.now() - 1000 }));
  const n0 = runs();
  r = await quiet(() => land(A));
  assert.equal(r.code, 0, r.out);
  assert.equal(runs() - n0, 1, `one check for both: ${r.out}`);
  assert.equal(remoteHas('x1.txt'), 'x1', 'the requeued commit, not the old one'); assert.equal(remoteHas('x2.txt'), 'x2', 'the newcomer rode with it');
  assert.throws(() => remoteHas('x3.txt'), 'the later group waits its turn');
  r = await quiet(() => land(C));
  assert.equal(r.code, 0, r.out); assert.equal(remoteHas('x3.txt'), 'x3');
  assert.equal(fs.existsSync(path.join(q, '.split')), false, 'no split is left'); }

// (y) the branch's own suites run before it queues: untagged ones under the folders it changes; a red one refuses
// the queue, no lock, no full check; a suite tagged for a shared resource is left to the full check
{ fs.writeFileSync(path.join(tmp, 'list'), '-\ts_suite\ttools/yy/test-yy.mjs\nchrome\ts_suite\ttools/yy/test-browser.mjs\n-\ts_suite\ttools/zz/test-zz.mjs\n');
  const Y = wt('y1'); fs.mkdirSync(path.join(Y, 'tools', 'yy'), { recursive: true });
  fs.writeFileSync(path.join(Y, 'tools', 'yy', 'a.txt'), 'STEPRED=s_suite:tools/yy/test-yy.mjs\n'); git(Y, 'add', '.'); git(Y, 'commit', '-qm', 'y1');
  const n0 = runs(), s0 = fs.existsSync(`${count}.step`) ? fs.readFileSync(`${count}.step`, 'utf8') : '';
  r = await quiet(() => land(Y));
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /not queued: the quick check is red: tools\/yy\/test-yy\.mjs/, r.out);
  assert.equal(runs(), n0, 'no full check');
  const ran = fs.readFileSync(`${count}.step`, 'utf8').slice(s0.length);
  assert.match(ran, /tools\/yy\/test-yy\.mjs/); assert.doesNotMatch(ran, /test-browser|test-zz/, `only its own untagged suites: ${ran}`);
  fs.writeFileSync(path.join(Y, 'tools', 'yy', 'a.txt'), 'y1\n'); git(Y, 'commit', '-qam', 'y1 fixed');
  r = await quiet(() => land(Y));
  assert.equal(r.code, 0, r.out);
  // (y2) (report 96bd66ee) the suites elsewhere that read a changed file run too, nearest first, within the time they
  // last took: the one over the budget is left to the full check, said, and a red one refuses the queue
  const R = wt('y2'), put = (f, s) => { fs.mkdirSync(path.join(R, path.dirname(f)), { recursive: true }); fs.writeFileSync(path.join(R, f), s); };
  put('tools/yy/lib.mjs', '1;\n'); put('tools/zz/mid.mjs', "import '../yy/lib.mjs';\n"); put('tools/zz/test-zz.mjs', "import './mid.mjs';\n");
  put('tools/ww/test-ww.mjs', "import '../yy/lib.mjs';\n"); put('tools/vv/test-vv.mjs', '1;\n');
  git(R, 'add', '.'); git(R, 'commit', '-qm', 'y2');
  fs.writeFileSync(path.join(tmp, 'list'), '');
  r = await quiet(() => land(R)); assert.equal(r.code, 0, r.out);
  fs.writeFileSync(path.join(tmp, 'list'), ['zz/test-zz', 'ww/test-ww', 'vv/test-vv'].map((t) => `-\ts_suite\ttools/${t}.mjs\n`).join(''));
  const dur = path.join(main, '.git', 'check-durations.json');
  fs.writeFileSync(dur, JSON.stringify({ 's_suite\ttools/ww/test-ww.mjs': 3600000, 's_suite\ttools/zz/test-zz.mjs': 5 }));
  put('tools/yy/lib.mjs', '2; // STEPRED=s_suite:tools/zz/test-zz.mjs\n'); git(R, 'commit', '-qam', 'y2 red');
  const s1 = fs.readFileSync(`${count}.step`, 'utf8').length, n1 = runs();
  r = await quiet(() => land(R));
  assert.equal(r.code, 1, r.out); assert.match(r.out, /not queued: the quick check is red: tools\/zz\/test-zz\.mjs/, r.out);
  assert.match(r.out, /1 of the 2 other suites that read a changed file run now/, r.out);
  assert.equal(runs(), n1, 'no full check');
  assert.doesNotMatch(fs.readFileSync(`${count}.step`, 'utf8').slice(s1), /test-ww|test-vv/, 'over the budget, or reading nothing changed: not run');
  // …one past its ceiling is stopped with what it started, and named so
  put('tools/yy/lib.mjs', '4;\n'); put('tools/uu/test-uu.mjs', '1; // STEPHANG=s_suite:tools/uu/test-uu.mjs\n'); git(R, 'add', '.'); git(R, 'commit', '-qm', 'y2 hang');
  fs.writeFileSync(path.join(tmp, 'list'), '-\ts_suite\ttools/uu/test-uu.mjs\n');
  fs.writeFileSync(`${count}.step`, '');
  const t0 = Date.now(), hung = spawnSync(process.execPath, [path.join(HERE, 'land.mjs')], { cwd: R, encoding: 'utf8', env: { ...process.env, TOOLKIT_LAND_STEP_MS: '1500' } });
  assert.equal(hung.status, 1, hung.stdout + hung.stderr); assert.match(hung.stdout + hung.stderr, /stopped with the processes under it: it ran past 1\.5 s/);
  assert.match(hung.stdout + hung.stderr, /is red: the title of tools\/uu\/test-uu\.mjs/, 'named by the title it had printed, whatever its other output said after');
  // (a helper whose parent has exited still holds the output: it is no longer under the step, and is not waited for)
  const orphan = +fs.readFileSync(path.join(tmp, 'orphan.pid'), 'utf8'), took = Date.now() - t0; try { process.kill(orphan, 'SIGKILL'); } catch { /* gone */ }
  assert.ok(took < 30000, `waited ${took} ms for a helper the step left behind`);
  // (killed and not reaped yet is gone too)
  assert.match(spawnSync('ps', ['-o', 'stat=', '-p', fs.readFileSync(path.join(tmp, 'hang.pid'), 'utf8').trim()], { encoding: 'utf8' }).stdout.trim(), /^(Z.*)?$/, 'what the step started is gone');
  assert.equal(fs.readFileSync(`${count}.step`, 'utf8').split('test-uu').length - 1, 1, 'a step past its ceiling is not run again');
  fs.writeFileSync(`${count}.step`, '');
  // …a suite red beside the others and green alone is no red
  put('tools/yy/lib.mjs', '3;\n'); put('tools/uu/test-uu.mjs', '1; // STEPONCE=s_suite:tools/uu/test-uu.mjs\n'); git(R, 'add', '.'); git(R, 'commit', '-qm', 'y2 once');
  fs.writeFileSync(path.join(tmp, 'list'), '-\ts_suite\ttools/uu/test-uu.mjs\n');
  r = await quiet(() => land(R));
  assert.equal(r.code, 0, r.out); assert.match(r.out, /test-uu\.mjs was red beside the others and green alone/, r.out);
  fs.rmSync(dur); fs.rmSync(path.join(tmp, 'list'));
  // (y3) (reports abca0e37, 127efed0) a project step only the full check ran refuses the queue too, judged over copies
  // frozen for it; one that needs the browser or the lock's folder is left to the full check, and so are all where only
  // documents changed
  const P = wt('y3'), frozen = path.join(tmp, 'y3-copies'); fs.mkdirSync(path.join(P, 'tools', 'shared'), { recursive: true });
  fs.writeFileSync(path.join(P, 'tools', 'shared', 'trial.cjs'), `console.error('copies frozen'); console.log(${JSON.stringify(frozen)});\n`);
  fs.writeFileSync(path.join(P, 'a.txt'), 'STEPRED=s_specs:shop\n'); git(P, 'add', '.'); git(P, 'commit', '-qm', 'y3');
  fs.writeFileSync(path.join(tmp, 'list'), 'project:shop\ts_specs\tshop\t/frozen/at/random\nhome:toolkit\ts_drawing\tx\nchrome,project:shop\ts_editor\tshop\nhome:toolkit,lockdir\ts_gate\tx\nhome:toolkit\ts_suite\ttools/qq/test-qq.mjs\n');
  fs.writeFileSync(`${count}.step`, ''); const n3 = runs();
  r = await quiet(() => land(P));
  assert.ok(r.code === 1 && /not queued: the quick check is red: shop\. /.test(r.out), 'a project step red before the queue refuses it: ' + r.out);
  assert.equal(runs(), n3, 'no full check');
  assert.equal(process.env.TOOLKIT_JUDGED_ROOT, undefined, 'the frozen root is not left behind');
  const early = fs.readFileSync(`${count}.step`, 'utf8');
  assert.match(early, /s_drawing/); assert.doesNotMatch(early, /s_editor|s_gate|test-qq/, early);
  fs.writeFileSync(path.join(P, 'a.txt'), 'y3\n'); git(P, 'commit', '-qam', 'y3 fixed');
  r = await quiet(() => land(P)); assert.equal(r.code, 0, r.out);
  const Q = wt('y4'); fs.writeFileSync(path.join(Q, 'y4.md'), 'y4\n'); git(Q, 'add', '.'); git(Q, 'commit', '-qm', 'y4');
  fs.writeFileSync(`${count}.step`, ''); r = await quiet(() => land(Q));
  assert.equal(r.code, 0, r.out); assert.doesNotMatch(fs.readFileSync(`${count}.step`, 'utf8'), /s_specs|s_drawing/);
  // (the stand-in freeze taken out of main again: the cases below freeze nothing)
  const O = wt('y5'); git(O, 'rm', '-q', 'tools/shared/trial.cjs'); git(O, 'commit', '-qm', 'y5'); fs.rmSync(path.join(tmp, 'list'));
  r = await quiet(() => land(O)); assert.equal(r.code, 0, r.out); }

// (z0) a step the branch itself touches stays red though it passes run again alone (its own test, now timing-bound),
// and a summary counting more failures than were recorded is taken as it is: neither is ever landed as a flake
{ const N = wt('z0'); fs.mkdirSync(path.join(N, 'tools', 'near'), { recursive: true });
  fs.writeFileSync(path.join(N, 'tools', 'near', 'x.txt'), 'BAD STEP=s_suite:tools/near/test-near.mjs\n'); git(N, 'add', '.'); git(N, 'commit', '-qm', 'z0');
  r = await quiet(() => land(N));
  assert.equal(r.code, 1, r.out); assert.match(r.out, /worktree-z0 is red on main/, r.out); assert.doesNotMatch(r.out, /a flake/, r.out);
  const M = wt('z00'); fs.writeFileSync(path.join(M, 'z00.txt'), 'BAD STEP=s_suite:tools/far2/test-far2.mjs EXTRA\n'); git(M, 'add', '.'); git(M, 'commit', '-qm', 'z00');
  r = await quiet(() => land(M));
  assert.equal(r.code, 1, r.out); assert.match(r.out, /worktree-z00 is red on main/, r.out); assert.doesNotMatch(r.out, /a flake/, r.out); }

{ // the real bin/check records a failed step, and only a failed one, in one line where the land asks
  const rec = path.join(tmp, 'rerun'), st = path.join(tmp, 'st');
  const step = (t) => spawnSync('sh', [path.join(HERE, '..', '..', 'bin', 'check'), '--step', 's_suite', t], { cwd: path.join(HERE, '..', '..'), encoding: 'utf8', env: { ...process.env, TOOLKIT_CHECK_RERUN_FILE: rec, TOOLKIT_CHECK_STATE: st } });
  assert.notEqual(step('tools/none/test-none.mjs').status, 0);
  assert.equal(step('tools/toolkit-check/test-dependabot.mjs').status, 0);
  assert.equal(fs.readFileSync(rec, 'utf8'), 's_suite\ttools/none/test-none.mjs\n'); }

// (z2) a step no branch touches, red again run alone: its re-run's own output is said, never dropped (PS2 review,
// 2026-12-15: a red re-run printed nothing of why)
{ const Z = wt('z2'); fs.writeFileSync(path.join(Z, 'z2.txt'), 'BAD STEP=s_suite:tools/far3/test-far3.mjs STEPRED=s_suite:tools/far3/test-far3.mjs\n'); git(Z, 'add', '.'); git(Z, 'commit', '-qm', 'z2');
  r = await quiet(() => land(Z));
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /tools\/far3\/test-far3\.mjs, run again alone, still red:\n +tools\/far3\/test-far3\.mjs FAIL/, r.out);
  // (a freeze that crashed says its error, never node's version line)
  assert.doesNotMatch(r.out, /not frozen \(Node\.js v/, r.out); }

// (z) a red whose failed steps all pass run again alone is a flake: said, and landed past, never a red pinned on the
// branch at that commit (2026-12-03: two branches red for good on steps their files never reach). Last: it lands BAD.
{ const Z = wt('z1'); fs.writeFileSync(path.join(Z, 'z1.txt'), 'BAD STEP=s_suite:tools/far/test-far.mjs\n'); git(Z, 'add', '.'); git(Z, 'commit', '-qm', 'z1');
  r = await quiet(() => land(Z));
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /worktree-z1: tools\/far\/test-far\.mjs failed, then passed run again alone, and no branch here touches it: a flake, landed past it/, r.out);
  assert.equal(remoteHas('z1.txt'), 'BAD STEP=s_suite:tools/far/test-far.mjs');
  // …and its tree is recorded green, so the push's own hook takes that answer (2026-12-22: it ran the whole check again)
  const { lookup } = await import('./check-cache.mjs'), kept = lookup(git(remote, 'rev-parse', 'main^{tree}'), []);
  assert.match(kept?.tail || '', /green, by bin\/land\n.*test-far\.mjs failed, then passed run again alone/); assert.equal(kept.status, 0); }

{ // blame's map, case by case
  const { covers, blame } = await import('./land.mjs');
  assert.ok(covers('s_suite\ttools/shared/test-land.mjs', 'tools/shared/land.mjs'));
  assert.ok(!covers('s_suite\ttools/shared/test-land.mjs', 'tools/snapshot/x.cjs'));
  assert.ok(covers('s_suite\tskills/humanizer/tests/test-scan.py', 'skills/humanizer/SKILL.md'));
  assert.ok(covers('s_suite\ttools/toolkit-check/test-dependabot.mjs', 'tools/figma-audit/copilot/package.json'));
  assert.ok(!covers('s_suite\ttools/toolkit-check/test-dependabot.mjs', 'tools/toolkit-check/check-standards.mjs'), 'dependabot reads package files, not its folder');
  assert.ok(covers('s_skills_install', 'bin/get')); assert.ok(covers('s_every_skill', 'skills/x/SKILL.md'));
  assert.ok(covers('s_offline_figma', 'bin/check'), 'a change to the check itself covers every step');
  assert.ok(!covers('s_offline_figma', 'bin/check', { itself: false }));
  const a = { branch: 'a', files: ['bin/get'] }, b = { branch: 'b', files: ['tools/x/y.mjs'] };
  assert.deepEqual(blame(['s_skills_install'], [a, b]), [a]);
  assert.equal(blame(['s_offline_figma'], [a, b]), null, 'a step no branch accounts for: halve');
  assert.equal(blame([], [a, b]), null);
  // a step that is no suite covers the folders its function runs from, read from the check itself
  const { stepHomes } = await import('./land.mjs');
  const homes = stepHomes(fs.readFileSync(path.join(HERE, '..', '..', 'bin', 'check'), 'utf8'));
  assert.ok(homes.s_structure?.includes('tools/docs-site/'), JSON.stringify(homes.s_structure));
  // a scanner that reads the whole repo covers no folder: a skill's edit beside a scanner's never blames the scanner's
  assert.deepEqual(homes.s_readability, []);
  assert.equal(blame(['s_readability'], [{ branch: 's', files: ['skills/x/SKILL.md'] }, { branch: 'k', files: ['tools/toolkit-check/x.mjs'] }], homes), null);
  // every step function is read, none swallowing the next
  const src = fs.readFileSync(path.join(HERE, '..', '..', 'bin', 'check'), 'utf8');
  assert.equal(Object.keys(homes).length, (src.match(/^s_[a-z_]+\(\) \{$/gm) || []).length);
  assert.ok(covers('s_structure\tlabel\thome', 'tools/docs-site/check-structure.mjs', { homes }));
  assert.ok(!covers('s_structure\tlabel\thome', 'tools/snapshot/x.cjs', { homes }));
  assert.deepEqual(blame(['s_structure\tp\th'], [a, { branch: 'c', files: ['tools/docs-site/x.mjs'] }], homes).map((x) => x.branch), ['c']); }

// a swamped machine is said, with what swamps it; a busy one is not (2026-12-05: a red from 32 orphaned loops, unnamed)
{ const { loadNote, topOf } = await import('./land.mjs');
  assert.equal(loadNote(30, 10, () => 'x'), null, 'three per core is not swamped');
  assert.equal(loadNote(150, 10, () => 'node -e for(;;); ×32 (3100%)'), 'load average 150 on 10 cores; most CPU: node -e for(;;); ×32 (3100%)');
  assert.equal(topOf(' 99.0 node -e for(;;);\n 98.5 node -e for(;;);\n 40.0 chrome --headless\n  1.0 zsh\n'), 'node -e for(;;); ×2 (198%), chrome --headless (40%), zsh (1%)');
  assert.equal(topOf(' 64,7 node x\n'), 'node x (65%)', 'a comma-decimal locale read too');
  assert.equal(topOf(''), '', 'no ps lines: nothing named'); }

// (y) a trailer git does not read is refused per branch: before queueing, no check run; and a branch already queued with
// one leaves the batch alone, unqueued as refused, while the rest land (2026-12-04: four halvings, ~13 min each)
{ const X = wt('tr1'), Y = wt('tr2');
  const glued = (dir, file) => { fs.writeFileSync(path.join(dir, file), `${file}\n`); git(dir, 'add', file); git(dir, 'commit', '-q', '-m', `${file}: glued\n\n- a change\nToolkit: tools/x.mjs`); };
  glued(X, 'tr1.txt');
  const before = runs();
  r = await quiet(() => land(X));
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /worktree-tr1 not queued: .*trailer/s, r.out);
  assert.equal(runs(), before, 'no check ran for it');
  assert.ok(!queued(main).some((q) => q.branch === 'worktree-tr1'), 'never queued');
  // queued by hand (as a land before this change would have): the batch with Y drops it alone
  fs.writeFileSync(path.join(main, '.git', 'land-queue', 'worktree-tr1'), JSON.stringify({ branch: 'worktree-tr1', sha: git(X, 'rev-parse', 'HEAD'), at: Date.now() }));
  edit(Y, 'b.txt', 'y\n');
  r = await quiet(() => land(Y));
  assert.equal(r.code, 0, r.out);
  assert.equal(remoteHas('b.txt'), 'y', 'Y landed');
  assert.match(r.out, /worktree-tr1: .*trailer/s, 'the refusal is said on the branch that carries it');
  assert.doesNotMatch(r.out, /halves/, 'never halved');
  assert.ok(!queued(main).some((q) => q.branch === 'worktree-tr1'), 'tr1 is off the queue');
  const h = fs.readFileSync(path.join(main, '.git', 'land-history.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((e) => e.branch === 'worktree-tr1').pop();
  assert.equal(h.outcome, 'refused'); }

// (t) a kept red's outside print covers the registered round-trip roots' homes, by their files where no git repo holds them
{ const { outsidePrint } = await import('./land.mjs');
  const rt = path.join(tmp, 'rt-root'), home = path.join(rt, 'lib', 'figma-design-system'), list = path.join(tmp, 'rt-roots');
  fs.mkdirSync(home, { recursive: true }); fs.writeFileSync(path.join(home, 'design-system-context.md'), '# lib\n');
  const was = process.env.TOOLKIT_ROUND_TRIP_ROOTS; process.env.TOOLKIT_ROUND_TRIP_ROOTS = list;
  fs.writeFileSync(list, `${rt}\n`);
  const before = outsidePrint();
  fs.writeFileSync(path.join(home, 'contract.json'), '{}');
  const after = outsidePrint();
  if (was === undefined) delete process.env.TOOLKIT_ROUND_TRIP_ROOTS; else process.env.TOOLKIT_ROUND_TRIP_ROOTS = was;
  assert.ok(before && after && before !== after, 'a file changed in a registered root\'s home (no git) moves the print');
}
// (w) the reading gate's outside readings warmed before the lock, on the merged tree, only where the batch moves a file
// the gate reads (report 48ec009a)
{ const { warmOutside } = await import('./land.mjs');
  const d = path.join(tmp, 'warm'), g = path.join(d, 'tools', 'component-contract'), mark = path.join(tmp, 'warm-ran');
  fs.mkdirSync(g, { recursive: true });
  fs.writeFileSync(path.join(g, 'reading-gate.mjs'), `import fs from 'node:fs';\nif (process.argv[2] === '--reads') { console.log('tools/component-contract/eval.mjs'); process.exit(0); }\nif (process.argv[2] === '--warm' && process.env.WARM_ORPHAN) { const os = await import('node:os'), { spawn } = await import('node:child_process'), path = await import('node:path'); const w = fs.mkdtempSync(path.join(os.tmpdir(), 'reading-gate-warm-')); const k = spawn(process.execPath, ['-e', "process.on('SIGTERM', () => {}); setInterval(() => {}, 1000)"], { detached: true, stdio: 'ignore' }); process.on('SIGTERM', () => {}); fs.writeFileSync(process.env.WARM_ORPHAN, k.pid + '\\n' + w); setInterval(() => {}, 1000); }\nelse if (process.argv[2] === '--warm') { fs.writeFileSync(${JSON.stringify(mark)}, process.env.TOOLKIT_LOCK_HELD ? 'held' : 'unheld'); if (process.env.WARM_SLOW) await new Promise((r) => setTimeout(r, 60000)); }\n`);
  fs.writeFileSync(path.join(g, 'eval.mjs'), '1'); fs.writeFileSync(path.join(d, 'other.txt'), '1');
  const c = (m) => { execFileSync('git', ['-C', d, 'add', '.']); execFileSync('git', ['-C', d, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', m]); return execFileSync('git', ['-C', d, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(); };
  execFileSync('git', ['-C', d, 'init', '-q']); const onto = c('i');
  fs.writeFileSync(path.join(d, 'other.txt'), '2'); const o = c('other');
  // (one measuring slot: no warm, it could only hold the slot its land waits for; two: it takes a spare slot, never slot 0)
  const slotsWas = process.env.TOOLKIT_LOCK_SLOTS;
  assert.equal(warmOutside(d, o).idle, true, 'with one measuring slot there is no warm');
  process.env.TOOLKIT_LOCK_SLOTS = '2';
  assert.equal(await warmOutside(d, onto).done, null, 'a batch moving no file the gate reads warms nothing');
  assert.ok(!fs.existsSync(mark), 'nothing warmed for a batch the gate does not read');
  fs.writeFileSync(path.join(g, 'eval.mjs'), '2'); c('reader');
  assert.equal(await warmOutside(d, o).done, 0, 'a batch moving a file the gate reads runs --warm, exit 0');
  assert.equal(fs.readFileSync(mark, 'utf8'), 'held', 'the warm ran on the merged tree, under the measuring lock');
  // (a red quick check stops the warm and is said at once: quickCheck calls stop, never waits for done)
  process.env.WARM_SLOW = '1'; fs.rmSync(mark);
  const t0 = Date.now(), w = warmOutside(d, o);
  for (let i = 0; i < 100 && !fs.existsSync(mark); i++) await new Promise((r) => setTimeout(r, 100));
  await w.stop(); await w.done; delete process.env.WARM_SLOW;
  assert.ok(fs.existsSync(mark) && Date.now() - t0 < 30000, 'a stopped warm ends at once, the reading under the lock with it');
  // (as the land goes to take the lock, TOOLKIT_LOCK_SLOTS=1: the warm is stopped, never waited on, whether it reads or still waits for a slot,
  // its group gone within a few seconds and its tree removed)
  const { settleWarm } = await import('./land.mjs');
  process.env.WARM_SLOW = '1'; fs.rmSync(mark, { force: true });
  let removed = 0; const reading = warmOutside(d, o);
  for (let i = 0; i < 100 && !fs.existsSync(mark); i++) await new Promise((r) => setTimeout(r, 100));
  const t1 = Date.now(); await settleWarm({ warm: reading, remove: () => removed++ });
  assert.ok(fs.existsSync(mark) && Date.now() - t1 < 8000 && removed === 1, `a warm reading is stopped at the lock, never waited on (${Date.now() - t1} ms)`);
  const lockJs = path.join(path.dirname(fileURLToPath(import.meta.url)), 'lock.mjs');
  // (TOOLKIT_LOCK_SLOTS=2: a measure takes the spare slot, leaving slot 0, which a measure without `spare` takes after
  // the five-probe grace, about 1.8 s; the warm is watched 3.5 s, past it)
  const holder = spawn(process.execPath, [lockJs, '--run', 'a measure holding the spare slot', '--', process.execPath, '-e', 'setTimeout(() => {}, 60000)'], { stdio: 'ignore', detached: true });
  await new Promise((r) => setTimeout(r, 1500)); fs.rmSync(mark, { force: true });
  const waiting = warmOutside(d, o);
  await new Promise((r) => setTimeout(r, 3500));
  const started = fs.existsSync(mark);
  const t2 = Date.now(); await settleWarm({ warm: waiting, remove: () => removed++ });
  assert.ok(Date.now() - t2 < 8000 && removed === 2 && !started && !fs.existsSync(mark), 'a warm never takes slot 0, free beside a measure on the spare slot past the probe grace: it waits, and is stopped at the lock, its tree removed; the gate reads');
  try { process.kill(-holder.pid, 'SIGKILL'); } catch { /* gone */ }
  // (a stop ends the warm's whole tree: a reading in a group of its own that ignores SIGTERM, under a gate whose busy
  // loop never runs its handler, is killed, and the temp folders it made, under the land's own, go with it)
  await new Promise((r) => setTimeout(r, 300));
  const orphan = path.join(tmp, 'warm-orphan');
  process.env.WARM_ORPHAN = orphan;
  const stuck = warmOutside(d, o);
  for (let i = 0; i < 100 && !fs.existsSync(orphan); i++) await new Promise((r) => setTimeout(r, 100));
  delete process.env.WARM_ORPHAN;
  const [kid, made] = fs.readFileSync(orphan, 'utf8').split('\n');
  assert.ok(fs.existsSync(made), 'the reading made its temp folder');
  await stuck.stop();
  // (asked of its group: a killed process its parent has not reaped yet still answers to its pid, never to its group)
  assert.throws(() => process.kill(-kid, 0), 'a reading in its own group, deaf to SIGTERM, is gone after stop');
  assert.ok(!fs.existsSync(made), `the warm's temp folder is gone after stop (${made})`);
  delete process.env.WARM_SLOW; if (slotsWas === undefined) delete process.env.TOOLKIT_LOCK_SLOTS; else process.env.TOOLKIT_LOCK_SLOTS = slotsWas; }
// (t2) in a git repo, a file already modified and edited again moves its print, a space in its name and an untracked folder's file included
{ const { dirtyPrint } = await import('./land.mjs');
  const d = path.join(tmp, 'dp'); fs.mkdirSync(d); execFileSync('git', ['-C', d, 'init', '-q']); fs.writeFileSync(path.join(d, 'a b.txt'), '1');
  execFileSync('git', ['-C', d, 'add', '.']); execFileSync('git', ['-C', d, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'i']);
  const st = () => execFileSync('git', ['-C', d, 'status', '--porcelain', '-z', '-uall'], { encoding: 'utf8' });
  fs.writeFileSync(path.join(d, 'a b.txt'), '22'); const p1 = dirtyPrint(d, st());
  fs.writeFileSync(path.join(d, 'a b.txt'), '333'); const p2 = dirtyPrint(d, st());
  fs.mkdirSync(path.join(d, 'n')); fs.writeFileSync(path.join(d, 'n', 'f'), 'x');
  assert.notEqual(p1, p2, 'a modified file edited again moves the print');
  assert.ok(dirtyPrint(d, st()).includes('n/f'), 'a file in an untracked folder is listed'); }

// a branch that adds a package is checked against its own install, never main's, and main's packages follow once it is in
// (2026-12-23: a land went red on "not installed" for the packages the branch itself added). `npm` is a stand-in that
// installs the lockfile's text
{ const was = process.env.PATH, ibin = path.join(tmp, 'ibin'), seen = path.join(tmp, 'seen-packages');
  fs.mkdirSync(ibin); fs.writeFileSync(path.join(ibin, 'npm'), `#!/bin/sh\ncase "$(pwd)" in */.land/*) [ -f "${ibin}/down" ] && exit 1;; esac\nmkdir -p node_modules && cp package-lock.json node_modules/from.txt\n`, { mode: 0o755 });
  const check = path.join(main, 'bin', 'check'), P0 = wt('pk-0');
  fs.appendFileSync(path.join(P0, '.gitignore'), 'node_modules/\n');
  fs.mkdirSync(path.join(P0, 'pk')); fs.writeFileSync(path.join(P0, 'pk', 'package-lock.json'), 'one'); fs.writeFileSync(path.join(P0, 'pk', 'package.json'), '{}');
  // the stand-in check writes the packages it finds where a land tests
  const src = fs.readFileSync(path.join(P0, 'bin', 'check'), 'utf8');
  fs.writeFileSync(path.join(P0, 'bin', 'check'), src.replace('cd "$(dirname "$0")/.."\n', `cd "$(dirname "$0")/.."\ncase "$(pwd)" in */.land) S="${seen}";; *) S="${seen}-quick";; esac; case "$1" in --list|--step) ;; *) cat pk/node_modules/from.txt > "$S" 2>/dev/null;; esac\n`));
  git(P0, 'rm', '-q', 'z1.txt'); // a red an earlier case left on main
  git(P0, 'add', '.'); git(P0, 'commit', '-qm', 'a package');
  process.env.PATH = `${ibin}:${was}`;
  try {
    let r = await quiet(() => land(P0)); assert.equal(r.code, 0, r.out);
    assert.ok(fs.existsSync(check)); fs.mkdirSync(path.join(main, 'pk', 'node_modules')); fs.writeFileSync(path.join(main, 'pk', 'node_modules', 'from.txt'), 'one');
    const P1 = wt('pk-1'); edit(P1, 'pk/package-lock.json', 'two', 'a package more');
    // (an install that fails where the land tests it: not judged on main's packages, never red)
    fs.writeFileSync(path.join(ibin, 'down'), ''); fs.rmSync(seen, { force: true });
    r = await quiet(() => land(P1)); assert.equal(r.code, 1, r.out);
    assert.match(r.out, /worktree-pk-1: not checked, for want of packages/); assert.ok(!fs.existsSync(seen), 'no check ran without them');
    fs.rmSync(path.join(ibin, 'down'));
    r = await quiet(() => land(P1)); assert.equal(r.code, 0, r.out);
    assert.equal(fs.readFileSync(`${seen}-quick`, 'utf8'), 'two', `the quick check ran on them too: ${r.out}`);
    assert.equal(fs.readFileSync(seen, 'utf8'), 'two', `the check ran on the branch's own packages: ${r.out}`);
    assert.equal(fs.readFileSync(path.join(main, 'pk', 'node_modules', 'from.txt'), 'utf8'), 'two', `main's packages follow its lockfile: ${r.out}`);
    assert.match(r.out, /pk: its packages were not its package-lock\.json's: installed in the main checkout \(npm ci\)/);
  } finally { process.env.PATH = was; } }

// they are asked for before the quick check and again before the full one, never inside either: each asking notes how many of both had run
{ const asked = path.join(tmp, 'asked-when'), R = wt('readings'), f = path.join(R, 'tools/toolkit-check/principles.mjs');
  const lines = (g) => (fs.existsSync(g) ? fs.readFileSync(g, 'utf8').split('\n').filter(Boolean).length : 0), quick = () => lines(`${count}.quick`), q0 = quick(), n0 = runs();
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, `import fs from 'node:fs'; const lines = (g) => (fs.existsSync(g) ? fs.readFileSync(g, 'utf8').split('\\n').filter(Boolean).length : 0);\nif (process.argv.includes('--record')) fs.appendFileSync(${JSON.stringify(asked)}, lines(${JSON.stringify(`${count}.quick`)}) + ' ' + lines(${JSON.stringify(count)}) + '\\n');\n`);
  git(R, 'add', '.'); git(R, 'commit', '-qm', 'readings');
  const r = await quiet(() => land(R)); assert.equal(r.code, 0, r.out);
  const when = fs.readFileSync(asked, 'utf8').trim().split('\n');
  assert.ok(quick() > q0 && runs() > n0, r.out); assert.equal(when[0], `${q0} ${n0}`, 'before the quick check'); assert.equal(when.at(-1), `${quick()} ${n0}`, 'before the full one, the quick one done'); }
}

// the list each plan leaves for later (<plans>/<plan>/later.md) is printed at every landing from its stored reading, the
// last one in later-readings.tsv, with its age, and refuses nothing: a plan with an item past its count, or with no
// reading, is a warning line. Nothing in a plan folder is run (report dc622bcf): a later.py there that would write a
// marker never does
if (mine()) { const plans = path.join(tmp, 'later-plans'), L = wt('later'), was = process.env.TOOLKIT_PLANS_DIR, marker = path.join(tmp, 'later-ran');
  const plan = (name, tsv) => { const d = path.join(plans, name); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'later.md'), '# Later\n');
    fs.writeFileSync(path.join(d, 'later.py'), `open(${JSON.stringify(marker)}, 'a').write('ran\\n')\n`);
    if (tsv) fs.writeFileSync(path.join(d, 'later-readings.tsv'), `item\twhen\tlast milestone Done\tnumber\tseconds\tby\tsha\n${tsv}`); };
  const row = (item, n, when = '2026-12-27T17:56', by = 'hand') => `${item}\t${when}\tW0.6\t${n}\t0.1\t${by}\t\n`;
  process.env.TOOLKIT_PLANS_DIR = plans;
  try {
    plan('a', row('L1', 9, '2026-12-27T16:00') + row('reading', 1, '2026-12-27T16:00') + row('L1', 0) + row('L2', 5) + row('reading', 1));
    plan('b'); plan('c', row('L1', 0) + row('reading', 0, undefined, ''));
    // (the plant writes its marker when run, so the check at the end can fail)
    spawnSync('python3', ['-I', path.join(plans, 'a', 'later.py')]); assert.ok(fs.existsSync(marker), 'the planted later.py writes its marker when run'); fs.rmSync(marker, { force: true });
    edit(L, 'c.txt', 'later1\n');
    const r = await quiet(() => land(L));
    assert.equal(r.code, 0, r.out); assert.equal(remoteHas('c.txt'), 'later1', 'an item past its count refuses no land');
    assert.match(r.out, /the list plans\/a leaves for later, as read 2026-12-27T17:56 by hand, [^\n]+ ago \(later-readings\.tsv\):\n {2}L1 {4}0\n {2}L2 {4}5\n {2}1 past its count and not put off/, 'its last reading, with its age');
    assert.ok(!/L1 {4}9/.test(r.out), 'an earlier reading is not shown');
    assert.match(r.out, /warning: plans\/a\/later\.md: 1 item\(s\) past its count/, 'a plan past its count is warned of');
    assert.match(r.out, /warning: plans\/b\/later\.md has no stored reading/, 'a plan with no reading is warned of');
    assert.match(r.out, /the list plans\/c leaves for later, as read 2026-12-27T17:56 by a reader not recorded,/, 'a reading with no reader is never said to be by hand');
    assert.ok(!fs.existsSync(marker), 'nothing in a plan folder is run');
  } finally { process.env.TOOLKIT_PLANS_DIR = was; } }

fs.rmSync(tmp, { recursive: true, force: true });
console.log('test-land: passed');
