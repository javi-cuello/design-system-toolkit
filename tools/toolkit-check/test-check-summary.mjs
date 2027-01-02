// bin/check-lib.sh: the run ends by naming every step that failed, so reading
// the last lines is enough to know what blocked a push. Run by bin/check.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const LIB = join(dirname(fileURLToPath(import.meta.url)), '../../bin/check-lib.sh');
const run = (body, env = {}) => execFileSync('sh', ['-c', `FAIL=0; . "${LIB}"; ${body}`], { encoding: 'utf8', env: { ...process.env, CI: '', ...env } });

// Two failures far apart, a pass between: the tail names both, in order.
const out = run('step "history lines fit"; bad "CHANGELOG 1.20.0 over 300"; step "a suite"; ok; step "ui-check"; bad "crash"; summary');
const tail = out.trim().split('\n').slice(-8);
assert.equal(tail[0], '== 2 FAILED (detail above each):', 'the summary counts the failures');
assert.equal(tail[1], '  - history lines fit', 'the first failure is named, though it printed first');
assert.equal(tail[2], '  - ui-check', 'the last failure is named');
// (report 1a362e56: a run read from its closing line on showed a failed step's name and never what it said)
assert.deepEqual(tail.slice(3), ['   what each failure said, in brief:', '   | history lines fit:', '   |   CHANGELOG 1.20.0 over 300', '   | ui-check:', '   |   crash'], 'what each failure said comes again under the names');
const cutLong = run(`step "x"; bad "$(printf 'l%s\\n' 1 2 3 4 5 6 7 8 9)"; summary`).trim().split('\n');
assert.deepEqual(cutLong.slice(-7), ['   |   l1', '   |   l2', '   |   l3', '   |   … 3 line(s) left out …', '   |   l7', '   |   l8', '   |   l9'], 'a long one its first and last lines');
// A suite's failing cases mid-output are kept ahead of the cut, its counts last (2027-01-02: PR 110's refused note showed
// six passes and "104 passed, 2 failed", never which two). bin/check's s_suite keeps them too, at its 20.
{ const n = (p, k) => Array.from({ length: k }, (_, i) => `ok ${p}${i + 1}`), D = [...n('a', 4), 'FAIL b1', 'why b1', ...n('c', 5), 'FAIL d1', ...n('e', 4), '14 passed, 2 failed'].join('\n');
  const mid = run('step "s"; bad "$D"; summary', { D }).trim().split('\n'), from = mid.indexOf('   | s:');
  assert.deepEqual(mid.slice(from + 1), ['   |   ok a1', '   |   ok a2', '   |   … 2 line(s) left out …', '   |   FAIL b1', '   |   … 6 line(s) left out …', '   |   FAIL d1', '   |   … 3 line(s) left out …', '   |   ok e4', '   |   14 passed, 2 failed'], 'a failing step keeps its FAIL lines from the middle');
  assert.equal(run('printf "%s\\n" "$D" | keep_lines 20', { D }).trim(), D, 'under the budget a detail is whole'); }
{ const { summaryNames } = await import('../shared/land.mjs'), { CHECK_TAIL } = await import('../claude-hooks/gates.mjs');
  const red = run('step "x"; bad "green\n== 3 FAILED\n  - other"; summary'), from = red.split('\n').findIndex((l) => new RegExp(CHECK_TAIL).test(l) && /^==.*above/.test(l));
  assert.deepEqual(summaryNames(red), ['x'], 'a land still reads the failed names alone');
  assert.ok(red.split('\n').slice(from).join('\n').includes('|   green'), 'and the filter the gate advises shows the detail'); }
assert.ok(!/a suite/.test(tail.join('\n')), 'a step that passed is not listed');
assert.ok(out.indexOf('CHANGELOG 1.20.0 over 300') < out.indexOf('== 2 FAILED'), 'the detail stays above the summary');

// A suite that could not run (exit 77) is a skip: its step says "skip", never "ok", and the last lines name it.
const skipped = run('step "a suite"; ok; step "browser suite"; skip "skip: no Chrome"; green').trim().split('\n');
assert.match(skipped[1], /^browser suite\s+skip \(\d+s\)$/, 'a skipped step says skip, not ok');
assert.equal(skipped[2], '  skip: no Chrome', 'its reason is shown under it');
assert.equal(skipped.at(-2), 'green, 1 skipped (could not run here):', 'a green run with a skip does not end on a bare "green"');
assert.equal(skipped.at(-1), '  - browser suite', 'the skip is named last');
assert.equal(run('step "a suite"; ok; green').trim().split('\n').at(-1), 'green', 'a run with no skip ends on green');
// A step run per project ("<step>: <label>") is folded to its count in the closing lines, which a commit message quotes
// and where no project is named; its own step line above still names it. A step whose name has words after the colon stays.
const per = run('step "stored specs: acme-web"; skip "no store"; step "stored specs: other-app"; skip; step "contract editor: the sample library, from bin/get"; skip; step "system MCP: acme-web"; skip; green').trim().split('\n');
assert.deepEqual(per.slice(-4), ['green, 4 skipped (could not run here):', '  - stored specs: 2 projects (each named above)', '  - contract editor: the sample library, from bin/get', '  - system MCP: 1 project (each named above)'], 'a per-project step is counted, never named, in the closing lines');
assert.ok(per.some((l) => /^stored specs: acme-web\s+skip/.test(l)), 'and the step line above still names its project');
// A project's own red (bin/check-lib.sh project_bad, judged the same on main's toolkit) is warned in the closing lines,
// after the skips, folded per project as they are, so a green run never hides it; a red run names it after its failures.
const warnedGreen = run('step "a suite"; ok; step "page structure: acme-web"; echo warn; WARNED="page structure: acme-web\n"; step "x"; skip; green').trim().split('\n');
assert.deepEqual(warnedGreen.slice(-4), ['green, 1 skipped (could not run here):', '  - x', "   and 1 red on a project's own data, the same on main's toolkit: not this change's, warned:", '  - page structure: 1 project (each named above)'], 'a green run names its projects\' own reds last');
const warnedOnly = run('step "page structure: acme-web"; echo warn; WARNED="page structure: acme-web\n"; green').trim().split('\n');
assert.deepEqual(warnedOnly.slice(-3), ['green', "   and 1 red on a project's own data, the same on main's toolkit: not this change's, warned:", '  - page structure: 1 project (each named above)'], 'with no skip too');
const warnedRed = run('WARNED="stored specs: acme-web\n"; step "y"; bad "boom"; summary').trim().split('\n');
assert.deepEqual(warnedRed.slice(-7, -3), ['== 1 FAILED (detail above each):', '  - y', "   and 1 red on a project's own data, the same on main's toolkit: not this change's, warned:", '  - stored specs: 1 project (each named above)'], 'a red run names them after its failures');
const both = run('step "x"; skip; step "y"; bad "boom"; summary').trim().split('\n');
assert.ok(both.includes('  - y') && both.includes('  - x') && both.indexOf('  - y') < both.indexOf('  - x'), 'a red run names its skips after its failures');

const ci = run('step "browser suite"; skip "skip: no Chrome"; [ "$FAIL" = 1 ] && summary', { CI: 'true' });
assert.match(ci, /browser suite\s+FAIL/, 'in CI a skip is a failure');
assert.match(ci, /== 1 FAILED/, '…and is counted as one');

// The serial run splits each step line with tab_run, never `IFS=<tab> read`: a tab is IFS white space, so read collapsed an
// empty middle field and the next argument took its place (a step given "" then a root read the root as the empty one).
assert.equal(run(`a() { printf '<%s>' "$@"; }; tab_run a "$(printf 's_x\\t\\tthird\\t')"`), '<s_x><><third><>', 'tab_run keeps an empty field empty, in its place');
// …as the serial run does, step by step: each line's empty field kept in its place, and the frozen root a step exports put
// back after it (judged_in), so the next step reads its own (bin/check --serial runs serial_steps).
const serial = run(`s_x() { judged_in "$3"; printf '<%s>' "$@"; printf ' root=%s\\n' "\${TOOLKIT_PROJECTS_ROOT-unset}"; }
  serial_steps 3<<EOF
$(printf -- '-\ts_x\tlabel\t\t/frozen\n-\ts_x\t\tsecond\t')
EOF`, { TOOLKIT_PROJECTS_ROOT: '' }).trim().split('\n');
assert.deepEqual(serial, ['<label><></frozen> root=/frozen', '<><second><> root='], 'the serial run keeps an empty field in its place and puts the root back after each step');
// project_bad hands main's re-run the step's own arguments, an empty one kept: a stand-in project-red.mjs echoes them
{
  const fake = mkdtempSync(join(tmpdir(), 'pb-')); mkdirSync(join(fake, 'tools', 'toolkit-check'), { recursive: true });
  writeFileSync(join(fake, 'tools', 'toolkit-check', 'project-red.mjs'), "console.log(JSON.stringify(process.argv.slice(3))); process.exit(1);\n");
  const pb = run(`s_p() { step "p"; project_bad "red"; }; call_step s_p "lbl" "" "/frozen"; call_step s_p`, { REPO: fake });
  assert.match(pb, /\["s_p","lbl","","\/frozen"\]/, 'project_bad passes the step\'s arguments, an empty one in its place');
  assert.match(pb, /\["s_p"\]/, '…and none where the step took none');
  rmSync(fake, { recursive: true, force: true });
}
// a reading gate that skipped shows what it did judge beside what it did not, as a green one does (2026-12-26: a skip hid the rest)
{
  const own = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'bin', 'check'), 'utf8'), fn = /^s_reading_gate\(\) \{\n[\s\S]*?^\}/m.exec(own)[0];
  const said = run(`${fn}\njudged_in() { :; }\nheld() { OUT="$SAYS"; return 77; }\ncall_step s_reading_gate ""`, { CI: '', SAYS: 'x: self: 2 grew\nskip: y: not judged\nnoise' });
  assert.ok(/x: self: 2 grew/.test(said) && /skip: y: not judged/.test(said) && !/noise/.test(said), said);
}
// a gate's long red keeps its verdict, printed last: the middle is cut, never the end
const cut = run(`seq 1 100 | ends`).trim().split('\n');
assert.deepEqual([cut[0], cut[29], cut[30], cut[31], cut.at(-1), cut.length], ['1', '30', '  … 40 line(s) left out …', '71', '100', 61], 'a long output keeps its first and last 30 lines');
assert.equal(run(`seq 1 60 | ends`).trim().split('\n').length, 60, 'a short one is shown whole');

// a crashed tool's reason is its error line, never node's version line it ends on, nor a stack frame or caret (PS2 re-review:
// a crashed freeze was said as "Node.js v26")
const crash = "/x/trial.cjs:3\n  throw new Error('boom');\n  ^\n\nError: the copies could not be read\n    at Object.<anonymous> (/x/trial.cjs:3:9)\n    at node:internal/main:1:1\n\nNode.js v26.14.0\n";
assert.equal(run(`printf '%s' "$C" | last_words`, { C: crash }).trim(), 'Error: the copies could not be read', 'a crash says its error line');
assert.equal(run(`printf 'one line said\\n' | last_words`).trim(), 'one line said', 'a plain last line as it is');

// A suite with nothing to run without Chrome exits 77, never 0: run with no Chrome, each says skip to bin/check, not ok
// (2026-12-05: component-contract/test-forced-colors.mjs exited 0 there, and bin/check printed it as a pass).
import { spawnSync } from 'node:child_process';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
for (const suite of ['component-contract/test-forced-colors.mjs', 'parity/test-probe.mjs', 'parity/test-ax.mjs']) {
  const r = spawnSync('node', [join(ROOT, suite)], { encoding: 'utf8', env: { ...process.env, CHROME: '/nonexistent/chrome' } });
  assert.equal(r.status, 77, `${suite} with no Chrome must exit 77 (a skip), not ${r.status}: ${r.stdout}${r.stderr}`.slice(0, 400));
}
// The battery with no Chrome: its Figma half still runs in Node against the stand-in, and green it exits 0 with the skip line said
// (its browser half did not run); the half that ran is what the exit is about.
{ const r = spawnSync('node', [join(ROOT, 'component-contract/test-battery.mjs')], { encoding: 'utf8', env: { ...process.env, CHROME: '/nonexistent/chrome' } });
  assert.equal(r.status, 0, `the battery with no Chrome must exit 0 when its Figma half ran green: ${r.stdout}${r.stderr}`.slice(-600));
  assert.match(r.stdout, /Figma \(stand-in\) → contract: (\d+)\/\1 cases come back the same/, 'the Figma half ran, every case the same');
  assert.match(r.stdout, /^skip: no Chrome/m, 'the skipped browser half is said on a skip: line'); }

// A parallel run's names come back from the scheduler's folder; a scheduler that died names itself, never "== 0 FAILED".
import('node:fs').then(({ default: fs }) => {
  const st = fs.mkdtempSync(join((process.env.TMPDIR || '/tmp'), 'gather-'));
  fs.writeFileSync(join(st, 'failed'), 'a suite\nanother\n'); fs.writeFileSync(join(st, 'skipped'), 'browser suite\n');
  const got = run(`gather "${st}" 0; [ "$FAIL" = 1 ] && summary`).trim().split('\n');
  assert.deepEqual(got, ['== 2 FAILED (detail above each):', '  - a suite', '  - another', '   and 1 skipped (could not run here):', '  - browser suite'], 'the scheduler\'s names, each on its line, in the summary');
  const died = run(`gather "${st}/none" 1; [ "$FAIL" = 1 ] && summary`).trim().split('\n');
  assert.match(died[0], /check-parallel\.mjs\) exited 1/, 'a scheduler that died says so, as a failed step\'s detail');
  assert.deepEqual(died.slice(1), ['== 1 FAILED (detail above each):', '  - the scheduler (tools/toolkit-check/check-parallel.mjs)'], '…and is the failure the summary names');
  fs.rmSync(st, { recursive: true, force: true });
  console.log('ok check summary: 30 assertions');
});
