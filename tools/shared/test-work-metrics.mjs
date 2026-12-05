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

test('fresh tokens: each message once, only in the window, only sessions working in the repo, cache reads left out', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'work-tokens-'));
  fs.mkdirSync(path.join(root, 'p', 'subagents'), { recursive: true });
  const rec = (id, at, cwd, use) => JSON.stringify({ timestamp: at, cwd, message: { id, usage: use } });
  const use = { input_tokens: 10, cache_creation_input_tokens: 100, cache_read_input_tokens: 5000, output_tokens: 1 };
  fs.writeFileSync(path.join(root, 'p', 's.jsonl'), [rec('m1', '2026-12-01T10:00:00Z', '/R/toolkit', use), rec('m1', '2026-12-01T10:00:01Z', '/R/toolkit', use),
    rec('m2', '2026-12-03T10:00:00Z', '/R/toolkit', use), rec('m3', '2026-12-01T11:00:00Z', '/R/other', use), rec('m5', '2026-12-01T11:00:00Z', '/R/toolkit-other', use)].join('\n'));
  fs.writeFileSync(path.join(root, 'p', 'subagents', 'a.jsonl'), rec('m4', '2026-12-01T12:00:00Z', '/r/TOOLKIT/.claude/worktrees/x', use));
  assert.equal(tokens('/R/toolkit', '2026-12-01T00:00:00Z', '2026-12-02T00:00:00Z', root), 222, 'm1 once and the subagent\'s m4; m2 outside, m3 another repo');
  assert.equal(tokens('/R/toolkit', '2026-11-25T00:00:00Z', '2026-12-02T00:00:00Z', root), null, 'transcripts starting days into the window: not recorded');
  fs.rmSync(root, { recursive: true, force: true });
});
