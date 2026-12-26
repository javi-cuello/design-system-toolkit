// tools/shared/test-land-counts.mjs — a gate's number goes with the land that lands it, and is shown beside its start.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cleanTree, keep, leave, phasesIn, shown, uncounted } from './land-counts.mjs';
import { record, historyFile } from './work-metrics.mjs';
import { scratchRepo } from './scratch-repo.mjs';
import { calledThen, principles } from '../toolkit-check/principles.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'land-counts-'));
process.env.TOOLKIT_LOCK_DIR = path.join(tmp, 'lock');
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const { put, git } = scratchRepo(tmp);
put('.gitignore', 'lock\nh.jsonl\n'); put('a', '1'); git('init', '-q'); git('add', '.'); git('commit', '-qm', 'one'); git('update-ref', 'refs/remotes/origin/main', 'HEAD');
const file = path.join(tmp, 'h.jsonl'), land = (outcome = 'landed', to = file) => record(tmp, { branch: 'b', sha: git('rev-parse', 'HEAD'), landed: git('rev-parse', 'HEAD') }, outcome, to);
const list = [{ parts: [{ id: 'F1', script: 'ships.mjs', args: ['--count', 'axe'] }] }];
const crit = (id, start, part = id) => ({ id, start, read: `node ships.mjs --root <library> --count ${part}`, target: { worse: 0 } });
const phases = (...criteria) => ({ P: { opened: '2026-01-01', criteria: [...criteria, { id: 'shown', read: 'node x.mjs --counts P', start: null, target: { bad: 0 } }] } });

test('a landed line carries the numbers left for the tree that landed, a land with none says null, and no other outcome any', () => {
  assert.equal(land().counts, null, 'none left: null, never a zero');
  leave(cleanTree(tmp), { F1: { n: 2, of: 11, items: [{ file: 'secret', bad: 1 }] }, F2: { why: 'not measured' }, F3: { n: 0, of: 11 } });
  assert.deepEqual(land().counts, { F1: [2, 11], F3: [0, 11] }, 'no item, and one not measured is left out');
  assert.ok(!('counts' in land('red')));
  put('a', '2');
  assert.equal(cleanTree(tmp), null, 'a tree with something not committed is no tree a land lands');
  git('commit', '-qam', 'two'); git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  assert.equal(land().counts, null, 'another tree\'s numbers are not this one\'s');
  leave(cleanTree(tmp), { F1: { n: 1, of: 12 } }); land();
});

test('a stage shows each count\'s start and the sample\'s first and newest number', () => {
  const r = shown(phases(crit('axe', { lib: 7 })), 'P', list, file);
  assert.equal(r.code, 0, r.lines.join('\n'));
  assert.match(r.lines.join('\n'), /^axe: start lib 7; the sample 2 of 11 \([\d-]+\) at the first land that logged it, 1 of 12 \([\d-]+\) at the newest$/);
});

test('a count with no start, or that no land logged, is named and not met', () => {
  const r = shown(phases(crit('axe', null), crit('size', { lib: 0 }), crit('zero', 0, 'axe')), 'P', list, file);
  assert.equal(r.code, 1);
  assert.deepEqual(r.lines.filter((l) => l.startsWith('lacks ')), ['lacks axe: its start is not read', 'lacks size: no land has logged it']);
  assert.equal(shown(phases(crit('axe', 0)), 'P', list, path.join(tmp, 'gone')).code, 1, 'no history is no log');
  assert.deepEqual([shown(phases(), 'P', list, file).code, shown({}, 'P', list, file).code], [2, 2], 'nothing to show is never a pass');
});

test('a land whose main moved right after its push logs the numbers of the commit it pushed', () => {
  const checked = git('rev-parse', 'HEAD'), to = path.join(tmp, 'lock', 'moved.jsonl');
  put('a', '3'); git('commit', '-qam', 'another land'); leave(cleanTree(tmp), { F1: { n: 9, of: 9 } }); git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  assert.deepEqual(record(tmp, { branch: 'b', sha: checked, landed: checked }, 'landed', to).counts, { F1: [1, 12] });
  assert.equal(record(tmp, { branch: 'b', sha: checked }, 'landed', to).counts, null, 'a land that does not say its commit has no numbers, never main\'s');
});

test('the newest land\'s own line decides: without the number it lacks it, and a line older than the counts does not', () => {
  const line = (at, x) => JSON.stringify({ at, branch: `b${at}`, outcome: 'landed', ...x }), log = path.join(tmp, 'lock', 'newest.jsonl'), had = { counts: { F1: [2, 11] } };
  const see = (...lines) => { fs.writeFileSync(log, lines.join('\n') + '\n'); return shown(phases(crit('axe', 7)), 'P', list, log); };
  for (const [what, last] of [['null', { counts: null }], ['no key', {}], ['another number only', { counts: { F2: [0, 1] } }]]) {
    const r = see(line(1, had), line(2, last));
    assert.equal(r.code, 1, what);
    assert.deepEqual(r.lines, ['axe: start 7; the sample 2 of 11 (1970-01-01) at the first land that logged it, not logged at the newest', 'lacks axe: the newest land (1970-01-01, b2) did not log it'], what);
  }
  assert.equal(see(line(1, {}), line(2, had)).code, 0, 'a line before the first with the key was written before there were counts');
  assert.equal(see(line(1, had), line(2, { outcome: 'red' })).code, 0, 'a red is no land');
  assert.deepEqual(see(line(1, {})).lines.slice(1), ['lacks axe: no land has logged it']);
});

test('a counter that moved to another letter keeps the numbers its lands logged under the old one, and an id taken over is not another counter\'s', () => {
  const LIST = 'standards/toolkit-standard.md', part = (id, what) => `  - \`${id}\` 0 of ${what}: \`ships.mjs --count ${what}\``, md = (l, ...parts) => `### 0 · x\n\n- **${l} · Ships.** Rules: x.\n${parts.join('\n')}\n\n### 1 · y\n`;
  const on = (day, text) => { put(LIST, text); git('add', LIST); const env = { ...process.env, GIT_COMMITTER_DATE: `${day}T12:00:00Z` }; assert.equal(spawnSync('git', ['-C', tmp, 'commit', '-qm', day], { env }).status, 0); git('update-ref', 'refs/remotes/origin/main', 'HEAD'); };
  on('2030-01-01', md('F', part('F1', 'axe'), part('F2', 'size'))); on('2030-01-03', md('K', part('K1', 'axe'), part('K2', 'lint')).replace('**K', '**K'));
  const now = principles(fs.readFileSync(path.join(tmp, LIST), 'utf8')), log = path.join(tmp, 'lock', 'moved-id.jsonl'), at = (d) => Date.parse(`2030-01-${d}T12:00:00Z`) / 1000;
  fs.writeFileSync(log, [[at('02'), { F1: [4, 11], F2: [9, 9] }], [at('04'), { K1: [2, 11] }]].map(([t, counts]) => JSON.stringify({ at: t, branch: 'b', outcome: 'landed', counts })).join('\n') + '\n');
  const see = () => shown(phases(crit('axe', 5)), 'P', now, log, calledThen(tmp, now));
  assert.deepEqual([see().code, see().lines], [0, ['axe: start 5; the sample 4 of 11 (2030-01-02) at the first land that logged it, 2 of 11 (2030-01-04) at the newest']]);
  fs.writeFileSync(log, fs.readFileSync(log, 'utf8').split('\n')[0] + '\n');
  assert.equal(see().code, 0, 'the newest land may be one from before the move');
  assert.match(shown(phases(crit('lint', 5)), 'P', now, log, calledThen(tmp, now)).lines.join('\n'), /lacks lint: no land has logged it/, 'one that is new has none, whatever stood under a like id');
});

test('a criterion no land counts is listed with its start and the command that reads it', () => {
  const r = shown(phases({ id: 'suite', start: null, read: 'node test-x.mjs' }, { id: 'share', start: 95, read: 'node s.mjs --meets' }, { id: 'none', start: 1, read: null }, crit('axe', 0)), 'P', list, file);
  assert.equal(r.code, 1);
  assert.deepEqual(r.lines.filter((l) => !l.startsWith('axe')), ['suite: start not read; no land counts it, read by `node test-x.mjs`', 'share: start 95; no land counts it, read by `node s.mjs --meets`', 'none: start 1; no land counts it, no command reads it', 'lacks suite: its start is not read']);
});

test('a "none worse" criterion with no --count is red, unless its read is only suites the principles\' list names', () => {
  const held = [...list, { parts: [{ text: 'x', test: 'test-a.mjs', case: 'c' }] }], red = (read, target = { worse: 0 }) => uncounted(phases({ id: 'r', read, target }), held).red;
  assert.deepEqual(red('node s.mjs --meets'), ['P r: no principle counts it (read by `node s.mjs --meets`), so no land refuses one made worse: give it a part in toolkit-standard §D 0']);
  for (const read of [null, 'node test-b.mjs', 'node test-a.mjs && node s.mjs']) assert.equal(red(read).length, 1, read);
  assert.deepEqual(red('node test-a.mjs'), []);
  assert.deepEqual(red('node s.mjs --meets', { bad: 0 }), [], 'another target is not refused at a land');
});

test('what is kept is the newest of its own kind, and another kind beside it stays', () => {
  const dir = path.join(tmp, 'lock', 'kinds');
  keep(path.join(dir, 'b-1'), 'b', 'b-', 2);
  for (let i = 0; i < 4; i++) { keep(path.join(dir, `a-${i}`), String(i), 'a-', 2); fs.utimesSync(path.join(dir, `a-${i}`), i + 1, i + 1); }
  assert.deepEqual(fs.readdirSync(dir).sort(), ['a-2', 'a-3', 'b-1']);
});

test('only the newest trees\' numbers are kept', () => {
  for (let i = 0; i < 60; i++) leave(`t${i}`, {});
  assert.equal(fs.readdirSync(path.join(tmp, 'lock', 'principles')).length, 40);
});

test('bin/status --counts shows a line for each criterion above the one that reads it', () => {
  const root = path.join(HERE, '../..');
  for (const [stage, p] of Object.entries(phasesIn(root))) {
    const ids = p.criteria.slice(0, p.criteria.findIndex((c) => (c.read || '').endsWith(`--counts ${stage}`)) >>> 0).map((c) => c.id), r = spawnSync(process.execPath, [path.join(HERE, 'status.mjs'), '--counts', stage], { encoding: 'utf8' });
    assert.deepEqual(r.stdout.split('\n').filter((l) => /: start /.test(l)).map((l) => l.split(':')[0]), ids, r.stderr);
    assert.equal(r.status, !ids.length ? 2 : /^lacks /m.test(r.stdout) ? 1 : 0);
  }
  assert.ok(historyFile(root).endsWith('land-history.jsonl'));
});
