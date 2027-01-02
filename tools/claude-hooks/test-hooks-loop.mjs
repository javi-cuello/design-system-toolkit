#!/usr/bin/env node
/* The loop end to end, through hooks.mjs as Claude Code calls it (tools/toolkit-check/review.md point 21): one
   session's transcript grows turn by turn, and each hook answers as the work reaches it — the plan before the edit
   that makes the work full-size, the review before the turn ends, the close's lines, then the push. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { principleList } from './moves.mjs';
import { blocked } from './hook-answers.mjs';
// the hooks' shared-state sync (state.mjs) never runs from a test: it would reach this machine's repo
process.env.TOOLKIT_STATE_SYNC = 'off';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TOOLKIT = path.resolve(HERE, '../..');

test('the loop runs end to end: start, ask, plan, rules, edit, review, close, push', (t) => {
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-loop-')));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  // the work is done in a clone running these hooks, whose change is this test's own: a review's answer cites a line of it
  const repo = path.join(tmp, 'toolkit');
  // (no process outlives the test, or it writes into the folder as it is removed: git's own upkeep after a commit off here,
  // the start hook's list of idle servers fresh below)
  spawnSync('git', ['clone', '-q', '--shared', '-c', 'maintenance.auto=false', '-c', 'gc.auto=0', TOOLKIT, repo]);
  fs.writeFileSync(path.join(tmp, `mcp-idle-${path.basename(tmp)}`), '');
  fs.cpSync(HERE, path.join(repo, 'tools/claude-hooks'), { recursive: true });
  // (its main is this tree as it stands: a branch's own commits would be the review's to read, and are not the test's)
  const git = (...a) => { const r = spawnSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, `git ${a[0]}: ${r.stderr}`); };
  git('checkout', '-qB', 'work'); git('add', '-A'); git('commit', '-qam', 'the tree as it stands', '--allow-empty'); git('branch', '-f', 'main'); git('remote', 'set-url', 'origin', repo); git('fetch', '-q', 'origin'); git('remote', 'set-head', 'origin', 'main');
  const env = { ...process.env, TMPDIR: tmp, TOOLKIT_STATE_DIR: tmp, TOOLKIT_VALIDATE: 'off' };
  delete env.TOOLKIT_GATES; delete env.TOOLKIT_EVAL_COPY; delete env.GIT_OPTIONAL_LOCKS; // (bin/check sets it: the hooks' own is what is asked)
  const hook = (m, pl) => spawnSync('node', [path.join(repo, 'tools/claude-hooks/hooks.mjs'), m], { input: JSON.stringify(pl), encoding: 'utf8', env });
  const session_id = `test-loop-${process.pid}-${Date.now()}`;
  const transcript_path = path.join(tmp, `${session_id}.jsonl`);
  const old = (rec) => ({ ...rec, timestamp: '2020-01-01T00:00:00.000Z' });
  const call = (name, input, id) => ({ type: 'assistant', cwd: repo, message: { content: [{ type: 'tool_use', id, name, input }] } });
  const result = (id, content = 'x') => ({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, content }] } });
  const add = (...recs) => fs.appendFileSync(transcript_path, recs.map((r) => JSON.stringify(r)).join('\n') + '\n');
  const big = { file_path: path.join(repo, 'loop-e2e.mjs'), old_string: 'a', new_string: Array(200).fill('b').join('\n') };
  const denied = (out) => (JSON.parse(out.stdout || '{}').hookSpecificOutput || {}).permissionDecision === 'deny';

  // 0. the session starts: the loop is said, and nothing of an earlier turn waits for the first ask
  const at = { session_id, transcript_path, cwd: repo };
  assert.match(hook('start', { ...at, source: 'startup' }).stdout, /^The toolkit's loop \(toolkit-standard §D 13\) is not optional\. Before the work: read the standard/);
  assert.equal(hook('prompt', { ...at, prompt: 'build it' }).stdout, '');
  // the work opens with the repo's check, run and read, and the user's ask
  add(old(call('Bash', { command: 'bin/check' }, 'c1')), old(result('c1', 'skills ok\ngreen')), { type: 'user', origin: { kind: 'human' }, message: { content: 'build it' } });
  // 1. the edit that makes it full-size, with no plan: refused
  const pre = { session_id, transcript_path, cwd: repo, tool_name: 'Edit', tool_input: big, tool_use_id: 'e0' };
  // Claude Code writes the call before its PreToolUse hook runs, and a refused one comes back as an error
  add(call('Edit', big, 'e0'));
  let out = hook('edit', pre);
  assert.ok(denied(out), 'an unplanned full-size edit is refused');
  assert.match(JSON.parse(out.stdout).hookSpecificOutput.permissionDecisionReason, /planned before it is built/);
  add({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'e0', is_error: true, content: 'refused' }] } });
  // 2. the plan written: the same edit goes through
  fs.writeFileSync(path.join(tmp, `toolkit-plan-${session_id}.md`), '# Plan\n## Before\ngreen\n§D 1 no owner; §D 2 yes; §D 5 stored\n## Aim\nwhat the person asked\n## Goal\nx\n## Measure\nbefore: node eval.mjs — 3 of 9 differ\nmoves: none — this plan is a stand-in\n## Impact\ntoolkit: a.mjs (2 readers)\n## Claims\nnone believed\nreads: none — this plan is a stand-in\n## Beyond scope\nnone\n## Budget\nappetite: 1h\n## Review\n2 agents\n');
  // …once the section that governs the change is opened: until then the rules hook refuses it, naming the standard
  out = hook('edit', { ...pre, tool_use_id: 'e1' });
  assert.ok(denied(out), 'an edit whose rules were not opened is refused');
  assert.match(JSON.parse(out.stdout).hookSpecificOutput.permissionDecisionReason, /Open the section of the standard that governs this change[\s\S]*toolkit-standard\.md — Part D/);
  const standard = path.join(repo, 'standards/toolkit-standard.md');
  add(call('Read', { file_path: standard, offset: 117, limit: 30 }, 'd0'), result('d0', '### 0 · Check the standards before the work, and again after it'));
  add(call('Edit', big, 'e1'));
  out = hook('edit', { ...pre, tool_use_id: 'e1' });
  assert.ok(!denied(out) && !/failed/.test(out.stdout), `a planned edit goes through: ${out.stdout}`);
  fs.writeFileSync(big.file_path, big.new_string);
  git('add', '-A'); git('commit', '-qm', 'the work');
  add(result('e1'));
  // (each git the next hook calls is asked through one of the test's own, first on PATH: a git status takes no index.lock with its optional locks off)
  const bin = path.join(tmp, 'bin'), said = path.join(tmp, 'git-said'), PATH = env.PATH; fs.mkdirSync(bin);
  fs.writeFileSync(path.join(bin, 'git'), `#!/bin/sh\necho "locks=\${GIT_OPTIONAL_LOCKS-} $*" >> '${said}'\nPATH="\${PATH#*:}" exec git "$@"\n`, { mode: 0o755 });
  env.PATH = `${bin}:${PATH}`;
  // 3. the turn ends unreviewed without a review demand (one review per batch, 2026-12-03); the push is held
  assert.equal(blocked(hook('stop', { session_id, transcript_path, cwd: repo, last_assistant_message: 'Done.\nOpen: the review, waits on the push gate' })), null);
  // (a finding left open in the plan with no report is said, once)
  const thePlan = path.join(tmp, `toolkit-plan-${session_id}.md`), asItWas = fs.readFileSync(thePlan, 'utf8'), ends = () => blocked(hook('stop', { session_id, transcript_path, cwd: repo, last_assistant_message: 'Done.\nOpen: the review, waits on the push gate' }));
  fs.writeFileSync(thePlan, `${asItWas}\n\n| Finding | State |\n|---|---|\n| a ring is missing | open |\n`);
  assert.match(ends() || '', /1 open finding in .*toolkit-plan-.* with no open report of its own, the first: a ring is missing/); assert.equal(ends(), null);
  fs.rmSync(thePlan); fs.mkdirSync(thePlan); const blind = hook('stop', { session_id, transcript_path, cwd: repo, last_assistant_message: 'Done, not yet wired.\nOpen: the review, waits on the push gate' }).stdout; fs.rmdirSync(thePlan);
  assert.match(blind, /not yet/i); assert.match(blind, /the open findings of .* were not read: EISDIR/, 'a plan that cannot be read hides no other check');
  fs.writeFileSync(thePlan, asItWas);
  env.PATH = PATH; const calls = fs.readFileSync(said, 'utf8').trim().split('\n').filter((l) => /^locks=/.test(l));
  assert.ok(calls.some((l) => / status /.test(l)), 'the hook asks for a git status'); assert.deepEqual(calls.filter((l) => !l.startsWith('locks=0 ')), [], 'every git a hook starts has its optional locks off');
  const push = { session_id, transcript_path, cwd: repo, tool_name: 'Bash', tool_input: { command: 'git push' } };
  assert.ok(denied(hook('edit', push)), 'unreviewed full-size work is not pushed');
  // 4. a fresh read-only reviewer reports: the close's lines are owed
  add(call('Agent', { description: 'Review the change', prompt: 'Review this diff', subagent_type: 'Explore' }, 'r1'), result('r1', principleList().map((p) => `${p.id}: met — loop-e2e.mjs:1`).join('\n') + '\nNo High findings.\nClass: none, the script is new, loop-e2e.mjs:1\nReplaced: nothing — no script does this job\nShortcuts: {"read": ["loop-e2e.mjs:1"], "found": [], "closed": []}'));
  assert.match(blocked(hook('stop', { session_id, transcript_path, cwd: repo, last_assistant_message: 'Done.' })) || '', /^Reviewed full-size work ends/);
  // …and the next ask carries what the stops left open
  assert.match(JSON.parse(hook('prompt', { ...at, prompt: 'go on' }).stdout).hookSpecificOutput.additionalContext, /found open items after the last turn:\ntoolkit: /);
  // 5. the plan measured again and marked done (a plan not done stays open for the next piece), the close said: the turn ends, and the push goes
  const planFile = path.join(tmp, `toolkit-plan-${session_id}.md`);
  fs.writeFileSync(planFile, 'Status: done\n' + fs.readFileSync(planFile, 'utf8').replace('3 of 9 differ\n', '3 of 9 differ\nafter: node eval.mjs — 0 of 9 differ\n').replace('## Goal\nx', '## Goal\nx\noutcome: land'));
  const close = 'Done.\nMeasure: 3 of 9 differ → 0.\nToolkit: nothing; checked the standards.\nOpen: nothing.\nDocs: README.md still right.';
  assert.equal(hook('stop', { session_id, transcript_path, cwd: repo, last_assistant_message: close, stop_hook_active: true }).stdout, '');
  // the gate ran and closed the work (a gate that threw would also print nothing): the plan is put aside
  assert.ok(fs.readdirSync(tmp).some((f) => f.startsWith(`toolkit-plan-${session_id}-`) && f.endsWith('.done.md')), 'a plan marked done is put aside');
  out = hook('edit', push);
  assert.ok(!denied(out) && !/failed/.test(out.stdout), 'reviewed work is pushed: ' + out.stdout);
});

test('a turn whose closing checks were cut short is told so, with the one they were at, and held once (report f6fcb0e4)', (t) => {
  const bin = fs.mkdtempSync(path.join(os.tmpdir(), 'test-late-stop-')); t.after(() => fs.rmSync(bin, { recursive: true, force: true }));
  const git = (body) => fs.writeFileSync(path.join(bin, 'git'), `#!/bin/sh\n${body}\n`, { mode: 0o755 });
  const stop = (seconds, more = {}, env = {}) => { const t0 = performance.now(), r = spawnSync(process.execPath, [path.join(HERE, 'hooks.mjs'), 'stop'], { input: JSON.stringify({ session_id: `test-late-stop-${process.pid}`, cwd: TOOLKIT, ...more }), encoding: 'utf8', env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, TOOLKIT_HOOK_SECONDS: seconds, TOOLKIT_CLOSING: '', ...env } }); return { ...r, ms: performance.now() - t0, said: JSON.parse(r.stdout || '{}') }; };
  const pids = path.join(bin, 'pids'), alive = () => fs.readFileSync(pids, 'utf8').trim().split('\n').filter((p) => { try { process.kill(Number(p), 0); return true; } catch { return false; } });
  git(`echo $$ >> '${pids}'; exec sleep 40`);
  const late = stop('3');
  assert.equal(late.status, 0);
  assert.equal(late.said.decision, 'block', late.stdout + late.stderr);
  assert.match(late.said.reason, /^The checks at this turn's end had no answer in 3 s, at: (?!starting)[^.]+\. .*run bin\/closing/);
  assert.ok(late.ms < 20000, `${late.ms} ms: told at its limit`);
  for (const t0 = Date.now(); alive().length && Date.now() - t0 < 5000;) spawnSync('sleep', ['0.05']);
  assert.deepEqual(alive(), [], 'what it was running ended with it');
  const after = stop('3', { stop_hook_active: true });
  assert.ok(!after.said.decision, 'a stop after a block is never held again');
  assert.match(stop('3', {}, { TOOLKIT_GATES: 'off' }).stdout, /^\{"systemMessage":"The checks at this turn's end/, 'said, and not held, where the gates are off');
  assert.equal(stop('0.01', { cwd: bin }).stdout.trim(), '{}', 'and nothing is said of a folder that is no project\'s');
});
