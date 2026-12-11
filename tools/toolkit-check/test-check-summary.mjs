// bin/check-lib.sh: the run ends by naming every step that failed, so reading
// the last lines is enough to know what blocked a push. Run by bin/check.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const LIB = join(dirname(fileURLToPath(import.meta.url)), '../../bin/check-lib.sh');
const run = (body, env = {}) => execFileSync('sh', ['-c', `FAIL=0; . "${LIB}"; ${body}`], { encoding: 'utf8', env: { ...process.env, CI: '', ...env } });

// Two failures far apart, a pass between: the tail names both, in order.
const out = run('step "history lines fit"; bad "CHANGELOG 1.20.0 over 300"; step "a suite"; ok; step "ui-check"; bad "crash"; summary');
const tail = out.trim().split('\n').slice(-3);
assert.equal(tail[0], '== 2 FAILED (detail above each):', 'the summary counts the failures');
assert.equal(tail[1], '  - history lines fit', 'the first failure is named, though it printed first');
assert.equal(tail[2], '  - ui-check', 'the last failure is named');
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
assert.deepEqual(warnedRed.slice(-4), ['== 1 FAILED (detail above each):', '  - y', "   and 1 red on a project's own data, the same on main's toolkit: not this change's, warned:", '  - stored specs: 1 project (each named above)'], 'a red run names them after its failures');
const both = run('step "x"; skip; step "y"; bad "boom"; summary').trim().split('\n');
assert.ok(both.includes('  - y') && both.includes('  - x') && both.indexOf('  - y') < both.indexOf('  - x'), 'a red run names its skips after its failures');

const ci = run('step "browser suite"; skip "skip: no Chrome"; [ "$FAIL" = 1 ] && summary', { CI: 'true' });
assert.match(ci, /browser suite\s+FAIL/, 'in CI a skip is a failure');
assert.match(ci, /== 1 FAILED/, '…and is counted as one');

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
  console.log('ok check summary: 22 assertions');
});
