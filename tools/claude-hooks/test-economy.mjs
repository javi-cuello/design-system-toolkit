import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { reportLines, reportRefusal, agentContext, resumeRefusal, stopRefusal, economyHookGap, agentModel, bashAdvice, readAdvice, readRun, compactInstructions, compactResume, COMPACT_WINDOW, predecessor, claudePid, idleMcp, idleMcpLine, mcpNames, mcpOff, REPORT_LINES, ROW, READ_RUN, READ_LINES, LONG_CONTEXT, saveAsk, SAVE_AT, PLAN_LINES } from './economy.mjs';
import { principleList } from './moves.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TOOLKIT = path.resolve(HERE, '../..');
const run = (mode, payload, env = {}) => spawnSync('node', [path.join(HERE, 'hooks.mjs'), mode], { input: JSON.stringify(payload), encoding: 'utf8', env: { ...process.env, TOOLKIT_STATE_SYNC: 'off', TOOLKIT_CLOSING: 'off', TOOLKIT_GATES: '', TOOLKIT_EVAL_COPY: '', ...env } });
const lines = (n) => Array.from({ length: n }, (_, i) => `line ${i + 1}`).join('\n');

// a session folder with one agent whose last request carried `tokens`
function session(tokens) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'economy-'));
  fs.mkdirSync(path.join(d, 's1', 'subagents'), { recursive: true });
  const usage = { input_tokens: 2, cache_read_input_tokens: tokens - 1002, cache_creation_input_tokens: 1000 };
  fs.writeFileSync(path.join(d, 's1', 'subagents', 'agent-a1b2.jsonl'), [JSON.stringify({ type: 'assistant', message: { usage: { input_tokens: 5 } } }), JSON.stringify({ type: 'assistant', message: { usage } }), JSON.stringify({ type: 'user', message: { content: 'x' } })].join('\n') + '\n');
  return path.join(d, 's1.jsonl');
}

test('a report of 15 lines passes; 16 is refused, blank lines not counted, a long line counted by its rows', () => {
  assert.equal(reportRefusal(lines(REPORT_LINES)), '');
  assert.equal(reportRefusal(lines(10) + '\n\n\n\n\n\n\n' + lines(5)), '');
  assert.match(reportRefusal(lines(16)), /fills 16 lines; an agent's report is at most 15/);
  assert.equal(reportLines('x'.repeat(401)), 3);
  assert.match(reportRefusal(lines(13) + '\n' + 'y'.repeat(600)), /fills 16 lines/);
  const read = `Shortcuts: ${JSON.stringify({ read: Array.from({ length: 60 }, (_, i) => `src/file-${i}.mjs:12`), found: [], closed: [] })}`;
  assert.equal(reportRefusal(`${lines(REPORT_LINES)}\n${read}`), '', 'the line the push gate reads is not counted');
  const told = (o) => `Shortcuts: ${JSON.stringify({ read: ['a.mjs:1'], found: [], closed: [], ...o })}`, prose = 'z '.repeat(1500);
  for (const o of [{ found: [{ at: 'a.mjs:1', what: prose, fix: 'x' }] }, { closed: [{ at: 'a.mjs:1', what: prose, by: 'a.mjs:2' }] }, { read: [prose] }, { note: prose }]) assert.match(reportRefusal(`${lines(REPORT_LINES)}\n${told(o)}`), /at most 15/, 'words put in it are counted');
  assert.match(reportRefusal(`${lines(REPORT_LINES)}\n${read}\n${read}`), /at most 15/, 'a second one is');
  assert.match(reportRefusal(`${lines(REPORT_LINES)}\nShortcuts: ${'z'.repeat(20)}`), /fills 16 lines/, 'and one that is no JSON');
});

test('a review keeps its fifteen lines beside the ten principles the push gate asks for', () => {
  const form = principleList().map((p, i) => (i % 2 ? `- ${p.id} · ${p.name}: met — bin/check:3-9 says so` : `**${p.id}: met** — tools/test-a.mjs`)).join('\n');
  assert.equal(reportRefusal(`${lines(REPORT_LINES)}\n${form}`), '');
  assert.match(reportRefusal(`${lines(REPORT_LINES)}\n${form}\nA: met — src/b.mjs:2`), /fills 16 lines/, 'a letter once');
  for (const l of ['G: not met — src/a.mjs:1 loses a row', 'A: met — trust me, e.g. 2.149.0', 'A: met — foo:3', 'A: met in name only, src/a.mjs:1 is broken', 'A: met — src/a.mjs:1; B: not met — it loses a row', 'Z: met — src/a.mjs:1', `A: met — src/a.mjs:1 ${'z'.repeat(ROW)}`]) assert.match(reportRefusal(`${lines(REPORT_LINES)}\n${l}`), /at most 15/, l.slice(0, 30));
});

test('a hand-back over the cap is denied through the hook, so the agent hands back again', () => {
  const out = JSON.parse(run('edit', { session_id: 't', cwd: TOOLKIT, tool_name: 'SubagentHandback', tool_input: { message: lines(20) } }).stdout).hookSpecificOutput;
  assert.equal(out.permissionDecision, 'deny');
  assert.match(out.permissionDecisionReason, /at most 15/);
  assert.equal(run('edit', { session_id: 't', cwd: TOOLKIT, tool_name: 'SubagentHandback', tool_input: { message: lines(5) } }).stdout, '');
  assert.equal(run('edit', { session_id: 't', cwd: os.tmpdir(), tool_name: 'SubagentHandback', tool_input: { message: lines(20) } }).stdout, '', 'outside the ecosystem: nothing');
  assert.equal(run('edit', { session_id: 't', cwd: TOOLKIT, tool_name: 'SubagentHandback', tool_input: { message: lines(20) } }, { TOOLKIT_GATES: 'off' }).stdout, '', 'gates off: nothing');
});

test('an agent ending on text over the cap is kept running once, whatever its transcript names', () => {
  assert.match(stopRefusal({ last: lines(20), active: false }), /end again with only that/);
  assert.equal(stopRefusal({ last: lines(20), active: true }), '', 'a stop after a block passes');
  assert.equal(stopRefusal({ last: '', active: false }), '', 'a hand-back leaves no text to judge');
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'economy-stop-'));
  const tools = path.join(d, 'agent.jsonl');
  fs.writeFileSync(tools, '{"type":"api-request-shape","tools":[{"name":"SubagentHandback"}]}\n');
  const out = JSON.parse(run('subagent-stop', { session_id: 't', cwd: TOOLKIT, last_assistant_message: lines(20), agent_transcript_path: tools, stop_hook_active: false }).stdout);
  assert.equal(out.decision, 'block');
});

test("an agent's context is its last request's input, cache read and cache written", () => {
  const t = session(250000);
  assert.equal(agentContext(t, 's1', 'a1b2'), 250000);
  assert.equal(agentContext(t, 's1', 'nobody'), null);
  assert.equal(agentContext(t, 's1', '../x'), null, 'a name is never a path');
});

test('a mechanical follow-up to a long-context agent is refused; substantive work, or a short context, passes', () => {
  const long = session(250000), short = session(40000);
  const ask = (transcript, message, to = 'a1b2') => resumeRefusal({ transcript, sessionId: 's1', to, message });
  assert.match(ask(long, 'Rebase onto main and re-queue the land.'), /carries 250k tokens[\s\S]*fresh agent/);
  assert.match(ask(long, 'Run the suites again.'), /mechanical/);
  assert.match(ask(long, 'Read the land log and tell me why.'), /mechanical/);
  assert.equal(ask(long, 'The reviewer found a race in the lock: fix it.'), '');
  assert.equal(ask(long, 'The rebase dropped the lock fix; restore it.'), '', 'a rebase mentioned, not asked for');
  assert.equal(ask(long, 'Re-run the analysis with the new fixture.'), '');
  assert.match(ask(long, 'Re-run the tests.'), /mechanical/);
  assert.equal(ask(short, 'Rebase onto main.'), '');
  assert.equal(ask(long, 'Rebase onto main.', 'round-trip'), '', 'a peer session, not an agent: nothing read');
  const out = JSON.parse(run('edit', { session_id: 's1', transcript_path: long, cwd: TOOLKIT, tool_name: 'SendMessage', tool_input: { to: 'a1b2', message: 'rebase and re-queue' } }).stdout).hookSpecificOutput;
  assert.equal(out.permissionDecision, 'deny');
});

test('the start says when the token rules are not wired', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'economy-gap-'));
  const put = (name, matcher, stop = true, extra = { autoCompactWindow: COMPACT_WINDOW }, pre = true) => { const f = path.join(d, name); fs.writeFileSync(f, JSON.stringify({ ...extra, hooks: { PreToolUse: [{ matcher, hooks: [{ command: 'node hooks.mjs edit' }] }], ...(stop ? { SubagentStop: [{ hooks: [{ command: 'node hooks.mjs subagent-stop' }] }] } : {}), ...(pre ? { PreCompact: [{ hooks: [{ command: 'node hooks.mjs precompact' }] }] } : {}) } })); return f; };
  const all = 'Edit|Bash|Agent|Read|Grep|Glob|SubagentHandback|SendMessage|ExitWorktree';
  assert.match(economyHookGap([put('a.json', 'Edit|Bash')]), /add Agent\|Read\|Grep\|Glob\|SubagentHandback\|SendMessage\|ExitWorktree to/);
  assert.match(economyHookGap([put('d.json', 'Edit|Bash|Agent|SubagentHandback|SendMessage|ExitWorktree')]), /add Read\|Grep\|Glob to/);
  assert.match(economyHookGap([put('b.json', all, false)]), /register hooks\.mjs subagent-stop/);
  assert.equal(economyHookGap([put('c.json', all)]), '');
  // compaction at 350k, the person's ruling of 2026-12-24: the window set, the PreCompact hook registered
  assert.match(economyHookGap([put('e.json', all, true, {})]), /set "autoCompactWindow": 350000/);
  assert.match(economyHookGap([put('f.json', all, true, { autoCompactWindow: COMPACT_WINDOW, modelSettings: { 'claude-opus-5-5': { autoCompactWindow: 'auto' } } })]), /modelSettings' autoCompactWindow to 350000 \(or remove it\) for claude-opus-5-5/, "a model's own window beats the top-level key");
  assert.match(economyHookGap([put('g.json', all, true, undefined, false)]), /register hooks\.mjs precompact under PreCompact/);
  assert.equal(economyHookGap([put('h.json', all, true, { autoCompactWindow: COMPACT_WINDOW, modelSettings: { 'claude-opus-5-5': { autoCompactWindow: COMPACT_WINDOW } } })]), '');
  // the review of 7601c5f8: the later file wins, the variable beats both keys
  const lone = (name, j) => { const f = path.join(d, name); fs.writeFileSync(f, JSON.stringify(j)); return f; };
  assert.match(economyHookGap([put('i.json', all), lone('i-local.json', { autoCompactWindow: 'auto' })], {}), /set "autoCompactWindow": 350000/, 'a local file overrides the user one');
  assert.equal(economyHookGap([put('j.json', all, true, {}), lone('j-local.json', { autoCompactWindow: COMPACT_WINDOW })], {}), '');
  assert.equal(economyHookGap([put('k.json', all, true, { modelSettings: { m: { autoCompactWindow: 'auto' } } }), lone('k-local.json', { autoCompactWindow: COMPACT_WINDOW, modelSettings: { m: { autoCompactWindow: COMPACT_WINDOW } } })], {}), '', 'a higher file sets the model right');
  assert.equal(economyHookGap([put('l.json', all, true, {})], { CLAUDE_CODE_AUTO_COMPACT_WINDOW: '350000' }), '', 'the variable decides');
  assert.match(economyHookGap([put('m.json', all)], { CLAUDE_CODE_AUTO_COMPACT_WINDOW: '400000' }), /CLAUDE_CODE_AUTO_COMPACT_WINDOW to 350000 \(it is 400000/);
  assert.match(economyHookGap([put('n.json', all, true, { env: { CLAUDE_CODE_AUTO_COMPACT_WINDOW: '300000' } })], {}), /it is 300000/, "a file's env sets it too");
  assert.equal(economyHookGap([path.join(d, 'none.json')]), '', 'no edit hook installed: nothing to say');
});

test('an Agent call for searching or mechanical work names a cheaper model; review and judgement stay on the default', () => {
  const ask = (input, env = {}, session = '') => agentModel(input, env, session);
  assert.match(ask({ description: 'Rebase the branch', prompt: 'Rebase onto main, re-queue the land and read the land log.' }).deny, /model: "haiku" or "sonnet"/);
  assert.deepEqual(ask({ description: 'Rebase the branch', prompt: 'Rebase onto main and re-queue the land.', model: 'haiku' }), {});
  assert.deepEqual(ask({ description: 'Rebase the branch', prompt: 'Rebase onto main.', model: 'sonnet' }), {});
  assert.equal(ask({ description: 'Fix the lock race', prompt: 'Fix the race in the lock, then run the tests.', model: 'opus' }).deny, undefined, 'build work that also runs the tests is not mechanical');
  assert.match(ask({ description: 'Find the hook callers', prompt: 'Where is economy.mjs imported?', model: 'opus' }).note, /cheaper model/);
  assert.match(ask({ description: 'Search the gates', prompt: 'x', model: 'opus' }).note, /cheaper model/, 'opus named for a search is advised too');
  assert.match(ask({ subagent_type: 'Explore', description: 'Locate the summary', prompt: 'x', model: 'opus' }).note, /cheaper model/, "Explore runs on the parent's model");
  assert.deepEqual(ask({ subagent_type: 'Explore', description: 'Independent review of the diff', prompt: 'Find bugs and run the tests.', model: 'opus' }), {}, 'review stays on the default');
  assert.deepEqual(ask({ description: 'Write the parser', prompt: 'Build it.', model: 'opus' }), {}, 'other work: nothing said');
  assert.deepEqual(ask({ subagent_type: 'fork', description: 'Rebase', prompt: 'Rebase onto main.' }), {}, 'a fork ignores the model');
  assert.deepEqual(ask({ subagent_type: 'my-agent', description: 'Search', prompt: 'x' }), {}, 'a custom agent names its own model');
  assert.deepEqual(ask({ description: 'Search', prompt: 'x' }, { CLAUDE_CODE_SUBAGENT_MODEL: 'haiku' }), {}, 'the environment sets every agent');
  // 2026-12-15: a call that names no model is refused, whatever its work: research briefs passed unadvised all day
  assert.match(ask({ description: 'Research duplicate component-name clash', prompt: 'Research, read-only. '.repeat(40) }).deny, /Name this agent's model/);
  assert.match(ask({ subagent_type: 'Explore', description: 'Independent review of the diff', prompt: 'Find bugs.' }).deny, /Name this agent's model/, 'review names its model too');
  assert.deepEqual(ask({ description: 'Build the walk', prompt: 'Build it.', model: 'opus' }), {}, 'a named model passes');
  // review round 1: build work beside a mechanical step, a cheaper session, a full model id, a long brief
  for (const prompt of ['Update readRun to count Grep, then run the tests.', 'Add a Glob case and run the suites.', 'Rewrite the parser; run the tests.', 'Run the tests on main and analyse which fail.', 'Verify the fix: run the tests.']) assert.deepEqual(ask({ description: 'Tokens', prompt, model: 'opus' }), {}, prompt);
  assert.deepEqual(ask({ description: 'Rebase', prompt: 'Rebase onto main.' }, {}, 'claude-sonnet-5-5'), {}, 'a session already on a cheaper model');
  assert.deepEqual(ask({ description: 'Rebase', prompt: 'Rebase onto main.', model: 'claude-haiku-5-5' }), {}, 'a full model id');
  assert.match(ask({ description: 'Rebase', prompt: 'Rebase onto main.' }, {}, 'claude-opus-5-5').deny, /haiku/);
  assert.deepEqual(ask({ description: 'Land', prompt: 'Rebase onto main. ' + 'Context. '.repeat(60), model: 'opus' }), {}, 'a long brief carries other work');
  const out = JSON.parse(run('edit', { session_id: 'm1', cwd: TOOLKIT, tool_name: 'Agent', tool_input: { description: 'Re-queue', prompt: 'Rebase onto main and re-queue the land.' } }).stdout).hookSpecificOutput;
  assert.equal(out.permissionDecision, 'deny');
  assert.match(out.permissionDecisionReason, /model: "haiku" or "sonnet"/, 'refused by the model check, not another gate');
  const warned = JSON.parse(run('edit', { session_id: 'm2', cwd: TOOLKIT, tool_name: 'Agent', tool_input: { description: 'Find the callers', prompt: 'Which files import gates.mjs?', model: 'opus' } }).stdout).hookSpecificOutput;
  assert.match(warned.additionalContext, /cheaper model/);
});

test('a known long-output command run whole into context is told to trim, keeping the failures', () => {
  for (const c of ['bin/check --quick', './bin/land', 'node tools/claude-hooks/test-gates.mjs', 'node --test tools/x', 'npm test', 'bash standards/tests/check.sh', 'bin/check 2>&1']) assert.ok(bashAdvice({ command: c }).note, c);
  for (const c of ['bin/check --quick 2>&1 | tail -n 40', 'node tools/claude-hooks/test-gates.mjs | grep -E "^not ok|^# (pass|fail)"', 'bin/check > ~/log 2>&1; echo $?', 'bin/land &> land.log', 'git status', 'cat bin/check', 'node tools/x/run.mjs']) assert.equal(bashAdvice({ command: c }).note, undefined, c);
  assert.equal(bashAdvice({ command: 'bin/check', background: true }).note, undefined, 'a background run writes to a file');
  assert.match(bashAdvice({ command: 'bin/check' }).note, /tail -n 40[\s\S]*exit code/);
  const sid = `bash-${process.pid}-${Date.now()}`;
  const first = JSON.parse(run('edit', { session_id: sid, cwd: TOOLKIT, tool_name: 'Bash', tool_input: { command: 'node tools/claude-hooks/test-gates.mjs' } }).stdout).hookSpecificOutput;
  assert.match(first.additionalContext, /tail -n 40/);
  assert.doesNotMatch(run('edit', { session_id: sid, cwd: TOOLKIT, tool_name: 'Bash', tool_input: { command: 'node tools/claude-hooks/test-hooks.mjs' } }).stdout, /tail -n 40/, 'said once a session');
});

// a transcript: `prior` calls of `tool` in an earlier turn, then a prompt and `n` calls of it beside Bash calls
function readTurn(n, tool = 'Read', prior = 30) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'economy-read-'));
  const rows = [{ type: 'user', message: { content: 'earlier' } }];
  for (let i = 0; i < prior; i++) rows.push({ type: 'assistant', message: { content: [{ type: 'tool_use', id: `old${i}`, name: tool, input: {} }] } });
  rows.push({ type: 'user', message: { content: 'now' } });
  for (let i = 1; i <= n; i++) rows.push({ type: 'assistant', message: { content: [{ type: 'tool_use', id: `t${i}`, name: tool, input: {} }, { type: 'tool_use', id: `b${i}`, name: 'Bash', input: {} }] } }, { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: `t${i}` }] } });
  const f = path.join(d, 's1.jsonl');
  fs.writeFileSync(f, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
  return f;
}

test(`the ${READ_RUN}th call of one read tool in a turn is told to write one script instead, once`, () => {
  assert.equal(readRun({ transcript: readTurn(READ_RUN - 2), tool: 'Read', id: 'new' }), '', 'the 9th passes: the earlier turn is not counted');
  assert.match(readRun({ transcript: readTurn(READ_RUN - 1), tool: 'Read', id: 'new' }), /10 Read calls[\s\S]*one script/);
  assert.equal(readRun({ transcript: readTurn(READ_RUN), tool: 'Read', id: 'new' }), '', 'the 11th is not told again');
  assert.match(readRun({ transcript: readTurn(12), tool: 'Read', id: `t${READ_RUN}` }), /10 Read calls/, 'a call already written counts up to itself');
  assert.equal(readRun({ transcript: readTurn(READ_RUN - 1, 'Grep'), tool: 'Read', id: 'new' }), '', 'another tool is its own run');
  const t = readTurn(READ_RUN - 1);
  const out = JSON.parse(run('edit', { session_id: 's1', transcript_path: t, cwd: TOOLKIT, tool_name: 'Read', tool_use_id: 'new', tool_input: { file_path: 'x' } }).stdout).hookSpecificOutput;
  assert.match(out.additionalContext, /one script/);
  assert.equal(out.permissionDecision, undefined, 'never refused');
  // a subagent's calls are counted in its own transcript, the whole run its turn
  fs.mkdirSync(path.join(path.dirname(t), 's1', 'subagents'), { recursive: true });
  fs.copyFileSync(readTurn(READ_RUN - 2, 'Read', 1), path.join(path.dirname(t), 's1', 'subagents', 'agent-a9.jsonl'));
  assert.match(readRun({ transcript: t, sessionId: 's1', agent: 'a9', tool: 'Read', id: 'new' }), /10 Read calls/);
});

test(`a Read of a text file past ${READ_LINES} lines with no range is told, once a session, to grep and read a range`, () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'economy-whole-'));
  const big = path.join(d, 'big.mjs'), small = path.join(d, 'small.mjs');
  fs.writeFileSync(big, lines(READ_LINES + 1) + '\n');
  fs.writeFileSync(small, lines(READ_LINES - 1) + '\n');
  assert.match(readAdvice({ file_path: big }), new RegExp(`${READ_LINES + 1} lines whole[\\s\\S]*offset and limit`));
  assert.equal(readAdvice({ file_path: small }), '', 'a file at the threshold is read whole');
  for (const extra of [{ limit: 40 }, { offset: 10 }, { pages: '1-2' }]) assert.equal(readAdvice({ file_path: big, ...extra }), '', JSON.stringify(extra));
  fs.writeFileSync(path.join(d, 'big.png'), lines(READ_LINES + 1));
  assert.equal(readAdvice({ file_path: path.join(d, 'big.png') }), '', 'an image is not lines');
  assert.equal(readAdvice({ file_path: path.join(d, 'none') }), '', 'a missing file says nothing');
  fs.writeFileSync(path.join(d, 'blob.bin'), Buffer.concat([Buffer.from(lines(READ_LINES + 1)), Buffer.from([0])]));
  assert.equal(readAdvice({ file_path: path.join(d, 'blob.bin') }), '', 'a file with a NUL is not lines');
  assert.equal(readAdvice({ file_path: d }), '', 'a folder is not read');
  spawnSync('mkfifo', [path.join(d, 'pipe')]);
  assert.equal(readAdvice({ file_path: path.join(d, 'pipe') }), '', 'a pipe is never opened');
  fs.writeFileSync(path.join(d, 'huge.log'), lines(300000));
  assert.equal(readAdvice({ file_path: path.join(d, 'huge.log') }), '', 'past 2 MB: not read by the hook');
  const sid = `read-${process.pid}-${Date.now()}`;
  const first = JSON.parse(run('edit', { session_id: sid, cwd: TOOLKIT, tool_name: 'Read', tool_use_id: 'r1', tool_input: { file_path: big } }).stdout).hookSpecificOutput;
  assert.match(first.additionalContext, /offset and limit/);
  assert.equal(first.permissionDecision, undefined, 'never refused');
  assert.doesNotMatch(run('edit', { session_id: sid, cwd: TOOLKIT, tool_name: 'Read', tool_use_id: 'r2', tool_input: { file_path: big } }).stdout, /offset and limit/, 'said once a session');
  fs.rmSync(path.join(os.tmpdir(), `toolkit-economy-read-${sid}`), { force: true });
});

test('mcp names map tool prefixes to display names, and mcp-off merges them into the project\'s disabledMcpServers', () => {
  const names = mcpNames('Checking MCP server health…\n\nclaude.ai Claude Docs: https://api - ✔ Connected\nplugin:vercel:vercel: https://v (HTTP) - ! Needs authentication\nfigma-console: npx -y f - - Not checked\n');
  assert.deepEqual([...names], [['claude_ai_Claude_Docs', 'claude.ai Claude Docs'], ['plugin_vercel_vercel', 'plugin:vercel:vercel'], ['figma-console', 'figma-console']]);
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'economy-mcpoff-'));
  const file = path.join(d, '.claude.json');
  fs.writeFileSync(file, JSON.stringify({ numStartups: 3, projects: { '/p': { allowedTools: ['x'], disabledMcpServers: ['a'] }, '/q': {} } }));
  assert.deepEqual(mcpOff('/p', ['a', 'claude.ai Claude Docs'], file), ['a', 'claude.ai Claude Docs']);
  const j = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.deepEqual(j, { numStartups: 3, projects: { '/p': { allowedTools: ['x'], disabledMcpServers: ['a', 'claude.ai Claude Docs'] }, '/q': {} } }, 'nothing else changed');
  assert.deepEqual(mcpOff('/new', ['b'], file), ['b'], 'a project with no entry gets one');
  fs.chmodSync(file, 0o600);
  const link = path.join(d, 'link.json'); fs.symlinkSync(file, link);
  mcpOff('/p', ['z'], link);
  assert.ok(fs.lstatSync(link).isSymbolicLink(), 'a linked config stays linked');
  assert.equal(fs.statSync(file).mode & 0o777, 0o600, 'its mode kept');
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')).projects['/p'].disabledMcpServers, ['a', 'claude.ai Claude Docs', 'z']);
  const r = spawnSync('node', [path.join(HERE, 'economy.mjs'), 'mcp-off', '/q', 'c'], { encoding: 'utf8', env: { ...process.env, CLAUDE_CONFIG_DIR: d } });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')).projects['/q'].disabledMcpServers, ['c'], 'the command writes $CLAUDE_CONFIG_DIR/.claude.json');
  assert.equal(spawnSync('node', [path.join(HERE, 'economy.mjs'), 'mcp-off', '/q'], { env: { ...process.env, CLAUDE_CONFIG_DIR: d } }).status, 2, 'no server named: refused');
});

test("the start names the MCP servers this project's last sessions offered and never called", () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'economy-mcp-'));
  const offer = { type: 'attachment', attachment: { type: 'deferred_tools_delta', addedNames: ['mcp__figma-console__figma_execute', 'mcp__easel__chart', 'mcp__claude_ai_Docs__read'] } };
  const call = (name) => ({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 'toolu_1', name, input: {} }] } });
  const put = (name, rows, age) => { const f = path.join(d, name); fs.writeFileSync(f, rows.map((r) => JSON.stringify(r)).join('\n') + '\n'); const s = (Date.now() - age * 1000) / 1000; fs.utimesSync(f, s, s); return f; };
  for (let i = 0; i < 9; i++) put(`old${i}.jsonl`, [offer], 100 + i);
  put('used.jsonl', [offer, call('mcp__figma-console__figma_execute'), { type: 'user', message: { content: 'is mcp__quoted__tool configured?' } }], 50);
  fs.mkdirSync(path.join(d, 'old3', 'subagents'), { recursive: true });
  fs.writeFileSync(path.join(d, 'old3', 'subagents', 'agent-x.jsonl'), JSON.stringify(call('mcp__claude_ai_Docs__read')) + '\n');
  const now = put('now.jsonl', [], 0);
  const line = idleMcp(now);
  assert.match(line, /easel/);
  assert.doesNotMatch(line, /figma-console|claude_ai_Docs/, 'a server a session or its agent called is in use');
  assert.doesNotMatch(line, /quoted/, 'a name quoted in text is not offered');
  const unreadable = path.join(d, 'old3', 'subagents', 'agent-y.jsonl');
  fs.writeFileSync(unreadable, '{}\n'); fs.chmodSync(unreadable, 0);
  assert.equal(idleMcp(now), '', 'a transcript grep could not read: the calls are unknown, so nothing is called idle');
  fs.rmSync(unreadable);
  assert.match(line, /last 10 sessions[\s\S]*easel: not in `claude mcp list`[\s\S]*change nothing/, 'a server the list does not name is said, never switched off');
  const named = idleMcp(now, mcpNames('Checking MCP server health…\n\nclaude.ai Docs: https://x - ✔ Connected\neasel: npx easel - ✔ Connected\n'));
  assert.match(named, /yes\/no[\s\S]*switch off easel for this project[\s\S]*mcp-off '<project root>' 'easel'/, 'a listed server is offered by its display name');
  assert.doesNotMatch(named, /not in `claude mcp list`/);
  // the start never waits: it reads yesterday's line, and a stale or missing one is recomputed in the background
  const cache = path.join(d, 'cache', 'mcp-idle-x');
  let refreshed = 0;
  assert.equal(idleMcpLine(cache, () => refreshed++), '');
  assert.equal(refreshed, 1, 'missing: refreshed');
  assert.equal(spawnSync('node', [path.join(HERE, 'economy.mjs'), 'idle-mcp', now, cache]).status, 0);
  assert.match(idleMcpLine(cache, () => refreshed++), /easel/);
  assert.equal(refreshed, 1, 'fresh: read, not refreshed');
  const old = (Date.now() - 2 * 24 * 3600 * 1000) / 1000;
  fs.utimesSync(cache, old, old);
  assert.match(idleMcpLine(cache, () => refreshed++), /easel/, 'stale: still said');
  assert.equal(refreshed, 2, 'stale: refreshed');
  fs.rmSync(path.join(d, 'old8.jsonl'));
  assert.equal(idleMcp(now), '', 'fewer than ten earlier sessions: too little to judge');
});

test("check.sh budgets the user's always-loaded CLAUDE.md at 1,500 words, when it exists", () => {
  const sh = fs.readFileSync(path.join(TOOLKIT, 'standards/tests/check.sh'), 'utf8');
  const block = sh.slice(sh.indexOf('# ─── CLAUDE.md stays a pointer file'), sh.indexOf('# ─── commands a doc tells you to run'));
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'economy-home-'));
  const sweep = (words) => {
    if (words !== null) { fs.mkdirSync(path.join(home, '.claude'), { recursive: true }); fs.writeFileSync(path.join(home, '.claude', 'CLAUDE.md'), 'word '.repeat(words)); }
    return spawnSync('bash', ['-c', `warn() { echo "warn   $*"; }\n${block}`], { cwd: home, encoding: 'utf8', env: { ...process.env, HOME: home } }).stdout;
  };
  assert.equal(sweep(null), '', 'no file: nothing');
  assert.equal(sweep(1500), '');
  assert.match(sweep(1501), /\[CL\] ~\/\.claude\/CLAUDE\.md is 1501 words, over its 1500 budget/);
});

test('a start from /clear knows its own predecessor in the same process: its plan is taken up, its tasks report here', () => {
  const state = fs.mkdtempSync(path.join(os.tmpdir(), 'economy-proc-'));
  // the process's record: none at its first start, then the session it ran before; a repeat start of one id is not its own predecessor
  assert.equal(predecessor({ dir: state, sessionId: 'first', pid: 4242 }), '');
  assert.equal(predecessor({ dir: state, sessionId: 'second', pid: 4242 }), 'first');
  assert.equal(predecessor({ dir: state, sessionId: 'second', pid: 4242 }), '');
  assert.equal(predecessor({ dir: state, sessionId: 'other', pid: 5151 }), '', 'another process: its own record');
  assert.equal(predecessor({ dir: state, sessionId: 'x', pid: 0 }), '', 'no process found: nothing claimed');
  // the process is the nearest ancestor Claude Code's registry names
  const reg = fs.mkdtempSync(path.join(os.tmpdir(), 'economy-reg-'));
  assert.equal(claudePid(reg, process.pid), 0, 'no registry record: none');
  fs.writeFileSync(path.join(reg, `${process.pid}.json`), '{}');
  assert.equal(claudePid(reg, process.pid), process.pid);
  const next = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'economy-next-')), 'new.jsonl');
  // through the hook: a startup records the process, a /clear's start marks the predecessor's plan as its own
  const env = { TOOLKIT_STATE_DIR: state, TOOLKIT_SESSIONS_DIR: reg };
  fs.writeFileSync(path.join(state, 'toolkit-plan-p1.md'), '# P1 plan\n\nStatus: open\n');
  run('start', { session_id: 'p1', transcript_path: next, cwd: TOOLKIT, source: 'startup' }, env);
  const out = run('start', { session_id: 'p2', transcript_path: next, cwd: TOOLKIT, source: 'clear' }, env).stdout;
  assert.match(out, /toolkit-plan-p1\.md \(this session's own, from before its \/clear in this process: take it up\)/);
  run('start', { session_id: 'p3', transcript_path: next, cwd: TOOLKIT, source: 'startup' }, env);
  assert.doesNotMatch(run('start', { session_id: 'p4', transcript_path: next, cwd: TOOLKIT, source: 'startup' }, env).stdout, /this session's own/, 'a plain start claims nothing');
  // an eval copy's start (a claude -p child) never overwrites its parent process's record
  const rec = path.join(state, `toolkit-proc-${process.pid}.json`), before = fs.readFileSync(rec, 'utf8');
  run('start', { session_id: 'evalchild', transcript_path: next, cwd: TOOLKIT, source: 'startup' }, { ...env, TOOLKIT_EVAL_COPY: '1' });
  assert.equal(fs.readFileSync(rec, 'utf8'), before, 'an eval copy records nothing');
});

test('a full context compacts and carries on: the summary keeps the work in flight, the start after it resumes', () => {
  const said = compactInstructions({ plan: '/s/toolkit-plan-x.md' });
  for (const kept of [/very next step/, /toolkit-plan-x\.md/, /worktree and branch[\s\S]*landed, landing \(its task id\)/, /background task and agent still running, its id/, /not yet committed/, /Open: items with their blockers/, /rulings and requests[\s\S]*in their words/, /not done twice/]) assert.match(said, kept);
  // (98104b9d: no size asked, 24,000 tokens each time)
  assert.match(said, /under \d+ characters, every section counted/, 'the summary has a size');
  assert.match(said, /quote only those the plan does not hold yet/, 'and repeats nothing the plan holds');
  assert.ok(said.length < 10000, "under PreCompact's 10,000 characters");
  // through the hook: PreCompact prints it for any folder; SessionStart with source compact says to carry on
  const state = fs.mkdtempSync(path.join(os.tmpdir(), 'economy-compact-'));
  const pre = run('precompact', { session_id: 'cx', cwd: TOOLKIT, trigger: 'auto' }, { TOOLKIT_STATE_DIR: state });
  assert.equal(pre.status, 0);
  assert.match(pre.stdout, new RegExp(`toolkit-plan-cx\\.md[\\s\\S]*not done twice`));
  assert.equal(run('precompact', { session_id: 'cx', cwd: os.tmpdir(), trigger: 'auto' }, { TOOLKIT_STATE_DIR: state }).stdout, '', 'outside the toolkit and its projects: Claude Code\'s own summary');
  assert.equal(run('precompact', { session_id: 'cx', cwd: TOOLKIT, trigger: 'auto' }, { TOOLKIT_STATE_DIR: state, TOOLKIT_EVAL_COPY: '1' }).stdout, '', 'an eval copy: none');
  const start = run('start', { session_id: 'cx', transcript_path: path.join(state, 'cx.jsonl'), cwd: TOOLKIT, source: 'compact' }, { TOOLKIT_STATE_DIR: state }).stdout;
  assert.match(start, /compacted just now[\s\S]*carry on with the step in flight[\s\S]*never start it again/);
  assert.match(start, /unless the person's last message asks for something else/, 'a /compact typed before other work is not overruled');
  assert.doesNotMatch(compactResume({ plan: path.join(state, 'none.md') }), /none\.md/, 'a plan that does not exist is not named');
  fs.writeFileSync(path.join(state, 'p.md'), '# P\n');
  assert.match(compactResume({ plan: path.join(state, 'p.md') }), /p\.md\), its head down to "# Log" alone, Rulings and Lessons first, then git status/, 'the saved rulings are read first');
  assert.doesNotMatch(run('start', { session_id: 'cy', transcript_path: path.join(state, 'cy.jsonl'), cwd: TOOLKIT, source: 'startup' }, { TOOLKIT_STATE_DIR: state }).stdout, /compacted just now/, 'a plain start says nothing of it');
});

test('near a compaction, the session saves its rulings and prunes its plan first, once a cycle', async () => {
  const { headLines, HEAD_LINES } = await import('./stages.mjs');
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'economy-save-'));
  const at = (tokens) => { const f = path.join(d, `t${tokens}.jsonl`); fs.writeFileSync(f, JSON.stringify({ type: 'assistant', message: { usage: { input_tokens: 2, cache_read_input_tokens: tokens - 2 } } }) + '\n'); return f; };
  const plan = path.join(d, 'plan.md'), mark = path.join(d, 'mark'), ask = (t, p = plan) => saveAsk({ transcript: at(t), plan: p, mark, head: headLines, headBudget: HEAD_LINES });
  fs.writeFileSync(plan, `# P\n${lines(PLAN_LINES)}`);
  assert.equal(ask(SAVE_AT - 1), '', 'below SAVE_AT: nothing');
  const said = ask(SAVE_AT);
  for (const kept of [/310k of the 350k/, /plan \(.*plan\.md\)/, /every ruling the person gave[\s\S]*"## Rulings"[\s\S]*"## Lessons"/, /below its "# Log" heading/, /rulings in force and open items with their blockers stay/, new RegExp(`\\d+ head lines and ${PLAN_LINES + 1} non-blank lines in all: a head over its ${HEAD_LINES}, a whole over its ${PLAN_LINES}`)]) assert.match(said, kept);
  assert.ok(!fs.existsSync(mark), 'the caller marks it, once printed');
  fs.writeFileSync(mark, 'asked\n');
  assert.equal(ask(SAVE_AT + 9000), '', 'asked once a cycle');
  fs.rmSync(mark);
  fs.writeFileSync(plan, `# P\n${lines(10)}\n# Log\n${lines(100)}\n`);
  assert.match(ask(SAVE_AT), /10 head lines and 112 non-blank lines in all \(at most/, 'a prune below # Log shortens the head, the whole is told too');
  // a head within its lines may still be long: a line of 8,000 characters is one line
  fs.writeFileSync(plan, `# P\n- ${'word '.repeat(4000)}\n# Log\n${'x'.repeat(9000)}\n`);
  { const { headText } = await import('./stages.mjs');
    assert.match(saveAsk({ transcript: at(SAVE_AT), plan, mark, head: headLines, headBudget: HEAD_LINES, headOf: headText }), /a head of 20\d\d\d characters, over its \d+/, 'the head is held to a size, its log is not'); }
  assert.match(ask(SAVE_AT, path.join(d, 'none.md')), /plan \(.*none\.md\)[\s\S]*not written yet/, 'a plan not yet written is still named');
  // a compaction since the last request: no usage known yet, nothing asked
  const after = at(SAVE_AT); fs.appendFileSync(after, JSON.stringify({ type: 'system', subtype: 'compact_boundary' }) + '\n');
  assert.equal(saveAsk({ transcript: after, plan, mark }), '');
  // through the hooks
  const state = fs.mkdtempSync(path.join(os.tmpdir(), 'economy-save-state-'));
  const sid = `save-${process.pid}`, tmark = path.join(os.tmpdir(), `toolkit-compact-save-${sid}`), env = { TOOLKIT_STATE_DIR: state, TOOLKIT_RULES: 'off' };
  const call = (tool, extra = {}) => run('edit', { session_id: sid, transcript_path: at(SAVE_AT), cwd: TOOLKIT, tool_name: tool, tool_input: tool === 'Bash' ? { command: 'ls' } : { file_path: '/x', pattern: 'x' }, ...extra }, env).stdout;
  const stop = (extra = {}) => run('stop', { session_id: sid, transcript_path: at(SAVE_AT), cwd: TOOLKIT, ...extra }, { ...env, TOOLKIT_VALIDATE: 'off' }).stdout;
  fs.rmSync(tmark, { force: true });
  assert.doesNotMatch(call('Bash', { agent_id: 'a1' }), /## Rulings/, "an agent's call: the main session saves");
  assert.ok(!fs.existsSync(tmark), "and an agent's call marks nothing");
  assert.match(call('Bash'), /additionalContext[\s\S]*## Rulings/, 'a Bash call of the main session: advice');
  assert.ok(fs.existsSync(tmark), 'marked once printed');
  assert.doesNotMatch(call('Bash'), /## Rulings/, 'then not again');
  assert.doesNotMatch(stop(), /## Rulings/, 'nor at the stop');
  run('start', { session_id: sid, transcript_path: path.join(state, 'x.jsonl'), cwd: TOOLKIT, source: 'compact' }, env);
  assert.ok(!fs.existsSync(tmark), 'the start after a compaction clears the mark');
  assert.match(call('Read'), /additionalContext[\s\S]*## Rulings/, 'a Read call asks it too');
  fs.rmSync(tmark, { force: true });
  assert.match(stop({ stop_hook_active: true }), /"decision":"block"[\s\S]*## Rulings/, "a stop after another gate's block still asks");
  fs.rmSync(tmark, { force: true });
  assert.match(stop(), /"decision":"block"[\s\S]*## Rulings/, 'a plain stop blocks on it');
  assert.doesNotMatch(run('edit', { transcript_path: at(SAVE_AT), cwd: TOOLKIT, tool_name: 'Bash', tool_input: { command: 'ls' } }, env).stdout, /## Rulings/, 'no session id: nothing, no shared mark');
  fs.rmSync(tmark, { force: true });
});
