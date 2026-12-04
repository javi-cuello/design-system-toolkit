#!/usr/bin/env node
// status.mjs on a made-up plan, state folder and projects root: the three tables from stored readings only, a measure
// with no stored source said "not measured", the change since the last run, and a stage's exit run and logged.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-status-')));
const state = path.join(tmp, 'state'), root = path.join(tmp, 'projects');
fs.mkdirSync(state);
const env = { ...process.env, TOOLKIT_STATE_DIR: state, TOOLKIT_PROJECTS_ROOT: root };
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
  { date: '2026-12-02T10:00:00Z', leg: 'figma', same: 1, strictly: null, measured: 5, stale: 0, of: 5, set: 'held-out' },
  { date: '2026-12-02T10:00:00Z', leg: 'self', same: 4, strictly: 3, measured: 10, stale: 0, of: 10 },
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
ok('every line is under 80 columns', rows.every((l) => [...l].length < 80), rows.filter((l) => [...l].length >= 80).join('\n'));
ok('box borders, a rule between rows', /┌─/.test(out) && /├─/.test(out) && /└─/.test(out));
const row = (id) => rows.find((l) => new RegExp(`^│ ${id} `).test(l)) || '';
ok('every stage of the plan is a row of Table 0', ['S0', 'S1', 'S2', 'S2b'].every((s) => row(s)), out);
ok('a measure with no stored source says so, and what it would measure', /not measured/.test(row('S0')) && /coverage cells/.test(row('S0')) && !/\d+%/.test(row('S0')), row('S0'));
ok('S1: the Figma leg\'s panel lines, held-out left out (8+6 of 20)', /█+░+ +70%/.test(row('S1')) && /2026-11-30/.test(row('S1')), row('S1'));
ok('S2: strictly, a stale leg counts as not read (3 of 10, one of four legs read)', /30%/.test(row('S2')) && /1\/4 read/.test(row('S2')), row('S2'));
ok('no reading at all: not measured', /not measured/.test(row('S2b')), row('S2b'));
ok('the first run has no change to show', !rows.some((l) => /^│ S\d/.test(l) && /[▲▼]/.test(l)));
ok('Table 1: the current stage\'s fronts only', /F0/.test(out) && /F1/.test(out) && !/F9/.test(out) && !/Not a front/.test(out));
const t2 = (p) => rows.find((l) => l.startsWith(`│ ${p} `)) || '';
ok('Table 2: a project per stored ledger, none for a project without', t2('lib-a') && t2('app-b') && !t2('no-readings'));
ok('Table 2: a leg read is same/of, one never read "–"', /│ 8\/10 +│ 4\/10 +│ – +│ – +│ 60% +│/.test(t2('lib-a')), t2('lib-a'));
ok('Table 2: a stale leg reads unmeasured, never its old number, and its stale count shows', /6\/10 +│ unmeasured/.test(t2('app-b')) && /│ +7 +│$/.test(t2('app-b')), t2('app-b'));

// a new reading moves the measure: the next run shows the change since this one
fs.appendFileSync(path.join(root, 'app-b', 'figma-design-system', 'round-trip', 'rounds.jsonl'), line({ date: '2026-12-04T10:00:00Z', leg: 'figma', same: 9, strictly: null, measured: 10, stale: 0, of: 10 }) + '\n');
const second = run().stdout.split('\n').find((l) => /^│ S1 /.test(l)) || '';
ok('the change since the last run, in points', /85%/.test(second) && /▲15/.test(second), second);

// a stage's exit: run from the plan's Exit cell, its code logged
const exits = path.join(state, 'toolkit-stage-exits.jsonl');
const pass = run('--exit', 'S0');
ok('an exit that passes: 0, logged', pass.status === 0 && JSON.parse(fs.readFileSync(exits, 'utf8').trim().split('\n').pop()).code === 0, pass.stderr);
const fail = run('--exit', 'S1');
const last = JSON.parse(fs.readFileSync(exits, 'utf8').trim().split('\n').pop());
ok('an exit that fails: its code, logged', fail.status === 3 && last.stage === 'S1' && last.code === 3 && last.command === 'exit 3');
const none = run('--exit', 'S2');
ok('a stage whose Exit names no command is refused, nothing logged', none.status === 2 && /no command/.test(none.stderr) && fs.readFileSync(exits, 'utf8').trim().split('\n').length === 2);
ok('an unknown stage is refused', run('--exit', 'S9').status === 2);
const noPlan = spawnSync(process.execPath, [path.join(HERE, 'status.mjs')], { encoding: 'utf8', env });
ok('no plan named and no session: refused', noPlan.status === 2 && /plan/.test(noPlan.stderr));

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`test-status: ${n} passed`);
