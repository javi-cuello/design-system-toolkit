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
// (an open plan with these stages to run, never this machine's plans: what a hold may wait for)
const PLANS = process.env.TOOLKIT_PLANS_DIR = path.join(TMP, 'plans'), PLAN = path.join(PLANS, 'p.md');
fs.mkdirSync(PLANS);
const plan = (...ids) => fs.writeFileSync(PLAN, `# P\n\n| Stage | Goal | Exit |\n|---|---|---|\n${ids.map((i) => `| ${i} | g | \`true\` |\n`).join('')}`);
plan('S3', 'S4', 'S4b', 'S5', 'S6', 'S9');
// (the alias key a test's own, never this machine's: privacy.cjs aliasOf)
process.env.TOOLKIT_ALIAS_KEY_FILE = path.join(TMP, 'alias-key');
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
  for (const f of [file].flat()) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), String(Math.random()));
    git(dir, 'add', f);
  }
  git(dir, 'commit', '-q', '-m', msg);
  git(dir, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
}
const fresh = () => fs.rmSync(R.storePath(), { force: true });
const CLI = path.join(HERE, 'reports.mjs');
const cli = (cwd, ...args) => spawnSync('node', [CLI, ...args], { cwd, encoding: 'utf8', env: { ...process.env, TOOLKIT_STATE_DIR: TMP, CLAUDE_CODE_SESSION_ID: 'sess-cli', TOOLKIT_REPORTS_FETCH: 'off' } });
/* A report against a fixture toolkit (FIX, or the toolkit option): its tool folder and its place's file are made
   there first, since open takes only a toolkit tool and a file the toolkit has. */
const FIX = fs.mkdtempSync(path.join(TMP, 'fix-'));
const TOPS = ['bin', 'standards', 'knowledge', 'research'];
function O(f, opts = {}) {
  const tk = opts.toolkit || FIX;
  // a bare place is a file in the tool's own folder, where the tool is read from
  if (!String(f.where).includes('/')) f = { ...f, where: `tools/${f.tool}/${f.where}` };
  fs.mkdirSync(path.join(tk, f.tool.includes('/') || TOPS.includes(f.tool) ? f.tool : `tools/${f.tool}`), { recursive: true });
  const file = path.join(tk, String(f.where).split(/[:#\s]/)[0]);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (!fs.existsSync(file)) fs.writeFileSync(file, '');
  return R.open('impact' in f ? f : { impact: 'minor', ...f }, { toolkit: tk, ...opts });
}
const OPEN = ['open', '--tool', 'parity', '--where', 'tools/parity/run.mjs:10', '--repro', 'node tools/parity/run.mjs', '--expected', '4px', '--actual', '5px', '--impact', 'wrong'];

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

test('a second report on the same tool and file says which it is: --same joins, --new opens another', () => {
  fresh();
  const a = cli(repo('one'), ...OPEN);
  assert.equal(a.status, 0, a.stderr);
  const id = a.stdout.slice(0, 8);
  // another project, the line moved and the words its own: asked, never guessed
  const moved = OPEN.map((x) => (x === 'tools/parity/run.mjs:10' ? 'tools/parity/run.mjs#L57' : x === '5px' ? 'a 5px border' : x));
  const asked = cli(repo('two'), ...moved);
  assert.equal(asked.status, 3, asked.stdout + asked.stderr);
  assert.match(asked.stderr, new RegExp(`${id}.*\\n.*--same <id>[\\s\\S]*--new`));
  assert.equal(R.fold(R.events()).size, 1, 'nothing written until the reporter says');
  const joined = cli(repo('two'), ...moved, '--same', id);
  assert.equal(joined.status, 0, joined.stderr); assert.match(joined.stdout, /joined/);
  assert.deepEqual(R.fold(R.events()).get(id).reporters, ['one', 'two']);
  const other = cli(repo('three'), ...moved, '--new');
  assert.equal(other.status, 0, other.stderr);
  assert.notEqual(other.stdout.slice(0, 8), id);
  assert.equal(R.fold(R.events()).size, 2);
  // the id is the tool, the file and a random part: no wording, no label, and never the same twice
  assert.notEqual(R.idOf('parity', 'tools/parity/run.mjs:99', 'a'), R.idOf('parity', 'tools/parity/run.mjs', 'b'));
  const third = cli(repo('five'), ...moved, '--new');
  assert.equal(new Set([id, other.stdout.slice(0, 8), third.stdout.slice(0, 8)]).size, 3);
  assert.notEqual(cli(repo('four'), ...moved, '--same', id, '--new').status, 0, '--same and --new together are refused');
});

test('a claim shows while its session acted within the hour, then lapses', () => {
  fresh();
  const id = O({ tool: 't', where: 'w', repro: 'r', expected: 'e', actual: 'a' }, { project: 'p', head: 'h', at: 0 }).id;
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
  const id = O({ tool: 't', where: 'w', repro: 'node x', expected: 'e', actual: 'a' }, { project: 'proj', head: 'h', at: 0 }).id;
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
  const a = O({ tool: 't', where: 'a', repro: 'r', expected: 'e', actual: 'a' }, { project: 'proj', head: 'h', at: 0 }).id;
  const b = O({ tool: 't', where: 'b', repro: 'r', expected: 'e', actual: 'a' }, { project: 'proj', head: 'h', at: 0 }).id;
  commit(tk, 'tools/x/x.mjs', `fix b\n\nReport: ${b}`);
  commit(tk, 'tools/x/test-x.mjs', `fix a\n\nReport: ${a}`);
  const all = R.fold(R.events(), R.settling(tk));
  assert.equal(all.get(a).status, 'settled');
  assert.equal(all.get(b).status, 'open');
  // prose alone (a knowledge page) settles; prose beside code without a test does not
  const k = O({ tool: 't', where: 'k', repro: 'r', expected: 'e', actual: 'a' }, { project: 'proj', head: 'h', at: 0 }).id;
  const m = O({ tool: 't', where: 'm', repro: 'r', expected: 'e', actual: 'a' }, { project: 'proj', head: 'h', at: 0 }).id;
  commit(tk, 'knowledge/ui/page.md', `fill k\n\nReport: ${k}`);
  commit(tk, ['tools/x/README.md', 'tools/x/y.mjs'], `fix m\n\nReport: ${m}`);
  const after = R.fold(R.events(), R.settling(tk));
  assert.equal(after.get(k).status, 'settled', 'a prose-only commit settles');
  assert.equal(after.get(m).status, 'open', 'prose beside untested code does not');
  // the settled one waits for its project
  assert.deepEqual(R.forProject(all, 'proj').map((r) => r.id), [a]);
});

test('confirm closes a settled report for the project that runs it', () => {
  fresh();
  const tk = repo('kit'), p = repo('proj');
  const early = O({ tool: 't', where: 'b', repro: 'r', expected: 'e', actual: 'a' }, { project: 'proj', head: 'h', at: 0 }).id;
  assert.throws(() => R.confirm(early, 'proj', tk), /main is unreadable/, 'an unreadable main is said as such');
  commit(tk, 'x.txt', 'main');
  assert.throws(() => R.confirm(early, 'proj', tk), /is open/, 'an open report is not confirmed');
  const id = O({ tool: 't', where: 'a', repro: 'r', expected: 'e', actual: 'a' }, { project: 'proj', head: 'h', at: 0 }).id;
  commit(tk, 'tests/cases.md', `fix\n\nReport: ${id}`);
  assert.throws(() => R.confirm(id, 'other', tk), /only a reporter/);
  R.confirm(id, 'proj', tk);
  const got = R.fold(R.events(), R.settling(tk)).get(id);
  assert.deepEqual(got.confirmed, ['proj']);
  assert.equal(got.done, true);
  assert.deepEqual(R.forProject(R.fold(R.events(), R.settling(tk)), 'proj'), []);
  assert.notEqual(cli(p, 'confirm', 'ffffffff').status, 0, 'an unknown id is refused');
  // a report the toolkit filed is done once its fix settles it: the fixer confirms nothing
  const own = O({ tool: 't', where: 'c', repro: 'r', expected: 'e', actual: 'a' }, { project: R.TOOLKIT_REPORTER, head: 'h', at: 0 }).id;
  assert.equal(R.fold(R.events(), R.settling(tk)).get(own).done, false, 'open, it is not done');
  commit(tk, 'tests/own.md', `fix\n\nReport: ${own}`);
  assert.equal(R.fold(R.events(), R.settling(tk)).get(own).done, true);
  // ruled, it is done too: no confirm will ever come from it; beside a project, only the project's confirm is waited on
  const ruled = O({ tool: 't', where: 'd', repro: 'r', expected: 'e', actual: 'a' }, { project: R.TOOLKIT_REPORTER, head: 'h', at: 0 }).id;
  R.triage(ruled, 'ruling', '');
  assert.equal(R.fold(R.events(), R.settling(tk)).get(ruled).done, true);
  const both = O({ tool: 't', where: 'e', repro: 'r', expected: 'e', actual: 'a' }, { project: 'proj', head: 'h', at: 0 }).id;
  O({ tool: 't', where: 'e', repro: 'r', expected: 'e', actual: 'a' }, { project: R.TOOLKIT_REPORTER, head: 'h', at: 0, same: both });
  commit(tk, 'tests/both.md', `fix\n\nReport: ${both}`);
  assert.equal(R.fold(R.events(), R.settling(tk)).get(both).done, false, 'the project has not confirmed');
  R.confirm(both, 'proj', tk);
  assert.equal(R.fold(R.events(), R.settling(tk)).get(both).done, true);
});

test('the toolkit lists open reports by reporters, then age, stale past 14 days', () => {
  fresh();
  const DAY = 864e5, now = 30 * DAY;
  const old = O({ tool: 't', where: 'old', repro: 'r', expected: 'e', actual: 'a' }, { project: 'p', head: 'h', at: now - 20 * DAY }).id;
  const young = O({ tool: 't', where: 'young', repro: 'r', expected: 'e', actual: 'a' }, { project: 'p', head: 'h', at: now - DAY }).id;
  const many = O({ tool: 't', where: 'many', repro: 'r', expected: 'e', actual: 'a' }, { project: 'p', head: 'h', at: now - 2 * DAY }).id;
  O({ tool: 't', where: 'many', repro: 'r', expected: 'e', actual: 'a' }, { project: 'q', head: 'h', at: now - DAY, same: many });
  const all = R.fold(R.events(), [], { now });
  assert.deepEqual(R.ranked(all).map((r) => r.id), [many, old, young]);
  const lines = R.lines(R.ranked(all), now);
  assert.match(lines[0], new RegExp(`^${many} · tools/t · tools/t/many · impact: minor · 2 reporters · 2d`));
  assert.match(lines[1], /stale/);
  assert.doesNotMatch(lines[2], /stale/);
});

test('the closing pass counts the loop', () => {
  fresh();
  const tk = repo('kit'), DAY = 864e5, now = Date.now();
  const ids = ['a', 'b', 'c'].map((w, i) => O({ tool: 't', where: w, repro: 'r', expected: 'e', actual: 'a' }, { project: 'p', head: 'h', at: now - (i + 1) * DAY }).id);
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
  const id = O({ tool: 't', where: 'w', repro: 'r', expected: 'e', actual: 'a' }, { project: 'p', head: 'h', at: 0 }).id;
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
  const id = O({ tool: 't', where: 'w', repro: 'r', expected: 'e', actual: 'a' }, { project: 'p', head: 'h', at: 0 }).id;
  assert.equal(R.claimNote('sess-x', tk), null);
  R.claim(id, 'sess-x');
  assert.match(R.claimNote('sess-x', tk), new RegExp(id));
  assert.equal(R.claimNote('sess-y', tk), null);
  commit(tk, 'tools/test-x.mjs', `fix\n\nReport: ${id}`);
  assert.equal(R.claimNote('sess-x', tk), null);
  const other = O({ tool: 't', where: 'w2', repro: 'r', expected: 'e', actual: 'a' }, { project: 'p', head: 'h', at: 0 }).id;
  R.claim(other, 'sess-x'); R.release(other, 'sess-x');
  assert.equal(R.claimNote('sess-x', tk), null);
});

test('due: what a session still has to handle, by its claims and by its name, before a checkout or a stage exit', () => {
  fresh();
  const tk = repo('kit'); commit(tk, 'x.txt', 'main');
  const mk = (w) => O({ tool: 't', where: w, repro: 'node x.mjs', expected: 'e', actual: 'a' }, { project: 'p', head: 'h', at: 0 }).id;
  const routed = mk('w1'), mine = mk('w2'), held = mk('w3'), theirs = mk('w4'), fixed = mk('w5');
  const ids = (s, name) => R.due(s, { name, toolkit: tk }).due.map((r) => r.id).sort();
  const name = R.fold(R.events()).get(routed).session; // every report here routes to the same session
  R.claim(mine, 'sess-a');
  R.claim(held, 'sess-a'); R.hold(held, 'sess-a', 'stage S9: its front', 'node x.mjs → 1 wrong');
  R.claim(theirs, 'sess-b'); R.hold(theirs, 'sess-b', 'stage S9: in hand', 'node x.mjs → 1 wrong');
  commit(tk, 'tools/test-x.mjs', `fix\n\nReport: ${fixed}`);
  assert.deepEqual(ids('sess-a', name), [routed, mine].sort(), 'routed and unclaimed, and claimed unheld, are due; held, held by another and settled are not');
  assert.deepEqual(ids('sess-a', ''), [mine], 'a session whose name is not known: its claims only');
  assert.deepEqual(ids('sess-c', 'nobody'), [], 'another name: nothing');
  R.claim(routed, 'sess-b');
  assert.deepEqual(ids('sess-a', name), [mine], 'another session working on it now: not due here');
  assert.deepEqual(ids('sess-b', name), [routed], 'but due for the one that claimed it, until held or settled');
  // the same reports by their tool, whoever holds them: what a stage's exit read lists (status.mjs --meets)
  const on = (kit, ...tools) => { const o = R.openOn(tools, { toolkit: kit }); return { ids: o.open.map((r) => r.id).sort(), unread: o.unread }; };
  assert.deepEqual(on(tk, R.fold(R.events()).get(mine).tool), { ids: [routed, mine].sort(), unread: '' }, 'open and unheld, claimed or not; the held and the settled are not');
  assert.deepEqual(on(tk, 'tools/none').ids, [], 'another tool: none');
  assert.ok(on(repo('nomain'), 't').unread, 'main not read is said: a settled one may show as open');
  // a hold counts at any age while its stage is to run, whatever its number, never at its own stage's exit
  const file = R.fold(R.events()).get(held).where.split(/[:#\s]/)[0], at = (stage, days) => R.openOn([file], { stage, toolkit: tk, now: Date.now() + days * 864e5 }).open.length;
  R.hold(held, 'sess-a', 'waits on stage S4b (breakpoints); S2 exited', 'node x.mjs → 1 wrong');
  assert.deepEqual([at('S2', 0), at('S2', 9), at('S4', 9), at('S4b', 0), at('S10', 0)], [0, 0, 0, 1, 0], 'a hold for stage S4b');
  R.hold(held, 'sess-a', 'Stage S4b, breakpoints', 'node x.mjs → 1 wrong');
  assert.equal(at('S4b', 0), 1, 'a capital names it too');
  fs.appendFileSync(R.storePath(), '{"kind":"op\n');
  assert.match(on(tk, 'tools/none').unread, /1 line/, 'a line that cannot be read may be a report: said');
  fs.writeFileSync(R.storePath(), fs.readFileSync(R.storePath(), 'utf8').replace('{"kind":"op\n', ''));
  // handed over: routed to the other session from now on, its claim dropped
  const other = ['toolkit-general', 'round-trip', 'toolkit-kb'].find((n) => n !== name);
  R.reroute(routed, other);
  assert.deepEqual(ids('sess-b', name), [], 'a report handed over is no longer due here');
  assert.deepEqual(ids('sess-x', other), [routed], 'it is due for the session it went to');
  assert.throws(() => R.reroute(routed, 'nobody'), /route takes one of/);
  // a name no report routes to: claims only, and said; main unread: said
  assert.match(R.due('sess-a', { name: 'kb 2', toolkit: tk }).unrouted, /were not checked/);
  assert.equal(R.due('sess-a', { name, toolkit: tk }).unrouted, '');
  assert.ok(R.due('sess-a', { name, toolkit: repo('bare') }).unread, 'a toolkit whose main cannot be read says so');
});

test('the session start: the toolkit sees open reports, a project its settled ones with the repro', () => {
  fresh();
  const tk = repo('kit'), p = repo('proj');
  const open = O({ tool: 't', where: 'w', repro: 'node again.mjs', expected: 'e', actual: 'a' }, { project: 'proj', head: 'h', at: Date.now() }).id;
  const done = O({ tool: 't', where: 'w2', repro: 'node rerun.mjs', expected: 'e', actual: 'a' }, { project: 'proj', head: 'h', at: Date.now() }).id;
  commit(tk, 'tools/test-x.mjs', `fix\n\nReport: ${done}`);
  const kit = R.startLines(tk, tk).join('\n');
  assert.match(kit, new RegExp(open)); assert.doesNotMatch(kit, new RegExp(done));
  const proj = R.startLines(p, tk).join('\n');
  assert.match(proj, new RegExp(`${done}.*node rerun\\.mjs`)); assert.doesNotMatch(proj, new RegExp(open));
});

test('the session start: its own reports over a day old with nobody on them are said first, as overdue', () => {
  fresh();
  const tk = repo('kit'), now = Date.now(), H = 3600 * 1000;
  const o = (where, at, impact) => O({ tool: 'parity', where, repro: 'r', expected: 'e', actual: 'a', impact }, { project: 'p', head: 'h', at }).id;
  let name = R.route({ tool: 'parity', where: 'b.mjs' });
  const young = o('a.mjs', now - 2 * H, 'blocks'), old = o('b.mjs', now - 25 * H, 'minor'), taken = o('c.mjs', now - 30 * H, 'wrong');
  R.claim(taken, 'another-session');
  const held = o('d.mjs', now - 30 * H, 'wrong');
  R.claim(held, 'sess-a', now - 29 * H); R.hold(held, 'sess-a', 'stage S3: its front', 'node d.mjs → 1 wrong', now - 29 * H);
  const kit = () => R.startLines(tk, tk, { now, session: 's', nameOf: () => name }), at = (L, what) => L.findIndex((l) => l.includes(what));
  const L = kit();
  assert.ok(at(L, 'overdue') > 0 && at(L, 'overdue') < at(L, old) && at(L, old) < at(L, 'the others:'), L.join('\n'));
  for (const id of [young, taken, held]) assert.ok(at(L, 'the others:') < at(L, id), `${id}\n${L.join('\n')}`);
  const mine = name; name = 'a-helper'; assert.doesNotMatch(kit().join('\n'), /overdue/, 'no report is routed to a session of another name: none is its own'); name = mine;
  R.close(old, 'done');
  assert.doesNotMatch(kit().join('\n'), /overdue|the others:/);
});

test('the session start: a project hears the toolkit\'s upgrade notice to it, to act on and confirm, never to record as a ruling', () => {
  fresh();
  const tk = repo('kit'), p = repo('proj');
  const n = O({ where: R.NOTICES, tool: 'tools/project-check', repro: 'node pin.mjs <project> abc', expected: 'green at green/x', actual: 'red at green/x', fix: 'bump the pin once green' }, { project: 'proj', head: 'h', isNew: true }).id;
  R.triage(n, 'ruling', 'upgrade notice: red at green/x');
  const proj = R.startLines(p, tk).join('\n');
  assert.match(proj, new RegExp(`${n}.*upgrade notice: red at green/x: bump the pin once green; then bin/report confirm ${n}`));
  assert.doesNotMatch(proj, /record it in the context document/);
  assert.equal(R.due('s', { name: 'toolkit-general', toolkit: tk }).due.length, 0, 'never due for a toolkit session');
});

test('a report opened with its triage is one event: never an open report routed to a toolkit session between two appends', () => {
  fresh();
  const n = O({ where: R.NOTICES, tool: 'tools/project-check', repro: 'node pin.mjs <project> abc', expected: 'green at green/x', actual: 'red at green/x' }, { project: 'proj', head: 'h', isNew: true, triage: { class: 'ruling', note: 'upgrade notice: red at green/x' } }).id;
  const evs = R.events();
  assert.equal(evs.length, 1, JSON.stringify(evs));
  const r = R.fold(evs).get(n);
  assert.equal(r.status, 'routed'); assert.equal(r.triage.note, 'upgrade notice: red at green/x');
  assert.throws(() => O({ where: R.NOTICES, tool: 'tools/project-check', repro: 'r', expected: 'e', actual: 'a' }, { project: 'proj', head: 'h', isNew: true, triage: { class: 'bogus' } }), /triage takes one of/);
  assert.equal(R.events().length, 1, 'a bad triage writes nothing');
});

test('the session start: a project hears, once, each accepted reading a land moved in it on purpose (Reading: by alias)', async () => {
  fresh();
  const { aliasOf } = (await import('node:module')).createRequire(import.meta.url)('../shared/privacy.cjs');
  const tk = repo('kit'), p = repo('proj');
  // (a project's label is projects.cjs's: its home in the repo, `proj`)
  fs.mkdirSync(path.join(p, 'figma-design-system')); fs.writeFileSync(path.join(p, 'figma-design-system', 'design-system-context.md'), '# proj\n');
  commit(tk, 'tools/x.mjs', `reader\n\nReading: ${aliasOf('proj')}/box, p-00000000/rule: the reader now reads one more row`);
  const first = R.startLines(p, tk).join('\n');
  assert.match(first, new RegExp(`moved the accepted self, second or browser readings of ${aliasOf('proj')} `), 'named by its alias, as the trailer names it');
  assert.match(first, /[0-9a-f]{10} · box: the reader now reads one more row/);
  assert.doesNotMatch(first, /rule/, 'another project\'s component is not this one\'s');
  assert.doesNotMatch(R.startLines(p, tk).join('\n'), /box/, 'heard once, then not again');
  // (a trailer wrapped onto a second line, as git folds it: read whole)
  commit(tk, 'tools/y.mjs', `again\n\nReading: ${aliasOf('proj')}/chip: a second land\n  wrapped onto a line of its own`);
  const next = R.startLines(p, tk).join('\n');
  assert.match(next, /chip: a second land wrapped onto a line of its own/); assert.doesNotMatch(next, /box/);
  assert.doesNotMatch(R.startLines(repo('other'), tk).join('\n'), /Reading|moved the accepted/, 'a project no trailer names hears nothing');
  // (a repo of several systems: each heard by its own label, `<repo>-<system>`, never the repo's name)
  const multi = repo('many');
  fs.mkdirSync(path.join(multi, 'figma-design-system', 'web'), { recursive: true }); fs.writeFileSync(path.join(multi, 'figma-design-system', 'web', 'design-system-context.md'), '# web\n');
  commit(tk, 'tools/z.mjs', `multi\n\nReading: ${aliasOf('many-web')}/tab, ${aliasOf('many')}/menu: a system's land`);
  const sys = R.startLines(multi, tk).join('\n');
  assert.match(sys, new RegExp(`readings of ${aliasOf('many-web')} .*\\n.*tab: a system's land`)); assert.doesNotMatch(sys, /menu/, 'the repo\'s own name is no project here');
  assert.ok(!fs.readdirSync(path.dirname(R.heardFile())).some((f) => f.endsWith('.tmp')), 'the heard file written whole, no temp left');
  // (a session in a worktree of the project's repo: the project found through its main worktree)
  const wt = path.join(path.dirname(multi), 'wt');
  git(multi, 'add', '.'); git(multi, 'commit', '-qm', 'home'); git(multi, 'worktree', 'add', '-q', wt);
  commit(tk, 'tools/w.mjs', `worktree\n\nReading: ${aliasOf('many-web')}/pill: heard from a worktree`);
  assert.match(R.startLines(wt, tk).join('\n'), /pill: heard from a worktree/);
});

test('each report is routed to the toolkit session that fixes it, and the start lists that session\'s first', () => {
  fresh();
  const at = Date.now();
  const rt = O({ tool: 'parity', where: 'tools/parity/diff.mjs:40', repro: 'r', expected: 'e', actual: 'a' }, { project: 'p', head: 'h', at }).id;
  const kb = O({ tool: 'knowledge', where: 'knowledge/ui/components/button.md', repro: 'r', expected: 'e', actual: 'a' }, { project: 'p', head: 'h', at }).id;
  const gen = O({ tool: 'bin', where: 'bin/check:12', repro: 'r', expected: 'e', actual: 'a' }, { project: 'p', head: 'h', at }).id;
  const all = R.fold(R.events());
  assert.deepEqual([rt, kb, gen].map((id) => all.get(id).session), ['round-trip', 'toolkit-kb', 'toolkit-general']);
  assert.equal(R.route({ tool: 'snapshot', where: 'row 3' }), 'round-trip', 'a bare tool name is read as tools/<name>');
  assert.equal(R.route({ tool: 'round-trip', where: 'tools/round-trip/exit.mjs:91' }), 'round-trip', 'the new round trip\'s folder is its session\'s too');
  assert.equal(R.route({ tool: 'x', where: 'tools/parity-extra/a.mjs' }), 'toolkit-general', 'a prefix is a whole folder');
  for (const where of ['tools/shared/status.mjs:633', 'tools/shared/ship.mjs:99', 'tools/claude-hooks/progress.mjs:97']) assert.equal(R.route({ tool: R.toolFromWhere(where), where }), 'toolkit-wow', 'a route may name one file');
  assert.equal(R.route({ tool: 'shared', where: 'tools/shared/status-x.mjs' }), 'toolkit-general', 'a file route is that file alone');
  for (const w of ['tools/shared/status.mjs row 3', 'tools/shared/status.mjs#L5']) assert.equal(R.route({ tool: 'shared', where: w }), 'toolkit-wow', `a file route takes ${w}`);
  const tk = repo('kit'); commit(tk, 'x.txt', 'main');
  const kit = R.startLines(tk, tk, { session: 's', nameOf: () => 'toolkit-kb (session s)' });
  assert.match(kit.join('\n'), new RegExp(kb));
  assert.doesNotMatch(kit.join('\n'), new RegExp(`${rt}|${gen}`));
  assert.match(kit.at(-1), /2 others/);
  assert.match(cli(repo('p2'), 'open', '--tool', 'parity', '--where', 'tools/parity/run.mjs:1', '--repro', 'r', '--expected', 'e', '--actual', 'a', '--impact', 'minor').stdout, /round-trip/);
});

test('a gap seen again after its fix: --same reopens it, and only a later fix settles it', () => {
  fresh();
  const tk = repo('kit');
  const f = { tool: 't', where: 'a.mjs:1', repro: 'r', expected: 'e', actual: 'a' };
  const id = O(f, { project: 'p', head: 'h', at: 1000, toolkit: tk }).id;
  commit(tk, 'tools/test-a.mjs', `fix\n\nReport: ${id}`);
  const first = R.settling(tk)[0].sha;
  assert.equal(R.fold(R.events(), R.settling(tk)).get(id).status, 'settled');
  // the repeat is asked, then reopens by --same
  assert.equal(O(f, { project: 'p', head: 'h', toolkit: tk }).id, null, 'a settled one on that file is offered, not guessed');
  R.claim(id, 'sess-r'); R.triage(id, 'gap');
  const later = Date.now() + 5000;
  const again = O(f, { project: 'p', head: 'h', toolkit: tk, at: later, same: id });
  assert.equal(again.reopened, true);
  const back = R.fold(R.events(), R.settling(tk), { now: later });
  assert.equal(back.get(id).status, 'open', 'the commit that settled it before no longer does, whatever its time');
  assert.deepEqual(back.get(id).before, [first]);
  assert.deepEqual([back.get(id).opened, back.get(id).claim, back.get(id).triage], [later, null, null], 'age, claim and triage start again');
  commit(tk, 'tools/test-a2.mjs', `fix again\n\nReport: ${id}`);
  assert.equal(R.fold(R.events(), R.settling(tk)).get(id).status, 'settled', 'a later test-touching commit settles it');
  // a reporter whose toolkit lacks the fix is told to pull first, at a reopen and at a confirm
  const behind = path.join(fs.mkdtempSync(path.join(TMP, 'b-')), 'behind');
  execFileSync('git', ['clone', '-q', tk, behind]);
  git(behind, 'reset', '-q', '--hard', 'HEAD~2');
  assert.throws(() => O(f, { project: 'p', head: 'h', toolkit: behind, same: id }), /pull the toolkit first/);
  assert.throws(() => R.confirm(id, 'p', behind), /pull the toolkit first/);
  R.confirm(id, 'p', tk);
  // closed as wrong: --same opens it again
  const closed = O({ ...f, where: 'b.mjs' }, { project: 'p', head: 'h', toolkit: tk }).id;
  R.close(closed, 'wrong');
  assert.equal(O({ ...f, where: 'b.mjs' }, { project: 'p', head: 'h', toolkit: tk, same: closed }).reopened, true);
  assert.equal(R.fold(R.events()).get(closed).status, 'open');
  // closed as a duplicate: --same names the target, and a cycle is refused
  const target = O({ ...f, where: 'd.mjs' }, { project: 'p', head: 'h', toolkit: tk }).id;
  const dup = O({ ...f, where: 'e.mjs' }, { project: 'p', head: 'h', toolkit: tk }).id;
  assert.throws(() => R.close(dup, 'same', 'ffffffff'), /no report/);
  R.close(dup, 'same gap', target);
  assert.throws(() => R.close(target, 'same gap', dup), /cycle/);
  assert.throws(() => O({ ...f, where: 'e.mjs' }, { project: 'q', head: 'h', toolkit: tk, same: dup }), new RegExp(`--same ${target}`));
  // a confirmed ruling raised again is open again
  const ruled = O({ ...f, where: 'g.mjs' }, { project: 'p', head: 'h', toolkit: tk }).id;
  R.triage(ruled, 'ruling'); R.confirm(ruled, 'p', tk);
  assert.equal(O({ ...f, where: 'g.mjs' }, { project: 'p', head: 'h', toolkit: tk, same: ruled }).reopened, true);
  assert.equal(R.fold(R.events()).get(ruled).status, 'open');
});

test('migrate gives every report opened before random ids a new one, once, and its old id still finds it', () => {
  fresh();
  const tk = repo('kit');
  fs.writeFileSync(R.storePath(), [
    { at: 1, kind: 'open', id: 'a1d00001', tool: 'tools/t', where: 'a.mjs:3', repro: 'r', expected: 'e', actual: 'a', project: 'p', head: 'h' },
    { at: 2, kind: 'open', id: 'a1d00002', tool: 'tools/t', where: 'a.mjs:9', repro: 'r', expected: 'x', actual: 'y', project: 'p', head: 'h' },
    { at: 3, kind: 'claim', id: 'a1d00002', session: 's' },
  ].map((e) => JSON.stringify(e)).join('\n') + '\n');
  const moved = R.migrate();
  assert.deepEqual(moved.map(([a]) => a), ['a1d00001', 'a1d00002']);
  const [, second] = moved[1];
  const all = R.fold(R.events());
  assert.equal(all.size, 2);
  assert.equal(R.current('a1d00002'), second, 'the old id names the new one');
  assert.equal(R.known('a1d00002'), true);
  assert.equal(all.get(second).claim.session, 's', 'its history moves with it');
  R.release('a1d00002', 's');
  assert.equal(R.fold(R.events()).get(second).claim, null, 'an old id acts on the report it now names');
  assert.deepEqual(R.migrate(), [], 'once');
  const said = cli(repo('p'), 'triage', 'a1d00001', 'gap');
  assert.equal(said.status, 0, said.stderr);
  assert.match(said.stdout, new RegExp(`^a1d00001 is now ${moved[0][1]}`), 'an old id is said with its new one');
  // a Report: trailer written with the old id settles the report it now names
  commit(tk, 'tools/test-x.mjs', 'fix\n\nReport: a1d00001');
  assert.equal(R.fold(R.events(), R.settling(tk)).get(moved[0][1]).status, 'settled');
  // and a new report is never migrated
  const fresh2 = O({ tool: 't', where: 'z.mjs', repro: 'r', expected: 'e', actual: 'a' }, { project: 'p', head: 'h' }).id;
  assert.deepEqual(R.migrate(), []);
  assert.ok(R.fold(R.events()).has(fresh2));
});

test('an old Report: commit never settles a new report on the same tool and file', () => {
  fresh();
  const tk = repo('kit');
  const f = { tool: 't', where: 'a.mjs', repro: 'r', expected: 'e', actual: 'a' };
  const old = O(f, { project: 'p', head: 'h', toolkit: tk }).id;
  commit(tk, 'tools/test-a.mjs', `fix\n\nReport: ${old}`);
  fresh();
  const again = O(f, { project: 'p', head: 'h', toolkit: tk }).id;
  assert.notEqual(again, old, 'a second store draws its own id');
  assert.equal(R.fold(R.events(), R.settling(tk)).get(again).status, 'open');
});

test('a report names a toolkit tool and a file the toolkit has, as the toolkit names them', () => {
  const TK = path.resolve(HERE, '../..');
  assert.equal(R.toolOf('parity', TK), 'tools/parity');
  assert.equal(R.toolOf('tools/parity/', TK), 'tools/parity');
  assert.throws(() => R.toolOf('nope', TK), /not a toolkit tool; one of: .*tools\/parity/);
  assert.equal(R.whereOf(`${TK}/tools/parity/run.mjs:3`, TK), 'tools/parity/run.mjs:3', 'a checkout path is made toolkit-relative');
  assert.equal(R.whereOf('.claude/worktrees/some-work/tools/parity/run.mjs', TK), 'tools/parity/run.mjs', "a worktree's path is the toolkit's");
  assert.equal(R.whereOf('standards/audit-settings.json sameJob', TK), 'standards/audit-settings.json sameJob', 'a file and a row');
  assert.throws(() => R.whereOf('src/Button.tsx', TK), /not a file in the toolkit/);
  assert.throws(() => R.whereOf('tools/parity', TK), /not a file in the toolkit/, 'a folder is not a place');
});

test('the reporter\'s folder never reaches what a report says; a place in the project and a folder outside git are refused', () => {
  fresh();
  const p = repo('acme-site');
  const r = cli(p, 'open', '--tool', 'parity', '--where', 'tools/parity/run.mjs:4', '--repro', `cd ${p} && node eval.mjs`, '--expected', `${p}/src/a.css: 4px`, '--actual', `5px (${p})`, '--impact', 'minor');
  assert.equal(r.status, 0, r.stderr);
  const got = R.fold(R.events()).get(r.stdout.slice(0, 8));
  assert.deepEqual([got.repro, got.expected, got.actual], ['cd <project> && node eval.mjs', '<project>/src/a.css: 4px', '5px (<project>)']);
  assert.equal(R.unlabel('cd /p/acme-old/y; /p/acme.', '/p/acme'), 'cd /p/acme-old/y; <project>.', 'a folder only whole, up to . ) : ,');
  if (process.platform === 'darwin') assert.equal(R.unlabel('cd /P/ACME/src', '/p/acme'), 'cd <project>/src', 'a folder in other case is the same folder on macOS');
  const inside = cli(p, 'open', '--tool', 'parity', '--where', `${p}/src/a.css:4`, '--repro', 'r', '--expected', 'e', '--actual', 'a');
  assert.notEqual(inside.status, 0); assert.match(inside.stderr, /name the toolkit file/);
  const loose = fs.mkdtempSync(path.join(TMP, 'loose-'));
  const out = cli(loose, ...OPEN);
  assert.notEqual(out.status, 0); assert.match(out.stderr, /not in a git repo/);
  // a toolkit session files a gap in another session's path like a project, under `toolkit`, its own files not refused
  // (its own folder named in --where and --repro: not refused, not scrubbed)
  const kit = path.resolve(HERE, '../..');
  const own = cli(kit, 'open', '--tool', 'parity', '--where', `${kit}/tools/parity/run.mjs:10`, '--repro', `cd ${kit} && node tools/parity/run.mjs`, '--expected', '4px', '--actual', '5px', '--impact', 'minor', '--new'); // acme-site's report above sits on the same file
  assert.equal(own.status, 0, own.stderr);
  const filed = R.fold(R.events()).get(own.stdout.slice(0, 8));
  assert.deepEqual([filed.reporters, filed.where, filed.repro], [['toolkit'], 'tools/parity/run.mjs:10', `cd ${kit} && node tools/parity/run.mjs`]);
  assert.match(cli(kit, 'confirm', filed.id).stderr, /the toolkit confirms nothing/);
  const named = cli(repo('toolkit'), ...OPEN, '--new');
  assert.notEqual(named.status, 0); assert.match(named.stderr, /a project repo named toolkit/);
  // a label is the push's name check's: project-names.sh matches it inside identifiers (test-pre-push-names.mjs)
  assert.match(fs.readFileSync(path.join(HERE, '../toolkit-check/project-names.sh'), 'utf8'), /inside\s+(#\s+)?an identifier/);
});

test('a flag with no value is refused', () => {
  assert.throws(() => R.flags(['--tool', '--where', 'x']), /--tool takes a value/);
  assert.throws(() => R.flags(['--note']), /--note takes a value/);
  assert.deepEqual(R.flags(['--open']), { _: [], open: true });
  assert.deepEqual(R.flags(['--tool=parity', 'x']), { _: ['x'], tool: 'parity' });
  assert.deepEqual(R.flags(['--open=false']), { _: [], open: false });
  assert.notEqual(cli(repo('p'), 'open', '--tool').status, 0);
});

test('a main that cannot be read is said, and refuses no claim; a Report: line that is no trailer is said', () => {
  fresh();
  const none = repo('kit');
  const id = O({ tool: 't', where: 'w', repro: 'r', expected: 'e', actual: 'a' }, { project: 'p', head: 'h', toolkit: none }).id;
  R.claim(id, 'sess-z');
  assert.match(R.readMain(none).unread, /origin\/main/);
  assert.equal(R.claimNote('sess-z', none), null);
  assert.match(R.startLines(none, none).join('\n'), /settling not read/);
  const tk = repo('kit');
  commit(tk, 'tools/test-x.mjs', `fix\n\nReport: ${id}\n\nmore words after it`);
  const m = R.readMain(tk);
  assert.equal(m.commits.length, 0);
  assert.equal(m.strays.length, 1);
  commit(tk, 'tools/test-y.mjs', 'chore\n\nReport: none — no report: a ruling of the person\nRules: none');
  assert.equal(R.readMain(tk).strays.length, 1, 'a Report: none trailer git reads is no stray');
  assert.match(R.countsLine(R.counts(R.fold(R.events(), m.commits), m.commits, Date.now(), m)), /does not read as a trailer/);
});

test('a torn last line is skipped, and the next event starts a line of its own', () => {
  fresh();
  fs.writeFileSync(R.storePath(), '{"at":1,"kind":"open","id":"torn');
  const id = O({ tool: 't', where: 'w', repro: 'r', expected: 'e', actual: 'a' }, { project: 'p', head: 'h' }).id;
  assert.deepEqual([...R.fold(R.events()).keys()], [id]);
});

test('a place names its file whatever form its line takes', () => {
  for (const w of ['a/b.mjs:12', 'a/b.mjs:12-14', 'a/b.mjs#L12', 'a/b.mjs#L12-L20', 'a/b.mjs line 12', 'a/b.mjs, line 12', 'a/b.mjs (line 12)', 'a/b.mjs L12', 'a/b.mjs lines 12-14']) assert.equal(R.fileOf(w), 'a/b.mjs', w);
});

test('the tool is read from the place: a new report on a file an old one names is asked, a --tool that disagrees refused', () => {
  fresh();
  fs.mkdirSync(path.join(FIX, 'tools/component-contract'), { recursive: true });
  fs.writeFileSync(path.join(FIX, 'tools/component-contract/from-code.mjs'), '');
  // an old report, its tool written freely
  fs.writeFileSync(R.storePath(), JSON.stringify({ at: 1, kind: 'open', id: 'abcd0001', tool: 'from-code', where: 'tools/component-contract/from-code.mjs:3363', repro: 'r', expected: 'e', actual: 'a', project: 'p', head: 'h' }) + '\n');
  assert.equal(R.fold(R.events()).get('abcd0001').tool, 'tools/component-contract');
  const f = { where: 'tools/component-contract/from-code.mjs:10', repro: 'r', expected: 'e', actual: 'a', impact: 'minor' };
  const asked = R.open(f, { project: 'q', head: 'h', toolkit: FIX });
  assert.equal(asked.id, null);
  assert.deepEqual(asked.near.map((r) => r.id), ['abcd0001']);
  assert.throws(() => R.open({ ...f, tool: 't' }, { project: 'q', head: 'h', toolkit: FIX, isNew: true }), /not the tool .* is in \(tools\/component-contract\)/);
  assert.ok(R.open({ ...f, tool: 'component-contract' }, { project: 'q', head: 'h', toolkit: FIX, isNew: true }).id, 'a --tool that agrees is taken');
  assert.equal(R.toolFromWhere('standards/audit-settings.json sameJob'), 'standards');
  assert.equal(R.toolFromWhere('skills/type-scale/scripts/scale.mjs:4'), 'skills/type-scale');
});

test('a bare tool name two folders share is refused with both; a checkout path in other case is the toolkit\'s on macOS', () => {
  const tk = fs.mkdtempSync(path.join(TMP, 'amb-'));
  for (const d of ['tools/x', 'plugins/x', 'tools/y']) fs.mkdirSync(path.join(tk, d), { recursive: true });
  assert.throws(() => R.toolOf('x', tk), /more than one tool: plugins\/x, tools\/x/);
  assert.equal(R.toolOf('y', tk), 'tools/y');
  const TK = path.resolve(HERE, '../..');
  if (process.platform === 'darwin') assert.equal(R.whereOf(`${TK.toUpperCase()}/tools/parity/run.mjs`, TK), 'tools/parity/run.mjs');
});

test('the close-cycle walk follows a duplicate named by an old id', () => {
  fresh();
  fs.writeFileSync(R.storePath(), [
    { at: 1, kind: 'open', id: 'aaaa0001', tool: 'tools/t', where: 'tools/t/a.mjs', repro: 'r', expected: 'e', actual: 'a', project: 'p', head: 'h' },
    { at: 2, kind: 'migrate', from: 'aaaa0001', id: 'bbbb0001' },
    { at: 3, kind: 'open', v: 2, id: 'cccc0001', tool: 'tools/t', where: 'tools/t/c.mjs', repro: 'r', expected: 'e', actual: 'a', project: 'p', head: 'h' },
    { at: 4, kind: 'close', id: 'cccc0001', why: 'same', same: 'aaaa0001' },
  ].map((e) => JSON.stringify(e)).join('\n') + '\n');
  assert.throws(() => R.close('bbbb0001', 'same', 'cccc0001'), /cycle/);
});

test('a place in other case is the file as the disk spells it, on macOS: its tool and route are the canonical ones', { skip: process.platform !== 'darwin' }, () => {
  const TK = path.resolve(HERE, '../..');
  const w = R.whereOf('Tools/Parity/Run.mjs:3', TK);
  assert.equal(w, 'tools/parity/run.mjs:3');
  assert.equal(R.toolFromWhere(w), 'tools/parity');
  assert.equal(R.route({ tool: R.toolFromWhere(w), where: w }), 'round-trip');
  assert.equal(R.toolOf('PARITY', TK), 'tools/parity');
});

test('an old report whose file is gone keeps the tool it named, as a folder where one has that name', () => {
  fresh();
  const old = (id, tool, where) => ({ at: 1, kind: 'open', id, tool, where, repro: 'r', expected: 'e', actual: 'a', project: 'p', head: 'h' });
  fs.writeFileSync(R.storePath(), [old('abcd0011', 'parity', 'tools/gone/away.mjs:4'), old('abcd0012', 'free words', 'tools/gone/away.mjs'), old('abcd0013', 'from-code', 'tools/parity/run.mjs:9')].map((e) => JSON.stringify(e)).join('\n') + '\n');
  const all = R.fold(R.events());
  assert.equal(all.get('abcd0011').tool, 'tools/parity', 'a tool name is its folder');
  assert.equal(all.get('abcd0012').tool, 'free words', 'else the words it was given');
  assert.equal(all.get('abcd0013').tool, 'tools/parity', 'a file still there decides');
});

test('a --tool on a root file is told to leave it out; an exact top folder a tool folder also names is refused with both', () => {
  fresh();
  const tk = fs.mkdtempSync(path.join(TMP, 'top-'));
  for (const d of ['bin', 'tools/bin', 'tools/parity']) fs.mkdirSync(path.join(tk, d), { recursive: true });
  fs.writeFileSync(path.join(tk, 'README.md'), '');
  assert.throws(() => R.open({ tool: 'parity', where: 'README.md', repro: 'r', expected: 'e', actual: 'a' }, { project: 'p', head: 'h', toolkit: tk }), /in no tool's folder .* leave --tool out/);
  assert.throws(() => R.toolOf('bin', tk), /more than one tool: bin, tools\/bin/);
  assert.equal(R.toolOf('tools/bin', tk), 'tools/bin');
});

test('a hold needs the run that proves its report and the stage it waits for, and stands until that stage has exited', () => {
  fresh();
  const tk = repo('kit-h'); commit(tk, 'x.txt', 'main');
  const id = O({ tool: 't', where: 'held.mjs', repro: 'node x.mjs', expected: 'e', actual: 'a' }, { project: 'p', head: 'h', at: 0 }).id, ran = 'node x.mjs → 1 wrong', day = 24 * 3600e3;
  R.claim(id, 'sess-h', 1000);
  assert.throws(() => R.hold(id, 'sess-o', 'stage S3: waits', ran), /only its claimer/);
  assert.throws(() => R.hold(id, 'sess-h', ' ', ran), /--why/);
  assert.throws(() => R.hold(id, 'sess-h', 'waits on a project run', ran), /names the stage/);
  for (const none of [undefined, true, ' ', 'it fails', 'node x.mjs →', '→ 1 wrong']) assert.throws(() => R.hold(id, 'sess-h', 'stage S3: waits', none), /--proven/, String(none));
  // the run is this report's own, and the stage one an open plan still has to run
  for (const other of ['not run yet -> will look', 'node other.mjs → 1 wrong']) assert.throws(() => R.hold(id, 'sess-h', 'stage S3: waits', other), /own run.*held\.mjs, x\.mjs/, other);
  assert.throws(() => R.hold(id, 'sess-h', 'stage S999: waits', ran), /no open plan has stage S999 still to run \(still to run: S3, /);
  assert.match(R.claimNote('sess-h', tk, 2000), new RegExp(id), 'refused, so still owed');
  R.hold(id, 'sess-h', 'stage S3: its front', ran, 2000);
  const held = R.fold(R.events(), [], { now: 3000, activeAt: () => 0 }).get(id);
  assert.match(R.lines([held], 3000)[0], /held: stage S3: its front/);
  assert.equal(held.claim.held.proven, ran, 'the run is kept with it');
  assert.equal(R.claimNote('sess-h', tk, 2000 + 9 * day), null, 'no day ends it');
  // the stage it waits for exits: logged red it still waits, logged 0 it is owed again
  const exits = path.join(TMP, 'toolkit-stage-exits.jsonl'), exit = (stage, code) => fs.appendFileSync(exits, JSON.stringify({ stage, code, command: 'true', at: new Date(4000).toISOString(), plan: PLAN }) + '\n');
  exit('S3', 1); exit('S2', 0);
  assert.equal(R.claimNote('sess-h', tk, 5000), null, 'a red exit and another stage end nothing');
  exit('S3', 0);
  assert.match(R.claimNote('sess-h', tk, 6000), new RegExp(id), 'its stage has exited');
  assert.throws(() => R.hold(id, 'sess-h', 'stage S3: again', ran), /no open plan has stage S3/, 'an exited stage holds nothing more');
  // a repro that names no file is known by its whole command
  const bare = O({ tool: 't', where: 'bare.mjs', repro: 'bin/status --due', expected: 'e', actual: 'a' }, { project: 'p', head: 'h', at: 0 }).id;
  R.claim(bare, 'sess-b', 1000);
  assert.throws(() => R.hold(bare, 'sess-b', 'stage S2: waits', 'bin/status → 1'), /holds its repro whole/);
  assert.throws(() => R.hold(bare, 'sess-b', 'stage S999: waits', 'bin/status --due → 1 due'), /no open plan has stage S999/, 'its own command passes, only the stage is refused');
  // a log or a plan that is there and cannot be read is said, never taken as no exit or no plan
  fs.rmSync(exits); fs.mkdirSync(exits);
  assert.throws(() => R.claimNote('sess-h', tk, 6000), /stage exits log was not read/);
  fs.rmdirSync(exits); fs.mkdirSync(path.join(PLANS, 'q.md'));
  assert.throws(() => R.claimNote('sess-h', tk, 6000), /plan q\.md was not read/);
  fs.rmdirSync(path.join(PLANS, 'q.md'));
  assert.equal(R.claimNote('sess-h', tk, 6000), null, 'control: read again, it waits');
  // a stage that will never run ends it too: waived, its row dropped, or its plan over
  const whole = fs.readFileSync(PLAN, 'utf8'), ends = (text, why) => { fs.writeFileSync(PLAN, text); assert.match(R.claimNote('sess-h', tk, 6000) || '', new RegExp(id), why); fs.writeFileSync(PLAN, whole); };
  ends(`${whole}\nDeviation (2026-12-24): exit S3: not needed\n`, 'waived');
  ends(whole.replace(/^\| S3 .*\n/m, ''), 'its row dropped');
  ends(`${whole}\nStatus: done\n`, 'its plan over');
  // two open plans with a stage of that name: the hold ends with the first of them to exit it
  const twin = path.join(PLANS, 'twin.md'), at = (p) => fs.writeFileSync(exits, JSON.stringify({ stage: 'S3', code: 0, command: 'true', at: new Date(4000).toISOString(), plan: p }) + '\n');
  fs.writeFileSync(twin, whole.replace('# P', '# Twin')); R.hold(id, 'sess-h', 'stage S3: its front', ran, 2200);
  assert.equal(R.claimNote('sess-h', tk, 6000), null, 'control: neither has exited');
  at(PLAN); assert.match(R.claimNote('sess-h', tk, 6000) || '', new RegExp(id), 'one plan exited its S3, the other did not');
  R.hold(id, 'sess-h', 'stage S3: the other plan', ran, 2300); assert.equal(R.claimNote('sess-h', tk, 6000), null, 'held again, for the plan that still has it');
  fs.rmSync(twin); fs.rmSync(exits);
  // a run whose command holds an arrow of its own is read whole, up to the arrow that gives what it printed
  R.hold(id, 'sess-h', 'stage S3: its front', 'grep "a -> b" x.mjs → 1 wrong', 2400);
  // a session's own plan counts as the shared ones do, until two weeks untouched
  const own = path.join(TMP, 'toolkit-plan-sess-h.md'), days = (n) => fs.utimesSync(own, new Date(Date.now() - n * day), new Date(Date.now() - n * day));
  fs.writeFileSync(own, whole.replace(/S3/g, 'S31')); R.hold(id, 'sess-h', 'stage S31: its front', ran, 2500);
  days(13); assert.equal(R.claimNote('sess-h', tk, 6000), null);
  days(15); assert.match(R.claimNote('sess-h', tk, 6000), new RegExp(id), 'left for two weeks');
  fs.rmSync(own);
  // a hold written before the proof was asked for stands no more
  fs.appendFileSync(R.storePath(), JSON.stringify({ at: 7000, kind: 'hold', id, session: 'sess-h', why: 'stage S3: old' }) + '\n');
  assert.match(R.claimNote('sess-h', tk, 7001), new RegExp(id));
  // a new claim starts without the hold
  R.release(id, 'sess-h', 3500); R.claim(id, 'sess-h', 4000);
  assert.match(R.claimNote('sess-h', tk, 5000), new RegExp(id));
  const p = repo('proj-h');
  assert.equal(cli(p, 'hold', id, '--why', 'stage S3', '--proven', 'a → b').status, 1, 'the CLI holds only for the claimer');
});

test('the log folds in time order, as two machines merged by git interleave it (bin/state)', () => {
  fresh();
  const id = O({ tool: 't', where: 'merged.mjs', repro: 'r', expected: 'e', actual: 'a' }, { project: 'p', head: 'h', at: 0 }).id;
  // the other machine's release (later) lands in the file before this machine's claim (earlier)
  fs.appendFileSync(R.storePath(), JSON.stringify({ kind: 'release', id, session: 'sess-m', at: 2000 }) + '\n' + JSON.stringify({ kind: 'claim', id, session: 'sess-m', at: 1000 }) + '\n');
  assert.equal(R.fold(R.events(), [], { now: 2500, activeAt: () => 2500 }).get(id).claimedBy, null, 'released after it was claimed');
});

test('a report says its impact: required, the worst given ranks it, an old one reads "not given" and ranks last', () => {
  fresh();
  const p = repo('proj-i');
  const i = OPEN.indexOf('--impact');
  const none = cli(p, ...OPEN.slice(0, i), ...OPEN.slice(i + 2));
  assert.equal(none.status, 1); assert.match(none.stderr, /--impact is required, one of blocks\|wrong\|slow\|minor/);
  assert.equal(cli(p, ...OPEN.slice(0, i), '--impact', 'urgent').status, 1, 'a word outside the four is refused');
  const slow = O({ tool: 'ti', where: 'slow.mjs', repro: 'r', expected: 'e', actual: 'a', impact: 'slow' }, { project: 'p', head: 'h', at: 1 }).id;
  const blocks = O({ tool: 'ti', where: 'blocks.mjs', repro: 'r', expected: 'e', actual: 'a', impact: 'minor' }, { project: 'p', head: 'h', at: 2 }).id;
  // (a join that says it blocks: the worst given wins, and what waits is named)
  O({ tool: 'ti', where: 'blocks.mjs', repro: 'r', expected: 'e', actual: 'a', impact: 'blocks', blocking: 'every reader land' }, { project: 'q', head: 'h', at: 3, same: blocks });
  fs.appendFileSync(R.storePath(), JSON.stringify({ at: 0, kind: 'open', v: 2, id: 'a1d0beef', tool: 'tools/ti', where: 'tools/ti/old.mjs', repro: 'r', expected: 'e', actual: 'a', project: 'p', head: 'h' }) + '\n');
  // (a reporter already on it raises it, and names more waiting work: folded in, on one line)
  O({ tool: 'ti', where: 'slow.mjs', repro: 'r', expected: 'e', actual: 'a', impact: 'wrong', blocking: 'the S2 · exit\nrun' }, { project: 'p', head: 'h', at: 4, same: slow });
  const all = R.fold(R.events());
  assert.equal(all.get(blocks).impact, 'blocks');
  assert.equal(all.get(slow).impact, 'wrong', 'its own reporter raised it');
  assert.deepEqual(all.get(slow).blocking, ['the S2; exit run']);
  assert.deepEqual(R.ranked(all).map((r) => r.id), [blocks, slow, 'a1d0beef'], 'blocks, then wrong, then none given (older though it is)');
  const said = R.lines(R.ranked(all));
  assert.match(said[0], /impact: blocks \(blocking: every reader land\)/);
  assert.match(said[2], /impact: not given/);
  // (the toolkit's own notices, ruled back at once, take none)
  assert.ok(O({ tool: 'ti', where: 'n.mjs', repro: 'r', expected: 'e', actual: 'a', impact: undefined }, { project: 'p', head: 'h', isNew: true, triage: { class: 'ruling' } }).id);
});

test('a meanwhile is in every brief while its report is open, replaced by --same, and gone once closed', () => {
  const at = Date.now();
  const id = O({ tool: 'meanwhile', where: 'run.mjs', repro: 'node run.mjs', expected: 'a', actual: 'b', meanwhile: 'pass --strict by hand' }, { project: 'one', at, main: { commits: [] }, isNew: true }).id;
  assert.match(R.meanwhileBrief(R.fold(R.events())) || '', new RegExp(`report ${id} \\(tools/meanwhile/run\\.mjs\\): pass --strict by hand`), 'shown while open');
  O({ tool: 'meanwhile', where: 'run.mjs', repro: 'node run.mjs', expected: 'a', actual: 'b', meanwhile: 'run with --strict, never edit the output' }, { project: 'one', at: at + 1, main: { commits: [] }, same: id });
  const brief = R.meanwhileBrief(R.fold(R.events())) || '';
  assert.match(brief, /run with --strict, never edit the output/, '--same replaces it');
  assert.doesNotMatch(brief, /pass --strict by hand/, 'the old wording is gone');
  R.close(id, 'fixed elsewhere');
  assert.doesNotMatch(R.meanwhileBrief(R.fold(R.events())) || '', new RegExp(id), 'gone once closed');
});

test('open, reopen and every --same join carry the session that wrote them, so a lesson names only its own session\'s report', () => {
  const at = Date.now(), f = { tool: 'bysession', where: 'run.mjs', repro: 'node run.mjs', expected: 'a', actual: 'b' };
  const id = O(f, { project: 'one', at, main: { commits: [] }, isNew: true, by: 'sess-a' }).id;
  O(f, { project: 'one', at: at + 1, main: { commits: [] }, same: id, by: 'sess-b' });
  R.close(id, 'wrong');
  O(f, { project: 'one', at: at + 2, main: { commits: [] }, same: id, by: 'sess-c' });
  const mine = R.events().filter((e) => e.id === id && e.kind !== 'close').map((e) => [e.kind, e.by]);
  assert.deepEqual(mine, [['open', 'sess-a'], ['join', 'sess-b'], ['join', 'sess-c'], ['reopen', 'sess-c']], 'a join that changes nothing still logs who joined');
});

test('at the exit of a stage a hold is due again: one for that stage, and one not proven since the phase began', () => {
  fresh();
  const tk = repo('kit-e'); commit(tk, 'x.txt', 'main');
  const id = O({ tool: 't', where: 'w1', repro: 'node x.mjs', expected: 'e', actual: 'a' }, { project: 'p', head: 'h', at: 0 }).id;
  R.claim(id, 'sess-e', 1000); R.hold(id, 'sess-e', 'stage S5: its front', 'node x.mjs → 1 wrong', 2000);
  const n = (stage, since) => R.due('sess-e', { toolkit: tk, now: 3000, stage, since }).due.length;
  assert.deepEqual([n(), n('S3', 1500), n('S5', 1500), n('S6', 1500)], [0, 0, 1, 0]);
  assert.equal(n('S3', 2500), 1, 'proven before this phase: run again, or settled');
  // the read a stage's exit command makes asks the same (status.mjs --meets)
  const on = (stage, since) => R.openOn(['tools/t'], { toolkit: tk, now: 3000, stage, since }).open.length;
  assert.deepEqual([on('S3', 1500), on('S3', 2500), on('S5', 1500)], [0, 1, 1]);
});

test('the count: a report open under no named stage is bad; one settled, closed, ruled back or held for a stage is not; no store is one bad item', () => {
  fresh();
  const tk = repo('kit'), said = [], n = () => Object.fromEntries(R.countItems(tk, (l) => said.push(l)).map((i) => [i.id, i.bad]));
  assert.deepEqual(n(), { 'the report store': 1 }, 'a store nobody could read is never none open');
  assert.match(said.join(), /no report was read/);
  const mk = (tool, extra = {}) => O({ tool, where: 'a.mjs', repro: 'r', expected: 'e', actual: 'a' }, { toolkit: tk, project: 'one', main: { commits: [] }, ...extra }).id;
  const loose = mk('l1'), staged = mk('l2'), vague = mk('l3'), closed = mk('l4'), fixed = mk('l5'), ruled = mk('l6', { triage: { class: 'ruling' } });
  for (const [id, why] of [[staged, 'waits on stage S3: its front'], [vague, 'waits on another session']]) { R.claim(id, 's'); fs.appendFileSync(R.storePath(), JSON.stringify({ at: Date.now(), kind: 'hold', id, session: 's', why, proven: 'a → b', plans: ['p.md'] }) + '\n'); }
  R.close(closed, 'wrong');
  commit(tk, 'tools/l5/test-a.mjs', `fix\n\nReport: ${fixed}`);
  assert.deepEqual(n(), { [loose]: 1, [staged]: 0, [vague]: 1, [closed]: 0, [fixed]: 0, [ruled]: 0 });
  const cliSays = (...a) => spawnSync('node', [CLI, '--count', '--root', tk, ...a], { encoding: 'utf8', env: { ...process.env, TOOLKIT_STATE_DIR: TMP } }).stdout.trim();
  assert.equal(cliSays(), '2 of 6');
  assert.ok(!/"one"|a\.mjs|\/kit/.test(cliSays('--items')), 'an item says an id, never a reporter or a place');
  // (a claim let go takes its hold with it)
  R.release(staged, 's');
  assert.equal(n()[staged], 1);
});
