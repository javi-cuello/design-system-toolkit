// The bench the gates' suites share (test-gates.mjs, test-stages.mjs): their environment, a session's transcript and the
// records in it. Each suite hands it a temp folder of its own, and removes it when it ends.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { planPath, statePath } from './gates.mjs';
import * as movesModule from './moves.mjs';
import { counter, principleList } from './moves.mjs';
// the hooks' shared-state sync (state.mjs) never runs from a test: it would reach this machine's repo
process.env.TOOLKIT_STATE_SYNC = 'off';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const TOOLKIT = fs.realpathSync(path.resolve(HERE, '../..'));
export const REPOS = [TOOLKIT];
// the tests edit the main checkout as sessions did before worktrees; the redirect has its own test, which turns it on
process.env.TOOLKIT_WORKTREES = 'off';
delete process.env.TOOLKIT_GATES; delete process.env.TOOLKIT_EVAL_COPY;
process.env.TOOLKIT_LOCK_SLOTS = '1';
delete process.env.TOOLKIT_LOCK_HELD; // run under bin/check, which holds it: this test takes its own
/* The suite's own temp folder, made its machine. The suite says itself where its state and its lock are, where the
   reading of what a run writes (tools/toolkit-check/shares.mjs) looks for them. */
export function gatesBench(tmp) {
  process.env.TMPDIR = tmp;
  process.env.TOOLKIT_TRANSCRIPTS = path.join(tmp, 'projects'); // projects-path: Claude Code's transcripts, in this suite's temp folder, never the real sessions'
  return { session };
}

// no case counts the real tree but the one that says so
export const realCount = counter.run, COUNTS = { A1: { n: 4, of: 33 }, C1: { n: 0, of: 24 }, H1: { why: 'broken' } };
export const fakeCounts = () => COUNTS;
counter.run = fakeCounts;
// the lines a change touched: here any line the tree has, so an answer can cite a file that stands; the real reader has its own case
export const touched = movesModule.touched || {}, realTouched = { ...touched };
// …and nothing since a review's row was heard but the lines a test puts in `fixes`
export const fixes = new Set();
touched.now = () => 'now';
touched.of = (tree, from) => (from ? fixes : { [Symbol.iterator]: () => [].values(), has: (ref) => { const [, f, n] = ref.match(/^(.*):(\d+)$/); try { return !f.startsWith('..') && n > 0 && n <= fs.readFileSync(path.join(tree, f), 'utf8').trimEnd().split('\n').length; } catch { return false; } } });

// a record dated long ago: a shell call's span is read from disk, and a file another session saves now must not fall in it
export const dated = (rec) => ({ ...rec, timestamp: '2020-01-01T00:00:00.000Z' });
// records dated one second apart, the first an hour ago
export const ticking = () => { let clock = Date.now() - 3600 * 1000; return (rec) => ({ ...rec, timestamp: new Date(clock += 1000).toISOString() }); };
// git in a repo of a case's own
export const gitIn = (r, ...a) => spawnSync('git', ['-C', r, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' });

let n = 0;
/* A session: a transcript built from turns, and its own id so no state leaks.
   It opens with the repo's check run and read, as §D 0 has every piece of work begin. */
function session(lines, { checked = true } = {}) {
  const id = `test-gates-${process.pid}-${n++}`;
  const file = path.join(os.tmpdir(), `${id}.jsonl`);
  const opening = checked ? [dated(withId(call('Bash', { command: 'bin/check' }), `check-${id}`)), dated(checkResult(`check-${id}`))] : [];
  fs.writeFileSync(file, [...opening, ...lines].map((l) => JSON.stringify(l)).join('\n') + '\n');
  return { id, file, clean: () => { for (const f of [file, planPath(id), statePath(id)]) fs.rmSync(f, { force: true }); } };
}
export const user = (text) => ({ type: 'user', origin: { kind: 'human' }, message: { content: text } });
export const harness = (text) => ({ type: 'user', isMeta: true, origin: null, message: { content: text } });
export const PLAN_TEXT = '# Plan\n## Before\ngreen\n§D 1 no owner; §D 2 yes; §D 5 stored\n## Aim\nwhat the person asked\n## Goal\nx\n## Measure\nbefore: node eval.mjs — 3 of 9 differ\nmoves: none — this plan is a stand-in\n## Impact\ntoolkit: a.mjs (2 readers)\n## Claims\nnone believed\nreads: none — this plan is a stand-in\n## Beyond scope\nnone\n## Budget\nappetite: 1h, one review round\n## Review\n2 agents\n';
export const DONE = 'Done.\nMeasure: 3 of 9 differ → 0.\nToolkit: nothing; checked the standards.\nOpen: nothing.';
export const call = (name, input) => ({ type: 'assistant', cwd: TOOLKIT, message: { content: [{ type: 'tool_use', name, input }] } });
export const edit = (rel, lines = 1) => call('Edit', { file_path: path.join(TOOLKIT, rel), old_string: 'a', new_string: Array(lines).fill('b').join('\n') });
export const review = (extra = {}) => call('Agent', { description: 'Review the gates', prompt: 'Review this diff', subagent_type: 'Explore', ...extra });
// each principle answered and the hunt for shortcuts, at a line of the tree reviewed
export const hunted = (read, found = [], closed = []) => `Shortcuts: ${JSON.stringify({ read, found, closed })}`;
export const row = (at, what, fix = 'find the cause') => ({ at, what, fix });
export const MET = (at) => `${principleList().map((p) => `${p.id}: met — ${at}`).join('\n')}\n${hunted([at])}`;
// a reviewer's report with both set answers and every principle (§D 0), each at a line this tree has
export const ANSWERS = 'No High.\n' + MET('bin/check:1') + '\nClass: one reader skips rows, tools/claude-hooks/gates.mjs:1\nReplaced: a copy of the reader, tools/claude-hooks/moves.mjs:1';
export const result = (id, is_error) => ({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, is_error, content: 'x' }] } });
export const withId = (rec, id) => { rec.message.content[0].id = id; return rec; };
export const checkResult = (id, out = 'skills ok\ngreen') => ({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, content: out }] } });
export const at = (rec, ms) => ({ ...rec, timestamp: new Date(ms).toISOString() });
export const lines = (n) => Array(n).fill('line').join('\n');
