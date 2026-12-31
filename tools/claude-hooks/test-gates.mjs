import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { rulesBrief, planGate, wentOn, inlineScript, stopGate, scriptWritten, planPath, size, advance, lineDiff, isPush, CHECK_TAIL, citing, reviewedTrees, treeSig, statePath, carryPath } from './gates.mjs';
import { stageOrder, orderWarning, reportState, planTitle, exitCommand, numberingGaps, startFile, goalHash } from './stages.mjs';
import { counter, movesOwed, answered, principleList } from './moves.mjs';
import { fold } from './reports.mjs';
import { note, gateCost, gateOf, target, RETRY_MS } from './refusals.mjs';
import { gatesBench, row, HERE, TOOLKIT, REPOS, realCount, COUNTS, fakeCounts, dated, ticking, gitIn, touched, realTouched, fixes, user, harness, PLAN_TEXT, DONE, call, edit, review, hunted, MET, ANSWERS, result, withId, checkResult, at, lines } from './gates-bench.mjs';

const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-gates-')));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
// state, plans and the carry between sessions live in tmp: the tests keep their own
process.env.TOOLKIT_STATE_DIR = tmp; // never the real plans
process.env.TOOLKIT_LOCK_DIR = path.join(tmp, 'toolkit-measure.lock'); // never the real lock
const { session } = gatesBench(tmp);

test('size: a folder of subagent logs that cannot be opened is an error, never a session with no subagents (4d206ad0)', () => {
  const s = session([edit('tools/a.mjs')]), subs = path.join(s.file.replace(/\.jsonl$/, ''), 'subagents');
  fs.mkdirSync(subs, { recursive: true, mode: 0o700 }); fs.chmodSync(subs, 0);
  assert.throws(() => advance(s.id, s.file, REPOS), { code: 'EACCES' });
  fs.rmdirSync(subs); s.clean();
});

test('advance: a second call opens only the transcripts that grew, and reads only the bytes appended (W1.7)', () => {
  const s = session([edit('tools/a.mjs')]), subs = path.join(s.file.replace(/\.jsonl$/, ''), 'subagents');
  fs.mkdirSync(subs, { recursive: true });
  const agents = [1, 2, 3].map((n) => path.join(subs, `agent-${n}.jsonl`));
  for (const f of agents) fs.writeFileSync(f, JSON.stringify(user('go')) + '\n');
  advance(s.id, s.file, REPOS);
  const more = JSON.stringify(user('more')) + '\n';
  fs.appendFileSync(agents[1], more);
  const open = fs.openSync, read = fs.readSync, opened = [], fds = new Map();
  let bytes = 0;
  fs.openSync = (f, ...a) => { const fd = open(f, ...a); if (String(f).endsWith('.jsonl')) { opened.push(f); fds.set(fd, f); } return fd; };
  fs.readSync = (fd, ...a) => { const n = read(fd, ...a); if (fds.has(fd)) bytes += n; return n; };
  try { advance(s.id, s.file, REPOS); } finally { fs.openSync = open; fs.readSync = read; }
  assert.deepEqual(opened, [agents[1]], 'only the transcript that grew is opened');
  assert.equal(bytes, Buffer.byteLength(more), 'only the bytes appended are read');
  fs.rmSync(subs, { recursive: true, force: true }); s.clean();
});

test('size: a few small edits are small; more files, more lines, a standard or bookkeeping decide it', () => {
  const s = session([edit('tools/a.mjs'), edit('tools/b.mjs'), edit('skills/x/CHANGELOG.md', 500), edit('skills/x/tests/cases.md', 500), edit('standards/code-standard.md', 3)]);
  assert.equal(size(advance(s.id, s.file, REPOS).total).full, false);
  s.clean();
  for (const [lines, why] of [
    [[edit('a.mjs'), edit('b.mjs'), edit('c.mjs'), edit('d.mjs')], /4 files/],
    [[edit('a.mjs', 101)], /101 lines/],
    // a path that is not on disk: an existing standard, unchanged on disk, reads as put back (restored())
    [[edit('standards/new-standard.md', 11)], /a standard or shared tool/],
  ]) {
    const t = session(lines);
    const z = size(advance(t.id, t.file, REPOS).total);
    assert.equal(z.full, true); assert.match(z.why.join(), why);
    t.clean();
  }
  const outside = session([edit('../../elsewhere/a.mjs', 900)]);
  assert.equal(size(advance(outside.id, outside.file, REPOS).total).full, false, 'a file outside every repo does not count');
  outside.clean();
});

test('a tracked file changed and put back is no longer work; one still changed, or committed since, is', () => {
  const f = 'tools/claude-hooks/impact.mjs'; // tracked, and clean in the test's checkout
  const s = session([edit(f, 150)]);
  assert.equal(size(advance(s.id, s.file, REPOS).total).lines, 0, 'clean and not committed since: put back');
  s.clean();
  const abs = path.join(TOOLKIT, f), was = fs.readFileSync(abs, 'utf8');
  fs.appendFileSync(abs, 'x\n');
  try {
    const t = session([edit(f, 150)]);
    assert.equal(size(advance(t.id, t.file, REPOS).total).lines, 150, 'still changed on disk: work');
    t.clean();
  } finally { fs.writeFileSync(abs, was); }
});

test('plan gate: an inline script in a repo is held while the work so far is full-size and unplanned', () => {
  const s = session([edit('a.mjs'), edit('b.mjs'), edit('c.mjs'), edit('d.mjs')]);
  const bash = (command) => ({ name: 'Bash', input: { command } });
  assert.match(String(planGate(s.id, s.file, REPOS, bash('python3 - <<EOF\nopen("e.mjs","w").write("x")\nEOF'), TOOLKIT)), /full-size \(4 files\)/, 'a heredoc script');
  assert.match(String(planGate(s.id, s.file, REPOS, bash("node -e \"require('fs').writeFileSync('e.mjs','x')\""), TOOLKIT)), /full-size/, 'a -e script');
  for (const cmd of ["python3 <<'EOF'\nopen('e.mjs','w')\nEOF", 'node <<EOF\nx\nEOF', "cat <<EOF | python3\nopen('e','w')\nEOF", "perl -i -pe 's/a/b/' x.mjs", "cd x && python3 -c'open(1)'"])
    assert.match(String(planGate(s.id, s.file, REPOS, bash(cmd), TOOLKIT)), /full-size/, cmd);
  for (const cmd of ['node-gyp rebuild -c x', 'grep -rn node -e foo .', 'node --test t.mjs', 'python3 -m http.server',
    'python3 x.py -c cfg', 'node server.js -p 3000', 'node build.mjs -force', 'python3 tools/gen.py <<EOF\ndata\nEOF', 'node t.mjs <<<"hi"',
    'cat a <<EOF | sort | node t.mjs\nx\nEOF', 'echo "x; python3 <<EOF"', "cat > plan.md <<EOF\n## Measure\npython3 - <<PY\nEOF", "git commit -F - <<EOF\nnode <<X\nEOF"])
    assert.equal(inlineScript(cmd), false, cmd);
  for (const cmd of ['python3 -Ic x', 'python3.12 -c x', 'env python3 -c x', 'VAR=1 python3 -c "x"', 'python3 << EOF\nx\nEOF', 'python3 <<EOF > out\nx\nEOF'])
    assert.equal(inlineScript(cmd), true, cmd);
  assert.equal(planGate(s.id, s.file, REPOS, bash('git status'), TOOLKIT), null, 'a call that writes nothing passes');
  assert.equal(planGate(s.id, s.file, REPOS, bash('python3 - <<EOF\nprint(1)\nEOF'), os.tmpdir()), null, 'a script outside every repo passes');
  s.clean();
  const small = session([edit('a.mjs')]);
  assert.equal(planGate(small.id, small.file, REPOS, bash('python3 - <<EOF\nprint(1)\nEOF'), TOOLKIT), null, 'small work: the script runs and is counted after');
  small.clean();
});

test('plan gate: the call that makes the work full is refused until a plan exists', () => {
  const s = session([edit('a.mjs'), edit('b.mjs'), edit('c.mjs')]);
  const next = { name: 'Edit', input: { file_path: path.join(TOOLKIT, 'd.mjs'), old_string: 'a', new_string: 'b' } };
  assert.match(planGate(s.id, s.file, REPOS, next, TOOLKIT), /full-size \(4 files\)[\s\S]*## Measure/);
  assert.equal(planGate(s.id, s.file, REPOS, { name: 'Read', input: { file_path: path.join(TOOLKIT, 'd.mjs') } }, TOOLKIT), null, 'a call that writes nothing passes');
  assert.equal(planGate(s.id, s.file, REPOS, { name: 'Write', input: { file_path: planPath(s.id), content: '# plan' } }, TOOLKIT), null, 'writing the plan itself passes');
  fs.writeFileSync(planPath(s.id), '# Plan\n## Impact\nx\n');
  assert.notEqual(planGate(s.id, s.file, REPOS, next, TOOLKIT), null, 'a heading alone is not a plan: every section, and impact.mjs output');
  // the check's run is read from the transcript; nothing of it is pasted into the plan (§D 28)
  fs.writeFileSync(planPath(s.id), PLAN_TEXT.replace('## Before\ngreen\n§D 1 no owner; §D 2 yes; §D 5 stored\n', '').replace('## Impact\ntoolkit: a.mjs (2 readers)\n', '').replace('## Beyond scope\nnone\n', '').replace('## Review\n2 agents\n', ''));
  assert.equal(planGate(s.id, s.file, REPOS, next, TOOLKIT), null, 'a card of five sections is a plan: Aim, Goal, Measure, Claims, Budget');
  fs.writeFileSync(planPath(s.id), PLAN_TEXT.replace('## Before\ngreen\n', '## Before\n### The check\n> `green, 2 skipped (could not run here):`\n### The questions\n'));
  assert.equal(planGate(s.id, s.file, REPOS, next, TOOLKIT), null, 'a subheading inside Before, and a quoted paste, still count');
  fs.writeFileSync(planPath(s.id), PLAN_TEXT.replace('green\n', '== 2 FAILED (detail above each):\n'));
  assert.equal(planGate(s.id, s.file, REPOS, next, TOOLKIT), null, 'a red inherited check is a finding, and the plan may proceed on it');
  // the main goal kept in sight (14 Nov): an Aim, agreed with the person, that every piece's Goal and course answer to
  fs.writeFileSync(planPath(s.id), PLAN_TEXT.replace('## Aim\nwhat the person asked\n', ''));
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /the Aim section/, 'a plan without its aim is refused');
  // top-down (14 Nov): the goal measured end to end before a part is built
  fs.writeFileSync(planPath(s.id), PLAN_TEXT.replace('## Measure\nbefore: node eval.mjs — 3 of 9 differ\n', ''));
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /the Measure section/, 'a plan without the end-to-end measure is refused');
  fs.writeFileSync(planPath(s.id), PLAN_TEXT.replace('before: node eval.mjs — 3 of 9 differ', 'we will measure later'));
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /"before:" line under Measure/, 'a heading without the before line is not a measure');
  fs.writeFileSync(planPath(s.id), PLAN_TEXT.replace('before: node eval.mjs — 3 of 9 differ', 'before:\nTBD'));
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /"before:" line under Measure/, 'an empty before line, with words on the next, is not a measure');
  fs.writeFileSync(planPath(s.id), PLAN_TEXT.replace('before: node eval.mjs — 3 of 9 differ', '**Before:** `TBD`'));
  fs.writeFileSync(planPath(s.id), PLAN_TEXT.replace('before: node eval.mjs — 3 of 9 differ', 'before: _TBD_'));
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /"before:" line under Measure/, 'or in underscores');
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /"before:" line under Measure/, 'a placeholder in bold or code is still a placeholder');
  fs.writeFileSync(planPath(s.id), PLAN_TEXT.replace('## Measure\nbefore: node eval.mjs — 3 of 9 differ\n', '## Measure\n').replace('## Goal\nx', '## Goal\nbefore: x'));
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /"before:" line under Measure/, 'the line counts only under Measure');
  // the method made mechanical (2026-11-19): an Aim that lists a Method is ticked by each piece, and zoomed out from
  const METHOD = PLAN_TEXT.replace('what the person asked\n', 'what the person asked\nMethod, agreed:\n- Top-down: from the measure.\n- Agents: in parallel.\n- Never re-ask.\n').replace('## Goal\nx', '## Goal\nPiece 2 (2026-11-20): x');
  fs.writeFileSync(planPath(s.id), METHOD);
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /tick line under a Method section[^]*"Piece 2 \(2026-11-20\):"[^]*"Top-down:", "Agents:"/, 'an agreed method unticked is refused before the edit');
  fs.writeFileSync(planPath(s.id), METHOD + `## Method\nPiece 2 (2026-11-20): top-down: eval's top cause; agents: two\n## Course review\n${new Date().toLocaleDateString('sv')}, after 0: kept\n`);
  assert.equal(planGate(s.id, s.file, REPOS, next, TOOLKIT), null, 'ticked and reviewed, the plan proceeds');
  // the phase gate (2026-12-04, the plan made mechanical): a staged plan holds each piece to its one current stage, and a
  // stage passed to a logged exit 0 (bin/status --exit)
  const exits = path.join(process.env.TOOLKIT_STATE_DIR, 'toolkit-stage-exits.jsonl');
  fs.rmSync(exits, { force: true });
  const TABLE = '| Stage | Goal | Measure | Exit | Today |\n|---|---|---|---|---|\n| S0 base | a | m | `true` | x |\n| S1 next | b | m | `false` | y |\n';
  // (each fixture's current stage carries its re-validation and token plan, dated today, so a test that moves the
  // current stage tests what it names; the re-validation's own test takes them out)
  const today = new Date().toLocaleDateString('sv');
  const REVAL = `Revalidated (${today}): aim: still serves success; needs: S0 done as assumed; exit: \`true\` ran today, before: 0; size: 1 holds; moved: nothing; holds\nTokens (${today}): models: sonnet for search; parallel: none; trimmed: bin/check through tail; clears: between pieces; budget: 200k\n${['S0', 'S1', 'S2', 'S3', 'S4'].map((x) => `Reports of ${x} (closed ${today}): none`).join('\n')}\n`;
  const STAGED = (goal, extra = '') => PLAN_TEXT.replace('## Aim\nwhat the person asked', '## Aim\nwhat the person asked\nsuccess: eval shows 9 of 9 the same, `node eval.mjs`').replace('## Goal\nx', `## Goal\n${goal}`) + `## Stages\n${TABLE}## Current stage: S0\n${REVAL}${extra}`;
  fs.writeFileSync(planPath(s.id), STAGED('x'));
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /"Stage: S0" line under Goal/, 'a staged plan\'s piece names its stage');
  fs.writeFileSync(planPath(s.id), STAGED('x\nStage: S0'));
  assert.equal(planGate(s.id, s.file, REPOS, next, TOOLKIT), null, 'a piece of the current stage proceeds');
  fs.writeFileSync(planPath(s.id), STAGED('x\nStage: S0').replace('| Stage | Goal | Measure | Exit | Today |', '| Stage | Exit | Today | x | y |'));
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /a Goal column and a Measure column in the stage table/, 'each stage says its goal and its measure (§D 28)');
  fs.writeFileSync(planPath(s.id), STAGED('x\nStage: S0').replace(/\nsuccess: .*\n/, '\n'));
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /a "success:" line under Aim/, 'a plan of stages says what success is for the whole (§D 28)');
  fs.writeFileSync(planPath(s.id), STAGED('x\nStage: S0').replace('| `false` | y |', '| written when it opens | y |'));
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /an exit command .* for S1, or move each to a Backlog/, 'a stage ahead without an exit command is backlog (§D 28)');
  fs.writeFileSync(planPath(s.id), STAGED('x\nStage: S0', 'line\n'.repeat(80)));
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /a head of at most 80 lines/, 'a staged plan\'s head stays short (§D 28)');
  fs.writeFileSync(planPath(s.id), STAGED('x\nStage: S0', '# Log\n' + 'line\n'.repeat(80)));
  assert.equal(planGate(s.id, s.file, REPOS, next, TOOLKIT), null, 'history below a top-level heading is not the head');
  // a gap the plan's head settles cites its research (§D 10; the person, 2026-12-15: "implement this on the plan")
  fs.writeFileSync(planPath(s.id), STAGED('x\nStage: S0\nThe unread-library kind is set aside until those libraries are snapshotted.'));
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /a source cited \(a URL\) on line \d+, which settles a gap \("set aside"\)/, 'a plan that sets a gap aside with no source is refused (§D 10)');
  fs.writeFileSync(planPath(s.id), STAGED('x\nStage: S0\nThe unread-library kind is set aside: no API reads a remote main (https://developers.figma.com/docs/plugins/api/InstanceNode/).', '# Log\nThe clash is left as found.\n'));
  assert.equal(planGate(s.id, s.file, REPOS, next, TOOLKIT), null, 'cited, it proceeds; the Log below the head is history, not read');
  fs.writeFileSync(planPath(s.id), STAGED('x\nStage: S0').replace('appetite: 1h, one review round', '1h'));
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /an "appetite:" line under Budget/, 'a piece states its appetite before it starts (§D 28)');
  fs.writeFileSync(planPath(s.id), STAGED('x\nStage: S1'));
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /this piece is S1, the current stage is S0/, 'a piece of another stage is refused');
  fs.writeFileSync(planPath(s.id), STAGED('x\nStage: S1\nDeviation (2026-12-04): the person ruled it'));
  assert.equal(planGate(s.id, s.file, REPOS, next, TOOLKIT), null, 'a dated Deviation under Goal lets it through');
  fs.writeFileSync(planPath(s.id), STAGED('x\nStage: S0', 'Current stage: S1\n'));
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /one "Current stage:" line \(the plan has 2/, 'two current stages are none');
  fs.writeFileSync(planPath(s.id), STAGED('x\nStage: S1').replace('## Current stage: S0', '## Current stage: S1'));
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /logged exit 0 for S0/, 'a stage passed with no logged exit 0 is refused');
  fs.writeFileSync(exits, JSON.stringify({ stage: 'S0', code: 1, at: 'x' }) + '\n');
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /logged exit 0 for S0/, 'a logged failure is not a pass');
  fs.appendFileSync(exits, JSON.stringify({ stage: 'S0', code: 0, at: 'y', command: 'echo', plan: planPath(s.id) }) + '\n');
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /logged exit 0 for S0/, 'a 0 from another command is not the stage\'s exit');
  fs.appendFileSync(exits, JSON.stringify({ stage: 'S0', code: 0, at: 'y', command: 'true', plan: '/elsewhere/plan.md' }) + '\n');
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /logged exit 0 for S0/, 'a 0 logged for another plan is not this plan\'s');
  // (a plan the session-start hook had moved to the next session's path keeps its exits by its title; another title does not)
  const titleOfPlan = (fs.readFileSync(planPath(s.id), 'utf8').match(/^# +(.+?)\s*$/m) || [])[1];
  fs.appendFileSync(exits, JSON.stringify({ stage: 'S0', code: 0, at: 'y', command: 'true', plan: '/moved/from/plan.md', title: 'another plan' }) + '\n');
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /logged exit 0 for S0/, 'a 0 logged under another plan\'s title is not this plan\'s');
  fs.appendFileSync(exits, JSON.stringify({ stage: 'S0', code: 0, at: 'y', command: 'true', plan: '/moved/from/plan.md', title: titleOfPlan }) + '\n');
  assert.ok(titleOfPlan && !/logged exit 0 for S0/.test(String(planGate(s.id, s.file, REPOS, next, TOOLKIT))), 'a 0 logged at the plan\'s earlier path, under its title, is this plan\'s');
  fs.writeFileSync(exits, fs.readFileSync(exits, 'utf8').split('\n').filter((l) => !l.includes('/moved/from/')).join('\n'));
  // (a plan's title is its head's "# " line, never one inside a fence: an untitled plan has none)
  assert.equal(planTitle('Status: open\n```sh\n# a comment\n```\n# Log\n'), '# Log'.slice(2), 'an untitled plan\'s title is its first unfenced "# " line');
  assert.equal(planTitle('Status: open\n```sh\n# a comment\n```\n'), null, 'a fenced "# " line is no title');
  const passedPlan = fs.readFileSync(planPath(s.id), 'utf8');
  fs.writeFileSync(planPath(s.id), passedPlan.replace('Stage: S1', 'Stage: S1\nDeviation (2026-12-04): S1 first, S0 left'));
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /logged exit 0 for S0/, 'a piece\'s Deviation naming a stage never waives its exit');
  fs.writeFileSync(planPath(s.id), passedPlan + 'Deviation (2026-12-04): exit S0: the person ruled it closed\n');
  assert.equal(planGate(s.id, s.file, REPOS, next, TOOLKIT), null, 'an exit waiver in its own form does');
  fs.writeFileSync(planPath(s.id), passedPlan);
  fs.appendFileSync(exits, JSON.stringify({ stage: 'S0', code: 0, at: 'y', command: 'true', plan: planPath(s.id) }) + '\n');
  assert.equal(planGate(s.id, s.file, REPOS, next, TOOLKIT), null, 'a logged 0 of the stage\'s own command, for this plan, passes the stage');
  fs.writeFileSync(planPath(s.id), STAGED('x\nStage: S0').replace('`false` | y', '`false` | done'));
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /logged exit 0 for S1/, '"done" in a row is refused without a logged 0');
  fs.rmSync(exits, { force: true });
  // the order (§D 28, the person 2026-12-13): stages ordered by what they unblock, then impact for their size, never by
  // what is in flight; the edges live in Needs only
  const ORDERED = (rows) => `| Stage | Goal | Measure | Exit | Needs | Unblocks | Impact | Size |\n|---|---|---|---|---|---|---|---|\n${rows}`;
  const PAIR = ORDERED('| S0 base | a | m | `true` | – | – | upkeep | 5 |\n| S1 next | b | m | `false` | S0 | session other | aim | 1 |\n');
  const ORDER = (table, cur, goal = `x\nStage: ${cur}`, extra = '') => STAGED(goal, extra).replace(TABLE, table).replace('## Current stage: S0', `## Current stage: ${cur}`);
  fs.writeFileSync(planPath(s.id), ORDER(PAIR, 'S0'));
  assert.equal(planGate(s.id, s.file, REPOS, next, TOOLKIT), null, 'the current stage is the top-ranked unblocked one');
  fs.writeFileSync(planPath(s.id), ORDER(PAIR, 'S1'));
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /top-ranked unblocked one, S0 \(unblocks 1[^]*S1 is blocked by S0/, 'a current stage that is not the top-ranked unblocked one is refused');
  fs.writeFileSync(planPath(s.id), ORDER(PAIR, 'S1', 'x\nStage: S1', 'Deviation (2026-12-13): order S1: the person ruled it\n'));
  assert.equal(planGate(s.id, s.file, REPOS, next, TOOLKIT), null, 'an order Deviation passes');
  // the next stage opens on the phase checkout of what it needs, not on its exit alone (S94)
  const outs = (...lines) => fs.writeFileSync(exits, lines.map((o) => JSON.stringify({ stage: 'S0', at: '2026-12-24T10:00:00.000Z', plan: planPath(s.id), ...o }) + '\n').join(''));
  fs.writeFileSync(planPath(s.id), ORDER(PAIR, 'S1'));
  outs({ code: 0, command: 'true', checkout: 'owed' });
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /phase checkout of S0 on record, which S1 needs: run bin\/status --checkout S0/, 'a stage is refused while one it needs exited with no phase checkout');
  assert.deepEqual(stageOrder(ORDER(PAIR, 'S1'), planPath(s.id), undefined, () => null).stages[1].blockedBy, ["S0's checkout"], 'the table says what blocks it');
  outs({ code: 0, command: 'true', checkout: 'owed' }, { kind: 'checkout' });
  assert.equal(planGate(s.id, s.file, REPOS, next, TOOLKIT), null, 'with the phase checkout on record the next stage opens');
  outs({ kind: 'checkout' });
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /S1 is blocked by S0/, 'a checkout line is never taken for an exit');
  outs({ code: 0, command: 'true' });
  assert.equal(planGate(s.id, s.file, REPOS, next, TOOLKIT), null, 'an exit logged before checkouts shipped owes none');
  fs.rmSync(exits, { force: true });
  // with nothing between them, impact for its size decides, never the row
  const FREE = ORDERED('| S0 base | a | m | `true` | – | – | upkeep | 5 |\n| S1 next | b | m | `false` | – | – | aim | 1 |\n');
  fs.writeFileSync(planPath(s.id), ORDER(FREE, 'S0'));
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /top-ranked unblocked one, S1 \(unblocks 0, impact ÷ size 3/, 'impact for its size ranks stages that unblock as much');
  // a speed stage counts every stage still to run as needing it, so it is never left to the end (the person, 2026-12-15)
  const SPEED = ORDERED('| S0 base | a | m | `true` | – | – | aim | 1 |\n| S1 mid | b | m | `false` | S0 | – | aim | 1 |\n| S2 fast | c | m | `false` | – | – | speed | 3 |\n');
  fs.writeFileSync(planPath(s.id), ORDER(SPEED, 'S0'));
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /top-ranked unblocked one, S2 \(unblocks 2/, 'a speed stage ranks before the stages it makes faster');
  fs.writeFileSync(planPath(s.id), ORDER(SPEED, 'S2'));
  assert.equal(planGate(s.id, s.file, REPOS, next, TOOLKIT), null, 'a speed stage may be current ahead of a stage that unblocks one');
  fs.writeFileSync(planPath(s.id), ORDER(ORDERED('| S0 base | a | m | `true` | S1 | – | upkeep | 5 |\n| S1 next | b | m | `false` | S0 | – | aim | 1 |\n'), 'S0'));
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /a cycle of needs, S0 → S1 → S0/, 'a needs cycle is refused');
  fs.writeFileSync(planPath(s.id), ORDER(PAIR.replace('| S0 | session other', '| S7 | session other'), 'S0'));
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /S1 needs S7, which is no stage of the table/, 'a Needs entry naming an unknown stage is refused');
  fs.writeFileSync(planPath(s.id), ORDER(PAIR.replace('| – | – | upkeep | 5 |', '| – | S1 | upkeep | 5 |'), 'S0'));
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /S0's Unblocks names S1: one stage names another only in Needs/, 'a stage named in Unblocks is refused');
  fs.writeFileSync(planPath(s.id), ORDER(PAIR.replace('| upkeep | 5 |', '| high | 2 |'), 'S0'));
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /S0's Impact: speed, aim, stage or upkeep[^]*S0's Size: its appetite in days, 1, 3, 5, 10/, 'Impact and Size are on their scales');
  fs.writeFileSync(planPath(s.id), ORDER(PAIR.replace('| Needs | Unblocks | Impact | Size |', '| Needs | x | y | z |'), 'S0'));
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /Unblocks, Impact, Size column\(s\)/, 'a table that orders its stages carries all four columns');
  fs.writeFileSync(planPath(s.id), STAGED('x\nStage: S0'));
  assert.equal(planGate(s.id, s.file, REPOS, next, TOOLKIT), null, 'an old plan without the columns is not refused');
  assert.match(orderWarning(fs.readFileSync(planPath(s.id), 'utf8')), /no Needs, Unblocks, Impact, Size columns: order not checked/, 'an old plan warns');
  // one numbering in run order (§D 28, the person 2026-12-15): another prefix, or a number going down, is refused
  assert.deepEqual(numberingGaps('| Stage | G |\n|---|---|\n| S0 a | x |\n| S1 b | x |\n\n## Backlog\n| Stage | G |\n|---|---|\n| S2 c | x |\n# Log\n| Stage | G |\n| S0 old | x |\n'), [], 'S0, S1, then the Backlog\'s S2 passes, and the Log is not read');
  assert.match(numberingGaps('| Stage | G |\n|---|---|\n| S0 a | x |\n| P1 b | x |\n').join(), /stage "P1": every stage is S<n>/, 'a stage with another prefix is refused');
  assert.match(numberingGaps('| Stage | G |\n|---|---|\n| S2 a | x |\n\n## Backlog\n| Stage | G |\n|---|---|\n| S1 b | x |\n').join(), /S1 comes after S2: number the stages in the order they run/, 'a number going down, across the table and the Backlog, is refused');
  assert.deepEqual(numberingGaps('| Front | G |\n|---|---|\n| F2 a | x |\n| F1 b | x |\n'), [], 'a table not headed Stage is not read');
  fs.writeFileSync(planPath(s.id), ORDER(PAIR.replace('| S1 next |', '| P1 next |'), 'S0'));
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /stage "P1": every stage is S<n>/, 'the plan gate refuses it');
  // a report it needs, while open, blocks a stage: skipped, never ranked lower
  const REPORTED = ORDER(ORDERED('| S0 base | a | m | `true` | report abcdef12 | – | aim | 1 |\n| S1 next | b | m | `false` | – | – | upkeep | 10 |\n'), 'S0');
  assert.equal(stageOrder(REPORTED, planPath(s.id), [], () => 'open').top, 'S1', 'a stage whose report is open is blocked');
  assert.equal(stageOrder(REPORTED, planPath(s.id), [], () => null).top, 'S0', 'a settled report blocks nothing');
  assert.deepEqual(stageOrder(REPORTED.replace('report abcdef12', 'person: the go, to publish'), planPath(s.id), [], () => null).stages[0].blockedBy, ['person: the go, to publish'], 'a stage that waits on a person is blocked');
  // the review's fixes (2026-12-13)
  // a Backlog stage may be needed: not done, so what needs it is blocked, and it needs no exit command
  const BACKLOGGED = ORDER(PAIR.replace('| S0 | session other', '| S5 (after land) | session other'), 'S0') + '\n## Backlog\n| Stage | Goal | Measure | Exit | Needs |\n|---|---|---|---|---|\n| S5 later | e | m | written when it opens | S0 |\n';
  fs.writeFileSync(planPath(s.id), BACKLOGGED);
  assert.equal(planGate(s.id, s.file, REPOS, next, TOOLKIT), null, 'a Needs entry may name a Backlog stage, with a note in parentheses');
  assert.deepEqual(stageOrder(BACKLOGGED, planPath(s.id), [], () => null).stages[1].blockedBy, ['S5'], 'a Backlog stage is never done: what needs it is blocked');
  assert.deepEqual(stageOrder(BACKLOGGED, planPath(s.id), [], () => null).stages[0].dependents, ['S5', 'S1'], 'a Backlog stage that needs a stage counts among its dependents');
  // a report blocks while open or routed; an id not in the store is a gap; main unread warns, never blocks
  const REP = (state) => stageOrder(REPORTED, planPath(s.id), [], () => state);
  assert.equal(REP('routed').top, 'S1', 'a routed report blocks');
  assert.match(REP('missing').gaps.join('\n'), /S0 needs report abcdef12, which bin\/report's store does not have/, 'a report not in the store is refused, never a silent block');
  assert.equal(REP('missing').top, 'S0', 'a report not in the store does not block');
  assert.ok(REP('unread').top === 'S0' && /report abcdef12 not judged: main unread/.test(REP('unread').warnings.join()), 'main unread warns and does not block');
  const ev = (o) => ({ v: 2, tool: 'tools/x', where: 'tools/x/a.mjs', at: 1, project: 'p', ...o });
  const store = (evs, unread = '') => () => ({ all: fold(evs, []), unread });
  assert.equal(reportState('abcdef12', store([ev({ kind: 'open', id: 'abcdef12' }), { kind: 'triage', id: 'abcdef12', class: 'ruling', at: 2 }])), 'routed', 'a report awaiting a ruling is routed');
  assert.equal(reportState('abcdef12', store([])), 'missing', 'an id the store lacks is missing');
  assert.equal(reportState('abcdef12', store([ev({ kind: 'open', id: 'abcdef12' })], 'origin/main not found')), 'unread', 'an open report with main unread is unread');
  assert.equal(reportState('abcdef12', store([ev({ kind: 'open', id: 'abcdef12' }), ev({ kind: 'open', id: '12345678' }), { kind: 'close', id: 'abcdef12', why: 'dup', same: '12345678', at: 3 }])), 'open', 'a duplicate follows the report it duplicates');
  // the count goes through a waived stage
  const THROUGH = ORDER(ORDERED('| S0 base | a | m | `true` | – | – | aim | 1 |\n| S1 mid | b | m | `true` | S0 | – | aim | 1 |\n| S2 top | c | m | `true` | S1 | – | aim | 1 |\n'), 'S0', 'x\nStage: S0', 'Deviation (2026-12-13): exit S1: the person ruled it\n');
  assert.deepEqual(stageOrder(THROUGH, planPath(s.id), [], () => null).stages[0].dependents, ['S2'], 'the dependents count goes through a waived stage');
  // a top stage the plan calls done, its exit unlogged: log or waive it, never "make it current"
  const TODAY = STAGED('x\nStage: S1').replace(TABLE, '| Stage | Goal | Measure | Exit | Today | Needs | Unblocks | Impact | Size |\n|---|---|---|---|---|---|---|---|---|\n| S0 base | a | m | `true` | done | – | – | aim | 1 |\n| S1 next | b | m | `false` | y | S0 | – | aim | 1 |\n').replace('## Current stage: S0', '## Current stage: S1');
  fs.writeFileSync(planPath(s.id), TODAY);
  const told = String(planGate(s.id, s.file, REPOS, next, TOOLKIT));
  assert.ok(/logged exit 0 for S0[^]*or a waiver, "Deviation \(<date>\): exit <stage>/.test(told) && !/make S0 current/.test(told), `a stage called done with no logged exit is told to log or waive it\n${told}`);
  // the current stage blocked with nothing unblocked is warned
  assert.match(stageOrder(ORDER(ORDERED('| S0 base | a | m | `true` | person: the go | – | aim | 1 |\n'), 'S0'), planPath(s.id), [], () => null).warnings.join(), /S0 is blocked by person: the go, and no stage is unblocked/, 'a blocked current stage with nothing unblocked warns');
  // one owner for the outside Unblocks, one reader of a column
  assert.deepEqual(stageOrder(ORDER(PAIR, 'S0'), planPath(s.id), [], () => null).stages[1].outside, [{ kind: 'session', id: 'other' }], 'stageOrder owns the outside Unblocks list');
  assert.equal(exitCommand({ cells: { '**Exit** (command)': '`true`' } }), 'true', 'a column is read by one reader, its header in markup or with a note');
  fs.writeFileSync(planPath(s.id), PLAN_TEXT);
  // the run itself, read from the transcript: a pasted line can be written after the fact
  const unrun = session([user('go'), edit('a.mjs', 200)], { checked: false });
  fs.writeFileSync(planPath(unrun.id), PLAN_TEXT);
  assert.match(String(planGate(unrun.id, unrun.file, REPOS, next, TOOLKIT)), /a bin\/check run in \//, 'no run in the transcript: the pasted line is not taken');
  unrun.clean();
  const late = session([user('go'), edit('a.mjs', 200), withId(call('Bash', { command: `cd ${TOOLKIT} && bin/check 2>&1 | tail -3` }), 'late1'), checkResult('late1', '== 1 FAILED (detail above each):')], { checked: false });
  fs.writeFileSync(planPath(late.id), PLAN_TEXT);
  assert.equal(planGate(late.id, late.file, REPOS, next, TOOLKIT), null, 'a check after the first edit is read from the transcript: nothing to write');
  late.clean();
  // the advised filter keeps the closing line of a red run with several failures, which `tail -2` cut (2026-12-20)
  {
    const red = 'step a ok\n== 3 FAILED (detail above each):\n  - s_one\n  - s_two\n  - s_three\n';
    const run = (filter) => spawnSync('sh', ['-c', filter], { input: red, encoding: 'utf8' }).stdout;
    const advised = (() => { const u = session([user('go'), edit('a.mjs', 200)], { checked: false }); fs.writeFileSync(planPath(u.id), PLAN_TEXT); const t = String(planGate(u.id, u.file, REPOS, next, TOOLKIT)); u.clean(); return t; })().match(/bin\/check --quick 2>&1 \| ([^`]+)`/)?.[1] || '';
    assert.equal(advised, `sed -En '/${CHECK_TAIL}/,$p'`, 'the plan gate advises the filter that keeps the closing line');
    assert.doesNotMatch(run('tail -2'), /FAILED/, 'tail -2 loses the closing line past one failure');
    // every closing line the credit reads, the filter keeps: bin/check's RED ending and a project's toolkit gates line too
    const ends = ['green (quick)', 'RED: the commit messages above (reword them with git commit --amend, then check again)', 'toolkit gates: 2 RED', 'toolkit gates: green'];
    for (const out of [run(advised), ...ends.map((e) => spawnSync('sh', ['-c', advised], { input: `x ok\n${e}\n`, encoding: 'utf8' }).stdout)]) {
      assert.match(out, /^(== 3 FAILED|green \(quick\)|RED: the commit|toolkit gates: )/, `the advised filter keeps the closing line: ${out}`);
      const p = session([dated(withId(call('Bash', { command: `bin/check --quick 2>&1 | ${advised}` }), 'ct1')), dated(checkResult('ct1', out)), user('go'), edit('a.mjs', 200)], { checked: false });
      fs.writeFileSync(planPath(p.id), PLAN_TEXT);
      assert.equal(planGate(p.id, p.file, REPOS, next, TOOLKIT), null, `the filtered run counts: ${out}`);
      p.clean();
    }
  }
  const bg = session([dated(withId(call('Bash', { command: 'bin/check', run_in_background: true }), 'bg1')), dated(checkResult('bg1', 'Command running in background with ID: b1.')), harness('<task-notification>\n<tool-use-id>bg1</tool-use-id>\n<status>completed</status>\n</task-notification>'), user('go'), edit('a.mjs', 200)], { checked: false });
  fs.writeFileSync(planPath(bg.id), PLAN_TEXT);
  assert.equal(planGate(bg.id, bg.file, REPOS, next, TOOLKIT), null, 'a background run counts once its notification says it ended');
  bg.clean();
  // a foreground run past the tool's timeout is moved to the background, and its message says so in other words
  // (20 Nov 2026: the gate dropped such a run and an edit waited an hour for a check it had already had)
  const moved = session([dated(withId(call('Bash', { command: 'bin/check 2>&1 | tail -12', timeout: 600000 }), 'mv1')), dated(checkResult('mv1', 'Command did not complete within its 600s timeout and was moved to the background (ID: b2). Output is being written to: /tmp/b2.output.')), harness('<task-notification>\n<tool-use-id>mv1</tool-use-id>\n<status>completed</status>\n</task-notification>'), user('go'), edit('a.mjs', 200)], { checked: false });
  fs.writeFileSync(planPath(moved.id), PLAN_TEXT);
  assert.equal(planGate(moved.id, moved.file, REPOS, next, TOOLKIT), null, 'a run the timeout moved to the background counts once its notification says it ended');
  moved.clean();
  // and the tool's other wordings, after partial output too (22 Nov 2026: none matched, so a green quick check never counted)
  for (const said of ['Command was moved to the background (ID: b3) after running for 180s. Output is being written to: /tmp/b3.output.',
    'Command was moved to the background (ID: b3) so that a message that arrived while it was running can reach you; it was not interrupted.',
    'Command was manually backgrounded by user with ID: b3. Output is being written to: /tmp/b3.output.',
    '29 passed.\nCommand was moved to the background (ID: b3) after running for 180s. Output is being written to: /tmp/b3.output.']) {
    const start = [dated(withId(call('Bash', { command: 'bin/check --quick 2>&1 | tail -2' }), 'mv2')), dated(checkResult('mv2', said))];
    const ended = session([...start, harness('<task-notification>\n<tool-use-id>mv2</tool-use-id>\n<status>completed</status>\n</task-notification>'), user('go'), edit('a.mjs', 200)], { checked: false });
    fs.writeFileSync(planPath(ended.id), PLAN_TEXT);
    assert.equal(planGate(ended.id, ended.file, REPOS, next, TOOLKIT), null, `a run moved to the background counts once it ended: ${said}`);
    ended.clean();
    const going = session([...start, user('go'), edit('a.mjs', 200)], { checked: false });
    fs.writeFileSync(planPath(going.id), PLAN_TEXT);
    assert.match(String(planGate(going.id, going.file, REPOS, next, TOOLKIT)), /a bin\/check run in/, `and not before it ended: ${said}`);
    going.clean();
    // a run a signal ended proves nothing (exit 144, killed); a red that ran to its end is still a run
    for (const [note, counts] of [['<status>failed</status>\n<summary>Background command "check" failed with exit code 144</summary>', false], ['<status>killed</status>', false], ['<status>failed</status>\n<summary>Background command "check" failed with exit code 1</summary>', true]]) {
      const done = session([...start, harness(`<task-notification>\n<tool-use-id>mv2</tool-use-id>\n${note}\n</task-notification>`), user('go'), edit('a.mjs', 200)], { checked: false });
      fs.writeFileSync(planPath(done.id), PLAN_TEXT);
      if (counts) assert.equal(planGate(done.id, done.file, REPOS, next, TOOLKIT), null, `a red that ran to its end counts: ${said}`);
      else assert.match(String(planGate(done.id, done.file, REPOS, next, TOOLKIT)), /a bin\/check run in/, `a run a signal ended never counts: ${note}`);
      done.clean();
    }
  }
  // each repo's own check, in that repo: another repo's run, or reading the check's helper, is not one
  const other = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'gates-other-')));
  const away = session([dated(withId(call('Bash', { command: `cd ${other} && bin/check` }), 'o1')), dated(checkResult('o1', '== all green')), dated(withId(call('Bash', { command: 'sed -n 20,40p bin/check-lib.sh' }), 'o2')), dated(checkResult('o2', 'green() {')), user('go'), edit('a.mjs', 200)], { checked: false });
  fs.writeFileSync(planPath(away.id), PLAN_TEXT);
  assert.match(String(planGate(away.id, away.file, [TOOLKIT, other], next, TOOLKIT)), new RegExp(`a bin/check run in ${TOOLKIT.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`), "another repo's check, and reading check-lib.sh, are not this repo's run");
  away.clean();
  // a repo with no bin/check of its own owes no run (the edit is written in `other` itself: edit() joins
  // onto the toolkit, so the work was never there and the test passed with the gate unfixed)
  const bare = session([user('go'), call('Edit', { file_path: path.join(other, 'doc.md'), old_string: 'a', new_string: Array(200).fill('b').join('\n') })], { checked: false });
  fs.writeFileSync(planPath(bare.id), PLAN_TEXT);
  const bareGaps = String(planGate(bare.id, bare.file, [TOOLKIT, other], next, TOOLKIT));
  assert.match(bareGaps, /a bin\/check run in /, 'the toolkit, which has one, still owes its run');
  assert.ok(!bareGaps.includes(`a bin/check run in ${other}`), 'a repo with no bin/check owes no run');
  bare.clean();
  // work only in a repo with no bin/check owes no check's closing line under Before either
  const only = session([user('go'), { ...call('Edit', { file_path: path.join(other, 'doc.md'), old_string: 'a', new_string: Array(200).fill('b').join('\n') }), cwd: other }], { checked: false });
  fs.writeFileSync(planPath(only.id), PLAN_TEXT.replace('## Before\ngreen\n', '## Before\n'));
  const onlyNext = { name: 'Edit', input: { file_path: path.join(other, 'e.md'), old_string: 'a', new_string: 'b' } };
  const onlyOut = String(planGate(only.id, only.file, [other], onlyNext, other));
  // unfixed, this returned the plan's gaps naming the closing line; fixed, the plan is complete
  assert.ok(!/closing line under Before/.test(onlyOut), 'no repo with a check, no closing line owed: ' + onlyOut);
  only.clean();
  // a check run by its path, or after a `cd` joined by `;` or in `( )`, is that repo's
  for (const cmd of [`${other}/bin/check`, `cd ${other}; bin/check`, `(cd ${other}; bin/check)`]) {
    const p = session([dated(withId(call('Bash', { command: cmd }), 'q1')), dated(checkResult('q1', 'green')), user('go'), edit('a.mjs', 200)], { checked: false });
    fs.writeFileSync(planPath(p.id), PLAN_TEXT);
    assert.match(String(planGate(p.id, p.file, [TOOLKIT, other], next, TOOLKIT)), /a bin\/check run in/, `"${cmd}" is the other repo's check, not this one's`);
    p.clean();
  }
  fs.rmSync(other, { recursive: true, force: true });
  // reading the check, or one run in a folder the gate cannot read, credits no repo
  for (const cmd of ['cat bin/check bin/check-lib.sh', 'cd "$X" && bin/check', 'cd - && bin/check']) {
    const p = session([dated(withId(call('Bash', { command: cmd }), 'r1')), dated(checkResult('r1', 'green() {\ngreen')), user('go'), edit('a.mjs', 200)], { checked: false });
    fs.writeFileSync(planPath(p.id), PLAN_TEXT);
    assert.match(String(planGate(p.id, p.file, REPOS, next, TOOLKIT)), /a bin\/check run in/, `"${cmd}" is not this repo's run`);
    p.clean();
  }
  // a project's check ends in its own words
  // (and bin/check's own, stopped by a commit message the amend will reword: report e6eb9cc0)
  for (const end of ['== all green', '== FAILURES above', 'RED', 'toolkit gates: green', 'toolkit gates: 2 RED', 'RED: the commit messages above (reword them with git commit --amend, then check again)']) {
    const p = session([dated(withId(call('Bash', { command: 'bin/check' }), 'p1')), dated(checkResult('p1', end)), user('go'), edit('a.mjs', 200)], { checked: false });
    fs.writeFileSync(planPath(p.id), PLAN_TEXT.replace('green\n', end + '\n'));
    assert.equal(planGate(p.id, p.file, REPOS, next, TOOLKIT), null, `a project's closing line "${end}" counts`);
    p.clean();
  }
  fs.writeFileSync(planPath(s.id), PLAN_TEXT);
  assert.equal(planGate(s.id, s.file, REPOS, next, TOOLKIT), null);
  s.clean();
});

test('plan gate: a small session passes, and skill-evals copies are never gated', () => {
  const s = session([edit('a.mjs')]);
  assert.equal(planGate(s.id, s.file, REPOS, { name: 'Edit', input: { file_path: path.join(TOOLKIT, 'b.mjs'), old_string: 'a', new_string: 'b' } }, TOOLKIT), null);
  s.clean();
  const big = session([edit('a.mjs', 500)]);
  process.env.TOOLKIT_EVAL_COPY = '/tmp/copy';
  assert.equal(planGate(big.id, big.file, REPOS, { name: 'Edit', input: { file_path: path.join(TOOLKIT, 'b.mjs'), old_string: 'a', new_string: 'b' } }, TOOLKIT), null);
  delete process.env.TOOLKIT_EVAL_COPY;
  big.clean();
});

test('review gate: full-size edits are reviewed once per batch, at the push, never at a turn\'s end; a fresh review after them clears it', () => {
  const push = (x, id) => planGate(x.id, x.file, REPOS, { id, name: 'Bash', input: { command: 'git push' } }, TOOLKIT);
  const s = session([user('build it'), edit('a.mjs', 200)]);
  assert.equal(stopGate(s.id, s.file, REPOS, 'Done.'), null, 'a turn with full-size edits ends without a review demand (maintainer-decreed 2026-12-03)');
  assert.match(push(s, 'v1'), /^Not pushed: 200 lines[\s\S]*Explore, never a fork/, 'the push of that work is refused until a review runs');
  assert.match(push(s, 'v2'), /Mediums and Lows too/, 'a review leaves no Medium or Low behind (toolkit-standard §D 13)');
  s.clean();
  const forked = session([user('build it'), edit('a.mjs', 200), review({ subagent_type: 'fork' })]);
  assert.match(push(forked, 'v3'), /^Not pushed/, 'a fork shares the reasoning, so it is not a review');
  forked.clean();
  const fixed = session([user('build it'), edit('a.mjs', 200), withId(review(), 'v0'), checkResult('v0', ANSWERS), edit('a.mjs', 3)]);
  assert.equal(push(fixed, 'v4'), null, 'a small fix after the review needs no second one');
  assert.equal(stopGate(fixed.id, fixed.file, REPOS, DONE + '\nDocs: README.md still right.'), null);
  fixed.clean();
  // a test's own lines carry no risk of their own: a change made only of tests is not full-size
  const tests = session([user('pin it'), edit('tools/claude-hooks/test-mixed.mjs', 300), edit('skills/x/tests/cases.md', 300), edit('tools/test-a.mjs', 300), edit('tools/b/test-c.mjs', 300), edit('tools/b/test-d.mjs', 300)]);
  assert.equal(size(advance(tests.id, tests.file, REPOS).since).full, false, 'five test files, 1500 lines: small');
  assert.equal(push(tests, 'v5'), null, 'and pushed without a review');
  tests.clean();
  const mixed = session([user('fix it'), edit('tools/claude-hooks/test-mixed.mjs', 300), edit('a.mjs', 101)]);
  assert.match(push(mixed, 'v6'), /^Not pushed: 101 lines[\s\S]*lines: tools\/claude-hooks\/test-mixed\.mjs \(300\), a\.mjs \(101\)/, 'the code beside them is counted alone, and the review still covers the tests');
  mixed.clean();
});

test('review rounds: the review that opens a tree\'s third round is refused until its prompt names the root cause the findings share and every reader of the fact', () => {
  // two repos of their own, each with real worktrees, so a tree is one that exists and its state is read from it
  const git = gitIn;
  const mk = (name) => {
    const r = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), name)));
    spawnSync('git', ['init', '-q', r]); git(r, 'commit', '-q', '--allow-empty', '-m', 'x');
    // each tree holds a tracked a.mjs, which the steps change
    for (const t of ['w1', 'w2', 'w3']) { const d = path.join(r, '.claude/worktrees', t); git(r, 'worktree', 'add', '-q', '-b', `worktree-${t}`, d); fs.writeFileSync(path.join(d, 'a.mjs'), 'a\n'); git(d, 'add', 'a.mjs'); git(d, 'commit', '-q', '-m', 'a'); }
    return r;
  };
  const R = mk('rounds-a-'), R2 = mk('rounds-b-'), RS = [R, R2];
  const W = (t, r = R) => path.join(r, '.claude/worktrees', t);
  let k = 0;
  const at = ticking();
  const touch = (t, r = R) => fs.appendFileSync(path.join(W(t, r), 'a.mjs'), `x${k++}\n`);
  const ed = (t, lines = 5) => at({ type: 'assistant', cwd: R, message: { content: [{ type: 'tool_use', id: `e${k++}`, name: 'Edit', input: { file_path: path.join(W(t), 'a.mjs'), old_string: 'a', new_string: Array(lines).fill('b').join('\n') } }] } });
  const rv = (id, prompt, msg) => { const rec = at(withId(review({ prompt }), id)); if (msg) rec.message.id = msg; return rec; };
  const on = (t, id, extra = '', msg) => rv(id, `Review the diff in ${W(t)}${extra}`, msg);
  const next = (prompt, id = 'next') => ({ id, name: 'Agent', input: { description: 'Review the fix', subagent_type: 'Explore', prompt } });
  const ROOT = '\nRoot cause: both findings came from deriving the slot twice; the derive now has one owner.\nClass: the slot; readers a.mjs:3 (fixed), b.mjs:9 (reads the derived one)';
  // a session the test feeds a step at a time, the tree changed on disk between steps
  const flow = () => { const s = session([user('fix it')]); return { ...s, add: (...recs) => { fs.appendFileSync(s.file, recs.map((r) => JSON.stringify(r)).join('\n') + '\n'); return advance(s.id, s.file, RS); }, gate: (prompt, cwd = R) => planGate(s.id, s.file, RS, next(prompt), cwd) }; };

  // reviewers in parallel are one round; only a review after the tree changed opens the next
  const s = flow();
  touch('w1'); s.add(on('w1', 'p1'), on('w1', 'p2'), on('w1', 'p3'));
  assert.equal(s.gate(`Review ${W('w1')}`), null, 'three reviewers, the tree unchanged: one round');
  assert.equal(planGate(s.id, s.file, RS, { id: 'fx1', name: 'Agent', input: { description: 'Fix the review findings', prompt: `Fix the finding in ${W('w1')}` } }, R), null, 'a round-1 fix brief needs no Class: line');
  touch('w1'); const r2 = s.add(on('w1', 'q1')).rounds[W('w1')];
  assert.equal(r2.n, 2, 'changed since: round 2');
  assert.equal(r2.opens?.length, 2, "each round's open time is kept, so a piece counts only the rounds opened since it started (lessonGaps)");
  assert.ok(Date.parse(r2.opens[0]) < Date.parse(r2.opens[1]) && r2.opens[1] === r2.last, 'in order, the last the latest round');
  assert.equal(s.gate(`Review ${W('w1')}`), null, 'a parallel reviewer of round 2, the tree unchanged, joins it');
  touch('w1');
  assert.match(String(s.gate(`Review ${W('w1')}`)), /^Third review round of w1:[\s\S]*Root cause:/, 'two rounds, the tree changed, a third without a root cause: refused');
  assert.match(String(s.gate(`Review ${W('w1')}\nRoot cause: tbd`)), /^Third review round/, 'a placeholder is not a root cause');
  // report a26788bc: fixes made in the session have no fix brief, so the review itself names every reader of the fact
  const [cause, cls] = ROOT.trim().split('\n');
  assert.match(String(s.gate(`Review ${W('w1')}\n${cause}`)), /^Third review round of w1:[\s\S]*Class:/, 'a root cause without its class: refused');
  assert.match(String(s.gate(`Review ${W('w1')}\n${cls}`)), /^Third review round of w1:/, 'a class without its root cause: refused');
  assert.equal(s.gate(`Review ${W('w1')}${ROOT}`), null, 'with its root cause and its class named, the third round runs');
  assert.equal(s.gate(`Review ${W('w2')}`), null, 'another tree has its own rounds');
  assert.equal(s.gate(`Review ${W('w1', R2)}`), null, 'one name in another repo is another tree');
  assert.match(String(s.gate('Review branch worktree-w1')), /^Third review round of w1:/, 'a tree named by its branch is the same tree');
  // report 06c3bbee: a fix brief after the second round names every reader of the fact, else refused
  const fix = (prompt, description = 'Fix the review findings') => planGate(s.id, s.file, RS, { id: 'fx', name: 'Agent', input: { description, subagent_type: 'general-purpose', prompt } }, R);
  const CLS = '\nClass: currentColor provenance; readers a.mjs:3 (fixed), b.mjs:9 (fixed), c.mjs:2 (reads no colour)';
  assert.match(String(fix(`Fix the finding in ${W('w1')}`)), /^Fix brief after 2 review rounds of w1:[\s\S]*Class:/, 'a round-2 fix brief without Class: is refused');
  assert.match(String(fix(`Fix the finding in ${W('w1')}\nClass: tbd`)), /^Fix brief after/, 'a placeholder is not a class');
  assert.equal(fix(`Fix the finding in ${W('w1')}${CLS}`), null, 'with its Class: line, it runs');
  assert.equal(fix(`Fix the finding in ${W('w2')}`), null, 'a tree with no second round is untouched');
  assert.equal(fix(`Write the docs in ${W('w1')}`, 'Write the docs'), null, 'an agent that names no fix is untouched');
  // review of 6f9d9e03: naming a second tree hides none; word-bounded verbs; an Explore agent is no fixer
  assert.equal(s.add(on('w1', 'q2b', `\n${cause}`)).rounds[W('w1')].n, 2, 'read from the transcript, a review with no class is not counted either');
  assert.equal(s.gate(`Review ${W('w1')}\n${cause}\nClass: none — two unrelated typos in the docs`), null, 'findings that share no fact say so');
  s.add(on('w1', 'q3', ROOT));
  assert.equal(s.gate(`Review ${W('w1')}`), null, 'w1 unchanged since its third round opened');
  assert.match(String(fix(`Fix the finding in ${W('w1')} and ${W('w2')}`)), /^Fix brief after 2 review rounds of w1/, 'naming another tree as well does not dodge the Class: line');
  assert.equal(fix(`Update ${W('w1')}`, 'Update the test fixtures'), null, '"fixtures" is no fix');
  assert.equal(fix(`Log in ${W('w1')}`, 'Log the IP address'), null, '"IP address" is no fix');
  assert.match(String(fix(`Apply in ${W('w1')}`, 'Apply the findings')), /^Fix brief after/, '"apply the findings" is a fix');
  assert.equal(planGate(s.id, s.file, RS, { id: 'fe', name: 'Agent', input: { description: 'Find where to fix', subagent_type: 'Explore', prompt: `Find where to fix in ${W('w1')}` } }, R), null, 'an Explore agent is read-only, never a fixer');
  s.clean();

  // what changed is read from the tree, never pieced together from the transcript
  const sub = flow();
  touch('w1'); sub.add(on('w1', 's1', '', 'M1'));
  touch('w1'); // a subagent writes while the message's reviewers start
  assert.equal(sub.add(ed('w1'), on('w1', 's2', '', 'M1')).rounds[W('w1')].n, 1, "a subagent's write between parallel reviewers of one message: still one round");
  sub.clean();
  const failed = flow();
  touch('w1'); failed.add(on('w1', 'f1'));
  const bad = ed('w1');
  assert.equal(failed.add(bad, result(bad.message.content[0].id, true), on('w1', 'f2')).rounds[W('w1')].n, 1, 'a failed Edit changed nothing: no new round');
  failed.clean();
  const script = flow();
  touch('w1'); script.add(on('w1', 'g1'));
  touch('w1'); // a script run from the main checkout writes into the tree
  assert.equal(script.add(at(call('Bash', { command: `node gen.mjs ${W('w1')}` })), on('w1', 'g2')).rounds[W('w1')].n, 2, "a script's write into the tree, from the main checkout: a new round");
  script.clean();
  const commit = flow();
  touch('w1'); commit.add(on('w1', 'h1'));
  touch('w1'); git(W('w1'), 'add', '-A'); git(W('w1'), 'commit', '-q', '-m', 'fix');
  assert.equal(commit.add(at(call('Bash', { command: 'git commit -am fix' })), on('w1', 'h2')).rounds[W('w1')].n, 2, 'a commit in the same call, the tree clean again: a new round');
  commit.clean();
  const old = flow();
  fs.writeFileSync(statePath(old.id), JSON.stringify({ version: 4, rounds: { [W('w2')]: [{ id: 'a', at: Date.now() }, { id: 'b', at: Date.now() }] }, rootless: [] }));
  touch('w2');
  assert.equal(old.add(on('w2', 'o1')).rounds[W('w2')].n, 1, 'a round of the old shape is dropped as the state loads, never read as one: the next review opens round 1');
  old.clean();

  // only trees that exist: an English word is no tree; a branch git lists is one wherever its folder is
  git(R, 'worktree', 'add', '-q', '-b', 'worktree-wb', path.join(R, 'wb'));
  const bare = { since: { files: {} }, rounds: {} };
  assert.deepEqual(reviewedTrees(bare, next('a worktree-isolated agent reviews it'), RS), [], 'a word is not a tree');
  assert.deepEqual(reviewedTrees(bare, next('Review branch worktree-wb'), RS), [path.join(R, 'wb')], 'a branch git worktree list shows');
  fs.renameSync(path.join(R, 'wb'), path.join(R, 'wb-gone'));
  assert.deepEqual(reviewedTrees(bare, next('Review branch worktree-wb'), RS), [], 'a branch whose folder was deleted without git worktree remove is no tree');
  fs.renameSync(path.join(R, 'wb-gone'), path.join(R, 'wb'));
  assert.deepEqual(reviewedTrees(bare, next(`Review ${W('w9')}`), RS), [], 'a folder that is not there is no tree');
  assert.deepEqual(reviewedTrees(bare, { input: { prompt: 'Review it', note: `${W('w2')}` } }, RS), [W('w2')], 'any string the input holds');
  assert.deepEqual(reviewedTrees(bare, next('Review the branch:\nworktree-w2'), RS), [W('w2'), W('w2', R2)], 'a branch at the start of a line, read from the text, not its JSON escape (in both repos that have it, neither reviewed yet)');

  // several named: only those changed since their round, one with no round counting as changed; none changed, all of them
  const cmp = flow();
  cmp.add(on('w2', 'c0')); touch('w1'); cmp.add(on('w1', 'c1')); touch('w1'); cmp.add(on('w1', 'c2')); touch('w1');
  assert.match(String(cmp.gate(`Review ${W('w1')}; compare with ${W('w2')}, which is not part of it`)), /^Third review round of w1:/, 'the changed tree is the one reviewed');
  assert.equal(cmp.add(rv('c3', `Review ${W('w2')} against ${W('w1')}${ROOT}`)).rounds[W('w2')].n, 1, 'the tree named only for comparison, unchanged, opens no round');
  cmp.clean();
  const sigOf = (t) => treeSig(W(t));
  const one = { since: { files: {} }, total: { files: {} }, rounds: { [W('w1')]: { n: 1, last: '', sig: sigOf('w1'), ids: [], msgs: [] } } };
  assert.deepEqual(reviewedTrees(one, next(`Review ${W('w3')} beside ${W('w1')}`), RS), [W('w3')], 'a named tree with no round is not dropped beside one with a round');
  const still = { ...one, rounds: { ...one.rounds, [W('w3')]: { n: 1, last: '', sig: sigOf('w3'), ids: [], msgs: [] } }, since: { files: { [path.join(W('w2'), 'a.mjs')]: 5 } } };
  assert.deepEqual(reviewedTrees(still, next(`Review ${W('w3')} beside ${W('w1')}`), RS), [W('w3'), W('w1')], 'several named, none changed: all of them, each joining its open round');

  // untracked files: every one, by its stat, whoever wrote it
  const news = flow();
  touch('w1'); news.add(on('w1', 'l1'));
  fs.writeFileSync(path.join(W('w1'), 'agent.mjs'), 'b'); // an agent's new file, in no transcript the session reads
  assert.equal(news.add(on('w1', 'l2')).rounds[W('w1')].n, 2, "an agent's new file in the tree: a new round");
  news.clean();
  const closed = flow();
  fs.writeFileSync(path.join(W('w2'), 'n.mjs'), 'b');
  closed.add(at(call('Write', { file_path: path.join(W('w2'), 'n.mjs'), content: 'b' })), on('w2', 'z1'));
  const stFile = statePath(closed.id), kept = JSON.parse(fs.readFileSync(stFile, 'utf8'));
  fs.writeFileSync(stFile, JSON.stringify({ ...kept, total: { files: {}, wide: [] }, since: { files: {}, wide: [] } })); // a piece closed: its count empties
  assert.equal(closed.add(on('w2', 'z2')).rounds[W('w2')].n, 1, 'closing a piece of work does not move the tree: the same round');
  closed.clean();
  // a fetch moves the branch's ahead/behind count, not the tree
  const base = git(R, 'rev-parse', '--abbrev-ref', 'HEAD').stdout.trim();
  git(W('w3'), 'branch', `--set-upstream-to=${base}`);
  const before = treeSig(W('w3'));
  git(R, 'commit', '-q', '--allow-empty', '-m', 'upstream moves');
  assert.equal(treeSig(W('w3')), before, 'the upstream moving is not a change to the tree');

  // a refused review stays refused at its own hook, whatever a sibling with its root cause clears
  const sib = flow();
  touch('w1'); sib.add(on('w1', 'b1')); touch('w1'); sib.add(on('w1', 'b2')); touch('w1');
  sib.add(on('w1', 'bA', '', 'M3'), on('w1', 'bB', ROOT, 'M3'));
  assert.match(String(planGate(sib.id, sib.file, RS, { id: 'bA', name: 'Agent', input: { description: 'Review the fix', subagent_type: 'Explore', prompt: `Review the diff in ${W('w1')}` } }, R)), /^Third review round of w1:/, 'the sibling without a root cause is still refused');
  sib.clean();

  // the gate reads the call's message from the transcript, even a line still being written
  const part = flow();
  touch('w1'); part.add(on('w1', 'm1')); touch('w1'); part.add(on('w1', 'm2', '', 'M4')); touch('w1');
  fs.appendFileSync(part.file, JSON.stringify(on('w1', 'm3', '', 'M4')));
  assert.equal(planGate(part.id, part.file, RS, { id: 'm3', name: 'Agent', input: { description: 'Review the fix', subagent_type: 'Explore', prompt: `Review the diff in ${W('w1')}` } }, R), null, "a sibling of round 2's message joins it, its line not yet ended");
  part.clean();

  // none named: the worktrees its work is in, never a subagent's tree it never named
  const since = { since: { files: { [path.join(W('w3'), 'a.mjs')]: 5 } }, rounds: {} };
  assert.deepEqual(reviewedTrees(since, next('Review this diff'), RS), [W('w3')], "a review naming no tree counts against its work's worktree");
  assert.deepEqual(reviewedTrees({ ...since, agentTrees: [W('w3')] }, next('Review this diff'), RS), [], "but not against a subagent's tree");
  const gone = { since: { files: { [path.join(R, '.claude', 'worktrees', 'landed', 'a.mjs')]: 5 } }, rounds: { [path.join(R, '.claude', 'worktrees', 'landed')]: { n: 2, last: '', sig: 'x', ids: [], msgs: [] } } };
  assert.deepEqual(reviewedTrees(gone, next('Review this diff'), RS), [], 'a worktree since removed is no tree: a review of other work is never refused for it');

  // with no hook on the call (an older matcher), the third round runs but is never counted as a review; a push names only its own repo's
  // the session whose third round counts goes first: the refused one's unreviewed work is carried into the next session in its repo
  const fixed = flow();
  touch('w1'); fixed.add(ed('w1', 200), on('w1', 'k1'), result('k1', false)); touch('w1'); fixed.add(ed('w1', 200), on('w1', 'k2'), result('k2', false)); touch('w1'); fixed.add(ed('w1', 200), on('w1', 'k3', ROOT), checkResult('k3', MET('a.mjs:1')));
  fs.writeFileSync(planPath(fixed.id), PLAN_TEXT);
  assert.equal(planGate(fixed.id, fixed.file, RS, { id: 'push0', name: 'Bash', input: { command: `cd ${W('w1')} && bin/land` } }, W('w1')), null, 'named, it counts: the work lands');
  fixed.clean();
  const ran = flow();
  touch('w1'); ran.add(ed('w1', 200), on('w1', 'k1')); touch('w1'); ran.add(ed('w1', 200), on('w1', 'k2')); touch('w1'); ran.add(ed('w1', 200), on('w1', 'k3'));
  fs.writeFileSync(planPath(ran.id), PLAN_TEXT);
  assert.match(String(planGate(ran.id, ran.file, RS, { id: 'push1', name: 'Bash', input: { command: `cd ${W('w1')} && bin/land` } }, W('w1'))), /^Not pushed[\s\S]*A review launched on w1 was not counted: Third review round of w1/, 'refused in the transcript: still owed at the push of w1, and why said');
  assert.doesNotMatch(String(planGate(ran.id, ran.file, RS, { id: 'push2', name: 'Bash', input: { command: `cd ${W('w2')} && bin/land` } }, W('w2'))), /not counted/, 'a push of another tree does not');
  ran.clean();
  for (const r of RS) fs.rmSync(r, { recursive: true, force: true });
});

test('feedback gate: a turn that ran a review ends with the toolkit question answered', () => {
  const s = session([user('build it'), edit('a.mjs', 200), review()]);
  assert.match(stopGate(s.id, s.file, REPOS, 'Done.'), /"Toolkit:" and a line starting "Open:"/);
  assert.match(stopGate(s.id, s.file, REPOS, 'Done.\n**Toolkit:** nothing'), /^Reviewed full-size work ends with a line starting "Measure:" and a line starting "Open:"/);
  assert.match(stopGate(s.id, s.file, REPOS, 'Done.\nMeasure: 3 → 0\n**Toolkit:** nothing'), /^Reviewed full-size work ends with a line starting "Open:"/, 'the end-to-end measure, run again, closes the work (top-down, 14 Nov)');
  assert.equal(stopGate(s.id, s.file, REPOS, 'Done.\n\nMeasure: 3 of 9 differ → 0.\n**Toolkit:** nothing; checked the standards.\nOpen: nothing.\nDocs: README.md still right.'), null);
  s.clean();
});

/* A scratch repo with one commit, for the gates that read git. */
function repo() {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'repo-')));
  const git = (...a) => spawnSync('git', ['-C', dir, ...a], { encoding: 'utf8' });
  fs.writeFileSync(path.join(dir, 'base.mjs'), 'x\n');
  git('init', '-q'); git('add', '.'); git('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'base');
  return dir;
}

test('feedback gate: a background review is waited on until its notification comes back', () => {
  const launched = { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'r1', content: [{ type: 'text', text: 'Async agent launched successfully.' }] }] } };
  const lines = [user('build it'), edit('a.mjs', 200), withId(review(), 'r1'), launched];
  const s = session(lines);
  assert.equal(stopGate(s.id, s.file, REPOS, 'Reviewers are running.'), null, 'a review still running has not closed the work');
  fs.appendFileSync(s.file, JSON.stringify({ type: 'user', origin: { kind: 'task-notification' }, message: { content: '<task-notification>\n<tool-use-id>r1</tool-use-id>\n<status>completed</status>' } }) + '\n');
  assert.match(stopGate(s.id, s.file, REPOS, 'Done.'), /^Reviewed full-size work ends/, 'once it reports, the close is owed');
  s.clean();
  // one that reports mid-turn is recorded as a queued attachment, not a user message
  const m = session([user('build it'), edit('a.mjs', 200), withId(review(), 'r2'), { ...launched, message: { content: [{ ...launched.message.content[0], tool_use_id: 'r2' }] } },
    { type: 'attachment', attachment: { type: 'queued_command', prompt: '<task-notification>\n<tool-use-id>r2</tool-use-id>\n<status>completed</status>' } }]);
  assert.match(stopGate(m.id, m.file, REPOS, 'Done.'), /^Reviewed full-size work ends/);
  m.clean();
  // one stopped and resumed by a message reports under the resume's call: its agent id closes it (2026-12-15: a push refused for a review long done)
  const r = session([user('build it'), edit('a.mjs', 200), withId(review(), 'r3'), { ...launched, message: { content: [{ ...launched.message.content[0], tool_use_id: 'r3', content: [{ type: 'text', text: 'Async agent launched successfully.\nagentId: a1b2c3' }] }] } }]);
  assert.equal(stopGate(r.id, r.file, REPOS, 'Reviewers are running.'), null);
  fs.appendFileSync(r.file, JSON.stringify({ type: 'user', origin: { kind: 'task-notification' }, message: { content: '<task-notification>\n<task-id>a1b2c3</task-id>\n<tool-use-id>resume9</tool-use-id>\n<status>completed</status>' } }) + '\n');
  assert.match(stopGate(r.id, r.file, REPOS, 'Done.'), /^Reviewed full-size work ends/, 'the resumed review closes by its agent id');
  r.clean();
});

test('worktrees: each is its own repo; bin/land is its push; its reviewers diff from where it left main', () => {
  assert.equal(isPush('bin/land'), true);
  assert.equal(isPush('cd /repo/.claude/worktrees/w1 && bin/land 2>&1 | tail -5'), true);
  assert.equal(isPush('bin/land --queue'), false, 'listing the queue sends nothing');
  assert.equal(isPush('bin/land worktree-x --queue-later'), true, 'only bin/land --queue itself is a listing');
  assert.equal(isPush('bin/train ready'), true, 'marking a front ready for the train is its push');
  assert.equal(isPush('cd /repo && bin/train run --now'), true, 'a train run lands');
  assert.equal(isPush('bin/train status; bin/train next'), false, 'reading the train sends nothing');
  // report 0ff417e7: a withdraw only leaves the queue; each segment is judged alone, the exact word only
  assert.equal(isPush('bin/land --withdraw'), false, 'a withdraw sends nothing');
  assert.equal(isPush('cd /repo/.claude/worktrees/w1 && bin/land worktree-w1 --withdraw 2>&1 | tail -3'), false, 'a withdraw naming its branch');
  assert.equal(isPush('bin/land --withdraw && git push'), true, 'a push beside it is still one');
  assert.equal(isPush('bin/land --withdraw; bin/land'), true, 'a land beside it is still one');
  assert.equal(isPush('bin/land --queue; bin/land'), true, 'a land beside a listing is still one');
  assert.equal(isPush('bin/land --queue-x'), true, 'only --queue itself lists');
  assert.equal(isPush('bin/land --withdraw-x'), true, 'only --withdraw itself withdraws');
  assert.equal(isPush('bin/land #--withdraw'), true, 'a comment is not an argument');
  assert.equal(isPush('bin/land >--withdraw'), true, 'a redirect target is not an argument');
  assert.equal(isPush('bin/land --withdraw `bin/land`'), true, 'a land inside backticks is still one');
  assert.equal(isPush('bin/land --withdraw $(bin/land)'), true, 'a land inside $( ) is still one');
  // the independent review's commands: an escaped quote bareShell misreads, a quoted or continued name, a land run through another word
  assert.equal(isPush("bin/land 2>\\'; echo \\' --withdraw"), true, 'a backslash never earns the exemption');
  assert.equal(isPush("bin/land''"), true, 'an empty quote glued to the name is still bin/land');
  assert.equal(isPush('bin/land\\\n--withdraw'), true, 'a continued line never earns the exemption');
  for (const c of ['{ bin/land; }', '! bin/land', 'exec bin/land', 'env X=1 bin/land', 'X=1 bin/land', 'echo x | xargs bin/land']) assert.equal(isPush(c), true, c);
  assert.equal(isPush('bin/land --withdraw >x;bin/land'), true, 'a redirect target stops at the separator');
  assert.equal(isPush('bin/land 2>&1 --withdraw'), false, 'a redirect before the word does not split the segment');
  for (const c of ['sed -n 1,5p bin/land', 'grep x bin/land', 'cat bin/land | head', 'command -v bin/land', 'node --test tools/shared/test-land.mjs']) assert.equal(isPush(c), false, `reading the script is no land: ${c}`);
  // the second review: a wrapper, a flag's value, a shell keyword, land.mjs run directly
  for (const c of ['xargs -n 1 bin/land', 'env -u X bin/land', 'timeout 600 bin/land', 'nice bin/land', 'sh bin/land', 'if true; then bin/land; fi', 'for x in 1; do bin/land; done', 'node tools/shared/land.mjs']) assert.equal(isPush(c), true, c);
  assert.equal(isPush('node tools/shared/land.mjs --withdraw'), false, 'land.mjs withdrawing is no push');
  // report 587d6582: land.mjs named as an argument, or parsed by node --check, is no land
  for (const c of ['node --check tools/shared/land.mjs', 'node -c tools/shared/land.mjs', 'grep x tools/shared/land.mjs', 'git diff tools/shared/land.mjs', 'cat tools/shared/land.mjs', 'sed -n 1p tools/shared/land.mjs']) assert.equal(isPush(c), false, `land.mjs named, not run: ${c}`);
  for (const c of ['bin/land', 'node tools/shared/land.mjs', 'cd x && bin/land', 'node --check x.mjs; bin/land', 'node --trace-warnings tools/shared/land.mjs']) assert.equal(isPush(c), true, `still a land: ${c}`);
  const W1 = path.join(TOOLKIT, '.claude/worktrees/w1');
  const s = session([user('build it'), edit('.claude/worktrees/w1/a.mjs', 200)]);
  fs.writeFileSync(planPath(s.id), PLAN_TEXT);
  assert.match(planGate(s.id, s.file, REPOS, { id: 'l1', name: 'Bash', input: { command: `cd ${W1} && bin/land` } }, W1), /^Not pushed/, "the worktree's unreviewed work does not land");
  assert.equal(planGate(s.id, s.file, REPOS, { id: 'l2', name: 'Bash', input: { command: 'git push' } }, TOOLKIT), null, "nor does it hold a push of the main checkout, another repo");
  assert.match(String(planGate(s.id, s.file, REPOS, { id: 'l3', name: 'Bash', input: { command: 'bin/land worktree-w1' } }, TOOLKIT)), /^Not pushed/, 'a branch named from the main checkout is its worktree');
  assert.match(String(planGate(s.id, s.file, REPOS, { id: 'l4', name: 'Bash', input: { command: 'bin/land w1' } }, TOOLKIT)), /^Not pushed/, 'and so is its work name');
  assert.match(String(planGate(s.id, s.file, REPOS, { id: 'l5', name: 'Bash', input: { command: `bin/land ${W1}` } }, TOOLKIT)), /^Not pushed/, 'and its folder');
  assert.match(String(planGate(s.id, s.file, REPOS, { id: 'l7', name: 'Bash', input: { command: `cd ${W1} && bin/train ready` } }, W1)), /^Not pushed/, 'a front is marked ready for the train only reviewed');
  assert.match(String(planGate(s.id, s.file, REPOS, { id: 'l6', name: 'Bash', input: { command: `cd ${W1} && bin/land` } }, W1)), new RegExp(`git -C ${W1.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} diff \\$\\(git -C [^)]* merge-base origin/main HEAD\\)`), 'the reviewers see the committed work too');
  s.clean();
});

test('a repo that lands through bin/land is edited in a worktree; a session already editing its main checkout finishes there', () => {
  delete process.env.TOOLKIT_WORKTREES;
  try {
    const W = (id, file) => ({ id, name: 'Write', input: { file_path: path.join(TOOLKIT, file), content: 'x' } });
    const s = session([user('build it')]);
    const said = String(planGate(s.id, s.file, REPOS, W('r1', 'tools/x.mjs'), TOOLKIT));
    assert.match(said, /worked on in a worktree[\s\S]*bin\/worktree <work-name>[\s\S]*<folder>\/tools\/x\.mjs/, 'the edit is sent to a worktree, with the command and the path to use');
    assert.equal(planGate(s.id, s.file, REPOS, W('r2', '.claude/worktrees/w1/tools/x.mjs'), TOOLKIT), null, 'its worktree takes the edit');
    const long = (id, rel) => ({ id, name: 'Write', input: { file_path: path.join(TOOLKIT, rel), content: 'x\n'.repeat(300) } });
    assert.equal(planGate(s.id, s.file, REPOS, long('r3', '.claude/settings.local.json'), TOOLKIT), null, "however long, the checkout's own settings are not work: the repo ignores them");
    assert.equal(planGate(s.id, s.file, REPOS, long('r3b', '.git/info/exclude'), TOOLKIT), null, 'nor is its .git');
    assert.equal(planGate(s.id, s.file, REPOS, long('r3c', 'node_modules/x.js'), TOOLKIT), null, 'nor any file the repo ignores');
    assert.match(String(planGate(s.id, s.file, REPOS, long('r3d', '.claude/hooks/gate-test.sh'), TOOLKIT)), /worked on in a worktree/, "a tracked file under .claude, a repo's hook script, is work like any other: it goes to a worktree");
    assert.match(String(planGate(s.id, s.file, REPOS, { id: 'r4', name: 'Bash', input: { command: `echo x > ${path.join(TOOLKIT, 'tools/y.mjs')}` } }, TOOLKIT)), /worked on in a worktree/, 'a shell write too');
    const B = (id, command) => planGate(s.id, s.file, REPOS, { id, name: 'Bash', input: { command } }, TOOLKIT);
    { const said = String(B('w1', 'git worktree add -b p2-x /tmp/p2-x main')); assert.match(said, /^Not made: a worktree in .*bin\/worktree <work-name>/, said); }
    assert.match(String(B('w2', `cd ${TOOLKIT} && git -C . worktree add ../temp/x`)), /^Not made/, 'with -C too');
    assert.equal(B('w3', `git worktree add -b worktree-a ${path.join(TOOLKIT, '.claude/worktrees/a')} origin/main`), null, 'one in .claude/worktrees is the layout');
    assert.equal(B('w4', 'git worktree list'), null, 'listing is not making');
    assert.equal(B('w5', 'echo "git worktree add x"'), null, 'nor is quoting it');
    assert.match(String(planGate(s.id, s.file, REPOS, { id: 'w6', name: 'Bash', input: { command: 'git worktree add /tmp/y' } }, TOOLKIT, true)), /^Not made/, "a subagent's shell call is held too");
    assert.equal(B('w7', `git worktree add "${path.join(TOOLKIT, '.claude/worktrees/q')}"`), null, 'a quoted path in the layout is the layout');
    assert.equal(B('w8', `git worktree add --lock --reason wip ${path.join(TOOLKIT, '.claude/worktrees/r')}`), null, "an option's value is not the folder");
    assert.match(String(B('w9', 'GIT_DIR=.git git worktree add /tmp/z')), /^Not made/, 'an env prefix is still git');
    s.clean();
    const old = session([user('build it'), edit('tools/z.mjs', 3)]);
    assert.equal(planGate(old.id, old.file, REPOS, W('r5', 'tools/x.mjs'), TOOLKIT), null, 'a session that already edited the main checkout finishes there');
    old.clean();
  } finally { process.env.TOOLKIT_WORKTREES = 'off'; }
});

test('push gate: the review is handed the rules of the areas the push touches and the Rules: lines, to name what applies and is missing', () => {
  const s = session([user('build it'), edit('skills/humanizer/x.mjs', 200)]);
  fs.writeFileSync(planPath(s.id), PLAN_TEXT);
  const said = planGate(s.id, s.file, REPOS, { id: 'pr1', name: 'Bash', input: { command: 'git push' } }, TOOLKIT);
  assert.match(said, /^Not pushed/);
  assert.match(said, /each names every rule below that applies to the diff and no Rules: line lists/);
  assert.match(said, /standards\/skill-standard\.md — Part A: A · /);
  assert.match(said, /\n  Rules: /);
  s.clean();
});

test("push gate: a project's push is handed its rules, never a list of its commits as having no Rules: line (review, 2026-12-13)", () => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'brief-')));
  const g = (...a) => spawnSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' });
  g('init', '-q'); fs.writeFileSync(path.join(dir, 'a.scss'), 'a{}'); g('add', '.'); g('commit', '-q', '-m', 'base');
  g('update-ref', 'refs/remotes/origin/main', 'HEAD');
  fs.writeFileSync(path.join(dir, 'a.scss'), 'a{b:c}'); g('commit', '-q', '-am', 'project work');
  const said = rulesBrief(dir, [path.join(dir, 'a.scss')], [TOOLKIT, dir]);
  assert.match(said, /code-standard\.md/);
  assert.doesNotMatch(said, /no Rules: line|Rules: \(none given\)/);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('push gate: unreviewed full-size work is not pushed; reviewed or small work is', () => {
  assert.equal(isPush('git push'), true);
  assert.equal(isPush('cd x && git -C ~/a push origin main'), true);
  assert.equal(isPush('git -c core.x=1 --no-pager push'), true);
  assert.equal(isPush('echo "git push"; git status'), false);
  const small = session([user('fix it'), edit('a.mjs', 5)]);
  assert.equal(planGate(small.id, small.file, REPOS, { id: 'p0', name: 'Bash', input: { command: 'git push' } }, TOOLKIT), null);
  small.clean();
  const s = session([user('build it'), edit('a.mjs', 200)]);
  fs.writeFileSync(planPath(s.id), PLAN_TEXT);
  assert.match(planGate(s.id, s.file, REPOS, { id: 'p1', name: 'Bash', input: { command: 'git push' } }, TOOLKIT), /^Not pushed/);
  s.clean();
  for (const c of ['git push --dry-run', 'git push -n origin main', 'git push -n # then send', 'git push --dry-run; git push -n']) assert.equal(isPush(c), false, `sends nothing: ${c}`);
  for (const c of ['git push --dry-run && git push', 'git push -n; git -C /x push', 'git push origin main # -n', 'git push\nls -n']) assert.equal(isPush(c), true, `a real push in it: ${c}`);
  // a push only named is none; one beside its mention, or behind quotes the reader may misread, still is (report ff47615e)
  for (const c of ['echo git push', 'grep -rn git push docs', 'ls # then git push', "cat > a.py <<'E'\nx\nE = 1\ngit push\nE", 'printf git push | cat', `node -e 'x("a"); // a\ngit push'`]) assert.equal(isPush(c), false, `a mention: ${c}`);
  for (const c of ['echo done && git push', 'echo git push $(git push)', 'echo a | xargs git push', '# later\ngit push', String.raw`echo "a \" b # c" && git push`, 'echo hi\ngit push', 'X=$(echo a) git push', 'echo ${x/ #/-}; git push', 'echo git push | sh', 'echo git push | "$SHELL"', 'echo git push | "bash"', 'cat <<< hi; git push\ncat <<E\nhi\nE', 'eval $(echo git push)', '$(echo git push)', 'env echo; git push', "cat <<'E'\nx\nE = \"\nE\ngit push", "# don't wait\nls 'x' && git -C /b push", 'x=$(cat <<E\nhi\nE)\ngit push', "sh -c 'cat <<EOF\nx\nEOF'\ngit push\ncat <<EOF\ny\nEOF", "cat <<E.1\nit's\nE.1\ngit push\necho 'x'", "echo $$'a\\'; git push"]) assert.equal(isPush(c), true, `a push beside a mention: ${c}`);
  const elsewhere = repo();
  const o = session([user('build it'), edit('a.mjs', 200)]);
  assert.equal(planGate(o.id, o.file, [TOOLKIT, elsewhere], { id: 'p3', name: 'Bash', input: { command: `git -C ${elsewhere} push` } }, TOOLKIT), null, "another repo's push is not held back");
  assert.match(planGate(o.id, o.file, [TOOLKIT, elsewhere], { id: 'p5', name: 'Bash', input: { command: `git -C ${elsewhere} push -n && git push` } }, TOOLKIT), /^Not pushed/, 'the push that sends is the one judged, not a dry run before it');
  // two repos in one command: each is judged, in either order, in a cd or a -C, a land too
  for (const [k, c] of [`git -C ${elsewhere} push && git push`, `git push; git -C ${elsewhere} push`, `(cd ${elsewhere} && git push); git push`, `git -C ${elsewhere} push && bin/land`, `git -C ${elsewhere} push && nohup bin/land`, `cd ${elsewhere} && git -C "${TOOLKIT}" push`, `cd ${elsewhere} && T='${TOOLKIT}' && cd "$T" && git push`].entries()) assert.match(planGate(o.id, o.file, [TOOLKIT, elsewhere], { id: `two${k}`, name: 'Bash', input: { command: c } }, TOOLKIT) || 'let through', /^Not pushed/, c);
  assert.equal(planGate(o.id, o.file, [TOOLKIT, elsewhere], { id: 'two9', name: 'Bash', input: { command: `(cd ${elsewhere} && git push); git -C ${elsewhere} push` } }, TOOLKIT), null, 'two pushes of the repo that owes nothing');
  assert.equal(planGate(o.id, o.file, [TOOLKIT, elsewhere], { id: 'two10', name: 'Bash', input: { command: `git -C ${elsewhere}/$r push` } }, TOOLKIT), null, 'a folder only the shell knows is not taken for this one');
  o.clean(); fs.rmSync(elsewhere, { recursive: true, force: true });
  const launched = { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'r9', content: 'Async agent launched successfully.' }] } };
  const r = session([user('build it'), edit('a.mjs', 200), withId(review(), 'r9'), launched]);
  assert.match(planGate(r.id, r.file, REPOS, { id: 'p2', name: 'Bash', input: { command: 'git push' } }, TOOLKIT), /a review is still running/);
  fs.appendFileSync(r.file, JSON.stringify({ type: 'user', origin: { kind: 'task-notification' }, message: { content: '<task-notification>\n<tool-use-id>r9</tool-use-id>\n<result>' + ANSWERS + '</result>' } }) + '\n');
  assert.equal(planGate(r.id, r.file, REPOS, { id: 'p4', name: 'Bash', input: { command: 'git push' } }, TOOLKIT), null, 'reviewed and reported: pushed');
  r.clean();
});

test("a script's own writes are found on disk inside the call's span, and nothing outside it", () => {
  const dir = repo();
  const t0 = Date.now() - 5000;
  fs.writeFileSync(path.join(dir, 'old.mjs'), lines(300));
  fs.utimesSync(path.join(dir, 'old.mjs'), new Date(t0 - 60000), new Date(t0 - 60000)); // before the call: not its write
  fs.writeFileSync(path.join(dir, 'gen.mjs'), lines(150));
  const bash = { ...withId(call('Bash', { command: 'python3 gen.py' }), 'b1'), cwd: dir };
  const s = session([at(user('generate it'), t0 - 1000), at(bash, t0), at(result('b1', false), Date.now() + 1000)]);
  const st = advance(s.id, s.file, [dir]);
  assert.deepEqual(Object.keys(st.total.files), [path.join(dir, 'gen.mjs')]);
  assert.equal(st.total.files[path.join(dir, 'gen.mjs')], 150);
  assert.match(planGate(s.id, s.file, [dir], { id: 'b2', name: 'Bash', input: { command: `git -C ${dir} push` } }, dir), /^Not pushed: 150 lines/);
  s.clean(); fs.rmSync(dir, { recursive: true, force: true });
});

test("a script's writes followed by a review are that review's: the turn ends", () => {
  const dir = repo();
  try {
    const t0 = Date.now() - 5000;
    fs.writeFileSync(path.join(dir, 'gen.mjs'), lines(200));
    const s = session([at(user('generate it'), t0 - 1000), at({ ...withId(call('Bash', { command: 'node gen.js' }), 'b5'), cwd: dir }, t0), at(result('b5', false), Date.now() + 1000), at(review(), Date.now() + 2000)]);
    assert.match(stopGate(s.id, s.file, [dir], 'Done.', dir), /^Reviewed full-size work ends/);
    s.clean();
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a file written just before a shell call is not that call\'s, and a subagent\'s script before the review is the review\'s', () => {
  const dir = repo();
  try {
    const t0 = Date.now() - 3000;
    fs.writeFileSync(path.join(dir, 'new.mjs'), lines(60)); // the Write in the same message, landed before the Bash began
    const w = { ...withId(call('Write', { file_path: path.join(dir, 'new.mjs'), content: lines(60) }), 'w9'), cwd: dir };
    const s = session([at(user('go'), t0 - 1000), at(w, t0)]);
    const bash = { ...withId(call('Bash', { command: 'node test.mjs' }), 'b9'), cwd: dir };
    fs.appendFileSync(s.file, JSON.stringify(at(bash, t0 + 10)) + '\n');
    assert.equal(planGate(s.id, s.file, [dir], { id: 'b9', name: 'Bash', input: { command: 'node test.mjs' } }, dir), null);
    fs.appendFileSync(s.file, JSON.stringify(at(result('b9', false), Date.now() + 1000)) + '\n');
    assert.equal(advance(s.id, s.file, [dir]).total.files[path.join(dir, 'new.mjs')], 60, 'counted once, by the Write');
    s.clean();
    const r = session([at(user('go'), t0 - 1000), at(review(), Date.now() + 5000)]);
    const subs = path.join(r.file.replace(/\.jsonl$/, ''), 'subagents');
    fs.mkdirSync(subs, { recursive: true });
    fs.writeFileSync(path.join(dir, 'gen.mjs'), lines(150));
    fs.writeFileSync(path.join(subs, 'agent-x.jsonl'), [at({ ...withId(call('Bash', { command: 'node gen.js' }), 'b8'), cwd: dir }, t0), at(result('b8', false), Date.now() + 1000)].map((l) => JSON.stringify(l)).join('\n') + '\n');
    assert.equal(size(advance(r.id, r.file, [dir]).since).lines, 0);
    fs.rmSync(subs.replace(/\/subagents$/, ''), { recursive: true, force: true }); r.clean();
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a script over work already there counts only what it adds (a formatter over reviewed work)', async () => {
  const dir = repo();
  const base = path.join(dir, 'base.mjs');
  fs.writeFileSync(base, lines(200));
  const t0 = Date.now();
  // every time is set, none read off the clock: a file system that keeps mtimes to the second (CI's) failed this twice
  // on a write that landed within the call's own second
  fs.utimesSync(base, new Date(t0 - 10000), new Date(t0 - 10000));
  const s = session([at(user('format it'), t0 - 2000)]);
  assert.equal(planGate(s.id, s.file, [dir], { id: 'b2', name: 'Bash', input: { command: 'npx prettier --write .' } }, dir), null);
  fs.writeFileSync(base, lines(202));
  fs.utimesSync(base, new Date(t0 + 1000), new Date(t0 + 1000));
  fs.appendFileSync(s.file, [at({ ...withId(call('Bash', { command: 'npx prettier --write .' }), 'b2'), cwd: dir }, t0 - 1000), at(result('b2', false), t0 + 3000)].map((l) => JSON.stringify(l)).join('\n') + '\n');
  assert.equal(advance(s.id, s.file, [dir]).total.files[path.join(dir, 'base.mjs')], 2);
  // the script's write is kept for the Stop check, which the transcript alone would never show it
  const { ownUncommitted } = await import('./stop-items.mjs');
  assert.deepEqual(await ownUncommitted(s.file, [dir]), { [dir]: ['base.mjs'] }, "a file the session's script wrote is named while uncommitted");
  s.clean(); fs.rmSync(dir, { recursive: true, force: true });
});

test('small work one session leaves uncommitted is carried into the next session', () => {
  const dir = repo();
  const git = (...a) => spawnSync('git', ['-C', dir, ...a], { encoding: 'utf8' });
  fs.writeFileSync(path.join(dir, 'base.mjs'), lines(61));
  const editOf = (f, n) => call('Edit', { file_path: path.join(dir, f), old_string: 'x', new_string: lines(n) });
  const a = session([user('fix it'), editOf('base.mjs', 60)]);
  const b = session([user('more'), editOf('next.mjs', 60)]);
  const c = session([user('again'), editOf('other.mjs', 30)]);
  try {
    // the next edit is where the halves are measured together: it needs a plan once they are full-size
    const more = (x, id, f) => planGate(x.id, x.file, [dir], { id, name: 'Edit', input: { file_path: path.join(dir, f), old_string: 'x', new_string: 'y' } }, dir);
    assert.equal(stopGate(a.id, a.file, [dir], 'Fixed.', dir), null, 'small on its own');
    assert.equal(more(a, 'm0', 'base.mjs'), null, 'small on its own');
    assert.match(String(more(b, 'm1', 'next.mjs')), /^This work is full-size \(12\d lines\)/, 'the halves add up');
    assert.equal(planGate(b.id, b.file, [dir], { id: 'm2', name: 'Edit', input: { file_path: path.join(dir, 'next.mjs'), old_string: 'x', new_string: 'y' } }, os.tmpdir()), null, 'only in the repo the session works in');
    git('add', '.'); git('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'a');
    fs.appendFileSync(c.file, JSON.stringify(user('go on')) + '\n' + JSON.stringify(editOf('other.mjs', 20)) + '\n');
    assert.equal(stopGate(c.id, c.file, [dir], 'Done.', dir), null);
    assert.equal(more(c, 'm4', 'other.mjs'), null, "committed by its session: no longer anyone else's to review");
    assert.deepEqual(JSON.parse(fs.readFileSync(carryPath(), 'utf8')), {}, 'the carry file empties');
  } finally { for (const x of [a, b, c]) x.clean(); fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a carry file of the wrong shape is ignored, never crashes a gate', () => {
  fs.writeFileSync(carryPath(), JSON.stringify({ x: { at: Date.now(), files: null, wide: [] }, y: 3 })); // not-shared: the carry is in this suite's own state folder
  const s = session([user('go'), edit('a.mjs', 5)]);
  assert.equal(stopGate(s.id, s.file, REPOS, 'Done.', TOOLKIT), null);
  s.clean();
});

test('stop gates stay quiet on small work, and on a turn that only answered', () => {
  const small = session([user('fix it'), edit('a.mjs', 5)]);
  assert.equal(stopGate(small.id, small.file, REPOS, 'Fixed.'), null);
  small.clean();
  const answered = session([user('build it'), edit('a.mjs', 200), user('what did you change?')]);
  assert.equal(stopGate(answered.id, answered.file, REPOS, 'This.'), null);
  answered.clean();
});

test('the transcript is read from where the last call stopped, and a line still being written waits', () => {
  const s = session([user('go'), edit('a.mjs', 10)]);
  assert.equal(size(advance(s.id, s.file, REPOS).total).lines, 10);
  fs.appendFileSync(s.file, JSON.stringify(edit('b.mjs', 20)) + '\n' + JSON.stringify(edit('c.mjs', 30)).slice(0, 40));
  assert.equal(size(advance(s.id, s.file, REPOS).total).lines, 30, 'the half-written line is not read');
  fs.appendFileSync(s.file, JSON.stringify(edit('c.mjs', 30)).slice(40) + '\n');
  assert.equal(size(advance(s.id, s.file, REPOS).total).lines, 60);
  s.clean();
});

test('hooks.mjs speaks the gates in the harness forms: a deny before the tool, a block at Stop', () => {
  const s = session([user('build it'), edit('a.mjs', 200), review()]);
  const run = (mode, payload) => spawnSync('node', [path.join(HERE, 'hooks.mjs'), mode], { input: JSON.stringify(payload), encoding: 'utf8', env: { ...process.env, TOOLKIT_RULES: 'off' } });
  const pre = JSON.parse(run('edit', { session_id: s.id, transcript_path: s.file, cwd: TOOLKIT, tool_name: 'Edit', tool_input: { file_path: path.join(TOOLKIT, 'b.mjs'), old_string: 'a', new_string: 'b' } }).stdout).hookSpecificOutput;
  assert.equal(pre.permissionDecision, 'deny');
  const stop = JSON.parse(run('stop', { session_id: s.id, transcript_path: s.file, cwd: TOOLKIT, last_assistant_message: 'Done.' }).stdout);
  assert.equal(stop.decision, 'block');
  assert.match(stop.reason, /^Reviewed full-size work ends/, 'the block is the closing lines reviewed work owes');
  s.clean();
});

test("the harness's own records are not a person speaking: only its notification closes a running review", () => {
  const launched = { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'h1', content: 'Async agent launched successfully.' }] } };
  const note = '<task-notification>\n<tool-use-id>h1</tool-use-id>\n<status>completed</status>\n<result>' + ANSWERS + '</result>';
  const s = session([user('build it'), edit('a.mjs', 200), withId(review(), 'h1'), launched, harness('Stop hook feedback:\nReviewed full-size work ends'), harness('Base directory for this skill: x'), user(note)]);
  const push = (id) => planGate(s.id, s.file, REPOS, { id, name: 'Bash', input: { command: 'git push' } }, TOOLKIT);
  assert.match(push('h2'), /a review is still running/, "a person pasting a notification is not the harness's: the review still runs");
  fs.appendFileSync(s.file, JSON.stringify({ type: 'user', message: { content: note } }) + '\n');
  assert.equal(push('h3'), null, "the harness's notification closes it");
  s.clean();
});

test("a subagent's edits are the session's work; its own reviews are not", () => {
  const s = session([user('build it'), call('Agent', { description: 'Build it', prompt: 'x', subagent_type: 'general-purpose' })]);
  const dir = path.join(s.file.replace(/\.jsonl$/, ''), 'subagents');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'agent-1.jsonl'), [edit('a.mjs', 150), review()].map((l) => JSON.stringify(l)).join('\n') + '\n');
  // a subagent's edits are the session's to have reviewed before they leave; its own review covers nothing
  assert.match(planGate(s.id, s.file, REPOS, { id: 'sa1', name: 'Bash', input: { command: 'git push' } }, TOOLKIT), /^Not pushed: 150 lines/);
  fs.rmSync(path.dirname(dir), { recursive: true, force: true });
  s.clean();
});

test("a background agent's edits in its own worktree are not the session's; the session's own there are", () => {
  const s = session([user('build it'), call('Agent', { description: 'Build it', prompt: 'x', subagent_type: 'general-purpose' })]);
  const dir = path.join(s.file.replace(/\.jsonl$/, ''), 'subagents');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'agent-1.jsonl'), JSON.stringify(edit('.claude/worktrees/agent-x/a.mjs', 150)) + '\n');
  assert.equal(size(advance(s.id, s.file, REPOS).total).lines, 0);
  fs.rmSync(path.dirname(dir), { recursive: true, force: true });
  s.clean();
  const own = session([user('build it'), edit('.claude/worktrees/agent-x/a.mjs', 150)]);
  assert.equal(size(advance(own.id, own.file, REPOS).total).lines, 150);
  own.clean();
});

test("a background agent's work in a worktree it made itself (bin/worktree, no agent- name) is left to it until it lands", () => {
  const W = path.join(TOOLKIT, '.claude/worktrees/diag-x');
  const s = session([user('build it'), call('Agent', { description: 'Fix a cause', prompt: 'x', subagent_type: 'general-purpose' })]);
  const dir = path.join(s.file.replace(/\.jsonl$/, ''), 'subagents');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'agent-1.jsonl'), JSON.stringify(edit('.claude/worktrees/diag-x/a.mjs', 150)) + '\n');
  fs.writeFileSync(planPath(s.id), PLAN_TEXT);
  assert.equal(planGate(s.id, s.file, REPOS, { id: 'p0', name: 'Bash', input: { command: 'git push' } }, TOOLKIT), null, 'a push of the main checkout leaves an agent mid-work alone');
  assert.equal(planGate(s.id, s.file, REPOS, { id: 'p1', name: 'Write', input: { file_path: path.join(W, 'b.mjs'), content: lines(900) } }, W, true), null, 'and the plan gate lets it write its own tree');
  assert.match(String(planGate(s.id, s.file, REPOS, { id: 'p2', name: 'Bash', input: { command: `cd ${W} && bin/land` } }, W)), /^Not pushed/, 'but its branch never lands unreviewed');
  fs.rmSync(path.dirname(dir), { recursive: true, force: true });
  s.clean();
  const own = session([user('build it'), edit('.claude/worktrees/diag-x/a.mjs', 150)]);
  assert.equal(size(advance(own.id, own.file, REPOS).total).lines, 150, 'the session\'s own edits there still count');
  own.clean();
  // a review of other work does not clear an agent's tree it never named; one that names it does (review of the fix)
  const reviewOf = (text) => call('Agent', { description: 'Review it', prompt: text, subagent_type: 'Explore' });
  for (const [prompt, lands] of [['the diff in /elsewhere', false], [`the diff in ${W}-2`, false], [`the diff in ${W}.bak`, false], [`the diff in ${W}`, true], [`the diff in ${W}. Review it`, true]]) {
    const r = session([user('build it'), call('Agent', { description: 'Fix a cause', prompt: 'x', subagent_type: 'general-purpose' })]);
    const sd = path.join(r.file.replace(/\.jsonl$/, ''), 'subagents');
    fs.mkdirSync(sd, { recursive: true });
    fs.writeFileSync(path.join(sd, 'agent-1.jsonl'), JSON.stringify({ ...edit('.claude/worktrees/diag-x/a.mjs', 150), timestamp: '2026-01-01T00:00:00.000Z' }) + '\n');
    advance(r.id, r.file, REPOS);
    fs.appendFileSync(r.file, JSON.stringify({ ...reviewOf(prompt), timestamp: '2026-01-01T00:01:00.000Z' }) + '\n');
    fs.writeFileSync(planPath(r.id), PLAN_TEXT);
    const got = planGate(r.id, r.file, REPOS, { id: 'p3', name: 'Bash', input: { command: `cd ${W} && bin/land` } }, W);
    if (lands) assert.doesNotMatch(String(got), /changed since the last independent review/, 'a review that names the tree covers it');
    else assert.match(String(got), /^Not pushed/, 'a review of other work leaves the agent\'s lines owed');
    fs.rmSync(path.dirname(sd), { recursive: true, force: true }); r.clean();
  }
  // the plan gate asks the session for checks in its own repos only, never in an agent's tree
  { const s2 = session([user('build it'), call('Agent', { description: 'Fix a cause', prompt: 'x', subagent_type: 'general-purpose' })]);
    const sd2 = path.join(s2.file.replace(/\.jsonl$/, ''), 'subagents');
    fs.mkdirSync(sd2, { recursive: true });
    fs.writeFileSync(path.join(sd2, 'agent-3.jsonl'), JSON.stringify(edit('.claude/worktrees/diag-z/a.mjs', 150)) + '\n');
    advance(s2.id, s2.file, REPOS);
    fs.appendFileSync(s2.file, JSON.stringify(edit('tools/x.mjs', 150)) + '\n');
    const got2 = String(planGate(s2.id, s2.file, REPOS, { id: 'p9', name: 'Edit', input: { file_path: path.join(TOOLKIT, 'tools/y.mjs'), old_string: 'a', new_string: 'b\n'.repeat(10) } }, TOOLKIT));
    assert.match(got2, /full-size/, 'the session\'s own work is gated');
    assert.doesNotMatch(got2, /diag-z/, 'and no check is asked in the agent\'s tree');
    assert.equal(planGate(s2.id, s2.file, REPOS, { id: 'p10', name: 'Write', input: { file_path: path.join(os.tmpdir(), 'scratch-gate-x.txt'), content: 'x\n'.repeat(300) } }, TOOLKIT, true), null, 'an agent\'s scratch write is nobody\'s work');
    fs.rmSync(path.dirname(sd2), { recursive: true, force: true }); s2.clean(); }
  // a fork's edit in a tree the session writes in itself leaves it the session's
  const f = session([user('build it'), edit('.claude/worktrees/diag-y/a.mjs', 10), call('Agent', { description: 'Fork', prompt: 'x', subagent_type: 'fork' })]);
  const fd = path.join(f.file.replace(/\.jsonl$/, ''), 'subagents');
  fs.mkdirSync(fd, { recursive: true });
  fs.writeFileSync(path.join(fd, 'agent-2.jsonl'), JSON.stringify(edit('.claude/worktrees/diag-y/b.mjs', 300)) + '\n');
  assert.match(String(planGate(f.id, f.file, REPOS, { id: 'p11', name: 'Bash', input: { command: `cd ${path.join(TOOLKIT, '.claude/worktrees/diag-y')} && bin/land` } }, TOOLKIT)), /^Not pushed: 310 lines/, 'the session\'s own tree is never exempt');
  fs.rmSync(path.dirname(fd), { recursive: true, force: true }); f.clean();
});

test("the plan gate lets a subagent write its own worktree, and holds the session there", () => {
  const big = (id) => ({ id, name: 'Write', input: { file_path: path.join(TOOLKIT, '.claude/worktrees/agent-x/big.mjs'), content: Array(900).fill('b').join('\n') } });
  const s = session([user('build it')]);
  assert.equal(planGate(s.id, s.file, REPOS, big('w1'), TOOLKIT, true), null);
  assert.match(String(planGate(s.id, s.file, REPOS, big('w2'), TOOLKIT)), /plan/i);
  assert.match(String(planGate(s.id, s.file, REPOS, { id: 'w3', name: 'Write', input: { file_path: path.join(TOOLKIT, 'big.mjs'), content: Array(900).fill('b').join('\n') } }, TOOLKIT, true)), /plan/i, 'a subagent outside a worktree is held');
  s.clean();
});

test('a call that failed or was refused counts nothing, and the pending call is never counted twice', () => {
  const s = session([user('go'), withId(edit('a.mjs', 60), 'e1'), result('e1', true)]);
  assert.equal(size(advance(s.id, s.file, REPOS).total).lines, 0);
  s.clean();
  const t = session([user('go'), withId(edit('a.mjs', 60), 'e2')]);
  assert.equal(planGate(t.id, t.file, REPOS, { id: 'e2', name: 'Edit', input: { file_path: path.join(TOOLKIT, 'a.mjs'), old_string: 'a', new_string: Array(60).fill('b').join('\n') } }, TOOLKIT), null, '60 lines are 60, not 120');
  t.clean();
});

test('a rewrite counts the lines it changes, not the file it writes', () => {
  assert.equal(lineDiff('a\nb\nc\nd', 'a\nb\nX\nd'), 1);
  const dir = fs.mkdtempSync(path.join(TOOLKIT, '.gates-test-'));
  const f = path.join(dir, 'big.md');
  fs.writeFileSync(f, Array.from({ length: 300 }, (_, i) => `line ${i}`).join('\n'));
  // no opening check: a shell call's span is read from disk, and the file the test just wrote would be counted as its
  const s = session([user('go')], { checked: false });
  try { // inside the repo, so a failed run must not leave it behind
    const content = fs.readFileSync(f, 'utf8').replace('line 7', 'line seven');
    assert.equal(planGate(s.id, s.file, REPOS, { id: 'w1', name: 'Write', input: { file_path: f, content } }, TOOLKIT), null);
    fs.appendFileSync(s.file, JSON.stringify(withId(call('Write', { file_path: f, content }), 'w1')) + '\n');
    assert.equal(size(advance(s.id, s.file, REPOS).total).lines, 1);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); s.clean(); }
});

test('reviewed work names the READMEs that describe it and were left alone', () => {
  const s = session([user('build it'), edit('tools/claude-hooks/x.mjs', 200), review()]);
  assert.match(stopGate(s.id, s.file, REPOS, DONE), /"Docs:"[\s\S]*tools\/claude-hooks\/README\.md/);
  assert.equal(stopGate(s.id, s.file, REPOS, DONE + '\nDocs: tools/claude-hooks/README.md still right.'), null);
  s.clean();
  const t = session([user('build it'), edit('tools/claude-hooks/x.mjs', 200), edit('tools/claude-hooks/README.md', 3), review()]);
  assert.equal(stopGate(t.id, t.file, REPOS, DONE), null, 'a README updated with the work asks nothing');
  t.clean();
});

test('a typo fixed inside a long anchor is one line, even in a standard', () => {
  const anchor = Array.from({ length: 20 }, (_, i) => `rule ${i}`).join('\n');
  const s = session([user('fix'), call('Edit', { file_path: path.join(TOOLKIT, 'standards/code-standard.md'), old_string: anchor, new_string: anchor.replace('rule 3', 'rule three') })]);
  assert.equal(size(advance(s.id, s.file, REPOS).total).full, false);
  s.clean();
});

test('a call already in the transcript when its hook runs is still judged, and refused if it makes the work full', () => {
  const s = session([user('go'), edit('a.mjs'), edit('b.mjs'), edit('c.mjs'), withId(edit('d.mjs'), 'p4')]);
  assert.match(planGate(s.id, s.file, REPOS, { id: 'p4', name: 'Edit', input: { file_path: path.join(TOOLKIT, 'd.mjs'), old_string: 'a', new_string: 'b' } }, TOOLKIT), /full-size \(4 files\)/);
  assert.equal(size(advance(s.id, s.file, REPOS).total).files, 3, 'the refused call is taken back');
  s.clean();
});

test("a state written by an older gate is read afresh, never crashes the hook", () => {
  const s = session([user('go'), edit('a.mjs', 5)]);
  fs.writeFileSync(statePath(s.id), JSON.stringify({ version: 2, offsets: {}, total: { files: {}, wide: [] }, since: { files: {}, wide: [] }, owed: true }));
  assert.equal(stopGate(s.id, s.file, REPOS, 'Done.'), null);
  s.clean();
});

test("the last gate's state is carried forward: a long session is never re-read from its start", () => {
  const s = session([user('go'), edit('a.mjs', 5)]);
  const size0 = fs.statSync(s.file).size;
  fs.writeFileSync(statePath(s.id), JSON.stringify({ version: 3, offsets: { [s.file]: size0 }, total: { files: {}, wide: [] }, since: { files: {}, wide: [] }, checks: { x: true }, checkedAt: '2026-11-01T00:00:00.000Z', firstEdit: '2026-11-01T00:00:00.000Z' }));
  const st = advance(s.id, s.file, REPOS);
  assert.equal(st.version, 4);
  assert.equal(size(st.total).files, 0, 'what the carried offset already read is not read again');
  assert.deepEqual(st.checkedAt, {}, "the new fields start empty");
  s.clean();
});

test('read afresh, work a closed plan ended is not counted again', () => {
  const s = session([user('go'), { ...edit('a.mjs', 200), timestamp: '2029-12-31T00:00:00.000Z' }, user('next'), { ...edit('b.mjs', 3), timestamp: '2030-01-02T00:00:00.000Z' }]);
  const done = planPath(s.id).replace(/\.md$/, `-${Date.parse('2030-01-01T00:00:00.000Z')}.done.md`);
  fs.writeFileSync(done, PLAN_TEXT);
  const st = advance(s.id, s.file, REPOS);
  assert.deepEqual(Object.keys(st.total.files).map((f) => path.basename(f)), ['b.mjs'], 'only the edit after the close counts');
  fs.rmSync(done); s.clean();
});

test("the work's first edit is the earliest, though a subagent's file is read after the session's", () => {
  const at = (rec, t) => ({ ...rec, timestamp: t });
  const s = session([at(user('go'), '2030-01-01T00:00:00.000Z'), at(withId(call('Bash', { command: 'bin/check' }), 'k1'), '2030-01-01T00:05:00.000Z'), at(checkResult('k1'), '2030-01-01T00:05:01.000Z'), at(edit('a.mjs', 5), '2030-01-01T00:10:00.000Z')], { checked: false });
  const dir = path.join(s.file.replace(/\.jsonl$/, ''), 'subagents');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'agent-x.jsonl'), JSON.stringify(at(edit('b.mjs', 5), '2030-01-01T00:01:00.000Z')) + '\n');
  const st = advance(s.id, s.file, REPOS);
  assert.equal(st.firstEdit[TOOLKIT], '2030-01-01T00:01:00.000Z', "the subagent's earlier edit, so the check after it needs late:");
  fs.rmSync(dir.replace(/\/subagents$/, ''), { recursive: true, force: true }); s.clean();
});

test('the Docs gate names the guides that cite a rule the work changed, and only those', () => {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'citing-')));
  const git = (...a) => spawnSync('git', ['-C', root, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' });
  const std = path.join(root, 'standards/code-standard.md');
  fs.mkdirSync(path.dirname(std)); fs.mkdirSync(path.join(root, 'docs'));
  fs.writeFileSync(std, '# Code\n\n1. **One.** a\n\n2. **Two.** b\n');
  fs.writeFileSync(path.join(root, 'README.md'), 'See code-standard rule 2.\n');
  fs.writeFileSync(path.join(root, 'docs/guide.md'), 'See code-standard rule 1.\n');
  fs.writeFileSync(path.join(root, 'notes.md'), 'See code-standard rule 2.\n');
  git('init', '-q'); git('add', '.'); git('commit', '-qm', 'base');
  fs.writeFileSync(std, '# Code\n\n1. **One.** a\n\n2. **Two.** b, changed\n');
  const st = { firstEdit: { [root]: new Date(Date.now() + 60e3).toISOString() }, docs: [], total: { files: { [std]: 1 } } };
  assert.deepEqual(citing(st, root), [`${path.join(root, 'README.md')} (cites code-standard rule 2)`], 'rule 1 is unchanged and notes.md is no guide');
  assert.deepEqual(citing({ ...st, docs: [path.join(root, 'README.md')] }, root), [], 'a README the work touched is not named');
  assert.deepEqual(citing({ ...st, firstEdit: {} }, root), [], 'no first edit, no base to diff against');
  fs.rmSync(root, { recursive: true, force: true });
});

test("impact: a file sharing its name with another lists its own readers, not its twin's", async () => {
  const { impact } = await import('./impact.mjs');
  const [hooks, parity] = impact([path.join(HERE, 'gates.mjs'), path.join(TOOLKIT, 'tools/parity/gates.mjs')], [{ name: 'toolkit', dir: TOOLKIT }]);
  assert.ok(hooks.readers.includes('toolkit: tools/claude-hooks/hooks.mjs'), 'a relative import beside it');
  assert.ok(!hooks.readers.includes('toolkit: tools/parity/run.mjs'), "the twin's reader");
  assert.ok(parity.readers.includes('toolkit: tools/parity/run.mjs'));
});

test("a refused push names what changed since the last review, and a refused compound command says its other parts did not run", () => {
  const s = session([user('build it'), edit('a.mjs', 200)]);
  fs.writeFileSync(planPath(s.id), PLAN_TEXT);
  const plain = planGate(s.id, s.file, REPOS, { id: 'q1', name: 'Bash', input: { command: 'git push' } }, TOOLKIT);
  assert.match(plain, /Changed since the last review, lines: a\.mjs \(200\)/, 'the files the next review must cover, with their lines');
  assert.doesNotMatch(plain, /other parts/, 'a lone push has no other parts');
  assert.doesNotMatch(planGate(s.id, s.file, REPOS, { id: 'q2', name: 'Bash', input: { command: 'git push 2>&1 | tail -3' } }, TOOLKIT), /other parts/, 'a pipe is the push, not another part');
  assert.match(planGate(s.id, s.file, REPOS, { id: 'q3', name: 'Bash', input: { command: "printf 'after: x' >> plan.md && git commit -qm x && git push" } }, TOOLKIT), /None of this command's other parts ran/);
  s.clean();
});

test("a subagent's own bin/check run is credited; one in its worktree is not", () => {
  for (const [cwd, credited] of [[TOOLKIT, true], [path.join(TOOLKIT, '.claude/worktrees/agent-x1'), false]]) {
    const s = session([user('build it'), call('Agent', { description: 'Check it', prompt: 'run bin/check', subagent_type: 'general-purpose' })], { checked: false });
    const dir = path.join(s.file.replace(/\.jsonl$/, ''), 'subagents');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'agent-x1.jsonl'), [{ ...withId(call('Bash', { command: 'bin/check 2>&1 | tail -3' }), `sc-${cwd.length}`), cwd }, checkResult(`sc-${cwd.length}`, 'green')].map((l) => JSON.stringify(l)).join('\n') + '\n');
    fs.writeFileSync(planPath(s.id), PLAN_TEXT); // a plan, so what it still lacks is listed
    const said = String(planGate(s.id, s.file, REPOS, { id: `w-${cwd.length}`, name: 'Write', input: { file_path: path.join(TOOLKIT, 'big.mjs'), content: lines(300) } }, TOOLKIT));
    assert.equal(/a bin\/check run in/.test(said), !credited, credited ? "the subagent's run counts" : 'a run in its worktree checks another tree');
    fs.rmSync(dir.replace(/\/subagents$/, ''), { recursive: true, force: true }); s.clean();
  }
});

test('the plan gate says who holds the measuring lock when it asks for a bin/check run', async () => {
  const { hold, release } = await import('../shared/lock.mjs');
  assert.equal(await hold('eval.mjs --self'), true, 'a real lock, held here');
  const s = session([user('build it')], { checked: false });
  assert.match(String(planGate(s.id, s.file, REPOS, { id: 'lk', name: 'Write', input: { file_path: path.join(TOOLKIT, 'big.mjs'), content: lines(300) } }, TOOLKIT)), /measuring lock, now held by eval\.mjs --self/);
  release(); s.clean();
});

test("the plan gate names the session whose uncommitted work counts in this one's size", () => {
  const dir = repo();
  fs.writeFileSync(path.join(dir, 'base.mjs'), lines(61));
  const editOf = (f, n) => call('Edit', { file_path: path.join(dir, f), old_string: 'x', new_string: lines(n) });
  const a = session([user('fix it'), editOf('base.mjs', 60)]);
  const b = session([user('more'), editOf('next.mjs', 60)]);
  try {
    assert.equal(stopGate(a.id, a.file, [dir], 'Fixed.', dir), null);
    const said = planGate(b.id, b.file, [dir], { id: 't1', name: 'Edit', input: { file_path: path.join(dir, 'next.mjs'), old_string: 'x', new_string: 'y' } }, dir);
    assert.match(said, /^This work is full-size/);
    assert.match(said, new RegExp(`another session's uncommitted work.*session ${a.id.slice(0, 8)} \\(not running\\): base\\.mjs`), 'named, with its file');
    assert.doesNotMatch(said, /next\.mjs\./, "this session's own file is not said to be another's");
  } finally { for (const x of [a, b]) x.clean(); fs.rmSync(dir, { recursive: true, force: true }); }
});

test("the stop check lists a session's own worktree's uncommitted paths under that worktree; a subagent's worktree is not the session's", async () => {
  const { ownUncommitted } = await import('./stop-items.mjs');
  const dir = repo();
  const git = (...a) => spawnSync('git', ['-C', dir, ...a], { encoding: 'utf8' });
  fs.writeFileSync(path.join(dir, '.gitignore'), '.claude/\n'); git('add', '.gitignore'); git('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'ignore');
  const w1 = path.join(dir, '.claude/worktrees/w1'), ag = path.join(dir, '.claude/worktrees/agent-x');
  git('worktree', 'add', '-q', '-b', 'worktree-w1', w1); git('worktree', 'add', '-q', '-b', 'worktree-agent-x', ag);
  fs.writeFileSync(path.join(w1, 'base.mjs'), 'changed'); fs.writeFileSync(path.join(ag, 'base.mjs'), 'changed');
  const wrote = (f) => at({ ...call('Write', { file_path: f, content: 'x' }), cwd: dir }, Date.now() + 5000); // after the repo's commits
  const t = path.join(os.tmpdir(), `own-wt-${process.pid}.jsonl`);
  fs.writeFileSync(t, [wrote(path.join(w1, 'base.mjs')), wrote(path.join(ag, 'base.mjs'))].map((l) => JSON.stringify(l)).join('\n') + '\n');
  try {
    assert.deepEqual(await ownUncommitted(t, [dir]), { [w1]: ['base.mjs'] });
  } finally { fs.rmSync(t, { force: true }); fs.rmSync(dir, { recursive: true, force: true }); }
});

test("the stop check lists this session's own uncommitted paths, never another's, and nothing once committed", async () => {
  const { ownUncommitted } = await import('./stop-items.mjs');
  const dir = repo();
  const git = (...a) => spawnSync('git', ['-C', dir, ...a], { encoding: 'utf8' });
  fs.writeFileSync(path.join(dir, 'mine.mjs'), 'x'); fs.writeFileSync(path.join(dir, 'theirs.mjs'), 'y'); fs.writeFileSync(path.join(dir, '[id].mjs'), 'z'); fs.writeFileSync(path.join(dir, 'i.mjs'), 'w');
  const wrote = (f) => at({ ...call('Write', { file_path: f, content: 'x' }), cwd: dir }, Date.now() - 60000);
  const t = path.join(os.tmpdir(), `own-${process.pid}.jsonl`);
  fs.writeFileSync(t, [wrote(path.join(dir, 'mine.mjs')), wrote(path.join(dir, '[id].mjs')), wrote(path.join(os.tmpdir(), 'plan.md'))].map((l) => JSON.stringify(l)).join('\n') + '\n');
  assert.deepEqual(await ownUncommitted(t, [dir]), { [dir]: ['[id].mjs', 'mine.mjs'] }, 'only its own paths inside the repo; a bracket is a name, not a pattern matching i.mjs');
  git('add', '-A'); git('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'all');
  assert.deepEqual(await ownUncommitted(t, [dir]), {}, 'committed: nothing');
  fs.writeFileSync(path.join(dir, 'mine.mjs'), 'changed by another session after the commit');
  assert.deepEqual(await ownUncommitted(t, [dir]), {}, 'a change made after its commit is not this session\'s');
  assert.equal(fs.readFileSync(path.join(dir, 'theirs.mjs'), 'utf8'), 'y', "another session's file is never touched");
  // written by this session, reverted, then written by another session since: the other's
  fs.writeFileSync(path.join(dir, 'later.mjs'), 'mine first'); git('add', 'later.mjs'); git('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'base', '--', 'later.mjs');
  fs.appendFileSync(t, JSON.stringify(wrote(path.join(dir, 'later.mjs'))) + '\n');
  fs.writeFileSync(path.join(dir, 'later.mjs'), 'theirs now');
  assert.deepEqual(await ownUncommitted(t, [dir]), {}, 'its commit came after this session\'s write, so no');
  const other = path.join(process.env.TOOLKIT_TRANSCRIPTS, 'p'); fs.mkdirSync(other, { recursive: true });
  fs.appendFileSync(t, JSON.stringify(at({ ...call('Write', { file_path: path.join(dir, 'rev.mjs'), content: 'x' }), cwd: dir }, Date.now() - 30000)) + '\n');
  fs.writeFileSync(path.join(dir, 'rev.mjs'), 'theirs');
  assert.deepEqual(await ownUncommitted(t, [dir]), { [dir]: ['rev.mjs'] }, 'no one else wrote it: this session\'s');
  const failedWrite = withId(at({ ...call('Write', { file_path: path.join(dir, 'rev.mjs'), content: 'theirs' }), cwd: dir }, Date.now() - 2000), 'fw1');
  fs.writeFileSync(path.join(other, 'failed-session.jsonl'), [failedWrite, result('fw1', true)].map((l) => JSON.stringify(l)).join('\n') + '\n');
  assert.deepEqual(await ownUncommitted(t, [dir]), { [dir]: ['rev.mjs'] }, "another session's failed write wrote nothing");
  fs.writeFileSync(path.join(other, 'other-session.jsonl'), JSON.stringify(at({ ...call('Write', { file_path: path.join(dir, 'rev.mjs'), content: 'theirs' }), cwd: dir }, Date.now() - 1000)) + '\n');
  assert.deepEqual(await ownUncommitted(t, [dir]), {}, 'another session wrote it later: theirs');
  fs.rmSync(dir, { recursive: true, force: true }); fs.rmSync(t, { force: true });
});

test('plans and gate state live where a reboot leaves them; an older gate\'s files move there, finished ones a month old go', async () => {
  const { stateDir, sweepState } = await import('./gates.mjs');
  assert.equal(path.dirname(planPath('x')), stateDir());
  const from = fs.mkdtempSync(path.join(os.tmpdir(), 'sweep-from-')), to = fs.mkdtempSync(path.join(os.tmpdir(), 'sweep-to-'));
  for (const n of ['toolkit-plan-a.md', 'toolkit-gates-a.json', 'toolkit-pending-a', 'toolkit-rules-a', 'toolkit-plan-b.md']) fs.writeFileSync(path.join(from, n), 'old');
  fs.writeFileSync(path.join(to, 'toolkit-plan-b.md'), 'newer');
  const month = (n) => { fs.writeFileSync(path.join(to, n), 'x'); const t = new Date(Date.now() - 31 * 864e5); fs.utimesSync(path.join(to, n), t, t); };
  ['toolkit-plan-c-' + (Date.now() - 31 * 864e5) + '.done.md', 'toolkit-gates-c.json', 'toolkit-pending-c', 'toolkit-proc-123.json', 'toolkit-plan-d.md', 'toolkit-gates-carry.json'].forEach(month);
  fs.writeFileSync(path.join(to, 'toolkit-proc-456.json'), 'x'); // a process record written today: kept
  month('toolkit-plan-e-' + Date.now() + '.done.md'); // edited long ago, finished today: kept
  sweepState(from, to);
  assert.deepEqual(fs.readdirSync(from).sort(), ['toolkit-plan-b.md', 'toolkit-rules-a'], 'moved, never over a newer file; per-turn markers stay');
  assert.equal(fs.readFileSync(path.join(to, 'toolkit-plan-b.md'), 'utf8'), 'newer');
  assert.deepEqual(fs.readdirSync(to).sort(), ['toolkit-gates-a.json', 'toolkit-gates-carry.json', 'toolkit-pending-a', 'toolkit-plan-a.md', 'toolkit-plan-b.md', 'toolkit-plan-d.md', 'toolkit-proc-456.json', 'toolkit-plan-e-' + fs.readdirSync(to).find((n) => n.startsWith('toolkit-plan-e-')).slice(15)].sort(), 'an open plan and the carry are never swept');
  fs.rmSync(from, { recursive: true, force: true });
  fs.rmSync(to, { recursive: true, force: true });
});

test('claim gate: a report this session holds refuses the stop, unless the stop follows a block', () => {
  const s = session([]);
  try {
    const store = path.join(process.env.TOOLKIT_STATE_DIR, 'reports.jsonl');
    fs.writeFileSync(store, [
      { at: Date.now(), kind: 'open', id: 'ca11ab1e', tool: 't', where: 'w', repro: 'r', expected: 'e', actual: 'a', project: 'p', head: 'h' },
      { at: Date.now(), kind: 'claim', id: 'ca11ab1e', session: s.id },
    ].map((e) => JSON.stringify(e)).join('\n') + '\n');
    assert.match(stopGate(s.id, s.file, REPOS, DONE, TOOLKIT, false) || '', /ca11ab1e/);
    assert.equal(stopGate(s.id, s.file, REPOS, DONE, TOOLKIT, true), null);
    assert.equal(stopGate(`${s.id}-other`, s.file, REPOS, DONE, TOOLKIT, false), null, "another session's claim is not this one's");
    fs.rmSync(store, { force: true });
  } finally { s.clean(); }
});

test('a batch of small committed turns is reviewed once before it leaves; a push that went through closes it', () => {
  const dir = repo();
  const git = (...a) => spawnSync('git', ['-C', dir, '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { encoding: 'utf8' });
  const s = session([]);
  const push = (id) => planGate(s.id, s.file, [dir], { id, name: 'Bash', input: { command: `git -C ${dir} push` } }, dir);
  const turn = (k) => {
    const recs = [user(`fix ${k}`)];
    for (const f of [`a${k}.mjs`, `b${k}.mjs`]) { fs.writeFileSync(path.join(dir, f), lines(40)); recs.push(call('Write', { file_path: path.join(dir, f), content: lines(40) })); }
    fs.appendFileSync(s.file, recs.map((r) => JSON.stringify(r)).join('\n') + '\n');
    git('add', '.'); git('commit', '-qm', `fix ${k}`);
    return stopGate(s.id, s.file, [dir], 'Fixed.', dir);
  };
  try {
    for (const k of [1, 2, 3]) assert.equal(turn(k), null, 'each small committed turn ends quietly');
    assert.match(String(push('bp1')), /^Not pushed: 6 files, 240 lines/, 'committed is not shipped: the batch is reviewed before it leaves');
    const report = (id, said) => fs.appendFileSync(s.file, [withId(review(), id), checkResult(id, said)].map((r) => JSON.stringify(r)).join('\n') + '\n');
    report('br1', 'No High.');
    assert.match(String(push('bp1b')), new RegExp(`^Not pushed: the review of ${dir} answered 0 of the 10 principles`), 'a repo that is not the toolkit is held to them too');
    report('br2', MET('base.mjs:1'));
    assert.equal(push('bp2'), null, 'one review of the batch lets it go');
    // a push that went through closes its window: the next small turn pushes alone
    const pushed = (id, failed) => fs.appendFileSync(s.file, [withId(call('Bash', { command: `git -C ${dir} push` }), id), result(id, failed)].map((r) => JSON.stringify(r)).join('\n') + '\n');
    turn(4); pushed('bp3', false); turn(5);
    assert.equal(push('bp4'), null, 'after a push that went through, one small turn is small');
    // a push that failed shipped nothing: its window stays open
    pushed('bp4b', false);
    turn(6); pushed('bp5', true); turn(7);
    assert.match(String(push('bp6')), /^Not pushed: 4 files, 160 lines/, 'a failed push closes nothing');
  } finally { s.clean(); fs.rmSync(dir, { recursive: true, force: true }); }
});

test('only test files are left out of the size, and of the shared-tool line too', () => {
  const s = session([edit('standards/tests/new-check.sh', 200), edit('plugins/x/tests/render-check.sh', 50)]);
  assert.equal(size(advance(s.id, s.file, REPOS).since).full, true, "a tests/ folder's scripts are shipped code: counted");
  s.clean();
  const t = session([edit('tools/shared/test-x.mjs', 40), edit('tools/a.test.mjs', 300), edit('tools/b.spec.js', 300)]);
  assert.equal(size(advance(t.id, t.file, REPOS).since).full, false, 'test-*, *.test.* and *.spec.* are left out, a shared tool\'s test included');
  t.clean();
});

test("the push gate counts another session's unreviewed work in the repo, and names it", () => {
  const dir = repo();
  fs.writeFileSync(path.join(dir, 'base.mjs'), lines(61));
  const editOf = (f, n) => call('Edit', { file_path: path.join(dir, f), old_string: 'x', new_string: lines(n) });
  const a = session([user('fix it'), editOf('base.mjs', 60)]);
  const b = session([user('more'), editOf('next.mjs', 60)]);
  try {
    assert.equal(stopGate(a.id, a.file, [dir], 'Fixed.', dir), null);
    const said = String(planGate(b.id, b.file, [dir], { id: 'ip1', name: 'Bash', input: { command: `git -C ${dir} push` } }, dir));
    assert.match(said, /^Not pushed: 12\d lines/, 'the halves add up at the push');
    assert.match(said, new RegExp(`session ${a.id.slice(0, 8)} \\(not running\\): base\\.mjs`), 'and the other session is named');
    assert.match(said, /End with "Measure:"[\s\S]*"Docs:"/, 'the reviewer\'s caller is told how the work ends');
  } finally { for (const x of [a, b]) x.clean(); fs.rmSync(dir, { recursive: true, force: true }); }
});

/* Two repos cloned from their origins, for the open-work tests: R lands through worktrees, P is a main checkout. */
function landing() {
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'landed-')));
  const git = (dir, ...a) => { const r = spawnSync('git', ['-C', dir, '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`); return r.stdout; };
  const clone = (name) => {
    const bare = path.join(tmp, `${name}.git`), dir = path.join(tmp, name);
    git(tmp, 'init', '-q', '--bare', '-b', 'main', bare); git(tmp, 'clone', '-q', bare, dir);
    fs.writeFileSync(path.join(dir, 'base.mjs'), 'x\n'); git(dir, 'add', '.'); git(dir, 'commit', '-qm', 'base'); git(dir, 'push', '-q', '-u', 'origin', 'main');
    return dir;
  };
  const R = clone('r'), P = clone('p');
  const tree = (name) => { const d = path.join(R, '.claude/worktrees', name); git(R, 'worktree', 'add', '-q', '-b', `worktree-${name}`, d, 'origin/main'); return d; };
  const write = (dir, rel, n) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), lines(n) + '\n'); return call('Write', { file_path: path.join(dir, rel), content: lines(n) }); };
  const commit = (dir) => { git(dir, 'add', '.'); git(dir, 'commit', '-qm', 'work'); };
  const small = (file, id) => ({ id, name: 'Edit', input: { file_path: file, old_string: 'line', new_string: lines(10) } });
  const thirteen = (dir) => Array.from({ length: 13 }, (_, i) => write(dir, `tools/f${i}.mjs`, 20));
  return { tmp, git, R, P, repos: [R, P], tree, write, commit, small, thirteen, done: () => fs.rmSync(tmp, { recursive: true, force: true }) };
}
const append = (s, rec) => fs.appendFileSync(s.file, JSON.stringify(rec) + '\n');

test('plan gate: planned work that landed leaves the size; a 10-line piece in a new worktree after it needs no plan', () => {
  const L = landing();
  try {
    const W1 = L.tree('w1');
    const s = session([user('build it'), ...L.thirteen(W1)]);
    L.commit(W1);
    assert.match(String(planGate(s.id, s.file, L.repos, L.small(path.join(W1, 'tools/f0.mjs'), 'a0'), W1)), /full-size \(13 files/, 'unplanned, it needs the plan');
    fs.writeFileSync(planPath(s.id), PLAN_TEXT);
    assert.equal(planGate(s.id, s.file, L.repos, L.small(path.join(W1, 'tools/f0.mjs'), 'a1'), W1), null, 'the plan covers it');
    L.git(L.R, 'merge', '-q', '--ff-only', 'worktree-w1'); L.git(L.R, 'push', '-q', 'origin', 'main'); L.git(L.R, 'worktree', 'remove', '--force', W1);
    fs.rmSync(planPath(s.id));
    const W2 = L.tree('w2');
    fs.writeFileSync(path.join(W2, 'new.mjs'), 'line\n');
    assert.equal(planGate(s.id, s.file, L.repos, L.small(path.join(W2, 'new.mjs'), 'a2'), W2), null, 'landed, its worktree gone: the new piece is sized alone');
    // its branch gone too, what let its review go says it landed (report cb744bf7)
    L.git(L.R, 'branch', '-D', 'worktree-w1'); assert.match(String(planGate(s.id, s.file, L.repos, L.small(path.join(W2, 'new.mjs'), 'a2b'), W2)), /full-size/, 'nothing says it landed');
    fs.writeFileSync(statePath(s.id), JSON.stringify({ ...JSON.parse(fs.readFileSync(statePath(s.id), 'utf8')), landed: { [W1]: true } }));
    assert.equal(planGate(s.id, s.file, L.repos, L.small(path.join(W2, 'new.mjs'), 'a2c'), W2), null, 'kept as landed: sized alone again');
    // the Stop gate still reads the whole work: the landed files stay in st.total for its Docs and citing checks
    assert.ok(Object.keys(advance(s.id, s.file, L.repos).total.files).some((f) => f.includes('/w1/tools/f0.mjs')), 'st.total keeps the landed work');
    // an open full-size change in the new worktree still needs the plan
    append(s, L.write(W2, 'tools/open.mjs', 300));
    assert.match(String(planGate(s.id, s.file, L.repos, L.small(path.join(W2, 'new.mjs'), 'a3'), W2)), /full-size \(3\d\d lines/, 'uncommitted in its tree: counted');
    s.clean();
  } finally { L.done(); }
});

test('plan gate: a worktree removed without landing keeps its files in the size', () => {
  const L = landing();
  try {
    const W3 = L.tree('w3');
    const s = session([user('build it'), ...L.thirteen(W3)]);
    L.commit(W3);
    fs.writeFileSync(planPath(s.id), PLAN_TEXT);
    assert.equal(planGate(s.id, s.file, L.repos, L.small(path.join(W3, 'tools/f0.mjs'), 'b1'), W3), null);
    L.git(L.R, 'worktree', 'remove', '--force', W3); // parked: its branch never reached origin/main
    fs.rmSync(planPath(s.id));
    const W2 = L.tree('w2');
    fs.writeFileSync(path.join(W2, 'new.mjs'), 'line\n');
    assert.match(String(planGate(s.id, s.file, L.repos, L.small(path.join(W2, 'new.mjs'), 'b2'), W2)), /full-size \(1[34] files/, 'not landed: still counted');
    s.clean();
  } finally { L.done(); }
});

test('plan gate: unplanned slices pushed one by one still add up; a planned change counts until it is pushed', () => {
  const L = landing();
  try {
    const s = session([user('build it'), L.write(L.P, 'a.mjs', 60)]);
    L.commit(L.P); L.git(L.P, 'push', '-q');
    const b = { id: 'c1', name: 'Write', input: { file_path: path.join(L.P, 'b.mjs'), content: lines(60) } };
    assert.match(String(planGate(s.id, s.file, L.repos, b, L.P)), /full-size \(12\d lines/, 'pushed but never planned nor reviewed: it still counts');
    s.clean();
    // planned, committed and not pushed: counted; pushed: gone
    const t = session([user('build it'), L.write(L.P, 'big.mjs', 300)]);
    fs.writeFileSync(planPath(t.id), PLAN_TEXT);
    assert.equal(planGate(t.id, t.file, L.repos, L.small(path.join(L.P, 'big.mjs'), 'c2'), L.P), null);
    fs.rmSync(planPath(t.id));
    L.commit(L.P);
    fs.writeFileSync(path.join(L.P, 'small.mjs'), 'line\n');
    assert.match(String(planGate(t.id, t.file, L.repos, L.small(path.join(L.P, 'small.mjs'), 'c3'), L.P)), /full-size/, 'committed, not pushed: counted');
    L.git(L.P, 'push', '-q');
    assert.equal(planGate(t.id, t.file, L.repos, L.small(path.join(L.P, 'small.mjs'), 'c4'), L.P), null, 'pushed: it drops out at the next call');
    t.clean();
  } finally { L.done(); }
});

test("plan gate: a repo's first edit is kept while a review's close is owed, cleared once its work landed otherwise", () => {
  const L = landing();
  try {
    for (const owed of [true, false]) {
      const s = session([user('build it'), L.write(L.P, `w${owed}.mjs`, 300), ...(owed ? [review({ prompt: `Review ${L.P}` })] : [])]);
      fs.writeFileSync(planPath(s.id), PLAN_TEXT);
      assert.equal(planGate(s.id, s.file, L.repos, L.small(path.join(L.P, `w${owed}.mjs`), `d${owed}1`), L.P), null);
      fs.rmSync(planPath(s.id));
      L.commit(L.P); L.git(L.P, 'push', '-q');
      fs.writeFileSync(path.join(L.P, `n${owed}.mjs`), 'line\n');
      assert.equal(planGate(s.id, s.file, L.repos, L.small(path.join(L.P, `n${owed}.mjs`), `d${owed}2`), L.P), null);
      const st = advance(s.id, s.file, L.repos);
      assert.equal(st.owed, owed);
      assert.equal(L.P in st.firstEdit, owed, owed ? 'owed: the close reads it' : 'not owed: the next piece starts afresh');
      s.clean();
    }
  } finally { L.done(); }
});

test('plan gate: a call that writes no repo never asks git for the open work', () => {
  const L = landing();
  const bin = path.join(L.tmp, 'bin'), log = path.join(L.tmp, 'git.log'), real = spawnSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).stdout.trim();
  fs.mkdirSync(bin);
  fs.writeFileSync(path.join(bin, 'git'), `#!/bin/sh\necho "$@" >> ${log}\nexec ${real} "$@"\n`, { mode: 0o755 });
  const was = process.env.PATH;
  try {
    const s = session([user('build it'), L.write(L.P, 'x.mjs', 30)]);
    fs.writeFileSync(planPath(s.id), PLAN_TEXT);
    assert.equal(planGate(s.id, s.file, L.repos, L.small(path.join(L.P, 'x.mjs'), 'e1'), L.P), null); // settles it
    fs.rmSync(planPath(s.id));
    process.env.PATH = `${bin}:${was}`;
    planGate(s.id, s.file, L.repos, { id: 'e2', name: 'Read', input: { file_path: path.join(L.P, 'x.mjs') } }, L.P);
    assert.doesNotMatch(fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : '', /merge-base/, 'a read runs no git for it');
    planGate(s.id, s.file, L.repos, L.small(path.join(L.P, 'x.mjs'), 'e3'), L.P);
    assert.match(fs.readFileSync(log, 'utf8'), /merge-base/, 'a write does');
    s.clean();
  } finally { process.env.PATH = was; L.done(); }
});

test("a file another session writes during this session's read-only call is never this session's to commit (report 42e49d14)", () => {
  const dir = fs.mkdtempSync(path.join(TOOLKIT, '.gates-test-'));
  try {
    const t0 = Date.now() - 20000;
    const credited = (command, name) => {
      const f = path.join(dir, name);
      fs.writeFileSync(f, 'x\n'); fs.utimesSync(f, new Date(t0 + 2000), new Date(t0 + 2000)); // written mid-call
      const s = session([user('go'), at(withId(call('Bash', { command }), `b-${name}`), t0), at(result(`b-${name}`, false), t0 + 5000)], { checked: false });
      try { advance(s.id, s.file, REPOS); return f in scriptWritten(s.id); } finally { s.clean(); }
    };
    assert.equal(credited(`git -C ${dir} status --porcelain && ls ${dir}`, 'read.md'), false, 'a call that only reads is credited with nothing');
    assert.equal(credited(`node gen.mjs ${dir}`, 'gen.md'), true, 'a call that may write is credited, as before');
    // a read polling this session's own background job credits what the job writes
    const f = path.join(dir, 'bg.md');
    fs.writeFileSync(f, 'x\n'); fs.utimesSync(f, new Date(t0 + 2000), new Date(t0 + 2000));
    const bg = { ...call('Bash', { command: 'node build.mjs', run_in_background: true }) };
    const s = session([user('go'), at(withId(bg, 'bg1'), t0 - 10000), at(result('bg1', false), t0 - 9000), at(withId(call('Bash', { command: `ls ${dir}` }), 'poll'), t0), at(result('poll', false), t0 + 5000)], { checked: false });
    try { advance(s.id, s.file, REPOS); assert.equal(f in scriptWritten(s.id), true, "a read while this session's background job runs still credits the job's writes"); } finally { s.clean(); }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('gate cost: a refused call retried changed only in form is logged form-only, and bin/review ranks the gates by it (§D 28)', () => {
  const log = [], st = {}, t0 = Date.parse('2026-12-19T12:00:00Z');
  const commit = (msg, id) => ({ id, name: 'Bash', input: { command: `git commit -m "${msg}" -- a.mjs` } });
  note(st, commit('first wording', 'c1'), 'This work is full-size (3 files), so it is planned before it is built', t0, (r) => log.push(r));
  note(st, commit('second wording', 'c2'), null, t0 + 60_000, (r) => log.push(r));
  assert.deepEqual(log.map((r) => [r.kind, r.gate, r.formOnly ?? null, r.passed ?? null]), [['refusal', 'plan', null, null], ['retry', 'plan', true, true]]);
  // another target, or the same one past the window, is new work: no retry
  note(st, { id: 'e1', name: 'Edit', input: { file_path: '/r/a.mjs' } }, 'Not pushed: a review is still running', t0, (r) => log.push(r));
  note(st, { id: 'e2', name: 'Edit', input: { file_path: '/r/b.mjs' } }, null, t0 + 1000, (r) => log.push(r));
  note(st, { id: 'e3', name: 'Edit', input: { file_path: '/r/a.mjs' } }, null, t0 + RETRY_MS + 1, (r) => log.push(r));
  assert.equal(log.filter((r) => r.kind === 'retry').length, 1);
  // an edit retried with other text is new work; one changed only in whitespace is form-only
  const ed = (id, n) => ({ id, name: 'Edit', input: { file_path: '/r/c.mjs', old_string: 'a', new_string: n } });
  const l2 = [], tail = () => l2.at(-1);
  note(st, ed('f1', 'b'), 'Not pushed: a review is still running', t0, (r) => l2.push(r));
  note(st, ed('f2', 'b  '), null, t0 + 1000, (r) => l2.push(r));
  assert.equal(tail().formOnly, true, 'whitespace alone: form-only');
  note(st, ed('f3', 'b'), 'Not pushed: a review is still running', t0, (r) => l2.push(r));
  note(st, ed('f4', 'c'), null, t0 + 1000, (r) => l2.push(r));
  assert.equal(tail().formOnly, false, 'changed text: the work changed');
  assert.equal(target(commit('x')), target(commit('y')), 'a reworded message is the same target');
  assert.equal(gateOf('Not pushed: full-size work'), 'push-review');
  const ranked = gateCost(log.map((r) => JSON.stringify(r)).join('\n'));
  assert.deepEqual(ranked.map((g) => [g.gate, g.rate]), [['plan', 1], ['push-review', 0]]);
  assert.match(fs.readFileSync(path.join(HERE, 'gates.mjs'), 'utf8'), /note\(st, call, reason[,)]/, 'planGate hands every verdict to the ledger');
  // planGate saves its state a second time only when the ledger's kept refusals moved
  const s = session([user('read it')]);
  // the saves planGate itself makes, its run's and advance's left out: read from the caller of save
  const writes = (c) => { const w = fs.writeFileSync; let n = 0; fs.writeFileSync = (f, ...a) => { if (String(f) === statePath(s.id) && /^\s*at planGate \(/.test(new Error().stack.split('\n')[3] || '')) n++; return w(f, ...a); }; try { planGate(s.id, s.file, REPOS, c, TOOLKIT); } finally { fs.writeFileSync = w; } return n; };
  const read = { id: 'r1', name: 'Read', input: { file_path: path.join(TOOLKIT, 'a.mjs') } };
  assert.equal(writes(read), 0, 'an allowed call with no refusal kept: no second save');
  s.clean();
  assert.match(fs.readFileSync(path.join(HERE, '../toolkit-check/review-run.mjs'), 'utf8'), /gateCostLines\(\)/, 'bin/review prints the ranking');
});

/* A toolkit piece whose Measure says `moves`, at its first full-size edit. */
const MOVES = (line) => PLAN_TEXT.replace('moves: none — this plan is a stand-in\n', line ? `${line}\n` : '');
const bigEdit = (s, id = 'm1') => planGate(s.id, s.file, REPOS, { id, name: 'Edit', input: { file_path: path.join(TOOLKIT, 'a.mjs'), old_string: 'a', new_string: Array(200).fill('b').join('\n') } }, TOOLKIT);
const lastStart = (s) => fs.readFileSync(startFile(), 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((r) => r.plan === path.resolve(planPath(s.id))).pop();

test('plan gate: a toolkit piece names the numbers it moves before its first edit, and what cannot be held is refused', () => {
  const s = session([user('build it')]);
  assert.match(bigEdit(s, 'm0'), /moves: <id> to <n>.*Today: A1 4 of 33, C1 0 of 24, H1 not measured \(broken\)/, 'today\'s numbers are in the ask');
  counter.run = () => ({ A1: { n: 2, of: 33 } });
  try {
    fs.writeFileSync(planPath(s.id), MOVES('moves: A1 to 3'));
    assert.match(String(bigEdit(s, 'm1')), /A1 to 3, no better than its 2 now/, 'counted again at each ask, never kept from the last');
  } finally { counter.run = fakeCounts; }
  for (const [line, want] of [['', /lacks a "moves: <id> to <n>"/], ['moves: fewer hacks', /"fewer hacks" is not/], ['moves: none', /"none" is not/], ['moves: none — x', /"none — x" is not/], ['moves: none — a.mjs:3', /is not/], ['moves: B1 to 0', /B1, which no counter has/],
    ['moves: A1 to 4', /A1 to 4, no better than its 4 now/], ['moves: C1 to 0', /C1 to 0, no better than its 0 now/], ['moves: H1 to 0', /H1, not measured \(broken\)/], ['moves: A1 to 2, B1 to 0', /B1, which no counter has/]]) {
    fs.writeFileSync(planPath(s.id), MOVES(line));
    assert.match(String(bigEdit(s)), want, line || 'no line');
  }
  fs.writeFileSync(planPath(s.id), MOVES('moves: A1 to 2'));
  assert.equal(bigEdit(s), null);
  assert.deepEqual([lastStart(s).before, lastStart(s).promised], [COUNTS, { A1: 2 }], 'the start record keeps the numbers and the promise');
  counter.run = () => ({ A1: { n: 2, of: 33 } });
  try {
    fs.writeFileSync(planPath(s.id), MOVES('moves: A1 to 3').replace('## Goal\nx', '## Goal\nx, and y'));
    assert.equal(bigEdit(s, 'm2'), null);
    assert.deepEqual([lastStart(s).before, lastStart(s).promised], [COUNTS, { A1: 2 }], 'a Goal changed mid-piece keeps the first numbers and the first promise');
    counter.run = () => ({ A1: { n: 3, of: 33 } });
    assert.match(movesOwed(planPath(s.id), { text: MOVES('moves: A1 to 3'), measure: 'moves: A1 to 3', landed: true, said: '' }).join(), /A1 from 4 of 33 to 2, now 3 of 33/, 'and a line rewritten to an easier number is held to the first');
  } finally { counter.run = fakeCounts; }
  s.clean();
});

test('plan gate: a counter a branch adds is counted in that branch\'s own tree, at the first edit and once the piece is open', () => {
  const name = `test-gates-${process.pid}`, W = path.join(TOOLKIT, '.claude/worktrees', name), NEW = { ...COUNTS, B1: { n: 7, of: 9 } };
  const inTree = (s, id) => planGate(s.id, s.file, REPOS, { id, name: 'Edit', input: { file_path: path.join(W, 'a.mjs'), old_string: 'a', new_string: Array(200).fill('b').join('\n') } }, TOOLKIT);
  // a tree is the toolkit's only where it is there and holds the reader; gone at the end
  const list = path.join(W, 'tools/toolkit-check/principles.mjs'); fs.mkdirSync(path.dirname(list), { recursive: true }); fs.writeFileSync(list, '');
  counter.run = (root) => (root === W ? NEW : COUNTS);
  try {
    // main's work comes first in the session, the branch's second
    const s = session([user('build it'), edit('a.mjs', 5), edit(`.claude/worktrees/${name}/a.mjs`, 5)]);
    assert.match(String(inTree(s, 'n0')), /Today: [^\n]*B1 7 of 9/, 'today\'s numbers are the branch\'s');
    fs.writeFileSync(planPath(s.id), MOVES('moves: B1 to 2'));
    assert.equal(inTree(s, 'n1'), null);
    assert.deepEqual([lastStart(s).before, lastStart(s).promised, lastStart(s).root], [NEW, { B1: 2 }, W]);
    s.clean();
    // opened before the counter was written: its start is counted on the tree the branch began from
    const o = session([user('build it'), edit('a.mjs', 5)]);
    fs.writeFileSync(planPath(o.id), MOVES('moves: A1 to 2'));
    assert.equal(bigEdit(o), null);
    fs.writeFileSync(planPath(o.id), MOVES('moves: A1 to 2, B1 to 8'));
    assert.match(String(inTree(o, 'n2')), /B1 to 8, no better than its 7 at the start/);
    fs.writeFileSync(planPath(o.id), MOVES('moves: A1 to 2, B1 to 2'));
    assert.equal(inTree(o, 'n3'), null);
    assert.deepEqual([lastStart(o).before, lastStart(o).promised], [NEW, { A1: 2, B1: 2 }]);
    fs.writeFileSync(planPath(o.id), MOVES('moves: A1 to 2, B1 to 2, Z1 to 0'));
    assert.match(String(inTree(o, 'n4')), /Z1, which no counter has/, 'an id no tree has is still refused');
    o.clean();
  } finally { counter.run = fakeCounts; fs.rmSync(W, { recursive: true, force: true }); }
});

test('plan gate: the refusal lists the files still in work, never every file the session touched', () => {
  const dir = repo(), git = (...a) => spawnSync('git', ['-C', dir, '-c', 'user.email=t@t', '-c', 'user.name=t', ...a]);
  const W = path.join(dir, '.claude/worktrees/w1'), to = (f, k) => call('Write', { file_path: f, content: lines(k) });
  git('worktree', 'add', '-q', '-b', 'w1', W);
  for (const f of [path.join(dir, 'shipped.mjs'), path.join(W, 'open.mjs')]) fs.writeFileSync(f, lines(90));
  git('add', 'shipped.mjs'); git('commit', '-qm', 'x'); fs.writeFileSync(path.join(dir, 'loose.mjs'), lines(90));
  const s = session([user('build it'), to(path.join(dir, 'shipped.mjs'), 90), to(path.join(dir, 'loose.mjs'), 90), to(path.join(W, 'open.mjs'), 90), to(path.join(dir, '.claude/worktrees/landed/gone.mjs'), 90)]);
  const said = String(planGate(s.id, s.file, [dir], { id: 'l1', name: 'Write', input: { file_path: path.join(dir, 'new.mjs'), content: lines(90) } }, dir));
  assert.deepEqual(said.match(/impact\.mjs (.*)\)/)[1].match(/[\w-]+\.mjs/g).sort(), ['loose.mjs', 'new.mjs', 'open.mjs'], said);
  s.clean(); fs.rmSync(dir, { recursive: true, force: true });
});

/* A piece opened before the moves: line was asked: its start record promises nothing. */
const opened = (s) => fs.appendFileSync(startFile(), JSON.stringify({ plan: path.resolve(planPath(s.id)), title: 'Plan', goal: goalHash('\nx\n'), outcomes: '', at: Date.now() }) + '\n');
const ENDED = (line, o = 'outcome: land') => MOVES(line).replace('3 of 9 differ\n', '3 of 9 differ\nafter: node eval.mjs — 1 of 9 differ\n').replace('## Goal\nx', `## Goal\nx\ncourse: kept\n${o}`);
const CLOSE = DONE + '\nDocs: README.md still right.';

test('plan gate: a piece already open when the moves: line came is asked for it at its next edit, its push and its close', () => {
  const s = session([user('build it')]), plan = planPath(s.id), push = (id) => planGate(s.id, s.file, REPOS, { id, name: 'Bash', input: { command: 'git push' } }, TOOLKIT);
  const more = (...x) => fs.appendFileSync(s.file, x.map((y) => JSON.stringify(y)).join('\n') + '\n');
  fs.writeFileSync(plan, MOVES(''));
  opened(s);
  assert.match(String(bigEdit(s)), /lacks a "moves: <id> to <n>"/, 'its next edit');
  more(edit('a.mjs', 200), withId(review(), 'v1'), checkResult('v1', ANSWERS));
  assert.match(String(push('p1')), /^Not pushed: [^]*a "moves: <id> to <n>"/, 'its push');
  fs.writeFileSync(plan, ENDED(''));
  assert.match(String(stopGate(s.id, s.file, REPOS, CLOSE)), /The plan at \S+ owes [^]*a "moves: <id> to <n>"/, 'its close');
  fs.writeFileSync(plan, ENDED('moves: none — opened before the line was asked', 'outcome: land\nlesson: none — a test'));
  assert.equal(push('p2'), null, 'the plan is never locked: the line frees it');
  assert.equal(lastStart(s).none, 'opened before the line was asked', 'and is recorded, a "none" too');
  assert.equal(stopGate(s.id, s.file, REPOS, CLOSE), null);
  s.clean();
});

test('the promise recorded at the first edit is the one judged: the plan reworded, its Goal too, changes nothing', () => {
  const s = session([user('build it'), edit('a.mjs', 200), review()]), plan = planPath(s.id), owed = (said = CLOSE) => String(stopGate(s.id, s.file, REPOS, said));
  fs.writeFileSync(plan, MOVES('moves: A1 to 2'));
  assert.equal(bigEdit(s), null);
  for (const [text, why] of [[ENDED('moves: A1 to 3'), 'an easier number'], [ENDED('moves: none — changed my mind'), 'none'], [ENDED(''), 'no line'], [ENDED('moves: A1 to 3').replace('## Goal\nx', '## Goal\nsomething else'), 'another Goal, no gate call between'], [ENDED('moves: none — x').replace('appetite: 1h, one review round', 'appetite: one review round'), 'no clock']]) {
    fs.writeFileSync(plan, text);
    assert.match(owed(), /A1 from 4 of 33 to 2, now 4 of 33/, why);
  }
  // a dated reason changes it, and is said at the close
  const line = 'moves changed (2026-12-22): A1 to 3 — the last two are another piece\'s';
  counter.run = () => ({ A1: { n: 3, of: 33 } });
  try {
    fs.writeFileSync(plan, ENDED('moves: A1 to 3\nmoves changed: A1 to 3 — no date'));
    assert.match(owed(), /"moves changed \(<date>\): <id> to <n> — <why>"[^]*A1 from 4 of 33 to 2, now 3 of 33/, 'one with no date changes nothing');
    fs.writeFileSync(plan, ENDED(`moves: A1 to 3\nmoves changed (2026-12-22): A1 to 3 — x`));
    assert.match(owed(), /the why in words[^]*A1 from 4 of 33 to 2/, 'nor one that gives no reason');
    fs.writeFileSync(plan, ENDED(`moves: A1 to 3\n${line.replace('12-22', '12-42')}`));
    assert.match(owed(), /with a real date[^]*A1 from 4 of 33 to 2/, 'nor one with a date that is none');
    fs.writeFileSync(plan, ENDED(`moves: A1 to 2\n${line}`));
    assert.match(owed(), /its changed promise said in the closing message, as the plan has it: "moves changed \(2026-12-22\): A1 to 3/, 'unsaid');
    assert.equal(stopGate(s.id, s.file, REPOS, `${CLOSE}\n**${line}**`), null, 'said');
  } finally { counter.run = fakeCounts; }
  // the next piece of the same plan: the change was the last one's
  fs.writeFileSync(plan, MOVES(`moves: A1 to 2\n${line}`).replace('## Goal\nx', '## Goal\nnext'));
  // (dated here: Linux stamps a file by a clock some milliseconds behind Date.now(), so a write just after the close reads as before it)
  const next = new Date(Date.now() + 1000); fs.utimesSync(plan, next, next);
  const now = (rec) => ({ ...rec, timestamp: new Date(Date.now() + 1000).toISOString() });
  fs.appendFileSync(s.file, [now(withId(call('Bash', { command: 'bin/check' }), 'n0')), now(checkResult('n0'))].map((x) => JSON.stringify(x)).join('\n') + '\n');
  assert.equal(bigEdit(s, 'n1'), null);
  assert.deepEqual([lastStart(s).promised, movesOwed(planPath(s.id), { text: fs.readFileSync(plan, 'utf8'), measure: `\nmoves: A1 to 2\n${line}\n`, landed: true, said: '' }).join()], [{ A1: 2 }, 'the number it promised: A1 from 4 of 33 to 2, now 4 of 33; move it, or say split, park or kill in place of land'], 'an earlier piece\'s change is not this one\'s');
  s.clean();
});

test('plan gate: the promise is recorded when the edit is allowed, never while the plan still lacks something', () => {
  const s = session([user('build it')]);
  fs.writeFileSync(planPath(s.id), MOVES('moves: A1 to 1').replace('## Claims\nnone believed\n', ''));
  assert.match(String(bigEdit(s)), /lacks the Claims section/);
  fs.writeFileSync(planPath(s.id), MOVES('moves: A1 to 2'));
  assert.equal(bigEdit(s, 'm2'), null);
  assert.deepEqual(lastStart(s).promised, { A1: 2 });
  s.clean();
});

test('plan gate: a piece with no clock is asked for one, and neither a subagent nor a project is asked for the promise', () => {
  const o = session([user('build it')]), untimed = MOVES('moves: none — this plan is a stand-in').replace('appetite: 1h, one review round', 'appetite: one review round');
  fs.writeFileSync(planPath(o.id), untimed);
  assert.match(String(bigEdit(o)), /a duration in its "appetite:" line/, 'no clock, nowhere to keep the numbers');
  const state = statePath(o.id), kept = JSON.parse(fs.readFileSync(state, 'utf8'));
  fs.writeFileSync(state, JSON.stringify({ ...kept, settled: { [path.join(TOOLKIT, 'a.mjs')]: 200 } }));
  assert.match(String(bigEdit(o, 'm2')), /a duration in its "appetite:" line/, 'nor does an edit already covered excuse it');
  o.clean();
  const a = session([user('build it'), edit('b.mjs', 5)]);
  fs.writeFileSync(planPath(a.id), MOVES(''));
  const agentEdit = { id: 'g1', name: 'Edit', input: { file_path: path.join(TOOLKIT, 'a.mjs'), old_string: 'a', new_string: Array(200).fill('b').join('\n') } };
  advance(a.id, a.file, REPOS);
  assert.equal(planGate(a.id, a.file, REPOS, agentEdit, TOOLKIT, true), null, 'a subagent does not write the plan, so it is not asked');
  a.clean();
  assert.match(String(bigEdit(session([user('x')]), 'm3')), /Write the plan/);
  const dir = repo(), p = session([user('build it')]);
  fs.writeFileSync(planPath(p.id), MOVES(''));
  assert.equal(planGate(p.id, p.file, [TOOLKIT, dir], { id: 'q1', name: 'Edit', input: { file_path: path.join(dir, 'a.mjs'), old_string: 'a', new_string: Array(200).fill('b').join('\n') } }, dir), null, 'a project\'s plan is not asked');
  p.clean(); fs.rmSync(dir, { recursive: true, force: true });
});

test('the closing gate counts the promised numbers again, and a missed one does not land', () => {
  const s = session([user('build it'), edit('a.mjs', 200), review()]), plan = planPath(s.id), close = DONE + '\nDocs: README.md still right.';
  const text = (o) => MOVES('moves: A1 to 2').replace('3 of 9 differ\n', '3 of 9 differ\nafter: node eval.mjs — 1 of 9 differ\n').replace('## Goal\nx', `## Goal\nx\ncourse: kept\n${o}`);
  fs.writeFileSync(plan, text(''));
  bigEdit(s);
  fs.writeFileSync(plan, text('outcome: land'));
  assert.match(String(stopGate(s.id, s.file, REPOS, close)), /A1 from 4 of 33 to 2, now 4 of 33/, 'the promise was missed');
  fs.writeFileSync(plan, text('outcome: kill, the course does not lead to land'));
  assert.equal(stopGate(s.id, s.file, REPOS, close), null, 'a piece that does not land owes no number');
  s.clean();
});

test('the closing gate lets a piece land once its promised number holds', () => {
  const s = session([user('build it'), edit('a.mjs', 200), review()]), plan = planPath(s.id);
  fs.writeFileSync(plan, MOVES('moves: A1 to 2').replace('3 of 9 differ\n', '3 of 9 differ\nafter: node eval.mjs — 1 of 9 differ\n').replace('## Goal\nx', '## Goal\nx\ncourse: kept\noutcome: land'));
  bigEdit(s);
  counter.run = () => ({ A1: { n: 2, of: 33 } });
  try { assert.equal(stopGate(s.id, s.file, REPOS, DONE + '\nDocs: README.md still right.'), null, 'kept: it closes'); } finally { counter.run = fakeCounts; }
  s.clean();
});

test('push gate: a toolkit review is handed the numbers and the two set questions, and the push waits for both answers', () => {
  const push = (s, id) => planGate(s.id, s.file, REPOS, { id, name: 'Bash', input: { command: 'git push' } }, TOOLKIT);
  const s = session([user('build it'), edit('a.mjs', 200)]);
  fs.writeFileSync(planPath(s.id), MOVES('moves: A1 to 2'));
  const said = push(s, 'w1');
  assert.match(said, /\(before, promised, now\): A1 4 of 33, 2, 4 of 33/);
  assert.match(said, /\n {2}Class: What class of fault is this[^\n]*\?\n {2}Replaced: What did this add[^\n]*\?/);
  const more = (...r) => fs.appendFileSync(s.file, r.map((x) => JSON.stringify(x)).join('\n') + '\n');
  more(withId(review(), 'v1'), checkResult('v1', 'No High.\n' + MET('bin/check:1') + '\nClass: a reader that skips nested rows; also opened tools/shared/count.mjs:12'));
  assert.match(String(push(s, 'w2')), /^Not pushed: the review answered no "Replaced:" line naming a file:line[^]*Replaced: What did this add/);
  more(harness('<task-notification>\n<tool-use-id>v1</tool-use-id>\n<status>completed</status>\n<result>Replaced: nothing removed</result>\n</task-notification>'));
  assert.match(String(push(s, 'w3')), /no "Replaced:"/, 'an answer with no file:line is none');
  more(harness('<task-notification>\n<tool-use-id>v1</tool-use-id>\n<status>completed</status>\n<result>Replaced: the count in\n- tools/b.mjs:40, removed</result>\n</task-notification>'));
  assert.match(String(push(s, 'w4')), /no "Replaced:"/, 'a file the tree does not have is no answer');
  const lines = fs.readFileSync(path.join(TOOLKIT, 'bin/check'), 'utf8').trimEnd().split('\n').length;
  const replaced = (at) => more(harness(`<task-notification>\n<tool-use-id>v1</tool-use-id>\n<status>completed</status>\n<result>Replaced: the count in\n- ${at}, removed</result>\n</task-notification>`));
  for (const at of [`bin/check:${lines + 1}`, 'bin/check:0', 'bin:1', '../../../CLAUDE.md:1']) replaced(at);
  assert.match(String(push(s, 'w5')), /no "Replaced:"[^]*a line the change touched/, 'nor a line past the file\'s last, a folder, or a file outside the tree');
  // words that are no reviewer's answer nothing, and a second review launched forgets nothing
  more(harness(`<task-notification>\n<tool-use-id>other1</tool-use-id>\n<status>completed</status>\n<result>${ANSWERS}</result>\n</task-notification>`));
  assert.match(String(push(s, 'w5b')), /no "Replaced:"/, 'another agent\'s report is not the review\'s');
  more(edit('b.mjs', 200), withId(review(), 'v1b'), checkResult('v1b', 'No High.'));
  assert.match(String(push(s, 'w5c')), /answered no "Replaced:"/, 'the first review\'s answer stands beside a second');
  replaced(`bin/check:${lines}`);
  assert.equal(push(s, 'w6'), null, 'both answered, over two reports');
  // that push went through: the next batch's review answers for itself
  more(withId(call('Bash', { command: 'git push' }), 'w7'), result('w7', false), edit('c.mjs', 200), withId(review(), 'v1c'), checkResult('v1c', MET('bin/check:1')));
  assert.match(String(push(s, 'w8')), /no "Class:" and no "Replaced:"/, 'answers do not carry over a push');
  const other = repo();
  assert.equal(planGate(s.id, s.file, [TOOLKIT, other], { id: 'w9', name: 'Bash', input: { command: `git -C ${other} push` } }, TOOLKIT), null, 'a project\'s push owes the toolkit\'s review nothing');
  fs.rmSync(other, { recursive: true, force: true });
  s.clean();
  // the piece closes before its push: the answers are still owed, and an agent's hand-back gives them
  const c = session([user('build it'), edit('a.mjs', 200), withId(review(), 'v2'), checkResult('v2', 'Async agent launched successfully.\nagentId: abc123def456')]);
  fs.writeFileSync(planPath(c.id), PLAN_TEXT.replace('3 of 9 differ\n', '3 of 9 differ\nafter: node eval.mjs — 1 of 9 differ\n').replace('## Goal\nx', '## Goal\nx\ncourse: kept\noutcome: land'));
  bigEdit(c);
  fs.appendFileSync(c.file, JSON.stringify(harness('<task-notification>\n<task-id>abc123def456</task-id>\n<tool-use-id>v2</tool-use-id>\n<status>completed</status>\n</task-notification>')) + '\n');
  assert.equal(stopGate(c.id, c.file, REPOS, DONE + '\nDocs: README.md still right.'), null, 'closed');
  assert.match(String(push(c, 'w5')), /answered 0 of the \d+ principles[^]*\nNor these two[^]*\n {2}Class: [^]*\n {2}Replaced: /, 'all it owes in one refusal');
  fs.appendFileSync(c.file, JSON.stringify({ type: 'queue-operation', operation: 'enqueue', content: '<agent-message from="abc123def456">\n[Subagent hand-back]\n' + ANSWERS + '\n</agent-message>' }) + '\n');
  assert.equal(push(c, 'w6'), null, 'answered in its hand-back');
  c.clean();
});

test('push gate: a tree owes the set questions for its own batch alone, and its push settles no other tree\'s', (t) => {
  const W = path.join(TOOLKIT, '.claude/worktrees', `test-gates-${process.pid}-owes`);
  const git = (args, o = {}) => { const r = spawnSync('git', ['-C', TOOLKIT, ...args], { encoding: 'utf8', ...o }); assert.equal(r.status, 0, `${args.join(' ')}: ${r.stderr}`); return r.stdout.trim(); };
  const tree = (dir, head) => { git(['worktree', 'add', '-q', '--no-checkout', '--detach', dir, head]); git(['-C', dir, 'read-tree', 'HEAD']); git(['-C', dir, 'update-index', '--skip-worktree', '-z', '--stdin'], { input: git(['-C', dir, 'ls-files', '-z']) }); /* its files are left out on purpose, not deleted */ t.after(() => spawnSync('git', ['-C', TOOLKIT, 'worktree', 'remove', '--force', dir])); };
  // a commit that adds one file, made in an index of its own
  const commit = (parent, name) => {
    const env = { ...process.env, GIT_INDEX_FILE: path.join(os.tmpdir(), `test-gates-${process.pid}.index`), GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
    git(['read-tree', parent], { env }); git(['update-index', '--add', '--cacheinfo', `100644,${git(['hash-object', '-w', '--stdin'], { input: name })},${name}`], { env });
    const c = git(['commit-tree', git(['write-tree'], { env }), '-p', parent, '-m', name], { env }); fs.rmSync(env.GIT_INDEX_FILE, { force: true }); return c;
  };
  const own = commit('origin/main', 'a.mjs'); tree(W, own);
  const at = (s, id, dir) => String(planGate(s.id, s.file, REPOS, { id, name: 'Bash', input: { command: dir === TOOLKIT ? 'git push' : `cd ${dir} && bin/land` } }, TOOLKIT));
  const s = session([user('build it'), edit(path.relative(TOOLKIT, path.join(W, 'a.mjs')), 200), withId(review(), 'v1'), checkResult('v1', 'No High.'), edit('a.mjs', 5)]);
  const more = (...r) => fs.appendFileSync(s.file, r.map((x) => JSON.stringify(x)).join('\n') + '\n');
  fs.writeFileSync(planPath(s.id), PLAN_TEXT);
  assert.equal(at(s, 't1', TOOLKIT), 'null', 'the small batch is held by nothing the other tree owes (report 000577d5)');
  // a command that may ship the other tree waits for it (the review of 872fd75c9 got each of these past the first form)
  const send = (id, command) => String(planGate(s.id, s.file, REPOS, { id, name: 'Bash', input: { command } }, TOOLKIT));
  for (const [k, c] of [`bin/train ready worktree-w`, `bin/land --after worktree-x worktree-w`, 'git push origin worktree-w:main', 'git push --all', 'git push origin HEAD:main --all', `git push; cd ${W} && bin/land`, `cd ${TOOLKIT} && bin/land; cd ${W} && bin/land`, 'cd "$T" && bin/land', 'bin/land worktree-gone', 'git push origin main other', `cd ${path.dirname(W)}/"${path.basename(W)}" && bin/land`, 'cd - && git push', `cd ${TOOLKIT}/../${path.basename(TOOLKIT)} && git push`, 'cd sub && git push'].entries())
    assert.match(send(`u${k}`, c), /^Not pushed: [^]*Class: [^]*Replaced: /, c);
  for (const [k, c] of ['git push -q', 'git push origin HEAD:main 2>&1 | tail -3', `cd ${TOOLKIT} && git push`, `git -C ${TOOLKIT} push`].entries()) assert.equal(send(`v${k}`, c), 'null', c);
  // what git says: a tree that changes a file the other's review answers for, merged, picked, squashed or copied, ships its debt; a config may send more than one branch
  const [merged, picked, apart] = ['merged', 'picked', 'apart'].map((k) => `${W}-${k}`);
  tree(merged, commit(own, 'more.txt')); tree(picked, commit(commit('origin/main', 'other.txt'), 'a.mjs')); tree(apart, commit('origin/main', 'other.txt'));
  for (const [k, d] of [merged, picked].entries()) assert.match(send(`x${k}`, `cd ${d} && bin/land`), /^Not pushed: [^]*Class: /, d);
  assert.equal(send('x2', `cd ${apart} && bin/land`), 'null', 'one that holds none of it goes');
  process.env.GIT_CONFIG_COUNT = '1'; process.env.GIT_CONFIG_KEY_0 = 'push.default'; process.env.GIT_CONFIG_VALUE_0 = 'matching';
  try { assert.match(send('x3', 'git push'), /^Not pushed: [^]*Class: /, 'push.default matching'); } finally { for (const k of ['COUNT', 'KEY_0', 'VALUE_0']) delete process.env[`GIT_CONFIG_${k}`]; }
  // a git that is killed before it answers is no answer: the push waits
  const bin = fs.mkdtempSync(path.join(os.tmpdir(), 'test-gates-git-')), PATH = process.env.PATH, real = spawnSync('which', ['git'], { encoding: 'utf8' }).stdout.trim();
  try {
    process.env.PATH = `${bin}:${PATH}`;
    for (const [k, asked] of ['--get-regexp', 'origin/main...HEAD'].entries()) {
      fs.writeFileSync(path.join(bin, 'git'), `#!/bin/sh\ncase "$*" in *${asked}*) kill -9 $$;; esac\nexec "${real}" "$@"\n`, { mode: 0o755 });
      assert.match(send(`y${k}`, `cd ${apart} && bin/land`), /^Not pushed: [^]*Class: /, `git killed at ${asked}`);
    }
  } finally { process.env.PATH = PATH; fs.rmSync(bin, { recursive: true, force: true }); }
  more(withId(call('Bash', { command: 'git push' }), 't2'), result('t2', false));
  assert.match(at(s, 't3', W), /Class: [^]*Replaced: /, 'and its push leaves the other tree its questions');
  // a state kept in the older shape, one list for all trees, still owes them
  const f = statePath(s.id), st = JSON.parse(fs.readFileSync(f, 'utf8')); st.answers = { by: ['v1'], got: [], trees: [W] }; fs.writeFileSync(f, JSON.stringify(st));
  assert.match(at(s, 't4', W), /Class: [^]*Replaced: /); assert.match(at(s, 't5', TOOLKIT), /Class: /, 'its files unknown, every push waits');
  st.answers = { by: ['v1'], got: [] }; st.since = { files: {}, wide: [] }; fs.writeFileSync(f, JSON.stringify(st));
  assert.match(send('t7', 'git push; true'), /^Not pushed: [^]*Class: /, 'one with no tree named is still owed');
  st.answers = { [W]: { by: ['v1'], got: [] } }; fs.writeFileSync(f, JSON.stringify(st));
  assert.match(send('t8', `cd ${W} && bin/land 2>&1`), /^Not pushed: [^]*Class: /, 'a redirect is no tree');
  // a tree whose folder is gone holds only what changes its files; one answered and carried along is settled by that push
  const kept = (got) => { const x = JSON.parse(fs.readFileSync(f, 'utf8')); x.answers = { [`${W}-gone`]: { by: ['v1'], got, files: ['a.mjs'] } }; fs.writeFileSync(f, JSON.stringify(x)); };
  kept([]); assert.equal(send('g1', `cd ${apart} && bin/land`), 'null'); assert.match(send('g2', `cd ${merged} && bin/land`), /^Not pushed: [^]*Class: /);
  kept(['Class', 'Replaced']); assert.equal(send('g3', `cd ${merged} && bin/land`), 'null');
  more(withId(call('Bash', { command: `cd ${merged} && bin/land` }), 'g3'), result('g3', false)); send('g4', 'git status');
  assert.equal(JSON.parse(fs.readFileSync(f, 'utf8')).answers, undefined, 'its next batch answers for itself');
  // a tree that landed and was removed owes nothing, its files known or not; one still there, or gone with a commit main lacks, does (report 059df1bf)
  const left = `${W}-left`, branch = `worktree-${path.basename(left)}`; t.after(() => spawnSync('git', ['-C', TOOLKIT, 'branch', '-D', branch]));
  const owes = (dir) => fs.writeFileSync(f, JSON.stringify({ ...JSON.parse(fs.readFileSync(f, 'utf8')), answers: { [dir]: { by: ['v1'], got: [] } } }));
  git(['branch', branch, own]); owes(left); assert.match(send('l1', `cd ${apart} && bin/land`), /^Not pushed: [^]*Class: /, 'gone, not landed');
  git(['branch', '-f', branch, 'origin/main']); fs.mkdirSync(left); assert.match(send('l2', `cd ${apart} && bin/land`), /^Not pushed: [^]*Class: /, 'landed, still there');
  fs.rmdirSync(left); assert.match(send('l3', `cd ${apart} && bin/land`), /^Not pushed: [^]*Class: /, 'gone, its branch where it began: no work of its own was seen');
  // the tree and its branch gone in one call: the last commit of its own says whether it landed, else what was pushed to the door (report cb744bf7)
  t.after(() => spawnSync('git', ['-C', TOOLKIT, 'worktree', 'remove', '--force', left]));
  const landed = git(['commit-tree', 'origin/main^{tree}', '-p', 'origin/main~1', '-m', 'x'], { env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } }); // (what main's last commit changed, under another hash: a squash)
  const gone = (id, head, at = head) => { owes(left); git(['branch', '-f', branch, at]); git(['worktree', 'add', '-q', '--no-checkout', '--detach', left, head]); send(id, 'git status'); git(['worktree', 'remove', '--force', left]); };
  const cut = () => git(['branch', '-D', branch]);
  gone('l4', landed); assert.equal(send('l4b', 'git status'), 'null'); cut(); assert.equal(send('l4c', `cd ${apart} && bin/land`), 'null', 'landed and gone: let go at the next call, so its branch may go too');
  const known = () => JSON.parse(fs.readFileSync(f, 'utf8')).landed?.[left];
  assert.equal(known(), true, 'kept as landed'); fs.mkdirSync(left); send('l4d', 'git status'); fs.rmdirSync(left); assert.equal(known(), undefined, 'until a tree of its name stands again');
  gone('l5', landed); cut(); assert.equal(send('l6', 'git push origin main:refs/tags/x'), 'null', 'its last commit landed');
  gone('l7', own); cut(); assert.match(send('l8', `cd ${apart} && bin/land`), /^Not pushed: [^]*Class: /, 'its last commit did not');
  gone('l9', 'origin/main'); cut(); assert.match(send('l10', `cd ${apart} && bin/land`), /^Not pushed: [^]*Class: /, 'where it began is no work of its own');
  gone('l11', own, 'origin/main'); assert.match(send('l12', `cd ${apart} && bin/land`), /^Not pushed: [^]*Class: /, 'its branch landed, the commit it stood at did not'); cut();
  // seen on main while the tree stood, it stays landed whatever main does to its lines after; the tree's next review forgets it
  const entry = () => JSON.parse(fs.readFileSync(f, 'utf8')).answers?.[left];
  gone('l20', landed); git(['worktree', 'add', '-q', '--no-checkout', '--detach', left, 'origin/main']); send('l21', 'git status'); assert.deepEqual([entry().own, entry().on], [landed, landed]);
  const keep = (to) => fs.writeFileSync(f, JSON.stringify({ ...JSON.parse(fs.readFileSync(f, 'utf8')), answers: { [left]: { ...entry(), ...to } } }));
  more(withId(review(), 'v9'), checkResult('v9', 'No High.')); send('l22', 'git status'); assert.deepEqual([entry().own, entry().on], [undefined, undefined], 'a new review of a tree that stands');
  git(['worktree', 'remove', '--force', left]); cut(); assert.match(send('l23', `cd ${apart} && bin/land`), /^Not pushed: [^]*Class: /, 'the piece before it landed, this one did not');
  keep({ own, on: own }); assert.equal(send('l24', `cd ${apart} && bin/land`), 'null', 'landed, though main no longer holds it so');
  // a git killed as it is asked for the branch is no answer
  owes(left); keep({ own: landed }); const shim = fs.mkdtempSync(path.join(os.tmpdir(), 'test-gates-git-'));
  try {
    process.env.PATH = `${shim}:${PATH}`; fs.writeFileSync(path.join(shim, 'git'), `#!/bin/sh\ncase "$*" in *show-ref*) kill -9 $$;; esac\nexec "${real}" "$@"\n`, { mode: 0o755 });
    assert.match(send('l25', `cd ${apart} && bin/land`), /^Not pushed: [^]*Class: /, 'git killed at show-ref');
  } finally { process.env.PATH = PATH; fs.rmSync(shim, { recursive: true, force: true }); }
  assert.equal(send('l26', `cd ${apart} && bin/land`), 'null', 'the same, git answering');
  const door = `refs/remotes/origin/door/${path.basename(left)}`; t.after(() => spawnSync('git', ['-C', TOOLKIT, 'update-ref', '-d', door]));
  const push = 'update by push', hour = 36e5;
  const sent = (to, how, reviewed, any = -2 * hour) => { owes(left); const x = JSON.parse(fs.readFileSync(f, 'utf8')); x.reviewed = { '': new Date(Date.now() + any).toISOString(), [left]: new Date(Date.now() + reviewed).toISOString() }; fs.writeFileSync(f, JSON.stringify(x)); spawnSync('git', ['-C', TOOLKIT, 'update-ref', '-d', door]); git(['update-ref', '-m', how, door, to]); };
  for (const [id, a, why] of [['l13', [own, push, -hour], 'pushed and not merged'], ['l14', ['origin/main', push, hour], 'pushed before its last review: another piece of this name'], ['l15', ['origin/main', 'fetch', -hour], 'fetched, by anyone'], ['l15b', ['origin/main', push, -hour, hour], 'pushed before a review that named no tree']]) {
    sent(...a); assert.match(send(id, `cd ${apart} && bin/land`), /^Not pushed: [^]*Class: /, why);
  }
  sent('origin/main', push, -hour); assert.equal(send('l16', `cd ${apart} && bin/land`), 'null', 'pushed after its review, and merged');
  st.answers = { [W]: { by: ['v1'], got: [], files: ['a.mjs'] } }; fs.writeFileSync(f, JSON.stringify({ ...JSON.parse(fs.readFileSync(f, 'utf8')), answers: st.answers }));
  // another tree's push closes what is answered in full, so this tree's next batch answers for itself; what the review saw only in git is its too
  const set = (answers) => fs.writeFileSync(f, JSON.stringify({ ...JSON.parse(fs.readFileSync(f, 'utf8')), answers }));
  set({ [W]: { by: [], got: ['Class', 'Replaced'], files: ['a.mjs'] } });
  assert.equal(send('g7', `cd ${apart} && bin/land`), 'null'); more(withId(call('Bash', { command: `cd ${apart} && bin/land` }), 'g7'), result('g7', false));
  fs.writeFileSync(path.join(W, 'only-git.txt'), 'x\n');
  more(edit(path.relative(TOOLKIT, path.join(W, 'c.mjs')), 200), withId(review(), 'v3'), checkResult('v3', 'No High.')); send('g5', 'git status');
  const now = JSON.parse(fs.readFileSync(f, 'utf8')).answers[W];
  assert.deepEqual([now.got, ['a.mjs', 'c.mjs', 'only-git.txt'].filter((x) => !now.files.includes(x))], [[], []]);
  // git that cannot read the tree at the review leaves its files unknown, never "none"
  const index = path.join(fs.readFileSync(path.join(W, '.git'), 'utf8').slice('gitdir: '.length).trim(), 'index'), held = fs.readFileSync(index); fs.writeFileSync(index, 'broken');
  more(edit(path.relative(TOOLKIT, path.join(W, 'e.mjs')), 5), withId(review({ prompt: `Review ${W}\nRoot cause: the files were a stand-in; git now names them.\nClass: a stand-in; readers a.mjs:3 (fixed), b.mjs:9 (reads git's list)` }), 'v5'), checkResult('v5', 'No High.')); send('g8', 'git status');
  fs.writeFileSync(index, held);
  assert.equal(JSON.parse(fs.readFileSync(f, 'utf8')).answers[W].files, undefined);
  // a debt whose files no one kept stays unknown through the next review
  fs.writeFileSync(f, JSON.stringify({ ...JSON.parse(fs.readFileSync(f, 'utf8')), answers: { [W]: { by: [], got: [] } } }));
  more(edit(path.relative(TOOLKIT, path.join(W, 'd.mjs')), 5), withId(review({ prompt: `Review ${W}\nRoot cause: the files were a stand-in; git now names them.\nClass: a stand-in; readers a.mjs:3 (fixed), b.mjs:9 (reads git's list)` }), 'v4'), checkResult('v4', 'No High.'));
  assert.match(send('g6', `cd ${apart} && bin/land`), /^Not pushed: [^]*Class: /);
  fs.writeFileSync(f, JSON.stringify({ ...JSON.parse(fs.readFileSync(f, 'utf8')), answers: st.answers }));
  // answered, then shipped by a command that may have shipped several: nothing answered is left over for the next batch
  more(harness(`<task-notification>\n<tool-use-id>v1</tool-use-id>\n<status>completed</status>\n<result>${ANSWERS}</result>\n</task-notification>`));
  assert.match(at(s, 't6', W), /^Not pushed/, 'a line of another tree answers nothing for this one');
  for (const f of ['bin/check', 'tools/claude-hooks/gates.mjs', 'tools/claude-hooks/moves.mjs']) { fs.mkdirSync(path.dirname(path.join(W, f)), { recursive: true }); fs.writeFileSync(path.join(W, f), 'x\n'); }
  more(harness(`<task-notification>\n<tool-use-id>v1</tool-use-id>\n<status>completed</status>\n<result>${ANSWERS}</result>\n</task-notification>`));
  assert.equal(send('w1', `cd ${W} && bin/land; git status`), 'null', 'answered: any command ships it');
  more(withId(call('Bash', { command: `cd ${W} && bin/land; git status` }), 'w2'), result('w2', false), edit(path.relative(TOOLKIT, path.join(W, 'b.mjs')), 200), withId(review(), 'v2'), checkResult('v2', 'No High.'));
  assert.match(at(s, 'w3', W), /Class: [^]*Replaced: /);
  s.clean();
});

test('push gate: a review that names a worktree answers for that tree alone, one that names none for every tree (report c6b754f7)', (t) => {
  const [A, B] = ['a', 'b'].map((k) => path.join(TOOLKIT, '.claude/worktrees', `test-gates-${process.pid}-two-${k}`));
  for (const d of [A, B]) {
    assert.equal(spawnSync('git', ['-C', TOOLKIT, 'worktree', 'add', '-q', '--no-checkout', '--detach', d, 'origin/main']).status, 0);
    t.after(() => spawnSync('git', ['-C', TOOLKIT, 'worktree', 'remove', '--force', d]));
  }
  const work = (d, f) => edit(path.relative(TOOLKIT, path.join(d, f)), 200), odd = (d) => `Shortcuts: {"read": ["${path.basename(d)}.mjs:1"]}`;
  const s = session([user('build it'), work(A, 'a.mjs'), work(B, 'b.mjs'), withId(review({ prompt: `Review ${A}` }), 'va'), withId(review({ prompt: `Review ${B}` }), 'vb'), checkResult('va', odd(A)), checkResult('vb', odd(B))]);
  fs.writeFileSync(planPath(s.id), PLAN_TEXT);
  const land = (id, d) => String(planGate(s.id, s.file, REPOS, { id, name: 'Bash', input: { command: `cd ${d} && bin/land` } }, TOOLKIT));
  for (const [id, own, other] of [['l1', A, B], ['l2', B, A]]) {
    const said = land(id, own);
    assert.match(said, /gave 1 "Shortcuts" answer/);
    assert.ok(said.includes(odd(own)) && !said.includes(odd(other)), said);
  }
  const by = () => { const st = JSON.parse(fs.readFileSync(statePath(s.id), 'utf8')); return [st.answers, st.principles].map((o) => [A, B].map((d) => o[d].by)); };
  assert.deepEqual(by(), [[['va'], ['vb']], [['va'], ['vb']]]);
  fs.appendFileSync(s.file, [withId(review({ prompt: 'Review the work' }), 'vc'), checkResult('vc', 'No High.')].map((x) => JSON.stringify(x)).join('\n') + '\n');
  land('l3', A);
  assert.deepEqual(by(), [[['va', 'vc'], ['vb', 'vc']], [['va', 'vc'], ['vb', 'vc']]]);
  s.clean();
  for (const d of [A, B]) for (const f of ['bin/check', 'tools/claude-hooks/gates.mjs', 'tools/claude-hooks/moves.mjs']) { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.copyFileSync(path.join(TOOLKIT, f), path.join(d, f)); } // the places the answers cite
  // what B's reviewer finds at a whole path in A holds A too, B small or not, and a place of B's own holds B alone; read as A's own reviewer's is
  const stray = { at: `${A}/bin/check:3`, what: 'a limit <b> raised', fix: 'its cause' }, near = { at: 'bin/check:4', what: 'a sleep over a race', fix: 'wait for it' }, away = 'withdrawn: the limit is the real one';
  let ofB; // the rows open in B after the last call
  const rowsOf = (n, ...said) => {
    const f = session([user('build it'), work(A, 'a.mjs'), edit(path.relative(TOOLKIT, path.join(B, 'b.mjs')), n), withId(review({ prompt: `Review ${A}` }), 'va'), withId(review({ prompt: `Review ${B}` }), 'vb'), ...said.map(([id, text]) => checkResult(id, text))]);
    fs.writeFileSync(planPath(f.id), PLAN_TEXT);
    const no = String(planGate(f.id, f.file, REPOS, { id: 'l7', name: 'Bash', input: { command: `cd ${A} && bin/land` } }, TOOLKIT)), { said: heard, rows = [], odd = [] } = JSON.parse(fs.readFileSync(statePath(f.id), 'utf8')).principles[A].hunt;
    ofB = JSON.parse(fs.readFileSync(statePath(f.id), 'utf8')).principles[B]?.hunt?.rows?.filter((r) => !r.closed).map((r) => r.what);
    f.clean();
    assert.match(no, /^Not pushed: /);
    return [rows.filter((r) => !r.closed).map((r) => [r.at, r.what]), !!heard, odd.length];
  };
  const held = [[['bin/check:3', stray.what]], false, 0], none = [[], false, 0], found = hunted([], [stray, near]);
  for (const n of [200, 10]) assert.deepEqual(rowsOf(n, ['vb', found]), held, `B of ${n} lines`);
  assert.deepEqual(rowsOf(200, ['vb', found], ['vb', found.replace('<b>', '&lt;b&gt;')]), held, 'delivered twice, once with its marks as entities');
  assert.deepEqual(rowsOf(200, ['vb', found], ['vb', hunted([], [], [{ at: stray.at, what: stray.what, by: away }])]), none, 'closed by who found it');
  assert.deepEqual(rowsOf(200, ['vb', found], ['va', hunted([], [], [{ at: 'bin/check:3', what: stray.what, by: away }])]), [[], true, 0], "closed by the tree's own reviewer");
  assert.deepEqual(ofB, [stray.what, near.what], "closed by a place of A's own words, which B cannot know");
  assert.deepEqual(rowsOf(200, ['vb', found], ['va', hunted(['bin/check:1'], [], [{ at: stray.at, what: stray.what, by: away }])]), [[], true, 0], 'closed at its whole path');
  assert.deepEqual(ofB, [near.what], 'closed so in both');
  const own = { ...near, at: 'bin/check:5', what: 'a value dropped' };
  assert.deepEqual(rowsOf(200, ['va', hunted([], [own])], ['vb', hunted(['bin/check:1'], [stray], [{ at: `${A}/bin/check:5`, what: own.what, by: 'bin/check:9' }])]), [[['bin/check:5', own.what], ['bin/check:3', stray.what]], true, 0], 'a close that fails takes no found row with it');
  assert.deepEqual(rowsOf(200, ['va', hunted([], [own])], ['vb', hunted(['bin/check:1'], [], [{ at: `${A}/bin/check:5`, what: own.what, by: away }])]), [[], true, 0], "A's own row, closed by B's reviewer");
  for (const bad of [{ at: stray.at, fix: 'x' }, { ...stray, what: '' }, { ...stray, at: [stray.at] }]) assert.deepEqual(rowsOf(200, ['vb', hunted([], [bad])]), none, JSON.stringify(bad));
  // a tree written in other letters is heard where the disk takes them for the same
  if (fs.existsSync(A.toUpperCase())) {
    const f = session([user('build it'), work(A, 'a.mjs'), withId(review({ prompt: `Review ${path.dirname(A)}/${path.basename(A).toUpperCase()}` }), 'vu')]);
    fs.writeFileSync(planPath(f.id), PLAN_TEXT);
    planGate(f.id, f.file, REPOS, { id: 'l9', name: 'Bash', input: { command: `cd ${A} && bin/land` } }, TOOLKIT);
    assert.deepEqual(JSON.parse(fs.readFileSync(statePath(f.id), 'utf8')).answers[A].by, ['vu']);
    f.clean();
  }
  // a background reviewer is heard by its agent's id too, in the other tree's list as in its own
  const h = session([user('build it'), work(A, 'a.mjs'), work(B, 'b.mjs'), withId(review({ prompt: `Review ${B}`, run_in_background: true }), 'vh'), checkResult('vh', 'Async agent launched successfully.\nagentId: abcd1234 (internal ID)')]);
  fs.writeFileSync(planPath(h.id), PLAN_TEXT);
  planGate(h.id, h.file, REPOS, { id: 'l10', name: 'Bash', input: { command: `cd ${A} && bin/land` } }, TOOLKIT);
  assert.deepEqual([A, B].map((d) => { const p = JSON.parse(fs.readFileSync(statePath(h.id), 'utf8')).principles[d]; return [p.by, p.others]; }), [[[], ['vh', 'abcd1234']], [['vh', 'abcd1234'], undefined]]);
  h.clean();
  // a tree since removed, named beside a live one, hears that review
  const gone = path.join(TOOLKIT, '.claude/worktrees', `test-gates-${process.pid}-two-gone`);
  const g = session([user('build it'), work(gone, 'g.mjs'), work(B, 'b.mjs'), withId(review({ prompt: `Review ${gone} and ${B}` }), 'vg')]);
  fs.writeFileSync(planPath(g.id), PLAN_TEXT);
  planGate(g.id, g.file, REPOS, { id: 'l8', name: 'Bash', input: { command: `cd ${B} && bin/land` } }, TOOLKIT);
  const kept = JSON.parse(fs.readFileSync(statePath(g.id), 'utf8')).answers;
  assert.deepEqual([gone, B].map((d) => kept[d]?.by), [['vg'], ['vg']]);
  g.clean();
  // B, reviewed and answered, then written again: a review of A alone, and a Stop after it, leave B's new lines waiting; one of B, or of no tree, settles them
  const REMEASURED = PLAN_TEXT.replace(/^before:.*$/m, '$&\nafter: node eval.mjs — 0 of 9 differ').replace('## Goal\nx', '## Goal\nx\ncourse: kept\noutcome: land');
  const lined = (d, f, n) => edit(path.relative(TOOLKIT, path.join(d, f)), n), about = (d, id) => [withId(review({ prompt: d ? `Review ${d}` : 'Review the work' }), id), checkResult(id, ANSWERS)];
  for (const [last, waits, late = []] of [[A, true], [B, false], ['', false], [B, true, [lined(B, 'c.mjs', 200)]], ['', true, [lined(B, 'c.mjs', 200)]]]) for (const stops of last === A ? [0, 2] : [1]) {
    const w = session([user('build it'), lined(B, 'b.mjs', 200), ...about(B, 'v1'), ...(late.length ? [] : [lined(B, 'c.mjs', 200)]), lined(A, 'a.mjs', 200), ...about(last, 'v2'), ...late]);
    fs.writeFileSync(planPath(w.id), REMEASURED);
    for (let k = 0; k < stops; k++) stopGate(w.id, w.file, REPOS, `${DONE}\nDocs: right.`);
    const no = String(planGate(w.id, w.file, REPOS, { id: 'l11', name: 'Bash', input: { command: `cd ${B} && bin/land` } }, TOOLKIT));
    assert.equal(/changed since the last independent review[^]*c\.mjs \(200\)/.test(no), waits, `a review of ${last ? path.basename(last) : 'no tree'}, ${late.length} written after it, ${stops} stops: ${no.slice(0, 300)}`);
    w.clean();
  }
  // a piece whose review still runs is not closed by small committed work beside it: its Stop asks for the closing lines once the review is in
  const p = session([user('build it'), lined(A, 'a.mjs', 200), lined(B, 'b.mjs', 5), withId(review({ prompt: `Review ${A}`, run_in_background: true }), 'vp'), checkResult('vp', 'Async agent launched successfully.\nagentId: abcd5678 (internal ID)')]);
  stopGate(p.id, p.file, REPOS, 'Done.');
  const kept5 = JSON.parse(fs.readFileSync(statePath(p.id), 'utf8'));
  assert.deepEqual([kept5.owed, kept5.closedAt, Object.keys(kept5.total.files).length], [true, '', 2]);
  p.clean();
  // B's lines waiting unread size no later piece: small committed work in A, reviewed or not, owes no closing lines and is asked no plan; B still waits
  const q = session([user('build it'), lined(B, 'b.mjs', 200), withId(review({ prompt: `Review ${A}` }), 'vq0'), checkResult('vq0', ANSWERS)]), more = (...x) => fs.appendFileSync(q.file, x.map((y) => JSON.stringify(y)).join('\n') + '\n'), stq = () => JSON.parse(fs.readFileSync(statePath(q.id), 'utf8'));
  fs.writeFileSync(planPath(q.id), REMEASURED);
  assert.equal(stopGate(q.id, q.file, REPOS, `${DONE}\nDocs: right.`), null);
  const late = (rec) => ({ ...rec, timestamp: new Date(Date.now() + 5000).toISOString() });
  for (const k of [1, 2, 3]) {
    more(late(lined(A, `a${k}.mjs`, 5)), late(withId(review({ prompt: `Review ${A}` }), `vq${k}`)), late(checkResult(`vq${k}`, 'No High.')));
    assert.equal(stopGate(q.id, q.file, REPOS, 'Done.'), null, `small piece ${k}`);
    assert.equal(stq().owed, false);
  }
  assert.match(String(planGate(q.id, q.file, REPOS, { id: 'l12', name: 'Bash', input: { command: `cd ${B} && bin/land` } }, TOOLKIT)), /b\.mjs \(200\)/);
  q.clean();
  // whatever takes lines from the piece's count takes them from the unread one too, and nothing else reads it
  const ago = (sec, rec) => ({ ...rec, timestamp: new Date(Date.now() - sec * 1000).toISOString() }), file = path.join(B, 'w.mjs');
  const inB = (...a) => assert.equal(spawnSync('git', ['-C', B, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { env: { ...process.env, GIT_COMMITTER_DATE: new Date(Date.now() - 30000).toISOString() } }).status, 0, a.join(' '));
  const flow = (after, first = ago(60, withId(lined(B, 'w.mjs', 200), 'ww')), agent) => {
    fs.writeFileSync(file, Array(200).fill('new').join('\n'));
    const u = session([ago(70, user('build it')), first, ago(50, withId(review({ prompt: `Review ${A}` }), 'vw')), ago(40, checkResult('vw', ANSWERS))]), subs = path.join(u.file.replace(/\.jsonl$/, ''), 'subagents');
    if (agent) { fs.mkdirSync(subs, { recursive: true }); fs.writeFileSync(path.join(subs, 'agent-1.jsonl'), agent.map((x) => JSON.stringify(x)).join('\n') + '\n'); }
    fs.writeFileSync(planPath(u.id), REMEASURED);
    after(u, (rec) => fs.appendFileSync(u.file, JSON.stringify(rec) + '\n'), () => stopGate(u.id, u.file, REPOS, `${DONE}\nDocs: right.`));
    const no = String(planGate(u.id, u.file, REPOS, { id: 'l14', name: 'Bash', input: { command: `cd ${B} && bin/land` } }, TOOLKIT)), { since, unread } = JSON.parse(fs.readFileSync(statePath(u.id), 'utf8'));
    if (agent) fs.rmSync(path.dirname(subs), { recursive: true, force: true });
    u.clean();
    return [no.match(/w\.mjs \(\d+\)/)?.[0], since.files[file], unread.files[file]];
  };
  const waiting = ['w.mjs (200)', undefined, 200], none200 = [undefined, undefined, undefined];
  assert.deepEqual(flow((u, more, stop) => { stop(); assert.ok(!fs.existsSync(carryPath()) || !JSON.parse(fs.readFileSync(carryPath(), 'utf8'))[u.id], 'never handed to another session'); }), waiting);
  assert.deepEqual(flow((u, more) => { advance(u.id, u.file, REPOS); more(result('ww', true)); }), none200, 'its write failed');
  assert.deepEqual(flow(() => {}, ago(60, lined(B, 'x.mjs', 1)), [ago(55, lined(B, 'w.mjs', 200))]), waiting, "a subagent's, read after the review it came before");
  assert.deepEqual(flow(() => fs.utimesSync(file, new Date(Date.now() - 55000), new Date(Date.now() - 55000)), ago(60, lined(B, 'x.mjs', 1)), [ago(56, withId(call('Bash', { command: `cd ${B} && python3 make.py` }), 'ws')), ago(54, result('ws', false))]), waiting, "a subagent's script, the same");
  inB('add', 'w.mjs');
  assert.deepEqual(flow((u, more, stop) => { inB('commit', '-qm', 'w'); stop(); more(lined(B, 'x.mjs', 1)); }), waiting, 'committed, and another edit in its tree after the Stop');
  assert.deepEqual(flow((u, more, stop) => { fs.appendFileSync(file, 'more\n'); stop(); inB('checkout', '--', 'w.mjs'); }, ago(20, withId(lined(B, 'w.mjs', 200), 'ww'))), none200, 'put back after the Stop');
  // small committed work closes its piece and its lines wait on: the next edit does not take them for a file put back (5400c934)
  fs.writeFileSync(file, 'small\n'); inB('commit', '-qm', 'small', '--', 'w.mjs');
  const c = session([ago(70, user('build it')), ago(60, lined(B, 'w.mjs', 90))]), next = (...x) => fs.appendFileSync(c.file, x.map((y) => JSON.stringify(y)).join('\n') + '\n');
  fs.writeFileSync(planPath(c.id), REMEASURED);
  const landB = (id) => String(planGate(c.id, c.file, REPOS, { id, name: 'Bash', input: { command: `cd ${B} && bin/land` } }, TOOLKIT));
  assert.equal(stopGate(c.id, c.file, REPOS, 'Done.'), null);
  assert.ok(JSON.parse(fs.readFileSync(statePath(c.id), 'utf8')).closedAt, 'closed');
  next(lined(B, 'x.mjs', 60));
  assert.match(landB('l15'), /w\.mjs \(90\)/);
  c.clean();
  // a review of a tree whose lines wait unread, their piece closed, owes its answers as any does
  const d = session([user('build it'), lined(A, 'a.mjs', 200), ...about(A, 'vd1'), lined(B, 'y.mjs', 200)]), std = () => JSON.parse(fs.readFileSync(statePath(d.id), 'utf8'));
  fs.writeFileSync(planPath(d.id), REMEASURED);
  assert.equal(stopGate(d.id, d.file, REPOS, `${DONE}\nDocs: right.`), null);
  assert.deepEqual([std().unread.files[path.join(B, 'y.mjs')], std().principles[B]], [200, undefined]);
  fs.appendFileSync(d.file, [withId(review({ prompt: `Review ${B}` }), 'vd2'), checkResult('vd2', 'No High.')].map((x) => JSON.stringify(x)).join('\n') + '\n');
  assert.match(String(planGate(d.id, d.file, REPOS, { id: 'l16', name: 'Bash', input: { command: `cd ${B} && bin/land` } }, TOOLKIT)), /^Not pushed: the review of \S+-two-b answered 0 of the 10 principles/);
  // …but a tree since removed, whose lines wait there, opens none: nobody can answer for it
  const v = session([user('build it'), lined(A, 'a.mjs', 200), ...about(A, 've1'), lined(gone, 'g.mjs', 200)]), stv = () => JSON.parse(fs.readFileSync(statePath(v.id), 'utf8'));
  fs.writeFileSync(planPath(v.id), REMEASURED);
  assert.equal(stopGate(v.id, v.file, REPOS, `${DONE}\nDocs: right.`), null);
  assert.equal(stv().unread.files[path.join(gone, 'g.mjs')], 200);
  fs.appendFileSync(v.file, JSON.stringify(withId(review({ prompt: `Review ${B}` }), 've2')) + '\n');
  advance(v.id, v.file, REPOS);
  assert.deepEqual([stv().principles[gone], stv().answers[gone], stv().unread.files], [undefined, undefined, {}]);
  // a repo's first edit goes with its last waiting line, whatever a worktree inside its folder still holds
  fs.writeFileSync(statePath(v.id), JSON.stringify({ ...stv(), since: { files: { [path.join(B, 'z.mjs')]: 5 }, wide: [] }, from: { [TOOLKIT]: '2026-12-30T10:00:00.000Z', [B]: '2026-12-30T10:00:00.000Z' } }));
  advance(v.id, v.file, REPOS);
  assert.deepEqual(Object.keys(stv().from), [B]);
  advance(v.id, v.file, []);
  assert.deepEqual(Object.keys(stv().from), [B], 'no repo known: none is let go');
  // …before the next edit is read: B pushed and edited since, all in one pass, dates from that edit
  const pushed = (id) => [withId(call('Bash', { command: `cd ${B} && git push` }), id), result(id, false)];
  fs.appendFileSync(v.file, [...pushed('vp'), lined(B, 'z.mjs', 5)].map((x) => JSON.stringify(x)).join('\n') + '\n');
  advance(v.id, v.file, REPOS);
  assert.ok(stv().from[B] > '2026-12-30T10:00:00.000Z', stv().from[B]);
  // an agent's tree the review did not name opens none either
  fs.writeFileSync(statePath(v.id), JSON.stringify({ ...stv(), principles: {}, answers: {}, agentTrees: [B], ownTrees: [], since: { files: {}, wide: [] }, unread: { files: { [path.join(B, 'z.mjs')]: 200 }, wide: [] } }));
  fs.appendFileSync(v.file, JSON.stringify(withId(review({ prompt: 'Review the work' }), 've3')) + '\n');
  advance(v.id, v.file, REPOS);
  assert.deepEqual([stv().principles, stv().answers], [{}, {}]);
  v.clean();
  d.clean();
  // a state main's code saved is read: its one time is every tree's
  const o = session([user('build it'), lined(A, 'a.mjs', 200)]);
  advance(o.id, o.file, REPOS);
  const { reviewed: _r, unread: _u, ...was } = JSON.parse(fs.readFileSync(statePath(o.id), 'utf8'));
  fs.writeFileSync(statePath(o.id), JSON.stringify({ ...was, reviewedAt: '2026-12-30T10:00:00.000Z' }));
  assert.match(String(planGate(o.id, o.file, REPOS, { id: 'l13', name: 'Bash', input: { command: `cd ${A} && bin/land` } }, TOOLKIT)), /launched 2026-12-30 10:00\), lines: a\.mjs \(200\)/);
  o.clean();
  // a tree the review does not name owes its own, in slices that add up to full size too, before a Stop and after; one whose prompt names it clears it
  const a = (n) => edit(path.relative(TOOLKIT, path.join(A, 'a.mjs')), n);
  for (const slices of [[200], [90, 90]]) {
    const o = session([user('build it'), a(slices[0]), work(B, 'b.mjs'), withId(review({ prompt: `Review ${B}` }), 'vb'), checkResult('vb', ANSWERS), ...slices.slice(1).map(a)]);
    fs.writeFileSync(planPath(o.id), PLAN_TEXT);
    const send = (id) => String(planGate(o.id, o.file, REPOS, { id, name: 'Bash', input: { command: `cd ${A} && bin/land` } }, TOOLKIT)), why = `${slices} lines`;
    assert.match(send('l4'), /^Not pushed: /, why);
    stopGate(o.id, o.file, REPOS, DONE);
    const said = send('l5');
    assert.match(said, /^Not pushed: /, `${why}, after a Stop`);
    assert.ok(said.includes(A) && !said.includes(`reviewer of ${B}`), said);
    fs.appendFileSync(o.file, [withId(review({ prompt: `Review ${A}` }), 'va'), checkResult('va', ANSWERS)].map((x) => JSON.stringify(x)).join('\n') + '\n');
    assert.doesNotMatch(send('l6'), /^Not pushed: the review/, `${why}, once its own reviewer answered`);
    o.clean();
  }
});

test('push gate: the review that lets work through answers every principle, each at a place that exists, or not met with its owner', () => {
  const push = (s, id) => String(planGate(s.id, s.file, REPOS, { id, name: 'Bash', input: { command: 'git push' } }, TOOLKIT));
  const s = session([user('build it'), edit('a.mjs', 200)]), more = (...r) => fs.appendFileSync(s.file, r.map((x) => JSON.stringify(x)).join('\n') + '\n');
  const all = principleList(), [a, b, c, d] = all, set = ANSWERS.split('\n').slice(-2).join('\n');
  assert.ok(all.length > 1 && all.every((p) => push(s, 'x1').includes(`\n  ${p.id} · ${p.name}`)), 'the brief asks each, as §D 0 lists them');
  const lines = (over) => all.map((p) => over[p.id] ?? `${p.id}: met — bin/check:1`).filter(Boolean).join('\n');
  let k = 0; const hear = (text) => more(withId(review(), `r${++k}`), checkResult(`r${k}`, text));
  hear(`${set}\n${lines({ [a.id]: '', [b.id]: `${b.id}: met — tools/gone.mjs:3`, [c.id]: `${c.id}: met — bin/check:99999`, [d.id]: `${d.id}: met — it is fine` })}\n${hunted(['bin/check:1'])}`);
  const said = push(s, 'x2');
  assert.match(said, new RegExp(`answered ${all.length - 4} of the ${all.length} principles`));
  for (const [p, why] of [[a, 'no answer'], [b, 'cites tools/gone.mjs:3, which does not exist'], [c, 'cites bin/check:99999, and that file has \\d+ line'], [d, 'names no file:line']]) assert.match(said, new RegExp(`\\n  ${p.id} · ${p.name}: [^\\n]*${why}`));
  assert.match(said, /for these alone[^]*<letter>: met — <file:line[^]*bin\/report open --where/, 'and says what to write and where');
  assert.doesNotMatch(said, new RegExp(`\\n  ${all[4].id} · `), 'one that stands is not asked again');
  hear(`${a.id}: met — tools/claude-hooks/test-gates.mjs\n${b.id} · ${b.name}: met — bin/check:1\n- **${c.id}**: met — \`bin/check:1\``);
  assert.match(push(s, 'x3'), new RegExp(`answered ${all.length - 1} of`), 'a test file, the name after the letter, a list item');
  hear(`${d.id}: not met — S9`);
  assert.match(push(s, 'x4'), /S9 is no stage of the plan still to run/);
  fs.writeFileSync(planPath(s.id), `${PLAN_TEXT}## Stages\n| Stage | Goal | Measure | Exit | Today |\n|---|---|---|---|---|\n| S9 next | b | m | \`false\` | y |\n## Current stage: S9\n`);
  assert.equal(push(s, 'x5'), 'null', 'not met, and a stage of the plan owns it: known once the plan is read');
  s.clean();
  // small work is asked nothing
  const small = session([user('fix it'), edit('a.mjs', 5), withId(review(), 'q1'), checkResult('q1', 'No High.')]);
  assert.equal(push(small, 'x6'), 'null');
  small.clean();
});

// (2026-12-24: a new test had been written to expect the miss it should have caught, and no review was asked for that)
test('push gate: the review hunts for shortcuts nobody admits, and the push waits for its answer and for every row', () => {
  const push = (s, id) => String(planGate(s.id, s.file, REPOS, { id, name: 'Bash', input: { command: 'git push' } }, TOOLKIT));
  const s = session([user('build it'), edit('a.mjs', 200)]), more = (...r) => fs.appendFileSync(s.file, r.map((x) => JSON.stringify(x)).join('\n') + '\n');
  const rest = ANSWERS.split('\n').filter((l) => !/^Shortcuts:/.test(l)).join('\n');
  let k = 0; const hear = (text) => more(withId(review(), `h${++k}`), checkResult(`h${k}`, text));
  assert.match(push(s, 'g1'), /\n {2}Shortcuts: Which shortcut does the change hold: a special case by name[^\n]*\?\n[^]*\n {4}Shortcuts: \{"read": \[/, 'the question and a filled answer are handed over with the review');
  hear(rest);
  assert.match(push(s, 'g2'), /^Not pushed: the review of [^]*answered no "Shortcuts:" line/);
  hear(hunted([], [row('bin/check:3', 'the test expects the miss'), row('bin/check:4', 'the limit is raised to 90 s')]));
  assert.match(push(s, 'g3'), /left 2 shortcut\(s\) open[^]*"at":"bin\/check:3","what":"the test expects the miss"[^]*raised to 90 s/);
  hear(hunted(['bin/check:1']));
  assert.match(push(s, 'g4'), /left 2 shortcut/, 'a later review that finds none closes no row');
  const fixed = hunted([], [], [{ at: 'bin/check:3', what: 'the test expects the miss', by: 'bin/check:5' }]);
  hear(fixed);
  assert.match(push(s, 'g5'), /"bin\/check:5" does not close bin\/check:3[^]*left 2 shortcut/, 'nothing changed there since');
  fixes.add('bin/check:5');
  hear(fixed);
  assert.match(push(s, 'g6'), /^(?![^]*not in the form)[^]*left 1 shortcut\(s\) open[^]*raised to 90 s/);
  hear(hunted([], [], [{ at: 'bin/check:4', what: 'the limit is raised to 90 s', by: 'withdrawn: the slow step is the network itself' }]));
  assert.equal(push(s, 'g7'), 'null', 'every row closed');
  fixes.clear(); s.clean();
  // small work is asked nothing
  const small = session([user('fix it'), edit('a.mjs', 5), withId(review(), 'q1'), checkResult('q1', 'No High.')]);
  assert.equal(push(small, 'g9'), 'null');
  small.clean();
});
test('push gate: a background reviewer said back answers again under its agent id, and another one\'s answer does not stand for it', () => {
  const push = (s, id) => String(planGate(s.id, s.file, REPOS, { id, name: 'Bash', input: { command: 'git push' } }, TOOLKIT));
  const launched = (id, agent) => [withId(review(), id), checkResult(id, `Async agent launched successfully.\nagentId: ${agent}`)];
  const s = session([user('build it'), edit('a.mjs', 200), ...launched('b1', 'aaaa1111'), ...launched('b2', 'bbbb2222')]), more = (r) => fs.appendFileSync(s.file, JSON.stringify(r) + '\n');
  const ends = (id, agent, text) => more(harness(`<task-notification>\n<task-id>${agent}</task-id>\n<tool-use-id>${id}</tool-use-id>\n<status>completed</status>\n<result>${text}</result>\n<usage>9</usage>\n</task-notification>`));
  const back = (agent, text) => more({ type: 'queue-operation', operation: 'enqueue', content: `<agent-message from="${agent}">\n${text}\n</agent-message>` });
  ends('b1', 'aaaa1111', 'Shortcuts: one, the retry'); ends('b2', 'bbbb2222', ANSWERS);
  assert.match(push(s, 'p1'), /gave 1 "Shortcuts" answer[^]*> Shortcuts: one, the retry\n/);
  back('aaaa1111', hunted(['bin/check:1']));
  back('aaaa1111', 'Shortcuts: one, the retry');
  assert.equal(push(s, 'p2'), 'null', 'and the first message, delivered again, is not owed twice');
  more(withId(review(), 'b3')); more(checkResult('b3', 'Shortcuts: none\nagentId: cccc3333 (use SendMessage to continue it)'));
  assert.match(push(s, 'p3'), /gave 1 "Shortcuts" answer/);
  ends('resumed', 'cccc3333', hunted(['bin/check:1']));
  assert.equal(push(s, 'p4'), 'null', 'a foreground one, asked again by its agent id');
  s.clean();
});

const LATE = { '*': { late: true, why: 'the count took over 8 s' } };
test('a count that ran out of time says "not counted": the edit passes, the push waits, and it is no pass at the close', () => {
  const s = session([user('build it')]), plan = planPath(s.id), push = (id) => planGate(s.id, s.file, REPOS, { id, name: 'Bash', input: { command: 'git push' } }, TOOLKIT);
  fs.writeFileSync(plan, MOVES('moves: A1 to 2'));
  counter.run = () => LATE;
  try {
    assert.equal(bigEdit(s), null, 'the edit is never held for a busy machine');
    assert.match(wentOn.line, /^Went on without a start number for A1: not counted \(the count took over 8 s\)/, 'and is told what it goes on without');
    assert.deepEqual([lastStart(s).promised, lastStart(s).before], [{ A1: 2 }, undefined], 'the promise is recorded, its start is not');
    fs.appendFileSync(s.file, [edit('a.mjs', 200), withId(review(), 'v1'), checkResult('v1', ANSWERS)].map((x) => JSON.stringify(x)).join('\n') + '\n');
    assert.match(String(push('p1')), /^Not pushed: [^]*A1[^;]*not counted \(the count took over 8 s\)/);
    fs.writeFileSync(plan, ENDED('moves: A1 to 2', 'outcome: land\nlesson: none — a test'));
    assert.match(String(stopGate(s.id, s.file, REPOS, CLOSE)), /A1[^;]*not counted \(the count took over 8 s\)/, 'nor a pass at the close');
    // the start is counted late, on the tree the change began from, and the promise held to it
    counter.run = (root, base) => (base ? { A1: { n: 2, of: 33 } } : { A1: { n: 1, of: 33 } });
    assert.match(String(push('p2')), /A1 to 2, no better than its 2 at the start/, 'an easy promise nobody could check at the edit');
    assert.deepEqual(lastStart(s).before, { A1: { n: 2, of: 33 } }, 'the start is recorded once counted');
    fs.writeFileSync(plan, ENDED('moves: A1 to 2\nmoves changed (2026-12-22): A1 to 1 — it began at 2'));
    assert.equal(push('p3'), null, 'a dated change frees it');
  } finally { counter.run = fakeCounts; }
  s.clean();
});

test('counter: a gate counts the numbers a plan promises, and only those', () => {
  const s = session([user('build it')]), asked = [];
  fs.writeFileSync(planPath(s.id), MOVES('moves: A1 to 2'));
  counter.run = (root, base, ids) => { asked.push(ids); return { A1: { n: 4, of: 33 }, C1: { unasked: true }, H1: { unasked: true } }; };
  try {
    assert.equal(bigEdit(s), null);
    assert.deepEqual(asked, [['A1']], 'all of them take longer than a hook has');
    assert.deepEqual(lastStart(s).before, { A1: { n: 4, of: 33 } }, 'one not asked for is no start number');
    s.clean();
  } finally { counter.run = fakeCounts; }
  const got = realCount(TOOLKIT, false, ['H1']);
  assert.ok(got['*']?.late || (!got.H1.unasked && got.A1.unasked), JSON.stringify(got));
});

test('answers: "nothing" with its reason is one, and a cited line is one the change touched', () => {
  const dir = repo(), g = (...a) => assert.equal(spawnSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a]).status, 0, a.join(' '));
  fs.writeFileSync(path.join(dir, 'a.mjs'), 'one\ntwo\nthree\nfour\n'); fs.writeFileSync(path.join(dir, 'gone.mjs'), 'x\ny\n'); fs.writeFileSync(path.join(dir, 'README.md'), '# r\n');
  g('add', '.'); g('commit', '-qm', 'base'); g('update-ref', 'refs/remotes/origin/main', 'HEAD');
  fs.writeFileSync(path.join(dir, 'a.mjs'), 'one\nTWO\nthree\n'); fs.rmSync(path.join(dir, 'gone.mjs')); g('commit', '-qam', 'change');
  assert.deepEqual([...realTouched.of(dir, 'HEAD~1', 'HEAD')].sort(), ['a.mjs:2', 'a.mjs:4', 'gone.mjs:1', 'gone.mjs:2'], 'between two commits');
  assert.equal(realTouched.of(dir, 'HEAD', 'HEAD').size, 0, 'an empty range touched nothing');
  fs.writeFileSync(path.join(dir, 'new.mjs'), 'n\n');
  const stub = touched.of, says = (t) => answered(t, [dir]).join();
  touched.of = realTouched.of;
  try {
    for (const at of ['a.mjs:2', `${dir}/a.mjs:2`, 'a.mjs:4', 'gone.mjs:1', 'new.mjs:1']) assert.equal(says(`Class: a guess nobody checked, ${at}`), 'Class', `${at}: changed, removed or new`);
    for (const at of ['README.md:1', 'a.mjs:1', 'a.mjs:3', 'a.mjs:22', 'new.mjs:2', 'b/a.mjs:2']) assert.equal(says(`Class: a guess nobody checked, ${at}`), '', `${at}: not of this change`);
    for (const t of ['Replaced: nothing — the check is new and no script did its job', '**Replaced:** nothing, because the check is new, README.md:1', 'Replaced: none — the check is new here', 'Replaced: nothing was removed — the gate is new, a.mjs:2', 'Replaced: nothing in a.mjs: the gate is new']) assert.equal(says(t), 'Replaced', t);
    for (const t of ['Replaced: nothing', 'Replaced: nothing removed', 'Replaced: nothing — README.md:1', 'Replaced: nothing — n/a', 'Replaced: nothing, a.mjs:2', 'Replaced: none, a.mjs:2', 'Replaced: a.mjs:2', 'Replaced: x a.mjs:2', 'Class: a.mjs:2', 'Class: x, a.mjs:2', 'Class: tools/shared/lock.mjs and bin/check, a.mjs:2', 'Replaced: nothing — tools/shared/lock.mjs', 'Class: nothing — there is no class of fault here']) assert.equal(says(t), '', t);
    const two = 'Replaced: the second reader of the list, a.mjs:2';
    for (const t of [`Class:\n${two}`, `Class: tbd\n**${two}`, `- Class:\n- ${two}`]) assert.equal(says(t), 'Replaced', `${t}: the next answer's words are not this one's`);
    assert.equal(says(`Replaced:\nClass: a guess nobody checked, a.mjs:2`), 'Class', 'either way round');
    assert.equal(says(`Class: a guess\nnobody checked, a.mjs:2\n${two}`), 'Class,Replaced', 'an answer over two lines is whole');
  } finally { touched.of = stub; fs.rmSync(dir, { recursive: true, force: true }); }
});

