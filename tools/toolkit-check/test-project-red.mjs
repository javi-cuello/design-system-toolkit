// A project-data step's red, judged against main's toolkit over the same project (bin/check-lib.sh project_bad,
// tools/toolkit-check/project-red.mjs): red on both with the same failures warns and never blocks; red only on the
// branch, a failure line main does not print, or a step main's toolkit cannot run or skips, blocks, each said why.
// A stand-in toolkit in a temp repo: its bin/check sources this tree's check-lib.sh and runs one step, s_structure,
// whose failure lines are the project's (fail.txt in a project folder outside the repo) plus the toolkit tree's own
// (extra.txt). Its origin/main is the base commit, so main's toolkit is that commit's tree.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const LIB = path.join(HERE, '..', '..', 'bin', 'check-lib.sh');
const JUDGE = path.join(HERE, 'project-red.mjs');
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'project-red-')));
process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true })); // a failed case too
const git = (dir, ...a) => execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

// the step as bin/check's own steps are written, and bin/check's --step dispatch (its state files included)
const CHECK = (withStep, { plain = false } = {}) => `#!/bin/sh
REPO="$(cd "$(dirname "$0")/.." && pwd)"; cd "$REPO"
FAIL=0
. "$REPO/bin/check-lib.sh"
${withStep ? `s_structure() {
    label=$1; home=$2
    step "page structure: $label"
    [ -f "$home/skip.txt" ] && [ -f skip-here.txt ] && { skip "no Chrome"; return 0; }
    # hang-here.txt: main's run starts a child of its own and never ends (its group must be stopped, the child too)
    [ -f hang-here.txt ] && { sleep 300 & echo $! > "$home/sleeper.pid"; wait; }
    # once.txt: this tree's step is red the first time alone; then.txt says what the second run does
    if [ -f once.txt ] && [ ! -f "$home/seen" ]; then : > "$home/seen"; project_bad "a wait ran out" "a wait ran out"; return 0; fi
    [ -f then.txt ] && case "$(cat then.txt)" in skip) skip "no Chrome"; return 0 ;; hang) sleep 300 ;; esac
    # silent.txt: the step fails with nothing to say
    [ -f "$home/silent.txt" ] && { project_bad "" ""; return 0; }
    # this tree's own finding first (extra.txt), above the project's; hide.txt drops the project's last line (a check lost)
    OUT=$(cat extra.txt "$home/fail.txt" 2>/dev/null)
    [ -f hide.txt ] && OUT=$(printf '%s\n' "$OUT" | sed '$d')
    [ -z "$OUT" ] && { ok; return 0; }
    # what a real build log carries around its finding, different on every run: a temp folder, a clock time, a duration
    # (named as Linux's mktemp -d names it, in $TMPDIR, on macOS too: /tmp/tmp.XXXX on a Linux runner)
    D="\${TMPDIR:-/tmp}"; T=$(mktemp -d "\${D%/}/tmp.XXXXXXXXXX"); rmdir "$T"
    OUT="$(date +%H:%M:%S) [build] directory: $T/
  built in $$ms
$OUT
    at file://$REPO/chunk.mjs:1:2"
    # the detail shown is the last lines, as the real steps' tail -8: the whole output goes beside it
    ${plain ? 'bad "$(printf \'%s\\n\' "$OUT" | tail -3)"' : 'project_bad "$(printf \'%s\\n\' "$OUT" | tail -3)" "$OUT"'}
}` : ''}
case "$1" in --step) shift
    case "\${1:-}" in s_*) ;; *) echo "bin/check --step: no step $1" >&2; exit 2 ;; esac
    command -v "$1" >/dev/null || { echo "bin/check --step: no step $1" >&2; exit 2; }
    call_step "$@"
    printf '%s' "$FAILED" > "$TOOLKIT_CHECK_STATE.failed"; printf '%s' "$SKIPPED" > "$TOOLKIT_CHECK_STATE.skipped"; printf '%s' "$WARNED" > "$TOOLKIT_CHECK_STATE.warned"
    exit $FAIL ;;
esac
`;

let n = 0;
/* A stand-in toolkit: base commit (origin/main) with `base` files, then HEAD with `head` files; a project folder with `project` files. */
function fixture(name, { base = {}, head = { 'other.txt': 'a change' }, project = {}, baseStep = true, olderMain = false, plainMain = false }) {
  const repo = path.join(tmp, name), proj = path.join(tmp, `${name}-project`);
  fs.mkdirSync(path.join(repo, 'bin'), { recursive: true }); fs.mkdirSync(path.join(repo, 'tools', 'toolkit-check'), { recursive: true }); fs.mkdirSync(proj);
  git(repo, 'init', '-q', '-b', 'main');
  git(repo, 'config', 'user.email', 't@t'); git(repo, 'config', 'user.name', 't');
  fs.copyFileSync(LIB, path.join(repo, 'bin', 'check-lib.sh'));
  // the judge, through a shim: the module under test runs on this stand-in repo
  fs.writeFileSync(path.join(repo, 'tools', 'toolkit-check', 'project-red.mjs'), `import { cli } from ${JSON.stringify(pathToFileURL(JUDGE).href)};\nprocess.exitCode = await cli(process.argv.slice(2));\n`);
  const write = (files) => { for (const [f, v] of Object.entries(files)) if (v === null) fs.rmSync(path.join(repo, f), { force: true }); else fs.writeFileSync(path.join(repo, f), v); };
  fs.writeFileSync(path.join(repo, 'bin', 'check'), CHECK(baseStep, { plain: plainMain }), { mode: 0o755 });
  // a main from before the judge: its project_bad keeps no whole output
  const lib = fs.readFileSync(LIB, 'utf8'), keep = '    [ -n "${TOOLKIT_CHECK_FULL:-}" ] && printf \'%s\' "${2:-}" > "$TOOLKIT_CHECK_FULL"\n';
  assert.ok(lib.includes(keep), 'check-lib.sh keeps main\'s whole output as this test expects');
  if (olderMain) fs.writeFileSync(path.join(repo, 'bin', 'check-lib.sh'), lib.replace(keep, ''));
  write(base);
  git(repo, 'add', '-A'); git(repo, 'commit', '-qm', 'base');
  git(repo, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
  fs.writeFileSync(path.join(repo, 'bin', 'check'), CHECK(true), { mode: 0o755 });
  fs.copyFileSync(LIB, path.join(repo, 'bin', 'check-lib.sh'));
  write(head);
  git(repo, 'add', '-A'); git(repo, 'commit', '-qm', 'head', '--allow-empty');
  for (const [f, v] of Object.entries(project)) fs.writeFileSync(path.join(proj, f), v);
  // the project is a repo of its own, so its commit is said
  git(proj, 'init', '-q'); git(proj, 'add', '-A'); git(proj, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'p', '--allow-empty');
  return { repo, proj, sha: git(proj, 'rev-parse', '--short=11', 'HEAD') };
}
function step({ repo, proj }, env = {}) {
  const st = path.join(tmp, `st-${n++}`);
  const r = spawnSync('sh', [path.join(repo, 'bin', 'check'), '--step', 's_structure', 'acme', proj], { cwd: repo, encoding: 'utf8',
    env: { ...process.env, TOOLKIT_CHECK_STATE: st, TOOLKIT_CHECK_ON_BASE: '', CI: '', ...env } });
  const read = (f) => { try { return fs.readFileSync(st + f, 'utf8'); } catch { return ''; } };
  return { code: r.status, out: r.stdout + r.stderr, failed: read('.failed'), warned: read('.warned') };
}
const worktreesLeft = (repo) => git(repo, 'worktree', 'list').split('\n').length;

// Red on both, the same failure: the project's own red. A warning naming the project, the step and its commit; no block.
const both = fixture('both', { project: { 'fail.txt': 'the page list for F is keyed by different identities of one file\n' } });
const b = step(both);
assert.equal(b.code, 0, `red on main too, the same lines (a temp folder, a time, a duration and a stack frame apart): not a block\n${b.out}`);
assert.match(b.out, /^page structure: acme\s+warn \(\d+s\)$/m, 'the step says warn, never ok or FAIL');
assert.match(b.out, new RegExp(`acme's own red, at its commit ${both.sha}`), 'the project and its commit are named');
assert.match(b.out, /the same on main's toolkit at [0-9a-f]{8}/, 'and how it was judged: main\'s toolkit, by commit');
assert.match(b.out, /keyed by different identities/, 'the failure itself stays shown');
assert.equal(b.failed, '', 'nothing failed');
assert.equal(b.warned, 'page structure: acme\n', 'the step is recorded as warned, for the closing lines');
assert.equal(worktreesLeft(both.repo), 1, 'main\'s toolkit was checked out in a worktree that is gone');

// Red once here by chance, green on main: run once more here, and passed where it is green then, never a warning (after-main tags no warned tip).
const CHANCE = 'a step red once, then green when run once more, passes and shows its first red';
const once = fixture('once', { head: { 'once.txt': '' } }), c1 = step(once);
assert.equal(c1.code, 0, `${CHANCE}\n${c1.out}`);
assert.match(c1.out, /^page structure: acme\s+ok \(\d+s\)$/m, CHANCE);
assert.match(c1.out, /green here when run once more: red by chance[^\n]*\n\s+a wait ran out/, CHANCE);
assert.equal(c1.failed + c1.warned, '', CHANCE); assert.equal(worktreesLeft(once.repo), 1, CHANCE);
// …a second run that skips, or never ends, shows nothing: a block
for (const [then, said, limits] of [['skip', /skipped when run once more/, [0]], ['hang', /not run to its end when run once more/, [6, 30]]]) {
  // (main's run comes first in the same time: on a slow machine 6 s may end in it, so asked again with 30)
  let r; for (const s of limits) if (!r || !said.test(r.out)) r = step(fixture(`once-${then}-${s}`, { head: { 'once.txt': '', 'then.txt': then } }), s ? { TOOLKIT_CHECK_STEP_CEILING_MS: String(s * 1000), TOOLKIT_STEP_STARTED: String(Math.floor(Date.now() / 1000)) } : {});
  assert.equal(r.code, 1, `a second run that does not pass: a block (${then})\n${r.out}`); assert.match(r.out, said);
}
console.log(`ok ${CHANCE}`);

// Red only on the branch: the change made it red. Blocks.
const only = fixture('only', { head: { 'extra.txt': 'a check this change broke\n' } });
const o = step(only);
assert.equal(o.code, 1, `red here, green on main: a block\n${o.out}`);
assert.match(o.out, /FAIL \(\d+s\)/);
assert.match(o.out, /green on main's toolkit at [0-9a-f]{8}: this change's red, and red again when run once more/, 'said why it blocks');
assert.equal(o.failed, 'page structure: acme\n');
assert.equal(o.warned, '');

// Red on both, but this tree prints a failure main does not: the change made it worse. Blocks, naming the new line.
const worse = fixture('worse', { project: { 'fail.txt': 'the project\'s own failure\n' }, head: { 'extra.txt': 'a new failure from this change\n' } });
const w = step(worse);
assert.equal(w.code, 1, `a failure line main does not print: a block\n${w.out}`);
assert.match(w.out, /red on main's toolkit at [0-9a-f]{8} too, but not the same red: 1 failure line not there/, 'said why it blocks');
assert.match(w.out, /\+ a new failure from this change/, 'the new line is named');
assert.equal(w.warned, '');

// A failure above the last lines shown, with the project's own many lines below it: the whole output is compared, so
// it blocks though the shortened detail is the same on both.
const above = fixture('above', { project: { 'fail.txt': 'own 1\nown 2\nown 3\nown 4\n' }, head: { 'extra.txt': 'a regression listed first\n' } });
const ab = step(above);
assert.equal(ab.code, 1, `a new line above the shown window: a block\n${ab.out}`);
assert.match(ab.out, /\+ a regression listed first/, 'the new line is named');

// Fewer failures than main: a check this change dropped reads as a fix. Not the same red, so it blocks, said.
const fewer = fixture('fewer', { project: { 'fail.txt': 'own 1\nown 2\n' }, head: { 'hide.txt': '' } });
const fw = step(fewer);
assert.equal(fw.code, 1, `a line fewer than main: a block\n${fw.out}`);
assert.match(fw.out, /1 of main's not here/);
assert.match(fw.out, /- own 2/);

// A main from before the judge keeps no whole output: the shortened details are compared, and it says so.
const older = fixture('older', { olderMain: true, project: { 'fail.txt': 'own 1\n' } });
const ol = step(older);
assert.equal(ol.code, 0, `an older main, the same red: a warning\n${ol.out}`);
assert.match(ol.out, /compared on the shortened detail: main's toolkit at [0-9a-f]{8} is from before the whole-output compare/, 'said');

// A main that keeps whole outputs but whose step failed through plain bad: said as that, never as an older main.
const plainM = fixture('plain', { plainMain: true, project: { 'fail.txt': 'own 1\n' } });
const pm = step(plainM);
assert.equal(pm.code, 0, `the same red, main's shortened detail: a warning\n${pm.out}`);
assert.match(pm.out, /s_structure on main's toolkit at [0-9a-f]{8} failed outside project_bad, so it kept no whole output/, 'said what happened');

// Both sides fail with nothing to say: nothing to compare is never the same red.
const silent = fixture('silent', { project: { 'silent.txt': '' } });
const si = step(silent);
assert.equal(si.code, 1, `red on both with no lines: a block\n${si.out}`);
assert.match(si.out, /neither side printed a failure line to compare/);

// Main's run past what is left of the step's ceiling: its whole process group is stopped, a child it started too.
const hang = fixture('hang', { base: { 'hang-here.txt': '' }, head: { 'hang-here.txt': null }, project: { 'fail.txt': 'own 1\n' } });
// (a slow machine may not have started the child in 3 s, which says nothing of whether it is stopped: asked again with 15)
const up = path.join(hang.proj, 'sleeper.pid');
let hg; for (const s of [3, 15]) if (!fs.existsSync(up)) { if (hg) console.log('(no child had started in 3 s: asked again with 15)'); hg = step(hang, { TOOLKIT_CHECK_STEP_CEILING_MS: String(s * 1000), TOOLKIT_STEP_STARTED: String(Math.floor(Date.now() / 1000)) }); }
assert.equal(hg.code, 1, `main's run timed out: a block\n${hg.out}`);
assert.match(hg.out, /whole process group stopped/);
const sleeper = +fs.readFileSync(up, 'utf8');
const aliveP = (p) => { try { process.kill(p, 0); return true; } catch { return false; } };
for (let i = 0; i < 20 && aliveP(sleeper); i++) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
const stillAlive = aliveP(sleeper); if (stillAlive) process.kill(sleeper, 'SIGKILL');
assert.ok(!stillAlive, 'the child main\'s run started is stopped with it');

// Every red in a per-project step goes through project_bad, the unreadable layout of library_or_skip included.
const real = fs.readFileSync(path.join(HERE, '..', '..', 'bin', 'check'), 'utf8');
for (const f of ['s_structure', 's_mcp', 's_specs', 's_editor', 'library_or_skip']) {
  // (a one-line function ends on its own line; the rest at the first closing brace at a line's start)
  const at = real.indexOf(`${f}() {`), first = real.slice(at, real.indexOf('\n', at));
  const body = /\}\s*$/.test(first) ? first : real.slice(at, real.indexOf('\n}', at) + 2);
  assert.ok(at >= 0 && !/(^|[^_])\bbad "/.test(body), `${f}: a plain bad, which one project's own red would turn into every land's`);
}

// This tree is main's toolkit itself (nothing of its own): its red is the project's, said, with no second run.
const same = fixture('same', { head: {}, project: { 'fail.txt': 'own 1\n' } });
const sm = step(same);
assert.equal(sm.code, 0, `main's own tree: a warning\n${sm.out}`);
assert.match(sm.out, /this tree is main's toolkit at [0-9a-f]{8} itself/);

// At main's own tip the base is given: a red since it blocks, and one that was there too is the project's.
const tip = fixture('tip', { head: { 'extra.txt': 'a check this merge broke\n' } }), green = git(tip.repo, 'rev-parse', 'HEAD^');
git(tip.repo, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
assert.equal(step(tip).code, 0, 'with no base given the tip is compared with itself');
const since = step(tip, { TOOLKIT_CHECK_BASE: green });
assert.equal(since.code, 1, `red since the base given: a block\n${since.out}`);
assert.match(since.out, new RegExp(`green on main's toolkit at ${green.slice(0, 8)}`));
for (const none of ['no-such-commit', '', 'HEAD']) { const r = step(tip, { TOOLKIT_CHECK_BASE: none }); assert.equal(r.code, 1, `a base that is no commit before the tip excuses nothing: "${none}"`); assert.match(r.out, /not judged: TOOLKIT_CHECK_BASE=.* is (?:not a commit here|the tip itself)/, 'and the reason is said'); }
assert.equal(step(only, { TOOLKIT_CHECK_BASE: 'HEAD' }).code, 1, 'a branch that names its own tip is judged from main all the same');
const again = fixture('again', { base: { 'extra.txt': 'a failure main has mended\n' }, head: { 'extra.txt': null } }), old = git(again.repo, 'rev-parse', 'HEAD^');
git(again.repo, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
fs.writeFileSync(path.join(again.repo, 'extra.txt'), 'a failure main has mended\n'); git(again.repo, 'add', '-A'); git(again.repo, 'commit', '-qm', 'it is back');
assert.equal(step(again, { TOOLKIT_CHECK_BASE: old }).code, 1, 'nor does an older commit excuse a branch what main has mended since');
git(again.repo, 'reset', '-q', '--hard', 'HEAD^'); fs.writeFileSync(path.join(again.repo, 'extra.txt'), 'a failure main has mended\n');
assert.equal(step(again, { TOOLKIT_CHECK_BASE: old }).code, 1, 'nor work uncommitted at main\'s tip');
git(again.repo, 'add', '-A'); git(again.repo, 'commit', '-qm', 'it is back on main'); git(again.repo, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
assert.equal(step(again, { TOOLKIT_CHECK_BASE: old }).code, 0, 'at main\'s tip the same commit is a base');
assert.equal(step(again, { TOOLKIT_CHECK_BASE: git(again.repo, 'commit-tree', `${old}^{tree}`, '-p', old, '-m', 'another line') }).code, 1, 'and one beside it, that main does not hold, is none');

// What is taken out of a line is a build log's own noise, never a value a step finds.
const { lines } = await import(pathToFileURL(JUDGE).href);
assert.deepEqual([...lines('motion: duration 150ms, expected 200ms\nat Button/primary: no label\n    at run (file:///x/y.mjs:1:2)\n[vite] built in 348ms (4s)').keys()],
  ['motion: duration 150ms, expected 200ms', 'at Button/primary: no label', '[vite] built <took> <took>'], 'a found value and a finding worded "at" are kept; a frame and build times are not');

// A temp folder at /tmp (a Linux runner's os.tmpdir()) holding mktemp's /tmp/tmp.XXXX: its random name is noise, so two
// runs read the same; a path that only contains "/tmp" inside another name is never taken for it (CI, 2026-12-11).
{
  const was = process.env.TMPDIR; process.env.TMPDIR = '/tmp';
  try {
    assert.equal(os.tmpdir(), '/tmp');
    assert.deepEqual([...lines('[build] directory: /tmp/tmp.semwbDCGYX/').keys()], [...lines('[build] directory: /tmp/tmp.C1naDZ8vQL/').keys()], 'mktemp\'s random name under /tmp is taken out');
    assert.deepEqual([...lines('missing /srv/tmp/a.css\nmissing /tmp.css').keys()], ['missing /srv/tmp/a.css', 'missing /tmp.css'], 'a path that only contains /tmp is kept as it is');
    assert.deepEqual([...lines('written to /tmp/tmp.abc. done\nin /a/toolkit.', ['/a/toolkit']).keys()], ['written to <tmp>/… done', 'in <toolkit>.'], 'a path ending a sentence is still a path');
    assert.notDeepEqual([...lines('/tmp/x.mjs: no label').keys()], [...lines('/tmp/x.mjs: no label on Button').keys()], 'what follows the folder is still compared');
  } finally { if (was === undefined) delete process.env.TMPDIR; else process.env.TMPDIR = was; }
}

// Main's toolkit cannot run the step (its bin/check has no such step): not judged, so it blocks, said why.
const cant = fixture('cant', { baseStep: false, project: { 'fail.txt': 'the project\'s own failure\n' } });
const c = step(cant);
assert.equal(c.code, 1, `main cannot run it: a block\n${c.out}`);
assert.match(c.out, /main's toolkit at [0-9a-f]{8} could not run s_structure/, 'said why');
assert.match(c.out, /no step s_structure/, 'with main\'s own reason');
assert.equal(c.warned, '');

// Main's toolkit skips it (no Chrome there): nothing to compare, so it blocks, said why.
const skips = fixture('skips', { base: { 'skip-here.txt': '' }, head: { 'skip-here.txt': null }, project: { 'fail.txt': 'the project\'s own failure\n', 'skip.txt': '' } });
const s = step(skips);
assert.equal(s.code, 1, `main skipped it: a block\n${s.out}`);
assert.match(s.out, /main's toolkit at [0-9a-f]{8} skipped s_structure/, 'said why');

// Run as main's toolkit itself (the judge's own run), a red is a plain red: no judging of main against itself.
const self = spawnSync('sh', ['-c', `FAIL=0; . "${LIB}"; STEP_FN=s_x; step "page structure: acme"; project_bad "boom"; echo "FAIL=$FAIL"`], { encoding: 'utf8', env: { ...process.env, TOOLKIT_CHECK_ON_BASE: '1', CI: '' } });
assert.match(self.stdout, /FAIL \(\d+s\)\nboom\nFAIL=1/, 'on main\'s toolkit itself, project_bad is bad');

// Progress lines are never failure lines: a docs build waiting on the engine's lock, or a build's timed progress line
// with no error in it, differs between two runs of the same red (a land, 2026-12-15: page structure judged "not the same
// red" on one wait line). A build line that reports an error still counts.
{
  const { lines } = await import('./project-red.mjs');
  const a = lines('docs build: another build holds the engine; waiting\n05:10:42 [build] mode: "static"\nthe real failure\n');
  const b = lines('05:11:07 [build] Collecting build info...\nthe real failure\n');
  assert.deepEqual([...a.keys()], [...b.keys()], 'progress lines dropped on both sides');
  assert.ok([...lines('05:10:42 [vite] error: x not found\n').keys()].some((l) => /error/.test(l)), 'a build line reporting an error is kept');
  // (review 2026-12-15, finding 5: a build line that carries a result is a finding, not progress)
  const kept = (t) => [...lines(`05:10:42 ${t}\n`).keys()].length === 1;
  assert.ok(kept('[build] 12 page(s) built') && !lines('05:10:42 [build] 12 page(s) built').has([...lines('05:10:42 [build] 11 page(s) built').keys()][0]), 'a page count is kept, so 12 and 11 differ');
  assert.ok(kept('[vite] [postcss] Unexpected }'), 'a problem line from vite is kept');
  // (a land of PS3: page structure's header named the copy two ways) where the project was read is never a finding
  assert.deepEqual([...lines('acme at 1a2b3c4d5e6, its site built from this tree\n').keys()], [...lines('acme as frozen for this run, its site built from this tree\n').keys()], 'the header, however it names the read, is one line');
  assert.ok(!kept('[vite] built in 348ms') && !kept('[build] mode: "static"') && !kept('[build] Building static entrypoints...'), 'pure progress is dropped');
}

// PS3, project separation: over a land's frozen root, the base tree's own run of the step left a record of it over the
// copy (call_step's record_step), so a red is judged against the record, never a re-run; a base with no record is run,
// and that run records itself, so the next judge reads it. The stand-in frozen root is a repo with the freeze's meta
// file and one copy, acme, whose context document names the root as a freeze points it there.
let fz = 0;
function frozenRoot(files) {
  const r = path.join(tmp, `frozen-${fz++}`), home = path.join(r, 'acme');
  fs.mkdirSync(home, { recursive: true });
  fs.writeFileSync(path.join(home, 'design-system-context.md'), `home: ${home}\n`);
  for (const [f, v] of Object.entries(files)) fs.writeFileSync(path.join(home, f), v);
  git(r, 'init', '-q'); git(r, 'add', '-A'); git(r, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'frozen');
  fs.writeFileSync(path.join(r, '.git', 'toolkit-frozen.json'), '{}');
  return r;
}
const frozenStep = (repo, root, env = {}, cwd = repo) => {
  const st = path.join(tmp, `st-${n++}`);
  const r = spawnSync('sh', [path.join(cwd, 'bin', 'check'), '--step', 's_structure', 'acme', path.join(root, 'acme'), root], { cwd, encoding: 'utf8',
    env: { ...process.env, TOOLKIT_CHECK_STATE: st, TOOLKIT_CHECK_ON_BASE: '', CI: '', TOOLKIT_PROJECTS_ROOT: root, ...env } });
  return { code: r.status, out: r.stdout + r.stderr };
};
/* A land's integration run, which becomes main: a commit on origin/main, its red judged by a real run of origin/main
   (seen twice), so warned and recorded where RECORDS points; then pushed (origin/main moved to it) and merged into the
   branch, whose merge base it becomes. */
function baseRun(repo, root, records) {
  const wt = path.join(tmp, `base-wt-${n++}`);
  git(repo, 'worktree', 'add', '-q', '--detach', wt, 'origin/main');
  try {
    fs.writeFileSync(path.join(wt, 'landed.txt'), `a land ${n}\n`);
    git(wt, 'add', '-A'); git(wt, 'commit', '-qm', 'a land');
    const r = frozenStep(repo, root, { TOOLKIT_PROJECT_RED_RECORDS: records }, wt);
    // (its warning from a real run of origin/main: never a record nor main's own tree, the sixth review)
    assert.doesNotMatch(r.out, /no re-run|itself/, `the land's red was judged by running main\n${r.out}`);
    git(repo, 'update-ref', 'refs/remotes/origin/main', git(wt, 'rev-parse', 'HEAD'));
    git(repo, 'merge', '-q', '--no-edit', 'origin/main');
    return r;
  } finally { git(repo, 'worktree', 'remove', '--force', wt); }
}
const recordsIn = (d) => { try { return fs.readdirSync(d).length; } catch { return 0; } };
{
  // the same red, recorded by the base: judged against the record, said so, and no worktree of main made
  const fx = fixture('rec-same', {}), root = frozenRoot({ 'fail.txt': 'the project\'s own failure\n' }), records = path.join(tmp, 'records-same');
  const br = baseRun(fx.repo, root, records);
  assert.equal(br.code, 0, `the base's run is red over the copy, warned as its own\n${br.out}`);
  assert.equal(recordsIn(records), 1, `the base's run recorded its result\n${br.out}`);
  const h = frozenStep(fx.repo, root, { TOOLKIT_PROJECT_RED_RECORDS: records });
  assert.equal(h.code, 0, `the same red as the base's record: a warning, with no re-run\n${h.out}`);
  assert.match(h.out, /the same on main's toolkit at [0-9a-f]{8} \(its record of [\d-]+ [\d:]+, no re-run\)/, 'said judged by the record');
  assert.equal(worktreesLeft(fx.repo), 1, 'no worktree of main was made');
  // main's toolkit itself, red: warned with nothing run beside it, seen once, so never recorded (the fifth review)
  { const mi = fixture('rec-main-itself', { head: {} }), rmi = path.join(tmp, 'records-main-itself');
    git(mi.repo, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
    const r = frozenStep(mi.repo, root, { TOOLKIT_PROJECT_RED_RECORDS: rmi });
    assert.match(r.out, /this tree is main's toolkit at [0-9a-f]{8} itself/, `warned as main itself\n${r.out}`);
    assert.equal(recordsIn(rmi), 0, 'a red seen once on main itself is not recorded'); }
  // a later freeze of the same copy, in another folder: the same content, so the same record
  const root2 = frozenRoot({ 'fail.txt': 'the project\'s own failure\n' });
  const h2 = frozenStep(fx.repo, root2, { TOOLKIT_PROJECT_RED_RECORDS: records });
  assert.match(h2.out, /no re-run/, `a second freeze of the copy, in another folder, finds the record\n${h2.out}`);
  // a new failure line on the branch: not the same red as the record, so main is run again, and it blocks
  const wx = fixture('rec-worse', { head: { 'extra.txt': 'a new failure from this change\n' } }), rw = path.join(tmp, 'records-worse');
  baseRun(wx.repo, root, rw);
  const w = frozenStep(wx.repo, root, { TOOLKIT_PROJECT_RED_RECORDS: rw });
  assert.equal(w.code, 1, `a line the record lacks: a block\n${w.out}`);
  assert.match(w.out, /not the same red: 1 failure line not there.*\n\+ a new failure from this change/s, 'the new line named');
  assert.doesNotMatch(w.out, /no re-run/, 'judged by main\'s run, not the record');
  // the base green over the copy: a record only spares a re-run, so main is run again, and it blocks
  const gx = fixture('rec-green', { head: { 'extra.txt': 'a check this change broke\n' } }), clean = frozenRoot({}), rg = path.join(tmp, 'records-green');
  assert.equal(baseRun(gx.repo, clean, rg).code, 0, 'the base is green over the clean copy');
  const g = frozenStep(gx.repo, clean, { TOOLKIT_PROJECT_RED_RECORDS: rg });
  assert.equal(g.code, 1, `green in the record: a block\n${g.out}`);
  assert.match(g.out, /green on main's toolkit at [0-9a-f]{8}: this change's red/, 'said why');
  assert.doesNotMatch(g.out, /no re-run/, 'a green record is never trusted to block: main is run again (the third review: a record does not hold the machine\'s Chrome or installs)');
  // another copy's content (a commit of its own): no record, so main is run as before; main's red there is seen once, so
  // not recorded (the fourth review: a flake seen once must never spare a later re-run), the branch's warned one is
  const other = frozenRoot({ 'fail.txt': 'the project\'s own failure\n', 'more.txt': 'x\n' }), ro = path.join(tmp, 'records-miss');
  const m = frozenStep(fx.repo, other, { TOOLKIT_PROJECT_RED_RECORDS: ro });
  assert.equal(m.code, 0, `no record: main re-run, the same red\n${m.out}`);
  assert.doesNotMatch(m.out, /no re-run/, 'judged by a re-run');
  assert.equal(recordsIn(ro), 1, 'the branch\'s warned red recorded, main\'s red seen once not');
  const m2 = frozenStep(fx.repo, other, { TOOLKIT_PROJECT_RED_RECORDS: ro });
  assert.doesNotMatch(m2.out, /no re-run/, `main\'s red seen once spares no re-run\n${m2.out}`);
  // (the review of PS3) a file of the copy outside the label's folder (its code repo under _repos) or the roots file
  // beside the root, changed: another key, so no record is read; the same content in another folder keys the same
  const { rootKey } = await import('./project-red.mjs');
  const keyed = (files, extra = {}, roots = '') => {
    const r = frozenRoot(files);
    for (const [f, v] of Object.entries(extra)) { fs.mkdirSync(path.dirname(path.join(r, f)), { recursive: true }); fs.writeFileSync(path.join(r, f), v); }
    git(r, 'add', '-A'); git(r, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'more', '--allow-empty');
    if (roots) fs.writeFileSync(`${r}.roots`, `${r}\n${roots}`);
    return rootKey(r);
  };
  const k0 = keyed({ 'a.txt': '1' }, { '_repos/acme/code/x.js': 'old' }, 'public');
  assert.equal(keyed({ 'a.txt': '1' }, { '_repos/acme/code/x.js': 'old' }, 'public'), k0, 'the same copies in another folder key the same');
  assert.notEqual(keyed({ 'a.txt': '1' }, { '_repos/acme/code/x.js': 'new' }, 'public'), k0, 'a code repo under _repos changed keys apart');
  assert.notEqual(keyed({ 'a.txt': '1' }, { '_repos/acme/code/x.js': 'old' }, 'another'), k0, 'the roots file changed keys apart');
  // (the review of PS3, round two) a step that sets NO_RECORD (its result names a commit), and a root a step wrote into: not recorded
  { const nx = fixture('rec-norecord', { head: { 'other.txt': 'b' } }), rn = path.join(tmp, 'records-norecord');
    fs.writeFileSync(path.join(nx.repo, 'bin', 'check'), fs.readFileSync(path.join(nx.repo, 'bin', 'check'), 'utf8').replace('    label=$1; home=$2\n', '    label=$1; home=$2; NO_RECORD=1\n'));
    git(nx.repo, 'commit', '-qam', 'no record');
    frozenStep(nx.repo, clean, { TOOLKIT_PROJECT_RED_RECORDS: rn });
    assert.equal(recordsIn(rn), 0, 'a step that sets NO_RECORD is not recorded');
    const wx2 = fixture('rec-wrote', {}), rw2 = path.join(tmp, 'records-wrote'), dirtyRoot = frozenRoot({});
    fs.writeFileSync(path.join(dirtyRoot, 'acme', 'written.txt'), 'a step wrote this\n');
    const d = frozenStep(wx2.repo, dirtyRoot, { TOOLKIT_PROJECT_RED_RECORDS: rw2 });
    assert.equal(recordsIn(rw2), 0, 'a root a step wrote into is not recorded');
    assert.match(d.out, /a step wrote into the frozen root/, `said\n${d.out}`); }
  // (the review of PS3) a tree moved under the step (a lander in the integration worktree): not recorded
  { const mx = fixture('rec-moved', {}), rm = path.join(tmp, 'records-moved');
    frozenStep(mx.repo, clean, { TOOLKIT_PROJECT_RED_RECORDS: rm });
    const before = recordsIn(rm);
    const { record } = await import('./project-red.mjs');
    const prev = { ...process.env };
    Object.assign(process.env, { TOOLKIT_PROJECTS_ROOT: clean, TOOLKIT_PROJECT_RED_RECORDS: path.join(tmp, 'records-moved-2'), TOOLKIT_RECORD_HEAD: '0'.repeat(40) });
    const why = record(mx.repo, 's_structure', ['acme', path.join(clean, 'acme'), clean], 'green');
    for (const k of ['TOOLKIT_PROJECTS_ROOT', 'TOOLKIT_PROJECT_RED_RECORDS', 'TOOLKIT_RECORD_HEAD']) { if (k in prev) process.env[k] = prev[k]; else delete process.env[k]; }
    assert.equal(why, 'the tree moved during the step', 'a moved tree is said, not recorded');
    assert.equal(before, 1, 'the step\'s own run, its tree still, was recorded'); }
  // a tree with uncommitted changes is never a base: not recorded
  const dx = fixture('rec-dirty', {}), rd = path.join(tmp, 'records-dirty');
  fs.writeFileSync(path.join(dx.repo, 'loose.txt'), 'uncommitted\n');
  frozenStep(dx.repo, clean, { TOOLKIT_PROJECT_RED_RECORDS: rd });
  assert.equal(recordsIn(rd), 0, 'an uncommitted tree records nothing');
  // a live (unfrozen) root: never recorded nor looked up
  const lx = fixture('rec-live', {}), rl = path.join(tmp, 'records-live'), live = path.join(tmp, 'live-root');
  fs.mkdirSync(path.join(live, 'acme'), { recursive: true });
  frozenStep(lx.repo, live, { TOOLKIT_PROJECT_RED_RECORDS: rl });
  assert.equal(recordsIn(rl), 0, 'a root that is not a freeze records nothing');
}

console.log('test-project-red: 30 cases passed (red on both warns, an older main, a plain-bad main and main\'s own tree too; branch only, a new line, one above the window, one fewer, both silent, main cannot run, main skips, main past its time block; every per-project red judged; a Linux temp folder\'s random name taken out; on main itself plain; over a frozen copy, the base\'s record of the same red with no re-run, another folder; a new line and a green record run main again; a miss whose main red, seen once, is not kept; the key over _repos and the roots file; an uncommitted tree, main\'s own red seen once, a moved tree, a NO_RECORD step, a written root and a live root never recorded)');
