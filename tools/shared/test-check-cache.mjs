#!/usr/bin/env node
// check-cache.mjs: a clean tree already checked with the same options is answered from the record, not run again;
// a dirty tree, --no-fix, TOOLKIT_CHECK_FRESH and a run that changed the tree always run.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CACHE = path.join(HERE, 'check-cache.mjs');
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-check-cache-')));
const repo = path.join(tmp, 'repo'), count = path.join(tmp, 'runs');
fs.mkdirSync(path.join(repo, 'bin'), { recursive: true });
// the fake check counts its runs outside the repo, can heal a tracked file, and can fail
fs.writeFileSync(path.join(repo, 'bin', 'check'), `#!/bin/sh
echo run >> "${count}"
[ -n "\${SLOW:-}" ] && sleep 2
while [ -n "\${GOING:-}" ] && [ -e "\${GOING}" ]; do sleep 0.1; done
[ -n "\${FROZE_KEY:-}" ] && echo "$$ \${FROZE_KEY}" >> "\${TOOLKIT_JUDGED_KEY_FILE}"
[ -n "\${READS_LOG:-}" ] && { echo "check \${TOOLKIT_ORIGIN_READS:-}" >> "\${READS_LOG}"; mkdir -p "\${READS_FROM}"; printf '{"/x":{"from":"%s"}}' "\${READS_FROM}" > "\${TOOLKIT_ORIGIN_READS}"; }
[ -n "\${HEAL:-}" ] && echo healed >> "${repo}/a.txt"
[ -n "\${FAILME_IF_STRAY:-}" ] && [ -f stray.txt ] && { echo "== 1 FAILED (stray)"; exit 1; }
if [ -n "\${FAILME:-}" ]; then echo "== 1 FAILED (detail above each):"; exit 1; fi
echo "green: every check passed"
`, { mode: 0o755 });
fs.writeFileSync(path.join(repo, 'a.txt'), 'a\n');
fs.writeFileSync(path.join(repo, '.gitignore'), '.claude/\n');
const git = (...a) => execFileSync('git', ['-C', repo, ...a], { stdio: 'ignore' });
git('init', '-q'); git('-c', 'user.email=t@t', '-c', 'user.name=t', 'add', '.'); git('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'one');

// its own state dir and session: a red run's event (events.mjs) never reaches the session running these tests
const base = { ...process.env, TOOLKIT_LOCK_DIR: path.join(tmp, 'lock'), TOOLKIT_LOCK_SLOTS: '1', TOOLKIT_STATE_DIR: path.join(tmp, 'state'), CLAUDE_CODE_SESSION_ID: 'test-cc-session' };
const events = () => { try { return fs.readFileSync(path.join(tmp, 'state', 'toolkit-events.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)); } catch { return []; } };
delete base.TOOLKIT_LOCK_HELD; delete base.TOOLKIT_CHECK_FRESH; delete base.TOOLKIT_CHECK_NO_EVENT;
const runs = () => (fs.existsSync(count) ? fs.readFileSync(count, 'utf8').split('\n').filter(Boolean).length : 0);
const check = (args = [], env = {}) => spawnSync('node', [CACHE, repo, ...args], { env: { ...base, ...env }, encoding: 'utf8' });

let r = check();
assert.equal(runs(), 1, 'the first run on a tree runs');
assert.match(r.stdout, /^green/m);
r = check();
assert.equal(runs(), 1, 'the same clean tree is answered from the record');
assert.match(r.stdout, /^green/m, 'with the closing line, so the gate credits it');
assert.match(r.stderr, /was checked at \d\d:\d\d/, 'and says it is a reused result');
assert.equal(r.status, 0);

// a red the caller cleared (bin/land, each failed step passing run again alone) is recorded green under the run's own
// key, so the next run is answered; never when the tree changed since
{ const clear = (between) => spawnSync('node', ['--input-type=module', '-e', `const { run } = await import(${JSON.stringify(CACHE)}); const got = {};
    if (await run(${JSON.stringify(repo)}, ['--quick', '--no-fix'], got) !== 1) process.exit(3); ${between} got.cleared('green: cleared');`], { env: { ...base, FAILME: '1' }, encoding: 'utf8' });
  const kept = () => check(['--quick', '--no-fix']), dirtied = path.join(repo, 'late.txt'), was = fs.existsSync(count) ? fs.readFileSync(count) : '';
  const CACHED = path.join(tmp, 'lock', 'toolkit-check-cache.json');
  fs.rmSync(CACHED); // (the full green above would answer it)
  let c = clear(`(await import('node:fs')).writeFileSync(${JSON.stringify(dirtied)}, 'x');`); assert.equal(c.status, 0, c.stderr);
  fs.rmSync(dirtied); assert.doesNotMatch(kept().stdout, /cleared/, 'a tree changed since is not recorded');
  fs.rmSync(CACHED);
  c = clear(''); assert.equal(c.status, 0, c.stderr);
  assert.match(kept().stdout, /^green: cleared/m, 'the cleared red answers the next run');
  fs.rmSync(CACHED); check(); fs.writeFileSync(count, was); } // (the records above, back as they were)

// two quick checks of trees that differ run one after the other; one inside a holder's run waits for none
{ const other = path.join(tmp, 'other'), going = path.join(tmp, 'going'); fs.cpSync(repo, other, { recursive: true }); fs.writeFileSync(path.join(other, 'a.txt'), 'other\n'); fs.writeFileSync(going, '');
  const was = runs(), one = spawn('node', [CACHE, repo, '--quick'], { env: { ...base, GOING: going, TOOLKIT_CHECK_FRESH: '1' }, stdio: 'ignore' });
  for (let i = 0; i < 600 && runs() < was + 1; i++) await new Promise((res) => setTimeout(res, 50));
  assert.doesNotMatch(spawnSync('node', [CACHE, other, '--quick'], { env: { ...base, TOOLKIT_LOCK_HELD: '1' }, encoding: 'utf8' }).stderr, /waiting for/, 'a quick check inside a holder of the lock waits for none');
  // (the first ends only once the second has said it waits, so no load can make this pass or fail by time)
  let said = ''; const two = spawn('node', [CACHE, other, '--quick'], { env: base, stdio: ['ignore', 'ignore', 'pipe'] }), over = setTimeout(() => fs.rmSync(going, { force: true }), 60000);
  two.stderr.on('data', (d) => { said += d; if (/waiting for/.test(said)) fs.rmSync(going, { force: true }); });
  await Promise.all([one, two].map((c) => new Promise((res) => (c.exitCode !== null ? res() : c.on('close', res))))); clearTimeout(over);
  assert.match(said, /waiting for bin\/check --quick/, 'a quick check waits for the one before it, and says for which');
  assert.equal(runs(), was + 3); fs.writeFileSync(count, 'x\n'.repeat(was)); }

check(['--no-fix']);
assert.equal(runs(), 1, '--no-fix reads the same tree the same way: the full run\'s record answers it');
check([], { TOOLKIT_CHECK_FRESH: '1' });
assert.equal(runs(), 2, 'TOOLKIT_CHECK_FRESH always runs');
// a run judged from a base of its own (TOOLKIT_CHECK_BASE, bin/after-main's) is never answered by a record kept for
// another base, nor kept for one
check([], { TOOLKIT_CHECK_BASE: 'HEAD' }); check([], { TOOLKIT_CHECK_BASE: 'HEAD' });
assert.equal(runs(), 4, 'a run under TOOLKIT_CHECK_BASE always runs: the record\'s green was judged from another base');
fs.writeFileSync(count, 'x\n'.repeat(2));
assert.match(check(['--quick']).stdout, /^green/m);
assert.equal(runs(), 2, 'a full green answers a quick ask of the same tree');
fs.rmSync(path.join(tmp, 'lock', 'toolkit-check-cache.json'));
check(['--quick']);
assert.equal(runs(), 3, 'with no record of the tree a quick run runs');
check(['--quick']);
assert.equal(runs(), 3, 'and is reused in turn');
check(['--quick', '--no-fix']);
assert.equal(runs(), 3, 'quick with --no-fix is still quick');
check();
assert.equal(runs(), 4, 'a quick green never answers a full ask');
fs.writeFileSync(count, 'x\n'.repeat(3));
check([], { TOOLKIT_CHECK_FRESH: '1' }); check([], { TOOLKIT_CHECK_FRESH: '1' });
assert.equal(runs(), 5, '(two fresh runs to keep the counts below)');

fs.writeFileSync(path.join(repo, 'new.txt'), 'x');
check(); check();
assert.equal(runs(), 7, 'a dirty tree (an untracked file) runs every time');
fs.rmSync(path.join(repo, 'new.txt'));

git('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '--allow-empty', '-m', 'same tree');
check();
assert.equal(runs(), 7, 'a new commit with the same tree is the same tree');

fs.writeFileSync(path.join(repo, 'a.txt'), 'b\n'); git('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qam', 'two');
check();
assert.equal(runs(), 8, 'a changed tree runs');
fs.writeFileSync(path.join(repo, 'a.txt'), 'c\n'); git('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qam', 'three');
check([], { HEAL: '1' }); git('checkout', '-q', '--', 'a.txt');
check();
assert.equal(runs(), 10, 'a run that changed the tree (a heal) is not recorded as that tree\'s result');

fs.writeFileSync(path.join(repo, 'a.txt'), 'd\n'); git('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qam', 'four');
assert.equal(events().length, 0, 'a green run records nothing');
r = check([], { FAILME: '1' });
assert.equal(r.status, 1);
{ const e = events().pop(); assert.deepEqual([e?.kind, e?.outcome, e?.session], ['check', 'red', 'test-cc-session']); assert.match(e.why, /^bin\/check full: == 1 FAILED/); }
r = check();
assert.equal(runs(), 12, 'a red is never recorded: a re-run retries it, as for a flake');
assert.equal(r.status, 0);

// a run queued behind a run of the same tree takes that run's answer once it holds the lock
fs.writeFileSync(path.join(repo, 'a.txt'), 'e\n'); git('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qam', 'five');
const first = spawn('node', [CACHE, repo], { env: { ...base, SLOW: '1' }, stdio: 'ignore' });
for (let i = 0; i < 100 && runs() < 13; i++) await new Promise((res) => setTimeout(res, 50));
r = check();
await new Promise((res) => (first.exitCode !== null ? res() : first.on('close', res)));
assert.equal(runs(), 13, 'a queued run on the same tree is answered by the run it waited for');
assert.match(r.stderr, /waiting for bin\/check/, 'after waiting for it');
assert.match(r.stdout, /^green/m);

// --commit: the commit as committed, in a clean temporary worktree, whatever any working tree holds
fs.writeFileSync(path.join(repo, 'a.txt'), 'f\n'); git('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qam', 'six');
fs.writeFileSync(path.join(repo, 'stray.txt'), 'another session, half-written');
const at = (env = {}) => spawnSync('node', [CACHE, '--commit', repo, 'HEAD'], { env: { ...base, ...env }, encoding: 'utf8' });
r = at({ FAILME_IF_STRAY: '1' });
assert.equal(r.status, 0, 'an uncommitted file in the checkout cannot decide the commit\'s check');
assert.equal(runs(), 14, 'the commit is checked once');
assert.equal(fs.readdirSync(path.join(repo, '.claude', 'worktrees')).length, 0, 'and its temporary worktree is gone');
r = at();
assert.equal(runs(), 14, 'a commit already checked green is answered from the record');
assert.match(r.stdout, /^green/m);
fs.rmSync(path.join(repo, 'stray.txt'));

// --quick takes the short slot: it runs while a full run holds the measuring one
fs.writeFileSync(path.join(repo, 'a.txt'), 'g\n'); git('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qam', 'seven');
const slow = spawn('node', [CACHE, repo], { env: { ...base, SLOW: '1', TOOLKIT_CHECK_FRESH: '1' }, stdio: 'ignore' });
for (let i = 0; i < 100 && runs() < 15; i++) await new Promise((res) => setTimeout(res, 50));
r = check(['--quick'], { TOOLKIT_CHECK_FRESH: '1' });
assert.doesNotMatch(r.stderr, /waiting for/, 'a quick run does not wait for a full one');
await new Promise((res) => (slow.exitCode !== null ? res() : slow.on('close', res)));

// A full run judges the frozen reference copies too (trial.cjs key): a green over the same tree is replayed only while
// they are the same; a quick run judges none, so their key never touches it (PS2 review, 2026-12-15)
const keyFile = path.join(tmp, 'judged-key');
fs.mkdirSync(path.join(repo, 'tools', 'shared'), { recursive: true });
fs.writeFileSync(path.join(repo, 'tools', 'shared', 'trial.cjs'), `if (process.argv[2] !== 'key') process.exit(2); const fs = require('fs'); if (process.env.READS_LOG) fs.appendFileSync(process.env.READS_LOG, 'key ' + (process.env.TOOLKIT_ORIGIN_READS || '') + '\\n'); if (!fs.existsSync(${JSON.stringify(keyFile)})) process.exit(2); console.log(fs.readFileSync(${JSON.stringify(keyFile)}, 'utf8').trim());\n`);
git('-c', 'user.email=t@t', '-c', 'user.name=t', 'add', '.'); git('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'eight');
fs.writeFileSync(keyFile, 'copies-at-one\n');
const k0 = runs();
check(); check();
assert.equal(runs(), k0 + 1, 'the same tree over the same copies is answered from the record');
fs.writeFileSync(keyFile, 'copies-at-two\n');
r = check();
assert.equal(runs(), k0 + 2, 'the same tree over copies that moved runs again, never a green replayed');
fs.rmSync(path.join(tmp, 'lock', 'toolkit-check-cache.json')); // (a full green would answer the quick asks)
check(['--quick']); fs.writeFileSync(keyFile, 'copies-at-three\n'); check(['--quick']);
assert.equal(runs(), k0 + 3, 'a quick run is keyed by the tree alone');
fs.rmSync(keyFile);
check(); check();
assert.equal(runs(), k0 + 5, 'copies whose key cannot be read are neither reused nor recorded');

// A run is recorded under the key its own freeze judged (trial.cjs freeze writes it to TOOLKIT_JUDGED_KEY_FILE), never
// the key it looked up by: origin's tags may move between the two reads (origin-read review)
fs.writeFileSync(keyFile, 'local-key\n');
const k2 = runs();
check([], { FROZE_KEY: 'frozen-key' }); check();
assert.equal(runs(), k2 + 2, "a run whose freeze judged other copies is recorded under the freeze's key, never replayed for the local one");
fs.writeFileSync(keyFile, 'frozen-key\n'); check();
assert.equal(runs(), k2 + 2, '…and answers a lookup by that key');

// Origin read once per full run (review 2026-12-16): the key and the run's freeze are named one TOOLKIT_ORIGIN_READS
// file, and it and the objects its reads fetched are removed once the run ends
{ const readsLog = path.join(tmp, 'reads.log'), from = path.join(tmp, 'reads-from');
  fs.writeFileSync(keyFile, 'reads-key\n');
  check([], { READS_LOG: readsLog, READS_FROM: from });
  const seen = fs.readFileSync(readsLog, 'utf8').trim().split('\n'), file = (seen[0] || '').slice(4);
  assert.ok(seen.length === 2 && path.isAbsolute(file) && seen[1] === `check ${file}` && !fs.existsSync(file) && !fs.existsSync(from), `the key and the run share one origin reads file, removed after with what it fetched: ${seen.join(' | ')}`); }

// --commit keys the copies by the commit's own freezing code, never the working tree's: a working tree's trial.cjs that
// names a key already recorded for that commit's tree must not replay it when the commit's own names another (PS2 re-review)
fs.writeFileSync(keyFile, 'commit-key-one\n');
r = at();
assert.equal(r.status, 0, r.stdout + r.stderr);
const k1 = runs();
fs.writeFileSync(path.join(repo, 'tools', 'shared', 'trial.cjs'), "console.log('commit-key-one');\n");
fs.writeFileSync(keyFile, 'commit-key-two\n');
r = at();
assert.equal(runs(), k1 + 1, "the commit's own trial.cjs names another key: run again, never replayed by the working tree's");
git('checkout', '-q', '--', 'tools/shared/trial.cjs');

// bin/check's own gate before the cache (the commit messages a land would push) records its red as the cache does,
// and a land's own check (TOOLKIT_CHECK_NO_EVENT) leaves it to the land
{ const bc = path.join(tmp, 'bc'), TOOLKIT = path.resolve(HERE, '../..');
  for (const f of ['bin/check', 'tools/claude-hooks/events.mjs', 'tools/claude-hooks/state-dir.mjs']) { fs.mkdirSync(path.dirname(path.join(bc, f)), { recursive: true }); fs.copyFileSync(path.join(TOOLKIT, f), path.join(bc, f)); }
  fs.mkdirSync(path.join(bc, 'tools', 'toolkit-check'), { recursive: true });
  fs.writeFileSync(path.join(bc, 'tools', 'toolkit-check', 'messages-check.sh'), '#!/bin/sh\necho "a commit names a project"\nexit 1\n', { mode: 0o755 });
  const g = (...a) => execFileSync('git', ['-C', bc, ...a], { stdio: 'ignore' });
  g('init', '-q'); g('add', '.'); g('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'one'); g('update-ref', 'refs/remotes/origin/main', 'HEAD');
  const env = { ...base }; delete env.TOOLKIT_CHECK_NO_EVENT;
  const n0 = events().length, b = spawnSync(path.join(bc, 'bin', 'check'), ['--quick'], { env, encoding: 'utf8' });
  assert.equal(b.status, 1, b.stdout + b.stderr); assert.match(b.stdout, /RED: the commit messages/);
  assert.deepEqual(events().slice(n0).map((e) => [e.kind, e.outcome, e.session, /commit messages/.test(e.why)]), [['check', 'red', 'test-cc-session', true]], 'bin/check\'s gate red is recorded');
  const n1 = events().length; spawnSync(path.join(bc, 'bin', 'check'), ['--quick'], { env: { ...env, TOOLKIT_CHECK_NO_EVENT: '1' }, encoding: 'utf8' });
  assert.equal(events().length, n1, 'inside a land: the land records it'); }

fs.rmSync(tmp, { recursive: true, force: true });
console.log('test-check-cache: passed');
