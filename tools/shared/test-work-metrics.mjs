// tools/shared/test-work-metrics.mjs — the numbers §D 28 is judged by: lands read from git, the queue's history read whole
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { lands, branches, summary, record, tokens, line } from './work-metrics.mjs';

function repo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'work-metrics-'));
  const git = (env, ...a) => spawnSync('git', ['-C', dir, ...a], { encoding: 'utf8', env: { ...process.env, ...env } });
  git({}, 'init', '-q', '-b', 'main'); git({}, 'config', 'user.email', 't@t'); git({}, 'config', 'user.name', 't');
  const commit = (subject, authored, committed) => git({ GIT_AUTHOR_DATE: authored, GIT_COMMITTER_DATE: committed }, 'commit', '-q', '--allow-empty', '-m', subject);
  return { dir, git, commit, clean: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

test('commits replayed within seconds are one land; its hours run from the earliest authored commit', () => {
  const r = repo();
  r.commit('F1: build', '2026-12-01T10:00:00Z', '2026-12-01T12:00:00Z');
  r.commit('F1 review: fixes', '2026-12-01T11:00:00Z', '2026-12-01T12:00:30Z');
  r.commit('F2: other', '2026-12-01T13:00:00Z', '2026-12-01T13:30:00Z');
  const L = lands(r.dir, '2026-12-01', '2026-12-02', 'main');
  assert.equal(L.length, 2, 'two lands, an hour apart');
  assert.deepEqual([L[0].commits, L[0].reviews, Math.round(L[0].hours * 100) / 100], [2, 1, 2.01]);
  assert.equal(lands(r.dir, '2026-12-02', '2026-12-03', 'main').length, 0, 'a bare date is midnight, not the time of day now');
  r.clean();
});

test('the queue history: reds before a land, re-lands, and a window it does not cover is not recorded', () => {
  const at = Date.parse('2026-12-01T10:00:00Z') / 1000;
  const E = [{ at, branch: 'a', outcome: 'red', born: at - 3600 }, { at: at + 60, branch: 'a', outcome: 'landed', born: at - 3600 }, { at: at + 90, branch: 'b', outcome: 'conflict' }, { at: at + 95, branch: 'b', outcome: 'landed' }];
  const B = branches(E, at - 1, at + 1000);
  assert.deepEqual(B.map((b) => [b.branch, b.attempts, b.reds, b.landed]), [['a', 2, 1, true], ['b', 2, 0, true]]);
  const r = repo(), file = path.join(r.dir, 'h.jsonl');
  fs.writeFileSync(file, E.map((e) => JSON.stringify(e)).join('\n') + '\n');
  const s = summary(r.dir, '2026-12-01', '2026-12-02', { file, ref: 'main' });
  assert.equal(s.recorded, false, 'history starting inside the window would undercount: not recorded');
  // its own part is said apart, with where it starts (2026-12-05: 3 reds recorded since 16:09 read as "not recorded")
  assert.deepEqual(s.partial, { since: at, reds: 1, lands: 2, relands: 2, branches: 2 });
  assert.match(line(s), /not recorded for this window \(since 2026-12-01 10:00 UTC, where the queue's history starts: 1 reds and 2 re-lands over 2 branches, 2 landed\)/);
  const all = summary(r.dir, '2026-12-01T10:00:00Z', '2026-12-02', { file, ref: 'main' });
  assert.deepEqual([all.recorded, all.redsPerLand, all.relandsPerBranch, all.partial], [true, 0.5, 1, null]);
  r.clean();
});

test('a queue outcome is appended for good, with the branch\'s commits and review fixes', () => {
  const r = repo();
  r.commit('base', '2026-12-01T10:00:00Z', '2026-12-01T10:00:00Z');
  r.git({}, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
  r.commit('F3: build', '2026-12-01T11:00:00Z', '2026-12-01T11:00:00Z');
  r.commit('F3 review: fix', '2026-12-01T11:30:00Z', '2026-12-01T11:30:00Z');
  const sha = r.git({}, 'rev-parse', 'HEAD').stdout.trim(), file = path.join(r.dir, 'h.jsonl');
  record(r.dir, { branch: 'worktree-f3', sha }, 'red', file);
  record(r.dir, { branch: 'worktree-f3', sha }, 'landed', file);
  const lines = fs.readFileSync(file, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(lines.map((l) => [l.outcome, l.commits, l.reviews, l.first]), [['red', 2, 1, Date.parse('2026-12-01T11:00:00Z') / 1000], ['landed', 2, 1, Date.parse('2026-12-01T11:00:00Z') / 1000]]);
  r.clean();
});

test('fresh tokens: each message once, only in the window, only sessions working in the repo, cache reads left out', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'work-tokens-'));
  fs.mkdirSync(path.join(root, 'p', 'subagents'), { recursive: true });
  const rec = (id, at, cwd, use) => JSON.stringify({ timestamp: at, cwd, message: { id, usage: use } });
  const use = { input_tokens: 10, cache_creation_input_tokens: 100, cache_read_input_tokens: 5000, output_tokens: 1 };
  fs.writeFileSync(path.join(root, 'p', 's.jsonl'), [rec('m1', '2026-12-01T10:00:00Z', '/R/toolkit', use), rec('m1', '2026-12-01T10:00:01Z', '/R/toolkit', use),
    rec('m2', '2026-12-03T10:00:00Z', '/R/toolkit', use), rec('m3', '2026-12-01T11:00:00Z', '/R/other', use), rec('m5', '2026-12-01T11:00:00Z', '/R/toolkit-other', use)].join('\n'));
  fs.writeFileSync(path.join(root, 'p', 'subagents', 'a.jsonl'), rec('m4', '2026-12-01T12:00:00Z', '/r/TOOLKIT/.claude/worktrees/x', use));
  assert.equal(tokens('/R/toolkit', '2026-12-01T00:00:00Z', '2026-12-02T00:00:00Z', root), 222, 'm1 once and the subagent\'s m4; m2 outside, m3 another repo');
  assert.equal(tokens('/R/toolkit', '2026-11-25T00:00:00Z', '2026-12-02T00:00:00Z', root), null, 'transcripts starting days into the window: not recorded');
  // (report 6ca5fe7a) a log that cannot be read leaves the sum short: not recorded, and said
  fs.writeFileSync(path.join(root, 'p', 'locked.jsonl'), '{}', { mode: 0 });
  const said = t.mock.method(console, 'error', String);
  assert.equal(tokens('/R/toolkit', '2026-12-01T00:00:00Z', '2026-12-02T00:00:00Z', root), null);
  assert.match(said.mock.calls[0].arguments[0], /locked\.jsonl could not be read \(EACCES/);
  // (report 4d206ad0) so does a folder that cannot be opened
  fs.rmSync(path.join(root, 'p', 'locked.jsonl')); fs.mkdirSync(path.join(root, 'shut'), { mode: 0 });
  assert.equal(tokens('/R/toolkit', '2026-12-01T00:00:00Z', '2026-12-02T00:00:00Z', root), null);
  assert.match(said.mock.calls[1].arguments[0], /shut could not be read \(EACCES/);
  fs.rmdirSync(path.join(root, 'shut'));
  fs.rmSync(root, { recursive: true, force: true });
});

test('land speed: the median held time of the last five lands that carry their times, against the limit', async () => {
  const { landSpeed, speedLine, LAND_LIMIT } = await import('./work-metrics.mjs');
  const at = Date.parse('2026-12-06T00:00:00Z') / 1000;
  const old = { at: at - 9e3, branch: 'old', outcome: 'landed' }; // a line before the times were recorded
  const L = (i, held, outcome = 'landed') => ({ at: at + i * 900, branch: `b${i}`, outcome, queued: at + i * 900 - held - 120, held, step: at + i * 900 - held, checked: true });
  const four = [old, L(1, 600), L(2, 700), L(3, 900, 'red'), L(4, 500), L(5, 800)];
  const r4 = landSpeed(four);
  assert.equal(r4.median, null, 'four recorded lands: not recorded, never a pass');
  assert.equal(r4.ok, false);
  assert.match(speedLine(r4), /not recorded \(4 of the 5/);
  // a batch is one sample; a step that ran no check is none (the reviewer's two cases)
  const mate = { ...L(5, 800), branch: 'b5-mate', held: 801 }, cached = { ...L(9, 3), checked: false };
  assert.equal(landSpeed([...four, mate, cached]).lands.length, 4, 'a batch of two and an unchecked land add no sample');
  const r5 = landSpeed([...four, L(6, 760)]);
  assert.deepEqual(r5.lands.map((e) => e.branch), ['b1', 'b2', 'b4', 'b5', 'b6'], 'a red is no land; the old line is skipped');
  assert.equal(r5.median, 700);
  assert.equal(r5.ok, true);
  assert.equal(r5.lands[0].wall, 720, 'wall: queued → landed, the wait included');
  assert.equal(landSpeed([...four, L(6, 2000), L(7, 2000)]).ok, false, 'median over the limit fails');
  assert.equal(LAND_LIMIT, 768);
});

test('a red says which checks failed and whose session it was; the checks that turn lands red are counted, most first', async () => {
  const { redChecks, redLine, branches, QUICK } = await import('./work-metrics.mjs');
  const r = repo(); r.commit('x', '2026-12-01T10:00:00Z', '2026-12-01T10:00:00Z');
  const sha = r.git({}, 'rev-parse', 'HEAD').stdout.trim(), file = path.join(r.dir, 'h.jsonl'), had = process.env.CLAUDE_CODE_SESSION_ID;
  process.env.CLAUDE_CODE_SESSION_ID = 's-1';
  try {
    const red = record(r.dir, { branch: 'b', sha }, 'red', file, { failed: ['H3', 'readmes'] });
    assert.deepEqual([red.failed, red.session], [['H3', 'readmes'], 's-1']);
    assert.equal(record(r.dir, { branch: 'b', sha, session: 's-2' }, 'red', file).session, 's-2', 'the session that queued it, whichever land decided it');
    assert.equal(record(r.dir, { branch: 'b', sha, session: null }, 'red', file).session, null, 'one queued by no session is not given to the one deciding');
    const { summaryNames, titleOf } = await import('./land.mjs');
    // a suite stopped before it printed its name takes the one bin/check prints (s_suite)
    assert.deepEqual(['skills/a/tests/test-a.mjs', 'bin/test-b.mjs', 'tools/shared/test-c.mjs'].map((s) => titleOf(`s_suite\t${s}`, 'stopped at its time')), ['a/test-a.mjs', 'test-b.mjs', 'shared/test-c.mjs']);
    assert.equal(titleOf('s_suite\ttools/shared/test-c.mjs', '  shared/test-c.mjs --live   FAIL\n'), 'shared/test-c.mjs --live');
    assert.equal(titleOf('s_readmes', 'every folder has a README                    \n(stopped with the processes under it: it ran past 5 s)'), 'every folder has a README', 'one cut before its verdict, by the title it had printed');
    assert.deepEqual(summaryNames('  - quoted\n== 1 FAILED\n  - old\n\n== 2 FAILED, 3 green\n  - shared/test-x.mjs\n  - plain words\nend'), ['shared/test-x.mjs', 'plain words'], 'the last summary, in its own words');
    assert.deepEqual(summaryNames('== 1 FAILED (detail above each):\n  - readmes\n  -    at run (x.mjs:1)\n   and 1 skipped (could not run here):\n  - parity\n'), ['readmes'], 'neither a skipped one nor a killed step\'s output');
    assert.deepEqual(summaryNames('== 2 FAILED:\n  - step 12 (s_suite skills/a/tests/test-a.mjs) killed: past its 30 min ceiling, ran 30 min\n  - step 3 (s_readmes) "every folder has a README" ended with exit 2 and no result\n'), ['a/test-a.mjs', 'every folder has a README'], 'a step stopped before it named itself has the name its re-run is counted by');
    assert.ok(!('failed' in record(r.dir, { branch: 'b', sha }, 'landed', file)), 'a land names none');
    const quick = record(r.dir, { branch: 'b', sha }, QUICK, file, { failed: ['readmes', 'readmes'] }), now = red.at, all = [red, quick, { ...quick, failed: ['plain'] }, { ...quick, failed: ['b4'] }, { at: now, branch: 'old', outcome: 'red' }];
    const got = redChecks(all, now - 1, now + 9);
    assert.deepEqual(got, { checks: [{ check: 'readmes', full: 1, quick: 1 }, { check: 'H3', full: 1, quick: 0 }, { check: 'b4', full: 0, quick: 1 }, { check: 'plain', full: 0, quick: 1 }], unsaid: 1 });
    assert.equal(redLine(got, 2), "lands turned red by: readmes (1 in the full check, 1 before the queue) · H3 (1 in the full check) · 2 more checks · 1 kept with no check's name");
    assert.equal(redLine(redChecks(all, now + 5, now + 9)), '', 'none in the window: no line');
    assert.deepEqual(branches(all, now - 1, now + 9).map((b) => [b.branch, b.attempts, b.reds]), [['b', 1, 1], ['old', 1, 1]], 'a red before the queue is no attempt at landing');
  } finally { if (had === undefined) delete process.env.CLAUDE_CODE_SESSION_ID; else process.env.CLAUDE_CODE_SESSION_ID = had; }
  r.clean();
});

test('record keeps a land\'s queued and held seconds; a line without them stays readable', () => {
  const r = repo(); r.commit('x', '2026-12-01T10:00:00Z', '2026-12-01T10:00:00Z');
  const sha = r.git({}, 'rev-parse', 'HEAD').stdout.trim(), file = path.join(r.dir, 'h.jsonl');
  const e = record(r.dir, { branch: 'b', sha }, 'landed', file, { queued: 100, held: 42 });
  assert.deepEqual([e.queued, e.held], [100, 42]);
  assert.equal(record(r.dir, { branch: 'd', sha }, 'landed', file, { step: 58, checked: true }).checked, true);
  assert.deepEqual([record(r.dir, { branch: 'c', sha }, 'red', file).held], [null]);
  r.clean();
});
