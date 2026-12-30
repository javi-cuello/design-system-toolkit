#!/usr/bin/env node
// status.mjs on a made-up plan, state folder and projects root: the three tables from stored readings only, a measure
// with no stored source said "not measured", the change since the last run, and a stage's exit run and logged.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { putIn } from './fixtures/checks.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-status-')));
const state = path.join(tmp, 'state'), root = path.join(tmp, 'projects');
fs.mkdirSync(state); process.env.TOOLKIT_STATE_DIR = state; // (what is asked in this process writes there too, never in the real one)
const env = { ...process.env, TOOLKIT_STATE_DIR: state, TOOLKIT_PROJECTS_ROOT: root, TOOLKIT_REPORTS_FETCH: 'off', TOOLKIT_PLANS_DIR: tmp, TOOLKIT_LOCK_DIR: path.join(state, 'lock'), TOOLKIT_TRANSCRIPTS: path.join(tmp, 'talks') };
const AREAS = ['hacks', 'code', 'tests', 'docs', 'changelogs', 'commits', 'waivers'];
// (the agents a sweep names, as Claude Code keeps them)
const agentKept = (id, kind, began, asked, said = AREAS.map((a) => `${a}: clean`), refused = false) => { const at = path.join(tmp, 'talks', 'p', 's', 'subagents', `agent-${id}`); fs.mkdirSync(path.dirname(at), { recursive: true }); fs.writeFileSync(`${at}.jsonl`, `${JSON.stringify({ type: 'user', timestamp: began, message: { content: asked } })}\n${[said].flat(2).length ? [said].map((x) => `${JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 't', name: 'SubagentHandback', input: { message: [x].flat().join('\n') } }] } })}\n${JSON.stringify({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 't', is_error: refused, content: 'x' }] } })}\n`).join('') : ''}`); fs.writeFileSync(`${at}.meta.json`, JSON.stringify({ agentType: kind })); };
// (each was sent every sweep the test writes, save one sent another's work)
const sent = [], SENT = (stage, at) => { sent.push(`Exit sweep of ${stage} at ${at}, its areas ${AREAS.join(', ')}`); const asked = sent.join('\n');
  agentKept('a1b2c3d4e5', 'Explore', '2026-12-13T00:00:00Z', asked); agentKept('b1b2c3d4e5', 'general-purpose', '2099-01-01T00:00:00Z', asked); agentKept('c1b2c3d4e5', 'Explore', '2020-01-01T00:00:00Z', asked);
  agentKept('d1b2c3d4e5', 'Explore', '2099-01-01T00:00:00Z', 'a review of S0, its docs too'); agentKept('e1b2c3d4e5', 'Explore', '2099-01-01T00:00:00Z', `Exit sweep of ${stage} at ${at}: its code`); };
// a long wait for the measuring lock, so its line is read: a waiter (this test's pid, alive) since 15 minutes ago
fs.mkdirSync(path.join(state, 'lock'), { recursive: true });
fs.writeFileSync(path.join(state, 'lock', `want-${process.pid}.json`), JSON.stringify({ pid: process.pid, what: 'bin/land worktree-a-rather-long-branch-name-for-the-test', session: 'b3ff7920-0000-0000-0000-000000000000', at: Date.now() - 15 * 60000 }));
delete env.CLAUDE_CODE_SESSION_ID;
const line = (o) => JSON.stringify({ commit: 'c', definition: 1, mechanisms: [], ...o });
function project(label, lines) {
  const home = path.join(root, label, 'figma-design-system');
  fs.mkdirSync(path.join(home, 'round-trip'), { recursive: true });
  fs.writeFileSync(path.join(home, 'design-system-context.md'), '# context\n');
  fs.writeFileSync(path.join(home, 'round-trip', 'rounds.jsonl'), lines.map(line).join('\n') + '\n');
}
project('lib-a', [
  { date: '2026-12-01T10:00:00Z', leg: 'figma', same: 5, strictly: null, measured: 10, stale: 0, of: 10 },
  { date: '2026-12-02T10:00:00Z', leg: 'figma', same: 8, strictly: null, measured: 10, stale: 0, of: 10 },
  { date: '2026-12-01T10:00:00Z', leg: 'figma', same: 0, strictly: null, measured: 5, stale: 0, of: 5, set: 'held-out' },
  { date: '2026-12-02T10:00:00Z', leg: 'figma', same: 1, strictly: null, measured: 5, stale: 0, of: 5, set: 'held-out' },
  { date: '2026-12-02T10:00:00Z', leg: 'self', same: 4, strictly: 3, measured: 10, stale: 0, of: 10 },
  // a draw of two named components after the panel's round: not the library's reading
  { date: '2026-12-03T10:00:00Z', leg: 'figma', same: 2, strictly: null, measured: 2, stale: 0, of: 2, at: 'draw' },
]);
project('lib-c', [
  // inputs that could not be checked: unmeasured, whatever it counted
  { date: '2026-12-02T10:00:00Z', leg: 'figma', same: 9, strictly: null, measured: 10, stale: 0, of: 10, unchecked: ['tokens unreadable'] },
  { date: '2026-12-02T10:00:00Z', leg: 'self', same: 3, strictly: 2, measured: 10, stale: 0, of: 10, definition: 2 },
  // a later line under an older definition (an old checkout's run) is not compared with the newer one
  { date: '2026-12-03T10:00:00Z', leg: 'self', same: 9, strictly: 9, measured: 10, stale: 0, of: 10, definition: 1 },
]);
project('app-b', [
  { date: '2026-11-30T10:00:00Z', leg: 'figma', same: 6, strictly: null, measured: 10, stale: 0, of: 10 },
  { date: '2026-12-03T10:00:00Z', leg: 'self', same: 0, strictly: 0, measured: 0, stale: 7, of: 7 },
]);
fs.mkdirSync(path.join(root, 'no-readings', 'figma-design-system'), { recursive: true });
fs.writeFileSync(path.join(root, 'no-readings', 'figma-design-system', 'design-system-context.md'), '# context\n');

const plan = path.join(tmp, 'plan.md');
fs.writeFileSync(plan, `# Plan
## Stages
| Stage | Goal | Measure (from a general source) | Exit | Today |
|---|---|---|---|---|
| S0 base | a | coverage cells / cells | \`true\` | x |
| S1 Figma leg | b | eval figma line | \`exit 3\` | y |
| S2 self + second legs strict | c | eval --self | prose only | z |
| S2b browser leg | d | eval --browser | none | w |

## Current stage: S0
Reports of S0 (closed 2026-12-25): none
Reports of S1 (closed 2026-12-25): none
Reports of S2 (closed 2026-12-25): none
Fronts, at most two.
- F0 enforcement: the tables and the gates.
- F1 coverage.mjs + guard.
- Not a front.
## Next
- F9 of another stage.
`);
const run = (...a) => spawnSync(process.execPath, [path.join(HERE, 'status.mjs'), '--plan', plan, ...a], { encoding: 'utf8', env });
let n = 0; const ok = (name, cond, more = '') => { n++; assert.ok(cond, `${name}${more ? `\n${more}` : ''}`); };

const first = run();
ok('it prints, exit 0', first.status === 0, first.stderr + first.stdout);
const out = first.stdout, rows = out.split('\n');
ok('a long wait for the measuring lock is said', /measuring lock: .* has waited 1[45] min/s.test(out.replace(/\n  /g, ' ')), out);
ok('every line is under 80 columns', rows.every((l) => [...l].length < 80), rows.filter((l) => [...l].length >= 80).join('\n'));
ok('box borders, a rule between rows', /┌─/.test(out) && /├─/.test(out) && /└─/.test(out));
const row = (id) => rows.find((l) => new RegExp(`^│ ${id} `).test(l)) || '';
ok('every stage of the plan is a row of Table 0', ['S0', 'S1', 'S2', 'S2b'].every((s) => row(s)), out);
ok('a measure with no stored source says so, and what it would measure', /not measured/.test(row('S0')) && /coverage cells/.test(row('S0')) && !/\d+%/.test(row('S0')), row('S0'));
ok('S1: its lowest leg × set, as --meets judges each (lib-a\'s held-out 1/5 under its panel 8/10 and app-b\'s 6/10)', /██░+ +20%/.test(row('S1')) && /lib-a held-out figma lowest/.test(row('S1')) && /2026-11-30/.test(row('S1')), row('S1'));
ok('S2: a stale leg counts as not read, an older definition left out (lib-c\'s self 2/10 the lower of two read)', /20%/.test(row('S2')) && /lib-c self lowest, 2 read/.test(row('S2')), row('S2'));
ok('no reading at all: not measured', /not measured/.test(row('S2b')), row('S2b'));
ok('the move is from each leg\'s previous reading in the ledger, shown on the first run: lib-a\'s held-out 0/5 → 1/5', /│ ▲20 │/.test(row('S1')), row('S1'));
ok('a stage whose legs have one reading each shows "–", never a 0 that reads as held', /^│ S2 +│ [^│]+│ – +│/.test(row('S2')), row('S2'));
ok('Table 1: the current stage\'s fronts only', /F0/.test(out) && /F1/.test(out) && !/F9/.test(out) && !/Not a front/.test(out));
const t2 = (p) => rows.find((l) => l.startsWith(`│ ${p} `)) || '';
ok('Table 2: a project per stored ledger, none for a project without', t2('lib-a') && t2('app-b') && !t2('no-readings'));
ok('Table 2: a leg read is its stage\'s count/of (self: S2\'s, strictly where no tier is recorded, never same), one never read "–"', /│ 8\/10 +│ 3\/10 +│ – +│ – +│ 55% +│/.test(t2('lib-a')), t2('lib-a'));
ok('Table 2: an unchecked leg reads unmeasured; the newest definition counts', /│ unmeasured +│ 2\/10 +│/.test(t2('lib-c')), t2('lib-c'));
ok('Table 2: a stale leg reads unmeasured, never its old number, and its stale count shows', /6\/10 +│ unmeasured/.test(t2('app-b')) && /│ +7 +│$/.test(t2('app-b')), t2('app-b'));

// a rerun with nothing measured between shows the same move, never 0 (S2, 2026-12-18: every rerun read 0)
ok('a rerun with no new reading shows the same move', (run().stdout.split('\n').find((l) => /^│ S1 /.test(l)) || '').includes('▲20'));
// a new reading moves the measure from the legs' readings before theirs: app-b's Figma 6 → 1 the new lowest (10%), from 0%
fs.appendFileSync(path.join(root, 'app-b', 'figma-design-system', 'round-trip', 'rounds.jsonl'), line({ date: '2026-12-04T10:00:00Z', leg: 'figma', same: 1, strictly: null, measured: 10, stale: 0, of: 10 }) + '\n');
const second = run().stdout.split('\n').find((l) => /^│ S1 /.test(l)) || '';
ok('a new reading: the move from each leg\'s previous one, in points (0% → 10%, app-b now the lowest)', / 10% │ ▲10 │ app-b figma lowest/.test(second), second);
ok('nothing is kept between runs: the ledger holds what moved', !fs.existsSync(path.join(state, 'toolkit-status-last.json')));

// a plan whose stages share the round trip's ids but measure something else takes none of its numbers (report 36302472)
const plan3 = path.join(tmp, 'plan3.md');
fs.writeFileSync(plan3, fs.readFileSync(plan, 'utf8').replace('eval figma line', 'screens drawn from the library').replace('eval --self', 'pages shipped'));
const third = spawnSync(process.execPath, [path.join(HERE, 'status.mjs'), '--plan', plan3], { encoding: 'utf8', env }).stdout.split('\n');
const r3 = (id) => third.find((l) => new RegExp(`^│ ${id} `).test(l)) || '';
ok('a stage whose Measure cell does not name eval takes no ledger number, whatever its id', /not measured/.test(r3('S1')) && /not measured/.test(r3('S2')) && !/\d+%/.test(r3('S1') + r3('S2')), r3('S1') + '\n' + r3('S2'));

// the order (§D 28): an older plan's table warns; a table that orders its stages shows rank, blocked-by and unblocks
ok('an old plan warns: no order columns, its order not checked', out.includes('warning: no Needs, Unblocks, Impact, Size columns: order not checked'), out);
const plan4 = path.join(tmp, 'plan4.md');
fs.writeFileSync(plan4, `# Plan
## Stages
| Stage | Goal | Measure | Exit | Needs | Unblocks | Impact | Size |
|---|---|---|---|---|---|---|---|
| S1 Figma leg | b | eval figma line | \`true\` | – | session other | stage | 3 |
| S2 self | c | pages | \`true\` | S1 | – | aim | 5 |
| S3 later | d | pages | \`true\` | S2; person: the go | – | aim | 1 |
| S4 free | e | pages | \`true\` | – | – | aim | 1 |

## Current stage: S1
`);
const fourth = spawnSync(process.execPath, [path.join(HERE, 'status.mjs'), '--plan', plan4], { encoding: 'utf8', env }).stdout;
const r4 = (id) => fourth.split('\n').find((l) => new RegExp(`^│ ${id} `).test(l)) || '';
ok('an ordered table: rank, blocked-by and unblocks columns, under 80 columns', /│ Stage │ Rank │ Bar \+ % +│ ▲▼ +│ Measure +│ Blocked by +│ Unblocks/.test(fourth) && fourth.split('\n').every((l) => [...l].length < 80), fourth);
ok('rank 1 for the stage that unblocks most, its dependents and outside entries counted', /^│ S1 +│ 1 +│ █/.test(r4('S1')) && /│ 3: S2, S3,? ?[s…]/.test(r4('S1')) && /█+░* +\d+%/.test(r4('S1')), r4('S1'));
ok('a blocked stage is skipped, never ranked, and says by what', /^│ S2 +│ – +│/.test(r4('S2')) && /│ S1 /.test(r4('S2')) && /^│ S3 +│ – +│/.test(r4('S3')) && /S2, pers/.test(r4('S3')), r4('S2') + '\n' + r4('S3'));
ok('the rest rank after, by impact for size', /^│ S4 +│ 2 +│/.test(r4('S4')) && /top unblocked: S1/.test(fourth) && !/warning:/.test(fourth), r4('S4'));

// the order's gaps and warnings under Table 0 stay under 80 columns
const plan5 = path.join(tmp, 'plan5.md');
fs.writeFileSync(plan5, fs.readFileSync(plan4, 'utf8').replace('| S2; person: the go |', '| S2, S9 |').replace('| S1 | – | aim | 5 |', '| S1 | – | huge | 7 |'));
const fifth = spawnSync(process.execPath, [path.join(HERE, 'status.mjs'), '--plan', plan5], { encoding: 'utf8', env }).stdout;
ok('the order gap lines under Table 0 stay under 80 columns', /^order: /m.test(fifth) && fifth.split('\n').every((l) => [...l].length < 80), fifth);
// the table holds its edges whatever the text: padded by what is shown, and a bar past 100 is clamped
const { render, bar } = await import('./status.mjs');
const wide = render(['a', 'b'], [['𝔸𝔸𝔸', 'x'], ['y', 'z']]).split('\n');
ok('every line of a table is one length, an astral character counted once', new Set(wide.map((l) => [...l].length)).size === 1, wide.join('\n'));
ok('a bar past 100% is clamped, never thrown', (() => { try { return /██████████ 100%/.test(bar(130)) && /░░░░░░░░░░   0%/.test(bar(-5)); } catch { return false; } })());

// a stage's exit: run from the plan's Exit cell, its code logged
const exits = path.join(state, 'toolkit-stage-exits.jsonl');
const exitsIn = () => (fs.existsSync(exits) ? fs.readFileSync(exits, 'utf8').split('\n').filter(Boolean).filter((l) => !JSON.parse(l).kind) : []); // (the log keeps each stage's list of reports too)
ok('an exit without the sweep\'s counts is refused, nothing logged', (() => { const r = run('--exit', 'S0'); return r.status === 2 && /--sweep/.test(r.stderr) && !exitsIn().length; })());
// the list a plan leaves for later (<plans>/<plan>/later.md) refuses only the exit of the plan that owns it, whose Source
// line names the plan's folder: from its stored reading (later-readings.tsv, the last reading), when an item is past its
// count and not put off, when a signal went unread, when there is none, or when it predates what it reads (the toolkit's
// HEAD, the last commit to later.md: in a real repo, a later commit to another file of the plan folder does not stale it,
// one to later.md does); a fresh clean one passes, and a plan that does not own the list is not refused for it. Nothing
// is run to read the list (report dc622bcf): a later.py there that would write a marker never does
{ const wow = path.join(tmp, 'wow'), marker = path.join(tmp, 'later-ran'), kept = fs.existsSync(exits) ? fs.readFileSync(exits, 'utf8') : null;
  fs.mkdirSync(wow, { recursive: true }); fs.writeFileSync(path.join(wow, 'later.md'), '# Later\n');
  const later = new Date(Date.now() + 180000), commit = (file, text, at = later, dir = wow) => { fs.writeFileSync(path.join(dir, file), text); const g = (...a) => spawnSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...a], { encoding: 'utf8', env: { ...env, GIT_AUTHOR_DATE: at.toISOString(), GIT_COMMITTER_DATE: at.toISOString() } }); g('add', file); return g('commit', '-qm', file).status; };
  spawnSync('git', ['init', '-q', wow]); commit('later.md', '# Later\n', new Date('2026-01-01T00:00:00Z'));
  // (the toolkit here is a repo of one file: what comes after the list, its own numbers among it, is not this case's)
  const small = path.join(tmp, 'small'); fs.mkdirSync(small); spawnSync('git', ['init', '-q', small]); commit('a', 'a', new Date('2026-01-02T00:00:00Z'), small);
  fs.writeFileSync(path.join(wow, 'later.py'), `open(${JSON.stringify(marker)}, 'a').write('ran\\n')\n`);
  spawnSync('python3', ['-I', path.join(wow, 'later.py')]); ok('the plant marks when run', fs.existsSync(marker)); fs.rmSync(marker, { force: true });
  const owner = path.join(tmp, 'plan-owner.md'); fs.writeFileSync(owner, fs.readFileSync(plan, 'utf8').replace('# Plan\n', '# Plan\nSource: ~/Projects/toolkit-state/plans/wow/plan.md\n')); // machine-path: a plan's text, read by nothing outside the case
  const now = new Date().toLocaleString('sv').slice(0, 16).replace(' ', 'T');
  const stored = (n, when = now) => fs.writeFileSync(path.join(wow, 'later-readings.tsv'), `item\twhen\tlast milestone Done\tnumber\tseconds\tby\tsha\nL2\t${when}\tW0.6\t5\t0.1\thand\t\nreading\t${when}\tW0.6\t${n}\t0.2\thand\t\n`);
  const exit = (p) => spawnSync(process.execPath, [path.join(HERE, 'status.mjs'), '--plan', p, '--exit', 'S0', '--sweep', 'none found'], { encoding: 'utf8', env: { ...env, TOOLKIT_STATUS_WAIVERS_ROOT: small } });
  const refused = (r) => /later\.md (has|was)/.test(r.stderr);
  stored(1); const past = exit(owner);
  ok('the owning plan\'s exit is refused on an item past its count, its reading printed, nothing logged', past.status === 2 && /plans\/wow\/later\.md has 1 item\(s\) past its count/.test(past.stderr) && /the list plans\/wow leaves for later, as read [^\n]+:\n {2}L2 {4}5/.test(past.stdout) && !exitsIn().length, past.stdout + past.stderr);
  const other = exit(plan);
  ok('a plan that does not own the list is not refused for it', !refused(other) && !/plans\/wow leaves for later/.test(other.stdout), other.stdout + other.stderr);
  fs.rmSync(path.join(wow, 'later-readings.tsv')); const missing = exit(owner);
  ok('the owning plan\'s exit is refused with no stored reading', missing.status === 2 && /plans\/wow\/later\.md has no stored reading/.test(missing.stderr) && !exitsIn().length, missing.stdout + missing.stderr);
  stored(0, '2020-01-01T00:00'); const stale = exit(owner);
  ok('the owning plan\'s exit is refused on a clean reading older than the toolkit\'s HEAD', stale.status === 2 && /was last read at 2020-01-01T00:00, before the last change it reads/.test(stale.stderr) && !exitsIn().length, stale.stdout + stale.stderr);
  fs.writeFileSync(path.join(wow, 'later-readings.tsv'), `item\twhen\tlast milestone Done\tnumber\tseconds\tby\tsha\nL6\t${now}\tW0.6\tnot read: no count\t0.1\thand\t\nreading\t${now}\tW0.6\tnot read: L6\t0.2\thand\t\n`); const unread = exit(owner);
  ok('the owning plan\'s exit is refused on a reading with a signal unread', unread.status === 2 && /plans\/wow\/later\.md was last read with a signal unread \(not read: L6\)/.test(unread.stderr) && !exitsIn().length, unread.stdout + unread.stderr);
  stored(0); const fresh = exit(owner);
  ok('a fresh clean reading passes the owning plan\'s exit', !refused(fresh) && /0 past its count and not put off/.test(fresh.stdout), fresh.stdout + fresh.stderr);
  // (in a real repo: commits dated after the reading's minute, as a reading stored or a state sync would be; what a passing
  // exit logged is set back first, so each is asked afresh)
  const back = () => (kept === null ? fs.rmSync(exits, { force: true }) : fs.writeFileSync(exits, kept)); back();
  const kept0 = commit('later-readings.tsv', fs.readFileSync(path.join(wow, 'later-readings.tsv'), 'utf8')), byOther = exit(owner);
  ok('a commit to another file of the plan folder after the reading does not stale it', kept0 === 0 && !refused(byOther), byOther.stdout + byOther.stderr);
  back();
  const kept1 = commit('later.md', '# Later\n\nL7\n'), bySignal = exit(owner);
  ok('a commit to later.md after the reading stales it', kept1 === 0 && bySignal.status === 2 && /before the last change it reads/.test(bySignal.stderr) && !exitsIn().length, bySignal.stdout + bySignal.stderr);
  // (whose list it is: a Source line in bold or in a list, or the plan file's own place in that folder)
  stored(1); const inside = path.join(wow, 'plan.md'), held = (r) => r.status === 2 && /plans\/wow\/later\.md has 1 item/.test(r.stderr), body = fs.readFileSync(owner, 'utf8');
  for (const at of ['**Source:** ', '- Source: ', '**Source**: ']) { fs.writeFileSync(owner, body.replace('Source: ', at)); const r = exit(owner); ok(`a plan whose Source line is written "${at.trim()}" owns its list`, held(r), r.stdout + r.stderr); back(); }
  fs.writeFileSync(owner, body.replace('plans/wow/plan.md', 'plans/wow')); { const r = exit(owner); ok('…and one that names the folder alone, no slash after it', held(r), r.stdout + r.stderr); } back();
  fs.copyFileSync(plan, inside); { const r = exit(inside); ok('a plan file in the plan\'s own folder owns its list', held(r), r.stdout + r.stderr); } back(); fs.rmSync(inside);
  fs.writeFileSync(owner, body.replace(/Source: .*\n/, '') + '\n# Log\n- Source: ~/x/plans/wow/plan.md\n'); { const r = exit(owner); ok('…never one its log alone names', !refused(r), r.stdout + r.stderr); } back(); fs.writeFileSync(owner, body);
  // (a list git cannot date is not known to be older than its reading)
  stored(0, new Date(Date.now() + 600000).toLocaleString('sv').slice(0, 16).replace(' ', 'T')); { const r = exit(owner); ok('a clean reading after the last commit to later.md passes', !refused(r), r.stdout + r.stderr); } back();
  fs.appendFileSync(path.join(wow, 'later.md'), 'L8\n'); { const r = exit(owner), o = exit(plan); ok('a later.md changed and not committed refuses its owner\'s exit, and no other plan\'s', r.status === 2 && /later\.md is not saved in git as it stands/.test(r.stderr) && !refused(o), r.stdout + r.stderr + o.stderr); } back();
  fs.rmSync(path.join(wow, '.git'), { recursive: true }); { const r = exit(owner); ok('…and so does one in no repo, with git\'s own word', r.status === 2 && /later\.md cannot be read by git \(.+\)/.test(r.stderr), r.stdout + r.stderr); } back();
  ok('nothing is run to read a list left for later', !fs.existsSync(marker));
  fs.rmSync(wow, { recursive: true }); fs.rmSync(owner);
  back(); } // (what a passing exit logged, if anything, is not this case's)
// a stage's work is reviewed against the principles before it exits (§D 0): a small tree with a list of its own
const kit = path.join(tmp, 'kit'), DAY = (d) => `${d}T12:00:00+00:00`;
env.TOOLKIT_STATUS_WAIVERS_ROOT = kit; delete env.CLAUDE_CODE_BRIDGE_SESSION_ID;
const inKit = putIn(kit);
const git = (a, on) => { const r = spawnSync('git', ['-C', kit, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { encoding: 'utf8', env: { ...process.env, ...(on && { GIT_COMMITTER_DATE: DAY(on), GIT_AUTHOR_DATE: DAY(on) }) } }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
const commit = (what, on, by = 'one') => { git(['add', '.']); git(['commit', '-q', '--allow-empty', '-m', `${what}\n\nClaude-Session: https://claude.ai/code/session_${by}`], on); return git(['rev-parse', '--short', 'HEAD']); };
const LISTED = (...more) => ['### 0 · Before', '', '- **A · Derived.** From the source.', '  - `A1` marks left: `tools/count.mjs --count`', '- **B · Same.** Twice.', '  - It reads twice. *Checked:* `tools/test-count.mjs` "of".', ...more, '', '### 1 · One', ''].join('\n');
inKit('standards/toolkit-standard.md', LISTED());
inKit('tools/count.mjs', `import fs from 'node:fs'; const r = process.argv[process.argv.indexOf('--root') + 1] + '/data'; if (process.argv.includes('--count')) console.log(JSON.stringify(fs.readdirSync(r).map((x) => ({ file: 'data/' + x, bad: Number(fs.readFileSync(r + '/' + x, 'utf8')) }))));\n`);
inKit('data/a', '0'); inKit('tools/test-count.mjs', '// a case\n');
// the round trip's statements, over the smallest tree coverage.mjs reads: 1.1 has a tested row, 1.2 only waived rows
const { cells } = await import('../component-contract/coverage.mjs'), { COMPONENTS, A11Y_PAGES } = await import('./kb-facts.mjs'), ROW = 'editor:save-official';
inKit('tools/component-contract/capabilities.json', '[]'); inKit('tools/component-contract/css-properties.json', '{"properties":["color"]}'); inKit(`${COMPONENTS}/switch.md`, '# Switch\n');
for (const f of Object.values(A11Y_PAGES)) inKit(f, '# A\n');
inKit('tools/contract-editor/serve.mjs', "if (action === 'save-official') {}\n"); inKit('tools/x/test-s.mjs', "ok('a draft is saved');\n  // covers probe: color\n");
inKit('bin/check', 'tools/x/test-s.mjs    -\n');
const missionIs = (stages, of = 'Plan') => { const waits = [...cells(kit).keys()].filter((k) => k !== ROW && k !== 'probe:color');
  inKit('tools/component-contract/coverage.json', JSON.stringify({ mission: { plan: of, goals: { 1: 'x' }, statements: { 1.1: { says: 'it arrives', agent: 'from each start', someoneElse: 'picks a change', principles: ['A', 'B'] }, 1.2: { says: 'it is undone' } }, stages },
    scenarios: { [ROW]: { rule: 'toolkit-standard §D 0', test: 'tools/x/test-s.mjs "a draft is saved"', measure: 'node tools/count.mjs --count', enforcer: 'check:suite tools/x/test-s.mjs', statements: ['1.1'] } },
    waiting: Object.fromEntries(waits.map((k) => [k, ['1.2']])), waivers: [{ date: '2026-12-01', reason: 'later', cells: waits }] })); };
missionIs({ S2: ['1.1', '1.2'] });
git(['init', '-q']); commit('before the stage', '2026-12-01'); const landed = commit('the stage', '2026-12-10');
const base0 = `${fs.readFileSync(plan, 'utf8')}Signed: 0000aaaa one: made up here, no transcript of it\n`; // (whose work it is)
const SWEPT = (stage, at, lines = AREAS.map((a) => `${a}: clean — read by agent a1b2c3d4e5: the whole diff, two finds fixed before`), on = '2026-12-10') => { SENT(stage, at); return `### Exit sweep of ${stage} at ${at} (${on})\n${lines.join('\n')}\n`; };
const REVIEW = (stage, at, lines, on = '2026-12-10') => `${SWEPT(stage, at, undefined, on)}### Principles review of ${stage} at ${at} (${on})\n${lines.join('\n')}\n`;
const A = 'A: met — A1 is no worse, tools/count.mjs:1', B = 'B · Same: met — `tools/test-count.mjs` "of"';
fs.writeFileSync(path.join(state, 'toolkit-stage-current.jsonl'), JSON.stringify({ plan, stage: 'S0', since: '2026-12-05', first: true }) + '\n');
const reviewed = (...blocks) => fs.writeFileSync(plan, `${base0}# Log\n${blocks.join('')}`);
const refusedExit = (name, re, stage = 'S0', not = null) => { const r = run('--exit', stage, '--sweep', 'none found'); ok(name, r.status === 2 && re.test(r.stderr) && !(not && not.test(r.stderr)) && !exitsIn().length, r.stdout + r.stderr); return r; };
// (the person, 2026-12-23: a phase closed on fewer criteria than it named)
{ const kept = path.join(kit, 'tools/component-contract/phases.json');
  const exitOf = (record) => { fs.mkdirSync(path.dirname(kept), { recursive: true }); fs.writeFileSync(kept, JSON.stringify(record)); const r = run('--exit', 'S0', '--sweep', 'none found'); fs.rmSync(kept); return r; };
  const blind = exitOf({ S0: { criteria: [{ id: 'bytes', read: null, step: 'built first' }] } }), none = exitOf({ S1: { criteria: [] } }), other = exitOf({ S9: { criteria: [] } });
  ok('an exit is refused while a criterion of its record has no command, or it has no record; nothing logged', blind.status === 2 && /bytes: no command reads it/.test(blind.stderr) && none.status === 2 && /no record of its criteria/.test(none.stderr) && !exitsIn().length, blind.stderr + none.stderr);
  // (cc7db4ed: one plan's record of its stages refused every other plan's exit)
  ok('a plan with no stage in the record is not refused for having none', !/no record of its criteria/.test(other.stderr), other.stderr); }
{ const r = refusedExit('no review: refused, nothing logged, and the block to write said once, whole', new RegExp(`holds no review of S0's work[^]*### Principles review of S0 at ${landed}[0-9a-f]* \\(\\d{4}-\\d\\d-\\d\\d\\)\\nA: …\\nB: …\\n\\(where a commit that is not S0's moved a number\\) <counter>: moved by <sha on main> — <why it is not S0's>\\n\\(and with it\\) Its commits: <every commit on main that holds work of S0, whoever signed it, or none>\\n$`));
  ok('…once', r.stderr.split('### Principles review').length === 2 && r.stderr.split('<letter>: met').length === 2, r.stderr);
  ok('each principle\'s number at the stage\'s start and now, one with none said so', /A · Derived: A1 0 → 0\n {2}B · Same: no number/.test(r.stdout), r.stdout); }
// (the person, 2026-12-24: "all needs to be rechecked for loose ends and hacks before exiting a phase")
{ const bare = (at = landed) => REVIEW('S0', at, [A, B]).replace(/^[^]*?(?=### Principles)/, ''), clean = AREAS.map((a) => `${a}: clean — read by agent a1b2c3d4e5: the whole diff, two finds fixed before`);
  const swap = (i, l) => clean.map((x, k) => (k === i ? l : x)).filter((x) => x !== null), sweep = (name, re, lines, at) => { reviewed(bare(), SWEPT('S0', at || landed, lines)); return refusedExit(name, re); };
  reviewed(bare()); refusedExit('no exit sweep: refused, and the block to write said whole', new RegExp(`holds no sweep of S0's work for hacks and loose ends[^]*### Exit sweep of S0 at ${landed}[0-9a-f]* \\(\\d{4}-\\d\\d-\\d\\d\\)\\nhacks: clean — read by agent <id>[^]*\\nwaivers: clean`));
  sweep('a sweep that skips an area names it', /\n {2}- waivers: no line/, swap(6, null));
  sweep('…the hunt for hacks over the whole diff among them', /\n {2}- hacks: no line/, swap(0, null));
  sweep('an area with finds left names its reader too', /"code: 3 left[^]*names no reader/, swap(1, 'code: 3 left — read by a fresh agent: the whole diff'));
  sweep('…and is written as one', /"code: left[^]*not written "<area>: clean — read by/, swap(1, 'code: left — read by agent a1b2c3d4e5: the whole diff'));
  sweep('an area with no reader named', /"docs: clean — read by nobody[^]*names no reader/, swap(3, 'docs: clean — read by nobody: the whole diff of it'));
  sweep('…or whose line does not say what was read', /"docs: clean — read by agent a1b2c3d4e5: ok": does not say what was read/, swap(3, 'docs: clean — read by agent a1b2c3d4e5: ok'));
  sweep('…or a word for one', /names no reader/, swap(3, 'docs: clean — read by the author: the whole diff of it'));
  sweep('…or that repeats the form', /does not say what was read/, swap(3, 'docs: clean — read by agent a1b2c3d4e5: what was read, file by file or commit by commit'));
  sweep('…or an agent nobody ran', /agent aaaaaaaa has no transcript/, swap(3, 'docs: clean — read by agent aaaaaaaa: the whole diff of it'));
  sweep('…or one that can write', /agent b1b2c3d4e5 is a general-purpose agent/, swap(3, 'docs: clean — read by agent b1b2c3d4e5: the whole diff of it'));
  sweep('…or one that began before the commit', /agent c1b2c3d4e5 began 2020[^,]*, before the commit/, swap(3, 'docs: clean — read by agent c1b2c3d4e5: the whole diff of it'));
  sweep('…or one whose task was another', /agent d1b2c3d4e5 was not sent this sweep/, swap(3, 'docs: clean — read by agent d1b2c3d4e5: the whole diff of it'));
  sweep('…or was sent another area of it', /agent e1b2c3d4e5 was not asked to read docs/, swap(3, 'docs: clean — read by agent e1b2c3d4e5: the whole diff of it'));
  // (2026-12-25: the plan said "clean" of an area whose reader had reported five faults, and the exit took the plan's word)
  const told = (id, said, refused) => { agentKept(id, 'Explore', '2099-01-01T00:00:00Z', `sweep of S0 at ${landed}: ${AREAS.join(', ')}`, said, refused); return swap(3, `docs: clean — read by agent ${id}: the whole diff of it`); };
  sweep('…or one whose own report found faults there', /agent f1b2c3d4e5 did not find docs clean: it reported "docs: 5 left, README\.md:3"/, told('f1b2c3d4e5', ['code: clean', 'docs: 5 left, README.md:3']));
  sweep('…or that calls it cleanish', /did not find docs clean/, told('f1b2c3d4e5', ['docs: clean-ish, two left']));
  sweep('…or calls it clean and names a find after it', /did not find docs clean/, told('f1b2c3d4e5', ['docs: clean, but 5 left']));
  sweep('…or sets the find in bold under it', /did not find docs clean: it reported "docs: 5 left"/, told('f1b2c3d4e5', ['docs: clean', '**docs:** 5 left']));
  sweep('…or says nothing of it', /agent f1b2c3d4e5 reported nothing of docs/, told('f1b2c3d4e5', ['Ready, all good']));
  sweep('…or whose report was refused', /reported nothing of docs/, told('f1b2c3d4e5', ['docs: clean'], true));
  sweep('…or never came', /reported nothing of docs/, told('f1b2c3d4e5', []));
  sweep('an area answered twice, the second a doubt', /"code: one hack left[^]*a second answer for code, beside line/, [...clean, 'code: one hack left']);
  sweep('…or twice clean', /a second answer for code, beside line/, [...clean, clean[1]]);
  sweep('an area the sweep has not', /colours is no area of a sweep/, [...clean, 'colours: clean — read by agent a1b2c3d4e5: the whole diff']);
  sweep('an area struck out, or indented as code', /not plain text[^]*indented as code/, swap(0, `~~${clean[0]}~~\n    ${clean[1]}`));
  sweep('a find under the last line, as a heading', /"### code: 3 hacks left": not written/, [...clean, '### code: 3 hacks left']);
  sweep('…or under a heading of its own', /"code: 3 hacks left": an answer in no sweep/, [...clean, '### Notes', 'it went well', '### More', 'code: 3 hacks left']);
  reviewed(bare(), SWEPT('S0', landed, swap(1, 'code: 3 hacks left')), SWEPT('S0', landed)); refusedExit('two sweeps of one stage: neither hides the other', /a second sweep of S0, beside line/);
  { const text = `${base0}# Log\n${bare()}${SWEPT('S0', landed)}`.replace(/\n/g, '\r\n'); fs.writeFileSync(plan, text); const r = run('--exit', 'S0', '--sweep', 'none found'); ok('a plan with CRLF line ends holds its sweep and its review', !/holds no (?:sweep|review)/.test(r.stderr), r.stderr); if (exitsIn().length > 0) fs.rmSync(exits); }
  sweep('a sweep of a commit that is no history here', /its sweep is of abcdef1, which is no commit/, clean, 'abcdef1');
  reviewed(bare(), SWEPT('S1', landed)); refusedExit('a sweep of another stage is none of this one\'s', /holds no sweep of S0's work/); }
reviewed(REVIEW('S1', landed, [A, B]));
refusedExit('a review of another stage is none of this one\'s', /holds no review of S0's work/);
reviewed(REVIEW('S0', landed, [A]));
refusedExit('a letter not answered is named, and one that is stands', /answers 1 of the 2 principles\n +B · Same: no answer/, 'S0', /A · Derived/);
reviewed(REVIEW('S0', landed, ['A: met — tools/gone.mjs:4', B]));
refusedExit('an answer citing a file that is not there', /A · Derived: cites tools\/gone\.mjs:4, which does not exist/);
reviewed(REVIEW('S0', landed, ['A: met — tools/count.mjs:1', B]));
refusedExit('a met citing a line the stage never touched proves nothing', /A · Derived: cites tools\/count\.mjs:1, which the reviewed diff did not touch/);
inKit('data/a', '3');
reviewed(REVIEW('S0', landed, [A, B]));
refusedExit('a met on a counter that holds a bad item is refused, with the number and the way out', /A · Derived: says met, and A1 is 1 of 1: "A: not met — report <id>"/);
git(['checkout', '-q', '.']);
inKit('standards/toolkit-standard.md', LISTED('- **C · New.** One more.', '  - It is asked. *Checked:* `tools/count.mjs` "of".'));
reviewed(REVIEW('S0', landed, [A, B]));
refusedExit('a principle added to the list is asked with no code changed', /C · New: no answer/);
git(['checkout', '-q', '.']);
// not met: a report, open and held for a stage still to run
{ const store = path.join(state, 'reports.jsonl'), at = Date.now(), id = 'd0e0d0e0', put = (...e) => fs.writeFileSync(store, [{ at, kind: 'open', v: 2, id, tool: 't', where: 'w', repro: 'r', expected: 'e', actual: 'a', project: 'p', head: 'h' }, ...e].map((x) => JSON.stringify(x)).join('\n') + '\n');
  const claim = { at, kind: 'claim', id, session: 's' }, hold = (why) => ({ at, kind: 'hold', id, session: 's', why, proven: 'a → b', plans: ['plan.md'] });
  reviewed(REVIEW('S0', landed, [A, 'B: not met — S1']));
  refusedExit('not met with a stage and no report', /B · Same: says not met and names no open report/);
  reviewed(REVIEW('S0', landed, [A, `B: not met — report ${id}`]));
  refusedExit('not met with a report that is not there', /report d0e0d0e0 is not open/);
  put(); refusedExit('not met with a report held for nothing', /d0e0d0e0 is held for no stage of the plan still to run \(S1, S2, S2b\)/);
  put(claim, hold('waits on a run')); refusedExit('…or held and naming no stage', /held for no stage/);
  put(claim, hold('stage S0: later')); refusedExit('…or held for the stage that exits', /held for no stage/);
  put(claim, hold('stage S9: later')); refusedExit('…or for one the plan does not have', /held for no stage/);
  // (every other case of it: test-stages.mjs, ownedElsewhere)
  { const other = path.join(tmp, 'other-plan.md'); fs.writeFileSync(other, `# Plan: another\n\n| Stage | Goal | Measure | Exit | Needs |\n|---|---|---|---|---|\n| S9 Debts | paid | report ${id} | \`true\` | |\n`);
    put(claim, { ...hold('stage S9: later'), plans: ['other-plan.md'] }); reviewed(REVIEW('S0', landed, [`B: not met — report ${id}`]));
    refusedExit('…and taken for a stage of another shared plan whose row names it: the other letter alone is asked for', /A · Derived: no answer/, 'S0', /B · Same/);
    fs.rmSync(other); reviewed(REVIEW('S0', landed, [A, `B: not met — report ${id}`])); }
  put(claim, hold('stage S1: built there'));
  inKit('data/b', '1'); reviewed(REVIEW('S0', landed, [`A: not met — report ${id}`, `B: not met — report ${id}`]));
  refusedExit('a number worse than at the stage\'s start is refused, with nothing to write', /A1: newly bad: data\/b \(node tools\/count\.mjs --count --items\)/, 'S0', /Principles review of|B · Same/);
  inKit('tools/count.mjs', 'console.log("none")');
  refusedExit('a number that cannot be counted is refused, never read as no worse', /A1: not measured: /);
  git(['checkout', '-q', '.']); fs.rmSync(path.join(kit, 'data/b')); reviewed(REVIEW('S0', landed, [A, `B: not met — report ${id}`]));
  // stale: a commit of the same session's after the reviewed one, not another's
  commit('another session\'s', '2026-12-11', 'two');
  const mine = commit('one more of the stage', '2026-12-12');
  refusedExit('…its sweep too', new RegExp(`its sweep is stale: 1 commit\\(s\\) of its work came after ${landed}`));
  refusedExit('a commit of its session after the review makes it stale, and is named; another session\'s does not', new RegExp(`stale: 1 commit\\(s\\) of its work came after ${landed}[^]*${mine} one more of the stage`), 'S0', /another session's/);
  reviewed(REVIEW('S0', 'abcdef123', [A, `B: not met — report ${id}`]));
  refusedExit('a review of a commit that is not here is refused', /abcdef123, which is no commit of this tree's history/);
  // (S0's sweep: a full read that found one thing, its fix read alone after it, by which it exits below)
  const FIND = 'the README names a flag that is gone', whole = AREAS.map((a) => (a === 'docs' ? `docs: 1 left — read by agent f2b2c3d4e5: ${FIND}` : `${a}: clean — read by agent f2b2c3d4e5: the whole diff`)), done = REVIEW('S0', mine, [A, `B: not met — report ${id}, built there`], '2026-12-12').replace(/^[^]*?(?=### Principles)/, '');
  agentKept('f2b2c3d4e5', 'Explore', '2026-12-11T00:00:00Z', `sweep of S0 at ${landed}: ${AREAS.join(', ')}`, AREAS.map((a) => (a === 'docs' ? `docs: 1 left, ${FIND}` : `${a}: clean`)));
  agentKept('f3b2c3d4e5', 'Explore', '2099-01-01T00:00:00Z', `sweep of S0 at ${mine} since ${landed}: fixes\n- ${FIND}`, ['fixes: clean']);
  reviewed(REVIEW('S1', mine, [A, B], '2026-12-12'), SWEPT('S0', landed, [...whole, `fixes at ${mine}: clean — read by agent f3b2c3d4e5: the one commit, the flag gone from the README`]), done); }
// both sides of each number, every pair of states: a side never measured is refused and said, never read as no worse.
// A side is { a, b: each file's faults }, or null where the counter fails on that tree; `unlisted`: its list lacks the part
{ const was = { a: 1, b: 0 }, L = (side, unlisted = false) => ({ side, unlisted }), NEW = /A1 new → /, FAILS = /^A1: not measured: /, DROPPED = /^A1: the start counts it and this list does not/, UNKNOWN = /^A1: not measured on the start's tree, so not compared: /;
  const PAIRS = [ // [the pair, the start, now, what refuses it (null: nothing), what the numbers' line says]
    ['measured → better', L(was), L({ a: 0, b: 0 }), null, /A1 1 → 0/],
    ['measured → the same', L(was), L(was), null, /A1 1 → 1/],
    ['measured → worse', L(was), L({ a: 1, b: 1 }), /^A1: newly bad: data\/b/, /A1 1 → 2/],
    ['measured → an old item with more faults, the total the same', L(was), L({ a: 2, b: 0 }), /^A1: worse, 1 → 2: data\/a/, /A1 1 → 1/],
    ['measured → the same total, one fixed and one new', L(was), L({ a: 0, b: 1 }), /^A1: newly bad: data\/b/, /A1 1 → 1/],
    ['measured → not measured', L(was), L(null), FAILS, /A1 1 → not measured/],
    ['measured → off the list', L(was), L(was, true), DROPPED, /A · Derived: no number/],
    ['not measured → measured', L(null), L(was), UNKNOWN, /A1 not measured → 1/],
    ['not measured → not measured', L(null), L(null), FAILS, /A1 not measured → not measured/],
    ['not measured → off the list', L(null), L(was, true), DROPPED, /A · Derived: no number/],
    ['not there → measured: new, and said so', L(null, true), L(was), null, /A1 new → 1/],
    ['not there → not measured', L(null, true), L(null), FAILS, NEW],
    ['not there → not there', L(null, true), L(null, true), null, /A · Derived: no number/],
    ['not on its list, and counted there all the same → the same', L(was, true), L(was), null, /A1 1 → 1/],
    ['not on its list, and counted there all the same → worse', L(was, true), L({ a: 1, b: 1 }), /^A1: newly bad: data\/b/, /A1 1 → 2/],
  ];
  const wrong = PAIRS.map(([name, start, now, red, line], i) => {
    const tree = path.join(tmp, `pair-${i}`), g = (on, ...a) => { const r = spawnSync('git', ['-C', tree, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { encoding: 'utf8', env: { ...process.env, GIT_COMMITTER_DATE: DAY(on), GIT_AUTHOR_DATE: DAY(on) } }); assert.equal(r.status, 0, r.stderr); };
    const put = putIn(tree);
    put('tools/count.mjs', `import fs from 'node:fs'; const r = process.argv[process.argv.indexOf('--root') + 1] + '/data'; console.log(JSON.stringify(fs.readdirSync(r).map((x) => ({ file: 'data/' + x, bad: Number(fs.readFileSync(r + '/' + x, 'utf8')) }))));\n`);
    g('2026-12-01', 'init', '-q');
    for (const [{ side, unlisted }, on] of [[start, '2026-12-01'], [now, '2026-12-10']]) {
      put('standards/toolkit-standard.md', unlisted ? LISTED().replace(/^ {2}- `A1`.*$/m, '  - It is said. *Checked:* `tools/count.mjs` "of".') : LISTED());
      fs.rmSync(path.join(tree, 'data'), { recursive: true, force: true });
      for (const [f, bad] of Object.entries(side || {})) put(`data/${f}`, String(bad));
      g(on, 'add', '-A'); g(on, 'commit', '-q', '--allow-empty', '-m', on);
    }
    env.TOOLKIT_STATUS_WAIVERS_ROOT = tree;
    const r = run('--exit', 'S0', '--sweep', 'none found'), said = r.stderr.split('\n').filter((l) => /^ {2}- A1\b/.test(l)).map((l) => l.slice(4));
    return (red ? said.length === 1 && red.test(said[0]) : !said.length) && line.test(r.stdout) ? '' : `${name}: ${said.join(' | ') || 'nothing refused'}\n${r.stdout}${r.stderr.slice(0, 300)}`;
  }).filter(Boolean);
  env.TOOLKIT_STATUS_WAIVERS_ROOT = kit;
  ok('a stage\'s numbers: every pair of a start and a now is judged by item, and a side not measured is refused', !wrong.length, wrong.join('\n')); }
// the statements the stage claims, by the review's own lines
{ const text = fs.readFileSync(plan, 'utf8'), SAW = 'a fresh agent changed a colour in the design, and saw it in the code', OURS = { title: 'Plan, its title gone on' }, earlier = (of, ...ids) => fs.writeFileSync(exits, JSON.stringify({ stage: 'S7', code: 0, at: DAY('2026-12-01'), plan: of.plan || plan, title: of.title || 'Another plan', statements: ids }) + '\n');
  const exit = (...lines) => { fs.writeFileSync(plan, text + lines.map((l) => `${l}\n`).join('')); const r = run('--exit', 'S0', '--sweep', 'none found'); fs.writeFileSync(plan, text); return r; };
  const refused = (name, re, r) => ok(name, r.status === 2 && re.test(r.stderr) && !exitsIn().length, r.stdout + r.stderr);
  missionIs({ S0: ['1.1'], S2: ['1.2'] });
  { const r = exit(); refused('a statement the stage claims and no one tried refuses the exit, and the block to write asks for it', /statement 1\.1 is not shown: no line of the review[^]*\nB: …\n1\.1: true\|false\|not shown — <who/, r);
    ok('…naming what an agent tries, and what someone who did not make the work does', /\n1\.1: [^\n]*an agent: from each start[^\n]*someone who did not make it: picks a change/.test(r.stderr), r.stderr); }
  // (each fault of a review is its own line of the refusal, so one exit shows many)
  missionIs({ S0: ['1.1', '1.2', '9.9'] });
  { const r = exit('1.1: not shown — no one could open it', `1.2: true — ${SAW}`);
    refused('…so does one said not shown', /statement 1\.1 is not shown: no one could open it/, r);
    refused('…a claimed statement said true with no test is not shown, its count named', /statement 1\.2 is not shown: a fresh agent[^\n]*; 0 of \d+ rows have a test/, r);
    refused('…and a stage claiming a statement the mission has not', /statement 9\.9 is not in the mission \(coverage\.json\), and S0 claims it/, r); }
  { const r = exit(`1.1: true — ${SAW}`, '1.1: false — the colour was lost', '1.2: false — a fresh agent saw the colour lost');
    refused('…one said false, with what was seen', /statement 1\.2 is false: a fresh agent saw the colour lost/, r);
    refused('…and of two lines on one statement, the one that is not true counts', /statement 1\.1 is false: the colour was lost/, r); }
  missionIs({ S0: ['1.1'], S2: ['1.2'] });
  { const LOST = 'the colour was lost', EMPTY = ['1.1: true', '1.1: true — x', '1.1: true — …', '1.1: true — … … …', '1.1: true — TODO', '1.1: true — <who tried what, and what they saw>', '1.1: true — who tried what, and what they saw'];
    const BESIDE = [`1.1: false — <button> ${LOST}`, `1.1: false - ${LOST}`, `**1.1**: false — ${LOST}`, `1.1: False — ${LOST}`, `1.1. false — ${LOST}`, `_1.1_: false — ${LOST}`, `- [x] 1.1: false — ${LOST}`, `Statement 1.1: false — ${LOST}`, `1.7: false — ${LOST}`, 'I saw 1.1 lost', `- [X] 1.1: false — ${LOST}`, `and ${LOST}`,
      `~~1.1: true — ${SAW}~~`, `<!-- 1.1: true — ${SAW} -->`, `#### 1.1: false — ${LOST}`, `A: met — tools/count.mjs:1, though 1.1: false — ${LOST}`, `1.2: true — ${SAW}, though 1.1: false — ${LOST}`, `~~A: met — tools/count.mjs:1~~`,
      `1.1: true — ~~${SAW}~~`, `1.1: true — ${SAW} <!-- ${LOST} -->`, `1.1: true — <s>${SAW}</s>`, `1.1: true — ${SAW}, though 1.2: False`, `1.1: true — ${SAW}, though **1.2**: false`, `A: met — tools/count.mjs:1, ~~so it is~~`, 'a note on how it was tried'];
    git(['update-ref', 'refs/remotes/origin/main', 'HEAD~1']);
    const r = exit(`1.1: true — ${SAW}`, ...EMPTY, ...BESIDE, `1.2: false - ${LOST}`, 'Z: met — tools/count.mjs:1'); git(['update-ref', '-d', 'refs/remotes/origin/main']);
    const unread = (l) => r.stderr.split('\n').some((x) => x.startsWith(`  - "${l}" is a line of the review that reads as no`) && /the id one of 1\.1, 1\.2$/.test(x));
    refused('a review of a commit that has not landed refuses the exit', /its review is of \w+, which has not landed: origin\/main has it not/, r);
    for (const l of EMPTY) ok(`a line that does not say who saw what does not read: ${l}`, unread(l), r.stderr);
    for (const l of BESIDE) ok(`…nor is a line beside a true one passed over that does not read: ${l}`, unread(l), r.stderr);
    ok('…on a statement the stage does not claim too', unread(`1.2: false - ${LOST}`), r.stderr);
    ok('…nor an answer to a letter that is no principle\'s', unread('Z: met — tools/count.mjs:1'), r.stderr);
    const sent = [...EMPTY, ...BESIDE, `1.2: false - ${LOST}`, 'Z: met — tools/count.mjs:1'], said = [...r.stderr.matchAll(/^  - "(.*)" is a line of the review that reads as no/gm)].map((m) => m[1]);
    ok('…and the lines that do read are not among them', said.length >= sent.length && said.every((l) => sent.includes(l)), said.filter((l) => !sent.includes(l)).join('\n')); }
  { const r = exit(`1.1: true — ${SAW}`, '1.2: not shown — nobody has a second machine');
    ok('…and one the stage does not claim, said not shown, is printed with its reason', /^  1\.2 it is undone: not shown \(nobody has a second machine/m.test(r.stdout), r.stdout + r.stderr); fs.rmSync(exits); }
  { const r = exit(`### 1.1: false — ${SAW}`, '### Notes', `1.1: false — ${SAW}`, '```', '### Principles review of S0 at abcdef1 (2026-12-11)', '```');
    for (const why of ['a heading inside the block', "an answer in no review", 'a review inside a code fence']) ok(`a review's fault of shape is said by its line: ${why}`, r.status === 2 && new RegExp(`line \\d+[:,][^\\n]*${why}`).test(r.stderr), r.stderr); }
  inKit('tools/component-contract/coverage.json', '{'); refused('statements that cannot be read refuse it, never skipped', /statements do not read: /, exit(`1.1: true — ${SAW}`));
  const asks = (r) => /statement 1\.\d is/.test(r.stderr);
  missionIs({ S1: ['1.1'], S2: ['1.2'] }); earlier(OURS, '1.2');
  { const r = exit(`1.2: false — ${SAW}`); ok('a statement an earlier exit logged true and now said false refuses it, claimed or not', r.status === 2 && /statement 1\.2 is false, and an earlier exit logged it true/.test(r.stderr), r.stdout + r.stderr); }
  earlier(OURS, '1.2', '9.9');
  { const r = exit(); ok('…and so does one whose test is gone since, though no one said it false', r.status === 2 && /statement 1\.2 is not shown, and an earlier exit logged it true: .*0 of \d+ rows/.test(r.stderr), r.stderr);
    ok('…and one taken out of the mission since', /statement 9\.9 is not in the mission \(coverage\.json\), and an earlier exit logged it true/.test(r.stderr), r.stderr); }
  earlier({ title: 'Another plan' }, '1.2'); { const r = exit(); ok('…never one another plan logged, though in this plan\'s own file', !asks(r), r.stderr); }
  fs.rmSync(exits); // S0 exited there: one already exited is asked nothing
  missionIs({ S0: ['1.1'], S2: ['1.2'] }, 'Another plan'); { const r = exit(); ok('a stage of the same name in a plan the mission does not name is asked for no statement', !asks(r) && /the round trip's statements: not asked, S0 here being no stage of "Another plan"/.test(r.stdout), r.stdout + r.stderr); }
  earlier({ title: 'Another plan: its first name' }, '1.1'); { const r = exit(); ok('…so is one written into the file a plan of the mission\'s had, which is said', !asks(r) && /statements: not asked/.test(r.stdout), r.stdout + r.stderr); }
  fs.rmSync(exits); missionIs({ S0: ['1.1'], S2: ['1.2'], S9: ['1.2'] });
  refused('a stage that claims statements and has no row refuses every exit', /no row for S9 \(1\.2\): no exit would ever ask/, exit(`1.1: true — ${SAW}`));
  missionIs({ S0: ['1.1'], S2: ['1.2'] });
  fs.writeFileSync(plan, `${text}1.1: true — ${SAW}\n`); }
const pass = run('--exit', 'S0', '--sweep', '2 hacks, 1 loose end');
ok('…one shown true passes, logged, and one it does not claim is printed not shown', new RegExp('^  1\\.1 it arrives: true \\(a fresh agent', 'm').test(pass.stdout) && /^  not shown, and not S0's to show: 1\.2$/m.test(pass.stdout) && JSON.parse(fs.readFileSync(exits, 'utf8').trim().split('\n').pop()).statements?.join() === '1.1', pass.stdout + pass.stderr);
git(['checkout', '-q', '.']);
fs.rmSync(path.join(state, 'reports.jsonl'));
const logged = JSON.parse(fs.readFileSync(exits, 'utf8').trim().split('\n').pop());
ok('an exit that passes: 0, logged with its command, plan and the plan\'s title', pass.status === 0 && logged.code === 0 && logged.command === 'true' && logged.plan === path.resolve(plan) && typeof logged.title === 'string' && logged.title === (fs.readFileSync(plan, 'utf8').match(/^# +(.+?)\s*$/m) || [])[1] && logged.sweep === '2 hacks, 1 loose end', pass.stderr);
ok('a logged 0 stays 0 and names the checkout still owed', logged.checkout === 'owed' && /S0 exit 0 \(true\), logged\n.*S0 still owes its phase checkout.*bin\/status --checkout S0/.test(pass.stdout), pass.stdout);
const fail = run('--exit', 'S1', '--sweep', 'none found');
const last = JSON.parse(fs.readFileSync(exits, 'utf8').trim().split('\n').pop());
ok('an exit that fails: its code, logged', fail.status === 3 && last.stage === 'S1' && last.code === 3 && last.command === 'exit 3');
{ const was = fs.readFileSync(exits, 'utf8'), text = fs.readFileSync(plan, 'utf8');
  reviewed(); const again = run('--exit', 'S0', '--sweep', 'none found');
  ok('a stage already exited is not asked again', again.status === 0 && !/principles/.test(again.stdout + again.stderr), again.stdout + again.stderr);
  // S1 began where S0 exited: what S0 left worse is not S1's, what came after is
  fs.writeFileSync(exits, was.split('\n').filter(Boolean).map((l) => JSON.stringify({ ...JSON.parse(l), at: DAY('2026-12-14') })).join('\n') + '\n');
  inKit('data/b', '1'); commit('before S0 exited', '2026-12-13', 'two');
  const r1 = run('--exit', 'S1', '--sweep', 'none found'); ok('a stage starts at the exit before it', /A1 1 → 1/.test(r1.stdout), r1.stdout + r1.stderr);
  fs.writeFileSync(exits, was); fs.writeFileSync(plan, text); }
const none = run('--exit', 'S2', '--sweep', 'none found');
ok('a stage whose Exit names no command is refused, nothing logged', none.status === 2 && /no command/.test(none.stderr) && exitsIn().length === 2);
ok('an unknown stage is refused', run('--exit', 'S9', '--sweep', 'none found').status === 2);
// a stage does not close over a report its session claimed and neither settled nor held (the maintainer, 2026-12-10)
{ const owned = path.join(tmp, 'toolkit-plan-sess-due.md');
  fs.renameSync(plan, owned); // (moved, as a session taking it up moves it: its exits go with its title)
  fs.mkdirSync(state, { recursive: true });
  const store = path.join(state, 'reports.jsonl'), at = Date.now();
  fs.writeFileSync(store, [{ at, kind: 'open', v: 2, id: 'd0e0d0e0', tool: 't', where: 'w', repro: 'r', expected: 'e', actual: 'a', project: 'p', head: 'h' }, { at, kind: 'claim', id: 'd0e0d0e0', session: 'sess-due' }].map((e) => JSON.stringify(e)).join('\n') + '\n');
  const before = exitsIn().join(), listed = fs.readFileSync(owned, 'utf8'), asks = () => spawnSync(process.execPath, [path.join(HERE, 'status.mjs'), '--due', '--plan', owned], { encoding: 'utf8', env: { ...env, CLAUDE_CODE_SESSION_ID: 'sess-due' } });
  fs.writeFileSync(owned, listed.replace(/^Reports of S0 .*\n/m, ''));
  const due = spawnSync(process.execPath, [path.join(HERE, 'status.mjs'), '--plan', owned, '--exit', 'S0', '--sweep', 'none found'], { encoding: 'utf8', env }); fs.writeFileSync(owned, listed);
  ok('an exit with no list of reports is refused, nothing logged, and names what its session has', due.status === 2 && /no closed list/.test(due.stderr) && /d0e0d0e0/.test(due.stderr) && exitsIn().join() === before, due.stderr);
  { const r = asks(); ok('--due asks for one its session left unhandled', r.status === 1 && /d0e0d0e0/.test(r.stdout + r.stderr), r.stdout + r.stderr); }
  fs.appendFileSync(store, JSON.stringify({ at, kind: 'hold', id: 'd0e0d0e0', session: 'sess-due', why: 'stage S1: built there', proven: 'a → b', plans: [path.basename(owned)] }) + '\n');
  const held = asks();
  ok('held for a later stage with its proof, it is handled', /nothing due/.test(held.stdout), held.stdout + held.stderr);
  { const r = spawnSync(process.execPath, [path.join(HERE, 'status.mjs'), '--plan', owned, '--exit', 'S0', '--sweep', 'none found'], { encoding: 'utf8', env }); ok('with its list closed the exit runs, the others open counted', r.status === 0 && /not on S0's list stay open/.test(r.stdout), r.stdout + r.stderr); }
  const none = spawnSync(process.execPath, [path.join(HERE, 'status.mjs'), '--due'], { encoding: 'utf8', env: { ...env, CLAUDE_CODE_SESSION_ID: '' } });
  ok('--due with no session id checked nothing, and says so: exit 2, never a pass', none.status === 2 && /nothing checked/.test(none.stderr), none.stderr);
  const kept = fs.readFileSync(exits); fs.rmSync(exits); fs.mkdirSync(exits);
  const shut = spawnSync(process.execPath, [path.join(HERE, 'status.mjs'), '--due'], { encoding: 'utf8', env: { ...env, CLAUDE_CODE_SESSION_ID: 'sess-due' } });
  fs.rmdirSync(exits); fs.writeFileSync(exits, kept);
  ok('--due with a stage log it cannot read says so: exit 2, never the 1 of a report due', shut.status === 2 && /reports were not read, nothing judged: the stage exits log/.test(shut.stderr) && !/^\s+at /m.test(shut.stderr), shut.stderr);
  fs.renameSync(owned, plan); fs.rmSync(store); }
// a waiver still naming a stage outlives it: only a tracked JSON line, the whole word (S4 is not S4b)
{ const { waiversNaming } = await import('./status.mjs');
  const g = fs.mkdtempSync(path.join(os.tmpdir(), 'status-waivers-'));
  const sh = (...c) => spawnSync('git', ['-C', g, ...c], { encoding: 'utf8' });
  sh('init', '-q');
  fs.writeFileSync(path.join(g, 'coverage.json'), '{"waive": {"x": "built in stage S4b"}}\n');
  fs.writeFileSync(path.join(g, 'notes.md'), 'stage S4b is next\n');
  fs.writeFileSync(path.join(g, 'loose.json'), '{"y": "stage S4b"}\n');
  sh('add', 'coverage.json', 'notes.md');
  const hits = waiversNaming('S4b', g);
  ok('a tracked JSON waiver names its stage', hits.length === 1 && /^coverage\.json:1:/.test(hits[0]), hits.join('\n'));
  ok('S4 is not S4b, and prose or an untracked file is not a waiver', waiversNaming('S4', g).length === 0);
  ok('the word is read in any case', waiversNaming('s4b', g).length === 1);
  // the exit itself: one that passes while a tracked waiver names its stage is logged 1
  fs.writeFileSync(path.join(g, 'coverage.json'), '{"waive": {"x": "built in stage S0"}}\n'); sh('add', 'coverage.json');
  const held = spawnSync(process.execPath, [path.join(HERE, 'status.mjs'), '--plan', plan, '--exit', 'S0', '--sweep', 'none found'], { encoding: 'utf8', env: { ...env, TOOLKIT_STATUS_WAIVERS_ROOT: g } });
  const rec = JSON.parse(fs.readFileSync(exits, 'utf8').trim().split('\n').pop());
  ok('an exit that passes with a waiver left naming its stage: logged 1, the waiver named', held.status === 1 && rec.stage === 'S0' && rec.code === 1 && /coverage\.json:1:/.test(held.stderr), held.stderr);
  ok('a grep that cannot run is thrown, never read as none', (() => { try { waiversNaming('S0', path.join(g, 'nope')); return false; } catch { return true; } })());
  fs.rmSync(g, { recursive: true, force: true }); }

// a stage does not close over a gap its own lines settle with no source cited (§D 10; the person, 2026-12-15)
{ const gapped = path.join(tmp, 'plan-gap.md'), base = fs.readFileSync(plan, 'utf8');
  const before = fs.readFileSync(exits, 'utf8');
  fs.writeFileSync(gapped, base.replace('- Not a front.', '- The unread-library kind is set aside until those libraries are snapshotted.\n- Not a front.') + '## S1 (closed)\n- the clash is left as found.\n');
  const refused = spawnSync(process.execPath, [path.join(HERE, 'status.mjs'), '--plan', gapped, '--exit', 'S0', '--sweep', 'none found'], { encoding: 'utf8', env });
  ok('an exit whose stage sets a gap aside with no source is refused, nothing run or logged, the line named', refused.status === 2 && /line 17 \("set aside"\)/.test(refused.stderr) && !/left as found/.test(refused.stderr) && fs.readFileSync(exits, 'utf8') === before, refused.stderr);
  fs.writeFileSync(gapped, base.replace('- Not a front.', '- The unread-library kind is set aside: Figma\'s API reads no remote main (https://developers.figma.com/docs/plugins/api/InstanceNode/).\n- A kind is set aside only once a probe proves the source cannot state it (§D 10).\n- Not a front.'));
  const cited = spawnSync(process.execPath, [path.join(HERE, 'status.mjs'), '--plan', gapped, '--exit', 'S0', '--sweep', 'none found'], { encoding: 'utf8', env });
  ok('cited, or only describing the rule, the exit runs', cited.status === 0, cited.stderr); }

// --meets S1: the stage's exit from the ledgers alone (95% on the panel and the held-out set, nothing stale)
{ const mroot = path.join(tmp, 'meets'), real = { ...env, TOOLKIT_PROJECTS_ROOT: mroot };
  // (these ledgers have no contract under them, so the real eval.mjs --stale-today holds none of their sets: its answer is
  // given here, each set its lines name with nothing stale; `real` asks eval.mjs itself)
  const said = path.join(tmp, 'stale-today.mjs');
  fs.writeFileSync(said, `import fs from 'node:fs'; import path from 'node:path';
const a = process.argv;
if (/eval\\.mjs$/.test(a[1] || '') && a.includes('--stale-today')) {
  const at = path.join(process.env.TOOLKIT_PROJECTS_ROOT, a[a.indexOf('--project') + 1], 'figma-design-system', 'round-trip', 'rounds.jsonl');
  const sets = new Map(fs.readFileSync(at, 'utf8').trim().split('\\n').map((l) => JSON.parse(l)).map((l) => [l.set || null, Object.keys(l.quality || {})]));
  console.log(JSON.stringify({ unchecked: null, sets: [...sets].map(([set, names]) => ({ set, names, stale: {}, unread: {}, unrepeated: [] })) }));
  process.exit(0);
}
`);
  const menv = { ...real, NODE_OPTIONS: `--import ${pathToFileURL(said).href}` };
  const mk = (label, lines) => {
    const home = path.join(mroot, label, 'figma-design-system'); fs.mkdirSync(path.join(home, 'round-trip'), { recursive: true });
    fs.writeFileSync(path.join(home, 'design-system-context.md'), '# context\n');
    fs.writeFileSync(path.join(home, 'round-trip', 'rounds.jsonl'), lines.map(line).join('\n') + '\n');
  };
  const f = (same, of, o = {}) => ({ date: '2026-12-02T10:00:00Z', leg: 'figma', same, strictly: null, measured: of, stale: 0, of, ...o });
  const held = (same, of, o = {}) => f(same, of, { at: 'draw', set: 'held-out', ...o });
  mk('exact', [f(19, 20), held(19, 20)]);        // 95% on both
  mk('under', [f(19, 20), held(949, 1000)]);     // 94.9% held-out
  mk('stale', [f(20, 20), held(20, 20, { stale: 1, measured: 19 })]);
  mk('staleunder', [f(20, 20), held(15, 20, { stale: 1, measured: 19 })]);
  mk('nohold', [f(20, 20)]);
  mk('older', [f(20, 20, { definition: 2 }), f(1, 20, { definition: 1 }), held(20, 20, { definition: 2 })]);
  mk('olderheld', [f(20, 20, { definition: 2 }), held(20, 20, { definition: 1 })]);
  mk('redraw', [f(20, 20), held(5, 10), held(2, 2, { date: '2026-12-03T10:00:00Z' })]);
  mk('part', [f(19, 20), held(19, 20), f(20, 20, { at: 'draw', partial: true }), held(20, 20, { partial: true })]);
  const meet = (...ps) => spawnSync(process.execPath, [path.join(HERE, 'status.mjs'), '--meets', 'S1', '--projects', ps.join(',')], { encoding: 'utf8', env: menv });
  const mstore = path.join(state, 'reports.jsonl'); fs.mkdirSync(state, { recursive: true }); fs.writeFileSync(mstore, '');
  const pass = meet('exact', 'older');
  ok('--meets: exactly 95% on the panel and the held-out set passes (a newer definition only), exit 0', pass.status === 0 && /S1: met/.test(pass.stdout), pass.stdout + pass.stderr);
  const under = meet('exact', 'under');
  ok('--meets: 94.9% held-out fails, exit 1, its share printed', under.status === 1 && /under\s+│ 95%\s+│ 94\.9%/.test(under.stdout) && /held-out low/.test(under.stdout), under.stdout);
  ok('--meets: not met, the project under the bar named as the blocker a whole-stage re-measure waits on, the one at the bar not',
    /^blocked by under, under the bar: a whole-stage re-measure waits on their fronts/m.test(under.stdout) && !/blocked by .*exact/.test(under.stdout), under.stdout);
  const stale = meet('stale');
  const staleUnder = meet('staleunder');
  ok('--meets: a reading under the bar but stale by today is no blocker (the re-measure reads it)', staleUnder.status === 1 && /held-out low/.test(staleUnder.stdout) && !/blocked by/.test(staleUnder.stdout), staleUnder.stdout);
  ok('--meets: control, a stale reading at the bar names no project under the bar; met names no blocker', !/blocked by/.test(stale.stdout) && !/blocked by/.test(pass.stdout), stale.stdout + pass.stdout);
  ok('--meets: a stale reading fails even at 100%', stale.status === 1 && /stale/.test(stale.stdout) && !/S1: met/.test(stale.stdout), stale.stdout);
  const nohold = meet('nohold');
  ok('--meets: control, a project not measured is no blocker (measuring it is the remedy)', !/blocked by/.test(nohold.stdout), nohold.stdout);
  ok('--meets: no held-out line is "not measured", never a pass', nohold.status === 1 && /not measured/.test(nohold.stdout) && /no held-out/.test(nohold.stdout), nohold.stdout);
  const miss = meet('exact', 'ghost');
  ok('--meets: a project with no ledger fails as not measured, the others still shown', miss.status === 1 && /ghost\s+│ not measured\s+│ not measured/.test(miss.stdout) && /exact\s+│ 95%/.test(miss.stdout), miss.stdout);
  const oh = meet('olderheld');
  ok('--meets: a held-out set on an older definition than the panel fails', oh.status === 1 && /another defini/.test(oh.stdout), oh.stdout);
  const rd = meet('redraw');
  ok('--meets: a later redraw of 2 components at 100% does not replace the 10-component set at 50%', rd.status === 1 && /held-out\s*│|50%/.test(rd.stdout) && /held-out low/.test(rd.stdout), rd.stdout);
  const part = meet('part');
  ok('--meets: a draw of part of a set (`partial`) is never its reading: 95% stays, not 100%', part.status === 0 && /part\s+│ 95%/.test(part.stdout) && !/100%/.test(part.stdout), part.stdout);
  // a report open on a tool the legs run may be a false reading: one hid a false green under an exit read as met (2026-12-22)
  { const at = Date.now(), opened = (id, tool) => ({ at, kind: 'open', v: 2, id, tool, where: `${tool}/x.mjs`, repro: 'r', expected: 'e', actual: 'a', project: 'p', head: 'h' });
    const put = (...evs) => fs.writeFileSync(mstore, evs.map((e) => JSON.stringify(e) + '\n').join(''));
    const waits = [opened('bbbb0001', 'tools/component-contract'), { at, kind: 'claim', id: 'bbbb0001', session: 's' }, { at, kind: 'hold', id: 'bbbb0001', session: 's', why: 'stage S2', proven: 'a → b', plans: ['plan.md'] },
      opened('cccc0001', 'tools/parity'), { at, kind: 'close', id: 'cccc0001', why: 'fixed' }, opened('dddd0001', 'tools/docs-site'), opened('eeee0001', 'tools/shared'), { ...opened('ffff0001', 'tools/shared'), where: 'tools/shared/worktree.mjs' }];
    for (const where of ['tools/shared/outline.mjs:12', 'tools/shared/cdp.mjs:frameOf', 'tools/shared/names.js row Button']) {
      put(...waits, { ...opened('abab0001', 'tools/shared'), where });
      const on = meet('exact'); ok(`--meets: a report on a shared file the readers import (${where}) is not met`, on.status === 1 && /abab0001/.test(on.stdout), on.stdout + on.stderr);
    }
    put(...waits, opened('aaaa0001', 'tools/component-contract'));
    const over = meet('exact');
    ok('--meets: a report open on a tool the legs run is not met, exit 1, it alone named', over.status === 1 && /S1: not met/.test(over.stdout) && /aaaa0001/.test(over.stdout) && !/bbbb0001|cccc0001|dddd0001|eeee0001|ffff0001/.test(over.stdout), over.stdout + over.stderr);
    put(...waits);
    // run by a plan's own exit, it answers for that plan: a hold proven before its last exit is asked for again
    { const its = path.join(tmp, 'its-exit.md'), kept = exitsIn().length > 0 ? fs.readFileSync(exits, 'utf8') : '';
      const ask = `node "${path.join(HERE, 'status.mjs')}" --meets S1 --projects exact`;
      fs.writeFileSync(its, `# Its\n\n| Stage | Goal | Exit |\n|---|---|---|\n| S1 | g | \`${ask}\` |\n`);
      const itsExit = () => spawnSync(process.execPath, [path.join(HERE, 'status.mjs'), '--meets', 'S1', '--projects', 'exact'], { encoding: 'utf8', env: { ...menv, TOOLKIT_EXIT_PLAN: its, TOOLKIT_EXIT_STAGE: 'S1' } });
      // (S1 exited once: its review was asked then)
      fs.appendFileSync(exits, JSON.stringify({ stage: 'S1', code: 0, command: ask, at: new Date(at - 1000).toISOString(), plan: its }) + '\n');
      const before = itsExit(); fs.appendFileSync(exits, JSON.stringify({ stage: 'S0', code: 0, at: new Date(at + 1000).toISOString(), plan: its }) + '\n');
      const after = itsExit(); fs.writeFileSync(exits, kept);
      ok("--meets run by a plan's exit reads that plan's last exit: the older hold is open again", before.status === 0 && after.status === 1 && /bbbb0001/.test(after.stdout), before.stdout + before.stderr + after.stdout + after.stderr); }
    const clear = meet('exact');
    ok('--meets: control, one held, one closed and one on another tool do not stop it', clear.status === 0 && /S1: met/.test(clear.stdout), clear.stdout + clear.stderr);
    fs.rmSync(mstore);
    const blind = meet('exact');
    ok('--meets: no report store to read is not met, never a pass', blind.status === 1 && /S1: not met/.test(blind.stdout) && /not read whole/.test(blind.stdout), blind.stdout);
    put(); }
  // --meets S3, its first gate: every project named has its accessibility line, for the held-out set too where it keeps one
  { const ax = (o = {}) => ({ date: '2026-12-22T10:00:00Z', leg: 'a11y', sameSet: ['a'], quality: { a: {} }, bytes: { a: { sheet: 1, markup: 1 } }, measured: 1, stale: 0, of: 1, ...o });
    const heldOut = (label) => fs.writeFileSync(path.join(mroot, label, 'figma-design-system', 'round-trip', 'held-out.json'), JSON.stringify({ components: ['h'] }));
    mk('axboth', [ax(), ax({ set: 'held-out' })]); heldOut('axboth'); mk('axpanel', [f(1, 1), ax()]); mk('axnone', [f(20, 20), held(20, 20)]); mk('axpart', [ax({ partial: true })]); mk('axhalf', [ax()]); heldOut('axhalf');
    mk('axold', [ax({ bytes: undefined })]); mk('axoldheld', [ax(), ax({ set: 'held-out', bytes: undefined })]); heldOut('axoldheld');
    const s3 = (ps, ...more) => spawnSync(process.execPath, [path.join(HERE, 'status.mjs'), '--meets', 'S3', '--projects', ps, ...more], { encoding: 'utf8', env: menv });
    const all = s3('axboth,axpanel'), lacks = s3('axboth,axnone,ghost'), part = s3('axpart'), half = s3('axhalf');
    ok('--meets S3: every project named has its accessibility line, exit 0, and says no finding was judged', all.status === 0 && /no finding is judged/.test(all.stdout), all.stdout + all.stderr);
    ok('--meets S3: one with none, or no ledger, is exit 1, each named and no other', lacks.status === 1 && /^axnone: no accessibility line/m.test(lacks.stdout) && /^ghost: no rounds ledger/m.test(lacks.stdout) && !/^axboth/m.test(lacks.stdout), lacks.stdout + lacks.stderr);
    ok('--meets S3: a part of a set is no line of it, and a held-out set with none of its own is named', part.status === 1 && /^axpart: no accessibility line for its panel/m.test(part.stdout) && half.status === 1 && /^axhalf: no accessibility line for its held-out set/m.test(half.stdout), part.stdout + half.stdout);
    const old = s3('axold,axoldheld,axboth');
    ok('--meets S3: a line that holds no static gates is named, with its set, and no other', old.status === 1 && /^axold: no static gates on the accessibility line of its panel$/m.test(old.stdout) && /^axoldheld: no static gates on the accessibility line of its held-out set$/m.test(old.stdout) && !/^axboth/m.test(old.stdout), old.stdout + old.stderr);
    const three = { a: {}, b: {}, c: {} }, bytes = { a: { sheet: 1, markup: 1 }, b: { sheet: 1, markup: 1 }, c: { sheet: 1, markup: 1 } }, full = { sameSet: ['a', 'b', 'c'], quality: three, bytes, measured: 3, stale: 0, of: 3 };
    for (const [name, o, says] of [['axstale', { stale: 2 }, '2 stale'], ['axfew', { measured: 1, quality: { a: {} } }, '1 of 3 measured'], ['axempty', { bytes: {} }, '3 with no static gates'], ['axsome', { bytes: { a: bytes.a } }, '2 with no static gates'],
      ['axunrun', { notRun: { a: ['svg:refused'] }, missing: { a: ['x.svg'], b: ['y.svg'] } }, '2 a static gate did not run on'], ['axzero', { of: 0, measured: 0, quality: {}, bytes: {} }, '0 of 0 measured']]) {
      mk(name, [ax({ ...full, ...o })]); const got = s3(`${name},axboth`);
      ok(`--meets S3: a line with ${says} is not met, said so`, got.status === 1 && got.stdout.split('\n')[0] === `${name}: the accessibility line of its panel is not whole: ${says}` && !/^axboth/m.test(got.stdout), got.stdout + got.stderr);
    }
    mk('axfull', [ax(full)]); ok('--meets S3: control, a whole line of three is met', s3('axfull').status === 0, s3('axfull').stdout);
    { const { lacksQuality } = await import('./status.mjs'), led = (x) => [{ label: 'axfull', home: path.join(mroot, 'axfull', 'figma-design-system'), root: mroot, last: { a11y: ax(x) } }];
      const asked = [], on = (today) => lacksQuality(['axfull'], led(full), [], null, { staleNow: (p, legs) => { asked.push(legs.join()); return today; } }).join('|');
      const set = (o) => ({ unchecked: null, sets: [{ set: null, names: ['a', 'b', 'c'], stale: {}, unread: {}, ...o }] });
      ok('--meets S3: today\'s inputs are asked as S2 asks them, on the self leg: fresh is met, stale, unread, a component the line lacks and inputs not checked are not', on(set({})) === '' && asked[0] === 'self' && /1 stale by today's inputs$/.test(on(set({ stale: { 'self a': 'moved' } }))) && /1 not read today$/.test(on(set({ unread: { 'self a': 'none' } }))) && /1 of the set today not on it$/.test(on(set({ names: ['a', 'b', 'c', 'd'] }))) && /today's inputs not checked \(no store\)/.test(on({ error: 'no store' })) && /not checked \(half\)/.test(on({ ...set({}), unchecked: 'half' })), on(set({ stale: { 'self a': 'moved' } }))); }
    { const { lacksQuality } = await import('./status.mjs'), keys = { a: '1', b: '2', c: '3' }, now = { 'self a': '1', 'self b': '2', 'self c': '3', 'second a': '9' };
      const on = (read, readings) => lacksQuality(['axfull'], [{ label: 'axfull', home: path.join(mroot, 'axfull', 'figma-design-system'), root: mroot, last: { a11y: ax({ ...full, read }) } }], [], null, { staleNow: () => ({ unchecked: null, sets: [{ set: null, names: ['a', 'b', 'c'], stale: {}, unread: {}, readings }] }) }).join('|');
      ok('--meets S3: a line is bound to the readings it judged: the same ones are met, one read since, one bound to none and a line naming none are not', on(keys, now) === '' && /: 1 read since$/.test(on(keys, { ...now, 'self b': 'x' })) && /: 1 read since$/.test(on({ ...keys, c: null }, now)) && /: it names no readings$/.test(on(undefined, now)), on(keys, now) + on(keys, { ...now, 'self b': 'x' })); }
    // (a set the answer does not hold was judged by nobody: the real eval.mjs answers sets: [] here, the ledgers having no contract)
    { const { lacksQuality } = await import('./status.mjs'), one = [{ label: 'axpanel', home: path.join(mroot, 'axpanel', 'figma-design-system'), root: mroot, last: { a11y: ax() } }], both = [{ ...one[0], label: 'axboth', home: path.join(mroot, 'axboth', 'figma-design-system') }];
      const none = lacksQuality(['axpanel'], one, [], null, { staleNow: () => ({ unchecked: null, sets: [] }) }).join('|'), half2 = lacksQuality(['axboth'], both, both, null, { staleNow: () => ({ unchecked: null, sets: [{ set: null, names: ['a'], stale: {}, unread: {} }] }) }).join('|');
      ok('--meets S3: a set the answer of today does not hold is not checked, never met', none === "axpanel: today's inputs not checked (the answer holds no panel)" && half2 === "axboth: today's inputs not checked (the answer holds no held-out set)", JSON.stringify([none, half2]));
      const cli = spawnSync(process.execPath, [path.join(HERE, 'status.mjs'), '--meets', 'S3', '--projects', 'axpanel'], { encoding: 'utf8', env: real });
      ok('--meets S3: a project whose real answer holds no set exits 1, said so', cli.status === 1 && /^axpanel: today's inputs not checked \(the answer holds no panel\)$/m.test(cli.stdout), cli.stdout + cli.stderr); }
    ok('--meets S3: --root says which root is read; no project named is a usage error', s3('axpanel', '--root', mroot).status === 0 && s3('axpanel', '--root', tmp).status === 1 && s3('').status === 2); }
  // a label under two roots, by the pure function (the sandbox root reads only its own)
  ok('--meets: control, the label under one root passes', meet('exact').status === 0);
  const { meets, staleNow, staleAll, foundIn } = await import('./status.mjs');
  const rows = (o) => ({ last: { figma: { same: 20, of: 20, measured: 20, stale: 0, definition: 1 } }, ...o });
  const two = [rows({ label: 'x', home: 'h1', root: '/r1' }), rows({ label: 'x', home: 'h2', root: '/r2' })];
  const dup = meets('S1', ['x'], two, two);
  ok('--meets: a label under two roots is not met, both roots named', !dup.ok && /found under 2 roots \(\/r1, \/r2\)/.test(dup.rows[0][5]) && dup.notes.length === 0, JSON.stringify(dup));
  ok('--meets: --root says which', meets('S1', ['x'], two, two, '/r2').ok);
  // (the person's ruling 2026-12-08: S1's exit counts the library tier, Figma-refused rows set aside, the strict share beside it)
  const tier = (same, setAside) => [{ label: 't', home: 'ht', root: '/rt', last: { figma: { same, setAside, of: 20, measured: 20, stale: 0, definition: 1 } } }];
  const met = meets('S1', ['t'], tier(17, 19), tier(17, 19)), short = meets('S1', ['t'], tier(17, 18), tier(17, 19));
  ok('--meets: S1 passes on the set-aside share (19 of 20) with the strict one shown beside it (85%), fails at 18 of 20',
    met.ok && /95% \(strict 85%\)/.test(met.rows[0][1]) && !short.ok && /panel low/.test(short.rows[0][5]), JSON.stringify([met, short]));
  ok('--meets: a ledger line with no set-aside count reads its strict one', meets('S1', ['x'], two, two, '/r2').ok);
  // staleness by today's inputs (eval.mjs figmaStaleToday), never the count a line froze at its draw: a library drawn under
  // one walk reads 0 stale in its ledger after the walk moved, while --check calls every reading stale
  { const fresh = [{ label: 'w', home: 'hw', root: '/rw', last: { figma: { same: 20, of: 20, measured: 20, stale: 0, definition: 1 } } }];
    const today = (panel, held = {}) => () => ({ unchecked: null, sets: [{ set: null, stale: panel }, { set: 'held-out', stale: held }] });
    const moved = meets('S1', ['w'], fresh, fresh, null, { staleNow: today({ a: 'the walk changed since', b: 'the walk changed since' }) });
    ok('--meets: a reading stale by today\'s inputs fails though its line froze 0 stale, counted in the Stale column',
      !moved.ok && moved.rows[0][3] === '2' && /stale/.test(moved.rows[0][5]), JSON.stringify(moved));
    ok('--meets: control, nothing stale today passes', meets('S1', ['w'], fresh, fresh, null, { staleNow: today({}) }).ok);
    const held = meets('S1', ['w'], fresh, fresh, null, { staleNow: today({}, { z: 'its contract changed since' }) });
    ok('--meets: a held-out reading stale today fails too', !held.ok && held.rows[0][3] === '1', JSON.stringify(held));
    const unk = meets('S1', ['w'], fresh, fresh, null, { staleNow: () => ({ error: 'eval.mjs --figma-stale exit 2: no context document' }) });
    ok('--meets: today\'s inputs not checked fails, never read as none stale', !unk.ok && /^not checked/.test(unk.rows[0][5]) && /today's inputs not checked \(eval\.mjs --figma-stale exit 2/.test(unk.notes.join()), JSON.stringify(unk));
    const un2 = meets('S1', ['w'], fresh, fresh, null, { staleNow: () => ({ unchecked: 'no store', sets: [{ set: null, stale: { 'self a': 'its inputs could not be checked today' } }] }) });
    ok('--meets: inputs eval could not compute fail', !un2.ok && /^not checked, stale/.test(un2.rows[0][5]) && un2.unchecked[0] === 'no store' && /not checked \(no store\): its Stale count is not today's/.test(un2.notes.join()), JSON.stringify(un2));
    const no = meets('S1', ['w'], fresh, fresh, null, { staleNow: () => ({ unchecked: null, sets: [{ set: null, stale: {} }] }) });
    ok('--meets: a set with a line that the answer of today does not hold is not checked, never none stale', !no.ok && /^not checked/.test(no.rows[0][5]) && no.unchecked[0] === 'the answer holds no held-out set', JSON.stringify(no));
    // what the CLI asks: eval.mjs --stale-today on the stage's legs under the project's own root, its last stdout line
    let asked = null;
    const said = staleNow({ label: 'w', root: '/rw' }, ['self', 'second'], (bin, args, o) => { asked = { args, root: o.env.TOOLKIT_PROJECTS_ROOT }; return { status: 0, stdout: 'settings: x\n{"unchecked":null,"sets":[{"set":null,"stale":{"self a":"why"}}]}\n' }; });
    ok('staleNow: eval.mjs --project <label> --stale-today --legs <the stage\'s> under the project\'s root, its last line read',
      asked.root === '/rw' && asked.args.slice(-5).join(' ') === '--project w --stale-today --legs self,second' && said.sets[0].stale['self a'] === 'why', JSON.stringify([asked, said]));
    ok('staleNow: a failing run is an error, never none stale', /exit 2: boom/.test(staleNow({ label: 'w', root: '/rw' }, ['figma'], () => ({ status: 2, stdout: '', stderr: 'boom\n' })).error || ''));
    // (2026-12-17: five projects asked one after another took 16 min; staleAll asks them all at once, each answer its own)
    { let running = 0, most = 0; const asks = [];
      const run = (bin, args, o) => { asks.push([args[args.indexOf('--project') + 1], o.env.TOOLKIT_PROJECTS_ROOT]); running++; most = Math.max(most, running);
        return new Promise((r) => setTimeout(() => { running--; r(args.includes('b') ? { status: 2, stdout: '', stderr: 'boom\n' } : { status: 0, stdout: `{"unchecked":null,"sets":[{"set":null,"stale":{"self ${args[args.indexOf('--project') + 1]}":"why"}}]}\n` }); }, 30)); };
      const pa = { label: 'a', root: '/ra' }, pb = { label: 'b', root: '/rb' }, all = await staleAll([pa, pb], ['self', 'second'], run);
      ok('staleAll: every project\'s eval.mjs --stale-today runs at once, under its own root, each answer read as staleNow reads it',
        most === 2 && JSON.stringify(asks) === '[["a","/ra"],["b","/rb"]]' && all.get(pa).sets[0].stale['self a'] === 'why' && /exit 2: boom/.test(all.get(pb).error || ''), JSON.stringify([most, asks, [...all.values()]])); }
    ok('foundIn: a label\'s ledgers, under the root named where one is', foundIn([{ label: 'w', root: '/x' }, { label: 'w', root: '/y' }, { label: 'v', root: '/x' }], 'w').length === 2 && foundIn([{ label: 'w', root: '/x' }, { label: 'w', root: '/y' }], 'w', '/y').length === 1);
    let legsAsked = null; meets('S1', ['w'], fresh, fresh, null, { staleNow: (p, legs) => { legsAsked = legs; return { unchecked: null, sets: [] }; } });
    ok('--meets: S1 asks today\'s staleness of the Figma leg alone', JSON.stringify(legsAsked) === '["figma"]', JSON.stringify(legsAsked)); }
  // --meets S2: the self and second legs strict, panel and held-out, at 95% exact; stale, unread or unrepeated today fails
  { const s2 = (strictly, of = 20, o = {}, o2 = {}) => [{ label: 's', home: 'hs', root: '/rs', last: { self: { same: of, strictly, of, measured: of, stale: 0, definition: 1, read: {}, ...o }, second: { same: of, strictly, of, measured: of, stale: 0, definition: 1, read: {}, ...o2 } } }];
    const fig = [{ label: 'w', home: 'hw', root: '/rw', last: { figma: { same: 20, of: 20, measured: 20, stale: 0, definition: 1 } } }];
    const clean = () => ({ unchecked: null, sets: [{ set: null, stale: {}, unread: {}, unrepeated: [] }, { set: 'held-out', stale: {}, unread: {}, unrepeated: [] }] });
    const at = (o) => () => { const t = clean(); Object.assign(t.sets[0], o); return t; };
    let legs2 = null;
    const ok2 = meets('S2', ['s'], s2(19), s2(19), null, { staleNow: (p, legs) => { legs2 = legs; return clean(); } });
    ok('--meets S2: exactly 95% strict on both legs, panel and held-out, nothing stale, unread or unrepeated, passes, each leg shown; the self and second legs asked', ok2.ok && ok2.rows[0][1] === '95% / 95% (strict 95% / 95%)' && JSON.stringify(legs2) === '["self","second"]', JSON.stringify([ok2, legs2]));
    const low = meets('S2', ['s'], s2(19), s2(949, 1000), null, { staleNow: clean });
    ok('--meets S2: 94.9% strict on the held-out set fails', !low.ok && /held-out low/.test(low.rows[0][5]), JSON.stringify(low));
    const loose = meets('S2', ['s'], s2(15, 20, { same: 20 }), s2(19), null, { staleNow: clean });
    ok('--meets S2: counted strictly, never by `same` (20 the same, 15 strictly, fails)', !loose.ok && /panel low/.test(loose.rows[0][5]), JSON.stringify(loose));
    const st = meets('S2', ['s'], s2(20), s2(20), null, { staleNow: at({ stale: { 'self a': 'its inputs changed since', 'second a': 'its first reading is stale' } }) });
    ok('--meets S2: a self or second reading stale today fails, each counted', !st.ok && st.rows[0][3] === '2', JSON.stringify(st));
    const ur = meets('S2', ['s'], s2(20), s2(20), null, { staleNow: at({ unread: { 'second b': 'not read a second time (eval.mjs --second)' } }) });
    ok('--meets S2: a component of a set with no reading today fails, named', !ur.ok && /not read today: second b/.test(ur.rows[0][5]), JSON.stringify(ur));
    const rp = meets('S2', ['s'], s2(20), s2(20), null, { staleNow: at({ unrepeated: ['card', 'avatar'] }) });
    ok('--meets S2: a self reading not read twice the same fails, named', !rp.ok && /not read twice the same \(eval\.mjs --self --twice\): avatar, card/.test(rp.rows[0][5]), JSON.stringify(rp));
    ok('--meets S1: unrepeated is S2\'s alone (S1 does not repeat)', meets('S1', ['w'], fig, fig, null, { staleNow: at({ unrepeated: ['card'] }) }).ok);
    const uneq = meets('S2', ['s'], s2(20, 20, {}, { strictly: 18 }), s2(20), null, { staleNow: clean });
    ok('--meets S2: each leg held to the target alone: self 20/20 and second 18/20 fails (pooled it would be 95%)', !uneq.ok && /panel low/.test(uneq.rows[0][5]) && uneq.rows[0][1].startsWith('100% / 90%'), JSON.stringify(uneq));
    // each line bound to the readings judged today (its `read`, each reading's own key, against staleToday's `readings`)
    const today2 = (readings, held = {}) => () => { const t = clean(); t.sets[0].readings = readings; t.sets[1].readings = held; return t; };
    const bound = meets('S2', ['s'], s2(20, 20, { read: { a: 'k1' } }, { read: { a: 'j1' } }), s2(20), null, { staleNow: today2({ 'self a': 'k1', 'second a': 'j1' }) });
    ok('--meets S2: a line whose readings are the ones there today passes', bound.ok, JSON.stringify(bound));
    const reread = meets('S2', ['s'], s2(20, 20, { read: { a: 'k0' } }, { read: { a: 'j1' } }), s2(20), null, { staleNow: today2({ 'self a': 'k1', 'second a': 'j1' }) });
    ok('--meets S2: a reading read again since its round line (another key today) fails, named', !reread.ok && /read since its round line .*: self a/.test(reread.rows[0][5]), JSON.stringify(reread));
    const extra = meets('S2', ['s'], s2(20), s2(20), null, { staleNow: today2({}, { 'second h': 'j9' }) });
    ok('--meets S2: a reading there today that the held-out line did not count fails', !extra.ok && /second h/.test(extra.rows[0][5]), JSON.stringify(extra));
    const bare = meets('S2', ['s'], s2(20, 20, { read: undefined }), s2(20), null, { staleNow: clean });
    ok('--meets S2: a line that names no readings is bound to nothing and fails', !bare.ok && /self: its line names no readings/.test(bare.rows[0][5]), JSON.stringify(bare));
    const no2 = meets('S2', ['s'], [{ label: 's', home: 'hs', root: '/rs', last: { self: s2(20)[0].last.self } }], s2(20), null, { staleNow: clean });
    ok('--meets S2: no second-leg line is not measured, never a pass', !no2.ok && /no panel/.test(no2.rows[0][5]), JSON.stringify(no2));
    // (S2's tier, the person's ruling of 2026-12-15: the same apart from named gaps at 95% exact, the strict share and the
    // gaps by kind beside it; a line from before the tier was recorded reads its strict count)
    const tier = (n, of = 20, gaps = { 'no-default': 2 }) => s2(10, of, { apartFromGaps: n, gapsByKind: gaps }, { apartFromGaps: n, gapsByKind: { element: 1 } });
    const t95 = meets('S2', ['s'], tier(19), tier(19), null, { staleNow: clean }), t949 = meets('S2', ['s'], tier(19), tier(949, 1000), null, { staleNow: clean });
    ok('--meets S2: the tier at exactly 95% passes with strict at 50%, and 94.9% on the held-out set fails',
      t95.ok && !t949.ok && /held-out low/.test(t949.rows[0][5]), JSON.stringify([t95, t949]));
    ok('--meets S2: each project\'s tier share shown with its strict share beside it, leg by leg, and its gaps by kind under the table',
      t95.rows[0][1] === '95% / 95% (strict 50% / 50%)' && t95.notes[0] === 's, named gaps set aside: panel no-default 2, element 1; held-out no-default 2, element 1', JSON.stringify(t95));
    ok('--meets S2: a line with no tier count is held to its strict one (10 of 20 fails)', !meets('S2', ['s'], s2(10), s2(19), null, { staleNow: clean }).ok);
    // (report ee641144: units compared by their share of a parent of another size are counted beside the share)
    const rs = (units, px) => ({ restated: { units, px } }), rst = meets('S2', ['s'], s2(20, 20, rs(0, 0), rs(1, 0.01)), s2(20, 20, rs(2, 0.25), rs(0, 0)), null, { staleNow: clean });
    ok('--meets S2: how many units hold a restated size and the largest difference, per set and leg; a line from before it was recorded says so',
      rst.notes.some((n) => n === "s, units compared by their share of a parent of another size (no source bounds the difference, so each is counted here and in no share): panel self none / second 1, up to 0.01px; held-out self 2, up to 0.25px / second none")
      && t95.notes[1].endsWith('panel self not recorded / second not recorded; held-out self not recorded / second not recorded'), JSON.stringify([rst.notes, t95.notes]));
    ok('--meets S1: lists no gaps', !meets('S1', ['w'], fig, fig, null, { staleNow: clean }).notes.length); }
  // a line that still owes its base a component (flipped, or not drawn) never passes silently
  { const owing = (owed) => [{ label: 'o', home: 'ho', root: '/ro', last: { figma: { same: 20, of: 20, measured: 20, stale: 0, definition: 1, ...(owed && { owed }) } } }];
    const o = meets('S1', ['o'], owing(['card', 'badge']), owing(null));
    ok('--meets: a line that owes components fails, the count shown and each named', !o.ok && o.rows[0][4] === '2' && /owes badge, card/.test(o.rows[0][5]), JSON.stringify(o));
    ok('--meets: control, nothing owed passes', meets('S1', ['o'], owing([]), owing(null)).ok); }
  ok('--meets: no projects named is refused', spawnSync(process.execPath, [path.join(HERE, 'status.mjs'), '--meets', 'S1'], { encoding: 'utf8', env: menv }).status === 2);
}
// Table 3: the current stage's exit count per project × set × leg, against each one's previous reading (S2, 2026-12-18)
{ const troot = path.join(tmp, 't3'), tenv = { ...env, TOOLKIT_PROJECTS_ROOT: troot };
  const mk = (label, lines, held = []) => {
    const home = path.join(troot, label, 'figma-design-system'); fs.mkdirSync(path.join(home, 'round-trip'), { recursive: true });
    fs.writeFileSync(path.join(home, 'design-system-context.md'), '# context\n');
    fs.writeFileSync(path.join(home, 'round-trip', 'rounds.jsonl'), [...lines, ...held.map((x) => ({ ...x, set: 'held-out' }))].map(line).join('\n') + '\n');
  };
  const L = (date, leg, same, apartFromGaps, strictly, of = 30) => ({ date, leg, same, apartFromGaps, strictly, measured: of, stale: 0, of });
  mk('lib-t', [L('2026-12-01T10:00:00Z', 'self', 16, 14, 13), L('2026-12-01T10:00:00Z', 'second', 25, 24, 24),
    L('2026-12-02T10:00:00Z', 'self', 18, 15, 14), L('2026-12-02T10:00:00Z', 'second', 25, 22, 22)],
  [L('2026-12-02T10:00:00Z', 'self', 7, 7, 7, 10), L('2026-12-02T10:00:00Z', 'second', 9, 8, 8, 10)]);
  mk('lib-u', [L('2026-12-02T10:00:00Z', 'self', 29, 29, 29), { ...L('2026-12-03T10:00:00Z', 'self', 0, 0, 0), measured: 0, stale: 30 }]);
  mk('lib-v', [L('2026-12-01T10:00:00Z', 'second', 25, 25, 25), L('2026-12-02T10:00:00Z', 'second', 26, 26, 26, 31)]);
  const tp = path.join(tmp, 'plan-t3.md');
  fs.writeFileSync(tp, fs.readFileSync(plan, 'utf8').replace('## Current stage: S0', '## Current stage: S2'));
  const o = spawnSync(process.execPath, [path.join(HERE, 'status.mjs'), '--plan', tp], { encoding: 'utf8', env: tenv }).stdout, ls = o.split('\n');
  const r = (p, set, leg) => ls.find((l) => new RegExp(`^│ ${p} +│ ${set} +│ ${leg} +│`).test(l)) || '';
  ok('Table 3: under the current stage with a target, its count and target named', /^Table 3 · S2 exit count \(apartFromGaps, 95% each\)/m.test(o) && o.split('\n').every((l) => [...l].length < 80), o);
  ok('Table 3: the exit\'s own count (apartFromGaps 15, not same 18), the previous reading and the move up', /│ 14\/30 +│ 15\/30 +│ ▲1 +│ █████░░░░░ +50% +│$/.test(r('lib-t', 'panel', 'self')), r('lib-t', 'panel', 'self'));
  ok('Table 3: a move down', /│ 24\/30 +│ 22\/30 +│ ▼2 +│ ███████░░░ +73% +│$/.test(r('lib-t', 'panel', 'second')), r('lib-t', 'panel', 'second'));
  ok('Table 3: the held-out set a row of its own, no previous reading "–"', /│ – +│ 7\/10 +│ – +│ ███████░░░ +70% +│$/.test(r('lib-t', 'held-out', 'self')), r('lib-t', 'held-out', 'self'));
  ok('Table 3: a stale last reading is unmeasured, never its number; a leg never read has no row', /│ 29\/30 +│ unmeasured +│ – +│ – +│$/.test(r('lib-u', 'panel', 'self')) && !r('lib-u', 'panel', 'second') && !r('lib-u', 'held-out', 'self'), o);
  const { legShare, MEASURES } = await import('./status.mjs');
  const sh = legShare('S2', L('d', 'self', 30, 28.5, 28));
  ok('legShare: the stage\'s count, floored to a tenth, pass exact (28.5/30 is 95%)', MEASURES.S2.count === 'apartFromGaps' && sh.n === 28.5 && sh.pct === 95 && sh.pass && !legShare('S2', L('d', 'self', 30, 28.4, 28)).pass && legShare('S2', null) === null);
  const s0 = spawnSync(process.execPath, [path.join(HERE, 'status.mjs'), '--plan', plan], { encoding: 'utf8', env: tenv }).stdout;
  ok('Table 3: no move where the set\'s size changed (25/30 → 26/31)', /│ 25\/30 +│ 26\/31 +│ – +│/.test(r('lib-v', 'panel', 'second')), r('lib-v', 'panel', 'second'));
  ok('Table 3: none while the current stage has no target', !/Table 3/.test(s0), s0);
  // Table 0 under a stage with a target: the weakest leg × set any project has, as --meets judges each alone, never pooled
  const t0 = ls.find((l) => /^│ S2 /.test(l)) || '';
  ok('Table 0: S2 is the weakest leg × set (lib-t panel self 15/30, 50%), never the pooled share; moved from its lowest before (14/30, 46%)', /│ █████░░░░░ +50% │ ▲4 +│/.test(t0) && /lib-t/.test(t0) && o.split('\n').every((l) => [...l].length < 80), t0);
  const { bar } = await import('./status.mjs');
  ok('bar: a share under the target never shows it, nor one at it under it (94.96 is 94%, 95 is 95%)', / 94%$/.test(bar(94.96)) && / 95%$/.test(bar(95)) && !/█{10}/.test(bar(99.9)), `${bar(94.96)} ${bar(95)} ${bar(99.9)}`);
  const wroot = path.join(tmp, 't3w'), wh = path.join(wroot, 'lib-w', 'figma-design-system');
  fs.mkdirSync(path.join(wh, 'round-trip'), { recursive: true }); fs.writeFileSync(path.join(wh, 'design-system-context.md'), '# context\n');
  fs.writeFileSync(path.join(wh, 'round-trip', 'rounds.jsonl'), [L('2026-12-02T10:00:00Z', 'self', 142, 142, 142, 150), L('2026-12-02T10:00:00Z', 'second', 150, 150, 150, 150)].map(line).join('\n') + '\n');
  const ow = spawnSync(process.execPath, [path.join(HERE, 'status.mjs'), '--plan', tp], { encoding: 'utf8', env: { ...env, TOOLKIT_PROJECTS_ROOT: wroot } }).stdout;
  const w0 = ow.split('\n').find((l) => /^│ S2 /.test(l)) || '';
  ok('Table 0: 142/150 (94.67%) beside 150/150 shows 94%, not the pooled 97% nor a rounded 95%', / 94% │/.test(w0) && !/9[57]%/.test(w0), w0);
  // one label under two roots: the second's rows marked and its root named, never two rows of one name
  const t2root = path.join(tmp, 't3b'); fs.mkdirSync(path.join(t2root, 'lib-t', 'figma-design-system', 'round-trip'), { recursive: true });
  fs.writeFileSync(path.join(t2root, 'lib-t', 'figma-design-system', 'design-system-context.md'), '# context\n');
  fs.writeFileSync(path.join(t2root, 'lib-t', 'figma-design-system', 'round-trip', 'rounds.jsonl'), line(L('2026-12-02T10:00:00Z', 'self', 30, 30, 30)) + '\n');
  const { tables, ledgers } = await import('./status.mjs');
  process.env.TOOLKIT_PROJECTS_ROOT = troot; const one = ledgers(); delete process.env.TOOLKIT_PROJECTS_ROOT;
  const two = one.map((p) => ({ ...p })).concat([{ label: 'lib-t', root: t2root, home: path.join(t2root, 'lib-t', 'figma-design-system'), last: { self: L('d', 'self', 30, 30, 30) }, prev: {} }]);
  const dup = tables(fs.readFileSync(tp, 'utf8'), two, [], { plan: tp, exits: [] }).out;
  ok('a label under two roots: the second marked, its root named under the table', /^│ lib-t² /m.test(dup) && dup.replace(/\n  /g, " ").includes(`² under ${t2root}`) && /^│ lib-t +│/m.test(dup), dup);
}
const noPlan = spawnSync(process.execPath, [path.join(HERE, 'status.mjs')], { encoding: 'utf8', env });
// report 48dce84c: a project a run points at a worktree (TOOLKIT_WORKTREE) is read from that worktree's ledger, never the main
// checkout's older one
{
  const wt = path.join(tmp, 'wt', 'lib-a'); fs.mkdirSync(path.join(wt, 'figma-design-system', 'round-trip'), { recursive: true });
  fs.writeFileSync(path.join(wt, 'figma-design-system', 'design-system-context.md'), '# context\n');
  fs.writeFileSync(path.join(wt, 'figma-design-system', 'round-trip', 'rounds.jsonl'), line({ date: '2026-12-04T10:00:00Z', leg: 'figma', same: 10, strictly: null, measured: 10, stale: 0, of: 10 }) + '\n');
  const w = spawnSync(process.execPath, [path.join(HERE, 'status.mjs'), '--plan', plan], { encoding: 'utf8', env: { ...env, TOOLKIT_WORKTREE: `lib-a=${wt}` } }).stdout.split('\n').find((l) => /^│ lib-a /.test(l)) || '';
  ok('Table 2: a project pointed at a worktree is read from the worktree\'s ledger', /│ 10\/10 /.test(w) && !/│ 8\/10 /.test(w), w);
}
// §D 28 re-validation: the current stage shows "unvalidated" from the day it became current until its Revalidated and
// Tokens lines are written; a plan's first current stage, seen first, owes none
{
  const rp = path.join(tmp, 'reval.md');
  const today = new Date().toLocaleDateString('sv');
  const P = (cur, lines = '') => `# Plan\n## Stages\n| Stage | Goal | Measure | Exit | Today |\n|---|---|---|---|---|\n| S0 base | a | m | \`true\` | x |\n| S1 next | b | m | \`false\` | y |\n\n## Current stage: ${cur}\n${lines}`;
  const show = () => spawnSync(process.execPath, [path.join(HERE, 'status.mjs'), '--plan', rp], { encoding: 'utf8', env }).stdout;
  fs.writeFileSync(rp, P('S0', `Reports of S0 (closed ${today}): none\n`));
  ok('re-validation: a plan\'s first current stage is not shown unvalidated', /current: S0\)/.test(show()), show());
  fs.writeFileSync(rp, P('S1'));
  const un = show();
  ok('re-validation: a stage made current shows unvalidated, with what it lacks', /current: S1, unvalidated\)/.test(un) && /unvalidated: a "Revalidated/.test(un) && un.split('\n').every((l) => [...l].length < 80), un);
  fs.writeFileSync(rp, P('S1', `Revalidated (${today}): aim: a; needs: S0 done; exit: ran, before: 1; size: 1; moved: none; holds\nTokens (${today}): models: sonnet; parallel: none; trimmed: tail; clears: between pieces; budget: 200k\nReports of S1 (closed ${today}): none\n`));
  ok('re-validation: written, the stage is no longer unvalidated', /current: S1\)/.test(show()) && !/unvalidated/.test(show()), show());
}
ok('no plan named and no session: refused', noPlan.status === 2 && /plan/.test(noPlan.stderr));

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`test-status: ${n} passed`);
