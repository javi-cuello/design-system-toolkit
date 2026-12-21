#!/usr/bin/env node
// train.mjs, end to end in a scratch repo with its own remote: fronts marked ready on the push gate's review record,
// their evals stopped; each front handed to bin/land (a stub: TOOLKIT_TRAIN_LAND, queueing and landing as bin/land does,
// under the measuring lock's first slot) while the train gathers them; a front squashed where its replay conflicts but
// its merge with main is clean, one skipped where neither, a front-vs-front pair named; each lander's outcome read; the
// stage's measure and exit from the plan run in the main checkout; flat measures; --watch; the causes table; status
// reads make no state.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { treeSig, diffSig } from '../claude-hooks/gates.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), TRAIN = path.join(HERE, 'train.mjs');
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-train-')));
const SESSION = 'test-train-session';
const env = {
  ...process.env, TOOLKIT_STATE_DIR: path.join(tmp, 'state'), TOOLKIT_LOCK_DIR: path.join(tmp, 'lock'), TOOLKIT_LOCK_SLOTS: '1',
  TOOLKIT_TRAIN_LAND: path.join(tmp, 'land.mjs'), TOOLKIT_TRAIN_POLL: '200', CLAUDE_CODE_SESSION_ID: SESSION,
  TOOLKIT_PROJECTS_ROOT: path.join(tmp, 'no-projects'), TOOLKIT_ROUND_TRIP_ROOTS: path.join(tmp, 'roots'),
  TRAIN_T: tmp, TOOLKIT_TRAIN_MJS: TRAIN, GIT_AUTHOR_NAME: 't', GIT_COMMITTER_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_EMAIL: 't@t',
};
delete env.TOOLKIT_LOCK_HELD; // (the children's env: a lander would think the train's lock its own)
Object.assign(process.env, env); // the lock and state this test touches are its own
delete process.env.TOOLKIT_LOCK_HELD; // under bin/land it is set, and Object.assign keeps it: hold() here would think the lock already held
fs.mkdirSync(path.join(tmp, 'no-projects'));

const remote = path.join(tmp, 'remote.git'), main = path.join(tmp, 'main');
const git = (dir, ...a) => execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
execFileSync('git', ['init', '-q', '--bare', '-b', 'main', remote]);
execFileSync('git', ['clone', '-q', remote, main], { stdio: 'ignore' });
// the stub bin/land <branch>: logs the branch, its tip, whether it inherited a lock hold and who held the lock's first
// slot as it started; ${tmp}/mode-<branch> says what becomes of it: landed (default: replayed onto origin/main as
// bin/land replays, pushed, the main checkout moved on), red or refused (an outcome, no land), unqueued (exits before
// queueing, as a red quick check does) or pending (exits still queued)
fs.writeFileSync(path.join(tmp, 'land.mjs'), `#!/usr/bin/env node
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { replay } from ${JSON.stringify(path.join(HERE, 'land.mjs'))};
import { hold, holder, release } from ${JSON.stringify(path.join(HERE, 'lock.mjs'))};
const git = (d, ...a) => execFileSync('git', ['-C', d, ...a], { encoding: 'utf8' }).trim();
const T = process.env.TRAIN_T, branch = process.argv[2], main = process.cwd(), sha = git(main, 'rev-parse', 'refs/heads/' + branch);
fs.appendFileSync(path.join(T, 'lands'), \`\${branch} \${sha} held=\${process.env.TOOLKIT_LOCK_HELD || ''} first=\${holder({ first: true })?.what || ''}\\n\`);
const mode = (() => { try { return fs.readFileSync(path.join(T, 'mode-' + branch), 'utf8').trim(); } catch { return 'landed'; } })();
if (mode === 'unqueued') { console.log('quick check red'); process.exit(1); }
const q = path.join(git(main, 'rev-parse', '--path-format=absolute', '--git-common-dir'), 'land-queue');
fs.mkdirSync(path.join(q, '.outcomes'), { recursive: true });
fs.writeFileSync(path.join(q, encodeURIComponent(branch)), JSON.stringify({ branch, sha, at: Date.now() }));
if (mode === 'pending') process.exit(1);
await hold('bin/land ' + branch, { first: true, say: () => {} });
if (mode === 'landed') {
  git(main, 'fetch', '-q', 'origin');
  const d = path.join(T, 'land-' + process.pid); git(main, 'worktree', 'add', '-q', '--detach', d, 'origin/main');
  replay(d, git(main, 'rev-parse', 'origin/main'), [{ branch, sha }]); git(d, 'push', '-q', 'origin', 'HEAD:refs/heads/main');
  git(main, 'worktree', 'remove', '--force', d); git(main, 'fetch', '-q', 'origin');
  if (git(main, 'branch', '--show-current') === 'main') git(main, 'merge', '-q', '--ff-only', 'origin/main');
}
fs.writeFileSync(path.join(q, '.outcomes', encodeURIComponent(branch) + '@' + sha), JSON.stringify({ outcome: mode, at: Date.now() }));
fs.rmSync(path.join(q, encodeURIComponent(branch)), { force: true });
release(); process.exit(mode === 'landed' ? 0 : 1);
`, { mode: 0o755 });
fs.writeFileSync(path.join(main, '.gitignore'), '.claude/\n');
for (const d of ['a', 'b', 'c']) { fs.mkdirSync(path.join(main, 'tools', d), { recursive: true }); fs.writeFileSync(path.join(main, 'tools', d, 'x.txt'), `${d}\n`); }
git(main, 'add', '.'); git(main, 'commit', '-qm', 'base'); git(main, 'push', '-q', 'origin', 'main');

const train = (cwd, ...a) => { const r = spawnSync(process.execPath, [TRAIN, ...a], { cwd, env, encoding: 'utf8' }); return { code: r.status, out: `${r.stdout}${r.stderr}` }; };
const wt = (name) => { const d = path.join(main, '.claude', 'worktrees', name); git(main, 'worktree', 'add', '-q', '-b', `worktree-${name}`, d, 'origin/main'); return d; };
const edit = (dir, file, text, msg) => { fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true }); fs.writeFileSync(path.join(dir, file), text); git(dir, 'add', file); git(dir, 'commit', '-qm', msg || `${file}: ${text.trim()}`); }; // not-shared: dir is always a worktree under tmp
const lines = (f) => (fs.existsSync(path.join(tmp, f)) ? fs.readFileSync(path.join(tmp, f), 'utf8').split('\n').filter(Boolean) : []);
const state = path.join(env.TOOLKIT_STATE_DIR, 'train', `main-${crypto.createHash('sha1').update(main).digest('hex').slice(0, 8)}`);
const runsLog = () => fs.readFileSync(path.join(state, 'runs.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const reset = () => { for (const f of fs.readdirSync(tmp)) if (f === 'lands' || f.startsWith('mode-')) fs.rmSync(path.join(tmp, f), { force: true }); };
// the push gate's record: a review round of each tree named, of the tree as it stands (its shape as gates.mjs keeps it)
const reviewedAt = (at, ...dirs) => {
  const f = path.join(env.TOOLKIT_STATE_DIR, `toolkit-gates-${SESSION}.json`), st = (() => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return { rounds: {} }; } })();
  for (const d of dirs) st.rounds[fs.realpathSync(d)] = { n: 1, last: new Date(at).toISOString(), sig: treeSig(d), diff: diffSig(d), ids: ['t'], msgs: [] };
  fs.mkdirSync(env.TOOLKIT_STATE_DIR, { recursive: true }); fs.writeFileSync(f, JSON.stringify(st)); // not-shared: the state folder is under tmp
};
const reviewed = (...dirs) => reviewedAt(Date.now(), ...dirs);
const mode = (name, m) => fs.writeFileSync(path.join(tmp, `mode-worktree-${name}`), m);
const until = async (f) => { for (let i = 0; i < 200; i++) { const v = f(); if (v) return v; await new Promise((r) => setTimeout(r, 50)); } return f(); };

// reading makes no state: status, the summary and next on a repo the train never wrote
{ const r = train(main, 'status');
  assert.equal(r.code, 0, r.out); assert.match(r.out, /stage: not read \(no plan at/, r.out);
  assert.ok(!fs.existsSync(path.join(env.TOOLKIT_STATE_DIR, 'train')), 'a status read made the state folder'); }

// ready reads the front's commit messages as bin/land's check would (messages-check.sh): a commit touching a file
// resting on the browser with no Browser-facts: trailer is refused, the check's own finding said, nothing marked; the
// message reworded, it is marked (2026-12-18: four lands bounced on messages, each found 20 minutes in)
// (main holds the scan's own file, its start: a branch begun before it is only warned, gate-base.mjs)
{ edit(main, 'tools/toolkit-check/facts-unread.mjs', '// the scan\'s start\n', 'the facts scan'); git(main, 'push', '-q', 'origin', 'main');
  const pf = wt('pf'); edit(pf, 'tools/shared/cdp.mjs', '// a driver\n', 'the driver');
  reviewed(pf);
  let r = train(pf, 'ready');
  assert.equal(r.code, 2, r.out); assert.match(r.out, /not marked: its commit messages[^]*with no Browser-facts: trailer/, r.out);
  assert.match(r.out, /^train: not marked: its commit messages, as bin\/land would read them:/m, r.out); // (bin/land's words as they are, and the one next step)
  assert.ok(!fs.existsSync(path.join(state, 'ready', 'worktree-pf.json')), 'a refused front was marked');
  git(pf, 'commit', '-q', '--amend', '-m', 'the driver\n\nBrowser-facts: none — a test driver');
  reviewed(pf); r = train(pf, 'ready'); assert.equal(r.code, 0, r.out);
  fs.rmSync(path.join(state, 'ready', 'worktree-pf.json')); }

// ready: refused on main and without the push gate's review round; marked once it holds one, its evals stopped; a later
// commit un-readies it
{ const a = wt('a'); edit(a, 'tools/a/x.txt', 'a2\n');
  let r = train(main, 'ready'); assert.equal(r.code, 2, r.out); assert.match(r.out, /main is not a front/, r.out);
  r = train(a, 'ready');
  assert.equal(r.code, 2, r.out); assert.match(r.out, /not marked: the push gate holds no review round of .*worktrees\/a in this session/, r.out);
  fs.mkdirSync(path.join(a, 'tools', 'x'), { recursive: true }); fs.writeFileSync(path.join(a, 'tools', 'x', 'eval.mjs'), 'setInterval(() => {}, 1000);\n');
  const ev = spawn(process.execPath, [path.join(a, 'tools', 'x', 'eval.mjs')], { cwd: a, stdio: 'ignore' });
  const gone = new Promise((res) => ev.on('exit', (c, s) => res(s)));
  await new Promise((res) => setTimeout(res, 300));
  // a round over a day old is none; a round of the tree before a later change is of another tree
  reviewedAt(Date.now() - 25 * 3600 * 1000, a);
  r = train(a, 'ready'); assert.equal(r.code, 2, r.out); assert.match(r.out, /no review round of .*worktrees\/a in this session within a day/, r.out);
  fs.writeFileSync(path.join(a, 'tools', 'x', 'note.txt'), 'x\n'); reviewed(a); fs.writeFileSync(path.join(a, 'tools', 'x', 'note.txt'), 'built after the review\n');
  r = train(a, 'ready'); assert.equal(r.code, 2, r.out); assert.match(r.out, /worktrees\/a has changed since its review round 1 .*ready needs a review of the tree as it is now/, r.out);
  fs.rmSync(path.join(a, 'tools', 'x', 'note.txt')); reviewed(a);
  r = train(a, 'ready');
  assert.equal(r.code, 0, r.out); assert.match(r.out, /worktree-a ready at [0-9a-f]{8} \(1 ready; review round 1\)\. next: bin\/train run/, r.out);
  assert.match(r.out, new RegExp(`stopped its eval \\(pid ${ev.pid}\\)`), r.out);
  assert.equal(await gone, 'SIGTERM');
  fs.rmSync(path.join(a, 'tools', 'x'), { recursive: true });
  edit(a, 'tools/a/y.txt', 'later\n');
  r = train(main, 'status'); assert.match(r.out, /worktree-a [0-9a-f]{8} marked .*committed on since .*mark again/, r.out);
  r = train(main, 'run');
  assert.equal(r.code, 0, r.out); assert.match(r.out, /worktree-a skipped: committed on since marked/, r.out);
  assert.match(r.out, /0 ready, under the batch of 3: nothing lands\. next: .*bin\/train run --now/, r.out);
  assert.deepEqual(lines('lands'), []);
  reviewed(a); assert.equal(train(a, 'ready').code, 0);
  // a train folder that is not a worktree is refused, never built on
  fs.mkdirSync(path.join(main, '.claude', 'worktrees', 'train'), { recursive: true });
  r = train(main, 'run', '--now');
  assert.equal(r.code, 1, r.out); assert.match(r.out, /worktrees\/train is a folder, not the train's worktree: move it aside/, r.out);
  assert.deepEqual(lines('lands'), []);
  fs.rmSync(path.join(main, '.claude', 'worktrees', 'train'), { recursive: true });
  // a front checked out in the main checkout: marked, but no eval stopped, every worktree's being under it
  git(main, 'switch', '-q', '-c', 'front-main'); edit(main, 'tools/c/fm.txt', 'fm\n'); reviewed(main);
  fs.mkdirSync(path.join(a, 'tools', 'x'), { recursive: true }); fs.writeFileSync(path.join(a, 'tools', 'x', 'eval.mjs'), 'setInterval(() => {}, 1000);\n');
  const ev2 = spawn(process.execPath, [path.join(a, 'tools', 'x', 'eval.mjs')], { cwd: a, stdio: 'ignore' });
  await new Promise((res) => setTimeout(res, 300));
  r = train(main, 'ready');
  assert.equal(r.code, 0, r.out); assert.match(r.out, /front-main ready at/, r.out); assert.doesNotMatch(r.out, /stopped its eval/, r.out);
  assert.equal(ev2.exitCode, null, 'an eval in another worktree was stopped'); ev2.kill();
  fs.rmSync(path.join(a, 'tools', 'x'), { recursive: true }); fs.rmSync(path.join(state, 'ready', 'front-main.json'));
  git(main, 'switch', '-q', 'main'); git(main, 'branch', '-q', '-D', 'front-main'); }

// ready after a change to commit messages alone: an amend of the message, an empty commit, or a rebase onto a later
// main whose diff is the one reviewed is marked with no new round, said; a change to the diff still needs one (2026-12-18:
// each forced a fresh review round)
{ const m = wt('msg'); edit(m, 'tools/c/msg.txt', 'msg\n'); reviewed(m);
  git(m, 'commit', '-q', '--amend', '-m', 'tools/c/msg.txt: the message reworded');
  let r = train(m, 'ready');
  assert.equal(r.code, 0, r.out); assert.match(r.out, /its diff against origin\/main is the one review round 1 read \(diff [0-9a-f]{8}\): only commit messages or the base moved, no new review/, r.out);
  git(m, 'commit', '-q', '--allow-empty', '-m', 'an empty commit');
  assert.equal(train(m, 'ready').code, 0, 'an empty commit needs no new round');
  fs.writeFileSync(path.join(main, 'tools', 'a', 'moved.txt'), 'main moved\n'); git(main, 'add', 'tools/a/moved.txt'); git(main, 'commit', '-qm', 'main moves'); git(main, 'push', '-q', 'origin', 'main');
  git(m, 'fetch', '-q', 'origin'); git(m, 'rebase', '-q', 'origin/main');
  assert.equal(train(m, 'ready').code, 0, 'a rebase onto a later main, its diff the one reviewed, needs no new round');
  // a change to whitespace alone is a change: git patch-id drops whitespace, which let one through (review of 6c7b7a6d)
  edit(m, 'tools/c/msg.txt', 'm sg\n');
  r = train(m, 'ready'); assert.equal(r.code, 2, r.out); assert.match(r.out, /has changed since its review round 1/, r.out);
  edit(m, 'tools/c/msg.txt', 'msg changed\n');
  r = train(m, 'ready'); assert.equal(r.code, 2, r.out); assert.match(r.out, /has changed since its review round 1/, r.out);
  fs.rmSync(path.join(state, 'ready', 'worktree-msg.json')); }

// a land in flight: one on bin/land's queue, or one holding the measuring lock, is waited for, said with who
{ const q = path.join(git(main, 'rev-parse', '--path-format=absolute', '--git-common-dir'), 'land-queue');
  fs.mkdirSync(q, { recursive: true }); fs.writeFileSync(path.join(q, 'worktree-z'), JSON.stringify({ branch: 'worktree-z', sha: 'f'.repeat(40), at: Date.now() }));
  let r = train(main, 'run', '--now');
  assert.equal(r.code, 3, r.out); assert.match(r.out, /not now: on bin\/land's queue: worktree-z ffffffff .*next: bin\/train run once it ends.*bin\/land --withdraw/s, r.out);
  fs.rmSync(path.join(q, 'worktree-z'));
  const { hold, release } = await import('./lock.mjs'); // not-shared: TOOLKIT_LOCK_DIR is set to tmp above, in process.env
  await hold('bin/land worktree-y', { first: true, say: () => {} });
  r = train(main, 'run', '--now'); release();
  assert.equal(r.code, 3, r.out); assert.match(r.out, /a land holds the measuring lock: bin\/land worktree-y \(pid \d+/, r.out); }

// a batch: each front handed to bin/land on its own branch while the train holds the first slot; a front whose replay
// conflicts but whose merge with main is clean squashed (a merge commit included); one conflicting both ways skipped;
// a pair named; outcomes: landed, red, not queued, pending
{ reset();
  const b = wt('b'), c = wt('c'), d = wt('d'), e = wt('e'), f = wt('f'), g = wt('g'), h = wt('h');
  edit(b, 'tools/b/b.txt', 'b\n');
  edit(c, 'tools/c/c.txt', 'c\n');
  // d settled a conflict with main by merging it: its own commit does not replay, its merge with main is clean
  edit(d, 'tools/b/x.txt', 'front\n', 'd: the front');
  edit(main, 'tools/b/x.txt', 'main\n'); git(main, 'push', '-q', 'origin', 'main');
  git(d, 'fetch', '-q', 'origin'); spawnSync('git', ['-C', d, 'merge', '-q', 'origin/main'], { stdio: 'ignore' });
  fs.writeFileSync(path.join(d, 'tools/b/x.txt'), 'both\n'); git(d, 'add', 'tools/b/x.txt'); git(d, 'commit', '-qm', 'merge main, resolved\n\nRules: §D 1');
  // e conflicts with main and never merged it: skipped, its file named
  edit(e, 'tools/b/x.txt', 'e only\n');
  // f and g write one new file: g, after f, is held to the next run, the pair named
  edit(f, 'tools/c/same.txt', 'f\n'); edit(g, 'tools/c/same.txt', 'g\n');
  edit(h, 'tools/a/h.txt', 'h\n');
  fs.rmSync(path.join(state, 'ready', 'worktree-a.json'));
  reviewed(b, c, d, e, f, g, h);
  for (const dir of [b, c, d, e, f, g, h]) assert.equal(train(dir, 'ready').code, 0);
  mode('c', 'red'); mode('h', 'unqueued');
  let r = train(main, 'run', '--max', '7');
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /worktree-d squashed onto origin\/main at [0-9a-f]{8} \(it holds a merge commit, which a replay drops; its merge with origin\/main is clean\)/, r.out);
  assert.match(r.out, /worktree-e skipped: does not apply on origin\/main, nor merge with it cleanly \(tools\/b\/x\.txt\)/, r.out);
  assert.match(r.out, /worktree-g held to the next run: it conflicts with worktree-f on tools\/c\/same\.txt/, r.out);
  assert.match(r.out, /handing 5 to bin\/land: worktree-b, worktree-c, worktree-d, worktree-f, worktree-h/, r.out);
  assert.match(r.out, /worktree-c dropped: bin\/land: red/, r.out);
  assert.match(r.out, /worktree-h dropped: bin\/land did not queue it \(exit 1\): its messages or its quick check/, r.out);
  assert.match(r.out, /landed 3 of 5\./, r.out);
  // one lander per front, its own branch; none inherited the train's hold, and each started while the train held the slot
  const ls = lines('lands');
  assert.deepEqual(ls.map((l) => l.split(' ')[0]).sort(), ['worktree-b', 'worktree-c', 'worktree-d', 'worktree-f', 'worktree-h'], ls.join('\n'));
  assert.ok(ls.every((l) => / held= first=bin\/train gathering$/.test(l)), ls.join('\n'));
  // the squash: one commit on main, its subjects listed and its trailers kept; its worktree moved to it
  const sq = git(main, 'log', '-1', '--format=%B', '--grep=worktree-d: squashed', 'origin/main');
  assert.match(sq, /- d: the front/); assert.match(sq, /Rules: §D 1/);
  assert.equal(git(main, 'rev-list', '--merges', '--count', 'origin/main'), '0');
  assert.equal(fs.readFileSync(path.join(main, 'tools/b/x.txt'), 'utf8'), 'both\n');
  // marks: landed cleared; dropped cleared; skipped and held kept
  const st = train(main, 'status').out.split('last runs:')[0];
  assert.doesNotMatch(st, /worktree-(b|c|d|f|h) /, st);
  assert.match(st, /worktree-e [0-9a-f]{8} marked \d\d:\d\d: ready/, st); assert.match(st, /worktree-g [0-9a-f]{8} marked \d\d:\d\d: ready/, st);
  const l = runsLog().pop();
  assert.deepEqual(l.landed.map((m) => m.branch).sort(), ['worktree-b', 'worktree-d', 'worktree-f']);
  assert.deepEqual(l.dropped.map((m) => m.branch).sort(), ['worktree-c', 'worktree-h']);
  assert.deepEqual(l.held.map((m) => [m.branch, m.with]), [['worktree-g', ['worktree-f']]]);
  assert.deepEqual(l.squashed.map((m) => m.branch), ['worktree-d']);
  assert.ok(['replay', 'land', 'total'].every((k) => Number.isFinite(l.ms[k])), JSON.stringify(l.ms));
  for (const n of ['e', 'g']) fs.rmSync(path.join(state, 'ready', `worktree-${n}.json`));
  // a front still queued when its lander exits is pending: its mark kept, counted for nothing
  reset();
  const p = wt('p'); edit(p, 'tools/a/p.txt', 'p\n'); reviewed(p); assert.equal(train(p, 'ready').code, 0); mode('p', 'pending');
  r = train(main, 'run', '--now');
  assert.equal(r.code, 0, r.out); assert.match(r.out, /worktree-p still on bin\/land's queue \(exit 1\): pending, its mark kept/, r.out);
  assert.match(train(main, 'status').out, /worktree-p .*: ready/);
  assert.equal(runsLog().pop().pending[0].branch, 'worktree-p');
  fs.rmSync(path.join(git(main, 'rev-parse', '--path-format=absolute', '--git-common-dir'), 'land-queue', 'worktree-p'));
  fs.rmSync(path.join(state, 'ready', 'worktree-p.json'));
  // a squashed front red at bin/land: its drop names the sha it was squashed from, the branch having moved
  reset();
  const s = wt('s'); edit(s, 'tools/a/s.txt', 's\n', 's: the front');
  edit(main, 'tools/c/m.txt', 'm\n'); git(main, 'push', '-q', 'origin', 'main');
  git(s, 'fetch', '-q', 'origin'); git(s, 'merge', '-q', '--no-edit', 'origin/main');
  const was = git(s, 'rev-parse', 'HEAD'); reviewed(s); assert.equal(train(s, 'ready').code, 0); mode('s', 'red');
  r = train(main, 'run', '--now');
  assert.match(r.out, new RegExp(`worktree-s dropped: bin/land: red \\(said above\\); it was squashed from ${was.slice(0, 8)}, the branch moved to [0-9a-f]{8}`), r.out);
  assert.equal(runsLog().pop().dropped[0].from, was);
  // squashed in one run and still queued then, red in the next: the drop still names the sha it was squashed from
  reset();
  const q = wt('q'); edit(q, 'tools/a/q.txt', 'q\n', 'q: the front');
  edit(main, 'tools/c/n.txt', 'n\n'); git(main, 'push', '-q', 'origin', 'main');
  git(q, 'fetch', '-q', 'origin'); git(q, 'merge', '-q', '--no-edit', 'origin/main');
  const qWas = git(q, 'rev-parse', 'HEAD'); reviewed(q); assert.equal(train(q, 'ready').code, 0); mode('q', 'pending');
  r = train(main, 'run', '--now'); assert.match(r.out, /worktree-q squashed onto origin\/main.*\n(.|\n)*worktree-q still on bin\/land's queue/, r.out);
  fs.rmSync(path.join(git(main, 'rev-parse', '--path-format=absolute', '--git-common-dir'), 'land-queue', 'worktree-q')); mode('q', 'red');
  r = train(main, 'run', '--now');
  assert.match(r.out, new RegExp(`worktree-q dropped: bin/land: red \\(said above\\); it was squashed from ${qWas.slice(0, 8)}`), r.out);
  assert.equal(runsLog().pop().dropped[0].from, qWas); }

// the measure: the plan's current stage's Measure and Exit commands, run after a land in the main checkout as landed
// (the registered roots its commands name, no tree argument); an `unexpected:` line in its output read as nothing (moves are bin/status's ▲▼); its end makes a re-plan due, flat when it
// reads as the one before it; no command in backticks starts nothing, said; a main checkout not at origin/main neither
{ reset();
  const plan = path.join(tmp, 'plan.md'), got = path.join(tmp, 'measured');
  fs.writeFileSync(path.join(tmp, 'measure.sh'), `#!/bin/sh\necho "$PWD $(git rev-parse HEAD) args=$#" >> "${got}"\necho "unexpected: a token moved"\n`, { mode: 0o755 });
  fs.writeFileSync(path.join(tmp, 'exit.sh'), '#!/bin/sh\necho "panel 60%"\nexit 1\n', { mode: 0o755 });
  const table = (m, x) => `# Plan\n\nCurrent stage: S7\n\n| Stage | Goal | Measure | Exit |\n|---|---|---|---|\n| S7 one | g | ${m} | ${x} |\n`;
  fs.writeFileSync(plan, table(`\`sh ${tmp}/measure.sh\` prose`, `\`sh ${tmp}/exit.sh\` 0`));
  const k = wt('k'); edit(k, 'tools/a/k.txt', 'k\n'); reviewed(k); assert.equal(train(k, 'ready').code, 0);
  let r = train(main, 'run', '--now', '--plan', plan);
  assert.equal(r.code, 0, r.out); assert.match(r.out, /full measure of stage S7 started \(a reader batch landed\) in the main checkout at [0-9a-f]{8}/, r.out);
  await until(() => fs.existsSync(got));
  const [pwd, sha, args] = fs.readFileSync(got, 'utf8').trim().split(' ');
  assert.equal(pwd, main); assert.equal(sha, git(main, 'rev-parse', 'origin/main')); assert.equal(args, 'args=0');
  const st = await until(() => { const s = train(main, 'status', '--plan', plan).out; return /: ended/.test(s) && s; });
  assert.match(st, /^stage S7: measure `sh .*measure\.sh`; exit `sh .*exit\.sh`$/m, st);
  assert.match(st, /measure of stage S7 at [0-9a-f]{8} since \d\d:\d\d: ended; measure `sh .*measure\.sh` exit 0; exit `sh .*exit\.sh` exit 1; log /, st);
  assert.doesNotMatch(st, /new cause|a token moved/, st);
  assert.match(st, /re-plan due: the full measure of \d\d:\d\d ended\. next: re-plan, then bin\/train replanned/, st);
  assert.equal(train(main, 'replanned').code, 0);
  assert.doesNotMatch(train(main, 'status', '--plan', plan).out, /re-plan due/);
  // a second land, the same reading: flat
  const k2 = wt('k2'); edit(k2, 'tools/a/k2.txt', 'k2\n'); reviewed(k2); assert.equal(train(k2, 'ready').code, 0);
  r = train(main, 'run', '--now', '--plan', plan); assert.match(r.out, /full measure of stage S7 started/, r.out);
  const st2 = await until(() => { const s = train(main, 'status', '--plan', plan).out; return /re-plan due/.test(s) && s; });
  assert.match(st2, /re-plan due: flat: the full measure of \d\d:\d\d read as the one of \d\d:\d\d, with fronts landed between them/, st2);
  const { summaryLine } = await import('./train.mjs');
  assert.match(summaryLine(main), /^train: 0 ready; last run \d\d:\d\d landed 1; measure ended 0\/1; re-plan due \(bin\/train status\)$/);
  train(main, 'replanned');
  // a whole-stage measure refused by measure.mjs while a project reads under the bar (its waitLine, exit 2): waiting on
  // that project, never ended, no re-plan due
  { const { waitLine } = await import('../component-contract/measure.mjs');
    fs.writeFileSync(path.join(tmp, 'waits.sh'), `#!/bin/sh\necho ${JSON.stringify(`${waitLine(['lib-b'])}, under the S2 bar`)}\nexit 2\n`, { mode: 0o755 });
    fs.writeFileSync(plan, table(`\`sh ${tmp}/waits.sh\``, `\`sh ${tmp}/exit.sh\``));
    const k7 = wt('k7'); edit(k7, 'tools/a/k7.txt', 'k7\n'); reviewed(k7); assert.equal(train(k7, 'ready').code, 0);
    r = train(main, 'run', '--now', '--plan', plan); assert.match(r.out, /full measure of stage S7 started/, r.out);
    const sw = await until(() => { const s = train(main, 'status', '--plan', plan).out; return /: waiting on|: ended/.test(s) && s; });
    assert.match(sw, /measure of stage S7 at [0-9a-f]{8} since \d\d:\d\d: waiting on lib-b, under the bar: a whole-stage re-measure waits on their fronts/, sw);
    assert.doesNotMatch(sw, /re-plan due/, sw);
    assert.match(summaryLine(main), /; measure waiting on lib-b \(bin\/train status\)$/);
    // control: an exit 2 with a plain refusal (a usage error, an unknown label), not the wait line, is a measure ended
    fs.writeFileSync(path.join(tmp, 'refused.sh'), '#!/bin/sh\necho "no context document for nope"\nexit 2\n', { mode: 0o755 });
    fs.writeFileSync(plan, table(`\`sh ${tmp}/refused.sh\``, `\`sh ${tmp}/exit.sh\``));
    const k8 = wt('k8'); edit(k8, 'tools/a/k8.txt', 'k8\n'); reviewed(k8); assert.equal(train(k8, 'ready').code, 0);
    r = train(main, 'run', '--now', '--plan', plan); assert.match(r.out, /full measure of stage S7 started/, r.out);
    // (both: under load a status can say the re-plan before the measure's own line says it ended)
    const sr = await until(() => { const s = train(main, 'status', '--plan', plan).out; return /: ended/.test(s) && /re-plan due/.test(s) && s; });
    assert.match(sr, /: ended; measure `sh .*refused\.sh` exit 2/, sr); assert.doesNotMatch(sr, /waiting on/, sr);
    assert.match(sr, /re-plan due: (flat: )?the full measure of \d\d:\d\d /, sr);
    train(main, 'replanned');
    fs.writeFileSync(plan, table(`\`sh ${tmp}/measure.sh\` prose`, `\`sh ${tmp}/exit.sh\` 0`)); }
  // a land still queued: no measure starts, said, since its land would move main under the measure
  reset();
  const k5 = wt('k5'), k6 = wt('k6'); edit(k5, 'tools/a/k5.txt', 'k5\n'); edit(k6, 'tools/b/k6.txt', 'k6\n'); reviewed(k5, k6);
  for (const d of [k5, k6]) assert.equal(train(d, 'ready').code, 0);
  mode('k6', 'pending');
  r = train(main, 'run', '--now', '--plan', plan);
  assert.match(r.out, /landed 1 of 2, 1 pending/, r.out);
  assert.match(r.out, /no measure started \(a reader batch landed\): on bin\/land's queue still: worktree-k6 [0-9a-f]{8}; a land would move main under it/, r.out);
  assert.doesNotMatch(r.out, /full measure of stage S7 started/, r.out);
  fs.rmSync(path.join(git(main, 'rev-parse', '--path-format=absolute', '--git-common-dir'), 'land-queue', 'worktree-k6'));
  fs.rmSync(path.join(state, 'ready', 'worktree-k6.json'));
  // an Exit command alone: an exit check, said so, which makes no re-plan due
  fs.writeFileSync(plan, table('prose', `\`sh ${tmp}/exit.sh\``));
  r = train(main, 'run', '--now', '--plan', plan);
  assert.match(r.out, /exit check \(the stage names no measure command\) of stage S7 started \(a reader batch landed\)/, r.out);
  const st3 = await until(() => { const x = train(main, 'status', '--plan', plan).out; return /: ended/.test(x) && x; });
  assert.match(st3, /exit check of stage S7 at [0-9a-f]{8} since \d\d:\d\d: ended; exit `sh .*exit\.sh` exit 1/, st3);
  assert.doesNotMatch(st3, /re-plan due/, st3);
  assert.match(summaryLine(main), /; exit check ended 1 \(bin\/train status\)$/);
  // no command in backticks: nothing started, said
  fs.writeFileSync(plan, table('prose only', 'prose only'));
  const k3 = wt('k3'); edit(k3, 'tools/a/k3.txt', 'k3\n'); reviewed(k3); assert.equal(train(k3, 'ready').code, 0);
  r = train(main, 'run', '--now', '--plan', plan);
  assert.match(r.out, /no measure started \(a reader batch landed\): stage S7's Measure and Exit cells name no command in backticks/, r.out);
  // the main checkout not at origin/main: nothing started, said
  fs.writeFileSync(plan, table('prose', `\`sh ${tmp}/exit.sh\``));
  const k4 = wt('k4'); edit(k4, 'tools/a/k4.txt', 'k4\n'); reviewed(k4); assert.equal(train(k4, 'ready').code, 0);
  git(main, 'switch', '-q', '-c', 'elsewhere');
  r = train(main, 'run', '--now', '--plan', plan);
  assert.match(r.out, /no measure started \(a reader batch landed\): the main checkout .* is on elsewhere: the measure reads main as landed\. next: git -C .* pull --ff-only/, r.out);
  git(main, 'switch', '-q', 'main'); git(main, 'merge', '-q', '--ff-only', 'origin/main');
  // report 30d8e619: bin/train measure starts the stage's measure once per library (--projects rewritten), never twice
  // while one runs; work landed mid-run gets one follow-on run per library, however many lands; a land on main outside
  // the train (bin/land alone) makes each library due; a whole-stage run's waitLine starts that project's own run
  { const libs = path.join(tmp, 'libs'), gate = path.join(tmp, 'gate');
    fs.writeFileSync(path.join(tmp, 'lib.sh'), `#!/bin/sh\necho "$2" >> "${libs}"\nwhile [ ! -e "${gate}" ]; do sleep 0.1; done\n`, { mode: 0o755 });
    fs.writeFileSync(plan, table(`\`sh ${tmp}/lib.sh --projects a,b\``, 'prose'));
    const count = () => { try { return fs.readFileSync(libs, 'utf8').trim().split('\n').sort().join(' '); } catch { return ''; } };
    const land = (f) => { fs.writeFileSync(path.join(main, f), `${f}\n`); git(main, 'add', f); git(main, 'commit', '-qm', f); git(main, 'push', '-q', 'origin', 'HEAD:main'); };
    land('tools/a/m1.txt');
    r = train(main, 'measure', '--plan', plan);
    assert.match(r.out, /full measure of stage S7 for a started \(a reader (land since its last measure|batch landed)\)/, r.out);
    assert.match(r.out, /full measure of stage S7 for b started/, r.out);
    await until(() => count() === 'a b');
    assert.equal(runsLog().filter((x) => x.measure?.lib).slice(-2).map((x) => `${x.measure.lib} ${!!x.measure.pid}`).join(','), 'a true,b true');
    // running: no second run for either library
    r = train(main, 'measure', '--plan', plan); assert.doesNotMatch(r.out, /started/, r.out);
    // two lands mid-run: once the runs end, one follow-on each, never two
    land('tools/a/m2.txt'); land('tools/a/m3.txt');
    assert.doesNotMatch(train(main, 'measure', '--plan', plan).out, /started/);
    fs.writeFileSync(gate, '');
    await until(() => count() === 'a a b b');
    await new Promise((res) => setTimeout(res, 1500)); assert.equal(count(), 'a a b b', 'one follow-on per library');
    // a land still queued: no start (the debounce), whatever is due
    land('tools/a/m4.txt');
    const qd = path.join(git(main, 'rev-parse', '--path-format=absolute', '--git-common-dir'), 'land-queue'); fs.mkdirSync(qd, { recursive: true });
    fs.writeFileSync(path.join(qd, 'worktree-z'), JSON.stringify({ branch: 'worktree-z', sha: git(main, 'rev-parse', 'HEAD'), at: Date.now() }));
    r = train(main, 'measure', '--plan', plan); assert.match(r.out, /no measure started \(.*\): on bin\/land's queue still: worktree-z/, r.out);
    fs.rmSync(path.join(qd, 'worktree-z'));
    // waitLine: a whole-stage run refused on lib-b starts lib-b's one-project run, once
    const { waitLine } = await import('../component-contract/measure.mjs');
    fs.writeFileSync(path.join(tmp, 'whole.sh'), `#!/bin/sh\necho "$*" >> "${libs}-w"\n[ "$#" = 0 ] && { echo ${JSON.stringify(`${waitLine(['lib-b'])}, under the S2 bar`)}; exit 2; }\nexit 0\n`, { mode: 0o755 });
    fs.writeFileSync(plan, table(`\`sh ${tmp}/whole.sh\``, 'prose'));
    land('tools/a/m5.txt');
    r = train(main, 'measure', '--plan', plan); assert.match(r.out, /full measure of stage S7 started/, r.out);
    await until(() => { try { return fs.readFileSync(`${libs}-w`, 'utf8').includes('--projects lib-b'); } catch { return false; } });
    await new Promise((res) => setTimeout(res, 1500)); assert.equal(fs.readFileSync(`${libs}-w`, 'utf8'), '\n--projects lib-b\n', 'the one-project run, once');
    // the command whole stays due: a land since its refused run starts it again (review of 9e82d86a: only lib-b was)
    land('tools/a/m6.txt');
    r = train(main, 'measure', '--plan', plan); assert.match(r.out, /full measure of stage S7 started/, r.out);
    await until(() => fs.readFileSync(`${libs}-w`, 'utf8') === '\n--projects lib-b\n\n--projects lib-b\n');
    await new Promise((res) => setTimeout(res, 1500));
    // a compound command takes no --projects appended: said, not started
    fs.writeFileSync(plan, table(`\`sh ${tmp}/whole.sh && true\``, 'prose')); land('tools/a/m7.txt');
    r = train(main, 'measure', '--plan', plan); assert.match(r.out, /full measure of stage S7 started/, r.out);
    await until(() => /no measure started for lib-b/.test(fs.readFileSync(runsLog().filter((x) => x.measure?.log).pop().measure.log, 'utf8')));
    // report 3c25c1d5: a cell of two commands naming different libraries cannot be narrowed: one run of it whole, never one
    // per library (three identical products measures ran at once)
    await new Promise((res) => setTimeout(res, 1500));
    const dup = path.join(tmp, 'dup');
    fs.writeFileSync(path.join(tmp, 'dup.sh'), `#!/bin/sh\necho "$*" >> "${dup}"\n`, { mode: 0o755 });
    fs.writeFileSync(plan, table(`\`sh ${tmp}/dup.sh --projects a,b; sh ${tmp}/dup.sh --projects c,d\``, 'prose')); land('tools/a/m8.txt');
    r = train(main, 'measure', '--plan', plan);
    assert.equal(r.out.match(/full measure of stage S7 (for \S+ )?started/g)?.length, 1, r.out); assert.doesNotMatch(r.out, / for [ab] started/, r.out);
    await until(() => fs.existsSync(dup) && fs.readFileSync(dup, 'utf8').split('\n').filter(Boolean).length >= 2);
    await new Promise((res) => setTimeout(res, 1500));
    assert.equal(fs.readFileSync(dup, 'utf8'), '--projects a,b\n--projects c,d\n', 'the command whole, once');
    assert.equal(runsLog().filter((x) => x.measure?.log).pop().measure.lib, null, 'recorded as the command whole');
    // (its review) such a cell refused on lib-b under the bar is not started again whole for it, without end
    const loop = path.join(tmp, 'loop');
    fs.writeFileSync(path.join(tmp, 'loop.sh'), `#!/bin/sh\necho "$*" >> "${loop}"\necho ${JSON.stringify(`${waitLine(['b'])}, under the S2 bar`)}\nexit 2\n`, { mode: 0o755 });
    fs.writeFileSync(plan, table(`\`sh ${tmp}/loop.sh --projects a,b; sh ${tmp}/loop.sh --projects c,d\``, 'prose')); land('tools/a/m8b.txt');
    r = train(main, 'measure', '--plan', plan); assert.match(r.out, /full measure of stage S7 started/, r.out);
    await until(() => fs.existsSync(loop)); await new Promise((res) => setTimeout(res, 3000));
    assert.equal(fs.readFileSync(loop, 'utf8'), '--projects a,b\n--projects c,d\n', 'the refused cell ran once');
    // report ef6a1d15: a branch queued that changes what the reading gate reads stops the train's own running measure (its
    // recorded pid, its group), said; a branch that does not leaves it; the next bin/train measure starts it again
    const gate2 = path.join(tmp, 'gate2'), held = path.join(tmp, 'held');
    fs.writeFileSync(path.join(tmp, 'held.sh'), `#!/bin/sh\necho start >> "${held}"\nwhile [ ! -e "${gate2}" ]; do sleep 0.1; done\n`, { mode: 0o755 });
    fs.writeFileSync(plan, table(`\`sh ${tmp}/held.sh\``, 'prose')); land('tools/a/m9.txt');
    r = train(main, 'replanned'); assert.equal(r.code, 0, r.out); // (the measures that ended before it are read: what is due after is its own)
    r = train(main, 'measure', '--plan', plan); assert.match(r.out, /full measure of stage S7 started/, r.out);
    await until(() => fs.existsSync(held));
    const pid = runsLog().filter((x) => x.measure?.log).pop().measure.pid, up = (p) => { try { process.kill(p, 0); return true; } catch { return false; } };
    const sg = path.join(main, 'tools', 'component-contract', 'reading-gate.mjs'); // (untracked: the stand-in gate reads tools/a/r.txt only)
    fs.mkdirSync(path.dirname(sg), { recursive: true }); fs.writeFileSync(sg, "if (process.argv[2] === '--reads') console.log('tools/a/r.txt');\n");
    const nr = wt('nr'), rd = wt('rd'); edit(nr, 'tools/b/nr.txt', 'nr\n'); edit(rd, 'tools/a/r.txt', 'r\n');
    r = train(main, 'stop', 'worktree-nr'); assert.equal(r.code, 0, r.out); assert.doesNotMatch(r.out, /stopped/, r.out);
    assert.ok(up(pid), 'a branch the gate does not read leaves the measure running');
    r = train(main, 'stop', 'worktree-rd'); assert.equal(r.code, 0, r.out);
    assert.match(r.out, new RegExp(`train: stopped the measure \\(pid ${pid}\\): worktree-rd changes what the reading gate reads`), r.out);
    assert.ok(await until(() => !up(pid)), 'the measure is stopped');
    assert.match(train(main, 'status', '--plan', plan).out, /: stopped; measure `sh .*held\.sh`/);
    assert.doesNotMatch(train(main, 'status', '--plan', plan).out, /re-plan due/, 'a measure a land stopped read nothing');
    // (whoever lands: the lander's own plan is another, or none, and the plan it was started with is the one resumed)
    r = train(main, 'measure', '--stopped', '--plan', path.join(tmp, 'no-such-plan.md'));
    assert.match(r.out, /full measure of stage S7 started \(stopped for worktree-rd's land: started again\)/, r.out);
    await until(() => fs.readFileSync(held, 'utf8') === 'start\nstart\n');
    assert.equal(runsLog().filter((x) => x.measure?.log).pop().measure.plan, plan);
    r = train(main, 'measure', '--stopped'); assert.equal(r.out.trim(), '', 'started again once: nothing left to start, nothing said');
    // each decision reads its state again (review of 6e4b06f5)
    const starts = () => runsLog().filter((x) => x.measure?.log).length, lastPid = () => runsLog().filter((x) => x.measure?.log).pop().measure.pid;
    const stopNow = async () => { const p = lastPid(), x = train(main, 'stop', 'worktree-rd'); assert.match(x.out, /stopped the measure/, x.out); assert.ok(await until(() => !up(p))); };
    // stopped, and the main checkout dirty as the queue empties: refused, and status says it waits, why, and the next step
    await stopNow(); const rp = path.join(main, 'tools/a/m9.txt'); fs.writeFileSync(rp, 'dirty\n');
    let n = starts(); train(main, 'measure', '--stopped'); assert.equal(starts(), n);
    r = train(main, 'status', '--plan', plan);
    assert.match(r.out, /stopped for a land, not started again: the measure of stage S7 \(worktree-rd\); the main checkout is holding uncommitted changes\. next: .*bin\/train measure --stopped/, r.out);
    git(main, 'checkout', '-q', '--', 'tools/a/m9.txt');
    // a land holding the lock with the queue emptied by a withdrawal: not started under it
    { const { hold, release } = await import('./lock.mjs'); await hold('bin/land x', { first: true, say: () => {} }); // not-shared: TOOLKIT_LOCK_DIR is set to tmp above, in process.env
      try { r = train(main, 'measure', '--stopped'); } finally { release(); }
      assert.match(r.out, /no measure started: a land holds the measuring lock/, r.out); assert.equal(starts(), n); }
    // stopped under one plan, the lander on another naming the same command, due there by its land: one start
    land('tools/a/r.txt');
    const plan2 = path.join(tmp, 'plan2.md'); fs.copyFileSync(plan, plan2);
    r = train(main, 'measure', '--plan', plan2); assert.equal(starts(), n + 1, r.out);
    assert.doesNotMatch(train(main, 'status', '--plan', plan).out, /not started again/);
    // stopped as a front's land queues, and restarted by that land before bin/train run decides: not a second time
    await stopNow(); n = starts();
    { const kr = wt('kr'); edit(kr, 'tools/b/kr.txt', 'kr\n'); reviewed(kr); assert.equal(train(kr, 'ready').code, 0);
      const lander = path.join(tmp, 'land-restarts.mjs');
      fs.writeFileSync(lander, `#!/usr/bin/env node\nimport { spawnSync } from 'node:child_process';\nconst r = spawnSync(process.execPath, [${JSON.stringify(path.join(tmp, 'land.mjs'))}, ...process.argv.slice(2)], { stdio: 'inherit' });\nspawnSync(process.execPath, [${JSON.stringify(TRAIN)}, 'measure', '--stopped'], { stdio: 'inherit' });\nprocess.exit(r.status);\n`, { mode: 0o755 }); // not-shared: it runs the stand-in lander, under the lock folder set to tmp above
      process.env.TOOLKIT_TRAIN_LAND = env.TOOLKIT_TRAIN_LAND = lander;
      try { r = train(main, 'run', '--now', '--plan', plan); } finally { process.env.TOOLKIT_TRAIN_LAND = env.TOOLKIT_TRAIN_LAND = path.join(tmp, 'land.mjs'); }
      assert.match(r.out, /landed 1 of 1/, r.out); assert.equal(starts(), n + 1, r.out); }
    // a branch queued while a decider holds measure.pid: stop waits for it, then takes what it started
    { const pf = path.join(state, 'measure.pid'), busy = spawn('sleep', ['30']); fs.writeFileSync(pf, String(busy.pid));
      const c = spawn(process.execPath, [TRAIN, 'stop', 'worktree-rd'], { cwd: main, env }), p = lastPid(); const done = new Promise((res) => c.on('close', res));
      await new Promise((res) => setTimeout(res, 1500)); assert.ok(up(p), 'stop waits for the decider');
      busy.kill(); await done; assert.ok(await until(() => !up(p)), 'then stops'); }
    // a measure gone, its pid another process's now: neither running nor killed
    { const other = spawn('sleep', ['30']), log = path.join(tmp, 'reused.log'); fs.writeFileSync(log, 'train: measure begins\n');
      fs.appendFileSync(path.join(state, 'runs.jsonl'), `${JSON.stringify({ at: Date.now(), measure: { ...runsLog().filter((x) => x.measure?.log).pop().measure, log, pid: other.pid, started: Date.now() } })}\n`);
      assert.match(train(main, 'status', '--plan', plan).out, /: stopped; measure `sh .*held\.sh`/, 'a reused pid is no running measure');
      r = train(main, 'stop', 'worktree-rd'); assert.doesNotMatch(r.out, /stopped/, r.out); assert.ok(up(other.pid)); other.kill(); }
    fs.writeFileSync(gate2, ''); fs.rmSync(sg); await new Promise((res) => setTimeout(res, 1500));
    fs.writeFileSync(plan, table('prose', `\`sh ${tmp}/exit.sh\``)); } }

// review of 9e82d86a: the command whole's last run is only its own; flat compares runs of one library; a compound
// command takes no --projects; a pid file is taken whole and atomically, a stale one replaced, a live one kept
{ const T = await import(TRAIN); T.runs(main);
  const logOf = (n, reading) => { const f = path.join(tmp, `u-${n}.log`); fs.writeFileSync(f, `train: measure begins\n${reading}\ntrain: measure exited 0\n`); return f; };
  const now = Date.now() + 1e6, rec = (lib, started, reading) => ({ at: started, measure: { lib, measure: 'm', log: logOf(`${lib}-${started}`, reading), started } });
  const all = [rec(null, now, 'w'), rec('a', now + 1, 'r'), { at: now + 2, landed: [{ branch: 'x' }] }, rec('b', now + 3, 'r')];
  assert.equal(T.lastOf(all, null).started, now, 'a one-project run is never the command whole\'s last');
  assert.equal(T.lastOf(all, 'a').started, now + 1);
  assert.equal(T.lastOf(all.slice(0, 1), 'a').started, now, 'the command whole counts for each library');
  assert.match(T.replanDue(main, all), /^the full measure of/, 'two libraries\' readings never read as flat');
  assert.match(T.replanDue(main, [...all, { at: now + 4, landed: [{ branch: 'y' }] }, rec('b', now + 5, 'r')]), /^flat:/, 'the same library flat');
  assert.equal(T.forLib('sh m.sh', 'a'), 'sh m.sh --projects a');
  assert.equal(T.forLib('sh m.sh --projects a,b', 'b'), 'sh m.sh --projects b');
  assert.deepEqual(T.libsOf('sh m.sh --projects a,b'), ['a', 'b']); assert.deepEqual(T.libsOf('sh m.sh'), [null]);
  assert.deepEqual(T.libsOf('m --projects a,b & m --root p --projects c,d'), [null], 'two --projects lists: the command whole, never a copy per library that runs the second list again');
  assert.equal(T.forLib('m --projects a,b & m --root p --projects c,d', 'a'), 'm --projects a,b & m --root p --projects c,d', 'a waited project of a two-list command: the command whole, never a copy that runs the other list again');
  assert.equal(T.forLib('sh m.sh && sh n.sh', 'a'), null); assert.equal(T.forLib('sh m.sh | tee x', 'a'), null);
  // (report 3c25c1d5: every --projects narrowed where they name one list; the command whole where they differ)
  assert.equal(T.forLib('sh m.sh --projects a,b && sh n.sh --projects=a,b', 'b'), 'sh m.sh --projects b && sh n.sh --projects b');
  assert.equal(T.forLib('sh m.sh --projects a,b && sh n.sh --projects c', 'a'), 'sh m.sh --projects a,b && sh n.sh --projects c');
  assert.equal(T.forLib('sh m.sh --projects a,b; sh n.sh', 'a'), 'sh m.sh --projects a; sh n.sh', 'the list ends at the shell\'s mark');
  const pf = path.join(tmp, 'u.pid');
  assert.equal(T.takePid(pf), true); assert.equal(fs.readFileSync(pf, 'utf8'), String(process.pid));
  const live = spawn('sleep', ['30']); fs.writeFileSync(pf, String(live.pid));
  assert.equal(T.takePid(pf), live.pid, 'a live holder is kept'); assert.equal(fs.readFileSync(pf, 'utf8'), String(live.pid));
  live.kill(); await new Promise((res) => live.on('exit', res));
  assert.equal(T.takePid(pf), true, 'a stale one replaced'); assert.equal(fs.readFileSync(pf, 'utf8'), String(process.pid));
  assert.deepEqual(fs.readdirSync(tmp).filter((f) => f.startsWith('u.pid.')), [], 'nothing left aside'); fs.rmSync(pf); }

// --watch: runs follow each other until nothing is ready or queued, a land in flight waited for
{ reset();
  const q = path.join(git(main, 'rev-parse', '--path-format=absolute', '--git-common-dir'), 'land-queue');
  const ws = ['w1', 'w2'].map((n) => { const w = wt(n); edit(w, `tools/c/${n}.txt`, `${n}\n`); return w; });
  reviewed(...ws); for (const w of ws) assert.equal(train(w, 'ready').code, 0);
  fs.writeFileSync(path.join(q, 'worktree-z'), JSON.stringify({ branch: 'worktree-z', sha: 'f'.repeat(40), at: Date.now() }));
  setTimeout(() => fs.rmSync(path.join(q, 'worktree-z'), { force: true }), 600);
  const r = await new Promise((res) => { const c = spawn(process.execPath, [TRAIN, 'run', '--watch', '--now', '--plan', path.join(tmp, 'plan.md')], { cwd: main, env }); let out = ''; c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { out += d; }); c.on('close', (code) => res({ code, out })); });
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /watch: run 1\ntrain: not now: on bin\/land's queue: worktree-z/, r.out);
  assert.match(r.out, /watch: run [2-9]\n[\s\S]*landed 2 of 2[\s\S]*watch: nothing ready, nothing queued after run [2-9]: done/, r.out); }

// next: the causes table's first unclaimed cause, in its order; --rank kept for the stage, asked again for a new one;
// claim, unclaim; claims clear when their front lands
{ const plan = path.join(tmp, 'plan.md'), rank = path.join(tmp, 'rank.sh');
  fs.writeFileSync(rank, `#!/bin/sh
echo "  phase p1: detail — its biggest cause covers 2 unit(s) and none spans projects; untouched-unit moves: not computed, judged at review; 2 cause(s), 1 mechanism(s)"
echo "  phase p2: not computed — 3 stale reading(s)"
echo "causes ranked by units completed, strictly (a guess holds a unit open)"
echo "  completes  units  rows  kind       projects  shape"
echo "          3      4    40  mechanism  p1,p2  self:radius/tokens"
echo "          1      1     3  detail     p1  self:gap/missing"
`, { mode: 0o755 });
  let r = train(main, 'next', '--plan', plan);
  assert.equal(r.code, 2, r.out); assert.match(r.out, /no ranker named for stage S7/, r.out);
  r = train(main, 'next', '--rank', `sh ${rank}`, '--plan', plan);
  assert.match(r.out, /train: phase p1: detail — its biggest cause covers 2 unit\(s\) and none spans projects; untouched-unit moves: not computed, judged at review; 2 cause\(s\), 1 mechanism\(s\) \(per-unit fronts, larger batches\)\ntrain: phase p2: not computed — 3 stale reading\(s\)\ntrain: top unclaimed cause/, r.out);
  assert.doesNotMatch(r.out, /no phase printed/, r.out);
  // (a ranker that prints no phase line: said, never silent)
  const bare = path.join(tmp, 'bare.sh');
  fs.writeFileSync(bare, fs.readFileSync(rank, 'utf8').split('\n').filter((l) => !/phase p/.test(l)).join('\n'), { mode: 0o755 });
  assert.match(train(main, 'next', '--rank', `sh ${bare}`, '--plan', plan).out, /train: no phase printed/);
  train(main, 'next', '--rank', `sh ${rank}`, '--plan', plan);
  assert.match(r.out, /top unclaimed cause: self:radius\/tokens \(mechanism; completes 3 unit\(s\), touches 4, 40 row\(s\); p1,p2\)\. next: bin\/worktree <name>, then there bin\/train claim "self:radius\/tokens"/, r.out);
  const m = wt('m');
  assert.equal(train(m, 'claim', 'self:radius/tokens').code, 0);
  r = train(main, 'claim', 'self:radius/tokens', 'worktree-other'); assert.equal(r.code, 1, r.out); assert.match(r.out, /worktree-m's since .*one writer per cause/, r.out);
  r = train(main, 'next', '--plan', plan); assert.match(r.out, /top unclaimed cause: self:gap\/missing/, r.out);
  assert.equal(train(main, 'unclaim', 'self:radius/tokens').code, 0);
  r = train(main, 'next', '--plan', plan); assert.match(r.out, /top unclaimed cause: self:radius\/tokens/, r.out);
  assert.equal(train(m, 'claim', 'self:radius/tokens').code, 0);
  reset(); edit(m, 'tools/b/m.txt', 'm\n'); reviewed(m); assert.equal(train(m, 'ready').code, 0);
  assert.equal(train(main, 'run', '--now', '--plan', plan).code, 0);
  assert.match(train(main, 'next', '--plan', plan).out, /top unclaimed cause: self:radius\/tokens/);
  // a new stage asks for its own ranker
  fs.writeFileSync(plan, fs.readFileSync(plan, 'utf8').replace('Current stage: S7', 'Current stage: S8').replace('| S7 one', '| S7 one |  |  |  |\n| S8 two'));
  r = train(main, 'next', '--plan', plan); assert.equal(r.code, 2, r.out); assert.match(r.out, /no ranker named for stage S8/, r.out);
  r = train(main, 'unclaim', 'nobody'); assert.equal(r.code, 1, r.out); }

fs.rmSync(tmp, { recursive: true, force: true });
console.log('test-train: ok');
