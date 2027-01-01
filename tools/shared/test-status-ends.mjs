#!/usr/bin/env node
// A stage's exit ends (toolkit-standard §D 28): status.mjs --exit waits for the reports on the stage's closed list alone, and
// for one full read of its work, then a short read of what came after; and bin/status says what is left. All made up here.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ok, passed, putIn } from './fixtures/checks.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-status-ends-')));
const state = path.join(tmp, 'state'), kit = path.join(tmp, 'kit'), exits = path.join(state, 'toolkit-stage-exits.jsonl'), store = path.join(state, 'reports.jsonl');
for (const d of [state, kit, path.join(tmp, 'projects')]) fs.mkdirSync(d);
const env = { ...process.env, TOOLKIT_STATE_DIR: state, TOOLKIT_PROJECTS_ROOT: path.join(tmp, 'projects'), TOOLKIT_REPORTS_FETCH: 'off', TOOLKIT_PLANS_DIR: tmp, TOOLKIT_LOCK_DIR: path.join(state, 'lock'), TOOLKIT_TRANSCRIPTS: path.join(tmp, 'talks'), TOOLKIT_ROUND_TRIP_ROOTS: path.join(tmp, 'no-roots'), TOOLKIT_STATUS_WAIVERS_ROOT: kit };
for (const k of ['CLAUDE_CODE_SESSION_ID', 'CLAUDE_CODE_BRIDGE_SESSION_ID', 'TOOLKIT_EXIT_STAGE', 'TOOLKIT_EXIT_PLAN']) delete env[k];
const status = (plan, ...a) => { const r = spawnSync(process.execPath, [path.join(HERE, 'status.mjs'), '--plan', plan, ...a], { encoding: 'utf8', env }); return { ...r, all: r.stdout + r.stderr }; };
const exit = (plan) => status(plan, '--exit', 'S0', '--sweep', 'none found');
// (each commit a minute after the one before, so what was made before a reader was asked is told by the clock)
let clock = Math.floor(Date.now() / 1000);
const when = () => new Date(clock * 1000).toISOString();
const git = (...a) => { const r = spawnSync('git', ['-C', kit, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_DATE: when(), GIT_COMMITTER_DATE: when() } }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
const commit = (what, by = 'one') => { clock += 60; git('commit', '-q', '--allow-empty', '-m', `${what}\n\nClaude-Session: https://claude.ai/code/session_${by}`); return git('rev-parse', '--short', 'HEAD'); };
const SIGNED = 'Signed: 0000aaaa one: made up here, no transcript of it\n', CLOSED = 'Reports of S0 (closed 2026-12-25): none\n'; // (whose work it is, and that no report holds it: the plan says so)
const PLAN = (more = '') => `# Plan\n## Stages\n| Stage | Goal | Measure | Exit |\n|---|---|---|---|\n| S0 base | a | m | \`true\` |\n| S1 next | b | m | \`false\` |\n\n## Current stage: S0\n${more}`;
// (an agent as Claude Code keeps it: when it was sent its task, the task, its report)
const reader = (id, began, asked, said) => { const at = path.join(tmp, 'talks', 'p', 's', 'subagents', `agent-${id}`); fs.mkdirSync(path.dirname(at), { recursive: true }); fs.writeFileSync(`${at}.jsonl`, [{ type: 'user', timestamp: began, message: { content: asked } }, { type: 'assistant', message: { content: [{ type: 'text', text: said.join('\n') }] } }].map((x) => `${JSON.stringify(x)}\n`).join('')); fs.writeFileSync(`${at}.meta.json`, '{"agentType":"Explore"}'); };
const AREAS = ['hacks', 'code', 'tests', 'docs', 'changelogs', 'commits', 'waivers'];
git('init', '-q');

// the sweep: one full read, then a short read of all that came after it
{ const plan = path.join(tmp, 'plan.md'), F1 = 'the README names a flag that is gone', F2 = 'a count in REFERENCE.md, of TOOLKIT_STATE_DIR, is old';
  const agent = (id, asked, ...said) => reader(id, id === A ? asked0 : when(), asked, said); // (A was asked before any fix)
  const full = commit('the stage'), asked0 = new Date((clock + 30) * 1000).toISOString(), A = 'aaaaaaaa01', B = 'bbbbbbbb01', C = 'cccccccc01', D = 'dddddddd01', by = (id, what = 'the whole diff of it') => `read by agent ${id}: ${what}`, ALL = AREAS.map((a) => `${a}: clean`);
  const area = (a, line) => AREAS.map((x) => (x === a ? line : `${x}: clean — ${by(A)}`));
  const sweep = (...lines) => { fs.writeFileSync(plan, `${PLAN(SIGNED + CLOSED)}# Log\n### Exit sweep of S0 at ${full} (2026-12-25)\n${lines.flat().join('\n')}\n`); return exit(plan).stderr; };
  // (this kit has no principles, so its exit is refused for that alone where the sweep stands)
  const stands = (name, said) => ok(name, /^status: S0's exit is refused, nothing logged: toolkit-standard §D 0 lists no principle/.test(said), said), refused = (name, re, said) => ok(name, /One full read:/.test(said) && re.test(said.split('\nOne full read:')[0]), said);
  const FULL = `sweep of S0 at ${full}: ${AREAS.join(', ')}`, FOUND = `docs: 2 left — ${by(A, `${F1}; ${F2}`)}`;
  agent(A, FULL, ...ALL);
  stands('a full read that finds nothing, with no commit after it, is enough', sweep(area('', '')));
  agent(A, FULL, ...ALL.map((l) => (l === 'docs: clean' ? `docs: 2 left, ${F1}; ${F2}` : l)));
  refused('a full read that found something waits for a reader who saw it fixed', /2 find\(s\) of the read at \w+ no reader has seen fixed: "the README/, sweep(area('docs', FOUND)));
  refused('…its finds are listed, as many as it says', /lists 1 find\(s\) and says 2 left/, sweep(area('docs', `docs: 2 left — ${by(A, F1)}`)));
  refused('…and as many as its reader reported', /did not find docs 1 left: it reported "docs: 2 left/, sweep(area('docs', `docs: 1 left — ${by(A, F1)}`)));
  refused('…each in the words of its reader', /did not report "a comma is missing somewhere": each find is written as its report says it/, sweep(area('docs', `docs: 2 left — ${by(A, `${F1}; a comma is missing somewhere`)}`)));
  refused('…none written twice in place of another', /lists one find twice/, sweep(area('docs', `docs: 2 left — ${by(A, `${F1}; ${F1}`)}`)));
  refused('…never called clean', /did not find docs clean: it reported "docs: 2 left/, sweep(area('', '')));
  // (a find that quotes a row word for word keeps its ';': report 3e7a1a98)
  const Q = 'the row "a; b" in REFERENCE.md is old';
  agent(A, FULL, ...ALL.map((l) => (l === 'docs: clean' ? `docs: 2 left, ${F1}; ${Q}` : l)));
  refused('…and a find that quotes a ";" is one find', /2 find\(s\) of the read at \w+ no reader has seen fixed/, sweep(area('docs', `docs: 2 left — ${by(A, `${F1}; ${Q}`)}`)));
  // (the finds together are its line: words from elsewhere in the report stood for a find it left)
  agent(A, `${FULL}`, ...ALL.map((l) => (l === 'docs: clean' ? `docs: 2 left, ${F1}; ${F2}` : l)), 'nine files of prose were read');
  refused('…and all of its line: other words of the report do not stand for one of them', /did not report "nine files of prose were read": each find is written as its report says it, word for word, on its line "docs: 2 left/, sweep(area('docs', `docs: 2 left — ${by(A, `${F1}; nine files of prose were read`)}`)));
  refused('…nor half of one for it', /reported more of docs than is written: its line is "docs: 2 left, the README[^]*is old", and the finds together are that line/, sweep(area('docs', `docs: 2 left — ${by(A, `${F1}; a count in REFERENCE.md`)}`)));
  agent(A, FULL, ...ALL.map((l) => (l === 'docs: clean' ? `docs: 2 left, ${F1}; ${F2}` : l)));
  const fix = commit('its fix'), SHORT = `sweep of S0 at ${fix} since ${full}: fixes`, clean = (at, id, what) => `fixes at ${at}: clean — ${by(id, what)}`;
  refused('a commit after the full read is read by someone', new RegExp(`its sweep is stale: 1 commit\\(s\\) of its work came after ${full}[^]*its fix`), sweep(area('docs', FOUND)));
  agent(B, `${SHORT}\n- ${F1}\n- ${F2}`, 'fixes: clean');
  stands('a short read of the fixes by a fresh reader closes the sweep, no area read again', sweep(area('docs', FOUND), clean(fix, B)));
  agent(B, `${SHORT}\n- ${F1}`, 'fixes: clean');
  refused('a short reader is sent each find of the full read', /was not asked whether "a count in REFERENCE\.md, of TOOLKIT_STATE_DIR, is old" is fixed/, sweep(area('docs', FOUND), clean(fix, B)));
  agent(B, `sweep of S0 at ${fix}: fixes\n- ${F1}\n- ${F2}`, 'fixes: clean');
  refused('…and where the diff it reads starts', new RegExp(`its task says "sweep of S0 at ${fix} since ${full}" nowhere`), sweep(area('docs', FOUND), clean(fix, B)));
  agent(B, `${SHORT}\n- ${F1}\n- ${F2}`, 'fixes: 1 left, a second flag is gone too');
  refused('…and its own report is what counts', /did not find fixes clean: it reported "fixes: 1 left/, sweep(area('docs', FOUND), clean(fix, B)));
  agent(A, `${FULL}\n${SHORT}\n- ${F1}\n- ${F2}`, ...ALL.map((l) => (l === 'docs: clean' ? 'docs: 2 left' : l)), 'fixes: clean');
  refused('…and it read nothing of the sweep before', /agent aaaaaaaa01 read this sweep before: a short read is a fresh reader's/, sweep(area('docs', FOUND), clean(fix, A)));
  agent(A, SHORT + AREAS.join(', '), ...ALL);
  refused('a reader sent the short read is none of the full one', new RegExp(`its task says "sweep of S0 at ${full}" nowhere`), sweep(area('', '')));
  agent(A, FULL, ...ALL.map((l) => (l === 'docs: clean' ? `docs: 2 left, ${F1}; ${F2}` : l)));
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
  // the full read is of the stage's work: none of it made before its reader was asked is left to a short one
  agent(D, FULL, ...ALL);
  refused('a full read of a commit its stage had already gone past when it was asked is none', new RegExp(`its full read is of ${full}\\w*, and main held 3 commit\\(s\\) more of S0's work when its reader was asked[^]*its fix`), sweep(AREAS.map((a) => `${a}: clean — ${by(D)}`), clean(loose, B)));
  // (another stage exited after the full read's commit was made: before its reader was asked, S0 began there; since, it did not)
  const exited = (by1) => fs.writeFileSync(exits, `${JSON.stringify({ stage: 'S1', code: 0, command: 'false', at: new Date(Date.parse(asked0) + by1).toISOString(), plan })}\n`);
  exited(1000); stands('another stage that exited since the read moves no start', sweep(area('', ''), clean(loose, B)));
  exited(-1000); refused('…and one of the commit the stage began from read none of its work', new RegExp(`its full read is of ${full}\\w*, at or before where S0 began`), sweep(area('', ''), clean(loose, B)));
  fs.rmSync(exits);
  commit('of another session', 'two');
  stands('a commit of another session refuses nothing', sweep(area('', ''), clean(loose, B)));
  const text = fs.readFileSync(plan, 'utf8'), said = () => status(plan).stdout.replace(/\n +/g, ' ');
  ok('bin/status says the sweep of the current stage closed, and what no reader of it was asked to read', new RegExp(`left of S0: [^\\n]*sweep closed \\(full read at ${full}; 3 commit\\(s\\) of its work after it, in short reads; 1 commit\\(s\\) of other sessions after the last read, in none\\)`).test(said()), said());
  // whose work it is, the plan says: never who made the commit that was read
  { const own = path.join(tmp, 'toolkit-plan-sess-own.md'), talk = path.join(tmp, 'talks', 'p', 'sess-own.jsonl'), at = commit('the last of two', 'two');
    agent(C, `sweep of S0 at ${at} since ${full}: fixes`, 'fixes: clean');
    const said = () => { fs.writeFileSync(own, `${PLAN(CLOSED)}# Log\n### Exit sweep of S0 at ${full} (2026-12-25)\n${[...area('', ''), clean(at, C)].join('\n')}\n`); return exit(own).stderr.replace(/^status: the session's name.*\n/, ''); };
    commit('later, of two', 'two');
    refused('a plan whose session cannot be told refuses, and says what names it', /no transcript of session sess-own[^]*"Signed: sess-own <id>: <reason>"/, said());
    fs.writeFileSync(talk, '{"bridgeSessionId":"cse_two"}\n'); refused('…and by its transcript its file\'s name says whose', /its sweep is stale: 1 commit\(s\)[^]*later, of two/, said());
    fs.writeFileSync(talk, '{"bridgeSessionId":"cse_one"}\n'); stands('…and one read at another session\'s commit is not made stale by that session', said());
    clock += 60; git('commit', '-q', '--allow-empty', '-m', 'signed by no one'); refused('a commit no session signed is not taken for another\'s', /its sweep is stale: 1 commit\(s\)[^]*signed by no one/, said());
    git('reset', '-q', '--hard', 'HEAD~1');
    const shared = path.join(tmp, 'shared.md'); fs.writeFileSync(shared, fs.readFileSync(own, 'utf8'));
    const r = spawnSync(process.execPath, [path.join(HERE, 'status.mjs'), '--exit', 'S0', '--sweep', 'hacks 0, code 0, tests 0, docs 0, changelogs 0, commits 0, waivers 0', '--plan', shared], { encoding: 'utf8', env: { ...env, CLAUDE_CODE_SESSION_ID: 'sess-own' } });
    refused('a plan whose file names no session, asked by one, is asked for the sessions that work on it: the others\' work was read as no part of it', /the plan's file names no session: name each that works on it/, r.stderr.replace(/^status: the session's name.*\n/, ''));
    // (signed by the first session alone: whoever asks, the second's commits are another's, and an asker with no transcript is none of it)
    fs.writeFileSync(shared, `${PLAN(SIGNED + CLOSED)}# Log\n### Exit sweep of S0 at ${full} (2026-12-25)\n${[...area('', ''), clean(at, C)].join('\n')}\n`); commit('another of two', 'two');
    fs.writeFileSync(path.join(tmp, 'talks', 'p', 'sess-two.jsonl'), '{"bridgeSessionId":"cse_two"}\n');
    const by = (id, more = {}) => spawnSync(process.execPath, [path.join(HERE, 'status.mjs'), '--exit', 'S0', '--sweep', 'none found', '--plan', shared], { encoding: 'utf8', env: { ...env, CLAUDE_CODE_SESSION_ID: id, ...more } }).stderr.replace(/^status: the session's name.*\n/, '');
    stands('a shared plan its sessions signed is answered the same whoever asks', by('sess-two')); stands('…and one with no transcript is not refused for it', by('no-talk'));
    // a git that cannot answer is no answer that nothing came after
    const bin = path.join(tmp, 'bin'), real = spawnSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).stdout.trim(); fs.mkdirSync(bin);
    fs.writeFileSync(path.join(bin, 'git'), `#!/bin/sh\ncase " $* " in *" --numstat "*) echo "fatal: unable to read a blob" >&2; exit 128;; esac\nexec '${real}' "$@"\n`, { mode: 0o755 });
    ok('a git call that failed refuses, said, never read as no work after', /the work after a read cannot be told: git log did not answer: fatal: unable to read a blob/.test(by('sess-two', { PATH: `${bin}${path.delimiter}${process.env.PATH}` })));
    fs.writeFileSync(path.join(bin, 'git'), `#!/bin/sh\ncase " $* " in *" rev-list "*) echo "fatal: bad object" >&2; exit 128;; esac\nexec '${real}' "$@"\n`, { mode: 0o755 });
    ok('…nor one that says what main held when a reader was asked', /git rev-list did not answer[^]*fatal: bad object/.test(by('sess-two', { PATH: `${bin}${path.delimiter}${process.env.PATH}` })));
    // a session whose transcript names no id: said with the line that frees it
    fs.writeFileSync(path.join(tmp, 'talks', 'p', 'sess-mute.jsonl'), '{}\n'); const mute = path.join(tmp, 'toolkit-plan-sess-mute.md'); fs.writeFileSync(mute, `${PLAN(CLOSED)}# Log\n### Exit sweep of S0 at ${full} (2026-12-25)\n${[...area('', ''), clean(at, C)].join('\n')}\n`);
    const unsaid = exit(mute).stderr; ok('a session that names no id is refused with the line that frees it', /names no id it signs with[^]*Signed: sess-mut <id>: <reason>/.test(unsaid), unsaid); }
  fs.writeFileSync(plan, text.replace(/^fixes at .*\n/m, '')); ok('…its full read done', /sweep full read done/.test(said()), said());
  fs.writeFileSync(plan, PLAN()); ok('…or not started, and a stage with no list one that cannot exit', /left of S0: reports not listed, so it cannot exit; sweep not started/.test(said()), said()); }

// when a commit reached main is main's own record, never the commit's date; and a full read is of most of the work
{ const plan = path.join(tmp, 'landed.md'), origin = path.join(tmp, 'origin.git'), A = 'aaaaaaaa02', B = 'bbbbbbbb02';
  spawnSync('git', ['init', '-q', '--bare', origin]); git('remote', 'add', 'origin', origin);
  const push = () => { clock += 60; git('push', '-q', 'origin', 'HEAD:refs/heads/main'); }, lines = (file, n) => { fs.writeFileSync(path.join(kit, file), 'x\n'.repeat(n)); git('add', '.'); };
  const agent = (id, asked, ...said) => reader(id, when(), asked, said);
  const full = (at) => { clock += 60; agent(A, `sweep of S0 at ${at}: ${AREAS.join(', ')}`, ...AREAS.map((a) => `${a}: clean`)); }, short = (at, from) => agent(B, `sweep of S0 at ${at} since ${from}: fixes`, 'fixes: clean');
  const sweep = (at, to) => { fs.writeFileSync(plan, `${PLAN(SIGNED + CLOSED)}# Log\n### Exit sweep of S0 at ${at} (2026-12-25)\n${AREAS.map((a) => `${a}: clean — read by agent ${A}: the whole diff of it`).join('\n')}\n${to ? `fixes at ${to}: clean — read by agent ${B}: the whole diff of it\n` : ''}`); return exit(plan).stderr; };
  const stands = (name, said) => ok(name, /^status: S0's exit is refused, nothing logged: toolkit-standard §D 0 lists no principle/.test(said), said), refused = (name, re, said) => ok(name, /One full read:/.test(said) && re.test(said.split('\nOne full read:')[0]), said);
  const read = commit('on main'); push(); const replayed = commit('replayed before the reader was asked'); full(read); push(); short(replayed, read);
  stands('a commit made before the reader was asked and pushed after voids no full read', sweep(read, replayed));
  full(read); refused('…one main held by then does', new RegExp(`main held 1 commit\\(s\\) more of S0's work when its reader was asked[^]*replayed before`), sweep(read, replayed));
  // (a clone made since: its record of main starts after the reader was asked)
  const log = path.join(kit, '.git/logs/refs/remotes/origin/main'), was = fs.readFileSync(log, 'utf8');
  clock += 60; fs.writeFileSync(log, `${was.trim().split('\n').at(-1).replace(/> \d+ /, `> ${clock} `)}\n`);
  refused('where the record of main does not reach that day, a commit made before is not known to have come after', /whether main held 1 commit\(s\) more of S0's work[^]*is not known: this machine's record of main \(git reflog\) starts 20[^]*replayed before/, sweep(read, replayed));
  { const later = commit('made after the reader was asked'); push(); fs.writeFileSync(log, `${fs.readFileSync(log, 'utf8').trim().split('\n').at(-1)}\n`); reader(A, new Date((clock - 90) * 1000).toISOString(), `sweep of S0 at ${replayed}: ${AREAS.join(', ')}`, AREAS.map((a) => `${a}: clean`)); short(later, replayed);
    stands('…and one made after was not there', sweep(replayed, later)); }
  // how much came after it: the stage starts at S1's exit
  const begins = () => { clock += 60; fs.writeFileSync(exits, `${JSON.stringify({ stage: 'S1', code: 0, command: 'false', at: when(), plan })}\n`); clock += 60; };
  begins(); lines('a', 60); const small = commit('sixty lines'); push(); full(small);
  lines('b', 95); const fixed = commit('its fixes, ninety-five lines'); push(); short(fixed, small);
  stands('a round of fixes longer than a short stage is still one', sweep(small, fixed));
  lines('c', 40); const much = commit('forty lines more'); push(); short(much, small);
  refused('a full read of the first commit, and more after it than it read, is no full read', new RegExp(`its full read is of ${small}\\w*, which held 60 changed line\\(s\\) of S0's work, and 135 came after it, in 2 commit\\(s\\)`), sweep(small, much));
  full(much); stands('…and closes once all of it is read', sweep(much));
  begins(); lines('d', 400); const large = commit('four hundred lines'); push(); full(large); lines('e', 300); const rest = commit('three hundred of fixes'); push(); short(rest, large);
  stands('less after it than it read is a short read\'s, whatever its size', sweep(large, rest));
  fs.rmSync(exits); git('remote', 'remove', 'origin'); }

// the reports: a stage's closed list is what holds it (S0 exited here once, so its review and its sweep were asked then)
{ const at = Date.now(), plan = path.join(tmp, 'toolkit-plan-sess-due.md'), open = (id, tool = 't') => ({ at, kind: 'open', v: 2, id, tool, where: 'w', repro: 'r', expected: 'e', actual: 'a', project: 'p', head: 'h' }), claim = (id) => ({ at, kind: 'claim', id, session: 'sess-due' });
  const MINE = 'd0e0d0e0', OTHER = 'd0e0d0e1', NOONES = 'd0e0d0e2', reports = (...more) => fs.writeFileSync(store, [open(MINE), claim(MINE), open(OTHER), claim(OTHER), { ...open(NOONES), impact: 'wrong' }, ...more].map((e) => `${JSON.stringify(e)}\n`).join(''));
  const fresh = () => fs.writeFileSync(exits, `${JSON.stringify({ stage: 'S0', code: 0, command: 'true', at: '2026-12-01T00:00:00Z', plan })}\n`), logged = () => fs.readFileSync(exits, 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((e) => !e.kind);
  const LIST = (ids) => `Reports of S0 (closed 2026-12-25): ${ids}\n`, asked = (lines) => { fs.writeFileSync(plan, PLAN(lines)); return exit(plan); };
  const refused = (name, re, r) => ok(name, r.status === 2 && re.test(r.stderr) && logged().length === 1, r.all), closes = (name, left, r) => ok(name, r.status === 0 && logged().at(-1).left === left && r.stdout.includes(`${left} open report(s) not on S0's list stay open`), r.all);
  const record = (f, body) => { fs.mkdirSync(path.join(kit, 'tools/component-contract'), { recursive: true }); fs.writeFileSync(path.join(kit, 'tools/component-contract', f), JSON.stringify(body)); };
  reports(); fresh();
  refused('with no list a stage does not exit, and what its session has is named', /S0 has no closed list of the reports that hold it[^]*"Reports of S0 \(closed [^]*d0e0d0e0[^]*d0e0d0e1/, asked(''));
  { const r = (fs.writeFileSync(path.join(tmp, 'shared-due.md'), PLAN(SIGNED)), exit(path.join(tmp, 'shared-due.md'))); refused('…a shared plan asked by a session that has none of them too: another\'s would pass unsaid', /S0 has no closed list of the reports that hold it/, r); }
  { const r = asked(LIST('none')); closes('a list of none closes over them, all counted on the log, claimed or not', 3, r); ok('…those that block or are wrong by name, the rest by the command that lists them', /3 open[^\n]*, 1 of them blocking or wrong\n +d0e0d0e2 · t[^\n]*\n +and 2 more: bin\/report list --open/.test(r.stdout) && !/d0e0d0e0/.test(r.stdout), r.stdout); }
  fresh(); refused('a listed report refuses, alone', /1 report\(s\) on S0's list still to close[^]*d0e0d0e0/, asked(LIST(MINE)));
  fresh(); refused('…whoever has it', /1 report\(s\) on S0's list still to close[^]*d0e0d0e2/, asked(LIST(NOONES)));
  reports({ at, kind: 'close', id: NOONES, why: 'the same', same: OTHER }); fresh(); refused('…and one closed as the repeat of an open one', /1 report\(s\) on S0's list still to close[^]*d0e0d0e1/, asked(LIST(NOONES)));
  reports({ at, kind: 'hold', id: MINE, session: 'sess-due', why: 'stage S1: built there', proven: 'a → b', plans: [path.basename(plan)] }); fresh(); refused('…and one held for a later stage: a hold is no ruling', /1 report\(s\) on S0's list still to close[^]*d0e0d0e0/, asked(LIST(MINE)));
  fresh(); closes('…which is counted among the others where it is not listed', 3, asked(LIST('none')));
  reports({ at, kind: 'close', id: MINE, why: 'its repro is clean' }); fresh(); closes('a listed report that is closed holds nothing', 2, asked(LIST(MINE)));
  reports(); fresh(); { const r = asked(LIST(MINE)); ok('the refusal says what frees a listed one: a close, or a ruling', /bin\/report close <id>[^]*A hold, a triage or a hand-over does not free it[^]*"Reports of S0: <id> off, ruled by/.test(r.stderr) && !/hand it over \(/.test(r.stderr), r.stderr); }
  reports({ at, kind: 'triage', id: MINE, class: 'ruling' }); fresh(); refused('one triaged as a ruling is still on the list: the triage names no one', /1 report\(s\) on S0's list still to close[^]*d0e0d0e0/, asked(LIST(MINE)));
  refused('…and is not taken off it unsaid', /d0e0d0e0 was on S0's list and waits for a ruling/, asked(LIST('none')));
  // a store not read whole is no pass over a list
  const torn = () => fs.appendFileSync(store, '{"at":1,"kind":"reop\n'), CLOSED = { at, kind: 'close', id: MINE, why: 'its repro is clean' };
  reports(); torn(); fresh(); refused('a torn line of the store refuses, over a listed report open', /1 line\(s\) of the report store could not be read, and may hold a report on its list/, asked(LIST(MINE)));
  reports(CLOSED); torn(); fresh(); refused('…and over one closed, which the line may open again', /1 line\(s\) of the report store could not be read/, asked(LIST(MINE)));
  reports(CLOSED); fresh(); fs.appendFileSync(exits, `${JSON.stringify({ kind: 'reports', stage: 'S0', ids: [MINE], at: '2026-12-25', plan, title: 'Plan' })}\n`); fs.chmodSync(store, 0);
  refused('a store that cannot be opened refuses, its ids kept or not', /the report store: EACCES could not be read/, asked(LIST(MINE)));
  fs.chmodSync(store, 0o644);
  fresh(); fs.appendFileSync(exits, '{"kind":"reports","sta\n'); { const r = asked(LIST('none')); ok('a torn line of the exits log refuses: it may hold what the list was', r.status === 2 && /1 line\(s\) of the stage exits log could not be read, and each may hold what S0's list was/.test(r.stderr), r.all); }
  reports(); fresh(); refused('an id that is no report refuses', /names ffffffff, which is no report/, asked(LIST('ffffffff')));
  refused('a line that does not read refuses', /"Reports of S0: d0e0d0e0 and more" is not written/, asked(`${LIST('none')}Reports of S0: ${MINE} and more\n`));
  refused('…and a second list', /is a second closed list/, asked(LIST('none') + LIST(MINE)));
  refused('…and an addition to a list never closed', /S0's list was never closed/, asked(`Reports of S0: ${MINE} shows bytes\n`));
  // one found while the stage runs, by the criterion it shows failing
  refused('a report that shows a criterion the stage has no record of refuses', /says d0e0d0e0 shows bytes, which is no criterion of its record \(phases\.json holds none/, asked(`${LIST('none')}Reports of S0: ${MINE} shows bytes\n`));
  refused('…a stage with no record names its Exit command, and holds', /1 report\(s\) on S0's list still to close[^]*d0e0d0e0/, asked(`${LIST('none')}Reports of S0: ${MINE} shows \`true\`\n`)); fresh();
  record('phases.json', { S0: { criteria: [{ id: 'bytes', read: 'true' }] } }); record('coverage.json', { mission: { plan: 'Another plan' } });
  refused('…nor does another plan\'s record of a stage of that name serve', /holds none for it/, asked(`${LIST('none')}Reports of S0: ${MINE} shows bytes\n`));
  record('coverage.json', { mission: { plan: 'Plan' } });
  refused('…or one its record lacks', /shows byte, which is no criterion of its record \(phases\.json: bytes\)/, asked(`${LIST('none')}Reports of S0: ${MINE} shows byte\n`));
  refused('one that shows a criterion of it holds the stage', /1 report\(s\) on S0's list still to close[^]*d0e0d0e0/, asked(`${LIST('none')}Reports of S0: ${MINE} shows bytes\n`));
  refused('…and one that has a record is not named by its Exit command', /shows true, which is no criterion of its record \(phases\.json: bytes\)/, asked(`${LIST('none')}Reports of S0: ${MINE} shows \`true\`\n`));
  // what was on it once is kept: the plan's text says nothing of what it said before
  refused('one taken off while still open refuses', /d0e0d0e0 was on S0's list and is still open/, asked(LIST('none')));
  refused('…the whole line gone too', /d0e0d0e0 was on S0's list and is still open/, asked(''));
  refused('…and one taken off with no one named', /"Reports of S0: d0e0d0e0 off, it is late" is not written/, asked(`${LIST('none')}Reports of S0: ${MINE} off, it is late\n`));
  refused('one added to the closed line refuses', /d0e0d0e1 was added to S0's list after it closed/, asked(`${LIST(OTHER)}Reports of S0: ${MINE} shows bytes\n`));
  { const was = status(plan).stdout.replace(/\n +/g, ' '); ok('bin/status asks the same of the current stage', /unvalidated: d0e0d0e1 was added to S0's list/.test(was), was); }
  { fs.writeFileSync(plan, PLAN(`${LIST('none')}Reports of S0: ${MINE} shows bytes\n`)); const was = status(plan).stdout.replace(/\n +/g, ' '); ok('…and counts what is left', /left of S0: reports 1 open of 1 listed; sweep not started/.test(was), was); }
  { const OFF = (on = '2026-12-01') => `${LIST('none')}Reports of S0: ${MINE} off, ruled by the person (${on}): it waits for the editor\n`, RULED = (on) => `- ${on}, the person: it waits for the editor, and so does the rest\n`;
    refused('one ruled off by a ruling written nowhere refuses', /d0e0d0e0 is off S0's list by a ruling not found: no line of this plan[^]*2026-12-01/, asked(OFF()));
    refused('…its own line, copied, is none', /by a ruling not found/, asked(`${OFF()}# Log\nit said: ${OFF().split('\n')[1]}\n`));
    refused('…nor one of a day there is not', /by a ruling not found/, asked(OFF('2099-99-99') + RULED('2099-99-99')));
    refused('…or of one still to come', /by a ruling not found/, asked(OFF('2099-12-01') + RULED('2099-12-01')));
    closes('one ruled off, by whom and why, holds nothing and is still counted', 3, asked(OFF() + RULED('2026-12-01'))); }
  fresh(); asked(LIST(MINE)); reports({ at, kind: 'close', id: MINE, why: 'its repro is clean' }); closes('one taken off once it is closed is nothing lost', 2, asked(LIST('none')));
  // a stage's command that asks for the reports itself (--meets) asks for the same ones
  reports({ ...open('aaaa0001', 'tools/component-contract'), impact: 'blocks' }); fresh();
  const meets = (lines) => { fs.writeFileSync(plan, PLAN(lines)); return spawnSync(process.execPath, [path.join(HERE, 'status.mjs'), '--meets', 'S1', '--projects', 'ghost'], { encoding: 'utf8', env: { ...env, TOOLKIT_EXIT_PLAN: plan, TOOLKIT_EXIT_STAGE: 'S0' } }).stdout; };
  { const bare = meets(''), none = meets(LIST('none')); ok('--meets under an exit waits for the listed ones alone, the others said', /1 report\(s\) open on the tools these legs run[^]*aaaa0001/.test(bare) && !/open on the tools these legs run/.test(none) && /1 open report\(s\) on the tools these legs run not on S0's list stay open[^]*aaaa0001/.test(none), bare + none); }
  ok('…and for one that is listed', /1 report\(s\) open on the tools these legs run[^]*aaaa0001/.test((fresh(), meets(LIST('aaaa0001'))))); }

// a number another's commit moved is set at that commit's door by the review, `<counter>: moved by <sha> — <why>`, and refuses nothing:
// held to facts alone, the sha's place on main, its time and its signature, and to the review's own "Its commits:" line
{ const { cells } = await import('../component-contract/coverage.mjs'), { COMPONENTS, A11Y_PAGES } = await import('./kb-facts.mjs');
  const S = '0000bbbb-1111', tree = path.join(tmp, 'idle'), plan = path.join(state, `toolkit-plan-${S}.md`), talk = path.join(tmp, 'talks', 'p', `${S}.jsonl`), other = 'd1d1d1d1d1';
  const on = (d) => `${d.length > 2 ? d : `2026-12-${d}`}T12:00:00+00:00`, g = (d, ...a) => { const r = spawnSync('git', ['-C', tree, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_DATE: on(d), GIT_COMMITTER_DATE: on(d) } }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
  const put = putIn(tree);
  const by = (d, who, what = 'work') => { g(d, 'add', '-A'); g(d, 'commit', '-q', '--allow-empty', '-m', `${what}${who ? `\n\nClaude-Session: https://claude.ai/code/session_${who}` : ''}`); return g(d, 'rev-parse', '--short', 'HEAD'); };
  const LIST = ['### 0 · Before', '', '- **A · Derived.** From the source.', '  - `A1` marks left: `tools/count.mjs --count`', '  - It is read. *Checked:* `tools/test-count.mjs` "of".', '', '### 1 · One', ''].join('\n');
  // each case its own tree: a first commit on the 1st, the stage before this one exited on the 5th, another session's commit that makes a number worse on the 10th
  const doc = path.join(tmp, 'doc'), judge = ({ then = () => {}, said = (sha) => `A1: moved by ${sha} — it came with the other's work\nIts commits: none`, more = '', exited = '2026-12-05T00:00:00Z', start = '0', now = '1', since = '2026-12-05', a = 'met — tools/test-count.mjs', ghost = false, count = null } = {}) => {
    fs.rmSync(tree, { recursive: true, force: true }); fs.rmSync(exits, { force: true }); fs.mkdirSync(tree);
    put('standards/toolkit-standard.md', LIST); put('tools/test-count.mjs', '// a case\n'); put('data/a', '0');
    // (the round trip's statements are another plan's; the smallest tree they read in)
    put('tools/component-contract/capabilities.json', '[]'); put('tools/component-contract/css-properties.json', '{"properties":["color"]}'); put(`${COMPONENTS}/switch.md`, '# Switch\n'); for (const f of Object.values(A11Y_PAGES)) put(f, '# A\n');
    put('tools/contract-editor/serve.mjs', ''); put('bin/check', ''); put('tools/component-contract/coverage.json', JSON.stringify({ mission: { plan: 'Another plan', goals: { 1: 'x' }, statements: { 1.1: { says: 'it arrives' } }, stages: {} }, scenarios: {}, waiting: Object.fromEntries([...cells(tree).keys()].map((k) => [k, ['1.1']])), waivers: [{ date: '2026-12-01', reason: 'later', cells: [...cells(tree).keys()] }] }));
    put('tools/count.mjs', count || `import fs from 'node:fs'; const r = process.argv[process.argv.indexOf('--root') + 1] + '/data'; console.log(JSON.stringify(fs.readdirSync(r).filter((x) => fs.readFileSync(r + '/' + x, 'utf8') !== 'skip').map((x) => ({ ...(x[0] === 'n' && { id: 'thing ' + x }), file: 'data/' + x, bad: Number(fs.readFileSync(r + '/' + x, 'utf8')) }))));\n`);
    g('01', 'init', '-q', '-b', 'main'); if (start !== '0') put('data/b', start); const early = by('01', 'theirs'); put('data/b', now); const moved = by('10', 'theirs'), own = then({ put, by, g });
    const at = g('10', 'rev-parse', '--short', 'HEAD');
    fs.mkdirSync(path.dirname(talk), { recursive: true }); fs.writeFileSync(talk, '{"bridgeSessionId":"cse_mine"}\n');
    reader(other, '2099-01-01T00:00:00Z', `sweep of S0 at ${at}: ${AREAS.join(', ')}`, AREAS.map((a) => `${a}: clean`));
    fs.writeFileSync(path.join(state, 'toolkit-stage-current.jsonl'), `${JSON.stringify({ plan, stage: 'S0', since, title: 'Plan', first: !exited })}\n`); if (exited) fs.writeFileSync(exits, `${JSON.stringify({ stage: 'S9', code: 0, at: exited, plan, title: 'Plan', command: 'true' })}\n`);
    if (ghost) fs.appendFileSync(exits, `${JSON.stringify({ stage: 'S8', code: 0, at: '2026-12-04T00:00:00Z', plan: path.join(state, 'toolkit-plan-ghost000.md'), title: 'Plan', command: 'true' })}\n`);
    fs.writeFileSync(plan, `${PLAN(`Reports of S0 (closed 2026-12-25): none\n${more}`)}# Log\n### Exit sweep of S0 at ${at} (2026-12-25)\n${AREAS.map((a) => `${a}: clean — read by agent ${other}: the whole diff of it`).join('\n')}\n### Principles review of S0 at ${at} (2026-12-25)\nA: ${a}\n${said ? said(moved, { early, own }) : ''}\n`);
    env.TOOLKIT_STATUS_WAIVERS_ROOT = tree; const r = exit(plan); env.TOOLKIT_STATUS_WAIVERS_ROOT = kit; return { ...r, moved }; };
  const LINE = (sha, its = 'none') => `A1: moved by ${sha} — it came with the other's work\nIts commits: ${its}`;
  const holds = (name, r, why = /./) => ok(name, r.status === 2 && /says met, and A1 is 1 of 2/.test(r.stderr) && /A1: newly bad: data\/b/.test(r.stderr) && why.test(r.stderr), r.all);
  const passes = (name, r, its = 'none') => ok(name, r.status === 0 && r.stdout.includes(`A1 is 1 of 2, said by the review to be moved by ${r.moved}, not checked, and not held against S0: it came with the other's work`) && /not held against S0: A1: newly bad: data\/b/.test(r.stdout) && new RegExp(`Its commits: ${its}`).test(r.stdout), r.all);
  // (report 4d56d03d: a counter whose item names a file that stands in for it says where its faults are in `at`, or `at: []` where they are in no one file)
  { const AT = (at) => `import fs from 'node:fs'; const r = process.argv[process.argv.indexOf('--root') + 1] + '/data'; console.log(JSON.stringify(fs.readdirSync(r).map((x) => ({ id: 'thing ' + x, file: 'tools/count.mjs', at: ${at}, bad: Number(fs.readFileSync(r + '/' + x, 'utf8')) }))));\n`;
    const mine = (count) => judge({ count, then: (t) => { t.put('data/c', '1'); return t.by('11', 'mine'); }, said: (sha, { own }) => LINE(sha, own) }), placed = mine(AT("['data/' + x + ':1 f']")), nowhere = mine(AT('[]'));
    ok('a new fault the stage\'s own commit made is held by the file its counter says it is in, not the one that stands in for it', placed.status === 2 && /- A1: newly bad: thing c: in data\/c, which a commit on its "Its commits" line changed, so it is S0's/.test(placed.stderr) && /not held against S0: A1: newly bad: thing b/.test(placed.stdout), placed.all);
    ok('…and one its counter places in no file is held, never let go on the review\'s word', nowhere.status === 2 && /- A1: newly bad: thing c: its counter places it in no one file, so whose it is cannot be told, so it is S0's/.test(nowhere.stderr) && /- A1: newly bad: thing b: its counter places/.test(nowhere.stderr), nowhere.all); }
  passes('a number another\'s commit moved is printed with that commit, and refuses nothing', judge());
  holds('with no such line it holds, as before', judge({ said: null }));
  holds('…and so it does where the review does not say which commits are the stage\'s', judge({ said: (sha) => LINE(sha).split('\n')[0] }), /excuses nothing: the review has no one line "Its commits: /);
  holds('…where the commit is signed by a session of the plan', judge({ then: (t) => t.by('11', 'mine'), said: (_, { own }) => LINE(own) }), /excuses nothing: [0-9a-f]+ is signed by a session of this plan/);
  holds('…where the review names it as the stage\'s own, whoever signed it', judge({ said: (sha) => LINE(sha, sha) }), /excuses nothing: [0-9a-f]+ is on its "Its commits" line/);
  holds('…where it is not on main', judge({ then: (t) => t.g('11', 'commit-tree', 'HEAD^{tree}', '-p', 'HEAD', '-m', 'aside').slice(0, 9), said: (_, { own }) => LINE(own) }), /excuses nothing: [0-9a-f]+ is not on main/);
  holds('…where main had it before the stage began', judge({ said: (_, { early }) => LINE(early) }), /excuses nothing: [0-9a-f]+ was on main before S0 began/);
  holds('…and where the line gives no reason', judge({ said: (sha) => `A1: moved by ${sha}\nIts commits: none` }), /excuses nothing: it is not "<counter>: moved by <sha> — <why/);
  holds('…where a session the plan was in has no transcript, said, never a crash', judge({ ghost: true, then: (t) => t.by('11', 'theirs'), said: (_, { own }) => LINE(own) }), /excuses nothing: no transcript of session ghost000/);
  holds('…where nobody signed it', judge({ then: (t) => t.by('11', ''), said: (_, { own }) => LINE(own) }), /excuses nothing: [0-9a-f]+ is signed by no session/);
  { const r = judge({ start: '1' }); ok('…where the number is no worse than when the stage began', r.status === 2 && /says met, and A1 is 1 of 2/.test(r.stderr) && /excuses nothing: A1 is no worse than when S0 began/.test(r.stderr), r.all); }
  { const id = 'd0e0d0e3', at = Date.now(), store = path.join(state, 'reports.jsonl'), kept = fs.existsSync(store) ? fs.readFileSync(store, 'utf8') : null;
    fs.writeFileSync(store, [{ at, kind: 'open', v: 2, id, tool: 't', where: 'w', repro: 'r', expected: 'e', actual: 'a', project: 'p', head: 'h' }, { at, kind: 'claim', id, session: 's' }, { at, kind: 'hold', id, session: 's', why: 'stage S1: built there', proven: 'a → b', plans: ['plan.md'] }].map((x) => `${JSON.stringify(x)}\n`).join(''));
    const open = { start: '1', then: (t) => { t.put('data/c', '1'); return t.by('11', 'theirs'); }, said: (_, { own }) => LINE(own) }, met = judge(open), not = judge({ ...open, a: `not met — report ${id}` }), bare = judge({ ...open, a: `not met — report ${id}`, said: null });
    ok('a number not at 0 when the stage began: "met" is refused for what was open then', met.status === 2 && /says met, and A1 is 2 of 3/.test(met.stderr) && !/excuses nothing/.test(met.stderr), met.all);
    ok('…"not met" by its held report passes, the new fault set at the other\'s door', not.status === 0 && /not held against S0: A1: newly bad: data\/c/.test(not.stdout), not.all);
    ok('…and with no such line the new fault holds it', bare.status === 2 && /- A1: newly bad: data\/c/.test(bare.stderr), bare.all);
    if (kept === null) fs.rmSync(store); else fs.writeFileSync(store, kept); }
  { const two = (its) => judge({ then: (t) => { t.put('data/c', '1'); return t.by('11', 'mine'); }, said: (sha, { own }) => LINE(sha, its(own)) }), r = two((own) => own), hid = two(() => 'none');
    ok('a new fault in a file the stage\'s own commit changed is held, whatever another moved', r.status === 2 && /- A1: newly bad: data\/c: in data\/c, which a commit on its "Its commits" line changed, so it is S0's/.test(r.stderr) && /not held against S0: A1: newly bad: data\/b/.test(r.stdout), r.all);
    { const n = judge({ then: (t) => { t.put('data/n', '1'); return t.by('11', 'mine'); }, said: (sha, { own }) => LINE(sha, own) }); ok('…and so is one with a name of its own, by the file it is in', n.status === 2 && /- A1: newly bad: thing n: in data\/n, which a commit/.test(n.stderr), n.all); }
    for (const [name, was, ...moves] of [['a new fault in a file the stage\'s own commit changed is held under the name a later commit gave it', 'c', 'r'], ['…and where git would quote its name', 'c', 'ñ'], ['…and where it had such a name from the start', 'ñ', 'é'],['…and renamed, then back', 'c', 'r', 'c']]) {
      const now = moves.at(-1), x = judge({ then: (t) => { t.put(`data/${was}`, '1'); const own = t.by('11', 'mine'); let at = was; for (const to of moves) { t.g('12', 'mv', `data/${at}`, `data/${to}`); t.by('12', 'theirs'); at = to; } return own; }, said: (sha, { own }) => LINE(sha, own) });
      ok(name, x.status === 2 && x.stderr.includes(`- A1: newly bad: data/${now}: in data/${now}, which a commit`), x.all); }
    { // (a git that cannot tell which files the stage's own commit changed refuses the exit, said, never lets a fault in them go)
      const bin = fs.mkdtempSync(path.join(tmp, 'git-')), real = spawnSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).stdout.trim(), was = env.PATH;
      fs.writeFileSync(path.join(bin, 'git'), `#!/bin/sh\ncase " $* " in *" log "*" --diff-filter=R "*) echo "fatal: no renames read" >&2; exit 128;; esac\nexec '${real}' "$@"\n`, { mode: 0o755 });
      env.PATH = `${bin}${path.delimiter}${was}`;
      const x = judge({ then: (t) => { t.put('data/c', '1'); return t.by('11', 'mine'); }, said: (sha, { own }) => LINE(sha, own) }); env.PATH = was;
      ok('…and a git that cannot tell the files the stage\'s own commit changed refuses, saying why in its own words', x.status === 2 && /the files its own commits changed cannot be told, so no fault in them can be let go: git log did not answer: fatal: no renames read/.test(x.stderr) && !/work after a read/.test(x.stderr), x.all); }
    ok('…and the review answers for a commit it leaves off that line', hid.status === 0, hid.all); }
  { const r = judge({ then: (t) => { for (const x of 'cdefgh') t.put(`data/${x}`, '1'); return t.by('11', 'theirs'); } }); ok('every new fault of a number is let go, past the five a land names', r.status === 0 && (r.stdout.match(/not held against S0: A1: newly bad/g) || []).length === 7, r.all); }
  for (const more of ['B · Same: not met', 'B is not met', '1.1: false']) { const r = judge({ said: (sha) => LINE(sha).replace('work\n', `work ${more}\n`) }); ok(`…nor one written another way: "${more}"`, r.status === 2 && /two answers on one line/.test(r.stderr), r.all); }
  { const r = judge({ then: (t) => { t.put('data/a', 'skip'); t.by('10', 'theirs'); } }); ok('an excused number that let an item go is still held for that', r.status === 2 && /A1: no longer counted, though data\/a is still here/.test(r.stderr) && /not held against S0: A1: newly bad/.test(r.stdout), r.all); }
  { const r = judge({ then: (t) => t.by('11', 'theirs'), said: (sha, { own }) => `A1: moved by ${own} — a second cause\n${LINE(sha)}` }); ok('two commits named for one number are both printed', r.status === 0 && (r.stdout.match(/A1 is 1 of 2, said by the review to be moved by/g) || []).length === 2, r.all); }
  { const r = judge({ said: (sha) => LINE(sha).replace("work\n", 'work B: not met — report d0e0d0e2\n') }); ok('a second answer on such a line is refused, never lost', r.status === 2 && /two answers on one line/.test(r.stderr), r.all); }
  // (no exit before it: from the plan's first commit in its own git)
  const late = { exited: '', more: 'Source: ~/x/plans/doc/plan.md\n' }; fs.mkdirSync(doc); fs.writeFileSync(path.join(doc, 'plan.md'), '# The plan\n');
  holds('…and where no exit came before and the plan is in no git', judge(late), /excuses nothing: when S0 began is not on record/);
  for (const a of [['init', '-q'], ['add', '-A'], ['-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-qm', 'one']]) spawnSync('git', ['-C', doc, ...a], { env: { ...process.env, GIT_AUTHOR_DATE: on('06'), GIT_COMMITTER_DATE: on('06') } });
  passes('…but one made after the plan\'s first commit is excused', judge(late));
  { const r = judge({ ...late, since: '2026-12-11', then: (t) => { t.put('data/c', '1'); return t.by('12', 'theirs'); } }); ok('…and not one the stage\'s start already held', r.status === 2 && /excuses nothing: [0-9a-f]+ was on main before S0 began/.test(r.stderr), r.all); } }

fs.rmSync(tmp, { recursive: true, force: true });
passed();
