// The suite of a plan's stages, pieces, exits and progress (stages.mjs), and of how the gates hold a session to them.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { planGate, stopGate, planPath, advance, openPlans, OUTCOME, methodGaps, methodTerms } from './gates.mjs';
import { planDone, ownerLine, ownerOf, noteCurrent, revalidationGaps, currentFile, REVALIDATE_FROM, progressGaps, logProgress, progressFile, appetiteMs, startFile, sizeGaps, openingGaps, stageList, placesOf, REPORTS_FROM, pieceStart, pieceEnd, goalHash, lessonGaps, phaseGaps, deviates } from './stages.mjs';
import { principleList, principleGaps, judged, ownedElsewhere } from './moves.mjs';
import { listOf } from '../toolkit-check/principles.mjs';
import { note } from './refusals.mjs';
import { gatesBench, TOOLKIT, REPOS, ticking, gitIn, touched, user, PLAN_TEXT, DONE, call, edit, review, withId, at, lines } from './gates-bench.mjs';

const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-stages-')));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
// state, plans and the carry between sessions live in tmp: the tests keep their own
process.env.TOOLKIT_STATE_DIR = tmp; // never the real plans
process.env.TOOLKIT_LOCK_DIR = path.join(tmp, 'toolkit-measure.lock'); // never the real lock
const { session } = gatesBench(tmp);

test('a plan\'s owner line gives its text whole and the session it names, whatever marks either is in', () => {
  for (const [line, whole, name] of [['Owner: me', 'me', 'me'], ['**Owner**: `me`', 'me', 'me'], ['**Owner:** me, then wow', 'me, then wow', 'me'], ['No owner yet', '', '']]) assert.deepEqual([ownerLine(`# P\n\n${line}\n`), ownerOf(`# P\n\n${line}\n`)], [whole, name], line);
});

test('re-validation: a stage that becomes current is checked against what moved, with its token plan, before its first full-size edit (§D 28)', () => {
  const s = session([edit('a.mjs'), edit('b.mjs'), edit('c.mjs')]);
  const next = { name: 'Edit', input: { file_path: path.join(TOOLKIT, 'd.mjs'), old_string: 'a', new_string: 'b' } };
  const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv'); };
  const today = day(0);
  const TABLE = '| Stage | Goal | Measure | Exit | Today |\n|---|---|---|---|---|\n| S0 base | a | m | `true` | x |\n| S1 next | b | m | `false` | y |\n';
  const LIST = (x) => `Reports of ${x} (closed ${day(0)}): none\n`;
  const PLAN = (cur, lines = '') => PLAN_TEXT.replace('## Aim\nwhat the person asked', '## Aim\nwhat the person asked\nsuccess: eval shows 9 of 9 the same, `node eval.mjs`').replace('## Goal\nx', `## Goal\nx\nStage: ${cur}`) + `## Stages\n${TABLE}## Current stage: ${cur}\n${LIST(cur)}${lines}`;
  const REV = (d, body = 'aim: serves success; needs: S0 done, as assumed; exit: `false` ran today, before: 1; size: 1 holds; moved: report x settled; holds') => `Revalidated (${d}): ${body}\n`;
  const TOK = (d, body = 'models: sonnet for search; parallel: two fronts; trimmed: bin/check through tail; clears: between pieces; budget: 300k') => `Tokens (${d}): ${body}\n`;
  const exits = path.join(process.env.TOOLKIT_STATE_DIR, 'toolkit-stage-exits.jsonl');
  const gate = (text) => { fs.writeFileSync(planPath(s.id), text); return String(planGate(s.id, s.file, REPOS, next, TOOLKIT)); };
  // the first stage the gate sees in a plan was current before it watched (the rule's start, or a plan laid out that day)
  assert.equal(gate(PLAN('S0')), 'null', 'a plan\'s first current stage, seen first, owes no re-validation');
  // the stage moves: S0 exits, S1 becomes current, and owes one
  fs.appendFileSync(exits, JSON.stringify({ stage: 'S0', code: 0, at: 'y', command: 'true', plan: planPath(s.id) }) + '\n');
  assert.match(gate(PLAN('S1')), /a "Revalidated \(YYYY-MM-DD\): …" line under "Current stage: S1", dated [\d-]+ or later[^]*a "Tokens \(YYYY-MM-DD\): …" line under "Current stage: S1"/, 'a stage made current is refused before its first full-size edit until it is re-validated, with its token plan');
  assert.match(gate(PLAN('S1', REV(day(-1)) + TOK(today))), /a "Revalidated \(YYYY-MM-DD\): …" line/, 'a re-validation dated before the stage became current is not one');
  assert.match(gate(PLAN('S1', REV(today, 'aim: yes; needs: yes; exit: ran; size: 1; holds') + TOK(today))), /S1's Revalidated line to answer "before:", "moved:"/, 'each question is answered: the fresh before: and what moved');
  assert.match(gate(PLAN('S1', REV(today, 'aim: a; needs: b; exit: c, before: 1; size: 1; moved: none') + TOK(today))), /end in "holds" or "adjusted: <what>"/, 'a re-validation says it holds or what it adjusted');
  assert.match(gate(PLAN('S1', REV(today) + TOK(today, 'models: sonnet; parallel: none; trimmed: tail; clears: yes'))), /S1's Tokens line to answer "budget:"/, 'the token plan names its budget');
  assert.equal(gate(PLAN('S1', REV(today, 'aim: a; needs: b; exit: c, before: 1; size: 3, was 1; moved: S0 landed less; adjusted: Size 1 → 3') + TOK(today))), 'null', 'an adjusted re-validation with its token plan passes');
  assert.equal(gate(PLAN('S1', REV(today) + TOK(today))), 'null', 'one that holds passes');
  fs.rmSync(exits, { force: true });
  // the record: one line per change of a plan's current stage, the first one `first`
  const file = path.join(process.env.TOOLKIT_STATE_DIR, 'current-test.jsonl');
  fs.rmSync(file, { force: true });
  assert.deepEqual(noteCurrent('/p.md', 'S2', '2026-12-10', file), { plan: path.resolve('/p.md'), stage: 'S2', since: '2026-12-10', first: true }, 'the first sight of a plan is first');
  assert.equal(noteCurrent('/p.md', 'S2', '2026-12-16', file).since, '2026-12-10', 'the same stage keeps the day it became current');
  assert.deepEqual(noteCurrent('/p.md', 'S3', '2026-12-16', file), { plan: path.resolve('/p.md'), stage: 'S3', since: '2026-12-16', first: false }, 'a change is recorded with its day');
  assert.equal(fs.readFileSync(file, 'utf8').trim().split('\n').length, 2, 'only changes are written');
  assert.deepEqual(revalidationGaps('## Current stage: S3\n', { stage: 'S3', since: '2026-12-14', first: false }), [], `a stage current before the rule's start (${REVALIDATE_FROM}) owes none`);
  // a moved plan is first seen again: past the rule's start it still owes, unless its stage is the table's first row
  const after = (d) => { const x = new Date(`${REVALIDATE_FROM}T12:00:00`); x.setDate(x.getDate() + d); return x.toLocaleDateString('sv'); };
  const plan1 = PLAN('S1'), plan0 = PLAN('S0');
  assert.deepEqual(revalidationGaps(plan0, noteCurrent('/q.md', 'S0', after(1), file)), [], 'a plan first seen at its first row owes none');
  assert.equal(revalidationGaps(plan1, noteCurrent('/q.md', 'S1', after(2), file)).length, 2, 'S1 made current owes both lines');
  assert.equal(revalidationGaps(plan1, noteCurrent('/moved/q.md', 'S1', after(2), file)).length, 2, 'the same plan moved (mv) still owes both');
  assert.deepEqual(revalidationGaps(plan1, noteCurrent('/r.md', 'S1', REVALIDATE_FROM, file)), [], "a plan first seen on the rule's start day was current before it");
  assert.ok(currentFile().startsWith(process.env.TOOLKIT_STATE_DIR), 'the record lives in the state folder');
  fs.rmSync(file, { force: true });
  s.clean();
});

test('a stage opens finite: its closed list of reports, and a command for each criterion of its record, are asked for before its first full-size edit (§D 28)', () => {
  const tree = path.join(tmp, 'record'), kept = (f, body) => { fs.mkdirSync(path.join(tree, 'tools/component-contract'), { recursive: true }); fs.writeFileSync(path.join(tree, 'tools/component-contract', f), JSON.stringify(body)); };
  const file = path.join(tmp, 'opening-exits.jsonl'), LIST = 'Reports of S4 (closed 2026-12-25): none\n', gaps = (lines, since = REPORTS_FROM, of = 'Trip', state = () => 'open') => openingGaps(`# ${of}: its name\n## Current stage: S4\n${lines}`, { stage: 'S4', since }, `/${of}.md`, { tree, file, state });
  assert.match(gaps('').join('\n'), /^the reports that hold S4 open, a line of the plan's head closed as it opens: "Reports of S4 \(closed <yyyy-mm-dd>\): <id>, <id>", or "none"/, 'a stage made current owes its list');
  assert.deepEqual(gaps(LIST), [], 'none is an answer, and a plan with no record is asked for the line alone');
  kept('phases.json', { S4: { criteria: [{ id: 'keys', read: null }, { id: 'axe', read: 'true' }, { id: 'stated', read: null, step: 'S4 opens by building it' }] } }); kept('coverage.json', { mission: { plan: 'Trip' } });
  assert.match(gaps(LIST).join('\n'), /^a command for each criterion S4 opens with, or the step that builds it \(phases\.json\): keys: no command reads it \(no step builds one\) \(§D 28\)$/, 'a criterion with neither a command nor a step that builds one is refused, it alone');
  assert.deepEqual(gaps(LIST, REPORTS_FROM, 'Another'), [], "another plan's stage of that name is not asked for this record");
  kept('phases.json', { S4: { criteria: [{ id: 'keys', read: null, step: 'S4 opens by building it' }] } });
  assert.deepEqual(gaps(LIST), [], 'a stage that builds its own commands opens; its exit asks for each');
  assert.deepEqual(gaps('', '2026-12-24'), [], 'a stage current before the rule owes the line at its exit, never in the middle of its work');
  assert.match(gaps('Reports of S4: d0e0d0e0 and more\n', '2026-12-24').join(), /is not written/, '…and one it does write is read');
  // it grows only by a report that shows a criterion failing; one that shows none is routed, and nothing is refused
  assert.match(gaps(LIST.replace('none', 'd0e0d0e0')).join(), /d0e0d0e0 was added to S4's list after it closed/);
  assert.deepEqual(gaps(`${LIST}Reports of S4: d0e0d0e0 shows keys\n`), []);
  fs.rmSync(file);
  assert.match(gaps('## Current\n# Log\nReports of S4 (closed 2026-12-25): none\n').join(), /a line of the plan's head closed as it opens/, 'a line in the log alone is no list');
  assert.deepEqual(gaps(`${LIST}# Log\nthe line was: \nReports of S4 (closed 2026-12-24): d0e0d0e0\n`), [], '…nor a second one, where it is quoted there');
  // through the plan gate
  const s = session([edit('a.mjs'), edit('b.mjs'), edit('c.mjs')]), next = { name: 'Edit', input: { file_path: path.join(TOOLKIT, 'd.mjs'), old_string: 'a', new_string: 'b' } };
  const gate = (lines) => { fs.writeFileSync(planPath(s.id), PLAN_TEXT.replace('# Plan', '# Opening plan').replace('## Aim\nwhat the person asked', '## Aim\nwhat the person asked\nsuccess: eval shows 9 of 9 the same, `node eval.mjs`').replace('## Goal\nx', '## Goal\nx\nStage: S0') + `## Stages\n| Stage | Goal | Measure | Exit |\n|---|---|---|---|\n| S0 base | a | m | \`true\` |\n## Current stage: S0\n${lines}`); return String(planGate(s.id, s.file, REPOS, next, TOOLKIT)); };
  assert.match(gate(''), /the reports that hold S0 open, a line of the plan's head closed as it opens/);
  assert.equal(gate('Reports of S0 (closed 2026-12-25): none\n'), 'null');
  s.clean();
});

test('a list is known again where its plan moves, and an id gone from it refuses on every state but closed (§D 28)', () => {
  const file = path.join(tmp, 'moved-exits.jsonl'), at = (n) => path.join(tmp, `moved-${n}.md`), X = 'd0e0d0e0', LIST = (ids) => `Reports of S4 (closed 2026-12-25): ${ids}\n`;
  const text = (title, ids, aim = 'One trip that ends') => `# ${title}\n## Aim\n${aim}\n## Current stage: S4\n${ids === undefined ? '' : LIST(ids)}`, put = (n, title, ids, aim) => { fs.writeFileSync(at(n), text(title, ids, aim)); return at(n); };
  const gaps = (plan, state = 'open') => stageList(fs.readFileSync(plan, 'utf8'), 'S4', plan, { tree: tmp, file, state: () => state }).gaps.join('\n'), fresh = () => fs.rmSync(file, { force: true });
  assert.equal(gaps(put('a', 'Trip', X)), ''); put('a', 'Trip', 'none');
  for (const [state, says] of [['open', 'is still open'], ['routed', 'waits for a ruling'], ['unread', 'could not be read as closed'], ['missing', 'is in no store here']]) assert.match(gaps(at('a'), state), new RegExp(`${X} was on S4's list and ${says}`));
  assert.equal(gaps(at('a'), null), '', 'closed, or settled by a commit on main, it is nothing lost');
  assert.match(gaps(put('a', 'Trip', X), 'missing'), /names d0e0d0e0, which is no report/, 'an id in no store refuses, kept or not');
  // two plans of one title, each in its place, are two
  assert.equal(gaps(put('b', 'Trip', 'none')), '', "another plan's list is not this one's for its title");
  // moved: known by its title, and nothing is owed again
  fresh(); gaps(put('a', 'Trip', X)); fs.rmSync(at('a')); fs.rmSync(at('b'));
  assert.match(gaps(put('c', 'Trip', 'none')), /d0e0d0e0 was on S4's list and is still open/);
  assert.equal(gaps(put('c', 'Trip', X)), '');
  // …then given another title in its place, and moved once more
  gaps(put('c', 'Trip two', X)); fs.rmSync(at('c'));
  assert.match(gaps(put('d', 'Trip two', 'none')), /d0e0d0e0 was on S4's list and is still open/);
  // moved and given another title at once: a list whose plan is gone is this one's by its Aim, or by a report it names
  fresh(); fs.rmSync(at('d')); gaps(put('a', 'Trip', X)); fs.rmSync(at('a'));
  assert.match(gaps(put('e', 'Journey', 'none')), /d0e0d0e0 was on S4's list in \S+moved-a\.md, a plan now gone, and is still open/);
  fs.writeFileSync(at('e'), text('Journey', 'none') + 'Reports of S4: d0e0d0e0 off, ruled by the person (2026-12-01): it was of another plan\n');
  assert.match(gaps(at('e')), /d0e0d0e0 is off S4's list by a ruling not found/, 'its own line is no ruling'); fs.appendFileSync(at('e'), '- 2026-12-01, the person: it was of another plan\n');
  assert.equal(gaps(at('e')), '', 'a ruling settles whose it was');
  assert.equal(gaps(put('i', 'Another project', 'none', 'Another end')), '', "another project's plan, now gone, holds no new one's stage");
  assert.match(gaps(put('k', 'A third project', 'd0e0d0e1', 'A third end')), /^$/, 'nor where its list names others');
  fresh(); gaps(put('a', 'Trip', `${X}, d0e0d0e1`)); fs.rmSync(at('a')); assert.match(gaps(put('i', 'Journey', 'd0e0d0e1', 'Another end')), /d0e0d0e0 was on S4's list in \S+moved-a\.md/, 'a report of its list says whose it was');
  // …unless that plan passed the stage
  fresh(); gaps(put('a', 'Trip', X)); fs.appendFileSync(file, `${JSON.stringify({ stage: 'S4', code: 0, title: 'Trip', plan: at('a'), at: '2099-01-01' })}\n`); fs.rmSync(at('a'));
  assert.equal(gaps(put('e', 'Journey', 'none')), '');
  put('a', 'A next plan', 'none'); assert.equal(gaps(at('a')), '', 'and a next plan at its path does not answer for it');
  fs.appendFileSync(file, '{"kind":"rep\n'); assert.match(gaps(at('a')), /1 line\(s\) of the stage exits log could not be read/);
  // a line of the list is read, or said not to read, whatever it is written in
  const stray = (line) => { fresh(); fs.writeFileSync(at('j'), text('Lines', 'none') + line + '\n'); return gaps(at('j')); };
  for (const mark of ['1. ', '2) ', '> ', '| ', '- [ ] ', '- [x] ', '### ', '_', '• ', '– ', '1. > ']) assert.match(stray(`${mark}Reports of S4: ${X} and more`), /is not written/, mark);
  assert.match(stray(`1. Reports of S4: ${X} shows bytes`), /shows bytes, which is no criterion/, 'a numbered line is one of the list');
  assert.match(stray(`Reports of S4 - ${X} shows bytes`), /is not written/, 'one with no colon that names a report');
  assert.equal(stray('Reports of S4 are read at its end'), '', '…while a sentence that names none is prose');
  // the day its stage became current goes with it
  const seen = path.join(tmp, 'moved-current.jsonl'), rec = (plan, on) => noteCurrent(plan, 'S4', on, seen);
  rec(put('f', 'Third'), '2026-12-20'); fs.rmSync(at('f')); const moved = rec(put('g', 'Third'), '2026-12-28');
  assert.deepEqual([moved.since, moved.began], ['2026-12-28', '2026-12-20'], 'a re-validation is still owed from the move, as before');
  { const s = (n) => path.join(tmp, `toolkit-plan-${n}.md`), in2 = (n, title) => { fs.writeFileSync(s(n), text(title)); noteCurrent(s(n), 'S4', '2026-12-20', seen); return placesOf(s(n), title, [seen]); };
    in2('one', 'Fourth'); fs.rmSync(s('one')); in2('two', 'Fourth');
    assert.deepEqual(in2('two', 'Fourth, renamed').sort(), [s('one'), s('two')], 'moved, then given another title: the session it left is still one of its own');
    fs.rmSync(s('two')); assert.deepEqual(in2('three', 'Fourth, renamed').sort(), [s('one'), s('three'), s('two')], '…and moved once more');
    const next = (n, title, stage, aim) => { fs.writeFileSync(s(n), text(title, 'none', aim)); noteCurrent(s(n), stage, '2026-12-21', seen); return placesOf(s(n), title, [seen]).sort(); };
    assert.deepEqual(next('three', 'Fifth', 'S5'), [s('one'), s('three'), s('two')], '…and given another title as its next stage opens, by its Aim');
    assert.deepEqual(next('three', 'Another', 'S1', 'Another end'), [s('three')], 'while a file taken for a plan of another Aim has none of its places'); }
  assert.deepEqual(openingGaps(text('Third'), moved, at('g'), { tree: tmp, file: path.join(tmp, 'none-yet.jsonl') }), [], '…and the opening is not asked again in the middle of its stage');
  assert.equal(openingGaps(text('Third'), rec(put('h', 'Third'), '2026-12-28'), at('h'), { tree: tmp, file: path.join(tmp, 'none-yet.jsonl') }).length, 1, 'a second plan of that title, the first still there, opens as its own');
});

test('a plan outlives its pieces: each close measures again into it, and only a plan marked done is put aside', () => {
  const s = session([user('build it'), edit('a.mjs', 200), review()]);
  const close = DONE + '\nDocs: README.md still right.';
  fs.writeFileSync(planPath(s.id), PLAN_TEXT);
  assert.match(String(stopGate(s.id, s.file, REPOS, close)), /stays open after this piece[\s\S]*"after:" line/, 'a piece closes only once its measure is written back into the plan');
  fs.writeFileSync(planPath(s.id), PLAN_TEXT.replace('3 of 9 differ\n', '3 of 9 differ\nafter: node eval.mjs — 1 of 9 differ\n'));
  assert.match(String(stopGate(s.id, s.file, REPOS, close)), /"course:" line under Goal/, 'a number written back is not enough: the course is re-assessed from it');
  fs.writeFileSync(planPath(s.id), PLAN_TEXT.replace('3 of 9 differ\n', '3 of 9 differ\nafter: node eval.mjs — 1 of 9 differ\n').replace('## Goal\nx', '## Goal\nx\ncourse: kept; the split shows most rows are ours'));
  assert.match(String(stopGate(s.id, s.file, REPOS, close)), /"outcome:" line under Goal/, 'a piece closes on one of four outcomes (§D 28)');
  fs.writeFileSync(planPath(s.id), PLAN_TEXT.replace('3 of 9 differ\n', '3 of 9 differ\nafter: node eval.mjs — 1 of 9 differ\n').replace('## Goal\nx', '## Goal\nx\ncourse: kept; the split shows most rows are ours\noutcome: land'));
  const parked = (o) => fs.writeFileSync(planPath(s.id), PLAN_TEXT.replace('3 of 9 differ\n', '3 of 9 differ\nafter: node eval.mjs — 1 of 9 differ\n').replace('## Goal\nx', `## Goal\nx\ncourse: kept; the split shows most rows are ours\n${o}`));
  parked('outcome: park');
  assert.match(String(stopGate(s.id, s.file, REPOS, close)), /parks with no plan to come back: write it as "outcome: park — fix: <approach>; reopens: <what frees it>"/, 'a bare park is refused, naming the shape it wants (report cd330879)');
  parked('outcome: park — waits on F4');
  assert.match(String(stopGate(s.id, s.file, REPOS, close)), /parks with no plan to come back/, 'a park with only its why is refused too');
  parked('outcome: park — fix: retry the reader once F4 lands; reopens: F4 merged');
  assert.equal(stopGate(s.id, s.file, REPOS, close), null, 'a park naming its fix and what reopens it closes the piece');
  fs.writeFileSync(planPath(s.id), PLAN_TEXT.replace('3 of 9 differ\n', '3 of 9 differ\nafter: node eval.mjs — 1 of 9 differ\n').replace('## Goal\nx', '## Goal\nx\ncourse: kept; the split shows most rows are ours\noutcome: land'));
  assert.equal(stopGate(s.id, s.file, REPOS, close), null);
  assert.equal(fs.existsSync(planPath(s.id)), true, 'the plan is kept for the next piece');
  assert.doesNotMatch(String(planGate(s.id, s.file, REPOS, { name: 'Edit', input: { file_path: path.join(TOOLKIT, 'b.mjs'), old_string: 'a', new_string: Array(150).fill('b').join('\n') } }, TOOLKIT)), /Write the plan/, 'the next piece completes the same plan, not a blank one');
  fs.rmSync(planPath(s.id));
  s.clean();
  const d = session([user('build it'), edit('a.mjs', 200), review()]);
  fs.writeFileSync(planPath(d.id), 'Status: done\n' + PLAN_TEXT.replace('3 of 9 differ\n', '3 of 9 differ\nafter: 0 of 9\n'));
  assert.match(String(stopGate(d.id, d.file, REPOS, close)), /marked done but says no outcome/, 'a done plan is told it lacks only its outcome');
  fs.writeFileSync(planPath(d.id), 'Status: done\n' + PLAN_TEXT.replace('3 of 9 differ\n', '3 of 9 differ\nafter: 0 of 9\n').replace('## Goal\nx', '## Goal\nx\noutcome: landed'));
  assert.equal(stopGate(d.id, d.file, REPOS, close), null);
  assert.equal(fs.existsSync(planPath(d.id)), false, 'a plan whose whole goal is met is put aside');
  for (const f of fs.readdirSync(os.tmpdir()).filter((f) => f.startsWith(`toolkit-plan-${d.id}-`))) fs.rmSync(path.join(os.tmpdir(), f));
  d.clean();
});

test('a staged plan\'s head: from its title, past a leading status line and fenced code; an outcome is one word of four', async () => {
  const { headLines } = await import('./stages.mjs');
  const body = 'line\n'.repeat(200);
  assert.equal(headLines('Status: done\n# Plan\n' + body) > 80, true, 'a leading status line is not the title');
  assert.equal(headLines('# Plan\n```\n# c\n```\n' + body) > 80, true, 'a heading in a fence is not the log');
  assert.equal(headLines('# Plan\n' + 'l\n'.repeat(78) + '# Log\n' + body), 78);
  assert.equal(headLines('# Plan\n' + 'l\n\n'.repeat(60) + '# Log\n'), 60, 'blank lines are not counted');
  assert.equal(headLines('# Plan\n' + 'l\n'.repeat(60) + '## Progress\n- one | 10% |\n- two | 100%\n# Log\n'), 61, 'the progress rows are not counted in the head');
  for (const ok of ['outcome: land', '**outcome:** split into two lands', 'outcome: park — fix: retry the reader once F4 lands; reopens: F4 merged', 'outcome: parked, fix: a cached reader; reopens: the person rules', 'outcome: killed']) assert.match(ok, OUTCOME, ok);
  for (const no of ['outcome: park', 'outcome: park — waits on F4', 'outcome: parked — waits on the person', 'outcome: park — fix: a cached reader', 'outcome: land | split | park | kill', 'outcome: land, park', 'outcome: landing', 'outcome: kill-switch', 'the outcome: land']) assert.doesNotMatch(no, OUTCOME, no);
});

test('a plan is done only by a line saying so, never a sentence about when it will be', () => {
  assert.equal(planDone('# P\nStatus: done\n'), true);
  assert.equal(planDone('# P\n**Status:** done.\n'), true);
  assert.equal(planDone('# P\nStatus: done once eval shows 0 of 9\n'), false);
  assert.equal(planDone('> mark it Status: done only when the whole goal is met'), false);
});

test('the next piece reviews a kept plan before it starts', () => {
  const s = session([user('build it'), edit('a.mjs', 200), review()]);
  const close = DONE + '\nDocs: README.md still right.';
  fs.writeFileSync(planPath(s.id), PLAN_TEXT.replace('3 of 9 differ\n', '3 of 9 differ\nafter: 1 of 9\n').replace('## Goal\nx', '## Goal\nx\ncourse: kept\noutcome: split into two lands'));
  assert.equal(stopGate(s.id, s.file, REPOS, close), null);
  const old = new Date(Date.now() - 60000); fs.utimesSync(planPath(s.id), old, old);
  const next = { name: 'Edit', input: { file_path: path.join(TOOLKIT, 'b.mjs'), old_string: 'a', new_string: Array(150).fill('b').join('\n') } };
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /a review of the kept plan for this piece/);
  fs.rmSync(planPath(s.id));
  s.clean();
});

test('a new session is told of the plans other sessions left open, never its own or a finished one, marking one a session may still hold', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'plans-'));
  fs.writeFileSync(path.join(dir, 'toolkit-plan-other.md'), '# The round trip\n## Aim\nwhat the person asked\n## Goal\nx\n');
  fs.writeFileSync(path.join(dir, 'toolkit-plan-finished.md'), '# Old\nStatus: done\n');
  fs.writeFileSync(path.join(dir, 'toolkit-plan-other-123.done.md'), '# Archived\n');
  fs.writeFileSync(path.join(dir, 'toolkit-plan-me.md'), '# Mine\n');
  const stale = path.join(dir, 'toolkit-plan-stale.md'); fs.writeFileSync(stale, '# Forgotten\n');
  const month = new Date(Date.now() - 30 * 24 * 3600 * 1000); fs.utimesSync(stale, month, month);
  fs.writeFileSync(path.join(dir, 'toolkit-plan-busy.md'), '# In use\n');
  fs.writeFileSync(path.join(dir, 'toolkit-gates-busy.json'), '{}');
  fs.writeFileSync(path.join(dir, 'toolkit-gates-other.json'), '{}');
  const hours = new Date(Date.now() - 2 * 3600 * 1000); fs.utimesSync(path.join(dir, 'toolkit-gates-other.json'), hours, hours);
  const open = openPlans('me', dir);
  assert.deepEqual(open.map((p) => [p.title, p.live]).sort(), [['In use', true], ['The round trip', false]], 'a plan whose session acted within the hour is listed and marked; one whose session went quiet is offered');
  assert.equal(planDone('<!-- Status: done -->\n```\nStatus: done\n```\n'), false, 'a line nobody sees says nothing');
  assert.equal(planDone('Status: done\r\n'), true, 'a line ending in CRLF still says done');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('a plan that falls short says what it lacks', () => {
  const s = session([user('go'), edit('a.mjs', 200)]);
  fs.writeFileSync(planPath(s.id), '# Plan\n## Aim\nwhat the person asked\n## Goal\nx\n## Impact\nsummary\n');
  assert.match(planGate(s.id, s.file, REPOS, { name: 'Edit', input: { file_path: path.join(TOOLKIT, 'b.mjs'), old_string: 'a', new_string: 'b' } }, TOOLKIT), /lacks the Measure section and the Claims section and the Budget section[\s\S]* and a "before:" line under Measure/);
  s.clean();
});

test('method: the terms an Aim lists, each piece\'s ticks, and the course review every third piece or day', () => {
  const day = new Date(2026, 10, 20);
  assert.deepEqual(methodTerms('Method, agreed with the person:\n- Top-down: a\n* **Direction**-agnostic: b\n- Never re-ask.\n\nApproved: x'), ['Top-down', 'Direction-agnostic']);
  assert.deepEqual(methodTerms('what the person asked'), [], 'no method listed');
  assert.deepEqual(methodTerms('Method:\n\n1. **Top-down:** a\n2. See https://x\n'), ['Top-down'], 'a blank line, a numbered list, bold; a URL is no term');
  assert.deepEqual(methodTerms('Method is not decided yet; options:\n- A: x'), [], 'prose starting with the word is no method');
  assert.deepEqual(methodGaps('## Aim\nkeep it\n## Goal\nx\n', day), [], 'a plan with no method listed is untouched');
  const plan = (goal, method, review) => `## Aim\nMethod:\n- Top-down: a\n- Agents: b\n## Goal\n${goal}\n## Method\n${method}\n## Course review\n${review}\n`;
  const ok = 'P3 (2026-11-20): z\ncourse: kept\nP2: y\ncourse: kept';
  const ticked = plan(ok, '- P3 (2026-11-20): **Top-down:** eval; Agents: none, one cause\nP2: top-down: a', '2026-11-20, after 2: kept');
  assert.deepEqual(methodGaps(ticked, day), []);
  for (const [said, t] of [['a comment in the Aim', ticked.replace('Method:', '### Method <!-- the person\'s -->\nMethod:')], ['line ends of Windows', ticked.replace(/Method:/, '### Method\nMethod:').replace(/\n/g, '\r\n')]]) assert.deepEqual(methodGaps(t, day), [], said);
  assert.match(methodGaps(plan(ok, 'P2: top-down: a; agents: b', '2026-11-20, after 2'), day).join(), /starting "P3 \(2026-11-20\):"/, 'the last piece\'s ticks are not this one\'s');
  assert.match(methodGaps(plan(ok, 'P3 (2026-11-20): top-down: a', '2026-11-20, after 2'), day).join(), /\("Agents:"\)/, 'every term, each named when missing');
  assert.match(methodGaps(plan(ok, 'P3 (2026-11-20): top-down and agents', '2026-11-20, after 2'), day).join(), /"Top-down:", "Agents:"/, 'a term is answered, not mentioned');
  assert.match(methodGaps(plan(ok, 'P3 (2026-11-20): top-down: a; subagents: b', '2026-11-20, after 2'), day).join(), /\("Agents:"\)/, 'a term inside a longer word is not it');
  assert.deepEqual(methodGaps(plan(ok, 'P3 (2026-11-20): top-down: old\nP3 (2026-11-20): top-down: a; agents: b', '2026-11-20, after 2'), day), [], 'a stale line of the same piece does not hide the full one');
  assert.match(methodGaps(plan('P1: z', 'P10: top-down: a; agents: b', '2026-11-20, after 0'), day).join(), /starting "P1:"/, 'P10 is not P1');
  assert.deepEqual(methodGaps(plan('course (2026-11-20, P1): kept\n### P1: z', '### P1: top-down: a; agents: b', '2026-11-20, after 1'), day), [], 'course with a parenthesis is a course line, never the label; headings stripped alike');
  assert.match(methodGaps('## Aim\n### Method\n- Top-down: a\n## Goal\nP1: x\n## Method\nP1: top-down: y\n## Course review\n2026-11-20, after 0\n', day).join(), /^$/, 'a Method heading inside the Aim is not the piece\'s Method');
  assert.match(methodGaps(plan('P1: z', 'P1: top-down: a; agents: b', '2026-11-01, after 20'), day).join(), /after 0/, 'an entry ahead of the count is stale');
  const tick = 'P3 (2026-11-20): top-down: a; agents: b';
  assert.match(methodGaps(plan(ok, tick, ''), day).join(), /Course review entry, "2026-11-20, after 2: …"[^]*none yet/, 'the first piece under a method zooms out');
  assert.deepEqual(methodGaps(plan(ok, tick, '2026-11-19, after 2'), day), [], 'a day old with no piece since: nothing to review');
  assert.match(methodGaps(plan(ok, tick, '2026-11-19, after 1'), day).join(), /the last was 2026-11-19, after 1/, 'a day old with a piece since');
  assert.deepEqual(methodGaps(plan(ok + '\ncourse: a\ncourse: b', tick, '2026-11-20, after 2'), day), [], 'two pieces since, the same day');
  assert.match(methodGaps(plan(ok + '\ncourse: a\ncourse: b\ncourse: c', tick, '2026-11-20, after 2'), day).join(), /after 5/, 'every third course line');
  assert.deepEqual(methodGaps(plan(ok + '\ncourse: a\ncourse: b\ncourse: c', tick, '2026-11-20, after 2\n2026-11-20, after 5: stop the field-by-field fixes'), day), [], 'the latest entry counts');
});

test('a "Current stage:" line a fence or a comment never closed hides is a gap; one shown as an example is none', () => {
  for (const open of ['```', '<!-- a note']) assert.match(phaseGaps(`# P\n${open}\n\nCurrent stage: S2\n`, '', 'p.md', []).join(), /never closed/, open);
  assert.deepEqual([phaseGaps('# P\n```\nCurrent stage: S2\n```\n', '', 'p.md', []), phaseGaps('# P\n', '', 'p.md', [])], [[], []]);
  // (2026-12-25: a stage table in a fence or a comment gave no stages and no gap, so an exit it passed was asked of nobody)
  const table = '| Stage | Goal | Measure | Exit |\n|---|---|---|---|\n| S0 | a | b | `true` |\n| S1 | a | b | `true` |', staged = (t) => phaseGaps(`# P\nCurrent stage: S1\n${t}\n`, 'Stage: S1', 'p.md', []).join();
  for (const t of [`\`\`\`\n${table}\n\`\`\``, `<!--\n${table}\n-->`]) assert.match(staged(t), /its stage table to be shown/);
  assert.doesNotMatch(staged(table) + staged('') + staged(`${table}\n\n\`\`\`\n${table}\n\`\`\``), /to be shown/);
  assert.equal(deviates('Deviation (2026-12-19):\n\nThe next paragraph.\n'), false, 'the next paragraph is no reason');
});

test('the progress ledger: a staged piece says what it moved, and three that moved nothing replan (§D 28)', () => {
  const file = path.join(process.env.TMPDIR, 'ledger.jsonl'), plan = path.join(process.env.TMPDIR, 'staged.md');
  const R = 'Revalidated (2026-12-19): aim: a; needs: b; exit: c; before: d; size: e; moved: f; holds';
  const staged = (goal, reval = R, stage = 'S2') => `# P\n## Aim\nx\nsuccess: y\nCurrent stage: ${stage}\n${reval}\n## Goal\n${goal}\n`;
  const goalOf = (t) => t.split('## Goal\n')[1];
  const gaps = (t, at = plan) => progressGaps(t, goalOf(t), at, file);
  const log = (t, at = plan) => logProgress(t, goalOf(t), at, file);
  assert.deepEqual(progressGaps('# P\n## Goal\nx\n', 'x\n', plan, file), [], 'a plan with no stage is not accounted');
  assert.match(gaps(staged('Stage: S2')).join(), /"progress:" line under Goal/, 'a staged piece with no progress line is refused');
  assert.match(gaps(staged('Stage: S2\nprogress: none')).join(), /say why nothing moved/, 'a bare none says why');
  assert.match(gaps(staged('Stage: S2\nprogress: nothing')).join(), /say why nothing moved/, '"nothing" is a none, not a move');
  for (const [i, p] of ['none — read only', 'none — a rebase'].entries()) { const t = staged(`Stage: S2\nprogress: ${p}`); assert.deepEqual(gaps(t), [], `piece ${i + 1} moved nothing, under the stall count`); log(t); }
  assert.match(gaps(staged('Stage: S2\nprogress: none — a rebase')).join(), /replacing the line the last piece logged/, 'a progress line logged for an earlier piece is not this piece\'s');
  assert.deepEqual(gaps(staged('Deviation (2026-12-19): S3 first\nStage: S3\nprogress: none — S3 detour')), [], 'a piece of another stage is not in the current stage\'s run');
  log(staged('Deviation (2026-12-19): S3 first\nStage: S3\nprogress: none — S3 detour'));
  const moved = path.join(process.env.TMPDIR, 'taken-up.md');
  assert.match(gaps(staged('Stage: S2\nprogress: none — a doc fix'), moved).join(), /a replan: 3 pieces in a row moved nothing/, 'the third piece in a row that moved nothing is refused until a replan, the plan matched by title at a new path');
  assert.match(gaps(staged('Stage: S2\nprogress: none — a doc fix', R.replace('holds', 'holds, typo fixed'))).join(), /a replan/, 'editing the old Revalidated line is not a replan');
  assert.deepEqual(gaps(staged('Stage: S2\nprogress: exit 92→95 (eval --meets S2)')), [], 'a piece that moved the exit closes, stall or not');
  assert.deepEqual(gaps(staged('Stage: S2\nprogress: none — a doc fix', `${R}\n${R.replace('moved: f', 'moved: three pieces moved nothing').replace('holds', 'adjusted: next piece is the reader')}`)), [], 'a new whole Revalidated line starts the count again');
  assert.match(gaps(staged('Stage: S3\nprogress: none — S3 detour', R, 'S3')).join(), /replacing the line/, 'a stage change does not let the last stage\'s line pass as the next piece\'s');
  fs.rmSync(file);
});

test('the closing gate holds a staged piece to the progress ledger and logs it', () => {
  const s = session([user('build it'), edit('a.mjs', 200), review()]);
  const close = DONE + '\nDocs: README.md still right.';
  const base = PLAN_TEXT.replace('3 of 9 differ\n', '3 of 9 differ\nafter: node eval.mjs — 1 of 9 differ\n').replace('## Aim\nwhat the person asked', '## Aim\nwhat the person asked\nCurrent stage: S1');
  fs.writeFileSync(planPath(s.id), base.replace('## Goal\nx', '## Goal\nStage: S1\ncourse: kept\noutcome: land'));
  assert.match(String(stopGate(s.id, s.file, REPOS, close)), /owes a "progress:" line/, 'the close is refused until the piece says what it moved');
  assert.equal(fs.existsSync(progressFile()), false, 'a refused close logs nothing');
  fs.writeFileSync(planPath(s.id), base.replace('## Goal\nx', '## Goal\nStage: S1'));
  assert.match(String(stopGate(s.id, s.file, REPOS, close)), /stays open after this piece[\s\S]*It also owes a "progress:" line/, 'one refusal names every line the close owes');
  fs.writeFileSync(planPath(s.id), base.replace('## Goal\nx', '## Goal\nStage: S1\ncourse: kept\noutcome: land\nprogress: S1 exit 1 of 9 differ, was 3 (node eval.mjs)'));
  assert.equal(stopGate(s.id, s.file, REPOS, close), null, 'a piece that says what it moved closes');
  assert.match(fs.readFileSync(progressFile(), 'utf8'), /"stage":"S1".*"moved":true/, 'and is logged to the ledger by stage');
  fs.rmSync(planPath(s.id)); s.clean();
});

test('a piece that closes on evidence of a mistake that would repeat writes its lesson; a clean one owes nothing (§D 28)', () => {
  const dir = fs.mkdtempSync(path.join(process.env.TMPDIR, 'lesson-')), refusals = path.join(dir, 'refusals.jsonl'), reports = path.join(dir, 'reports.jsonl');
  const t0 = Date.parse('2026-12-19T10:00:00Z'), plan = path.join(dir, 'plan.md'), piece = { plan, at: t0, outcomes: '' };
  const text = (goal) => `# P\n## Goal\n${goal}\n## Budget\nappetite: 60 min\n`;
  const gaps = (goal, st = {}, now = t0 + 30 * 60000) => lessonGaps(st, text(goal), goal, piece, { now, refusals, reports, session: 'me' });
  const iso = (t) => new Date(t).toISOString();
  const twice = { rounds: { '/r/.claude/worktrees/w': { n: 2, last: iso(t0 + 120000), opens: [iso(t0 + 60000), iso(t0 + 120000)] } } };
  fs.writeFileSync(reports, [{ at: t0 - 1000, kind: 'open', id: 'aaaa1111', by: 'me' }, { at: t0 + 1000, kind: 'open', id: 'bbbb2222', by: 'me' }, { at: t0 + 1000, kind: 'open', id: 'cccc3333', by: 'other' }, { at: t0 + 1000, kind: 'open', id: 'dddd4444' }, { at: t0 + 2000, kind: 'join', id: 'aaaa1111', by: 'me' }, { at: t0 + 2000, kind: 'reopen', id: 'cccc3333', by: 'other' }].map((e) => JSON.stringify(e)).join('\n') + '\n');
  assert.deepEqual(gaps('x\noutcome: land', { rounds: { t: { n: 1, last: iso(t0 + 60000), opens: [iso(t0 + 60000)] } } }), [], 'a clean piece owes no lesson');
  assert.deepEqual(gaps('x\noutcome: land', { rounds: { t: { n: 2, last: iso(t0 + 60000), opens: [iso(t0 - 60000), iso(t0 + 60000)] } } }), [], "a round opened before the piece (an earlier piece's, the same day) is not this piece's: one round");
  assert.match(gaps('x\noutcome: land', { rounds: { t: { n: 3, last: iso(t0 + 60000), opens: [iso(t0 - 60000), iso(t0 + 30000), iso(t0 + 60000)] } } }).join(), /\(2 review rounds\)/, 'only the rounds opened since the piece are counted');
  assert.match(gaps('x\noutcome: land\nlesson: report cccc3333 — patched twice', twice).join(), /cccc3333 was not opened since this piece started/, "another session's report, opened or reopened, is not this piece's lesson");
  assert.match(gaps('x\noutcome: land\nlesson: report dddd4444 — patched twice', twice).join(), /dddd4444 was not opened/, 'nor one whose session is unknown');
  assert.deepEqual(gaps('x\noutcome: land\nlesson: report aaaa1111 — the same gap again', twice), [], 'a --same join by this session since the piece is its lesson');
  assert.deepEqual(gaps('x', twice), [], 'a piece that has not closed owes nothing yet');
  assert.match(gaps('x\noutcome: land', twice).join(), /"lesson:" line under Goal \(2 review rounds\)/, 'a piece with 2 review rounds is refused without the line, naming the evidence');
  assert.deepEqual(gaps('x\noutcome: land\nlesson: report bbbb2222 — patched the symptom twice before the cause', twice), [], 'and closes with a report opened since it started');
  fs.writeFileSync(path.join(dir, 'early.jsonl'), JSON.stringify({ at: t0 - 1000, kind: 'open', id: 'aaaa1111', by: 'me' }) + '\n');
  assert.match(lessonGaps(twice, text('x\noutcome: land\nlesson: report aaaa1111 — patched twice'), 'x\noutcome: land\nlesson: report aaaa1111 — patched twice', piece, { now: t0 + 60000, refusals, reports: path.join(dir, 'early.jsonl'), session: 'me' }).join(), /aaaa1111 was not opened since this piece started/, 'a report opened before the piece is refused');
  assert.deepEqual(gaps('x\noutcome: land\nlesson: none — a one-off rename no gate covers', twice), [], 'a reasoned none is accepted');
  assert.match(gaps('x\noutcome: land\nlesson: none', twice).join(), /"lesson:" line/, 'a bare none is not');
  assert.deepEqual(gaps('x\noutcome: land', { rounds: { t: { n: 3, last: iso(t0 - 60000), opens: [iso(t0 - 180000), iso(t0 - 120000), iso(t0 - 60000)] } } }), [], 'rounds before the piece started are not its evidence');
  assert.match(gaps('x\noutcome: land', {}, t0 + 90 * 60000).join(), /appetite 90\/60 min/, 'the appetite passed is evidence');
  assert.match(gaps('x\ncourse: corrected, the reader was wrong\noutcome: land').join(), /the course corrected/, 'a corrected course is evidence');
  assert.deepEqual(gaps('x\ncourse: kept, not corrected\noutcome: land'), [], 'a course that says it did not correct is not');
  for (const c of ['corrected nothing', 'corrected: none', 'corrected — no']) assert.deepEqual(gaps(`x\ncourse: ${c}\noutcome: land`), [], `"${c}" is no correction either`);
  assert.deepEqual(gaps('x\noutcome: land', { rounds: { t: { n: 2, last: iso(t0 + 60000) } } }), [], 'a round of the shape before opens counts once, at its last');
  for (const c of ['kept, nothing corrected', 'kept, never corrected', 'kept, none corrected', 'kept, no step corrected']) assert.deepEqual(gaps(`x\ncourse: ${c}\noutcome: land`), [], `"${c}" is no correction`);
  assert.match(gaps('x\ncourse: kept the aim, corrected the reader\noutcome: land').join(), /the course corrected/, 'a positive corrected counts');
  fs.writeFileSync(refusals, [{ kind: 'refusal', plan, piece: t0 - 5 }, { kind: 'refusal', gate: 'plan' }, { kind: 'refusal', plan, piece: t0 }].map((r) => JSON.stringify(r)).join('\n') + '\n');
  assert.match(gaps('x\noutcome: land').join(), /\(1 gate refusal\)/, "only this piece's refusals count");
  fs.writeFileSync(refusals, JSON.stringify({ kind: 'refusal', gate: 'push-review', plan, piece: t0 }) + '\n');
  assert.deepEqual(gaps('x\noutcome: land'), [], "a piece whose only refusal is the push gate's ask for its review owes no lesson");
  assert.deepEqual(lessonGaps(twice, text('x\noutcome: land'), 'x\noutcome: land', { ...piece, outcomes: 'outcome: land' }, { refusals, reports }), [], "an outcome the start record saw is an earlier piece's");
  assert.deepEqual(lessonGaps(twice, text('x\noutcome: land'), 'x\noutcome: land', null, { refusals, reports }), [], 'no start record, no clock: nothing measured');
  assert.equal(goalHash('x\nlesson: none — y'), goalHash('x'), 'the lesson line is a close line: it starts no new piece');
  const log = []; note({}, { id: 'c', name: 'Edit', input: { file_path: '/r/a.mjs' } }, 'Not pushed: a review is still running', t0, (r) => log.push(r), { plan, at: t0 });
  assert.deepEqual([log[0].plan, log[0].piece], [plan, t0], 'a refusal is logged with its plan and piece');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('the closing gate refuses a piece that closes on a corrected course without its lesson', () => {
  const s = session([user('build it'), edit('a.mjs', 200), review()]);
  const close = DONE + '\nDocs: README.md still right.', plan = planPath(s.id);
  const base = PLAN_TEXT.replace('3 of 9 differ\n', '3 of 9 differ\nafter: node eval.mjs — 1 of 9 differ\n');
  const goal = (g) => base.replace('## Goal\nx', `## Goal\nx\n${g}`);
  pieceStart(goal(''), plan, 'x\n\n', 'appetite: 1h');
  fs.writeFileSync(plan, goal('course: corrected, the first reader was wrong\noutcome: land'));
  assert.match(String(stopGate(s.id, s.file, REPOS, close)), /owes a "lesson:" line under Goal \(the course corrected\)/, 'the close is refused until the lesson is written');
  fs.writeFileSync(plan, goal('course: corrected, the first reader was wrong\noutcome: land\nlesson: none — the reader is gone'));
  assert.equal(stopGate(s.id, s.file, REPOS, close), null, 'a reasoned none closes it');
  fs.rmSync(plan); s.clean();
});

test('appetiteMs reads a duration after "appetite", a parenthesised label between it and its colon included', () => {
  assert.equal(appetiteMs('appetite (s2-preflight): 40 min'), 2400000);
  assert.equal(appetiteMs('appetite: 1h'), 3600000);
  assert.equal(appetiteMs('none'), null);
});

test('a front over its unlanded limit: an agent that builds, a workflow or a worktree is refused whatever the plan says, from an agent too; a review, an edit, a commit and the land go on (§D 28)', async () => {
  const { remember, UNLANDED_MAX } = await import('../shared/worktree.mjs');
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'gates-unlanded-')));
  const env = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
  const git = (dir, ...a) => spawnSync('git', ['-C', dir, ...a], { encoding: 'utf8', env });
  const main = path.join(tmp, 'main'), pile = path.join(main, '.claude', 'worktrees', 'pile');
  const s = session([user('build it')]);
  try {
    spawnSync('git', ['init', '-q', '-b', 'main', main]); fs.writeFileSync(path.join(main, '.gitignore'), '.claude/\n');
    fs.mkdirSync(path.join(main, 'bin')); fs.writeFileSync(path.join(main, 'bin', 'land'), '#!/bin/sh\n');
    git(main, 'add', '.'); git(main, 'commit', '-qm', 'base'); git(main, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
    git(main, 'worktree', 'add', '-q', '-b', 'worktree-pile', pile); remember(main, s.id, 'pile');
    const add = (n) => { for (let i = 0; i < n; i++) { const f = `f${fs.readdirSync(pile).length}`; fs.writeFileSync(path.join(pile, f), f); git(pile, 'add', f); git(pile, 'commit', '-qm', f); } };
    fs.writeFileSync(planPath(s.id), PLAN_TEXT.replace('## Goal\nx', '## Goal\nx\noutcome: land — the joint land') + '\n- pile — parked\nDeviation (2026-12-23): ruled\n');
    const gate = (c) => String(planGate(s.id, s.file, [...REPOS, main], c, TOOLKIT));
    const agent = (id, type) => ({ id, name: 'Agent', input: { description: type === 'Explore' ? 'Review the pile' : 'Build the parser', prompt: 'do it', subagent_type: type } });
    const FULL = /^Front pile holds \d+ commits of its own main lacks, over \d+ \(§D 28\)[^\n]*bin\/land worktree-pile/;
    add(UNLANDED_MAX);
    assert.doesNotMatch(gate(agent('a0', 'general-purpose')), FULL, 'at the limit an agent starts');
    add(1);
    assert.match(gate(agent('a1', 'general-purpose')), FULL, 'one over it, none starts');
    assert.match(String(planGate(s.id, s.file, [...REPOS, main], agent('a3', 'general-purpose'), TOOLKIT, true)), FULL, 'nor from an agent already running');
    assert.match(gate({ id: 'w1', name: 'Workflow', input: { script: 'x' } }), FULL, 'nor a workflow of them');
    assert.match(gate({ id: 'w2', name: 'Bash', input: { command: `git -C ${main} worktree add .claude/worktrees/more` } }), FULL, 'nor a worktree made by git itself');
    for (const c of [`A=1 git -C ${main} worktree add .claude/worktrees/x`, `cd ${main} && git --git-dir=.git worktree add .claude/worktrees/x`, `git -C ${main} -c a=b worktree add .claude/worktrees/x`])
      assert.match(gate({ id: 'w3', name: 'Bash', input: { command: c } }), FULL, c);
    for (const c of [{ name: 'Workflow', input: { name: 'code-review' } }, agent('a2', 'Explore'), agent('a4', 'Plan'), agent('a5', 'web-fetch'), { name: 'Edit', input: { file_path: path.join(pile, 'f1'), old_string: 'a', new_string: 'b' } },
      ...['git commit -m x', 'bin/land', 'bin/land worktree-pile'].map((command) => ({ name: 'Bash', input: { command } }))]) assert.doesNotMatch(gate(c), FULL, JSON.stringify(c));
    const scratch = path.join(tmp, 'scratch'); spawnSync('git', ['init', '-q', scratch]);
    assert.doesNotMatch(gate({ id: 'w4', name: 'Bash', input: { command: `git -C ${scratch} worktree add there` } }), FULL, 'a worktree of a scratch repo is no new front');
  } finally { s.clean(); fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('piece appetite: once its duration is spent, the plan gate refuses a new agent or worktree until the outcome says land or park; edits and a run already started go on (§D 28)', () => {
  assert.equal(appetiteMs('appetite: 3 hours, two review rounds'), 3 * 3600 * 1000, 'hours');
  assert.equal(appetiteMs('appetite: 45 min'), 45 * 60 * 1000, 'minutes');
  assert.equal(appetiteMs('appetite: 1 day'), 24 * 3600 * 1000, 'a day');
  assert.equal(appetiteMs('appetite: 1h, one review round'), 3600 * 1000, 'a short unit');
  assert.equal(appetiteMs('appetite: one review round'), null, 'no duration: untimed');
  const running = withId(call('Agent', { description: 'Review the gates', prompt: 'Review this diff', subagent_type: 'Explore' }), 'run1');
  const s = session([user('build it'), running]);
  const title = `Appetite plan ${s.id}`;
  const text = (goal = 'x') => PLAN_TEXT.replace('# Plan', `# ${title}`).replace('## Goal\nx', `## Goal\n${goal}`);
  fs.writeFileSync(planPath(s.id), text());
  // the piece started two hours ago, by its start record, whichever session wrote it
  fs.appendFileSync(startFile(), JSON.stringify({ plan: path.resolve(planPath(s.id)), title, goal: goalHash('x'), outcomes: '', at: Date.now() - 2 * 3600 * 1000 }) + '\n');
  const agent = { id: 'new1', name: 'Agent', input: { description: 'Build the parser', prompt: 'build it', subagent_type: 'general-purpose' } };
  const tree = { id: 'wt1', name: 'Bash', input: { command: 'bin/worktree parser' } };
  const ed = { name: 'Edit', input: { file_path: path.join(TOOLKIT, 'a.mjs'), old_string: 'a', new_string: 'b' } };
  const gate = (c) => planGate(s.id, s.file, REPOS, c, TOOLKIT);
  assert.match(String(gate(agent)), /^Appetite spent: [^\n]*outcome:[^\n]*land or park \("outcome: park — fix: <approach>; reopens: <what frees it>"\)\.$/, 'a new agent past the appetite is refused, in one line');
  assert.match(String(gate(tree)), /^Appetite spent/, 'a new worktree too');
  assert.equal(gate(ed), null, 'an edit is never refused for the appetite');
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'appetite-')); spawnSync('git', ['init', '-q', scratch]);
  assert.equal(gate({ id: 'wt2', name: 'Bash', input: { command: `git -C ${scratch} worktree add there` } }), null, 'nor a worktree of a scratch repo');
  fs.rmSync(scratch, { recursive: true, force: true });
  assert.equal(gate({ id: 'run1', name: 'Agent', input: running.message.content[0].input }), null, 'a run already started is never refused');
  fs.writeFileSync(planPath(s.id), text('x\noutcome: split into two'));
  assert.match(String(gate(agent)), /^Appetite spent/, 'split settles nothing: land or park');
  fs.writeFileSync(planPath(s.id), text('x\noutcome: park'));
  assert.match(String(gate(agent)), /^Appetite spent/, 'a bare park settles nothing: it names no way back');
  fs.writeFileSync(planPath(s.id), text('x\noutcome: park — fix: a cached reader; reopens: the person rules on F4'));
  assert.equal(gate(agent), null, 'a park with its fix and what reopens it lets the next run start');
  s.clean();
});

test('piece clock: a reviewed close through stopGate, or a changed Goal, starts the next piece on its own clock (§D 28)', () => {
  const s = session([user('build it'), edit('a.mjs', 200), review()]);
  const P = planPath(s.id), key = path.resolve(P);
  const plan = (goal) => fs.writeFileSync(P, PLAN_TEXT.replace('# Plan', `# Clock plan ${s.id}`).replace('3 of 9 differ\n', '3 of 9 differ\nafter: node eval.mjs — 1 of 9 differ\n').replace('## Goal\nx', `## Goal\n${goal}`));
  const agent = { id: 'c-new', name: 'Agent', input: { description: 'Build the parser', prompt: 'build it', subagent_type: 'general-purpose' } };
  const gate = () => planGate(s.id, s.file, REPOS, agent, TOOLKIT);
  const old = (goal) => fs.appendFileSync(startFile(), JSON.stringify({ plan: key, goal: goalHash(goal), outcomes: '', at: Date.now() - 2 * 3600 * 1000 }) + '\n');
  plan('parser'); old('parser');
  assert.match(String(gate()), /^Appetite spent/, 'two hours into a one-hour piece');
  plan('the reader, next');
  assert.equal(gate(), null, 'a changed Goal is a new piece with a new clock');
  old('the reader, next');
  plan('the reader, next\ncourse: kept\noutcome: land');
  assert.match(String(stopGate(s.id, s.file, REPOS, DONE + '\nDocs: README.md still right.')), /owes a "lesson:" line under Goal \(appetite 120\/60 min\)/, 'a piece past its appetite owes its lesson');
  plan('the reader, next\ncourse: kept\noutcome: land\nlesson: none — the clock was set back by hand');
  assert.equal(stopGate(s.id, s.file, REPOS, DONE + '\nDocs: README.md still right.'), null, 'the reviewed piece closes');
  assert.match(fs.readFileSync(startFile(), 'utf8').trim().split('\n').pop(), /"end":true/, 'stopGate ended the clock');
  plan('the reader, next');
  assert.equal(gate(), null, 'the next piece, the same Goal, starts runs freely on its own clock');
  fs.rmSync(P, { force: true }); s.clean();
});

test('piece clock: plans are matched by path, an earlier piece\'s outcome settles nothing, and a plan with no appetite keeps no clock (§D 28)', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'clock-')), 'starts.jsonl');
  const T = '# Plan\n## Goal\nx\n', B = 'appetite: 1h', t0 = Date.now() - 2 * 3600 * 1000;
  assert.equal(pieceStart(T, '/p/a.md', 'x', B, t0, file).at, t0, 'plan a starts its clock');
  pieceStart(T, '/p/b.md', 'x', B, Date.now(), file); pieceEnd(T, '/p/b.md', Date.now(), file);
  assert.equal(pieceStart(T, '/p/a.md', 'x', B, Date.now(), file).at, t0, 'another plan of the same title neither shares nor resets its clock');
  assert.equal(pieceStart(T, '/p/c.md', 'x', 'appetite: one review round', Date.now(), file), null, 'no duration: no clock');
  assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /c\.md/, 'and no start record written');
  const s = session([user('build it')]);
  const P = planPath(s.id);
  fs.writeFileSync(P, PLAN_TEXT.replace('## Goal\nx', '## Goal\nthe reader\noutcome: land'));
  fs.appendFileSync(startFile(), JSON.stringify({ plan: path.resolve(P), goal: goalHash('the reader\noutcome: land'), outcomes: 'outcome: land', at: t0 }) + '\n');
  const agent = { id: 'o-new', name: 'Agent', input: { description: 'Build it', prompt: 'build it', subagent_type: 'general-purpose' } };
  assert.match(String(planGate(s.id, s.file, REPOS, agent, TOOLKIT)), /^Appetite spent[^\n]*written before this piece began[^\n]*in new words\.$/, 'the outcome the piece started with is the last piece\'s: it settles nothing, and the refusal says so');
  fs.writeFileSync(P, PLAN_TEXT.replace('## Goal\nx', '## Goal\nthe reader'));
  fs.appendFileSync(startFile(), JSON.stringify({ plan: path.resolve(P), goal: goalHash('the reader'), outcomes: '', at: t0 }) + '\n');
  assert.doesNotMatch(String(planGate(s.id, s.file, REPOS, { ...agent, id: 'o-1' }, TOOLKIT)), /before this piece began/, 'with no outcome line, nothing is said of one');
  fs.writeFileSync(P, PLAN_TEXT.replace('## Goal\nx', '## Goal\nthe reader\noutcome: park — fix: a cached reader; reopens: the person rules'));
  assert.equal(planGate(s.id, s.file, REPOS, { ...agent, id: 'o-2' }, TOOLKIT), null, 'an outcome written in this piece settles it');
  fs.rmSync(P, { force: true }); s.clean();
  fs.rmSync(path.dirname(file), { recursive: true, force: true });
});

test('piece clock: an outcome written in the edit that changes the Goal counts for the new piece, one the old Goal held does not (§D 28)', () => {
  const s = session([user('build it')]);
  const P = planPath(s.id), key = path.resolve(P);
  const plan = (goal) => fs.writeFileSync(P, PLAN_TEXT.replace('## Goal\nx', `## Goal\n${goal}`));
  const last = () => fs.readFileSync(startFile(), 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((r) => r.plan === key).pop();
  let k = 0;
  // an edit's own gate call sees the plan as it stood before it; then the open piece is set past its appetite
  const see = () => planGate(s.id, s.file, REPOS, { id: `se${k++}`, name: 'Edit', input: { file_path: P, old_string: 'a', new_string: 'b' } }, TOOLKIT);
  const late = () => { see(); fs.appendFileSync(startFile(), JSON.stringify({ ...last(), at: Date.now() - 2 * 3600 * 1000 }) + '\n'); }; // not-shared: the start file is in this suite's own state folder
  const gate = () => planGate(s.id, s.file, REPOS, { id: `sa${k++}`, name: 'Agent', input: { description: 'Build it', prompt: 'build it', subagent_type: 'general-purpose' } }, TOOLKIT);
  plan('Stage: S0'); see();
  plan('Stage: S1\noutcome: land'); late();
  assert.equal(gate(), null, 'the outcome written with the new Stage line is this piece\'s');
  plan('Stage: S2\noutcome: land'); late();
  assert.match(String(gate()), /^Appetite spent[^\n]*written before this piece began/, 'the same outcome left under the next Goal is the last piece\'s');
  plan('Stage: S2'); see();
  plan('Stage: S3'); see();
  plan('Stage: S3\noutcome: land'); late();
  assert.equal(gate(), null, 'an outcome taken out and written again in the same words is new');
  plan('Stage: S3'); see();
  plan('Stage: S3\noutcome: park — fix: a cached reader; reopens: the person rules'); see();
  plan('Stage: S4\noutcome: park — fix: a cached reader; reopens: the person rules'); late();
  assert.match(String(gate()), /written before this piece began/, 'one written after the piece started, seen before the Goal changed, is not the next one\'s');
  plan('Stage: S5\noutcome: ship'); see();
  pieceEnd(fs.readFileSync(P, 'utf8'), P);
  plan('Stage: S6\noutcome: ship\noutcome: land'); late();
  assert.equal(gate(), null, 'after a close, the outcome written in the next piece\'s first edit is its own');
  pieceEnd(fs.readFileSync(P, 'utf8'), P);
  plan('Stage: S7\noutcome: land'); late();
  assert.match(String(gate()), /written before this piece began/, 'and one left from the closed piece is not');
  fs.rmSync(P, { force: true }); s.clean();
});

test('stage size: a stage past its Size in days takes no new full-size piece until a Revalidated line dated after its Size ran out (§D 28)', () => {
  const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv'); };
  const TABLE = '| Stage | Goal | Measure | Exit | Needs | Unblocks | Impact | Size |\n|---|---|---|---|---|---|---|---|\n| S0 base | a | m | `true` | – | – | aim | 1 |\n';
  const REV = (d) => `Revalidated (${d}): aim: serves success; needs: none; exit: \`true\` ran, before: 1; size: 1 → 3; moved: nothing; adjusted: Size 3\n`;
  const PLAN = (lines = '') => PLAN_TEXT.replace('# Plan', '# Size plan').replace('## Aim\nwhat the person asked', '## Aim\nwhat the person asked\nsuccess: eval shows 9 of 9 the same, `node eval.mjs`').replace('## Goal\nx', '## Goal\nx\nStage: S0') + `## Stages\n${TABLE}## Current stage: S0\nReports of S0 (closed ${day(0)}): none\n${lines}`; // (its list, owed by a stage begun since 2026-12-25)
  const rec = { stage: 'S0', since: day(-5), first: true };
  assert.deepEqual(sizeGaps(PLAN(), { ...rec, since: day(-1) }), [], 'within its Size: nothing owed');
  assert.match(sizeGaps(PLAN(), rec)[0], /S0 is past its Size of 1 day/, 'past its Size: a replan owed');
  assert.match(sizeGaps(PLAN(REV(day(-5))), rec)[0], /past its Size/, 'a Revalidated line from before the Size ran out is not one');
  assert.deepEqual(sizeGaps(PLAN(REV(day(0))), rec), [], 'a whole Revalidated line since passes');
  // through the plan gate, the stage's day read from its toolkit-stage-current.jsonl entry
  const s = session([edit('a.mjs'), edit('b.mjs'), edit('c.mjs')]);
  fs.appendFileSync(currentFile(), JSON.stringify({ plan: path.resolve(planPath(s.id)), ...rec }) + '\n');
  const next = { name: 'Edit', input: { file_path: path.join(TOOLKIT, 'd.mjs'), old_string: 'a', new_string: 'b' } };
  fs.writeFileSync(planPath(s.id), PLAN());
  assert.match(String(planGate(s.id, s.file, REPOS, next, TOOLKIT)), /S0 is past its Size/, 'the gate refuses a full-size piece in an overrun stage');
  fs.writeFileSync(planPath(s.id), PLAN(REV(day(0))));
  assert.equal(planGate(s.id, s.file, REPOS, next, TOOLKIT), null, 'once re-validated, the piece goes on');
  s.clean();
});

const ROOT = '\nRoot cause: both findings came from deriving the slot twice; the derive now has one owner.\nClass: the slot; readers a.mjs:3 (fixed), b.mjs:9 (reads the derived one)';
const KEPT = '\nApproach: kept — a second table was weighed and would hold the slot twice; grep finds no owner of it';
test('review cap: after the Root-cause round, a further review is refused until the outcome says land or park (§D 28)', () => {
  const git = gitIn;
  const R = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'cap-')));
  spawnSync('git', ['init', '-q', R]); git(R, 'commit', '-q', '--allow-empty', '-m', 'x');
  const W = path.join(R, '.claude/worktrees', 'w1');
  git(R, 'worktree', 'add', '-q', '-b', 'worktree-w1', W); fs.writeFileSync(path.join(W, 'a.mjs'), 'a\n'); git(W, 'add', 'a.mjs'); git(W, 'commit', '-q', '-m', 'a');
  let k = 0;
  const at = ticking();
  const touch = () => fs.appendFileSync(path.join(W, 'a.mjs'), `x${k++}\n`);
  const on = (id, extra = '') => at(withId(review({ prompt: `Review the diff in ${W}${extra}` }), id));
  const s = session([user('fix it')]);
  const add = (rec) => { fs.appendFileSync(s.file, JSON.stringify(rec) + '\n'); return advance(s.id, s.file, [R]); };
  const gate = (prompt) => planGate(s.id, s.file, [R], { id: `g${k++}`, name: 'Agent', input: { description: 'Review the fix', subagent_type: 'Explore', prompt } }, R);
  const plan = (goal) => fs.writeFileSync(planPath(s.id), PLAN_TEXT.replace('# Plan', `# Cap plan ${s.id}`).replace('## Goal\nx', `## Goal\n${goal}`));
  plan('x');
  touch(); add(on('c1')); touch(); add(on('c2')); touch();
  assert.equal(add(on('c3', ROOT)).rounds[W].n, 3, 'the third round ran with its root cause');
  assert.equal(gate(`Review ${W}${ROOT}`), null, 'a parallel reviewer of the Root-cause round, the tree unchanged, joins it');
  touch();
  assert.match(String(gate(`Review ${W}${ROOT}`)), /^Review cap: w1 had its Root-cause round[^\n]*land or park[^\n]*bin\/report open/, 'a fourth round is refused, root cause or not, in one line');
  plan('x\noutcome: split into two');
  assert.match(String(gate(`Review ${W}`)), /^Review cap/, 'split is no outcome that lifts the cap');
  plan('x\noutcome: land');
  assert.equal(gate(`Review ${W}${ROOT}${KEPT}`), null, 'an outcome of land lets the landing review run');
  fs.appendFileSync(startFile(), JSON.stringify({ plan: path.resolve(planPath(s.id)), goal: goalHash('x\noutcome: land'), outcomes: 'outcome: land', at: Date.now() }) + '\n');
  assert.match(String(gate(`Review ${W}${ROOT}`)), /^Review cap[^\n]*written before this piece began/, 'an outcome the piece started with lifts nothing, and the refusal says why');
  plan('x\noutcome: land, the parser alone');
  assert.equal(gate(`Review ${W}${ROOT}${KEPT}`), null, 'the same outcome in new words is this piece\'s');
  s.clean();
  fs.rmSync(R, { recursive: true, force: true });
});

test('review cap: past the Root-cause round each review says whether its approach stays, whatever the outcome says', () => {
  const R = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'approach-'))), W = path.join(R, '.claude/worktrees/w1'), at = ticking();
  spawnSync('git', ['init', '-q', R]); gitIn(R, 'commit', '-q', '--allow-empty', '-m', 'x'); gitIn(R, 'worktree', 'add', '-q', '-b', 'worktree-w1', W);
  const s = session([user('fix it')]), touch = (x) => fs.appendFileSync(path.join(W, 'a.mjs'), x);
  const next = (more, id = 'next') => ({ id, name: 'Agent', input: { description: 'Review the fix', subagent_type: 'Explore', prompt: `Review ${W}${ROOT}${more}` } }), gate = (...a) => String(planGate(s.id, s.file, [R], next(...a), R));
  // (its call in the transcript before its own hook runs, as the host writes most)
  let w = 0; const written = (more) => { const c = next(more, `w${w++}`); fs.appendFileSync(s.file, `${JSON.stringify(at({ type: 'assistant', message: { content: [{ type: 'tool_use', ...c }] } }))}\n`); return [gate(more, c.id), advance(s.id, s.file, [R]).rounds[W].n]; };
  const read = (id) => { touch(id); fs.appendFileSync(s.file, `${JSON.stringify(at(withId(review({ prompt: `Review ${W}${ROOT}${KEPT}` }), id)))}\n`); return advance(s.id, s.file, [R]).rounds[W].n; };
  const plan = (goal) => fs.writeFileSync(planPath(s.id), PLAN_TEXT.replace('# Plan', `# Approach plan ${s.id}`).replace('## Goal\nx', `## Goal\n${goal}`));
  plan('x'); read('r1'); read('r2'); touch('next'); assert.equal(gate(''), 'null', 'the Root-cause round is asked nothing more');
  assert.equal(read('r3'), 3); touch('next');
  const [cap, kept] = written(KEPT); assert.match(cap, /^Review cap: w1 /, 'no outcome yet: one already written is capped too'); assert.equal(kept, 3, 'and opens no round');
  plan('x\noutcome: land');
  const ASKED = /^Review past the third round of w1: [^\n]*what already holds the fact[^\n]*all three/;
  const asked = (n) => {
    for (const empty of ['', '\nApproach: kept', '\nApproach: kept|dropped — what was weighed in its place, or what holds it', '\nApproach: `kept` | dropped — what was weighed in its place', '\nApproach: kept (or dropped) — what was weighed in its place', '\nApproach: kept ------------------------------', '\nApproach: sound — it is the right one for this fact', '\nApproach: kept — <what was weighed in its place, and why this one can hold>', '\nApproach: yes, it is the right one and it stays', '\nThe approach: kept since nothing else holds the fact']) assert.match(gate(empty), ASKED, `after round ${n}: ${empty}`);
    const [said, rounds] = written(''); assert.match(said, ASKED, 'one already written is refused too'); assert.equal(rounds, n, 'and opens no round');
    for (const full of [KEPT, '\nApproach: kept — `noRound` is asked at both moments, so neither lets by what the other stops', '\n- **Approach:** _dropped_ — the worktree holds where a piece ends; the refusal names it']) assert.equal(gate(full), 'null', full);
  };
  asked(3);
  for (const n of [4, 5]) { assert.equal(read(`r${n}`), n); assert.equal(gate(''), 'null', 'a parallel reviewer joins the open round'); touch('next'); asked(n); }
  plan('another goal\noutcome: land'); assert.match(written(KEPT)[0], /^Review cap[^\n]*written before this piece began[^\n]*launch it again/, 'an outcome an earlier piece left lifts nothing for one already written either');
  // (and so whoever's hook runs first: a subagent's own call counts the review before the session's does)
  plan('a third goal\noutcome: land'); const before = advance(s.id, s.file, [R]).rounds[W].n, late = next(KEPT, 'sub');
  plan('a fourth goal\noutcome: land'); fs.appendFileSync(s.file, `${JSON.stringify(at({ type: 'assistant', message: { content: [{ type: 'tool_use', ...late }] } }))}\n`);
  planGate(s.id, s.file, [R], { id: 'its', name: 'Read', input: { file_path: path.join(W, 'a.mjs') } }, R, true);
  assert.match(gate(KEPT, 'sub'), /^Review cap/, 'counted by a subagent\'s hook, held all the same'); assert.equal(advance(s.id, s.file, [R]).rounds[W].n, before);
  // no hook on the call (an older matcher): the push says why the last one was not counted
  const unhooked = (more, id) => fs.appendFileSync(s.file, [{ type: 'assistant', message: { content: [{ type: 'tool_use', id: `e${id}`, name: 'Edit', input: { file_path: path.join(W, 'a.mjs'), old_string: 'a', new_string: Array(200).fill('b').join('\n') } }] } }, { type: 'assistant', message: { content: [{ type: 'tool_use', ...next(more, id) }] } }].map((x) => `${JSON.stringify(at(x))}\n`).join(''));
  unhooked(KEPT, 'u1'); advance(s.id, s.file, [R]); plan('another goal\noutcome: land, this one'); unhooked('', 'u2');
  assert.match(String(planGate(s.id, s.file, [R], { id: 'push', name: 'Bash', input: { command: `cd ${W} && bin/land` } }, W)), /^Not pushed[^]*was not counted: Review past the third round/, 'the last refusal, not the first');
  s.clean(); fs.rmSync(R, { recursive: true, force: true });
});

test('a stage\'s exit takes "met" on a whole letter: every number of it at 0, shown by its counter, its listed test, or what the reviewed diff touched', () => {
  const [a, b] = principleList(), real = touched.of, asked = [], parts = listOf(TOOLKIT).map((p) => p.parts);
  const ids = parts.flat().map((x) => x.id).filter(Boolean), own = ids.filter((x) => x[0] === a.id), zero = Object.fromEntries(ids.map((x) => [x, { n: 0, of: 9 }]));
  const its = parts[0].find((x) => x.test).test, others = parts[1].find((x) => x.test && x.test !== its).test;
  touched.of = (...args) => { asked.push(args); return new Set(['bin/check:2', 'tools/shared/test-status.mjs:7']); };
  try {
    const on = { trees: [TOOLKIT], held: () => '', diff: ['from', 'to'], id: a.id, now: zero }, why = (t, now = zero) => judged(t, { ...on, now });
    assert.match(why('met — bin/check:1'), /bin\/check:1, which the reviewed diff did not touch/, 'a line that only exists proves nothing');
    for (const t of ['met — bin/check:2', `met — ${its}`, 'met — tools/shared/test-status.mjs', `met — ${own[0]} is 0`, 'met — bin/check:1, bin/check:2']) assert.equal(why(t), '', t);
    assert.match(why(`met — ${others}`), /did not touch/, "a test of another principle's, untouched");
    assert.match(why(`met — ${b.id}1`), /names no/, "another principle's counter");
    assert.match(why(`met — ${a.id}99`), /names no/, 'a counter nobody lists');
    assert.match(why(`met — ${own[0]}, tools/gone.mjs:3`), /does not exist/, 'a wrong citation is still said');
    assert.deepEqual(asked[0], [TOOLKIT, 'from', 'to'], 'read over the range reviewed');
    // the letter's numbers: the one cited, another of its own, one not counted, one nothing here can measure
    const but = (id, c) => ({ ...zero, [id]: c });
    for (const t of [`met — ${own[0]}`, `met — ${its}`, 'met — bin/check:2']) assert.match(why(t, but(own[1], { n: 4, of: 9 })), new RegExp(`${own[1]} is 4 of 9: "${a.id}: not met — report <id>"`), `${t}, another of its numbers bad`);
    assert.match(why(`met — ${own[0]}`, but(own[0], { n: 1, of: 34 })), new RegExp(`${own[0]} is 1 of 34`));
    assert.equal(why(`met — ${own[0]}`, but(`${b.id}1`, { n: 4, of: 9 })), '', "another letter's number is not its own");
    assert.match(why(`met — ${own[0]}`, but(own[1], { why: 'it crashed' })), new RegExp(`${own[1]} is not measured \\(it crashed\\)`));
    assert.match(why(`met — ${own[0]}`, {}), new RegExp(`${own[0]} is not counted`), 'no numbers, no met');
    assert.match(why(`met — ${own[0]}`, but(own[0], { n: 0, of: 0 })), new RegExp(`${own[0]}, which is 0 of 0: nothing was judged`), 'a counter that found no item judged nothing');
    assert.match(why(`met — ${own[0]}`, but(own[0], { n: 0 })), /nothing was judged/, 'nor did one that says no total');
    const none = { why: 'not measurable here: nothing is published' };
    assert.equal(why(`met — ${own[0]}`, but(own[1], none)), '', 'what nothing here can measure holds no letter back');
    assert.match(why(`met — ${own[0]}`, but(own[0], none)), /names no/, '…and shows none met');
    assert.equal(judged('not met — report 1a2b3c4d', { ...on, now: but(own[0], { n: 1, of: 34 }), stages: ['S4'], held: () => 'S4', report: () => 'open' }), '', 'the way out');
    assert.deepEqual(principleGaps({ [a.id]: [`met — ${own[0]}`], [b.id]: [`met — ${own[0]}`] }, { ...on, id: undefined }, [a, b]).map((g) => g.id), [b.id], 'each answer against its own principle');
  } finally { touched.of = real; }
});

test('stages.mjs brings no gate, land or loose-ends file into what the kept readings hang on', async () => {
  // (each file it brings in makes every library's kept reading old when it changes: an import of loose-ends.mjs brought 20, 2026-12-26)
  const { importClosure } = await import('../shared/import-closure.mjs'), { fileURLToPath } = await import('node:url');
  const names = importClosure([fileURLToPath(new URL('./stages.mjs', import.meta.url))]).map((f) => f.split('/').pop());
  assert.deepEqual(names.filter((n) => ['loose-ends.mjs', 'gates.mjs', 'moves.mjs', 'land.mjs'].includes(n)), []);
});

// (2026-12-28: a debt of the whole toolkit's could be held only under a stage of the exiting plan, which would never pay it)
test('a debt goes to a stage of another shared plan only where its own row names the report, and never from a last stage', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'owned-')), was = process.env.TOOLKIT_PLANS_DIR, id = 'd0e0d0e0', mine = path.join(dir, 'mine.md'), other = path.join(dir, 'other.md');
  const plan = (stages, end = '') => `# Plan: x\n\n## Current stage: ${stages[0].slice(0, 2)}\n\n| Stage | Goal | Measure | Exit | Needs |\n|---|---|---|---|---|\n${stages.map((s) => `| ${s} | \`true\` | |\n`).join('')}${end}`;
  const own = plan(['S1 now | g | m', 'S2 next | g | m']), owns = (text, held = 'S9', report = id) => ownedElsewhere(text, mine, 'S1')(report, held);
  process.env.TOOLKIT_PLANS_DIR = dir;
  try {
    const row = `S9 Debts | paid | a count, report ${id}`;
    fs.writeFileSync(mine, own); assert.equal(owns(own), false, 'no other plan');
    fs.writeFileSync(other, plan([row]));
    assert.equal(owns(own), true, 'the row names it');
    assert.equal(judged(`not met — report ${id}`, { trees: [], stages: ['S2'], held: () => 'S9', report: () => 'open', elsewhere: ownedElsewhere(own, mine, 'S1') }), '', '…and the answer stands');
    assert.match(judged(`not met — report ${id}`, { trees: [], stages: ['S2'], held: () => 'S9', report: () => 'open' }), /held for no stage of the plan still to run \(S2\), nor for one whose row/, 'without the owner it does not');
    assert.equal(owns(own, 'S9', 'e1e1e1e1'), false, 'a stage nobody told owns nothing');
    fs.writeFileSync(other, plan(['S9 Debts | paid | a count']).replace('`true` | |', `\`true\` | report ${id} |`)); assert.equal(owns(own), false, 'a stage that waits on the report does not own it');
    fs.writeFileSync(other, plan([row]));
    assert.equal(owns(own, 'S8'), false, 'a stage that is nowhere');
    assert.equal(owns(plan(['S1 now | g | m'])), false, 'a last stage settles what it owes');
    assert.equal(owns(plan(['S1 now | g | m', 'S2 next | g | m', 'S9 mine | g | m'])), false, "an id of the plan's own table is the plan's own");
    fs.writeFileSync(other, plan([row], '\nStatus: done\n')); assert.equal(owns(own), false, 'a plan that is done pays nothing');
    fs.writeFileSync(other, plan(['S8 Other | g | m'], `\n# Log\n${row}\n`)); assert.equal(owns(own), false, 'a row in the log is history');
    fs.rmSync(other); fs.mkdirSync(other); assert.throws(() => owns(own), /the plan other\.md was not read/, 'a plan that cannot be read is said');
  } finally { if (was === undefined) delete process.env.TOOLKIT_PLANS_DIR; else process.env.TOOLKIT_PLANS_DIR = was; fs.rmSync(dir, { recursive: true, force: true }); }
});
