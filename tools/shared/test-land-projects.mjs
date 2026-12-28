#!/usr/bin/env node
// What a land does to the projects after its push (land-projects.mjs), end to end on the bench test-land.mjs uses, with
// stand-ins for the scripts it calls: each refusal and each state a project can be in. The real pieces together are
// test-land-contracts.mjs's.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { landBench } from './land-bench.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-land-projects-')));
process.env.TOOLKIT_LOCK_DIR = path.join(tmp, 'lock'); // set here, not in the bench: bin/check reads from a suite whose lock it takes
const { trainCalled, calledTo, land, main, git, wt, remoteHas, quiet } = await landBench(tmp);
const registered = path.join(tmp, 'round-trip-roots'); // (where the bench set TOOLKIT_ROUND_TRIP_ROOTS)

// a landing that moves derive re-derives each project's contracts after its push, from the landed tree, and commits
// only those files, so the derive and the contracts it makes move as one step (2026-12-01: projects re-derived by hand
// and pushed ahead of their land turned every other session's land red). The stand-ins keep the real scripts' command
// lines (projects.cjs homes; check-specs.cjs --inputs, and <dir>… --against --contracts --json; write.cjs --only):
// "derive" is the landed tree's derive.cjs and spec.cjs text, and a contract saying HAND is one neither derive made.
// tools/snapshot/check-specs.cjs --inputs names those two: a landing that moves neither asks no project to re-derive.
try {
  const put = (rel, text) => { fs.mkdirSync(path.dirname(path.join(main, rel)), { recursive: true }); fs.writeFileSync(path.join(main, rel), text); };
  put('tools/snapshot/projects.cjs', `const fs = require('fs'), path = require('path'); const root = process.env.TOOLKIT_PROJECTS_ROOT;
// (each listing's root logged, so a land that moves no derive is seen to list no public root)
if (process.argv[2] === 'stores' && process.env.TOOLKIT_STORES_LOG) fs.appendFileSync(process.env.TOOLKIT_STORES_LOG, root + '\\n');
if (process.argv[2] === 'stores') for (const p of fs.readdirSync(root).sort()) { const at = (process.env.TOOLKIT_WORKTREE || '').split('\\n').find((l) => l.startsWith(p + '=')), h = path.join(at ? at.slice(p.length + 1) : path.join(root, p), 'figma-design-system', 'snapshot', 'components');
  // (both note forms the real one prints for a store that cannot be checked: a layout not read, a store not there)
  console.log(p + '\\t' + (fs.existsSync(path.join(root, p, 'layout-bad')) ? 'layout not read: the snapshot-routing block is not valid JSON' : fs.existsSync(h) ? h : 'no store at ' + h)); }
// (the registered roots that hold the public mark, as the real one lists them)
if (process.argv[2] === 'roots' && process.argv[3] === '--public') { const f = process.env.TOOLKIT_ROUND_TRIP_ROOTS || ''; const l = f && fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\\n').filter(Boolean) : [];
  for (const r of l) if (fs.existsSync(path.join(r, '.round-trip-public'))) console.log(r); }\n`);
  put('tools/snapshot/check-specs.cjs', `const fs = require('fs'), path = require('path'); const args = process.argv.slice(2);
if (args[0] === '--inputs') { console.log('tools/component-contract/derive.cjs\\ntools/snapshot/spec.cjs'); process.exit(0); }
const now = ['component-contract/derive.cjs', 'snapshot/spec.cjs'].map((f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join('');
const out = {};
for (const dir of args.slice(0, args.findIndex((a) => a.startsWith('--')))) { const rederive = [], bad = [];
  for (const d of fs.readdirSync(dir).sort()) { const c = fs.readFileSync(path.join(dir, d, 'contract.json'), 'utf8'); if (c === now) continue; if (c.includes('HAND')) bad.push(d + ': neither'); else rederive.push(d); }
  out[path.resolve(dir)] = fs.existsSync(path.join(dir, '..', 'late')) ? { specs: 2, rederive: [], bad: ['no answer'], none: 'its derive ran over' } : { specs: 2, rederive, bad }; }
// (its start and end logged under its root; it goes on once a second check has started beside it, and the first root's
// once another has ended, or after 20 s where none does)
const log = process.env.TOOLKIT_CHECKS_LOG, root = process.env.TOOLKIT_PROJECTS_ROOT;
if (log) { const note = (w) => fs.appendFileSync(log, w + ' ' + root + '\\n'), seen = (w) => fs.readFileSync(log, 'utf8').split('\\n').filter((l) => l.startsWith(w + ' ')).length;
  note('start'); const until = Date.now() + 20000;
  while (Date.now() < until && (seen('start') < 2 || (root === process.env.TOOLKIT_CHECKS_LAST && !seen('end')))) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
  note('end'); }
// (a derive that never ends, under the check: its pid said)
if (process.env.TOOLKIT_CHECK_HANGS) require('child_process').spawnSync('sh', ['-c', 'echo $$ >> "$0"; exec sleep 300', process.env.TOOLKIT_CHECK_HANGS]);
if (fs.existsSync(path.join(root, 'no-answer'))) { console.error('its check broke'); process.exit(1); }
console.log(JSON.stringify(out));\n`);
  put('tools/component-contract/write.cjs', `const fs = require('fs'), path = require('path'); const dir = process.argv[2], only = process.argv.slice(4);
const now = ['component-contract/derive.cjs', 'snapshot/spec.cjs'].map((f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join('');
for (const d of fs.readdirSync(dir)) if (process.argv[3] !== '--only' || only.includes(d)) fs.writeFileSync(path.join(dir, d, 'contract.json'), now);\n`); // not-shared: a stand-in's text, run over stores in this suite's temp folder
  put('tools/component-contract/derive.cjs', 'd1\n');
  put('tools/snapshot/spec.cjs', 's1\n');
  git(main, 'add', 'tools'); git(main, 'commit', '-qm', 'stand-in snapshot tools'); git(main, 'push', '-q', 'origin', 'main');
  const projects = path.join(tmp, 'projects'), was = 'd1\ns1\n', now = 'd1\ns2\n';
  process.env.TOOLKIT_PROJECTS_ROOT = projects;
  // a project: its own repo and remote, two components whose contracts the base's derive made, and `ignore` for a store
  // its repo does not track; `contract` overrides one component's contract
  const project = (name, { ignore = false, contract = {} } = {}) => { const repo = path.join(projects, name);
    const origin = path.join(tmp, `${name}.git`), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
    execFileSync('git', ['init', '-q', '--bare', '-b', 'main', origin]);
    execFileSync('git', ['clone', '-q', origin, repo], { stdio: 'ignore' });
    for (const d of ['alpha', 'beta']) { fs.mkdirSync(path.join(comps, d), { recursive: true }); fs.writeFileSync(path.join(comps, d, 'figma.json'), '{}\n'); fs.writeFileSync(path.join(comps, d, 'contract.json'), contract[d] || was); }
    fs.writeFileSync(path.join(repo, 'notes.txt'), 'n\n');
    if (ignore) fs.writeFileSync(path.join(repo, '.gitignore'), 'figma-design-system/\n');
    git(repo, 'add', '.'); git(repo, 'commit', '-qm', 'start'); git(repo, 'push', '-q', 'origin', 'main');
    return { repo, origin, comps };
  };
  const read = (p, d) => fs.readFileSync(path.join(p.comps, d, 'contract.json'), 'utf8');
  const count = (p) => git(p.repo, 'rev-list', '--count', 'HEAD');
  const tracked = project('p1'), ignored = project('p2', { ignore: true }), dirty = project('p3'), hand = project('p4', { contract: { beta: 'HAND\n' } });
  const branch = project('p5'), refusing = project('p6'), foreign = project('p7'), posing = project('p8'), specced = project('p9');
  // p1 pushes nothing unless told where: the land names HEAD:main
  git(tracked.repo, 'config', 'push.default', 'nothing');
  // p7 holds a commit of another session's, not pushed: a push over it would part the two, so nothing is written there
  fs.writeFileSync(path.join(foreign.repo, 'notes.txt'), 'theirs\n'); git(foreign.repo, 'commit', '-qam', 'their work');
  // p8 holds a commit named like a re-derive that touches another file: never taken for one, never pushed by a land
  fs.writeFileSync(path.join(posing.repo, 'notes.txt'), 'posing\n'); git(posing.repo, 'commit', '-qam', 'Contracts re-derived after nothing');
  // p9 has an uncommitted spec: the contract would be derived from it
  fs.writeFileSync(path.join(specced.comps, 'alpha', 'figma.json'), '{"edited":true}\n');
  // p1 has another session's work in flight: an edited file and a staged one, neither committed by the land; its
  // pre-push hook records what a push runs under
  fs.writeFileSync(path.join(tracked.repo, 'notes.txt'), 'edited\n');
  fs.writeFileSync(path.join(tracked.repo, 'staged.txt'), 's\n'); git(tracked.repo, 'add', 'staged.txt');
  const pushEnv = path.join(tmp, 'push-env');
  fs.writeFileSync(path.join(tracked.repo, '.git', 'hooks', 'pre-push'), `#!/bin/sh\necho "$GIT_TERMINAL_PROMPT|$GIT_SSH_COMMAND" > "${pushEnv}"\n`, { mode: 0o755 });
  // p3 has uncommitted changes to a contract the land would rewrite
  fs.writeFileSync(path.join(dirty.comps, 'alpha', 'contract.json'), 'd1\ns1 local\n');
  // p5 is on a branch of its own: not its default branch, nothing written there
  git(branch.repo, 'checkout', '-q', '-b', 'feature');
  // p6's remote refuses this push: nothing of it is kept
  const hook = path.join(refusing.origin, 'hooks', 'pre-receive');
  fs.writeFileSync(hook, '#!/bin/sh\necho "refused for now" >&2\nexit 1\n', { mode: 0o755 });
  // p10's too; then its session commits, which no land pushes
  const stranded = project('p10'), hook10 = path.join(tmp, 'p10.git', 'hooks', 'pre-receive');
  fs.writeFileSync(hook10, '#!/bin/sh\nexit 1\n', { mode: 0o755 });
  // p11's layout cannot be read and p12 has no store yet: their note lines are bin/check's to say, never a store here
  fs.mkdirSync(path.join(projects, 'p11'), { recursive: true }); fs.writeFileSync(path.join(projects, 'p11', 'layout-bad'), '');
  fs.mkdirSync(path.join(projects, 'p12', 'figma-design-system'), { recursive: true });
  // p13 pins a toolkit commit: its contracts follow its pin (pin.mjs bump), never re-derived at another's land
  const pinnedP = project('p13');
  fs.writeFileSync(path.join(pinnedP.repo, 'snapshot.config.json'), JSON.stringify({ name: 'p13', toolkitPin: 'a'.repeat(40) }) + '\n');
  git(pinnedP.repo, 'add', '.'); git(pinnedP.repo, 'commit', '-qm', 'pinned'); git(pinnedP.repo, 'push', '-q', 'origin', 'main');
  // p14 pins one that is not a full commit (S28's review): said as such, and still left alone, as it asked to be pinned
  const shortP = project('p14');
  fs.writeFileSync(path.join(shortP.repo, 'snapshot.config.json'), JSON.stringify({ name: 'p14', toolkitPin: 'abc1234' }) + '\n');
  git(shortP.repo, 'add', '.'); git(shortP.repo, 'commit', '-qm', 'pinned short'); git(shortP.repo, 'push', '-q', 'origin', 'main');
  // p15's base derive gives no answer: said, never read as nothing to re-derive
  const lateP = project('p15'); fs.writeFileSync(path.join(lateP.comps, '..', 'late'), ''); git(lateP.repo, 'add', '.'); git(lateP.repo, 'commit', '-qm', 'late'); git(lateP.repo, 'push', '-q', 'origin', 'main');
  // p16's checkout is behind: its remote's main pins a commit, which the files here do not say yet
  const aheadP = project('p16'), there = path.join(tmp, 'there-p16');
  execFileSync('git', ['clone', '-q', aheadP.origin, there], { stdio: 'ignore' });
  fs.writeFileSync(path.join(there, 'snapshot.config.json'), JSON.stringify({ name: 'p16', toolkitPin: 'b'.repeat(40) }) + '\n');
  git(there, 'add', '.'); git(there, 'commit', '-qm', 'pinned elsewhere'); git(there, 'push', '-q', 'origin', 'main');
  // p17's contracts are all made by neither derive
  const allHand = project('p17', { contract: { alpha: 'HAND\n', beta: 'HAND\n' } });
  // lib1 is an outside library under a public root (round-trip's, one repo with no remote, as round-trip-libraries is),
  // which the land's reading gate holds to the base's derive: re-derived and committed there too, nothing to push
  // (report a450daac: left stale by a derive change, every later land was red on main's own state); another session's
  // uncommitted reading beside it stays as it was
  const pubRoot = path.join(tmp, 'public-libraries'), lib = path.join(pubRoot, 'lib1', 'figma-design-system', 'snapshot', 'components');
  // lib2, beside it, has an uncommitted contract: refused, left as it is; lib3, under a second public root on a branch
  // of its own, is never committed there, as a land reads that repo's default branch (trial.cjs judgedAt)
  const libStore = (root, name) => { const s = path.join(root, name, 'figma-design-system', 'snapshot', 'components');
    for (const d of ['alpha', 'beta']) { fs.mkdirSync(path.join(s, d), { recursive: true }); fs.writeFileSync(path.join(s, d, 'figma.json'), '{}\n'); fs.writeFileSync(path.join(s, d, 'contract.json'), was); }
    return s; };
  libStore(pubRoot, 'lib1'); const lib2 = libStore(pubRoot, 'lib2');
  fs.writeFileSync(path.join(pubRoot, '.round-trip-public'), ''); fs.writeFileSync(path.join(pubRoot, 'rounds.jsonl'), '{}\n');
  git(tmp, 'init', '-q', '-b', 'main', pubRoot); git(pubRoot, 'add', '.'); git(pubRoot, 'commit', '-qm', 'libraries');
  fs.writeFileSync(path.join(pubRoot, 'rounds.jsonl'), '{}\n{"theirs":1}\n');
  fs.writeFileSync(path.join(lib2, 'alpha', 'contract.json'), 'd1\ns1 local\n');
  const pubRoot2 = path.join(tmp, 'public-libraries-2'), lib3 = libStore(pubRoot2, 'lib3');
  fs.writeFileSync(path.join(libStore(pubRoot2, 'lib5'), '..', 'late'), ''); // (its base derive gives no answer, as p15's)
  fs.writeFileSync(path.join(pubRoot2, '.round-trip-public'), '');
  git(tmp, 'init', '-q', '-b', 'main', pubRoot2); git(pubRoot2, 'add', '.'); git(pubRoot2, 'commit', '-qm', 'libraries'); git(pubRoot2, 'checkout', '-q', '-b', 'feature');
  // a third public root, listed before them, whose check gives no answer: said for that root, and the others go on
  const mute = path.join(tmp, 'public-libraries-mute'), lib4 = libStore(mute, 'lib4');
  for (const f of ['.round-trip-public', 'no-answer']) fs.writeFileSync(path.join(mute, f), '');
  fs.writeFileSync(registered, `${mute}\n${pubRoot}\n${pubRoot2}\n`);
  const V = wt('n15'), V2 = wt('n15b');
  fs.writeFileSync(path.join(V, 'tools', 'snapshot', 'spec.cjs'), 's2\n'); git(V, 'commit', '-qam', 'spec: a moved field');
  fs.writeFileSync(path.join(V, 'n15.txt'), 'n15\n'); git(V, 'add', 'n15.txt'); git(V, 'commit', '-qm', 'n15: a later commit');
  // a second branch in the same batch: its own bin/land, a waiter, is told what the landing re-derived
  fs.writeFileSync(path.join(V2, 'n15b.txt'), 'n15b\n'); git(V2, 'add', 'n15b.txt'); git(V2, 'commit', '-qm', 'n15b');
  fs.mkdirSync(path.join(main, '.git', 'land-queue')); // (no land has queued here before)
  fs.writeFileSync(path.join(main, '.git', 'land-queue', 'worktree-n15b'), JSON.stringify({ branch: 'worktree-n15b', sha: git(V2, 'rev-parse', 'HEAD'), at: Date.now() + 1000 }));
  const v2sha = git(V2, 'rev-parse', 'HEAD');
  // (report c5e778e3: the roots were checked one after another while the land held its slot)
  const checksLog = path.join(tmp, 'checks-log'), slotsAt = process.env.TOOLKIT_LOCK_SLOTS;
  Object.assign(process.env, { TOOLKIT_CHECKS_LOG: checksLog, TOOLKIT_CHECKS_LAST: projects, TOOLKIT_LOCK_SLOTS: '2' });
  let r = await quiet(() => land(V));
  delete process.env.TOOLKIT_CHECKS_LOG; delete process.env.TOOLKIT_CHECKS_LAST;
  if (slotsAt === undefined) delete process.env.TOOLKIT_LOCK_SLOTS; else process.env.TOOLKIT_LOCK_SLOTS = slotsAt;
  assert.equal(r.code, 0, r.out);
  assert.equal(remoteHas('tools/snapshot/spec.cjs'), 's2', 'the toolkit landed first');
  const checks = fs.readFileSync(checksLog, 'utf8').trim().split('\n').map((l) => l.split(' '));
  assert.deepEqual(checks.filter(([w]) => w === 'start').map(([, at]) => at).sort(), [projects, mute, pubRoot, pubRoot2].sort(), 'each root is checked once');
  let running = 0; const most = Math.max(...checks.map(([w]) => (running += w === 'start' ? 1 : -1)));
  assert.equal(most, 2, `the roots are checked side by side, as many as the lock has slots: ${checks.join(' | ')}`);
  assert.notEqual(checks.find(([w]) => w === 'end')[1], projects, 'the first root answers after another');
  assert.ok(r.out.includes(`contracts not re-derived under ${mute}: the check gave no answer (its check broke)`), r.out);
  assert.equal(fs.readFileSync(path.join(lib4, 'alpha', 'contract.json'), 'utf8'), was, r.out);
  const saidAt = [`under ${mute}:`, 'p1: alpha, beta re-derived', 'lib1: alpha, beta re-derived', 'lib3: alpha, beta re-derived'].map((s) => r.out.indexOf(s));
  assert.ok(saidAt.every((n, i) => n >= 0 && (!i || n > saidAt[i - 1])), `said in the roots' order, whichever answered first: ${r.out}`);
  assert.doesNotMatch(r.out, /p1[12]:/, `a note line is no store: ${r.out}`);
  // p1: one commit on its remote, only the two contracts, the subject and trailer of what moved
  const p1 = (...a) => git(tracked.origin, ...a);
  assert.equal(p1('log', '-1', '--format=%s', 'main'), 'Contracts re-derived after spec: a moved field', r.out);
  assert.match(p1('log', '-1', '--format=%b', 'main'), /^Toolkit: tools\/snapshot\/spec\.cjs$/m, p1('log', '-1', '--format=%b', 'main'));
  assert.deepEqual(p1('show', '--name-only', '--format=', 'main').split('\n').sort(), ['figma-design-system/snapshot/components/alpha/contract.json', 'figma-design-system/snapshot/components/beta/contract.json']);
  assert.equal(p1('show', 'main:figma-design-system/snapshot/components/alpha/contract.json'), 'd1\ns2');
  assert.equal(execFileSync('git', ['-C', tracked.repo, 'status', '--porcelain'], { encoding: 'utf8' }), ' M notes.txt\nA  staged.txt\n', 'the other session\'s work stays as it was, uncommitted');
  assert.match(r.out, /p1: alpha, beta re-derived, committed and pushed/, r.out);
  assert.equal(fs.readFileSync(pushEnv, 'utf8').trim(), '0|ssh -o BatchMode=yes -o ConnectTimeout=10', 'a push never waits on a prompt');
  // p2: its store ignored, so on no branch: said, nothing written or committed
  assert.equal(read(ignored, 'beta'), was);
  assert.equal(count(ignored), '1', 'nothing committed');
  assert.match(r.out, /p2: its store is not on main \(untracked, ignored or on another branch\): alpha, beta not re-derived, nothing written: node /, r.out);
  // p3: uncommitted changes to those paths: pushed from the worktree, its checkout left as it is, said
  assert.equal(read(dirty, 'alpha'), 'd1\ns1 local\n', 'its uncommitted file is untouched');
  assert.equal(read(dirty, 'beta'), was);
  assert.equal(count(dirty), '1'); assert.equal(git(dirty.origin, 'rev-list', '--count', 'main'), '2');
  assert.match(r.out, /p3: alpha, beta re-derived, committed and pushed; its checkout stays where it was \(.*\): commit or drop the uncommitted changes, then git -C \S+ pull --ff-only origin main/, r.out);
  // p4: the contract neither derive made is said on its own and left; the other is re-derived and committed alone
  assert.equal(read(hand, 'beta'), 'HAND\n');
  assert.equal(read(hand, 'alpha'), now);
  assert.deepEqual(git(hand.origin, 'show', '--name-only', '--format=', 'main').split('\n'), ['figma-design-system/snapshot/components/alpha/contract.json']);
  assert.match(r.out, /p4: left as it is, 1 contract\(s\) the landed derive cannot account for: beta: neither/, r.out);
  // p13: pinned: nothing written, nothing committed, said
  assert.equal(read(pinnedP, 'alpha'), was); assert.equal(count(pinnedP), '2');
  assert.match(r.out, /p13: pins the toolkit at aaaaaaaaaa: its contracts follow its pin, not re-derived here/, r.out);
  assert.equal(read(shortP, 'alpha'), was); assert.equal(count(shortP), '2');
  assert.match(r.out, /p14: pins toolkit "abc1234", not a full commit: its contracts left alone, not re-derived here; set one with tools\/project-check\/pin\.mjs/, r.out);
  assert.match(r.out, /p15: no answer: its derive ran over: its contracts not re-derived; node tools\/snapshot\/check-specs\.cjs \S+ --against [0-9a-f]{10} asks again/, r.out);
  assert.equal(git(aheadP.origin, 'rev-list', '--count', 'main'), '2', `a project pinned on the branch its contracts go to is left alone, though its checkout is behind the pin: ${r.out}`);
  assert.match(r.out, /p16: pins the toolkit at bbbbbbbbbb: its contracts follow its pin, not re-derived here/, 'the pin its branch holds is said');
  assert.equal(read(allHand, 'alpha'), 'HAND\n');
  assert.match(r.out, /p17: 2 contract\(s\) the landed derive cannot account for, left as they are$/m, 'a store neither derive made any contract of is said, with the count');
  assert.ok(r.out.includes(`its contracts not re-derived; TOOLKIT_PROJECTS_ROOT=${pubRoot2} node tools/snapshot/check-specs.cjs ${path.join(pubRoot2, 'lib5')}`), `a public library's command by hand names its root: ${r.out}`);
  // p5: not on its default branch: its main pushed, its checkout and its branch left, said
  assert.equal(read(branch, 'alpha'), was);
  assert.equal(count(branch), '1');
  assert.match(r.out, /p5: alpha, beta re-derived, committed and pushed; its checkout stays where it was \(main is not checked out\): git -C \S+ fetch origin main:main/, r.out);
  // p6: the push refused: nothing kept, said
  assert.equal(count(refusing), '1'); assert.equal(read(refusing, 'alpha'), was);
  assert.match(r.out, /p6: the push was refused \(.*refused for now.*\): alpha, beta not re-derived, nothing committed; node /, r.out);
  // p7, p8: a commit of their own its remote does not hold: nothing is pushed for it, said
  assert.equal(read(foreign, 'alpha'), was); assert.equal(count(foreign), '2');
  assert.match(r.out, /p7: its main holds 1 commit\(s\) origin does not: alpha, beta not re-derived, nothing committed; once its session has pushed them \(git -C \S+ push origin main\): node /, r.out);
  for (const p of [foreign, posing]) assert.equal(git(p.origin, 'rev-list', '--count', 'main'), '1', `nothing pushed over their commit: ${r.out}`);
  assert.equal(read(posing, 'alpha'), was);
  assert.equal(git(posing.origin, 'show', 'main:notes.txt'), 'n', r.out);
  // p9: derived from its committed spec, the uncommitted one kept
  assert.match(r.out, /p9: alpha, beta re-derived, committed and pushed$/m, r.out);
  assert.equal(git(specced.repo, 'status', '--porcelain'), 'M figma-design-system/snapshot/components/alpha/figma.json');
  // lib1: re-derived under its public root and committed in its repo alone, the other session's file left uncommitted
  assert.equal(fs.readFileSync(path.join(lib, 'alpha', 'contract.json'), 'utf8'), now, r.out);
  assert.equal(git(pubRoot, 'log', '-1', '--format=%s'), 'Contracts re-derived after spec: a moved field', r.out);
  assert.deepEqual(git(pubRoot, 'show', '--name-only', '--format=').split('\n').sort(), ['lib1/figma-design-system/snapshot/components/alpha/contract.json', 'lib1/figma-design-system/snapshot/components/beta/contract.json']);
  assert.deepEqual(git(pubRoot, 'status', '--porcelain').split('\n').map((l) => l.trim()).sort(), ['M lib2/figma-design-system/snapshot/components/alpha/contract.json', 'M rounds.jsonl'], 'the other session\'s work stays as it was, uncommitted');
  assert.match(r.out, /lib1: alpha, beta re-derived and committed; no remote to push to/, r.out);
  // lib2: its uncommitted contract refused and untouched, nothing of it written
  assert.equal(fs.readFileSync(path.join(lib2, 'alpha', 'contract.json'), 'utf8'), 'd1\ns1 local\n', r.out);
  assert.equal(fs.readFileSync(path.join(lib2, 'beta', 'contract.json'), 'utf8'), was, r.out);
  assert.match(r.out, /lib2: main could not be moved to it \(.*\): alpha, beta not re-derived, nothing committed; commit or drop the uncommitted changes, then TOOLKIT_PROJECTS_ROOT=/, r.out);
  // lib3: no remote, on a branch of its own: its main moved, checked out nowhere, the branch and its files left
  assert.equal(fs.readFileSync(path.join(lib3, 'alpha', 'contract.json'), 'utf8'), was, r.out);
  assert.equal(git(pubRoot2, 'rev-list', '--count', 'HEAD'), '1', r.out);
  assert.equal(git(pubRoot2, 'rev-list', '--count', 'main'), '2', r.out);
  assert.match(r.out, /lib3: alpha, beta re-derived and committed; no remote to push to/, r.out);
  // the waiter of the batch's other branch is told the same lines
  // (its outcome carries them, and a bin/land waiting on it says them, once)
  const v2 = { branch: 'worktree-n15b', sha: v2sha };
  const kept = JSON.parse(fs.readFileSync(path.join(main, '.git', 'land-queue', '.outcomes', `worktree-n15b@${v2.sha}`), 'utf8'));
  assert.ok(kept.said?.some((l) => /p1: alpha, beta re-derived, committed and pushed/.test(l)), JSON.stringify(kept));
  const { settledForTest } = await import('./land.mjs');
  const told = await quiet(() => settledForTest(main, v2));
  assert.equal(told.code, 'landed', told.out);
  assert.match(told.out, /p1: alpha, beta re-derived, committed and pushed/, `the waiter sees them: ${told.out}`);
  assert.equal(told.out.split('\n').filter((l) => /p1: alpha/.test(l)).length, 1, told.out);
  // a landing that moves a tool derive does not read re-derives nothing; a re-derive commit a land once left on a
  // project's main is said, never pushed
  fs.rmSync(hook); fs.rmSync(hook10);
  fs.writeFileSync(path.join(stranded.repo, 'notes.txt'), 'theirs\n'); git(stranded.repo, 'commit', '-qam', 'their work');
  const before = git(tracked.origin, 'rev-parse', 'main');
  const W = wt('n16'); fs.writeFileSync(path.join(W, 'tools', 'unread.txt'), 'n16\n'); git(W, 'add', 'tools'); git(W, 'commit', '-qm', 'n16');
  // (lib1 made stale again: a land that moves no derive lists no public root, so touches none of its stores)
  fs.writeFileSync(path.join(lib, 'alpha', 'contract.json'), was); git(pubRoot, 'commit', '-qm', 'stale again', '--', path.join(lib, 'alpha', 'contract.json'));
  const storesLog = path.join(tmp, 'stores-log'); process.env.TOOLKIT_STORES_LOG = storesLog;
  r = await quiet(() => land(W));
  delete process.env.TOOLKIT_STORES_LOG;
  assert.ok(!fs.readFileSync(storesLog, 'utf8').split('\n').some((l) => l === pubRoot || l === pubRoot2), `no public root listed: ${fs.readFileSync(storesLog, 'utf8')}`);
  assert.equal(fs.readFileSync(path.join(lib, 'alpha', 'contract.json'), 'utf8'), was, r.out);
  assert.equal(git(pubRoot, 'log', '-1', '--format=%s'), 'stale again', r.out);
  const quietLand = r;
  // a push stopped at its limit: the remote is asked what it holds. Its three projects, under a root of their own: one whose
  // remote took it and answers late, one stopped before it was sent, one whose remote is gone when asked
  { const root = path.join(tmp, 'slow-pushes');
    const slow = Object.fromEntries(['q1', 'q2', 'q3'].map((n) => { const p = project(n); fs.mkdirSync(root, { recursive: true }); const repo = path.join(root, n); fs.renameSync(p.repo, repo); return [n, { ...p, repo }]; }));
    fs.writeFileSync(path.join(slow.q1.origin, 'hooks', 'post-receive'), '#!/bin/sh\nsleep 60\n', { mode: 0o755 });
    fs.writeFileSync(path.join(slow.q2.repo, '.git', 'hooks', 'pre-push'), '#!/bin/sh\nsleep 60\n', { mode: 0o755 });
    fs.writeFileSync(path.join(slow.q3.origin, 'hooks', 'post-receive'), `#!/bin/sh\nmv "${slow.q3.origin}" "${slow.q3.origin}.away"\nsleep 60\n`, { mode: 0o755 });
    const S = wt('n18'), rootsWere = fs.readFileSync(registered, 'utf8');
    fs.writeFileSync(path.join(S, 'tools', 'snapshot', 'spec.cjs'), 's2b\n'); git(S, 'commit', '-qam', 'spec: moved between');
    fs.writeFileSync(registered, ''); Object.assign(process.env, { TOOLKIT_PROJECTS_ROOT: root, TOOLKIT_LAND_PUSH_MS: '6000' });
    const s = await quiet(() => land(S));
    delete process.env.TOOLKIT_LAND_PUSH_MS; process.env.TOOLKIT_PROJECTS_ROOT = projects; fs.writeFileSync(registered, rootsWere);
    assert.equal(git(slow.q1.origin, 'rev-list', '--count', 'main'), '2', s.out);
    assert.match(s.out, /q1: alpha, beta re-derived, committed and pushed \(the push was stopped after 6 s, and origin holds it\)/, `a push stopped at its limit that the remote took is said as pushed: ${s.out}`);
    assert.match(s.out, /q2: the push was stopped after 6 s, and origin does not hold it: alpha, beta not re-derived, nothing committed; node /, `a push stopped before it was sent is said as stopped: ${s.out}`);
    assert.match(s.out, /q3: the push was stopped after 6 s, and origin did not say whether it holds it \(.*\): git -C \S+ ls-remote origin refs\/heads\/main names [0-9a-f]{10} if it does; if not: node /, `a remote that does not answer is said as unknown: ${s.out}`); }
  // a land ended by a signal while a derive runs after its push: the derive ends with it
  { const K = wt('n19'), hung = path.join(tmp, 'hung');
    fs.writeFileSync(path.join(K, 'tools', 'snapshot', 'spec.cjs'), 's2c\n'); git(K, 'commit', '-qam', 'spec: moved once more');
    const c = spawn(process.execPath, ['--input-type=module', '-e', `const { land } = await import(${JSON.stringify(path.join(HERE, 'land.mjs'))}); process.exit(await land(${JSON.stringify(K)}));`], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TOOLKIT_CHECK_HANGS: hung } });
    let said = ''; for (const o of [c.stdout, c.stderr]) o.on('data', (d) => { said += d; });
    const closed = new Promise((res) => c.on('exit', (code, sig) => res(sig || code)));
    while (!fs.existsSync(hung) && c.exitCode === null) await new Promise((res) => setTimeout(res, 50));
    await new Promise((res) => setTimeout(res, 300)); // (its pid written)
    c.kill('SIGTERM'); const by = await closed;
    const pid = Number(fs.readFileSync(hung, 'utf8').trim().split('\n')[0]), gone = () => { try { process.kill(pid, 0); return false; } catch { return true; } };
    for (const t = Date.now(); !gone() && Date.now() - t < 3000;) await new Promise((res) => setTimeout(res, 50));
    const left = !gone(); if (left) process.kill(pid, 'SIGKILL');
    assert.ok(!left, `a derive running after the push ends with a land ended by SIGTERM: ${said}`);
    assert.equal(by, 'SIGTERM', said); }
  // a derive that never ends: the check is stopped with it at the one bound all projects share, and they are named in a line
  const X = wt('n17'), hangs = path.join(tmp, 'hangs');
  fs.writeFileSync(path.join(X, 'tools', 'snapshot', 'spec.cjs'), 's3\n'); git(X, 'commit', '-qam', 'spec: moved again');
  Object.assign(process.env, { TOOLKIT_CHECK_HANGS: hangs, TOOLKIT_AFTER_STEPS_MS: '15000' });
  const n = trainCalled(), t0 = Date.now(), cut = await quiet(() => land(X));
  delete process.env.TOOLKIT_CHECK_HANGS; delete process.env.TOOLKIT_AFTER_STEPS_MS;
  assert.equal(cut.code, 0, cut.out);
  assert.ok(Date.now() - t0 < 200000, 'the land waited for the derive');
  assert.match(cut.out, /not reached in the 15 s all projects share after a push: p1, .*\blib1, .*: contracts not re-derived; node /, cut.out);
  assert.equal(cut.out.split('\n').filter((l) => /not reached in the/.test(l)).length, 1, cut.out);
  assert.ok(cut.out.includes(`; TOOLKIT_PROJECTS_ROOT=${pubRoot} before it for lib1`), `the command by hand names a public library's root: ${cut.out}`);
  assert.equal(git(tracked.origin, 'rev-parse', 'main'), before, cut.out);
  const pids = fs.readFileSync(hangs, 'utf8').trim().split('\n').map(Number);
  assert.ok(pids.length && pids.every((p) => { try { process.kill(p, 0); return false; } catch { return true; } }), `a derive left running: ${pids}`);
  assert.equal(await calledTo(n + 1), n + 1, 'the call this last land starts in the background is over before its folder goes');
  r = quietLand;
  assert.equal(r.code, 0, r.out);
  assert.equal(git(tracked.origin, 'rev-parse', 'main'), before);
  assert.doesNotMatch(r.out, /alpha, beta re-derived|uncommitted changes/, r.out);
  assert.equal(git(stranded.origin, 'rev-list', '--count', 'main'), '1', 'nothing of p10 pushed');
  assert.equal(git(posing.origin, 'show', 'main:notes.txt'), 'n', 'a commit only named like a re-derive is never pushed');
  assert.match(r.out, /p8: 1 commit\(s\) of re-derived contracts not pushed: git -C (\S+) pull --rebase && git -C \1 push/, r.out);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log('test-land-projects: passed');
