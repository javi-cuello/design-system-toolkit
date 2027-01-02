// The suite of the size a plan is asked at: what was planned or reviewed and landed leaves it, and nothing else does (gates.mjs landedFiles, openWork, landedAway).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { advance, planGate, planPath, statePath } from './gates.mjs';
import { PLAN_TEXT, call, gatesBench, lines, review, user } from './gates-bench.mjs';

const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-landed-size-')));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
process.env.TOOLKIT_STATE_DIR = tmp; // never the real plans
process.env.TOOLKIT_LOCK_DIR = path.join(tmp, 'toolkit-measure.lock'); // never the real lock
const { session } = gatesBench(tmp);

/* Two repos cloned from their origins, for the open-work tests: R lands through worktrees, P is a main checkout. */
function landing() {
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'landed-')));
  const git = (dir, ...a) => { const r = spawnSync('git', ['-C', dir, '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`); return r.stdout; };
  const clone = (name) => {
    const bare = path.join(tmp, `${name}.git`), dir = path.join(tmp, name);
    git(tmp, 'init', '-q', '--bare', '-b', 'main', bare); git(tmp, 'clone', '-q', bare, dir);
    fs.writeFileSync(path.join(dir, 'base.mjs'), 'x\n'); git(dir, 'add', '.'); git(dir, 'commit', '-qm', 'base'); git(dir, 'push', '-q', '-u', 'origin', 'main');
    return dir;
  };
  const R = clone('r'), P = clone('p');
  const tree = (name) => { const d = path.join(R, '.claude/worktrees', name); git(R, 'worktree', 'add', '-q', '-b', `worktree-${name}`, d, 'origin/main'); return d; };
  const write = (dir, rel, n) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), lines(n) + '\n'); return call('Write', { file_path: path.join(dir, rel), content: lines(n) }); };
  const commit = (dir) => { git(dir, 'add', '.'); git(dir, 'commit', '-qm', 'work'); };
  const small = (file, id) => ({ id, name: 'Edit', input: { file_path: file, old_string: 'line', new_string: lines(10) } });
  const thirteen = (dir, n = 20) => Array.from({ length: 13 }, (_, i) => write(dir, `tools/f${i}.mjs`, n));
  return { tmp, git, R, P, repos: [R, P], tree, write, commit, small, thirteen, done: () => fs.rmSync(tmp, { recursive: true, force: true }) };
}
const append = (s, rec) => fs.appendFileSync(s.file, JSON.stringify(rec) + '\n');

test('plan gate: planned work that landed leaves the size; a 10-line piece in a new worktree after it needs no plan', () => {
  const L = landing();
  try {
    const W1 = L.tree('w1');
    const s = session([user('build it'), ...L.thirteen(W1)]);
    L.commit(W1);
    assert.match(String(planGate(s.id, s.file, L.repos, L.small(path.join(W1, 'tools/f0.mjs'), 'a0'), W1)), /full-size \(13 files/, 'unplanned, it needs the plan');
    fs.writeFileSync(planPath(s.id), PLAN_TEXT);
    assert.equal(planGate(s.id, s.file, L.repos, L.small(path.join(W1, 'tools/f0.mjs'), 'a1'), W1), null, 'the plan covers it');
    L.git(L.R, 'merge', '-q', '--ff-only', 'worktree-w1'); L.git(L.R, 'push', '-q', 'origin', 'main'); L.git(L.R, 'worktree', 'remove', '--force', W1);
    fs.rmSync(planPath(s.id));
    const W2 = L.tree('w2');
    fs.writeFileSync(path.join(W2, 'new.mjs'), 'line\n');
    assert.equal(planGate(s.id, s.file, L.repos, L.small(path.join(W2, 'new.mjs'), 'a2'), W2), null, 'landed, its worktree gone: the new piece is sized alone');
    // its branch gone too, what let its review go says it landed (report cb744bf7)
    L.git(L.R, 'branch', '-D', 'worktree-w1'); assert.match(String(planGate(s.id, s.file, L.repos, L.small(path.join(W2, 'new.mjs'), 'a2b'), W2)), /full-size/, 'nothing says it landed');
    fs.writeFileSync(statePath(s.id), JSON.stringify({ ...JSON.parse(fs.readFileSync(statePath(s.id), 'utf8')), landed: { [W1]: true } }));
    assert.equal(planGate(s.id, s.file, L.repos, L.small(path.join(W2, 'new.mjs'), 'a2c'), W2), null, 'kept as landed: sized alone again');
    // the Stop gate still reads the whole work: the landed files stay in st.total for its Docs and citing checks
    assert.ok(Object.keys(advance(s.id, s.file, L.repos).total.files).some((f) => f.includes('/w1/tools/f0.mjs')), 'st.total keeps the landed work');
    // an open full-size change in the new worktree still needs the plan
    append(s, L.write(W2, 'tools/open.mjs', 300));
    assert.match(String(planGate(s.id, s.file, L.repos, L.small(path.join(W2, 'new.mjs'), 'a3'), W2)), /full-size \(3\d\d lines/, 'uncommitted in its tree: counted');
    s.clean();
  } finally { L.done(); }
});

test('plan gate: a worktree removed without landing keeps its files in the size', () => {
  const L = landing();
  try {
    const W3 = L.tree('w3');
    const s = session([user('build it'), ...L.thirteen(W3)]);
    L.commit(W3);
    fs.writeFileSync(planPath(s.id), PLAN_TEXT);
    assert.equal(planGate(s.id, s.file, L.repos, L.small(path.join(W3, 'tools/f0.mjs'), 'b1'), W3), null);
    L.git(L.R, 'worktree', 'remove', '--force', W3); // parked: its branch never reached origin/main
    fs.rmSync(planPath(s.id));
    const W2 = L.tree('w2');
    fs.writeFileSync(path.join(W2, 'new.mjs'), 'line\n');
    assert.match(String(planGate(s.id, s.file, L.repos, L.small(path.join(W2, 'new.mjs'), 'b2'), W2)), /full-size \(1[34] files/, 'not landed: still counted');
    s.clean();
  } finally { L.done(); }
});

test('plan gate: unplanned slices pushed one by one still add up; a planned change counts until it is pushed', () => {
  const L = landing();
  try {
    const s = session([user('build it'), L.write(L.P, 'a.mjs', 60)]);
    L.commit(L.P); L.git(L.P, 'push', '-q');
    const b = { id: 'c1', name: 'Write', input: { file_path: path.join(L.P, 'b.mjs'), content: lines(60) } };
    assert.match(String(planGate(s.id, s.file, L.repos, b, L.P)), /full-size \(12\d lines/, 'pushed but never planned nor reviewed: it still counts');
    s.clean();
    // planned, committed and not pushed: counted; pushed: gone
    const t = session([user('build it'), L.write(L.P, 'big.mjs', 300)]);
    fs.writeFileSync(planPath(t.id), PLAN_TEXT);
    assert.equal(planGate(t.id, t.file, L.repos, L.small(path.join(L.P, 'big.mjs'), 'c2'), L.P), null);
    fs.rmSync(planPath(t.id));
    L.commit(L.P);
    fs.writeFileSync(path.join(L.P, 'small.mjs'), 'line\n');
    assert.match(String(planGate(t.id, t.file, L.repos, L.small(path.join(L.P, 'small.mjs'), 'c3'), L.P)), /full-size/, 'committed, not pushed: counted');
    L.git(L.P, 'push', '-q');
    assert.equal(planGate(t.id, t.file, L.repos, L.small(path.join(L.P, 'small.mjs'), 'c4'), L.P), null, 'pushed: it drops out at the next call');
    t.clean();
  } finally { L.done(); }
});

test("plan gate: a repo's first edit is kept while a review's close is owed, cleared once its work landed otherwise", () => {
  const L = landing();
  try {
    for (const owed of [true, false]) {
      const s = session([user('build it'), L.write(L.P, `w${owed}.mjs`, 300), ...(owed ? [review({ prompt: `Review ${L.P}` })] : [])]);
      fs.writeFileSync(planPath(s.id), PLAN_TEXT);
      assert.equal(planGate(s.id, s.file, L.repos, L.small(path.join(L.P, `w${owed}.mjs`), `d${owed}1`), L.P), null);
      fs.rmSync(planPath(s.id));
      L.commit(L.P); L.git(L.P, 'push', '-q');
      fs.writeFileSync(path.join(L.P, `n${owed}.mjs`), 'line\n');
      assert.equal(planGate(s.id, s.file, L.repos, L.small(path.join(L.P, `n${owed}.mjs`), `d${owed}2`), L.P), null);
      const st = advance(s.id, s.file, L.repos);
      assert.equal(st.owed, owed);
      assert.equal(L.P in st.firstEdit, owed, owed ? 'owed: the close reads it' : 'not owed: the next piece starts afresh');
      s.clean();
    }
  } finally { L.done(); }
});

test('plan gate: a call that writes no repo never asks git for the open work', () => {
  const L = landing();
  const bin = path.join(L.tmp, 'bin'), log = path.join(L.tmp, 'git.log'), real = spawnSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).stdout.trim();
  fs.mkdirSync(bin);
  fs.writeFileSync(path.join(bin, 'git'), `#!/bin/sh\necho "$@" >> ${log}\nexec ${real} "$@"\n`, { mode: 0o755 });
  const was = process.env.PATH;
  try {
    const s = session([user('build it'), L.write(L.P, 'x.mjs', 30)]);
    fs.writeFileSync(planPath(s.id), PLAN_TEXT);
    assert.equal(planGate(s.id, s.file, L.repos, L.small(path.join(L.P, 'x.mjs'), 'e1'), L.P), null); // settles it
    fs.rmSync(planPath(s.id));
    process.env.PATH = `${bin}:${was}`;
    planGate(s.id, s.file, L.repos, { id: 'e2', name: 'Read', input: { file_path: path.join(L.P, 'x.mjs') } }, L.P);
    assert.doesNotMatch(fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : '', /merge-base/, 'a read runs no git for it');
    planGate(s.id, s.file, L.repos, L.small(path.join(L.P, 'x.mjs'), 'e3'), L.P);
    assert.match(fs.readFileSync(log, 'utf8'), /merge-base/, 'a write does');
    s.clean();
  } finally { process.env.PATH = was; L.done(); }
});

test('plan gate: a planned tree no review was owed for leaves the size once its last commit is on main, its branch gone with it (report cf1c8bff)', () => {
  const L = landing();
  try {
    const shell = (s, id) => planGate(s.id, s.file, L.repos, { id, name: 'Bash', input: { command: 'git status' } }, L.R);
    let size = 20; // (each piece one line longer than the last: a file left as main has it is no work, once main's commit of it is some seconds old)
    const piece = (name, then, last = shell) => {
      const W = L.tree(name), s = session([user('build it'), ...L.thirteen(W, size++)]);
      L.commit(W); fs.writeFileSync(planPath(s.id), PLAN_TEXT);
      assert.equal(planGate(s.id, s.file, L.repos, L.small(path.join(W, 'tools/f0.mjs'), `${name}1`), W), null);
      shell(s, `${name}2`); then(W, s); last(s, `${name}l`);
      L.git(L.R, 'worktree', 'remove', '--force', W); L.git(L.R, 'branch', '-D', `worktree-${name}`); fs.rmSync(planPath(s.id));
      shell(s, `${name}3`);
      const N = L.tree(`${name}-next`); fs.writeFileSync(path.join(N, 'new.mjs'), 'line\n');
      const said = String(planGate(s.id, s.file, L.repos, L.small(path.join(N, 'new.mjs'), `${name}4`), N)); s.clean(); return said;
    };
    const land = (name) => { L.git(L.R, 'merge', '-q', '--ff-only', `worktree-${name}`); L.git(L.R, 'push', '-q', 'origin', 'main'); };
    assert.match(piece('kept', () => {}), /full-size/, 'its last commit never reached main');
    assert.equal(piece('sent', () => land('sent')), 'null', 'landed: the new piece is sized alone');
    // (the tree a session leaves with ExitWorktree is looked at before that call, as before a shell call)
    const leave = (s, id) => planGate(s.id, s.file, L.repos, { id, name: 'ExitWorktree', input: { action: 'remove', discard_changes: true } }, L.R), more = (W, n) => { fs.writeFileSync(path.join(W, `${n}-more.txt`), 'x\n'); L.commit(W); };
    assert.match(piece('left', (W, s) => { land('left'); shell(s, 'x'); more(W, 'left'); }, leave), /full-size/, 'a later commit, seen before ExitWorktree alone, never reached main');
    assert.match(piece('loose', (W) => { fs.writeFileSync(path.join(W, 'late.mjs'), 'x\n'); }, (s, id) => { shell(s, id); land('loose'); }), /full-size/, 'its commit landed, and work was uncommitted over it at the last look');
    const late = (W) => path.join(W, 'late.mjs');
    assert.equal(piece('swept', (W, s) => { land('swept'); fs.writeFileSync(late(W), 'x\n'); shell(s, 'q'); fs.rmSync(late(W)); shell(s, 'r'); }), 'null', 'a file left over it and removed holds nothing back');
    // (the last look at a tree is never the main checkout's answer, nor one a setting of the person's shortens)
    const clean = (W) => { fs.writeFileSync(path.join(L.R, '.git/info/exclude'), '.claude/\n'); fs.writeFileSync(late(W), 'x\n'); };
    assert.match(piece('hollow', (W, s) => { land('hollow'); clean(W); const at = path.join(W, '.git'), was = fs.readFileSync(at); fs.rmSync(at); shell(s, 'h'); fs.writeFileSync(at, was); }, () => {}), /full-size/, 'a folder with no .git: main, clean, does not answer for it');
    assert.match(piece('hidden', (W, s) => { land('hidden'); clean(W); L.git(L.R, 'config', 'status.showUntrackedFiles', 'no'); shell(s, 'u'); }, () => {}), /full-size/, 'new files a setting hides are seen');
    assert.match(piece('open', (W, s) => { land('open'); fs.writeFileSync(path.join(W, 'late.mjs'), 'x\n'); shell(s, 'p'); }), /full-size/, 'work left uncommitted over what landed: no commit says that one did');
  } finally { L.done(); }
});
