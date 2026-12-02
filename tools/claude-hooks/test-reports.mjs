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
  assert.throws(() => R.release(id, 'sess-b'), /only its claimer/);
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
  const early = R.open({ tool: 't', where: 'b', repro: 'r', expected: 'e', actual: 'a' }, { project: 'proj', head: 'h', at: 0 }).id;
  assert.throws(() => R.confirm(early, 'proj', tk), /main is unreadable/, 'an unreadable main is said as such');
  commit(tk, 'x.txt', 'main');
  assert.throws(() => R.confirm(early, 'proj', tk), /is open/, 'an open report is not confirmed');
  const id = R.open({ tool: 't', where: 'a', repro: 'r', expected: 'e', actual: 'a' }, { project: 'proj', head: 'h', at: 0 }).id;
  commit(tk, 'tests/cases.md', `fix\n\nReport: ${id}`);
  assert.throws(() => R.confirm(id, 'other', tk), /only a reporter/);
  R.confirm(id, 'proj', tk);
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
  assert.equal(where(`report ${id}.`, TOOLKIT), null, 'trailing punctuation is not the id');
  fresh();
  assert.equal(where('report 0badc0de', TOOLKIT), null, 'no store here: an id-shaped value passes, unchecked');
  assert.match(where('report nonsense', TOOLKIT), /no report/);
});

test('the stop refuses only a claim this session holds, unsettled and unreleased', () => {
  fresh();
  const tk = repo('kit'); commit(tk, 'x.txt', 'main');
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
  const tk = repo('kit'); commit(tk, 'x.txt', 'main');
  const kit = R.startLines(tk, tk, { session: 's', nameOf: () => 'toolkit-kb (session s)' });
  assert.match(kit.join('\n'), new RegExp(kb));
  assert.doesNotMatch(kit.join('\n'), new RegExp(`${rt}|${gen}`));
  assert.match(kit.at(-1), /2 others/);
  assert.match(cli(repo('p2'), 'open', '--tool', 'parity', '--where', 'tools/parity/z.mjs:1', '--repro', 'r', '--expected', 'e', '--actual', 'a').stdout, /round-trip/);
});

test('the same gap: its line may move, its wording may differ, and --same joins it', () => {
  fresh();
  const base = { tool: 'parity', where: 'tools/parity/x.mjs:10', repro: 'r', expected: '4px', actual: '5px' };
  const a = R.open(base, { project: 'one', head: 'h' });
  const moved = R.open({ ...base, where: 'tools/parity/x.mjs:57', expected: '  4PX' }, { project: 'two', head: 'h' });
  assert.equal(moved.id, a.id, 'a line that moved and spacing are the same report');
  const worded = R.open({ ...base, expected: 'a 4px border' }, { project: 'three', head: 'h' });
  assert.notEqual(worded.id, a.id);
  assert.deepEqual(worded.near.map((r) => r.id), [a.id], 'the open one on that tool and file is offered');
  const joined = R.open({ ...base, expected: 'four pixels' }, { project: 'four', head: 'h', same: a.id });
  assert.equal(joined.id, a.id);
  assert.deepEqual(R.fold(R.events()).get(a.id).reporters, ['one', 'two', 'four']);
  assert.throws(() => R.open(base, { project: 'five', head: 'h', same: 'ffffffff' }), /no report/);
});

test('a gap seen again after its fix reopens it: older settles and closes no longer count', () => {
  fresh();
  const tk = repo('kit');
  const f = { tool: 't', where: 'a.mjs:1', repro: 'r', expected: 'e', actual: 'a' };
  const id = R.open(f, { project: 'p', head: 'h', at: 1000, toolkit: tk }).id;
  commit(tk, 'tools/test-a.mjs', `fix\n\nReport: ${id}`);
  assert.equal(R.fold(R.events(), R.settling(tk)).get(id).status, 'settled');
  R.claim(id, 'sess-r'); R.triage(id, 'gap');
  const later = Date.now() + 5000;
  const again = R.open(f, { project: 'p', head: 'h', toolkit: tk, at: later });
  assert.equal(again.reopened, true);
  const back = R.fold(R.events(), R.settling(tk), { now: later });
  assert.equal(back.get(id).status, 'open');
  assert.deepEqual([back.get(id).opened, back.get(id).claim, back.get(id).triage], [later, null, null], 'age, claim and triage start again');
  // a fix landed in the same second as the reopen still counts: git keeps seconds
  const r2 = R.open({ ...f, where: 'c.mjs' }, { project: 'p', head: 'h', toolkit: tk, at: 1000 }).id;
  commit(tk, 'tools/test-c.mjs', `fix\n\nReport: ${r2}`);
  R.open({ ...f, where: 'c.mjs' }, { project: 'p', head: 'h', toolkit: tk, at: R.settling(tk)[0].at + 900 });
  assert.equal(R.fold(R.events(), R.settling(tk)).get(r2).status, 'settled');
  // closed as wrong: a repeat opens it again
  const closed = R.open({ ...f, where: 'b.mjs' }, { project: 'p', head: 'h', toolkit: tk }).id;
  R.close(closed, 'wrong');
  R.open({ ...f, where: 'b.mjs' }, { project: 'p', head: 'h', toolkit: tk });
  assert.equal(R.fold(R.events()).get(closed).status, 'open');
  // closed as a duplicate: a repeat joins the one it repeats, and the duplicate stays closed
  const target = R.open({ ...f, where: 'd.mjs' }, { project: 'p', head: 'h', toolkit: tk }).id;
  const dup = R.open({ ...f, where: 'e.mjs' }, { project: 'p', head: 'h', toolkit: tk }).id;
  assert.throws(() => R.close(dup, 'same', 'ffffffff'), /no report/);
  R.close(dup, 'same gap', target);
  const rep2 = R.open({ ...f, where: 'e.mjs' }, { project: 'q', head: 'h', toolkit: tk });
  assert.equal(rep2.id, target);
  const all = R.fold(R.events());
  assert.equal(all.get(dup).status, 'closed');
  assert.deepEqual(all.get(target).reporters, ['p', 'q']);
  // a confirmed ruling raised again is open again
  const ruled = R.open({ ...f, where: 'g.mjs' }, { project: 'p', head: 'h', toolkit: tk }).id;
  R.triage(ruled, 'ruling'); R.confirm(ruled, 'p', tk);
  assert.equal(R.open({ ...f, where: 'g.mjs' }, { project: 'p', head: 'h', toolkit: tk }).reopened, true);
  assert.equal(R.fold(R.events()).get(ruled).status, 'open');
});

test('a reporter\'s label and folder never reach what a report says; its tool and place stay as given', () => {
  fresh();
  const p = repo('acme-site');
  const r = cli(p, 'open', '--tool', 'parity', '--where', 'tools/parity/x.mjs:4', '--repro', `cd ${p} && node eval.mjs --project acme-site`, '--expected', 'acme-site draws 4px', '--actual', '5px');
  assert.equal(r.status, 0, r.stderr);
  const text = fs.readFileSync(R.storePath(), 'utf8');
  assert.doesNotMatch(text.replace(/"project":"acme-site"/, ''), /acme-site/);
  assert.match(text, /cd <project> && node eval\.mjs --project <project>/);
  const id = r.stdout.slice(0, 8);
  R.triage(id, 'ruling');
  assert.match(R.startLines(p, repo('kit')).join('\n'), /acme-site/, 'shown back to the project with its own label');
  const TK = path.resolve(HERE, '../..');
  const u = (t, label = 'acme', dir = '/home-dir/projects/acme') => R.unlabel(t, label, dir, TK);
  assert.equal(u('AcmeButton reads acme_tokens.json'), '<project>Button reads <project>_tokens.json');
  assert.equal(R.unlabel('cd /home-dir/projects/acme-old/y', 'zeta', '/home-dir/projects/acme', TK), 'cd /home-dir/projects/acme-old/y', 'another folder that starts the same stays');
  if (process.platform === 'darwin') assert.equal(u('cd /HOME-DIR/Projects/ACME/src', 'zeta'), 'cd <project>/src', 'a folder in other case is the same folder on macOS');
  assert.equal(u('read knowledge/web/forms.md for web', 'web', '/p/web'), 'read knowledge/web/forms.md for <project>', 'a segment of the toolkit\'s own tree stays');
  assert.equal(u('the toolkit runs tools/parity', 'acme'), 'the toolkit runs tools/parity');
  assert.equal(R.open({ tool: 'acme', where: 'acme/x.mjs', repro: 'acme', expected: 'e', actual: 'a' }, { project: 'acme', head: 'h' }).id, R.idOf({ tool: 'acme', where: 'acme/x.mjs', expected: 'e', actual: 'a' }), 'the id is the same whoever reports it');
  const own = cli(TK, 'open', '--tool', 't', '--where', 'w', '--repro', 'r', '--expected', 'e', '--actual', 'a');
  assert.notEqual(own.status, 0); assert.match(own.stderr, /never from the toolkit/);
});

test('a flag with no value is refused', () => {
  assert.throws(() => R.flags(['--tool', '--where', 'x']), /--tool takes a value/);
  assert.throws(() => R.flags(['--note']), /--note takes a value/);
  assert.deepEqual(R.flags(['--open']), { _: [], open: true });
  assert.deepEqual(R.flags(['--tool=parity', 'x']), { _: ['x'], tool: 'parity' });
  assert.notEqual(cli(repo('p'), 'open', '--tool').status, 0);
});

test('a main that cannot be read is said, and refuses no claim; a Report: line that is no trailer is said', () => {
  fresh();
  const none = repo('kit');
  const id = R.open({ tool: 't', where: 'w', repro: 'r', expected: 'e', actual: 'a' }, { project: 'p', head: 'h', toolkit: none }).id;
  R.claim(id, 'sess-z');
  assert.match(R.readMain(none).unread, /origin\/main/);
  assert.equal(R.claimNote('sess-z', none), null);
  assert.match(R.startLines(none, none).join('\n'), /settling not read/);
  const tk = repo('kit');
  commit(tk, 'tools/test-x.mjs', `fix\n\nReport: ${id}\n\nmore words after it`);
  const m = R.readMain(tk);
  assert.equal(m.commits.length, 0);
  assert.equal(m.strays.length, 1);
  assert.match(R.countsLine(R.counts(R.fold(R.events(), m.commits), m.commits, Date.now(), m)), /does not read as a trailer/);
});

test('a torn last line is skipped, and the next event starts a line of its own', () => {
  fresh();
  fs.writeFileSync(R.storePath(), '{"at":1,"kind":"open","id":"torn');
  const id = R.open({ tool: 't', where: 'w', repro: 'r', expected: 'e', actual: 'a' }, { project: 'p', head: 'h' }).id;
  assert.deepEqual([...R.fold(R.events()).keys()], [id]);
});

test('a place names its file whatever form its line takes', () => {
  for (const w of ['a/b.mjs:12', 'a/b.mjs:12-14', 'a/b.mjs#L12', 'a/b.mjs#L12-L20', 'a/b.mjs line 12', 'a/b.mjs, line 12']) assert.equal(R.fileOf(w), 'a/b.mjs', w);
});
