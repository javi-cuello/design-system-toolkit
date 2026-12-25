#!/usr/bin/env node
// A stage's exit ends (toolkit-standard §D 28): status.mjs --exit waits for the reports on the stage's closed list alone, and
// for one full read of its work, then a short read of what came after; and bin/status says what is left. All made up here.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ok, passed } from './fixtures/checks.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-status-ends-')));
const state = path.join(tmp, 'state'), kit = path.join(tmp, 'kit'), exits = path.join(state, 'toolkit-stage-exits.jsonl'), store = path.join(state, 'reports.jsonl');
for (const d of [state, kit, path.join(tmp, 'projects')]) fs.mkdirSync(d);
const env = { ...process.env, TOOLKIT_STATE_DIR: state, TOOLKIT_PROJECTS_ROOT: path.join(tmp, 'projects'), TOOLKIT_REPORTS_FETCH: 'off', TOOLKIT_PLANS_DIR: tmp, TOOLKIT_LOCK_DIR: path.join(state, 'lock'), TOOLKIT_TRANSCRIPTS: path.join(tmp, 'talks'), TOOLKIT_ROUND_TRIP_ROOTS: path.join(tmp, 'no-roots'), TOOLKIT_STATUS_WAIVERS_ROOT: kit };
for (const k of ['CLAUDE_CODE_SESSION_ID', 'CLAUDE_CODE_BRIDGE_SESSION_ID', 'TOOLKIT_EXIT_STAGE', 'TOOLKIT_EXIT_PLAN']) delete env[k];
const status = (plan, ...a) => { const r = spawnSync(process.execPath, [path.join(HERE, 'status.mjs'), '--plan', plan, ...a], { encoding: 'utf8', env }); return { ...r, all: r.stdout + r.stderr }; };
const exit = (plan) => status(plan, '--exit', 'S0', '--sweep', 'none found');
const git = (...a) => { const r = spawnSync('git', ['-C', kit, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
const commit = (what) => { git('commit', '-q', '--allow-empty', '-m', `${what}\n\nClaude-Session: https://claude.ai/code/session_one`); return git('rev-parse', '--short', 'HEAD'); };
const PLAN = (more = '') => `# Plan\n## Stages\n| Stage | Goal | Measure | Exit |\n|---|---|---|---|\n| S0 base | a | m | \`true\` |\n| S1 next | b | m | \`false\` |\n\n## Current stage: S0\n${more}`;
git('init', '-q');

// the sweep: one full read, then a short read of all that came after it
{ const plan = path.join(tmp, 'plan.md'), AREAS = ['hacks', 'code', 'tests', 'docs', 'changelogs', 'commits', 'waivers'], F1 = 'the README names a flag that is gone', F2 = 'a count in REFERENCE.md is old';
  const agent = (id, asked, ...said) => { const at = path.join(tmp, 'talks', 'p', 's', 'subagents', `agent-${id}`); fs.mkdirSync(path.dirname(at), { recursive: true }); fs.writeFileSync(`${at}.jsonl`, [{ type: 'user', timestamp: '2099-01-01T00:00:00Z', message: { content: asked } }, { type: 'assistant', message: { content: [{ type: 'text', text: said.join('\n') }] } }].map((x) => `${JSON.stringify(x)}\n`).join('')); fs.writeFileSync(`${at}.meta.json`, '{"agentType":"Explore"}'); };
  const full = commit('the stage'), A = 'aaaaaaaa01', B = 'bbbbbbbb01', C = 'cccccccc01', by = (id, what = 'the whole diff of it') => `read by agent ${id}: ${what}`, ALL = AREAS.map((a) => `${a}: clean`);
  const area = (a, line) => AREAS.map((x) => (x === a ? line : `${x}: clean — ${by(A)}`));
  const sweep = (...lines) => { fs.writeFileSync(plan, `${PLAN()}# Log\n### Exit sweep of S0 at ${full} (2026-12-25)\n${lines.flat().join('\n')}\n`); return exit(plan).stderr; };
  // (this kit has no principles, so its exit is refused for that alone where the sweep stands)
  const stands = (name, said) => ok(name, /^status: S0's exit is refused, nothing logged: toolkit-standard §D 0 lists no principle/.test(said), said), refused = (name, re, said) => ok(name, /One full read:/.test(said) && re.test(said.split('\nOne full read:')[0]), said);
  const FULL = `sweep of S0 at ${full}: ${AREAS.join(', ')}`, FOUND = `docs: 2 left — ${by(A, `${F1}; ${F2}`)}`;
  agent(A, FULL, ...ALL);
  stands('a full read that finds nothing, with no commit after it, is enough', sweep(area('', '')));
  agent(A, FULL, ...ALL.map((l) => (l === 'docs: clean' ? `docs: 2 left, ${F1}; ${F2}` : l)));
  refused('a full read that found something waits for a reader who saw it fixed', /2 find\(s\) of the read at \w+ no reader has seen fixed: "the README/, sweep(area('docs', FOUND)));
  refused('…its finds are listed, as many as it says', /lists 1 find\(s\) and says 2 left/, sweep(area('docs', `docs: 2 left — ${by(A, F1)}`)));
  refused('…and as many as its reader reported', /did not find docs 1 left: it reported "docs: 2 left/, sweep(area('docs', `docs: 1 left — ${by(A, F1)}`)));
  refused('…never called clean', /did not find docs clean: it reported "docs: 2 left/, sweep(area('', '')));
  const fix = commit('its fix'), SHORT = `sweep of S0 at ${fix} since ${full}: fixes`, clean = (at, id, what) => `fixes at ${at}: clean — ${by(id, what)}`;
  refused('a commit after the full read is read by someone', new RegExp(`its sweep is stale: 1 commit\\(s\\) of its work came after ${full}[^]*its fix`), sweep(area('docs', FOUND)));
  agent(B, `${SHORT}\n- ${F1}\n- ${F2}`, 'fixes: clean');
  stands('a short read of the fixes by a fresh reader closes the sweep, no area read again', sweep(area('docs', FOUND), clean(fix, B)));
  agent(B, `${SHORT}\n- ${F1}`, 'fixes: clean');
  refused('a short reader is sent each find of the full read', /was not asked whether "a count in REFERENCE\.md is old" is fixed/, sweep(area('docs', FOUND), clean(fix, B)));
  agent(B, `sweep of S0 at ${fix}: fixes\n- ${F1}\n- ${F2}`, 'fixes: clean');
  refused('…and where the diff it reads starts', new RegExp(`its task says "sweep of S0 at ${fix} since ${full}" nowhere`), sweep(area('docs', FOUND), clean(fix, B)));
  agent(B, `${SHORT}\n- ${F1}\n- ${F2}`, 'fixes: 1 left, a second flag is gone too');
  refused('…and its own report is what counts', /did not find fixes clean: it reported "fixes: 1 left/, sweep(area('docs', FOUND), clean(fix, B)));
  agent(A, `${FULL}\n${SHORT}\n- ${F1}\n- ${F2}`, ...ALL.map((l) => (l === 'docs: clean' ? 'docs: 2 left' : l)), 'fixes: clean');
  refused('…and it read nothing of the sweep before', /agent aaaaaaaa01 read this sweep before: a short read is a fresh reader's/, sweep(area('docs', FOUND), clean(fix, A)));
  agent(A, SHORT + AREAS.join(', '), ...ALL);
  refused('a reader sent the short read is none of the full one', new RegExp(`its task says "sweep of S0 at ${full}" nowhere`), sweep(area('', '')));
  agent(A, FULL, ...ALL.map((l) => (l === 'docs: clean' ? 'docs: 2 left' : l)));
  const left = `fixes at ${fix}: 1 left — ${by(B, 'a second flag is gone too')}`;
  refused('what a short read finds is fixed, and that seen', new RegExp(`1 find\\(s\\) of the read at ${fix} no reader has seen fixed`), sweep(area('docs', FOUND), left));
  const again = commit('the second fix');
  agent(C, `sweep of S0 at ${again} since ${fix}: fixes\n- a second flag is gone too`, 'fixes: clean');
  stands('…and only that fix is read again', sweep(area('docs', FOUND), left, clean(again, C)));
  refused('reads out of their order do not follow', new RegExp(`its fixes at ${fix} do not follow the read before them: ${again} is no commit before`), sweep(area('docs', FOUND), clean(again, C), left));
  const loose = commit('of no find');
  refused('a commit that fixes no find is read too', /its sweep is stale: 1 commit\(s\)[^]*of no find/, sweep(area('docs', FOUND), left, clean(again, C)));
  agent(A, FULL, ...ALL); agent(B, `sweep of S0 at ${loose} since ${full}: fixes`, 'fixes: clean');
  stands('…in the one short read, whose diff is all that came after the full one', sweep(area('', ''), clean(loose, B)));
  const text = fs.readFileSync(plan, 'utf8'), said = () => status(plan).stdout.replace(/\n +/g, ' ');
  ok('bin/status says the sweep of the current stage closed', /left of S0: [^\n]*sweep closed/.test(said()), said());
  fs.writeFileSync(plan, text.replace(/^fixes at .*\n/m, '')); ok('…its full read done', /sweep full read done/.test(said()), said());
  fs.writeFileSync(plan, PLAN()); ok('…or not started, and every report due holding a stage with no list', /left of S0: reports not listed, so each one due holds it; criteria none on record; sweep not started/.test(said()), said()); }

// the reports: a stage's closed list is what holds it (S0 exited here once, so its review and its sweep were asked then)
{ const at = Date.now(), plan = path.join(tmp, 'toolkit-plan-sess-due.md'), open = (id, tool = 't') => ({ at, kind: 'open', v: 2, id, tool, where: 'w', repro: 'r', expected: 'e', actual: 'a', project: 'p', head: 'h' }), claim = (id) => ({ at, kind: 'claim', id, session: 'sess-due' });
  const MINE = 'd0e0d0e0', OTHER = 'd0e0d0e1', NOONES = 'd0e0d0e2', reports = (...more) => fs.writeFileSync(store, [open(MINE), claim(MINE), open(OTHER), claim(OTHER), open(NOONES), ...more].map((e) => `${JSON.stringify(e)}\n`).join(''));
  const fresh = () => fs.writeFileSync(exits, `${JSON.stringify({ stage: 'S0', code: 0, command: 'true', at: '2026-12-01T00:00:00Z', plan })}\n`), logged = () => fs.readFileSync(exits, 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((e) => !e.kind);
  const LIST = (ids) => `Reports of S0 (closed 2026-12-25): ${ids}\n`, asked = (lines) => { fs.writeFileSync(plan, PLAN(lines)); return exit(plan); };
  const refused = (name, re, r) => ok(name, r.status === 2 && re.test(r.stderr) && logged().length === 1, r.all), closes = (name, left, r) => ok(name, r.status === 0 && logged().at(-1).left === left && r.stdout.includes(`${left} open report(s) not on S0's list stay open`), r.all);
  const record = (f, body) => { fs.mkdirSync(path.join(kit, 'tools/component-contract'), { recursive: true }); fs.writeFileSync(path.join(kit, 'tools/component-contract', f), JSON.stringify(body)); };
  reports(); fresh();
  refused('with no list every report its session has holds the stage, as before', /d0e0d0e0[^]*d0e0d0e1[^]*S0 has no closed list/, asked(''));
  { const r = asked(LIST('none')); closes('a list of none closes over them, each named and counted on the log', 2, r); ok('…each by its id', /d0e0d0e0 · t[^]*d0e0d0e1 · t/.test(r.stdout), r.stdout); }
  fresh(); refused('a listed report refuses, alone', /^status: S0's exit is refused[^]*1 report\(s\) still to handle[^]*d0e0d0e0/, asked(LIST(MINE)));
  fresh(); refused('…whoever has it', /1 report\(s\) still to handle[^]*d0e0d0e2/, asked(LIST(NOONES)));
  reports({ at, kind: 'close', id: NOONES, why: 'the same', same: OTHER }); fresh(); refused('…and one closed as the repeat of an open one', /1 report\(s\) still to handle[^]*d0e0d0e1/, asked(LIST(NOONES)));
  reports({ at, kind: 'hold', id: MINE, session: 'sess-due', why: 'stage S1: built there', proven: 'a → b', plans: [path.basename(plan)] }); fresh(); refused('…and one held for a later stage: a hold is no ruling', /1 report\(s\) still to handle[^]*d0e0d0e0/, asked(LIST(MINE)));
  fresh(); closes('…which is counted among the others where it is not listed', 2, asked(LIST('none')));
  reports({ at, kind: 'close', id: MINE, why: 'its repro is clean' }); fresh(); closes('a listed report that is closed holds nothing', 1, asked(LIST(MINE)));
  reports(); fresh(); refused('an id that is no report refuses', /names ffffffff, which is no report/, asked(LIST('ffffffff')));
  refused('a line that does not read refuses', /"Reports of S0: d0e0d0e0 and more" is not written/, asked(`${LIST('none')}Reports of S0: ${MINE} and more\n`));
  refused('…and a second list', /is a second closed list/, asked(LIST('none') + LIST(MINE)));
  refused('…and an addition to a list never closed', /S0's list was never closed/, asked(`Reports of S0: ${MINE} shows bytes\n`));
  // one found while the stage runs, by the criterion it shows failing
  refused('a report that shows a criterion the stage has no record of refuses', /says d0e0d0e0 shows bytes, which is no criterion of its record \(phases\.json holds none/, asked(`${LIST('none')}Reports of S0: ${MINE} shows bytes\n`));
  record('phases.json', { S0: { criteria: [{ id: 'bytes', read: 'true' }] } }); record('coverage.json', { mission: { plan: 'Another plan' } });
  refused('…nor does another plan\'s record of a stage of that name serve', /holds none for it/, asked(`${LIST('none')}Reports of S0: ${MINE} shows bytes\n`));
  record('coverage.json', { mission: { plan: 'Plan' } });
  refused('…or one its record lacks', /shows byte, which is no criterion of its record \(phases\.json: bytes\)/, asked(`${LIST('none')}Reports of S0: ${MINE} shows byte\n`));
  refused('one that shows a criterion of it holds the stage', /1 report\(s\) still to handle[^]*d0e0d0e0/, asked(`${LIST('none')}Reports of S0: ${MINE} shows bytes\n`));
  // what was on it once is kept: the plan's text says nothing of what it said before
  refused('one taken off while still open refuses', /d0e0d0e0 was on S0's list and is still open/, asked(LIST('none')));
  refused('…the whole line gone too', /d0e0d0e0 was on S0's list and is still open/, asked(''));
  refused('…and one taken off with no one named', /"Reports of S0: d0e0d0e0 off, it is late" is not written/, asked(`${LIST('none')}Reports of S0: ${MINE} off, it is late\n`));
  refused('one added to the closed line refuses', /d0e0d0e1 was added to S0's list after it closed/, asked(`${LIST(OTHER)}Reports of S0: ${MINE} shows bytes\n`));
  { const was = status(plan).stdout.replace(/\n +/g, ' '); ok('bin/status asks the same of the current stage', /unvalidated: d0e0d0e1 was added to S0's list/.test(was), was); }
  { fs.writeFileSync(plan, PLAN(`${LIST('none')}Reports of S0: ${MINE} shows bytes\n`)); const was = status(plan).stdout.replace(/\n +/g, ' '); ok('…and counts what is left', /left of S0: reports 1 open of 1 listed; criteria met of 1 not recorded, 1 with a command; sweep not started/.test(was), was); }
  closes('one ruled off, by whom and why, holds nothing and is still counted', 2, asked(`${LIST('none')}Reports of S0: ${MINE} off, ruled by the person (2026-12-25): it waits for the editor\n`));
  fresh(); asked(LIST(MINE)); reports({ at, kind: 'close', id: MINE, why: 'its repro is clean' }); closes('one taken off once it is closed is nothing lost', 1, asked(LIST('none')));
  // a stage's command that asks for the reports itself (--meets) asks for the same ones
  reports(open('aaaa0001', 'tools/component-contract')); fresh();
  const meets = (lines) => { fs.writeFileSync(plan, PLAN(lines)); return spawnSync(process.execPath, [path.join(HERE, 'status.mjs'), '--meets', 'S1', '--projects', 'ghost'], { encoding: 'utf8', env: { ...env, TOOLKIT_EXIT_PLAN: plan, TOOLKIT_EXIT_STAGE: 'S0' } }).stdout; };
  { const bare = meets(''), none = meets(LIST('none')); ok('--meets under an exit waits for the listed ones alone, the others said', /1 report\(s\) open on the tools these legs run[^]*aaaa0001/.test(bare) && !/open on the tools these legs run/.test(none) && /1 open report\(s\) not on S0's list stay open[^]*aaaa0001/.test(none), bare + none); }
  ok('…and for one that is listed', /1 report\(s\) open on the tools these legs run[^]*aaaa0001/.test((fresh(), meets(LIST('aaaa0001'))))); }

fs.rmSync(tmp, { recursive: true, force: true });
passed();
