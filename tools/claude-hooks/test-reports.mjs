import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// every store here is a temp one: never the real state folder
const TMP = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-reports-')));
process.env.TOOLKIT_STATE_DIR = TMP;
process.on('exit', () => fs.rmSync(TMP, { recursive: true, force: true }));
const HERE = path.dirname(fileURLToPath(import.meta.url));
const R = await import('./reports.mjs');
const { where } = await import('../project-check/loop.mjs');

const git = (dir, ...a) => execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
function repo(name) {
  const dir = path.join(fs.mkdtempSync(path.join(TMP, 'r-')), name);
  fs.mkdirSync(dir);
  git(dir, 'init', '-q', '-b', 'main');
  git(dir, 'config', 'user.email', 't@t'); git(dir, 'config', 'user.name', 't'); git(dir, 'config', 'commit.gpgsign', 'false');
  fs.writeFileSync(path.join(dir, 'a.txt'), 'a'); git(dir, 'add', '.'); git(dir, 'commit', '-q', '-m', 'start');
  return dir;
}
function commit(dir, file, msg) {
  fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  fs.writeFileSync(path.join(dir, file), String(Math.random()));
  git(dir, 'add', file); git(dir, 'commit', '-q', '-m', msg);
  git(dir, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
}
const fresh = () => fs.rmSync(R.storePath(), { force: true });
const CLI = path.join(HERE, 'reports.mjs');
const cli = (cwd, ...args) => spawnSync('node', [CLI, ...args], { cwd, encoding: 'utf8', env: { ...process.env, TOOLKIT_STATE_DIR: TMP, CLAUDE_CODE_SESSION_ID: 'sess-cli' } });
const OPEN = ['open', '--tool', 'parity', '--where', 'tools/parity/x.mjs:10', '--repro', 'node tools/parity/run.mjs', '--expected', '4px', '--actual', '5px'];

test('open refuses without a repro, an expected or an actual', () => {
  fresh();
  const p = repo('proj');
  for (const drop of ['--repro', '--expected', '--actual']) {
    const i = OPEN.indexOf(drop);
    const r = cli(p, ...OPEN.slice(0, i), ...OPEN.slice(i + 2));
    assert.notEqual(r.status, 0, `${drop} missing is refused`);
    assert.match(r.stderr, new RegExp(drop.slice(2)));
  }
  assert.equal(R.events().length, 0);
});

test('the same report from a second project adds a reporter, never a second entry', () => {
  fresh();
  const a = cli(repo('one'), ...OPEN), b = cli(repo('two'), ...OPEN.slice(0, -1), ' 5PX ');
  assert.equal(a.status, 0, a.stderr); assert.equal(b.status, 0, b.stderr);
  const id = a.stdout.match(/\b([0-9a-f]{8})\b/)[1];
  assert.match(b.stdout, new RegExp(id));
  const all = R.fold(R.events());
  assert.equal(all.size, 1);
  assert.deepEqual(all.get(id).reporters, ['one', 'two']);
  // the same project again adds nothing
  cli(repo('one'), ...OPEN);
  assert.deepEqual(R.fold(R.events()).get(id).reporters, ['one', 'two']);
  // ids carry no label
  assert.equal(id, R.idOf({ tool: 'parity', where: 'tools/parity/x.mjs:10', expected: '4px', actual: '5px' }));
});

test('a claim shows while its session acted within the hour, then lapses', () => {
  fresh();
  const id = R.open({ tool: 't', where: 'w', repro: 'r', expected: 'e', actual: 'a' }, { project: 'p', head: 'h', at: 0 }).id;
  R.claim(id, 'sess-a', 1000);
  const quiet = () => 0;
  assert.equal(R.fold(R.events(), [], { now: 1000 + 30 * 60e3, activeAt: quiet }).get(id).claimedBy, 'sess-a');
  assert.equal(R.fold(R.events(), [], { now: 1000 + 61 * 60e3, activeAt: quiet }).get(id).claimedBy, null);
  // the session's own gate state kept fresh keeps it
  assert.equal(R.fold(R.events(), [], { now: 1000 + 61 * 60e3, activeAt: () => 1000 + 50 * 60e3 }).get(id).claimedBy, 'sess-a');
  R.release(id, 'sess-a', 2000);
  assert.equal(R.fold(R.events(), [], { now: 3000, activeAt: quiet }).get(id).claimedBy, null);
});

test('a ruling is routed back to its reporters, and confirmed there', () => {
  fresh();
  const id = R.open({ tool: 't', where: 'w', repro: 'node x', expected: 'e', actual: 'a' }, { project: 'proj', head: 'h', at: 0 }).id;
  R.triage(id, 'ruling', 'the project decides the gap');
  const got = R.fold(R.events()).get(id);
  assert.equal(got.status, 'routed');
  assert.deepEqual(R.forProject(R.fold(R.events()), 'proj').map((r) => r.id), [id]);
  assert.deepEqual(R.forProject(R.fold(R.events()), 'other'), []);
  assert.deepEqual(R.ranked(R.fold(R.events())), [], 'a routed report is not the toolkit\'s to fix');
  assert.throws(() => R.triage(id, 'opinion'));
});

test('a trailer on a commit that touches a test settles; one that does not, never', () => {
  fresh();
  const tk = repo('kit');
  const a = R.open({ tool: 't', where: 'a', repro: 'r', expected: 'e', actual: 'a' }, { project: 'proj', head: 'h', at: 0 }).id;
  const b = R.open({ tool: 't', where: 'b', repro: 'r', expected: 'e', actual: 'a' }, { project: 'proj', head: 'h', at: 0 }).id;
  commit(tk, 'tools/x/x.mjs', `fix b\n\nReport: ${b}`);
  commit(tk, 'tools/x/test-x.mjs', `fix a\n\nReport: ${a}`);
  const all = R.fold(R.events(), R.settling(tk));
  assert.equal(all.get(a).status, 'settled');
  assert.equal(all.get(b).status, 'open');
  // the settled one waits for its project
  assert.deepEqual(R.forProject(all, 'proj').map((r) => r.id), [a]);
});

test('confirm closes a settled report for the project that runs it', () => {
  fresh();
  const tk = repo('kit'), p = repo('proj');
  const id = R.open({ tool: 't', where: 'a', repro: 'r', expected: 'e', actual: 'a' }, { project: 'proj', head: 'h', at: 0 }).id;
  commit(tk, 'tests/cases.md', `fix\n\nReport: ${id}`);
  const r = cli(p, 'confirm', id);
  assert.equal(r.status, 0, r.stderr);
  const got = R.fold(R.events(), R.settling(tk)).get(id);
  assert.deepEqual(got.confirmed, ['proj']);
  assert.equal(got.done, true);
  assert.deepEqual(R.forProject(R.fold(R.events(), R.settling(tk)), 'proj'), []);
  assert.notEqual(cli(p, 'confirm', 'ffffffff').status, 0, 'an unknown id is refused');
});

test('the toolkit lists open reports by reporters, then age, stale past 14 days', () => {
  fresh();
  const DAY = 864e5, now = 30 * DAY;
  const old = R.open({ tool: 't', where: 'old', repro: 'r', expected: 'e', actual: 'a' }, { project: 'p', head: 'h', at: now - 20 * DAY }).id;
  const young = R.open({ tool: 't', where: 'young', repro: 'r', expected: 'e', actual: 'a' }, { project: 'p', head: 'h', at: now - DAY }).id;
  const many = R.open({ tool: 't', where: 'many', repro: 'r', expected: 'e', actual: 'a' }, { project: 'p', head: 'h', at: now - 2 * DAY }).id;
  R.open({ tool: 't', where: 'many', repro: 'r', expected: 'e', actual: 'a' }, { project: 'q', head: 'h', at: now - DAY });
  const all = R.fold(R.events(), [], { now });
  assert.deepEqual(R.ranked(all).map((r) => r.id), [many, old, young]);
  const lines = R.lines(R.ranked(all), now);
  assert.match(lines[0], new RegExp(`^${many} · t · many · 2 reporters · 2d`));
  assert.match(lines[1], /stale/);
  assert.doesNotMatch(lines[2], /stale/);
});

test('the closing pass counts the loop', () => {
  fresh();
  const tk = repo('kit'), DAY = 864e5, now = Date.now();
  const ids = ['a', 'b', 'c'].map((w, i) => R.open({ tool: 't', where: w, repro: 'r', expected: 'e', actual: 'a' }, { project: 'p', head: 'h', at: now - (i + 1) * DAY }).id);
  commit(tk, 'tools/test-x.mjs', `fix two\n\nReport: ${ids[0]}\nReport: ${ids[1]}`);
  const commits = R.settling(tk);
  const c = R.counts(R.fold(R.events(), commits, { now }), commits, now);
  assert.deepEqual({ open: c.open, settled: c.settled, multi: c.multi, settling: c.settling }, { open: 1, settled: 2, multi: 1, settling: 1 });
  assert.equal(c.oldest, '3d');
  assert.match(R.countsLine(c), /1 open.*oldest 3d.*2 settled.*1 of 1/);
  assert.match(fs.readFileSync(path.join(HERE, '../toolkit-check/closing.mjs'), 'utf8'), /countsLine/);
});

test('a project commit may name a report as its Toolkit: value', () => {
  fresh();
  const id = R.open({ tool: 't', where: 'w', repro: 'r', expected: 'e', actual: 'a' }, { project: 'p', head: 'h', at: 0 }).id;
  const TOOLKIT = path.resolve(HERE, '../..');
  assert.equal(where(`report ${id}`, TOOLKIT), null);
  assert.match(where('report 0badc0de', TOOLKIT), /no report/);
});

test('the stop refuses only a claim this session holds, unsettled and unreleased', () => {
  fresh();
  const tk = repo('kit');
  const id = R.open({ tool: 't', where: 'w', repro: 'r', expected: 'e', actual: 'a' }, { project: 'p', head: 'h', at: 0 }).id;
  assert.equal(R.claimNote('sess-x', tk), null);
  R.claim(id, 'sess-x');
  assert.match(R.claimNote('sess-x', tk), new RegExp(id));
  assert.equal(R.claimNote('sess-y', tk), null);
  commit(tk, 'tools/test-x.mjs', `fix\n\nReport: ${id}`);
  assert.equal(R.claimNote('sess-x', tk), null);
  const other = R.open({ tool: 't', where: 'w2', repro: 'r', expected: 'e', actual: 'a' }, { project: 'p', head: 'h', at: 0 }).id;
  R.claim(other, 'sess-x'); R.release(other, 'sess-x');
  assert.equal(R.claimNote('sess-x', tk), null);
});

test('the session start: the toolkit sees open reports, a project its settled ones with the repro', () => {
  fresh();
  const tk = repo('kit'), p = repo('proj');
  const open = R.open({ tool: 't', where: 'w', repro: 'node again.mjs', expected: 'e', actual: 'a' }, { project: 'proj', head: 'h', at: Date.now() }).id;
  const done = R.open({ tool: 't', where: 'w2', repro: 'node rerun.mjs', expected: 'e', actual: 'a' }, { project: 'proj', head: 'h', at: Date.now() }).id;
  commit(tk, 'tools/test-x.mjs', `fix\n\nReport: ${done}`);
  const kit = R.startLines(tk, tk).join('\n');
  assert.match(kit, new RegExp(open)); assert.doesNotMatch(kit, new RegExp(done));
  const proj = R.startLines(p, tk).join('\n');
  assert.match(proj, new RegExp(`${done}.*node rerun\\.mjs`)); assert.doesNotMatch(proj, new RegExp(open));
});

test('each report is routed to the toolkit session that fixes it, and the start lists that session\'s first', () => {
  fresh();
  const at = Date.now();
  const rt = R.open({ tool: 'parity', where: 'tools/parity/diff.mjs:40', repro: 'r', expected: 'e', actual: 'a' }, { project: 'p', head: 'h', at }).id;
  const kb = R.open({ tool: 'knowledge', where: 'knowledge/ui/components/button.md', repro: 'r', expected: 'e', actual: 'a' }, { project: 'p', head: 'h', at }).id;
  const gen = R.open({ tool: 'bin/check', where: 'bin/check:12', repro: 'r', expected: 'e', actual: 'a' }, { project: 'p', head: 'h', at }).id;
  const all = R.fold(R.events());
  assert.deepEqual([rt, kb, gen].map((id) => all.get(id).session), ['round-trip', 'toolkit-kb', 'toolkit-general']);
  assert.equal(R.route({ tool: 'snapshot', where: 'row 3' }), 'round-trip', 'a bare tool name is read as tools/<name>');
  assert.equal(R.route({ tool: 'x', where: 'tools/parity-extra/a.mjs' }), 'toolkit-general', 'a prefix is a whole folder');
  const tk = repo('kit');
  const kit = R.startLines(tk, tk, { session: 's', nameOf: () => 'toolkit-kb (session s)' });
  assert.match(kit.join('\n'), new RegExp(kb));
  assert.doesNotMatch(kit.join('\n'), new RegExp(`${rt}|${gen}`));
  assert.match(kit.at(-1), /2 others/);
  assert.match(cli(repo('p2'), 'open', '--tool', 'parity', '--where', 'tools/parity/z.mjs:1', '--repro', 'r', '--expected', 'e', '--actual', 'a').stdout, /round-trip/);
});
