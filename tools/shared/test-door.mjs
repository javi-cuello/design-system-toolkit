// The door (.github/workflows/door.yml and its scripts in door/): a piece joined onto main gives one hash on every machine,
// or its conflicting files; the oldest marked request of this repository is taken; what close does with a piece; and the
// workflow keeps every secret out of the jobs that run piece code, and merges with its own key, never GITHUB_TOKEN.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { scratchRepo } from './scratch-repo.mjs';
import { join } from '../../.github/workflows/door/join.mjs';
import { waiting } from '../../.github/workflows/door/pick.mjs';
import { verdict, failedLines, answer } from '../../.github/workflows/door/close.mjs';
import { refusedOf, gather } from '../../.github/workflows/door/refused.mjs';
import { ended } from './ship.mjs';
import { held } from './door-time.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), FLOWS = path.join(ROOT, '.github/workflows');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'door-'));
try {
  // join: the origin holds main and two pieces; two clones join one piece with the same three facts
  const o = path.join(tmp, 'origin'); fs.mkdirSync(o);
  const r = scratchRepo(o);
  r.git('init', '-q', '-b', 'main'); r.put('a.txt', 'one\n'); r.put('b.txt', 'b\n'); r.git('add', '-A'); r.git('commit', '-qm', 'main');
  const MAIN0 = r.git('rev-parse', 'HEAD');
  r.git('checkout', '-qb', 'piece'); r.put('c.txt', 'new\n'); r.git('add', '-A'); r.git('commit', '-qm', 'a piece');
  const PIECE = r.git('rev-parse', 'HEAD');
  r.git('checkout', '-qb', 'clash', MAIN0); r.put('a.txt', 'clash\n'); r.git('commit', '-qam', 'a clash');
  const CLASH = r.git('rev-parse', 'HEAD');
  r.git('checkout', '-q', 'main'); r.put('a.txt', 'two\n'); r.git('commit', '-qam', 'main moves');
  const MAIN = r.git('rev-parse', 'HEAD');
  const clone = (name) => { const d = path.join(tmp, name); spawnSync('git', ['clone', '-q', o, d]); return d; };
  const facts = { MAIN, HEAD: PIECE, AT: '1767000000', N: '7' };
  const one = join(facts, clone('c1')), two = join(facts, clone('c2'));
  assert.match(one.sha, /^[0-9a-f]{40}$/, 'a piece that merges gives its commit');
  assert.equal(two.sha, one.sha, 'the same three facts give the same hash on another machine');
  const c1 = scratchRepo(path.join(tmp, 'c1'));
  assert.equal(c1.git('rev-parse', `${one.sha}^1`), MAIN, "the join's first parent is the main it was joined onto");
  assert.equal(c1.git('rev-parse', `${one.sha}^2`), PIECE, "and its second the piece's own tip, its hash kept");
  assert.notEqual(join({ ...facts, AT: '1767000001' }, path.join(tmp, 'c1')).sha, one.sha, 'another hour, another hash');
  const clash = join({ ...facts, HEAD: CLASH }, path.join(tmp, 'c1'));
  assert.deepEqual(clash, { conflict: ['a.txt'] }, 'a piece that does not merge gives the files in conflict');
  assert.equal(c1.git('status', '--porcelain'), '', 'and leaves no merge half made');
  const cli = (SHA) => spawnSync(process.execPath, [path.join(FLOWS, 'door/join.mjs'), path.join(tmp, 'c2')], { encoding: 'utf8', env: { ...process.env, ...facts, SHA } });
  assert.equal(cli(one.sha).status, 0, 'the parts go on when they made the hash the door proved');
  const off = cli('0'.repeat(40));
  assert.equal(off.status, 1, 'and stop when they made another');
  assert.match(off.stderr, /the door proved 0{40}/);
  console.log('ok join');

  // pick: the oldest open request onto main that carries the mark and comes from a branch of this repository
  const pr = (number, created, o2 = {}) => ({ number, state: 'open', created_at: created, base: { ref: 'main' }, head: { repo: { full_name: 'o/r' } }, labels: [{ name: 'ship' }], ...o2 });
  const pulls = [pr(4, '2026-12-30T10:05:00Z'), pr(3, '2026-12-30T10:00:00Z'), pr(5, '2026-12-30T09:00:00Z', { labels: [] }),
    pr(6, '2026-12-30T08:00:00Z', { head: { repo: { full_name: 'stranger/r' } } }), pr(8, '2026-12-30T07:00:00Z', { base: { ref: 'other' } }), pr(9, '2026-12-30T06:00:00Z', { state: 'closed' })];
  assert.deepEqual(waiting(pulls, 'o/r', 'ship').map((p) => p.number), [3, 4], "unmarked, a fork's, onto another branch and closed are not taken; the oldest first");
  console.log('ok pick');

  // close: what it does with a piece, in the order it asks
  const base = { pull: { state: 'open', labels: [{ name: 'ship' }], head: { sha: 'h' } }, HEAD: 'h', MARK: 'ship', conflict: [], parts: 'success', mainNow: 'm', MAIN: 'm' };
  assert.equal(verdict(base).act, 'push', 'a green piece onto the main it was proven on is pushed');
  assert.equal(verdict({ ...base, pull: { ...base.pull, labels: [] } }).act, 'drop', 'its mark taken off: dropped');
  assert.equal(verdict({ ...base, pull: { ...base.pull, state: 'closed' } }).act, 'drop', 'closed: dropped');
  assert.equal(verdict({ ...base, pull: { ...base.pull, head: { sha: 'h2' } } }).act, 'again', 'pushed to while proven: taken again');
  assert.deepEqual(verdict({ ...base, conflict: ['a.txt'], parts: 'skipped' }), { act: 'back', why: 'it conflicts with main', lines: ['conflict in a.txt'] }, 'a conflict goes back with its files');
  assert.deepEqual(verdict({ ...base, conflict: ['the door could not take it: fetch failed'], parts: 'skipped' }), { act: 'back', why: 'the door could not take it', lines: ['the door could not take it: fetch failed'] }, 'a piece the door could not take goes back as such, not as a conflict');
  assert.deepEqual(verdict({ ...base, parts: 'failure' }), { act: 'back', why: 'its check is red' }, 'a red check goes back');
  assert.equal(verdict({ ...base, parts: 'cancelled' }).act, 'back', 'a check that never ended is no pass');
  assert.equal(verdict({ ...base, parts: 'failure', mainNow: 'm2' }).act, 'back', 'a red piece goes back whether main moved or not');
  assert.equal(verdict({ ...base, mainNow: 'm2' }).act, 'again', 'main moved while it was proven: never pushed untested, taken again');
  assert.deepEqual(failedLines([{ name: 'parts / part (3)', conclusion: 'failure', steps: [{ name: 'this part of bin/check', conclusion: 'failure' }, { name: 'pnpm', conclusion: 'success' }] }, { name: 'pick', conclusion: 'success' }]),
    ['parts / part (3)', '  this part of bin/check'], 'the failed jobs and their failed steps, a line each');
  // what a red part tells the door: its check's closing summary, under the part's name (W1.3)
  const OUT = 'step one ok\n\u001b[31mstep two FAIL\u001b[0m\n== 1 FAILED (detail above each):\n  - every README and skill reads plainly\n   what each failure said, in brief:\n   | tools/shared/README.md: 825 words of prose (limit 800)\n';
  assert.deepEqual(refusedOf(OUT, 'part 1'), ['part 1', '  == 1 FAILED (detail above each):', '    - every README and skill reads plainly', '     what each failure said, in brief:', '     | tools/shared/README.md: 825 words of prose (limit 800)'], "a red part's summary, under its name, colour gone");
  assert.deepEqual(refusedOf('a\nb\nkilled\n', 'part 2'), ['part 2', '  a', '  b', '  killed'], 'with no summary, its last lines');
  const told = path.join(tmp, 'told'); for (const [n, t] of [['0', ''], ['1', 'part 1\n  == 1 FAILED\n']]) { fs.mkdirSync(path.join(told, `refused-${n}`), { recursive: true }); fs.writeFileSync(path.join(told, `refused-${n}`, n), t); }
  assert.deepEqual(gather(told, 'success'), { result: 'failure', refused: ['part 1', '  == 1 FAILED'] }, 'the parts told together: one red part makes the piece red');
  fs.writeFileSync(path.join(told, 'refused-1', '1'), '');
  assert.deepEqual(gather(told, 'success'), { result: 'success', refused: [] }, 'no part told anything: green');
  assert.deepEqual(gather(told, 'failure'), { result: 'failure', refused: ['the parts are not the whole check: a step ran in none, or in two'] }, 'every part green but not the whole check: red, said');
  assert.deepEqual(gather(told, 'success', 3), { result: 'failure', refused: ['part 2', '  told nothing: it stopped before its end (cancelled, timed out, or a step before its check failed)'] }, 'a part that told nothing is named, not blamed on the deal');
  assert.deepEqual(gather(path.join(tmp, 'none'), 'success'), { result: 'failure', refused: ['no part told the door what it found'] }, 'nothing told at all is no pass');
  const said = answer('its check is red', ['part 1', '  x'], 'ship');
  assert.match(said, /^\*\*Not merged: its check is red\.\*\*/, 'the answer leads with why');
  assert.match(said, /\nrefused:\n```text\npart 1\n  x\n```$/, 'and holds one refused: list');
  console.log('ok close');

  // ship: the session's wait ends when the door ends the piece, merged or back with its list (W1.3)
  const since = '2026-12-31T10:00:00Z', open = { state: 'open', merged_at: null, labels: [{ name: 'ship' }] };
  assert.equal(ended({ pull: open, comments: [], since, mark: 'ship' }), null, 'still marked: still waiting');
  assert.deepEqual(ended({ pull: { ...open, state: 'closed', merged_at: '2026-12-31T10:12:00Z' }, comments: [], since, mark: 'ship' }), { end: 'merged', at: '2026-12-31T10:12:00Z' }, 'merged: done');
  const back = { created_at: '2026-12-31T10:13:00Z', body: `${said}\n\n[The door's run](u), on abc` };
  assert.deepEqual(ended({ pull: { ...open, labels: [] }, comments: [back], since, mark: 'ship' }), { end: 'back', lines: ['Not merged: its check is red.', 'part 1', '  x'] }, "back: the door's answer, its refused: list");
  assert.deepEqual(ended({ pull: { ...open, labels: [] }, comments: [{ ...back, created_at: '2026-12-31T09:00:00Z' }], since, mark: 'ship' }), { end: 'unmarked' }, "an answer from before this ask is not this one's: unmarked with no answer, which the wait ends on if it lasts");
  assert.deepEqual(ended({ pull: { ...open, state: 'closed' }, comments: [], since, mark: 'ship' }), { end: 'closed' }, 'closed unmerged: done, said');
  console.log('ok ship');

  // the workflow: the parts are check-parts.yml's, called with the pick's facts; no job that runs piece code holds a secret
  const door = fs.readFileSync(path.join(FLOWS, 'door.yml'), 'utf8'), parts = fs.readFileSync(path.join(FLOWS, 'check-parts.yml'), 'utf8');
  const jobs = Object.fromEntries(door.slice(door.indexOf('\njobs:\n')).split(/\n(?= {2}[a-z]+:)/).slice(1).map((b) => [/^ {2}([a-z]+):/.exec(b)[1], b]));
  assert.deepEqual(Object.keys(jobs), ['pick', 'parts', 'close'], "three jobs: the reader is W1.8's, not here");
  assert.match(jobs.parts, /uses: \.\/\.github\/workflows\/check-parts\.yml/, "the parts are the toolkit's own check in parts");
  const given = [...jobs.parts.matchAll(/^ {6}([a-z]+): \$\{\{ needs\.pick\.outputs\.\1 \}\}$/gm)].map((m) => m[1]).sort();
  const takes = [...parts.slice(parts.indexOf('workflow_call:'), parts.indexOf('\npermissions:')).matchAll(/^ {6}([a-z]+): \{ type: string, required: true \}$/gm)].map((m) => m[1]).sort();
  assert.deepEqual(given, takes, 'the door gives check-parts every fact it takes, each from the pick');
  assert.ok(given.length === 5, 'main, head, at, n and sha');
  for (const [name, text] of Object.entries(jobs)) if (name !== 'close') assert.doesNotMatch(text, /secrets\.|environment:/, `${name}: no secret, no environment`);
  assert.doesNotMatch(parts, /secrets\.|environment:/, 'nor the check in parts');
  assert.match(jobs.close, /KEY: \$\{\{ secrets\.DOOR_KEY \}\}/, 'the close merges with the door key');
  assert.doesNotMatch(door + parts, /contents: write|self-hosted/, 'no job may push with GITHUB_TOKEN, none runs on a self-hosted machine');
  const nameOf = /^ {4}name: '(close #)\$\{\{ needs\.pick\.outputs\.n \}\}'/m.exec(jobs.close);
  assert.ok(nameOf, "the close job is named for its request");
  assert.deepEqual(held([{ name: 'pick', started_at: '2026-12-30T10:00:00Z' }, { name: `${nameOf[1]}12`, completed_at: '2026-12-30T10:05:00Z', conclusion: 'success' }]), { n: 12, from: Date.parse('2026-12-30T10:00:00Z') / 1000, to: Date.parse('2026-12-30T10:05:00Z') / 1000 }, 'and the measure reads that name');
  // the parts tell the door, not a failed run (W1.3): the step goes on when called by the door, and its verdict reaches the close
  const step = parts.slice(parts.indexOf('- name: this part of bin/check'), parts.indexOf('- name: what this part tells the door'));
  assert.match(step, /continue-on-error: \$\{\{ inputs\.sha != '' \}\}/, "a part's check goes on when red, only for the door");
  assert.match(step, /timeout-minutes: (\d+)/, 'and has its own ceiling');
  assert.ok(+/timeout-minutes: (\d+)/.exec(step)[1] < +/ {4}timeout-minutes: (\d+)/.exec(parts)[1], "under the part's job's, so a hung check is still told");
  assert.match(parts, /refused: \{ value: '\$\{\{ jobs\.whole\.outputs\.refused \}\}' \}/, 'the check in parts gives its refused: list');
  const n = /part: \[([\d, ]+)\]/.exec(parts)[1].split(',').length;
  assert.match(parts, new RegExp(`--gather "\\$RUNNER_TEMP/told" "\\$\\{\\{ steps\\.whole\\.outcome \\}\\}" ${n} `), 'whole gathers every one of the matrix\'s parts');
  assert.match(jobs.close, /PARTS: \$\{\{ needs\.parts\.outputs\.result \|\| needs\.parts\.result \}\}/, "the close takes the parts' verdict, their job's result where they told none");
  assert.match(jobs.close, /REFUSED: \$\{\{ needs\.parts\.outputs\.refused \}\}/, 'and their list');
  assert.equal(1, 2, 'planted for W1.3: the door must send this piece back with one refused: list, its run green');
  console.log('ok the workflow');
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
