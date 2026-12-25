import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { predates } from '../shared/gate-base.mjs';
import { principleList } from './moves.mjs';
// the hooks' shared-state sync (state.mjs) never runs from a test: it would reach this machine's repo
process.env.TOOLKIT_STATE_SYNC = 'off';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TOOLKIT = path.resolve(HERE, '../..');
process.env.TOOLKIT_STATE_DIR = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-hooks-state-'))); // never the real plans
process.env.TOOLKIT_PLANS_DIR = path.join(process.env.TOOLKIT_STATE_DIR, 'plans'); // nor the shared plans folder
process.on('exit', () => fs.rmSync(process.env.TOOLKIT_STATE_DIR, { recursive: true, force: true }));
const run = (mode, payload) => spawnSync('node', [path.join(HERE, 'hooks.mjs'), mode], { input: JSON.stringify(payload), encoding: 'utf8' });

test('prompt hands over what stop kept, once, as context the user does not see', () => {
  const session_id = `test-${process.pid}-${Date.now()}`;
  const pending = path.join(process.env.TOOLKIT_STATE_DIR, `toolkit-pending-${session_id}`);
  fs.writeFileSync(pending, 'toolkit: 1 uncommitted: a.md\ntoolkit: 1 uncommitted: a.md\n');
  const out = JSON.parse(run('prompt', { session_id }).stdout);
  assert.equal(out.hookSpecificOutput.hookEventName, 'UserPromptSubmit');
  assert.match(out.hookSpecificOutput.additionalContext, /toolkit: 1 uncommitted: a\.md\n\n/);
  assert.equal(out.decision, undefined);
  assert.equal(fs.existsSync(pending), false);
  assert.equal(run('prompt', { session_id }).stdout, '');
  // many items alone stay under Claude Code's 10,000 characters a hook string: whole lines, the newest kept, the rest counted
  fs.writeFileSync(pending, Array.from({ length: 500 }, (_, i) => `toolkit: 1 uncommitted: item-${i}-${'q'.repeat(40)}.md`).join('\n') + '\n');
  const many = JSON.parse(run('prompt', { session_id }).stdout).hookSpecificOutput.additionalContext;
  assert.ok(many.length <= 9000 + 400, `${many.length}: within OPEN_ITEMS_CHARS and its frame`);
  assert.match(many, /item-499-q+\.md\n… \d+ older item\(s\) not shown, held for the next prompt; bin\/closing lists them all\.\n\nClose each/);
  assert.doesNotMatch(many, /item-0-/);
  // those held go with the next prompt, an item found again at its newest place
  fs.appendFileSync(pending, 'toolkit: 1 uncommitted: item-0-' + 'q'.repeat(40) + '.md\n');
  const next = JSON.parse(run('prompt', { session_id }).stdout).hookSpecificOutput.additionalContext;
  assert.match(next, /item-\d+-q+\.md\n[\s\S]*item-0-q+\.md\n… /);
  assert.doesNotMatch(next, /item-499-/);
  while (fs.existsSync(pending)) run('prompt', { session_id });
  // an item longer than the items' whole room is cut short and goes, never holding the queue behind it
  fs.writeFileSync(pending, `toolkit: huge ${'h'.repeat(12000)}\ntoolkit: 1 uncommitted: after.md\n`);
  const huge = JSON.parse(run('prompt', { session_id }).stdout).hookSpecificOutput.additionalContext;
  assert.match(huge, /after\.md\n… 1 older item/);
  const cutShort = JSON.parse(run('prompt', { session_id }).stdout).hookSpecificOutput.additionalContext;
  assert.match(cutShort, /toolkit: huge h+…\n\nClose each/);
  assert.ok(cutShort.length <= 9000 + 400, `${cutShort.length}: within OPEN_ITEMS_CHARS and its frame`);
  assert.equal(fs.existsSync(pending), false);
});

test('a start sweeps the brief, save and progress marks of sessions untouched for a fortnight', () => {
  const old = Array.from(['plan-brief', 'compact-save', 'progress'], (k) => path.join(os.tmpdir(), `toolkit-${k}-test-${process.pid}-old`));
  const young = path.join(os.tmpdir(), `toolkit-plan-brief-test-${process.pid}-young`);
  try {
    for (const f of [...old, young]) fs.writeFileSync(f, 'x\n');
    for (const f of old) fs.utimesSync(f, new Date(Date.now() - 15 * 864e5), new Date(Date.now() - 15 * 864e5));
    run('start', { session_id: `test-${process.pid}-sweep`, cwd: os.tmpdir() });
    for (const f of old) assert.equal(fs.existsSync(f), false, f);
    assert.equal(fs.existsSync(young), true);
  } finally { for (const f of [...old, young]) fs.rmSync(f, { force: true }); }
});

test("every prompt of a session whose plan is open carries the Aim's method lines and the Rulings, capped; a done plan, a machine notice and a folder outside the toolkit none", async () => {
  const { PROMPT_PLAN_CHARS } = await import('./gates.mjs');
  const session_id = `test-${process.pid}-${Date.now()}-brief`;
  const plan = path.join(process.env.TOOLKIT_STATE_DIR, `toolkit-plan-${session_id}.md`);
  const pending = path.join(process.env.TOOLKIT_STATE_DIR, `toolkit-pending-${session_id}`);
  const call = (mode, prompt, extra = {}, env = {}) => spawnSync('node', [path.join(HERE, 'hooks.mjs'), mode], { input: JSON.stringify({ session_id, cwd: TOOLKIT, prompt, ...extra }), encoding: 'utf8', env: { ...process.env, ...env } });
  const said_ = (mode) => (prompt, extra, env) => JSON.parse(call(mode, prompt, extra, env).stdout || '{}').hookSpecificOutput?.additionalContext || '';
  const go = said_('brief'), list = said_('prompt'); // the brief's entry and the closing pass's, each its own hook string
  const fresh = () => run('start', { session_id, cwd: os.tmpdir(), source: 'compact' }); // a new context: the brief goes whole again
  const body = ['# A plan', '', '## Aim', 'The end state in the world.', 'success: the table reads 95%.', 'Success is prose, not a line of method.', '- **method** (the person): research, then brainstorm.', '+ execution: one cause per front, merged at once.', '1. exits: a named gap only.', 'Other prose about the aim.', '### Method', 'tick: each piece answers it.', '### Notes', 'a note under a later sub-heading.', '```', '## Rulings', '- fenced, never a ruling.', '```', '', '## Goal', 'method: not the Aim\'s.', '', '## Rulings-free notes', '- not the Rulings.', '',
    '## Rulings (the person\'s)', '- 2026-12-18 15:55: "more automated cadence" → bin/train.', '  its enforcer: the sweep.', '- 2026-12-18 11:55: one execution strategy,', 'wrapped at the margin, used unchanged.', '- an undated ruling.', '| 2026-12-17 | a table ruling |', '- see the 2026-12-30 entry, undated itself, and longer than any gap a dated ruling leaves: ' + 'w'.repeat(100), '', '## Lessons', '- not handed over.', '', '# Log', '## Rulings, older', '- an old one.'];
  try {
    fs.writeFileSync(plan, body.join('\n') + '\n');
    fresh();
    const said = go('make the cadence automated');
    assert.match(said, /^Before answering, check the ask against these; name the ruling or Aim line it falls under, or say it is new\.\n/);
    for (const l of ['success: the table reads 95%.', '- **method** (the person): research, then brainstorm.', '+ execution: one cause per front, merged at once.', '1. exits: a named gap only.', '### Method', 'tick: each piece answers it.', '- 2026-12-18 15:55: "more automated cadence" → bin/train.', '  its enforcer: the sweep.', '- 2026-12-18 11:55: one execution strategy,', 'wrapped at the margin, used unchanged.', '- an undated ruling.', '| 2026-12-17 | a table ruling |', '- see the 2026-12-30 entry, undated itself, and longer than any gap a dated ruling leaves: ' + 'w'.repeat(100)])
      assert.ok(said.includes(l + '\n'), l);
    for (const l of ['The end state in the world.', 'Success is prose', 'Other prose about the aim.', '### Notes', 'a note under a later sub-heading', 'fenced, never a ruling', "method: not the Aim's.", 'not the Rulings.', 'not handed over.', 'an old one.', 'not shown']) assert.ok(!said.includes(l), l);
    assert.ok(said.includes(plan), 'names the plan');
    // handed over whole once a context: unchanged, the next ask (a scheduled sweep's too) gets one line pointing back at it
    const again = go('Sweep: read bin/status and carry on');
    assert.match(again, /^Before answering, check the ask against these; .*handed over earlier in this context, unchanged since/);
    assert.equal(again.split('\n').filter(Boolean).length, 1);
    // a second start begins a new context: whole again
    fresh();
    assert.equal(go('carry on'), said);
    // a machine notice is a result, not an ask; a person's prompt opening "Caveat:" is an ask
    for (const n of ['<task-notification>\n<task-id>a1</task-id>\n</task-notification>', '<teammate-message from="x">done</teammate-message>', '<local-command-stdout>ok</local-command-stdout>']) assert.equal(go(n), '', n);
    assert.match(go('Caveat: does this fall under a ruling?'), /^Before answering/);
    // the closing pass's items are their own hook string, each within its own cap under Claude Code's 10,000 a
    // string: the brief is the same with them or without, every ruling it has room for arrives, and their coming and
    // going never sends it again (review of 353e9821)
    const items = Array.from({ length: 300 }, (_, i) => `toolkit: 1 uncommitted: file-${i}-${'z'.repeat(40)}.md`);
    const many = Array.from({ length: 400 }, (_, i) => `- 2026-12-01 ${String(Math.floor(i / 60)).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}, ruling ${i}: ${'x'.repeat(60)}`);
    fs.writeFileSync(plan, body.join('\n').replace('## Lessons', many.join('\n') + '\n\n## Lessons') + '\n');
    fresh();
    const alone = go('carry on');
    fresh();
    fs.writeFileSync(pending, items.join('\n') + '\n');
    assert.equal(go('carry on'), alone);
    assert.ok(alone.length <= PROMPT_PLAN_CHARS && alone.length > PROMPT_PLAN_CHARS - 200, `${alone.length}: the brief has its whole room`);
    const open = list('carry on');
    assert.match(open, /^The closing pass[\s\S]*file-299-[\s\S]*held for the next prompt/);
    assert.doesNotMatch(open, /Before answering/);
    assert.ok(open.length < 10000, `${open.length}`);
    assert.match(go('carry on'), /^Before answering, check the ask against these; .*handed over earlier in this context/);
    while (fs.existsSync(pending)) list('carry on');
    // capped alone: the Aim first, then the newest rulings, each whole; the oldest go (a short one may fill what is left), and what went is named
    fresh();
    fs.writeFileSync(plan, body.join('\n').replace('## Lessons', many.join('\n') + '\n\n## Lessons') + '\n');
    const capped = go('carry on');
    assert.ok(capped.length <= PROMPT_PLAN_CHARS, `${capped.length}`);
    assert.match(capped, /execution: one cause per front/);
    assert.match(capped, /"more automated cadence"/);
    assert.match(capped, /ruling 399: x+\n/);
    assert.doesNotMatch(capped, /ruling 0: |undated itself/); // a date later in the line is no stamp: it sorts oldest
    assert.match(capped, /\| 2026-12-17 \| a table ruling \|\n/); // a table row is its own ruling, never the line above's
    assert.match(capped, /\n… not shown: \d+ of the rulings that did not fit; read them in .*toolkit-plan-/);
    // a line longer than the cap is left out, never everything after it, and the note says it was an Aim line
    fs.writeFileSync(plan, body.join('\n').replace('1. exits: a named gap only.', `exits: ${'y'.repeat(PROMPT_PLAN_CHARS)}`) + '\n');
    const long = go('carry on');
    assert.doesNotMatch(long, /yyyy/);
    assert.match(long, /wrapped at the margin, used unchanged/);
    assert.match(long, /… not shown: 1 of the Aim's method lines;/);
    // an unreadable plan is advice lost, never an error, and the closing pass's items go by their own entry
    fs.rmSync(plan); fs.mkdirSync(plan);
    fs.writeFileSync(pending, 'toolkit: 1 uncommitted: b.md\n');
    const unread = call('brief', 'carry on');
    assert.equal(unread.status, 0); assert.equal(unread.stdout, '');
    assert.match(list('carry on'), /^The closing pass[\s\S]*b\.md/);
    fs.rmSync(plan, { recursive: true });
    // an agent, an eval copy, the gates off, a folder outside the toolkit, a done plan, a plan with neither, no plan: nothing
    fs.writeFileSync(plan, body.join('\n') + '\n# changed\n');
    assert.equal(go('carry on', { agent_id: 'a1' }), '');
    assert.equal(go('carry on', {}, { TOOLKIT_EVAL_COPY: '1' }), '');
    assert.equal(go('carry on', {}, { TOOLKIT_GATES: 'off' }), '');
    assert.equal(go('carry on', { cwd: os.tmpdir() }), '');
    fs.writeFileSync(plan, '# A plan\n\n## Aim\nThe end state.\n');
    assert.equal(go('carry on'), '');
    fs.writeFileSync(plan, body.join('\n') + '\nStatus: done\n');
    assert.equal(go('carry on'), '');
    fs.rmSync(plan, { force: true });
    assert.equal(go('carry on'), '');
  } finally {
    for (const f of [plan, pending, path.join(os.tmpdir(), `toolkit-plan-brief-${session_id}`)]) fs.rmSync(f, { recursive: true, force: true });
  }
});

test('the first change in an area is refused once, its rules handed over, until a section of the area\'s standard was opened', () => {
  const session_id = `test-${process.pid}-${Date.now()}`;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rules-read-'));
  const transcript_path = path.join(dir, 't.jsonl');
  const payload = { session_id, cwd: TOOLKIT, transcript_path, tool_name: 'Edit', tool_input: { file_path: path.join(TOOLKIT, 'standards/code-standard.md') } };
  // the plan gate measures size; this test is about the rule list, so it is off here (test-gates.mjs has it)
  const quiet = (m, pl) => spawnSync('node', [path.join(HERE, 'hooks.mjs'), m], { input: JSON.stringify(pl), encoding: 'utf8', env: { ...process.env, TOOLKIT_GATES: 'off' } });
  const reads = (...files) => fs.writeFileSync(transcript_path, files.map((f) => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', id: f, name: 'Read', input: { file_path: path.join(TOOLKIT, f), offset: 20, limit: 40 } }] } })).join('\n') + '\n');
  const refusals = path.join(process.env.TOOLKIT_STATE_DIR, 'toolkit-read-refusals.jsonl');
  const before = fs.existsSync(refusals) ? fs.readFileSync(refusals, 'utf8').split('\n').filter(Boolean).length : 0;
  // a read of the wrong file (another standard, the standard's history) does not count
  reads('standards/code-standard.md', 'standards/changelog/toolkit-standard.md');
  const refused = JSON.parse(quiet('edit', payload).stdout).hookSpecificOutput;
  assert.equal(refused.permissionDecision, 'deny');
  assert.match(refused.permissionDecisionReason, /^Open the section of the standard[\s\S]*standards\/toolkit-standard\.md — Part C:\n  [A-F] · /);
  // recorded where its count is read
  const rows = fs.readFileSync(refusals, 'utf8').split('\n').filter(Boolean).slice(before).map((l) => JSON.parse(l));
  assert.deepEqual(rows.map((r) => [r.session, r.agent, r.kind, r.need]), [[session_id, 'main', 'standard', 'toolkit-standard.md']]);
  // refused once: the retry goes through, the list already handed over
  assert.equal(quiet('edit', payload).stdout, '');
  fs.rmSync(path.join(os.tmpdir(), `toolkit-rules-${session_id}`), { force: true });
  // a section opened (a Read of part of it): the first change goes through with its rules beside it, once
  reads('standards/toolkit-standard.md');
  const first = JSON.parse(quiet('edit', payload).stdout).hookSpecificOutput;
  assert.equal(first.permissionDecision, undefined);
  assert.match(first.additionalContext, /^First change in this area/);
  assert.equal(quiet('edit', payload).stdout, '');
  fs.rmSync(path.join(os.tmpdir(), `toolkit-rules-${session_id}`), { force: true });
  // (report 6ca5fe7a) a transcript that cannot be read, a folder here: said as not judged, never as a section not opened
  const unjudged = JSON.parse(quiet('edit', { ...payload, transcript_path: dir }).stdout).hookSpecificOutput;
  assert.equal(unjudged.permissionDecision, undefined);
  assert.match(unjudged.additionalContext, /could not be read, so whether this change's standards and pages were opened is not judged: EISDIR/);
  fs.rmSync(path.join(os.tmpdir(), `toolkit-rules-${session_id}`), { force: true });
  fs.rmSync(dir, { recursive: true, force: true });
});

test("a subagent's first change in an area is judged by its own transcript, never the session's", () => {
  const session_id = `test-${process.pid}-${Date.now()}-sub`;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rules-sub-'));
  const transcript_path = path.join(dir, `${session_id}.jsonl`);
  const subs = path.join(dir, session_id, 'subagents');
  fs.mkdirSync(subs, { recursive: true });
  const read = (f) => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 'r1', name: 'Read', input: { file_path: path.join(TOOLKIT, f) } }] } }) + '\n';
  const go = (agent_id) => JSON.parse(spawnSync('node', [path.join(HERE, 'hooks.mjs'), 'edit'], { input: JSON.stringify({ session_id, ...(agent_id && { agent_id }), cwd: TOOLKIT, transcript_path, tool_name: 'Edit', tool_input: { file_path: path.join(TOOLKIT, 'skills/humanizer/SKILL.md') } }), encoding: 'utf8', env: { ...process.env, TOOLKIT_GATES: 'off' } }).stdout || '{}').hookSpecificOutput || {};
  // the session read both standards; its subagent, whose own transcript holds no read, is still refused
  fs.writeFileSync(transcript_path, read('standards/toolkit-standard.md') + read('standards/skill-standard.md'));
  fs.writeFileSync(path.join(subs, 'agent-a1.jsonl'), '');
  assert.equal(go('').permissionDecision, undefined, 'the session read them');
  const sub = go('a1');
  assert.equal(sub.permissionDecision, 'deny');
  assert.match(sub.permissionDecisionReason, /skill-standard\.md — Part A/);
  // another subagent that read them in its own transcript goes through
  fs.writeFileSync(path.join(subs, 'agent-a2.jsonl'), read('standards/skill-standard.md'));
  assert.notEqual(go('a2').permissionDecision, 'deny');
  fs.rmSync(path.join(os.tmpdir(), `toolkit-rules-${session_id}`), { force: true });
  fs.rmSync(dir, { recursive: true, force: true });
});

test('a toolkit interface file is refused once until a design fundamentals page was opened', () => {
  const session_id = `test-${process.pid}-${Date.now()}-ui`;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rules-ui-'));
  const transcript_path = path.join(dir, 't.jsonl');
  const read = (f) => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', id: f, name: 'Read', input: { file_path: path.join(TOOLKIT, f) } }] } }) + '\n';
  const go = () => JSON.parse(spawnSync('node', [path.join(HERE, 'hooks.mjs'), 'edit'], { input: JSON.stringify({ session_id, cwd: TOOLKIT, transcript_path, tool_name: 'Edit', tool_input: { file_path: path.join(TOOLKIT, 'plugins/_shared/ui-base.css') } }), encoding: 'utf8', env: { ...process.env, TOOLKIT_GATES: 'off' } }).stdout || '{}').hookSpecificOutput || {};
  const stds = read('standards/toolkit-standard.md') + read('standards/skill-standard.md') + read('standards/design-standard.md');
  fs.writeFileSync(transcript_path, stds + read('knowledge/code/tokens.md'));
  const refused = go();
  assert.equal(refused.permissionDecision, 'deny');
  assert.match(refused.permissionDecisionReason, /^Open a design fundamentals page[\s\S]*knowledge\/ui\/design\//);
  fs.rmSync(path.join(os.tmpdir(), `toolkit-rules-${session_id}`), { force: true });
  fs.writeFileSync(transcript_path, stds + read('knowledge/ui/design/visual.md'));
  assert.notEqual(go().permissionDecision, 'deny');
  fs.rmSync(path.join(os.tmpdir(), `toolkit-rules-${session_id}`), { force: true });
  fs.rmSync(dir, { recursive: true, force: true });
});

test('the first change to a file resting on Figma or the browser is refused once until its facts store was opened (§D 14)', () => {
  const session_id = `test-${process.pid}-${Date.now()}-facts`;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rules-facts-'));
  const transcript_path = path.join(dir, 't.jsonl');
  const read = (f) => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', id: f, name: 'Read', input: { file_path: path.join(TOOLKIT, f) } }] } }) + '\n';
  const go = (file) => {
    const r = spawnSync('node', [path.join(HERE, 'hooks.mjs'), 'edit'], { input: JSON.stringify({ session_id, cwd: TOOLKIT, transcript_path, tool_name: 'Edit', tool_input: { file_path: path.join(TOOLKIT, file) } }), encoding: 'utf8', env: { ...process.env, TOOLKIT_GATES: 'off' } });
    assert.equal(r.status, 0, r.stderr); // a hook that crashed allows nothing it was meant to judge
    return JSON.parse(r.stdout || '{}').hookSpecificOutput || {};
  };
  const reset = () => fs.rmSync(path.join(os.tmpdir(), `toolkit-rules-${session_id}`), { force: true });
  fs.writeFileSync(transcript_path, read('standards/toolkit-standard.md'));
  const refused = go('tools/component-contract/to-figma.mjs');
  assert.equal(refused.permissionDecision, 'deny');
  assert.match(refused.permissionDecisionReason, /tools\/component-contract\/figma-facts\.json/);
  assert.notEqual(go('tools/component-contract/to-figma.mjs').permissionDecision, 'deny', 'refused once');
  reset();
  // the code side asks for its own store; a file that faces neither asks for none
  const both = go('tools/component-contract/from-code.mjs');
  assert.match(both.permissionDecisionReason || '', /figma-facts\.json[\s\S]*browser-facts\.json|browser-facts\.json[\s\S]*figma-facts\.json/);
  reset();
  fs.writeFileSync(transcript_path, read('standards/toolkit-standard.md') + read('tools/component-contract/figma-facts.json') + read('tools/component-contract/browser-facts.json'));
  assert.notEqual(go('tools/component-contract/from-code.mjs').permissionDecision, 'deny');
  reset();
  fs.writeFileSync(transcript_path, read('standards/toolkit-standard.md'));
  assert.notEqual(go('tools/shared/slug.mjs').permissionDecision, 'deny');
  reset();
  fs.rmSync(dir, { recursive: true, force: true });
});

test('an area whose list a refusal did not show still gets it on the retry (review, 2026-12-13)', () => {
  const session_id = `test-${process.pid}-${Date.now()}-lost`;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rules-lost-'));
  const transcript_path = path.join(dir, 't.jsonl');
  const read = (f) => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', id: f, name: 'Read', input: { file_path: path.join(TOOLKIT, f) } }] } }) + '\n';
  const go = () => JSON.parse(spawnSync('node', [path.join(HERE, 'hooks.mjs'), 'edit'], { input: JSON.stringify({ session_id, cwd: TOOLKIT, transcript_path, tool_name: 'Edit', tool_input: { file_path: path.join(TOOLKIT, 'plugins/_shared/ui-base.css') } }), encoding: 'utf8', env: { ...process.env, TOOLKIT_GATES: 'off' } }).stdout || '{}').hookSpecificOutput || {};
  // the standards opened, the design page not: refused for the page alone, no rule list shown
  fs.writeFileSync(transcript_path, read('standards/skill-standard.md') + read('standards/design-standard.md'));
  const refused = go();
  assert.equal(refused.permissionDecision, 'deny');
  assert.doesNotMatch(refused.permissionDecisionReason, /skill-standard\.md — Part B/);
  const retry = go();
  assert.notEqual(retry.permissionDecision, 'deny');
  assert.match(retry.additionalContext || '', /^First change in this area[\s\S]*skill-standard\.md — Part B/);
  fs.rmSync(path.join(os.tmpdir(), `toolkit-rules-${session_id}`), { force: true });
  fs.rmSync(dir, { recursive: true, force: true });
});

test('a shell call that writes nothing in the toolkit is never refused for a read: probes, scratch files, git restores (review, 2026-12-13)', () => {
  const session_id = `test-${process.pid}-${Date.now()}-probe`;
  const go = (command) => JSON.parse(spawnSync('node', [path.join(HERE, 'hooks.mjs'), 'edit'], { input: JSON.stringify({ session_id, agent_id: 'explore-1', cwd: TOOLKIT, transcript_path: '/nonexistent.jsonl', tool_name: 'Bash', tool_input: { command } }), encoding: 'utf8', env: { ...process.env, TOOLKIT_GATES: 'off' } }).stdout || '{}').hookSpecificOutput || {};
  for (const c of ['node -e "console.log(1)"', 'git diff > /tmp/x.diff', 'git log | tee /tmp/log.txt', "cat > /tmp/p.mjs <<'EOF'\nconsole.log(1)\nEOF", "python3 - <<'EOF'\nprint(1)\nEOF", 'git checkout -- standards/code-standard.md', 'git reset -q HEAD~0'])
    assert.notEqual(go(c).permissionDecision, 'deny', c);
  // control: a shell write into the toolkit is still held
  assert.equal(go("sed -i '' 's/a/b/' standards/code-standard.md").permissionDecision, 'deny');
  fs.rmSync(path.join(os.tmpdir(), `toolkit-rules-${session_id}`), { force: true });
});

test('a toolkit commit names the rules it applied, each one whose section the session opened', () => {
  const session_id = `test-${process.pid}-${Date.now()}-rules`;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rules-commit-'));
  const transcript_path = path.join(dir, 't.jsonl');
  const go = (command, cwd = TOOLKIT) => JSON.parse(spawnSync('node', [path.join(HERE, 'hooks.mjs'), 'edit'], { input: JSON.stringify({ session_id, cwd, transcript_path, tool_name: 'Bash', tool_input: { command } }), encoding: 'utf8', env: { ...process.env, TOOLKIT_RULES: 'off' } }).stdout || '{}').hookSpecificOutput || {};
  const commit = (rules) => `git commit -q -F - -- a.md <<'EOF'\nA change\n\n${rules}Co-Authored-By: x\nEOF`;
  const shown = (from, n) => [JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 'rd', name: 'Read', input: { file_path: path.join(TOOLKIT, 'standards/toolkit-standard.md'), offset: from, limit: n } }] } }),
    JSON.stringify({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'rd', content: '…' }] }, toolUseResult: { type: 'text', file: { filePath: path.join(TOOLKIT, 'standards/toolkit-standard.md'), startLine: from, numLines: n, totalLines: 900 } } })].join('\n') + '\n';
  const d13 = fs.readFileSync(path.join(TOOLKIT, 'standards/toolkit-standard.md'), 'utf8').split('\n').findIndex((l) => l.startsWith('### 13 · ')) + 1;
  fs.writeFileSync(transcript_path, shown(1, 30));
  // a branch begun before the gate landed is warned, not refused (gate-base.mjs); every later one is refused
  const early = predates(TOOLKIT, 'tools/claude-hooks/rules-read.mjs');
  const said = (out) => (early ? (assert.notEqual(out.permissionDecision, 'deny'), assert.match(out.additionalContext, /began before the Rules: gate landed[\s\S]*From now on/), out.additionalContext) : (assert.equal(out.permissionDecision, 'deny'), out.permissionDecisionReason));
  assert.match(said(go(commit(''))), /no Rules: trailer/);
  assert.match(said(go(commit('Rules: none — nothing here\n'))), /names no rule handle: a none names the rule/);
  assert.match(said(go(commit('Rules: toolkit-standard §D 99\n'))), /toolkit-standard has no rule 99/);
  assert.match(said(go(commit('Rules: toolkit-standard §D 13\n'))), /toolkit-standard 13 was never opened/);
  // the section opened, in part: accepted
  fs.writeFileSync(transcript_path, shown(d13 + 5, 10));
  const fine = go(commit('Rules: toolkit-standard §D 13\n'));
  assert.equal(fine.permissionDecision, undefined);
  assert.doesNotMatch(fine.additionalContext || '', /Rules: gate/);
  // a project's commit, and a commit whose message is typed in an editor, are not judged
  assert.equal(go(commit(''), dir).permissionDecision, undefined);
  assert.equal(go('git commit -- a.md').permissionDecision, undefined);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('a toolkit commit\'s facts trailers are judged by the hook, end to end: each fact\'s text read, or the commit refused (§D 14)', () => {
  const session_id = `test-${process.pid}-${Date.now()}-facts-commit`;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'facts-commit-'));
  const transcript_path = path.join(dir, 't.jsonl');
  const go = (command) => {
    const r = spawnSync('node', [path.join(HERE, 'hooks.mjs'), 'edit'], { input: JSON.stringify({ session_id, cwd: TOOLKIT, transcript_path, tool_name: 'Bash', tool_input: { command } }), encoding: 'utf8', env: { ...process.env, TOOLKIT_RULES: 'off' } });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout || '{}').hookSpecificOutput || {};
  };
  const commit = (facts) => `git commit -q -F - -- a.md <<'EOF'\nA change\n\nRules: toolkit-standard §D 13\n${facts}Co-Authored-By: x\nEOF`;
  const read = (rel, from, n, id) => [JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', id, name: 'Read', input: { file_path: path.join(TOOLKIT, rel), offset: from, limit: n } }] } }),
    JSON.stringify({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, content: '…' }] }, toolUseResult: { type: 'text', file: { filePath: path.join(TOOLKIT, rel), startLine: from, numLines: n, totalLines: 5000 } } })].join('\n') + '\n';
  const STD = 'standards/toolkit-standard.md', STORE = 'tools/component-contract/figma-facts.json';
  const d13 = fs.readFileSync(path.join(TOOLKIT, STD), 'utf8').split('\n').findIndex((l) => l.startsWith('### 13 · ')) + 1;
  const lines = fs.readFileSync(path.join(TOOLKIT, STORE), 'utf8').split('\n');
  const id = JSON.parse(lines.join('\n')).facts[0].id, idLine = lines.findIndex((x) => x.includes(`"id": "${id}"`));
  const factLine = lines.findIndex((l, i) => i > idLine && /^\s*"fact":/.test(l)) + 1;
  const early = predates(TOOLKIT, 'tools/claude-hooks/facts-read.mjs');
  const said = (out) => (early ? (assert.notEqual(out.permissionDecision, 'deny'), assert.match(out.additionalContext, /began before the facts check landed/), out.additionalContext) : (assert.equal(out.permissionDecision, 'deny'), out.permissionDecisionReason));
  fs.writeFileSync(transcript_path, read(STD, d13 + 2, 10, 'rd'));
  assert.match(said(go(commit(`Figma-facts: ${id}\n`))), new RegExp(`${id} was never opened`));
  assert.match(said(go(commit('Figma-facts: no-such-fact-here\n'))), /no-such-fact-here is no fact/);
  assert.match(said(go(commit('Figma-facts: none — a rename\n'))), /was never opened in this session; look there first/);
  // the id's line alone shown: what the fact is called, not what it says
  fs.writeFileSync(transcript_path, read(STD, d13 + 2, 10, 'rd') + read(STORE, idLine + 1, 1, 'ri'));
  assert.match(said(go(commit(`Figma-facts: ${id}\n`))), new RegExp(`${id} was never opened`));
  // the fact's own text shown: the commit goes through, the facts check silent
  fs.writeFileSync(transcript_path, read(STD, d13 + 2, 10, 'rd') + read(STORE, factLine - 2, 4, 'rf'));
  const fine = go(commit(`Figma-facts: ${id}\n`));
  assert.equal(fine.permissionDecision, undefined);
  assert.doesNotMatch(fine.additionalContext || '', /facts check|facts trailers/);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('an interface file names the knowledge pages to read before the first line, each once a session', () => {
  const session_id = `test-${process.pid}-${Date.now()}-kb`;
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-'));
  const edit = (f) => spawnSync('node', [path.join(HERE, 'hooks.mjs'), 'edit'], { input: JSON.stringify({ session_id, cwd: repo, tool_name: 'Write', tool_input: { file_path: path.join(repo, f) } }), encoding: 'utf8', env: { ...process.env, TOOLKIT_EVAL_COPY: repo } });
  // the component's own page is read first: the first write is refused once, naming it
  const refused = JSON.parse(edit('src/people/delete-dialog.tsx').stdout).hookSpecificOutput;
  assert.equal(refused.permissionDecision, 'deny');
  assert.match(refused.permissionDecisionReason, /^Read this component's knowledge page first[\s\S]*knowledge\/ui\/components\/modal-dialog\.md[\s\S]*Open the section of the standard[\s\S]*code-standard\.md/);
  // the refusal handed the rule lists over; the retry names the pages
  const first = JSON.parse(edit('src/people/delete-dialog.tsx').stdout).hookSpecificOutput.additionalContext;
  assert.doesNotMatch(first, /^First change in this area/);
  assert.match(first, /read these knowledge pages before the first line[\s\S]*knowledge\/ui\/patterns\/dialogs\.md[\s\S]*knowledge\/ui\/design\/visual\.md/);
  assert.match(first, /"Knowledge:" trailer/);
  // a second interface file: the areas are seen, only its new pattern is named
  const second = JSON.parse(edit('src/people/upload-field.tsx').stdout).hookSpecificOutput.additionalContext;
  assert.doesNotMatch(second, /First change|dialogs\.md|visual\.md/);
  assert.match(second, /upload\.md/);
  assert.match(second, /forms\.md/);
  assert.equal(edit('src/people/delete-dialog.tsx').stdout, '');
  // a script that draws nothing names no page
  assert.doesNotMatch(edit('src/lib/rules.ts').stdout, /knowledge/);
  fs.rmSync(repo, { recursive: true, force: true });
  fs.rmSync(path.join(os.tmpdir(), `toolkit-rules-${session_id}`), { force: true });
});

test('a component page already opened in the session is not asked for again', () => {
  const session_id = `test-${process.pid}-${Date.now()}-kbopen`;
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-'));
  const transcript_path = path.join(repo, 't.jsonl');
  const write = (t) => { fs.writeFileSync(transcript_path, t); return spawnSync('node', [path.join(HERE, 'hooks.mjs'), 'edit'], { input: JSON.stringify({ session_id, cwd: repo, transcript_path, tool_name: 'Write', tool_input: { file_path: path.join(repo, 'src/ds/tooltip/tooltip.tsx') } }), encoding: 'utf8', env: { ...process.env, TOOLKIT_EVAL_COPY: repo, TOOLKIT_GATES: 'off' } }); };
  const read = ['knowledge/ui/components/tooltip.md', 'standards/code-standard.md', 'standards/design-standard.md'].map((f) => JSON.stringify({ message: { content: [{ type: 'tool_use', name: 'Read', input: { file_path: `${TOOLKIT}/${f}` } }] } })).join('\n');
  const out = JSON.parse(write(read + '\n').stdout).hookSpecificOutput;
  assert.equal(out.permissionDecision, undefined);
  assert.match(out.additionalContext, /tooltip\.md/);
  // once found opened, it is remembered: the same call with the transcript emptied is not refused
  assert.equal(write('').stdout, '');
  // a write that only cites the page has not opened it (a fresh session, so nothing is remembered)
  const cite = JSON.stringify({ message: { content: [{ type: 'tool_use', name: 'Write', input: { file_path: 'x.tsx', content: `// ${TOOLKIT}/knowledge/ui/components/tooltip.md` } }] } });
  fs.rmSync(path.join(os.tmpdir(), `toolkit-rules-${session_id}`), { force: true });
  assert.equal(JSON.parse(write(cite + '\n').stdout).hookSpecificOutput.permissionDecision, 'deny');
  // a subagent's prompt that names the page has not opened it
  const task = JSON.stringify({ message: { content: [{ type: 'tool_use', name: 'Agent', input: { prompt: `read ${TOOLKIT}/knowledge/ui/components/tooltip.md` } }] } });
  fs.rmSync(path.join(os.tmpdir(), `toolkit-rules-${session_id}`), { force: true });
  assert.equal(JSON.parse(write(task + '\n').stdout).hookSpecificOutput.permissionDecision, 'deny');
  // control: the same call with the page unopened is refused
  fs.rmSync(path.join(os.tmpdir(), `toolkit-rules-${session_id}`), { force: true });
  assert.equal(JSON.parse(write('').stdout).hookSpecificOutput.permissionDecision, 'deny');
  // the main session's refusal is spent; a subagent's own first write is still asked once
  const retry = write('');
  assert.equal(retry.status, 0);
  assert.ok(retry.stdout, 'the retry prints the rule list');
  assert.notEqual(JSON.parse(retry.stdout).hookSpecificOutput.permissionDecision, 'deny');
  const sub = spawnSync('node', [path.join(HERE, 'hooks.mjs'), 'edit'], { input: JSON.stringify({ session_id, agent_id: 'sub-1', cwd: repo, transcript_path, tool_name: 'Write', tool_input: { file_path: path.join(repo, 'src/ds/tooltip/tooltip.tsx') } }), encoding: 'utf8', env: { ...process.env, TOOLKIT_EVAL_COPY: repo, TOOLKIT_GATES: 'off' } });
  assert.equal(JSON.parse(sub.stdout).hookSpecificOutput.permissionDecision, 'deny');
  fs.rmSync(repo, { recursive: true, force: true });
  fs.rmSync(path.join(os.tmpdir(), `toolkit-rules-${session_id}`), { force: true });
});

test('a gate that throws, or will not load, is told to the session, not swallowed', () => {
  for (const gates of ["export const planGate = () => { throw new Error('boom'); };\nexport const stopGate = () => { throw new Error('boom'); };\n", "throw new Error('boom');\n"]) {
    // the copy sits at <toolkit>/tools/claude-hooks, as the real one does, so its toolkit is `dir` on any machine
    const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'hooks-throw-')));
    const hooks = path.join(dir, 'tools/claude-hooks');
    try {
      fs.mkdirSync(hooks, { recursive: true });
      for (const f of ['hooks.mjs', 'state-dir.mjs']) fs.copyFileSync(path.join(HERE, f), path.join(hooks, f));
      fs.cpSync(path.join(HERE, '../shared/output.mjs'), path.join(dir, 'tools/shared/output.mjs'));
      fs.writeFileSync(path.join(hooks, 'gates.mjs'), gates);
      const sid = `throw-${process.pid}-${gates.length}`;
      const go = (mode, pl, env = {}) => spawnSync('node', [path.join(hooks, 'hooks.mjs'), mode], { input: JSON.stringify(pl), encoding: 'utf8', env: { ...process.env, TOOLKIT_VALIDATE: 'off', TOOLKIT_RULES: 'off', TOOLKIT_GATES: '', TOOLKIT_EVAL_COPY: '', ...env } });
      // the rule list needs the toolkit's other modules, absent from this copy: off here, read in the tests above
      const write = { session_id: sid, cwd: dir, tool_name: 'Write', tool_input: { file_path: path.join(dir, 'x') } };
      const e = go('edit', write);
      assert.equal(e.status, 0);
      const ctx = JSON.parse(e.stdout).hookSpecificOutput;
      assert.match(ctx.additionalContext, /plan gate .* failed .*boom/);
      assert.equal(ctx.permissionDecision, undefined);
      // said once a session
      assert.equal(go('edit', write).stdout.trim(), '');
      // the stop: blocked inside the gates' reach (the temp copy is its own toolkit), passed after a block
      const s1 = go('stop', { session_id: sid, stop_hook_active: false, cwd: dir });
      assert.equal(JSON.parse(s1.stdout).decision, 'block');
      assert.match(JSON.parse(s1.stdout).reason, /review gate .* failed .*boom/);
      assert.equal(go('stop', { session_id: sid, stop_hook_active: true, cwd: dir }).stdout.trim(), '');
      // the start still speaks, the gates' part said as missing
      const st = go('start', { session_id: sid, cwd: dir });
      assert.equal(st.status, 0);
      assert.match(st.stdout, /gates did not load/);
      // switched off: nothing said
      assert.doesNotMatch(go('stop', { session_id: sid, stop_hook_active: false, cwd: dir }, { TOOLKIT_GATES: 'off' }).stdout, /review gate/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
      for (const f of ['rules', 'stop']) fs.rmSync(path.join(os.tmpdir(), `toolkit-${f}-throw-${process.pid}-${gates.length}`), { force: true });
      fs.rmSync(path.join(process.env.TOOLKIT_STATE_DIR, `toolkit-pending-throw-${process.pid}-${gates.length}`), { force: true });
    }
  }
});

/* The loop end to end, through hooks.mjs as Claude Code calls it (tools/toolkit-check/review.md point 21): one
   session's transcript grows turn by turn, and each hook answers as the work reaches it — the plan before the edit
   that makes the work full-size, the review before the turn ends, the close's lines, then the push. */
test('the loop runs end to end: start, ask, plan, rules, edit, review, close, push', (t) => {
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-loop-')));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  // the work is done in a clone running these hooks, whose change is this test's own: a review's answer cites a line of it
  const repo = path.join(tmp, 'toolkit');
  spawnSync('git', ['clone', '-q', '--shared', TOOLKIT, repo]);
  fs.cpSync(HERE, path.join(repo, 'tools/claude-hooks'), { recursive: true });
  // (its main is this tree as it stands: a branch's own commits would be the review's to read, and are not the test's)
  const git = (...a) => { const r = spawnSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, `git ${a[0]}: ${r.stderr}`); };
  git('checkout', '-qB', 'work'); git('commit', '-qam', 'the tree as it stands', '--allow-empty'); git('branch', '-f', 'main'); git('remote', 'set-url', 'origin', repo); git('fetch', '-q', 'origin'); git('remote', 'set-head', 'origin', 'main');
  const env = { ...process.env, TMPDIR: tmp, TOOLKIT_STATE_DIR: tmp, TOOLKIT_VALIDATE: 'off' };
  delete env.TOOLKIT_GATES; delete env.TOOLKIT_EVAL_COPY;
  const hook = (m, pl) => spawnSync('node', [path.join(repo, 'tools/claude-hooks/hooks.mjs'), m], { input: JSON.stringify(pl), encoding: 'utf8', env });
  const session_id = `test-loop-${process.pid}-${Date.now()}`;
  const transcript_path = path.join(tmp, `${session_id}.jsonl`);
  const old = (rec) => ({ ...rec, timestamp: '2020-01-01T00:00:00.000Z' });
  const call = (name, input, id) => ({ type: 'assistant', cwd: repo, message: { content: [{ type: 'tool_use', id, name, input }] } });
  const result = (id, content = 'x') => ({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, content }] } });
  const add = (...recs) => fs.appendFileSync(transcript_path, recs.map((r) => JSON.stringify(r)).join('\n') + '\n');
  const big = { file_path: path.join(repo, 'loop-e2e.mjs'), old_string: 'a', new_string: Array(200).fill('b').join('\n') };
  const denied = (out) => (JSON.parse(out.stdout || '{}').hookSpecificOutput || {}).permissionDecision === 'deny';
  const blocked = (out) => JSON.parse(out.stdout || '{}').decision === 'block' ? JSON.parse(out.stdout).reason : null;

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
  fs.writeFileSync(path.join(tmp, `toolkit-plan-${session_id}.md`), '# Plan\n## Before\ngreen\n§D 1 no owner; §D 2 yes; §D 5 stored\n## Aim\nwhat the person asked\n## Goal\nx\n## Measure\nbefore: node eval.mjs — 3 of 9 differ\nmoves: none — this plan is a stand-in\n## Impact\ntoolkit: a.mjs (2 readers)\n## Claims\nnone believed\n## Beyond scope\nnone\n## Budget\nappetite: 1h\n## Review\n2 agents\n');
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
  // 3. the turn ends unreviewed without a review demand (one review per batch, 2026-12-03); the push is held
  assert.equal(blocked(hook('stop', { session_id, transcript_path, cwd: repo, last_assistant_message: 'Done.\nOpen: the review, waits on the push gate' })), null);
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

test('a stop after writing a memory file that breaks toolkit-standard §D 25 is blocked once', () => {
  const session_id = `test-${process.pid}-${Date.now()}-mem`;
  const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'mem-home-')));
  const dir = path.join(home, '.claude', 'projects', '-p', 'memory');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'MEMORY.md'), '- [A](a.md) — a\n');
  fs.writeFileSync(path.join(dir, 'a.md'), 'no frontmatter\n');
  const transcript = path.join(home, 't.jsonl');
  fs.writeFileSync(transcript, JSON.stringify({ cwd: home, message: { content: [{ type: 'tool_use', name: 'Write', input: { file_path: path.join(dir, 'a.md') } }] } }) + '\n');
  const stop = () => spawnSync('node', [path.join(HERE, 'hooks.mjs'), 'stop'], { input: JSON.stringify({ session_id, transcript_path: transcript, cwd: home }), encoding: 'utf8', env: { ...process.env, HOME: home, TOOLKIT_GATES: 'off' } });
  const first = JSON.parse(stop().stdout);
  assert.equal(first.decision, 'block');
  assert.match(first.reason, /§D 25[\s\S]*-p\/memory\/a\.md: no frontmatter/);
  assert.doesNotMatch(stop().stdout, /§D 25/, 'once: the same finding does not block the next stop');
  fs.rmSync(home, { recursive: true, force: true });
  fs.rmSync(path.join(os.tmpdir(), `toolkit-validate-${session_id}`), { force: true });
});

test('every other copy of the running session\'s name goes to the Trash with its folder, once; memory stays', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'clear-prune-'));
  const trash = path.join(dir, 'Trash');
  const id = (n) => `${String(n).repeat(8)}-${String(n).repeat(4)}-${String(n).repeat(4)}-${String(n).repeat(4)}-${String(n).repeat(12)}`;
  const title = (sid, t = 'toolkit-kb') => JSON.stringify({ type: 'custom-title', customTitle: t, sessionId: sid });
  const from = (sid, via = 'clear') => JSON.stringify({ type: 'derived-from', sessions: [{ id: sid, via }] });
  const open = path.join(dir, 'open'); // the sessions open now, as ~/.claude/sessions lists them
  fs.mkdirSync(open);
  const hook = (mode, t) => spawnSync('node', [path.join(HERE, 'hooks.mjs'), mode], { input: JSON.stringify({ session_id: path.basename(t, '.jsonl'), transcript_path: t, cwd: dir }), encoding: 'utf8', env: { ...process.env, TOOLKIT_TRASH: trash, TOOLKIT_SESSIONS_DIR: open } });
  const session = (n, lines) => { const f = path.join(dir, `${id(n)}.jsonl`); fs.writeFileSync(f, lines.join('\n') + '\n'); return f; };
  const said = JSON.stringify({ type: 'user', message: 'hi' }); // a session with a message: never a stub
  const age = (f) => { const t = Date.now() / 1000 - 120; fs.utimesSync(f, t, t); return f; };
  fs.mkdirSync(path.join(dir, 'memory'));
  fs.writeFileSync(path.join(dir, 'memory', 'MEMORY.md'), '- [Project state](project-state.md)\n');
  // a /clear: the old session and its folder go, once, at start; an earlier copy in the Trash is kept
  age(session(1, [title(id(1)), said]));
  fs.mkdirSync(path.join(dir, id(1), 'subagents'), { recursive: true });
  fs.mkdirSync(path.join(trash, `toolkit-kb ${id(1)}`), { recursive: true });
  const now = session(2, [title(id(2)), from(id(1))]);
  hook('start', now);
  assert.equal(fs.existsSync(path.join(dir, `${id(1)}.jsonl`)), false);
  assert.equal(fs.existsSync(path.join(dir, id(1))), false);
  const moved = fs.readdirSync(trash).filter((d) => fs.existsSync(path.join(trash, d, `${id(1)}.jsonl`)));
  assert.equal(moved.length, 1);
  assert.equal(fs.existsSync(path.join(trash, moved[0], id(1), 'subagents')), true);
  // restored by hand, it stays restored: once a session
  fs.renameSync(path.join(trash, moved[0], `${id(1)}.jsonl`), path.join(dir, `${id(1)}.jsonl`));
  hook('prompt', now);
  assert.equal(fs.existsSync(path.join(dir, `${id(1)}.jsonl`)), true);
  // the project's memory is the next session's: never moved
  assert.equal(fs.readFileSync(path.join(dir, 'memory', 'MEMORY.md'), 'utf8'), '- [Project state](project-state.md)\n');
  // a session started with the name, no /clear behind it, takes it too; another name stays
  age(session(3, [title(id(3), 'round-trip')]));
  hook('prompt', session(4, [title(id(4)), from(id(3))]));
  assert.equal(fs.existsSync(path.join(dir, `${id(3)}.jsonl`)), true, 'another name stays');
  assert.equal(fs.existsSync(path.join(dir, `${id(1)}.jsonl`)), false, 'an older copy of the name goes, /clear or not');
  // one written in the last minute (another terminal opening it) stays, and the next prompt takes it once it is idle
  const busy = session(5, [title(id(5), 'kb-busy'), said]);
  const five = session('e', [title(id('e'), 'kb-busy'), said]);
  hook('prompt', five);
  assert.equal(fs.existsSync(busy), true, 'a copy written in the last minute stays');
  age(busy);
  hook('prompt', five);
  assert.equal(fs.existsSync(busy), false, 'a deferred pass is tried again');
  // a deferred copy goes a minute later by itself, with no prompt: a /clear's parent sat an idle hour (2026-12-04)
  const parent = session(5, [title(id(5), 'kb-idle'), said]);
  const child = session('e', [title(id('e'), 'kb-idle'), from(id(5))]);
  spawnSync('node', [path.join(HERE, 'hooks.mjs'), 'start'], { input: JSON.stringify({ session_id: id('e'), transcript_path: child, cwd: dir }), encoding: 'utf8', env: { ...process.env, TOOLKIT_TRASH: trash, TOOLKIT_SESSIONS_DIR: open, TOOLKIT_PRUNE_DELAY: '1500' } });
  assert.equal(fs.existsSync(parent), true, 'deferred at start');
  age(parent);
  for (let i = 0; i < 50 && fs.existsSync(parent); i++) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200);
  assert.equal(fs.existsSync(parent), false, 'the retry takes it, unprompted');
  // a start from /clear takes its parent at once, though written seconds ago: a picker opened 9 s after the /clear
  // listed it until the retry (2026-12-10); an older copy written in the last minute still waits, as does one open now
  const clearHook = (t) => spawnSync('node', [path.join(HERE, 'hooks.mjs'), 'start'], { input: JSON.stringify({ session_id: path.basename(t, '.jsonl'), transcript_path: t, cwd: dir, source: 'clear' }), encoding: 'utf8', env: { ...process.env, TOOLKIT_TRASH: trash, TOOLKIT_SESSIONS_DIR: open, TOOLKIT_PRUNE_DELAY: '600000' } });
  const older = session(5, [title(id(5), 'kb-clear'), said]);
  { const t = Date.now() / 1000 - 20; fs.utimesSync(older, t, t); }
  const cleared = session('a', [title(id('a'), 'kb-clear'), said]);
  clearHook(session('b', [title(id('b'), 'kb-clear'), from(id('a'))]));
  assert.equal(fs.existsSync(cleared), false, "a /clear's parent goes on the first pass");
  assert.equal(fs.existsSync(older), true, 'an older copy written in the last minute still waits');
  const held = session('c', [title(id('c'), 'kb-held'), said]);
  fs.writeFileSync(path.join(open, '2.json'), JSON.stringify({ pid: process.pid, sessionId: id('c') }));
  clearHook(session('d', [title(id('d'), 'kb-held'), from(id('c'))]));
  assert.equal(fs.existsSync(held), true, 'a parent open now stays');
  fs.rmSync(path.join(open, '2.json'));
  for (const n of [5, 'b', 'd']) fs.rmSync(path.join(dir, `${id(n)}.jsonl`), { force: true });
  // one open in another terminal stays, however idle
  const other = age(session('d', [title(id('d'), 'kb-open'), said]));
  fs.writeFileSync(path.join(open, '1.json'), JSON.stringify({ pid: process.pid, sessionId: id('d') }));
  hook('prompt', session('f', [title(id('f'), 'kb-open'), said]));
  assert.equal(fs.existsSync(other), true, 'an open session stays');
  // a /rename after the first pass runs it again under the new name; a copy whose recent part names no one stays
  const renamed = age(session('a', [title(id('a'), 'kb-later'), said]));
  const far = age(session('c', [title(id('c'), 'kb-later'), JSON.stringify({ type: 'user', pad: 'x'.repeat(300 * 1024) })]));
  const me = session(7, [title(id(7), 'kb-first'), said]);
  hook('prompt', me);
  fs.appendFileSync(me, title(id(7), 'kb-later') + '\n');
  hook('prompt', me);
  assert.equal(fs.existsSync(renamed), false, 'a rename after the first pass prunes the new name');
  assert.equal(fs.existsSync(far), true, 'a transcript with no title in its last 256 KB is left');
  // a title with a path in it stays inside the Trash
  age(session(6, [title(id(6), '../../x/y'), said]));
  hook('prompt', session(7, [title(id(7), '../../x/y'), from(id(6))]));
  assert.equal(fs.existsSync(path.join(dir, `${id(6)}.jsonl`)), false);
  assert.ok(fs.readdirSync(trash).some((d) => d === `xy ${id(6)}`));
  // a /clear then /resume or quit, unprompted, leaves a stub with the name only: it goes at any session's next start
  // when a real transcript carries its name, whatever the caller's name; a stub whose name nothing else carries,
  // a session with a message, and a torn file stay
  const agent = (sid, t = 'toolkit-kb') => JSON.stringify({ type: 'agent-name', agentName: t, sessionId: sid });
  session(8, [title(id(8)), agent(id(8))]);
  fs.mkdirSync(path.join(dir, id(8)));
  session(9, [title(id(9), 'round-trip'), agent(id(9), 'round-trip')]);
  const talk = session(0, [title(id(0)), JSON.stringify({ type: 'user', message: 'hi' })]);
  session('b', [title(id('b'), 'kb-other'), JSON.stringify({ type: 'user', message: 'hi' })]);
  session('c', [title(id('c'), 'kb-other'), agent(id('c'), 'kb-other')]);
  // the stub `claude --resume <name>` leaves: the name, the mode and the owner, no message
  session('e', [title(id('e'), 'kb-other'), agent(id('e'), 'kb-other'), JSON.stringify({ type: 'mode', mode: 'normal', sessionId: id('e') }), JSON.stringify({ type: 'session-owner', via: 'login', sessionId: id('e') })]);
  fs.writeFileSync(path.join(dir, `${'a'.repeat(8)}-aaaa-aaaa-aaaa-${'a'.repeat(12)}.jsonl`), '{"type":"custom-title","customTitle":"toolkit-kb"}\n{"ty');
  const big = session(6, [title(id(6)), JSON.stringify({ type: 'agent-name', agentName: 'toolkit-kb', pad: 'x'.repeat(5000) })]);
  const old = Date.now() / 1000 - 120;
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.jsonl'))) fs.utimesSync(path.join(dir, f), old, old);
  const young = session(3, [title(id(3)), agent(id(3))]); // another terminal still opening it
  hook('prompt', now);
  assert.equal(fs.existsSync(young), true, 'a stub under a minute old stays');
  assert.equal(fs.existsSync(big), true, 'over 4 KB is never a stub');
  assert.equal(fs.existsSync(path.join(dir, `${id(8)}.jsonl`)), false);
  assert.equal(fs.existsSync(path.join(dir, id(8))), false);
  assert.ok(fs.readdirSync(trash).some((d) => fs.existsSync(path.join(trash, d, id(8)))));
  assert.equal(fs.existsSync(path.join(dir, `${id('c')}.jsonl`)), false, "another name's stub goes when its name has a real transcript");
  assert.equal(fs.existsSync(path.join(dir, `${id('e')}.jsonl`)), false, 'a resume\'s stub, its mode and owner beside the name, goes too');
  for (const f of [`${id(9)}.jsonl`, path.basename(talk), `${'a'.repeat(8)}-aaaa-aaaa-aaaa-${'a'.repeat(12)}.jsonl`, `${id(2)}.jsonl`]) assert.equal(fs.existsSync(path.join(dir, f)), true, f);
  fs.rmSync(dir, { recursive: true, force: true });
});

// the turn's last message (loose-ends.mjs stopCheck, LE3), through hooks.mjs: a writing turn with an empty Open: line blocks
// once, a stop after the block passes, and a turn that wrote nothing is never touched
test('the stop asks a writing turn for an empty Open: line\'s items once, through hooks.mjs', (t) => {
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-loose-')));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const env = { ...process.env, TMPDIR: tmp, TOOLKIT_STATE_DIR: tmp, TOOLKIT_VALIDATE: 'off', TOOLKIT_RULES: 'off' };
  delete env.TOOLKIT_GATES; delete env.TOOLKIT_EVAL_COPY;
  const session_id = `test-loose-${process.pid}`;
  const transcript_path = path.join(tmp, `${session_id}.jsonl`);
  const ask = (uuid) => JSON.stringify({ type: 'user', uuid, message: { content: 'fix it' } }) + '\n';
  // (a write outside every repo: the uncommitted-files check has nothing to say, so the message check is reached)
  const edit = JSON.stringify({ type: 'assistant', cwd: tmp, message: { content: [{ type: 'tool_use', name: 'Write', input: { file_path: path.join(tmp, 'scratch.md') } }] } }) + '\n';
  const stop = (msg, active = false) => spawnSync('node', [path.join(HERE, 'hooks.mjs'), 'stop'], { input: JSON.stringify({ session_id, transcript_path, cwd: TOOLKIT, last_assistant_message: msg, stop_hook_active: active }), encoding: 'utf8', env });
  const blocked = (out) => JSON.parse(out.stdout || '{}').decision === 'block' ? JSON.parse(out.stdout).reason : null;
  fs.writeFileSync(transcript_path, ask('a1'));
  assert.equal(blocked(stop('The answer is 4.')), null, 'a turn that wrote nothing is not asked');
  fs.appendFileSync(transcript_path, edit);
  assert.equal(blocked(stop('Fixed.')), null, 'no Open: line, nothing open: passes');
  assert.match(blocked(stop('Fixed.\nOpen:')) || '', /lists nothing/);
  assert.equal(blocked(stop('Fixed.\nOpen:', true)), null, 'the stop after the block passes');
  assert.equal(blocked(stop('Fixed.\nOpen: nothing')), null);
  fs.appendFileSync(transcript_path, ask('a2') + edit);
  assert.match(blocked(stop('Fixed again.\nOpen:')) || '', /lists nothing/, 'the next turn is asked again');
  fs.appendFileSync(transcript_path, ask('a3') + edit);
  env.TOOLKIT_LOOSE = 'off';
  assert.equal(blocked(stop('Fixed a third time.\nOpen:')), null, 'TOOLKIT_LOOSE=off turns it off');
  delete env.TOOLKIT_LOOSE;
  fs.rmSync(transcript_path);
  assert.equal(blocked(stop('Fixed.\nOpen:')), null, 'no transcript: whether the turn wrote is unknown, so nothing is asked');
});

// a report this session claimed (reports.mjs), neither settled nor released: the stop refuses once, and a stop that
// follows the block passes
test('the stop refuses a claimed report once, through hooks.mjs', (t) => {
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-claim-')));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const env = { ...process.env, TMPDIR: tmp, TOOLKIT_STATE_DIR: tmp, TOOLKIT_VALIDATE: 'off', TOOLKIT_RULES: 'off' };
  delete env.TOOLKIT_GATES; delete env.TOOLKIT_EVAL_COPY;
  const session_id = `test-claim-${process.pid}`;
  const transcript_path = path.join(tmp, `${session_id}.jsonl`);
  fs.writeFileSync(transcript_path, '');
  const hook = (pl) => spawnSync('node', [path.join(HERE, 'hooks.mjs'), 'stop'], { input: JSON.stringify(pl), encoding: 'utf8', env });
  const stop = (active) => hook({ session_id, transcript_path, cwd: TOOLKIT, last_assistant_message: 'Done.', stop_hook_active: active });
  assert.equal(stop(true).stdout, '', 'no claim: nothing');
  fs.writeFileSync(path.join(tmp, 'reports.jsonl'), [
    { at: Date.now(), kind: 'open', id: 'c1a1c1a1', tool: 't', where: 'w', repro: 'r', expected: 'e', actual: 'a', project: 'p', head: 'h' },
    { at: Date.now(), kind: 'claim', id: 'c1a1c1a1', session: session_id },
  ].map((e) => JSON.stringify(e)).join('\n') + '\n');
  const out = JSON.parse(stop(false).stdout || '{}');
  assert.equal(out.decision, 'block');
  assert.match(out.reason, /c1a1c1a1.*bin\/report release/);
  assert.equal(stop(true).stdout, '', 'the stop after the block passes');
});

// the closing pass hands its items over before the loose-ends check reads the message, so a block by that check no
// longer skips the hand-over (the LE3 review's point); and a state check (a temp file left) blocks through the hook,
// once. A copy of the hooks with a closing pass that names one item and gates that pass.
test('a loose-ends block still hands the closing pass\'s items over; a temp file left blocks once', (t) => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'hooks-order-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const d of ['tools/claude-hooks', 'tools/shared', 'tools/toolkit-check/strip.mjs']) fs.cpSync(path.join(TOOLKIT, d), path.join(dir, d), { recursive: true });
  fs.writeFileSync(path.join(dir, 'tools/claude-hooks/gates.mjs'), 'export const stopGate = () => null;\nexport const scriptWritten = () => ({});\n');
  fs.mkdirSync(path.join(dir, 'tools/toolkit-check'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'tools/toolkit-check/closing.mjs'), "console.log('toolkit: the review owed on the order test');\n");
  const tmp = path.join(dir, 'tmp');
  fs.mkdirSync(tmp);
  const env = { ...process.env, TMPDIR: tmp, TOOLKIT_STATE_DIR: tmp, TOOLKIT_VALIDATE: 'off', TOOLKIT_RULES: 'off' };
  delete env.TOOLKIT_GATES; delete env.TOOLKIT_EVAL_COPY; delete env.TOOLKIT_LOOSE;
  const session_id = `test-order-${process.pid}`;
  const transcript_path = path.join(tmp, `${session_id}.jsonl`);
  // (outside the copy, which is the hooks' toolkit: a file inside a repo is no temp file)
  const outside = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'hooks-left-')));
  t.after(() => fs.rmSync(outside, { recursive: true, force: true }));
  const left = path.join(outside, 'left.log');
  const rec = (r) => JSON.stringify(r) + '\n';
  fs.writeFileSync(transcript_path, rec({ type: 'user', uuid: 'o1', message: { content: 'fix it' } })
    + rec({ type: 'assistant', cwd: dir, message: { content: [{ type: 'tool_use', id: 'w1', name: 'Write', input: { file_path: path.join(dir, 'x.md') } }] } }));
  const stop = (msg, active = false) => spawnSync('node', [path.join(dir, 'tools/claude-hooks/hooks.mjs'), 'stop'], { input: JSON.stringify({ session_id, transcript_path, cwd: dir, last_assistant_message: msg, stop_hook_active: active }), encoding: 'utf8', env });
  const blocked = (out) => JSON.parse(out.stdout || '{}').decision === 'block' ? JSON.parse(out.stdout).reason : null;
  assert.match(blocked(stop('Fixed.\nOpen:')) || '', /lists nothing/);
  const pending = path.join(tmp, `toolkit-pending-${session_id}`);
  assert.match(fs.existsSync(pending) ? fs.readFileSync(pending, 'utf8') : '', /the review owed on the order test/, 'handed over though the stop blocked');
  // a temp file the session wrote and left: blocked once, a stop after the block passes, the next stop too
  fs.writeFileSync(left, 'x');
  fs.appendFileSync(transcript_path, rec({ type: 'assistant', cwd: dir, message: { content: [{ type: 'tool_use', id: 'w2', name: 'Bash', input: { command: `echo x > ${left}` } }] } }));
  assert.match(blocked(stop('Fixed.\nOpen: nothing')) || '', /temp file .*left\.log/);
  assert.equal(blocked(stop('Fixed.\nOpen: nothing', true)), null, 'the stop after the block passes');
  assert.equal(blocked(stop('Fixed.\nOpen: nothing')), null, 'once a session');
});

// slowness (loose-ends.mjs, report 2eef2e4e) through hooks.mjs: a front's crossing is kept whether it was asked or the
// reply already held a lesson, so a later Stop does not ask it again; a new front's crossing asks, naming the way out.
// A copy of the hooks in a repo of its own, which is then the hooks' toolkit and the only repo they read.
test('a slow front\'s crossing is kept when the reply already holds a lesson, and a new one asks with the way out, through hooks.mjs', (t) => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'hooks-slow-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const d of ['tools/claude-hooks', 'tools/shared', 'tools/toolkit-check/strip.mjs']) fs.cpSync(path.join(TOOLKIT, d), path.join(dir, d), { recursive: true, filter: (f) => !f.includes('node_modules') });
  fs.writeFileSync(path.join(dir, 'tools/claude-hooks/gates.mjs'), 'export const stopGate = () => null;\nexport const scriptWritten = () => ({});\nexport const isReview = () => false;\nexport const reviewRounds = () => ({});\n');
  fs.mkdirSync(path.join(dir, 'tools/toolkit-check'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'tools/toolkit-check/closing.mjs'), '');
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'hooks-slow-tmp-')));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const genv = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
  const git = (cwd, args, extra = {}) => { const r = spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8', env: { ...genv, ...extra } }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
  const remote = path.join(tmp, 'remote.git');
  git(tmp, ['init', '-q', '--bare', '-b', 'main', remote]);
  git(dir, ['init', '-q', '-b', 'main']); git(dir, ['remote', 'add', 'origin', remote]);
  fs.writeFileSync(path.join(dir, '.gitignore'), '.claude/\n'); git(dir, ['add', '.']); git(dir, ['commit', '-qm', 'base']); git(dir, ['push', '-q', 'origin', 'main']);
  const session_id = `test-slow-${process.pid}`;
  // (a front this session made, its one unlanded commit 10 h old: past the default appetite of 120 min)
  const front = (name) => {
    const d = path.join(dir, '.claude', 'worktrees', name);
    git(dir, ['worktree', 'add', '-q', '-b', `worktree-${name}`, d, 'origin/main']);
    fs.writeFileSync(path.join(d, 'f.txt'), name); git(d, ['add', 'f.txt']);
    git(d, ['commit', '-qm', name], { GIT_AUTHOR_DATE: new Date(Date.now() - 10 * 3600e3).toISOString() });
    const file = path.join(git(dir, ['rev-parse', '--path-format=absolute', '--git-common-dir']), 'worktree-sessions.json');
    const all = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
    all[session_id] = [...(all[session_id] || []), name]; fs.writeFileSync(file, JSON.stringify(all));
  };
  const env = { ...process.env, TMPDIR: tmp, TOOLKIT_STATE_DIR: tmp, TOOLKIT_LOCK_DIR: tmp, TOOLKIT_VALIDATE: 'off', TOOLKIT_RULES: 'off' };
  delete env.TOOLKIT_GATES; delete env.TOOLKIT_EVAL_COPY; delete env.TOOLKIT_LOOSE;
  const transcript_path = path.join(tmp, `${session_id}.jsonl`);
  fs.writeFileSync(transcript_path, JSON.stringify({ type: 'user', uuid: 's1', message: { content: 'go on' } }) + '\n');
  const stop = (msg) => spawnSync('node', [path.join(dir, 'tools/claude-hooks/hooks.mjs'), 'stop'], { input: JSON.stringify({ session_id, transcript_path, cwd: dir, last_assistant_message: msg, stop_hook_active: false }), encoding: 'utf8', env });
  const blocked = (out) => JSON.parse(out.stdout || '{}').decision === 'block' ? JSON.parse(out.stdout).reason : null;
  front('long-one');
  assert.equal(blocked(stop('Done.\nlesson: none — a long migration, sized right')), null, 'met by the reply: no ask');
  const seen = path.join(tmp, `toolkit-loose-${session_id}`);
  assert.match(fs.existsSync(seen) ? fs.readFileSync(seen, 'utf8') : '', /^lesson\|slow\|front\|.*\|long-one\|7200000\|4$/m, 'the crossing is kept though nothing was asked');
  assert.equal(blocked(stop('Done.')), null, 'so a later Stop does not ask it');
  front('left-open');
  assert.match(blocked(stop('Done.')) || '', /left-open at 600 min, past its appetite of 120 min[^]*bin\/land[^]*parked[^]*git worktree remove/, 'a new crossing asks, naming the way out');
  assert.equal(blocked(stop('Done.')), null, 'once');
});

/* The agent deadline (deadline.mjs, toolkit-standard §D 28): a subagent past its plan's `agent:` minutes starts no new work. */
const deadlineCase = (minutesAgo, { plan, agent = true, tool = 'Bash', input = { command: 'npm test' }, gates = '', rows, id = 'a1', waits, unreadable, session } = {}) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'test-hooks-deadline-'));
  const session_id = session || `test-${process.pid}-${Date.now()}-deadline-${Math.random().toString(36).slice(2)}`;
  const agent_transcript_path = path.join(dir, 'agent-a1.jsonl');
  const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
  fs.writeFileSync(agent_transcript_path, (rows ? rows(ago) : [{ type: 'user', timestamp: ago(minutesAgo) }]).map((r) => JSON.stringify(r) + '\n').join(''));
  if (unreadable) { fs.rmSync(agent_transcript_path); fs.mkdirSync(agent_transcript_path); }
  if (plan) fs.writeFileSync(path.join(process.env.TOOLKIT_STATE_DIR, `toolkit-plan-${session_id}.md`), plan);
  // the lock's record of waits (tools/shared/lock.mjs lockWaits), in a lock folder of the case's own
  const lockDir = path.join(dir, 'lock'); fs.mkdirSync(lockDir);
  if (waits) for (const w of waits(ago, session_id)) w.live ? fs.writeFileSync(path.join(lockDir, `want-${w.pid}.json`), JSON.stringify(w))
    : fs.appendFileSync(path.join(lockDir, 'toolkit-waits.jsonl'), JSON.stringify(w) + '\n');
  const pl = { session_id, cwd: TOOLKIT, transcript_path: path.join(dir, 'main.jsonl'), tool_name: tool, tool_input: input, ...(agent && { agent_id: id, agent_transcript_path }) };
  const r = spawnSync('node', [path.join(HERE, 'hooks.mjs'), 'edit'], { input: JSON.stringify(pl), encoding: 'utf8', env: { ...process.env, TZ: 'UTC', TOOLKIT_GATES: gates, TOOLKIT_RULES: 'off', TOOLKIT_LOCK_DIR: lockDir } });
  fs.rmSync(dir, { recursive: true, force: true });
  let out = {}; try { out = JSON.parse(r.stdout || '{}'); } catch { /* not JSON */ }
  return { out, deny: out.hookSpecificOutput?.permissionDecision === 'deny' ? out.hookSpecificOutput.permissionDecisionReason : '' };
};

test('deadline: a subagent past its 15 default minutes is refused new work, in one line naming the deadline', () => {
  const { deny, out } = deadlineCase(16);
  assert.match(deny, /^deadline passed at \d\d:\d\d: commit what is green and hand back$/);
  assert.equal(out.continue, undefined);
});

test('deadline: a subagent whose own transcript cannot be read is told its time is not judged, never left untimed unsaid (6ca5fe7a)', () => {
  for (const [tool, input] of [['Bash', { command: 'npm test' }], ['Read', { file_path: '/x' }]]) {
    const { deny, out } = deadlineCase(16, { tool, input, unreadable: true });
    assert.equal(deny, '');
    assert.match(out.hookSpecificOutput.additionalContext, /deadline could not be read, so its time is not judged: EISDIR/);
  }
});

test('deadline: time that is not judged is said once an agent, on its messages and its hand-back too (4d206ad0)', () => {
  const session = `test-${process.pid}-${Date.now()}-untimed`, said = (o) => /time is not judged/.test(o.out.hookSpecificOutput?.additionalContext || '');
  const call = (id, tool) => said(deadlineCase(16, { session, id, tool, input: { message: 'x' }, unreadable: true }));
  assert.deepEqual([call('u1', 'SendMessage'), call('u1', 'Read'), call('u1', 'SubagentHandback'), call('u2', 'SubagentHandback')], [true, false, false, true]);
});

test('deadline: Read, git commit, status, diff, log and the hand-back still go through past it', () => {
  for (const [tool, input] of [['Read', { file_path: '/x' }], ['Bash', { command: 'git commit -F msg.txt -- a.mjs' }], ['Bash', { command: 'cd /x && git status --short' }], ['Bash', { command: 'git diff HEAD~1' }], ['Bash', { command: 'git log --oneline -3' }], ['SubagentHandback', { message: 'done' }]])
    assert.doesNotMatch(deadlineCase(16, { tool, input }).deny, /deadline passed/, `${tool} ${JSON.stringify(input)}`);
  for (const command of ['git push', 'git status; npm test', 'git log > out.txt', 'git commit -m "$(rm -rf x)"'])
    assert.match(deadlineCase(16, { input: { command } }).deny, /deadline passed/, command);
  assert.match(deadlineCase(16, { tool: 'Edit', input: { file_path: '/x' } }).deny, /deadline passed/);
});

test("deadline: the plan's agent: line sets the minutes; before the deadline a long or background call is allowed", () => {
  assert.equal(deadlineCase(16, { plan: '# P\n## Aim\n- agent: 30\n' }).deny, '');
  assert.match(deadlineCase(31, { plan: '# P\n## Aim\n- agent: 30\n' }).deny, /deadline passed/);
  assert.equal(deadlineCase(14, { input: { command: 'npm test', timeout: 600000, run_in_background: true } }).deny, '');
});

test('deadline: five minutes past it the subagent is stopped, continue:false with a deny; the hand-back is still let through', () => {
  const { out, deny } = deadlineCase(21, { tool: 'Read', input: { file_path: '/x' } });
  assert.equal(out.continue, false);
  assert.match(out.stopReason, /deadline passed at \d\d:\d\d: .*grace spent, stopped/);
  assert.match(deny, /deadline passed/);
  assert.doesNotMatch(deadlineCase(21, { tool: 'SubagentHandback', input: { message: 'done' } }).deny, /deadline/);
});

test('deadline: a denied agent records one agent/deadline event by its id, however many calls are denied; an allowed call none', () => {
  const file = path.join(process.env.TOOLKIT_STATE_DIR, 'toolkit-events.jsonl');
  const mine = (id) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '').split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((e) => e.agent === id);
  deadlineCase(14, { id: 'ev-ok' });
  assert.deepEqual(mine('ev-ok'), [], 'before the deadline');
  deadlineCase(16, { id: 'ev-late' }); deadlineCase(17, { id: 'ev-late', tool: 'Edit', input: { file_path: '/x' } });
  const evs = mine('ev-late');
  assert.equal(evs.length, 1, 'once per agent');
  assert.equal(evs[0].kind, 'agent'); assert.equal(evs[0].outcome, 'deadline');
  assert.match(evs[0].why, /^deadline passed at/);
  assert.match(evs[0].session, /-deadline-/, 'the payload\'s session');
});

test('deadline: a main-session call (no agent_id) is never judged', () => {
  const { out } = deadlineCase(60, { agent: false });
  assert.equal(out.continue, undefined);
  assert.equal(deadlineCase(60).out.continue, false, 'the same call from a subagent is stopped');
  assert.doesNotMatch(JSON.stringify(out), /deadline passed/);
});

test('deadline: an agent resumed with SendMessage is timed from its latest prompt, not its first entry', () => {
  const resumed = (ago) => [
    { type: 'user', timestamp: ago(60), message: { content: 'the brief' } },
    { type: 'assistant', timestamp: ago(50), message: { content: [{ type: 'tool_use', id: 't1', name: 'Bash' }] } },
    { type: 'user', timestamp: ago(50), message: { content: [{ type: 'tool_result', tool_use_id: 't1' }] } },
    { type: 'user', timestamp: ago(2), message: { content: 'the follow-up sent with SendMessage' } },
    { type: 'user', timestamp: ago(1), message: { content: [{ type: 'tool_result', tool_use_id: 't2' }] } }];
  assert.equal(deadlineCase(0, { rows: resumed }).deny, '', 'two minutes after the resume');
  // a compaction summary, a meta row and an interrupt marker are the same run, never a resume
  const continued = (ago) => [{ type: 'user', timestamp: ago(20), message: { content: 'the brief' } },
    { type: 'user', timestamp: ago(3), isCompactSummary: true, isVisibleInTranscriptOnly: true, message: { content: 'This session is being continued' } },
    { type: 'user', timestamp: ago(3), isMeta: true, message: { content: '<system-reminder>' } },
    { type: 'user', timestamp: ago(2), rowSource: 'harness', message: { content: [{ type: 'text', text: '[Request interrupted by user for tool use]' }] } }];
  assert.match(deadlineCase(0, { rows: continued }).deny, /deadline passed/);
});

test('deadline: a new round sent with SendMessage to an agent still running restarts its clock at that message', () => {
  // the row's shape as a real agent transcript recorded it (2026-12-19): a meta user row from the coordinator
  const round = (ago) => [{ type: 'user', timestamp: ago(18), message: { role: 'user', content: 'the brief' } },
    { type: 'assistant', timestamp: ago(17), message: { content: [{ type: 'tool_use', id: 't1', name: 'Bash' }] } },
    { parentUuid: 'p1', isSidechain: true, agentId: 'a1', type: 'user', message: { role: 'user', content: 'The coordinator sent a message while you were working:\nround 2' },
      isMeta: true, uuid: 'u2', timestamp: ago(2), origin: { kind: 'coordinator' }, userType: 'external', entrypoint: 'cli' }];
  assert.equal(deadlineCase(0, { rows: round }).deny, '', 'two minutes into round 2');
  // delivered between two of its calls, it is an attachment row, no user row (agent transcripts of 2026-12-21, report a17691cc)
  const queued = (origin) => (ago) => [round(ago)[0], { parentUuid: 'p1', isSidechain: true, agentId: 'a1', type: 'attachment', uuid: 'u3', timestamp: ago(2),
    attachment: { type: 'queued_command', prompt: 'report by 22:20', origin, isMeta: true }, userType: 'external', entrypoint: 'cli' }];
  assert.equal(deadlineCase(0, { rows: queued({ kind: 'coordinator' }) }).deny, '', 'two minutes after a message delivered mid-run');
  assert.match(deadlineCase(0, { rows: queued({ kind: 'task-notification' }) }).deny, /deadline passed/, 'a background job\'s notice restarts nothing');
});

test("deadline: time the agent's own calls spent waiting for the measuring lock does not count; the wall clock bounds the rest", async () => {
  const { callPrint } = await import('../shared/lock.mjs');
  const evalCmd = "node tools/eval.mjs --self 'Button'", ran = (ago) => [{ type: 'user', timestamp: ago(18), message: { content: 'the brief' } },
    { type: 'assistant', timestamp: ago(17), message: { content: [{ type: 'tool_use', id: 't1', name: 'Bash', input: { command: evalCmd } }] } },
    { type: 'user', timestamp: ago(1), message: { content: [{ type: 'tool_result', tool_use_id: 't1' }] } }];
  const wait = (from, to, over = {}) => (ago, session) => [{ session, call: callPrint(evalCmd), pid: 4242, at: Date.parse(ago(from)), end: Date.parse(ago(to)), ...over }];
  assert.equal(deadlineCase(0, { rows: ran, waits: wait(17, 5) }).deny, '', '18 minutes in, 12 of them waiting: 6 counted');
  assert.match(deadlineCase(0, { rows: ran, waits: wait(17, 16) }).deny, /deadline passed/, 'a one-minute wait moves it one minute');
  assert.match(deadlineCase(0, { rows: ran, waits: (ago, s) => wait(17, 5, { session: `${s}-other` })(ago, s) }).deny, /deadline passed/, "another session's wait");
  assert.match(deadlineCase(0, { rows: ran, waits: (ago, s) => wait(17, 5, { call: callPrint('npm test') })(ago, s) }).deny, /deadline passed/, "another call's wait");
  // a wait still running counts to now: a live want note with the call (the test's own pid: alive)
  assert.equal(deadlineCase(0, { rows: ran, waits: (ago, s) => [{ live: true, first: false, pid: process.pid, what: 'eval', session: s, call: callPrint(evalCmd), at: Date.parse(ago(10)) }] }).deny, '', 'a running wait');
  // a sibling agent or the main session shares the session id: its wait on the same command, outside this agent's own
  // call (tool_use to tool_result), counts nothing; a call still running (no result yet) spans to now
  const short = (ago) => [ran(ago)[0], ran(ago)[1], { type: 'user', timestamp: ago(16), message: { content: [{ type: 'tool_result', tool_use_id: 't1' }] } }];
  assert.match(deadlineCase(0, { rows: short, waits: wait(15, 3) }).deny, /deadline passed/, "a sibling's wait on the same command, after this agent's call ended");
  assert.equal(deadlineCase(0, { rows: (ago) => ran(ago).slice(0, 2), waits: wait(17, 5) }).deny, '', 'a call still running spans to now');
  // a background call: the agent works on while it queues, so its wait is no time lost
  const bg = (ago) => [ran(ago)[0], { type: 'assistant', timestamp: ago(17), message: { content: [{ type: 'tool_use', id: 't1', name: 'Bash', input: { command: evalCmd, run_in_background: true } }] } }, ran(ago)[2]];
  assert.match(deadlineCase(0, { rows: bg, waits: wait(17, 5) }).deny, /deadline passed/, 'a background call\'s wait');
});

test('deadline: git add, and a commit whose message holds a heredoc or a quoted >, still go through past it', () => {
  for (const command of ['git add tools/a.mjs', 'git add a.mjs && git commit -m "a > b" -- a.mjs', "git commit -m \"$(cat <<'EOF'\nfix: a > b; rm x\n\nRules: none\nEOF\n)\" -- a.mjs", "cd w && git commit -q -F - -- a.mjs <<'EOF'\nfix: a > b; rm x\nEOF"])
    assert.doesNotMatch(deadlineCase(16, { input: { command } }).deny, /deadline passed/, command);
  for (const command of ['git commit -m "`rm x`"', 'cat <<EOF > f\nx\nEOF', 'git add a && npm test', 'git commit -F msg <<EOF\nx\nEOF', 'git commit -F - <<EOF\nx\nEOF\nrm y'])
    assert.match(deadlineCase(16, { input: { command } }).deny, /deadline passed/, command);
});

test("deadline: the agent: line is read only from the plan's head, as minutes alone, never from # Log", () => {
  assert.match(deadlineCase(16, { plan: '# P\n## Aim\nx\n# Log\n- agent: 30\n' }).deny, /deadline passed/, 'a log line');
  assert.equal(deadlineCase(3, { plan: '# P\n## Aim\nx\n# Log\nagent: 2 reviewers\n' }).deny, '', 'not 2 minutes');
  assert.match(deadlineCase(3, { plan: '# P\n## Budget\nagent: 2 min\n# Log\n' }).deny, /deadline passed/);
  assert.equal(deadlineCase(3, { plan: '# P\n## Aim\nagent: 2 reviewers wanted\n' }).deny, '', 'words after it: not minutes');
});

test('deadline: TOOLKIT_GATES=off turns it off with the gates, one switch and no second', () => {
  assert.equal(deadlineCase(16, { gates: 'off' }).deny, '');
  assert.doesNotMatch(fs.readFileSync(path.join(HERE, 'hooks.mjs'), 'utf8'), /TOOLKIT_DEADLINE/);
});

test('with a meanwhile but no plan, an unchanged repeat brief sends the meanwhile itself, never a pointer to a plan that does not exist', () => {
  const state = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-hooks-meanwhile-')));
  const session_id = `test-${process.pid}-${Date.now()}-meanwhile`;
  try {
    fs.writeFileSync(path.join(state, 'reports.jsonl'), JSON.stringify({ at: Date.now(), kind: 'open', v: 2, id: 'mw-1234', tool: 'parity', where: 'tools/parity/run.mjs', repro: 'r', expected: 'e', actual: 'a', impact: 'wrong', meanwhile: 'pass --strict by hand', project: 'p', head: 'h' }) + '\n');
    const env = { ...process.env, TOOLKIT_STATE_DIR: state, TOOLKIT_PLANS_DIR: path.join(state, 'plans'), TOOLKIT_REPORTS_FETCH: 'off' };
    const go = () => JSON.parse(spawnSync('node', [path.join(HERE, 'hooks.mjs'), 'brief'], { input: JSON.stringify({ session_id, cwd: TOOLKIT, prompt: 'carry on' }), encoding: 'utf8', env }).stdout || '{}').hookSpecificOutput?.additionalContext || '';
    spawnSync('node', [path.join(HERE, 'hooks.mjs'), 'start'], { input: JSON.stringify({ session_id, cwd: os.tmpdir(), source: 'compact' }), encoding: 'utf8', env });
    const first = go();
    assert.match(first, /pass --strict by hand/, 'the meanwhile is in the first brief');
    const again = go();
    assert.match(again, /pass --strict by hand/, 'and in the repeat');
    assert.doesNotMatch(again, /handed over earlier|toolkit-plan-/, 'never naming a plan');
  } finally { fs.rmSync(state, { recursive: true, force: true }); fs.rmSync(path.join(os.tmpdir(), `toolkit-plan-brief-${session_id}`), { force: true }); }


});

test('a review launched as a type the push gate does not count is refused once at launch, through the live hook (report 7afa35a0)', () => {
  const session_id = `test-${process.pid}-${Date.now()}-review-launch`, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'test-hooks-review-'));
  try {
    const launch = (input, { tool = 'Agent', cwd = TOOLKIT } = {}) => { const r = spawnSync('node', [path.join(HERE, 'hooks.mjs'), 'edit'], { input: JSON.stringify({ session_id, cwd, transcript_path: path.join(dir, 't.jsonl'), tool_name: tool, tool_input: { prompt: 'read the diff', model: 'opus', ...input } }), encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout ? JSON.parse(r.stdout).hookSpecificOutput || {} : {}; };
    const passes = (o) => { assert.notEqual(o.permissionDecision, 'deny'); assert.doesNotMatch(String(o.permissionDecisionReason || ''), /counts only/); };
    const gp = launch({ description: 'review the change', subagent_type: 'general-purpose' });
    assert.equal(gp.permissionDecision, 'deny'); assert.match(gp.permissionDecisionReason, /counts only a fresh read-only reviewer/);
    passes(launch({ description: 'review the change', subagent_type: 'general-purpose' })); // refused once: the retry goes through
    assert.equal(launch({ description: 'Review the diff', subagent_type: 'fork' }, { tool: 'Task' }).permissionDecision, 'deny');
    passes(launch({ description: 'review the change', subagent_type: 'Explore' }));
    passes(launch({ description: 'Fix the review findings', subagent_type: 'general-purpose' }));
    passes(launch({ description: 'Preview the docs site', subagent_type: 'general-purpose' }));
    passes(launch({ description: 'review a thing elsewhere', subagent_type: 'general-purpose' }, { cwd: dir }));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('the first call in a front\'s worktree is told the plan\'s rulings that name it, once, and again when one changes', () => {
  const session_id = `test-front-${process.pid}-${Date.now()}`;
  const plan = path.join(process.env.TOOLKIT_STATE_DIR, `toolkit-plan-${session_id}.md`);
  const write = (sub, log = '') => fs.writeFileSync(plan, `# Plan: x\n\n## Rulings\n- 2026-12-20, the person: "Ask a fresh agent": built as a-copy, by the derive.\n${sub}- 2026-12-19, the person: "Speed up" (a-copy2 and my-a-copy only).\n\n# Log\n${log}`);
  const edit = (name, agent_id) => { const out = run('edit', { session_id, agent_id, tool_name: 'Write', cwd: os.tmpdir(), tool_input: { file_path: `/nowhere/.claude/worktrees/${name}/src/x.txt`, content: 'x' } }).stdout; return out ? JSON.parse(out).hookSpecificOutput : {}; };
  write('');
  const first = edit('a-copy');
  assert.equal(first.permissionDecision, undefined, 'told, never refused');
  assert.match(first.additionalContext, /rulings that name a-copy [\s\S]*built as a-copy, by the derive/);
  assert.doesNotMatch(first.additionalContext, /Speed up/, 'a longer name is another front');
  assert.equal(edit('a-copy').additionalContext, undefined, 'once');
  assert.match(edit('a-copy', 'agent-1').additionalContext, /built as a-copy/, 'an agent in the front has not been told');
  // the front parked, its approach taken back, and reopened in the same session
  write('  - 2026-12-21, replaced by evidence: the derive was taken back.\n');
  assert.match(edit('a-copy').additionalContext, /built as a-copy[\s\S]*the derive was taken back/, 'a changed ruling is told again, its sub-line with it');
  assert.equal(edit('a-copy').additionalContext, undefined);
  // a compaction drops what was said: the start after it says it again
  spawnSync('node', [path.join(HERE, 'hooks.mjs'), 'start'], { input: JSON.stringify({ session_id, source: 'compact', cwd: os.tmpdir() }), encoding: 'utf8' });
  assert.match(edit('a-copy').additionalContext, /the derive was taken back/, 'after a compaction, again');
  // a command run in the worktree, by its cwd or a cd
  const call = (agent_id, tool_name, cwd, tool_input) => { const out = run('edit', { session_id, agent_id, tool_name, cwd, tool_input }).stdout; return out ? JSON.parse(out).hookSpecificOutput.additionalContext || '' : ''; };
  const front = '/nowhere/.claude/worktrees/a-copy';
  assert.match(call('b1', 'Bash', front, { command: 'git merge x' }), /built as a-copy/, 'by its cwd');
  assert.match(call('b2', 'Bash', os.tmpdir(), { command: `cd ${front} && git status` }), /built as a-copy/, 'by its cd');
  assert.equal(edit('b-other').additionalContext, undefined, 'a front no ruling names');
  write('- 2026-12-18: worktree-c-gate waits; _D-one_ and v1.2 too.\n');
  assert.match(edit('c-gate').additionalContext, /waits/, 'its branch names it');
  assert.match(edit('d-one').additionalContext, /waits/, 'any case, emphasised');
  assert.equal(edit('v1').additionalContext, undefined, 'v1.2 is not v1');
  write(`- 2026-12-18: e-long ${'x'.repeat(20000)}\n- 2026-12-17: e-long, short.\n`);
  const long = edit('e-long').additionalContext;
  assert.ok(long.length < 7000 && /e-long, short/.test(long) && /1 more too long/.test(long), 'one past the room is named, not dropped');
  write('', '- 2026-12-01: b-other landed\n');
  assert.equal(edit('b-other').additionalContext, undefined, 'the log is no ruling');
  fs.writeFileSync(plan, `${fs.readFileSync(plan, 'utf8')}`.replace('# Plan: x\n', '# Plan: x\nStatus: done\n'));
  assert.equal(edit('a-copy', 'agent-2').additionalContext, undefined, 'a done plan says nothing');
  fs.rmSync(path.join(os.tmpdir(), `toolkit-rules-${session_id}`), { force: true });
});

/* The progress table a long session owes the person (progress.mjs, toolkit-standard §D 28). Each case's own transcript:
   an entry every five minutes of `worked`, so its work is that long, a table shown `ago` minutes before the end. */
const progressCase = async (t, { worked = 65, shown = null, ago = 10, rows = ['one | 40% | a ruling', 'two | 90% |'], plan = '', name }) => {
  const { progressTable } = await import('../shared/status.mjs');
  const session_id = `test-${process.pid}-${Date.now()}-progress-${name}`, now = Date.now();
  const files = { plan: path.join(process.env.TOOLKIT_STATE_DIR, `toolkit-plan-${session_id}.md`), transcript: path.join(process.env.TOOLKIT_STATE_DIR, `${session_id}.jsonl`), mark: path.join(os.tmpdir(), `toolkit-progress-${session_id}`), stopped: path.join(os.tmpdir(), `toolkit-progress-stop-${session_id}`) };
  const write = (r) => fs.writeFileSync(files.plan, plan || `# Plan: x\n\n## Progress\n${r.map((x) => `- ${x}`).join('\n')}\n`);
  if (plan !== null) write(rows);
  const said = (m, text) => JSON.stringify({ type: 'assistant', timestamp: new Date(now - m * 60000).toISOString(), message: { content: [{ type: 'text', text }] } });
  const L = [];
  for (let m = worked; m >= 0; m -= 5) L.push(said(m, 'working'), ...(shown && m === ago ? [said(m, `Here it is.\n\`\`\`\n${progressTable(shown)}\n\`\`\``)] : []));
  fs.writeFileSync(files.transcript, L.join('\n') + '\n');
  t.after(() => { for (const f of Object.values(files)) { try { fs.chmodSync(f, 0o600); } catch { /* not there */ } fs.rmSync(f, { force: true }); } });
  const send = (mode, extra) => { const r = spawnSync('node', [path.join(HERE, 'hooks.mjs'), mode], { input: JSON.stringify({ session_id, cwd: TOOLKIT, transcript_path: files.transcript, ...extra }), encoding: 'utf8', env: { ...process.env, TOOLKIT_RULES: 'off', TOOLKIT_VALIDATE: 'off', TOOLKIT_CLOSING: 'off', TOOLKIT_LOOSE: '' } }); return JSON.parse(r.stdout || '{}'); };
  return { ...files, write, table: progressTable, call: (extra = {}) => send('edit', { tool_name: 'Read', tool_input: { file_path: '/nowhere/x.md' }, ...extra }).hookSpecificOutput?.additionalContext || '', prompt: () => send('prompt', { prompt: 'next' }), stop: (extra = {}) => send('stop', { last_assistant_message: 'Done for now.', ...extra }) };
};
const ONE = { item: 'one', pct: 40, waits: 'a ruling' }, TWO = { item: 'two', pct: 90, waits: '' };

test('progress table: due after an hour of work with none shown, handed over once in ten minutes', async (t) => {
  const c = await progressCase(t, { name: 'hour' });
  const text = c.call();
  assert.match(text, /owed the progress table[\s\S]*│ one +│ ████░░░░░░ +40% │ a ruling/, 'progress table: due after an hour of work with none shown');
  assert.equal(c.call(), '', 'not again within ten minutes');
  fs.utimesSync(c.mark, new Date(Date.now() - 11 * 60000), new Date(Date.now() - 11 * 60000));
  assert.match(c.call(), /owed the progress table/, 'still not shown: handed over again after ten minutes');
  const short = await progressCase(t, { name: 'short', worked: 50 });
  assert.equal(short.call(), '', 'fifty minutes of work is no hour');
});

test('progress table: shown ten minutes ago, due only for a row that moved ten points, is new or is done', async (t) => {
  const c = await progressCase(t, { name: 'moved', shown: [ONE, { ...TWO, pct: 95 }] });
  c.write(['one | 49% | a ruling', 'two | 95% |']);
  assert.equal(c.call(), '', 'nine points is not due');
  c.write(['one | 50% | a ruling', 'two | 95% |']);
  assert.match(c.call(), /"one" went from 40% to 50%/, 'progress table: shown ten minutes ago, due only for a row that moved ten points');
  fs.rmSync(c.mark); c.write(['one | 40% |', 'two | 100% |']);
  assert.match(c.call(), /"two" went from 95% to 100%/, 'done is due, whatever the points');
  fs.rmSync(c.mark); c.write(['one | 40% |', 'two | 95% |', 'three | 0% |']);
  assert.match(c.call(), /"three" is new/, 'a new row is due');
  const long = 'a work item whose name is far longer than the whole width of the table it is drawn in, to its end';
  const cut = await progressCase(t, { name: 'cut', rows: [`${long} | 40% |`], shown: [{ item: long, pct: 40, waits: '' }] });
  assert.equal(cut.call(), '', 'a name cut to the width is the same row');
});

test('progress table: never for a subagent, a session with no plan or a done plan', async (t) => {
  const c = await progressCase(t, { name: 'agent' });
  assert.equal(c.call({ agent_id: 'a1' }), '', 'a subagent');
  assert.match(c.call(), /owed the progress table/, 'progress table: never for a subagent, yet due in its session');
  const none = await progressCase(t, { name: 'none', plan: null });
  assert.equal(none.call(), '', 'no plan');
  assert.deepEqual(none.stop(), {}, 'no plan at a stop');
  const done = await progressCase(t, { name: 'done', plan: '# Plan: x\nStatus: done\n\n## Progress\n- one | 100% |\n' });
  assert.equal(done.call(), '', 'a done plan');
});

test('progress table: a turn that ends while it is due is refused once, and a reply holding it passes', async (t) => {
  const c = await progressCase(t, { name: 'stop' });
  const first = c.stop();
  assert.equal(first.decision, 'block', 'progress table: a turn that ends while it is due is refused once');
  assert.match(first.reason, /show this table to the person/);
  const old = new Date(Date.now() - 20 * 60000);
  for (const f of [c.mark, c.stopped]) fs.utimesSync(f, old, old);
  assert.notEqual(c.stop({ stop_hook_active: true }).decision, 'block', 'the second stop passes, however long the turn went on');
  c.prompt();
  assert.equal(c.stop({ stop_hook_active: true }).decision, 'block', 'the next turn is asked, though another gate refused it first');
  const held = await progressCase(t, { name: 'held' });
  assert.notEqual(held.stop({ last_assistant_message: `So far:\n\`\`\`\n${held.table([ONE, TWO])}\n\`\`\`` }).decision, 'block', 'the reply holds the table');
});

test('progress table: a transcript that cannot be read is said, never taken as shown or as none', async (t) => {
  const c = await progressCase(t, { name: 'unread' });
  fs.chmodSync(c.transcript, 0);
  assert.match(c.call(), /not judged: this session's transcript was not read/, 'progress table: a transcript that cannot be read is said');
});

test('progress table: a plan with no rows after an hour is told how to write them, a row of another shape is named', async (t) => {
  const c = await progressCase(t, { name: 'rows', plan: '# Plan: x\n\n## Aim\nx\n' });
  assert.match(c.call(), /no rows to draw: under a "## Progress" heading.*<work item> \| <0–100>%/, 'progress table: a plan with no rows after an hour is told how to write them');
  const odd = await progressCase(t, { name: 'odd', plan: '# Plan: x\n\n## Progress\n- one | 40% |\n- two, nearly there\n- three | 140% |\n' });
  assert.match(odd.call(), /Not read under "## Progress".*- two, nearly there \/ - three \| 140% \|/);
  const early = await progressCase(t, { name: 'early', worked: 5, plan: '# Plan: x\n\n## Progress so far\n- old | 5% |\n\n## Progress\n1. one | 40% |\nfour | 5% |\n' });
  assert.match(early.call(), /Not read under "## Progress" in \S+, so not in the table \(.*\): four \| 5% \|$/, 'a row not read is said though no table is due');
});

test('progress table: a silence the person ended is no work, and an hour is found past the first read', async (t) => {
  const { lastShown, tableIn } = await import('./progress.mjs');
  const { TAIL } = await import('./economy.mjs');
  const c = await progressCase(t, { name: 'night' });
  const at = (m, pad = 0) => JSON.stringify({ type: 'assistant', timestamp: new Date(1e12 - m * 60000).toISOString(), pad: 'x'.repeat(pad) });
  const by = (m, text) => JSON.stringify({ type: 'user', timestamp: new Date(1e12 - m * 60000).toISOString(), message: { content: text } });
  const worked = (...l) => { fs.writeFileSync(c.transcript, l.join('\n') + '\n'); return lastShown(c.transcript, 1e12).worked / 60000; };
  assert.equal(worked(at(610), at(605), by(5, 'good morning'), at(0)), 10, 'progress table: a silence the person ended is no work');
  const other = (m, type, more) => JSON.stringify({ type, timestamp: new Date(1e12 - m * 60000).toISOString(), ...more });
  assert.equal(worked(at(610), at(605), other(5.01, 'queue-operation', {}), by(5, 'good morning'), at(0)), 10, 'nor when the prompt was queued first');
  assert.equal(worked(at(605), other(5, 'user', { isMeta: true, origin: { kind: 'peer' }, message: { content: 'Another Claude session sent a message' } }), at(0)), 5, 'nor one another session ended');
  assert.equal(worked(at(50), other(5, 'user', { isMeta: true, origin: { kind: 'peer', handback: true }, message: { content: 'done' } }), at(0)), 50, 'a wait for its own agent is work');
  assert.equal(worked(at(50), by(5, '<task-notification>done</task-notification>'), at(0)), 50, 'a wait for its own task is work');
  assert.equal(worked(at(40), at(30), at(55), at(0)), 55, 'a record written late does not hide the hour');
  fs.writeFileSync(c.transcript, Array.from({ length: 13 }, (_, i) => at((12 - i) * 5, TAIL / 8)).join('\n') + '\n');
  assert.equal(lastShown(c.transcript, 1e12).worked, 60 * 60000);
  assert.equal(tableIn('│ Stage │ Now │\n│ S1 │ 40% │'), null, 'another table is not the progress table');
  assert.deepEqual(tableIn('| **Work Item** | Progress | Waits on |\n|---|---|---|\n| one | ████ 40 % | |'), [{ item: 'one', pct: 40 }], 'a markdown table is one too');
});
