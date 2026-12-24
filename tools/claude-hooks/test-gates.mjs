import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { reviewLaunch, rulesBrief, planGate, wentOn, inlineScript, stopGate, shellWrites, shellDir, bareShell, readOnlyShell, scriptWritten, planPath, size, advance, isReview, lineDiff, isPush, CHECK_TAIL, citing, openPlans, OUTCOME, methodGaps, methodTerms, reviewedTrees, reviewHookGap, briefHookGap, treeSig } from './gates.mjs';
import { planDone, stageOrder, orderWarning, reportState, planTitle, exitCommand, numberingGaps, noteCurrent, revalidationGaps, currentFile, REVALIDATE_FROM, progressGaps, logProgress, progressFile, appetiteMs, startFile, sizeGaps, pieceStart, pieceEnd, goalHash, lessonGaps } from './stages.mjs';
import * as movesModule from './moves.mjs';
import { counter, movesOf, movesOwed, answered, principleList, principleAnswers, principleGaps, judged } from './moves.mjs';
import { listOf } from '../toolkit-check/principles.mjs';
import { fold } from './reports.mjs';
import { note, gateCost, gateOf, target, RETRY_MS } from './refusals.mjs';
// the hooks' shared-state sync (state.mjs) never runs from a test: it would reach this machine's repo
process.env.TOOLKIT_STATE_SYNC = 'off';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TOOLKIT = fs.realpathSync(path.resolve(HERE, '../..'));
const REPOS = [TOOLKIT];
// the tests edit the main checkout as sessions did before worktrees; the redirect has its own test, which turns it on
process.env.TOOLKIT_WORKTREES = 'off';
delete process.env.TOOLKIT_GATES; delete process.env.TOOLKIT_EVAL_COPY;
// state, plans and the carry between sessions live in tmp: the tests keep their own
process.env.TMPDIR = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-gates-')));
process.env.TOOLKIT_STATE_DIR = process.env.TMPDIR; // never the real plans
process.env.TOOLKIT_LOCK_DIR = path.join(process.env.TMPDIR, 'toolkit-measure.lock'); // never the real lock
process.env.TOOLKIT_LOCK_SLOTS = '1';
delete process.env.TOOLKIT_LOCK_HELD; // run under bin/check, which holds it: this test takes its own
process.env.TOOLKIT_TRANSCRIPTS = path.join(process.env.TMPDIR, 'projects'); // never the real sessions' transcripts

// no case counts the real tree but the one that says so
const realCount = counter.run, COUNTS = { A1: { n: 4, of: 33 }, C1: { n: 0, of: 24 }, H1: { why: 'broken' } };
counter.run = () => COUNTS;
// the lines a change touched: here any line the tree has, so an answer can cite a file that stands; the real reader has its own case
const touched = movesModule.touched || {}, realTouched = touched.of;
touched.of = (tree) => ({ has: (ref) => { const [, f, n] = ref.match(/^(.*):(\d+)$/); try { return !f.startsWith('..') && n > 0 && n <= fs.readFileSync(path.join(tree, f), 'utf8').trimEnd().split('\n').length; } catch { return false; } } });

let n = 0;
/* A session: a transcript built from turns, and its own id so no state leaks.
   It opens with the repo's check run and read, as §D 0 has every piece of work begin. */
function session(lines, { checked = true } = {}) {
  const id = `test-gates-${process.pid}-${n++}`;
  const file = path.join(os.tmpdir(), `${id}.jsonl`);
  // dated long ago: a shell call's span is read from disk, and a file another session saves now must not fall in it
  const old = (rec) => ({ ...rec, timestamp: '2020-01-01T00:00:00.000Z' });
  const opening = checked ? [old(withId(call('Bash', { command: 'bin/check' }), `check-${id}`)), old(checkResult(`check-${id}`))] : [];
  fs.writeFileSync(file, [...opening, ...lines].map((l) => JSON.stringify(l)).join('\n') + '\n');
  return { id, file, clean: () => { for (const f of [file, planPath(id), path.join(os.tmpdir(), `toolkit-gates-${id}.json`)]) fs.rmSync(f, { force: true }); } };
}
const user = (text) => ({ type: 'user', origin: { kind: 'human' }, message: { content: text } });
const harness = (text) => ({ type: 'user', isMeta: true, origin: null, message: { content: text } });
const PLAN_TEXT = '# Plan\n## Before\ngreen\n§D 1 no owner; §D 2 yes; §D 5 stored\n## Aim\nwhat the person asked\n## Goal\nx\n## Measure\nbefore: node eval.mjs — 3 of 9 differ\nmoves: none — this plan is a stand-in\n## Impact\ntoolkit: a.mjs (2 readers)\n## Claims\nnone believed\n## Beyond scope\nnone\n## Budget\nappetite: 1h, one review round\n## Review\n2 agents\n';
const DONE = 'Done.\nMeasure: 3 of 9 differ → 0.\nToolkit: nothing; checked the standards.\nOpen: nothing.';
const call = (name, input) => ({ type: 'assistant', cwd: TOOLKIT, message: { content: [{ type: 'tool_use', name, input }] } });
const edit = (rel, lines = 1) => call('Edit', { file_path: path.join(TOOLKIT, rel), old_string: 'a', new_string: Array(lines).fill('b').join('\n') });
const review = (extra = {}) => call('Agent', { description: 'Review the gates', prompt: 'Review this diff', subagent_type: 'Explore', ...extra });
// each principle answered, at a line of the tree reviewed
const MET = (at) => principleList().map((p) => `${p.id}: met — ${at}`).join('\n');
// a reviewer's report with both set answers and every principle (§D 0), each at a line this tree has
const ANSWERS = MET('bin/check:1') + '\nNo High.\nClass: one reader skips rows, tools/claude-hooks/gates.mjs:1\nReplaced: a copy of the reader, tools/claude-hooks/moves.mjs:1';
const result = (id, is_error) => ({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, is_error, content: 'x' }] } });
const withId = (rec, id) => { rec.message.content[0].id = id; return rec; };
const checkResult = (id, out = 'skills ok\ngreen') => ({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, content: out }] } });

test('a shell command writes only where it redirects, tees or edits in place, never inside quotes', () => {
  assert.deepEqual(shellWrites(`node -e "import('x').then(({a})=>a)"`, TOOLKIT), []);
  assert.deepEqual(shellWrites(`awk '{ if ($2>400) big++ }' f`, TOOLKIT), []);
  assert.deepEqual(shellWrites('ls 2>/dev/null; cmd 2>&1', TOOLKIT), []);
  assert.deepEqual(shellWrites("sed -i '' 's|a|b|' x.md\ngit diff --stat; node t.mjs 2>&1 | tail -1", TOOLKIT), [path.join(TOOLKIT, 'x.md')], "a sed's file ends at its line, not the next command's last word");
  assert.deepEqual(shellWrites("sed -i '' 's|a|b|' y.mjs\nnode y.mjs 2>&1 | tail -1", TOOLKIT), [path.join(TOOLKIT, 'y.mjs')], 'nor is a redirect a file');
  const T = (f) => path.join(TOOLKIT, f);
  for (const [cmd, want, why] of [
    ["sed -i '' 's/a/b/' x.md 2>&1 | tail -1", ['x.md'], 'a redirect after the file leaves the file'],
    ["sed -i '' 's/a/b/' x.md >/dev/null", ['x.md'], 'so does one to /dev/null'],
    ["sed -i '' \\\n  -e 's/a/b/' \\\n  x.md", ['x.md'], 'a backslash continuation joins the lines'],
    ["sed -i '' 's/a/b/' a.md b.md c.md", ['a.md', 'b.md', 'c.md'], 'every file of several'],
    ["sed -E -i 's/a/b/' x.md", ['x.md'], 'a flag before -i'],
    ["sed --in-place -e 's/a/b/' -e 's/c/d/' x.md", ['x.md'], '--in-place, and -e scripts'],
    ["sed -i.bak 's/a/b/' x.md", ['x.md'], 'a GNU suffix'],
    ["sed 's/a/b/' x.md > y.md", ['y.md'], 'a sed without -i writes only its redirect'],
    ["(cd sub && sed -i '' 's/a/b/' x.md)", ['sub/x.md'], 'a subshell\'s paren is not part of the file'],
    ["sed -i -e's/a/b/' x.md", ['x.md'], 'a script stuck to -e'],
    ["sed -i -fscript.sed x.md", ['x.md'], 'or to -f'],
    ["/usr/bin/sed -i 's/a/b/' x.md", ['x.md'], 'sed by its path'],
    ["echo `sed -i 's/a/b/' x.md`", ['x.md'], 'sed in backticks'],
    ["sed -i .bak 's/a/b/' x.md", ['x.md'], 'a BSD dot suffix'],
    ["sed -i 's/a/b/' x.md # tidy", ['x.md'], 'a comment is no file'],
    ["sed -e s/a/b/ -i .env", ['.env'], 'a dot word after the script is a file, not a suffix'],
    ["sed -i .env -e s/a/b/", ['.env'], 'so is one with no file after it'],
    ["sed -i .bak -e s/a/b/ x.md", ['x.md'], 'while one with a file after it is the suffix'],
    ["\\sed -i s/a/b/ x.md", ['x.md'], 'a sed past its alias'],
    ["sed -i -e 's/a/b/' -- -x.md", ['-x.md'], 'every word after -- is a file'],
  ]) assert.deepEqual(shellWrites(cmd, TOOLKIT), want.map(T), why);
  assert.deepEqual(shellWrites('echo hi > notes/a.md', TOOLKIT), [path.join(TOOLKIT, 'notes/a.md')]);
  assert.deepEqual(shellWrites("cd /tmp && sed -i '' 's/a/b/' x.txt", TOOLKIT), ['/tmp/x.txt']);
  // each write is read in the folder its own command runs in, not the first `cd`'s or the session's
  assert.deepEqual(shellWrites('cd /tmp; echo hi > x.txt\ncd "/opt/a b" && echo hi > y.txt', TOOLKIT), ['/tmp/x.txt', '/opt/a b/y.txt']);
  assert.deepEqual(shellWrites('(cd /tmp && echo hi > x.txt); echo hi > notes/a.md', TOOLKIT), ['/tmp/x.txt', path.join(TOOLKIT, 'notes/a.md')]);
  for (const [c, want] of [
    // (review of 2026-12-22: each was placed in a folder the write is not in, so the gate missed it)
    ['for d in skills/*; do cd "$d"; ls; cd ..; done; echo hi > notes/a.md', 'notes/a.md'], ['cd /tmp; ls; cd -; echo hi > notes/a.md', 'notes/a.md'],
    ['ls # see; cd /tmp\necho hi > notes/a.md', 'notes/a.md'], ['cd /tmp | cat; echo hi > notes/a.md', 'notes/a.md'], ['cd /tmp & echo hi > notes/a.md', 'notes/a.md'],
    ['f() { cd /tmp; }; echo hi > notes/a.md', 'notes/a.md'], ['cd "$D"; cd /tmp && echo hi > a.md', '/tmp/a.md'], ['cd /tmp || exit 1\necho hi > a.md', '/tmp/a.md'],
  ]) assert.deepEqual(shellWrites(c, TOOLKIT), [path.resolve(TOOLKIT, want)], c);
  // where a whole call runs, and where one command in it does: past any cd, not only a leading `cd X &&`
  for (const [c, want, re] of [['cd /tmp; python3 gen.py', '/tmp'], ['cd "/tmp"\npython3 gen.py', '/tmp'], ['ls; cd /tmp; ls', TOOLKIT], ['cd /tmp && a && cd /opt && b', '/tmp'],
    ['cd /tmp\ngit push', '/tmp', /git push/], ['cd /tmp && ls; cd /opt; git push', '/opt', /git push/], ['(cd /tmp && ls); git push', TOOLKIT, /git push/]])
    assert.equal(shellDir(bareShell(c), TOOLKIT, re ? bareShell(c).match(re).index : null), want, c);
  assert.deepEqual(shellWrites('cd "$D" && echo hi > notes/a.md', TOOLKIT), [path.join(TOOLKIT, 'notes/a.md')], 'a folder it cannot read never loosens the gate');
  assert.deepEqual(shellWrites('python3 - <<EOF\nopen("a.md","w") > 1\nEOF', TOOLKIT), []);
});

test('a shell write into another repo is seen when its path is quoted or it is a cp or mv', () => {
  const other = path.resolve(TOOLKIT, '../other');
  assert.deepEqual(shellWrites(`echo hi > "${other}/a b.md"`, TOOLKIT), [path.join(other, 'a b.md')]);
  assert.deepEqual(shellWrites(`echo hi | tee '${other}/c.md'`, TOOLKIT), [path.join(other, 'c.md')]);
  assert.deepEqual(shellWrites(`cp -R notes/x.md "${other}/y.md"`, TOOLKIT), [path.join(other, 'y.md')]);
  assert.deepEqual(shellWrites(`mv a.md b.md ${TOOLKIT}/tools`, TOOLKIT), [path.join(TOOLKIT, 'tools/a.md'), path.join(TOOLKIT, 'tools/b.md'), path.join(TOOLKIT, 'a.md'), path.join(TOOLKIT, 'b.md')], 'into a folder: each source by name, and each source is taken away');
  assert.deepEqual(shellWrites('echo hi > "$OUT"', TOOLKIT), [], 'a variable cannot be resolved');
  assert.deepEqual(shellWrites('cp a.md ../other/x.md\nnpm test', TOOLKIT), [path.join(other, 'x.md')], 'a newline ends the command');
  assert.deepEqual(shellWrites('cp a.md b.md 2>/dev/null', TOOLKIT), [path.join(TOOLKIT, 'b.md')], 'a redirect is not an operand');
  assert.deepEqual(shellWrites('cp a b # copy into place', TOOLKIT), [path.join(TOOLKIT, 'b')], 'a comment is not an operand');
  assert.deepEqual(shellWrites('mv ../other/a.md .', TOOLKIT), [path.join(TOOLKIT, 'a.md'), path.join(other, 'a.md')], "mv also changes its source's repo");
  assert.deepEqual(shellWrites('mv a.md x.md && mv b.md y.md', TOOLKIT), [path.join(TOOLKIT, 'x.md'), path.join(TOOLKIT, 'y.md')], 'two renames in place are two files, not four');
  assert.deepEqual(shellWrites('grep -rn cp tools/ skills/', TOOLKIT), [], 'cp as a word, not a command, writes nothing');
  assert.deepEqual(shellWrites('npm test # then cp a b', TOOLKIT), [], 'nor in a comment');
  assert.deepEqual(shellWrites('git mv a.md docs/b.md', TOOLKIT), [path.join(TOOLKIT, 'docs/b.md'), path.join(TOOLKIT, 'a.md')], 'git mv is a move');
  assert.deepEqual(shellWrites('mv standards/code.md archive/code.md', TOOLKIT), [path.join(TOOLKIT, 'archive/code.md'), path.join(TOOLKIT, 'standards/code.md')], 'a move out of a folder takes its source away (a standard, a README), even inside the folder the command runs in');
  assert.deepEqual(shellWrites('mv toolkit/a.md other/a.md', path.dirname(TOOLKIT)), [path.join(path.dirname(TOOLKIT), 'other/a.md'), path.join(path.dirname(TOOLKIT), 'toolkit/a.md')], 'from a parent folder, both repos');
  for (const c of ['sudo cp a ../other/x.md', 'if true; then cp a ../other/x.md; fi', 'for f in a; do cp "$f" ../other/x.md; done', 'env X=1 cp a ../other/x.md', 'time cp a ../other/x.md', 'command cp a ../other/x.md'])
    assert.deepEqual(shellWrites(c, TOOLKIT), [path.join(other, 'x.md')], `after a word that runs the next: ${c}`);
  assert.deepEqual(shellWrites('ls | xargs mv -t ../other', TOOLKIT), [other], 'xargs mv -t: the target folder');
  assert.deepEqual(shellWrites('for f in *.md; do mv "$f" ../other/; done', TOOLKIT), [other], 'a loop variable into a folder: the folder');
  assert.deepEqual(shellWrites('ls | xargs -I{} mv {} ../other/', TOOLKIT), [other], "xargs's {} into a folder: the folder");
  assert.deepEqual(shellWrites('cp --target-directory ../other a.md', TOOLKIT), [path.join(other, 'a.md')], '--target-directory with a space');
});

test('size: a folder of subagent logs that cannot be opened is an error, never a session with no subagents (4d206ad0)', () => {
  const s = session([edit('tools/a.mjs')]), subs = path.join(s.file.replace(/\.jsonl$/, ''), 'subagents');
  fs.mkdirSync(subs, { recursive: true, mode: 0o700 }); fs.chmodSync(subs, 0);
  assert.throws(() => advance(s.id, s.file, REPOS), { code: 'EACCES' });
  fs.rmdirSync(subs); s.clean();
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
  const REVAL = `Revalidated (${today}): aim: still serves success; needs: S0 done as assumed; exit: \`true\` ran today, before: 0; size: 1 holds; moved: nothing; holds\nTokens (${today}): models: sonnet for search; parallel: none; trimmed: bin/check through tail; clears: between pieces; budget: 200k\n`;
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
  const dated = (rec) => ({ ...rec, timestamp: '2020-01-01T00:00:00.000Z' }); // see session(): a shell call's span is read from disk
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

test('re-validation: a stage that becomes current is checked against what moved, with its token plan, before its first full-size edit (§D 28)', () => {
  const s = session([edit('a.mjs'), edit('b.mjs'), edit('c.mjs')]);
  const next = { name: 'Edit', input: { file_path: path.join(TOOLKIT, 'd.mjs'), old_string: 'a', new_string: 'b' } };
  const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv'); };
  const today = day(0);
  const TABLE = '| Stage | Goal | Measure | Exit | Today |\n|---|---|---|---|---|\n| S0 base | a | m | `true` | x |\n| S1 next | b | m | `false` | y |\n';
  const PLAN = (cur, lines = '') => PLAN_TEXT.replace('## Aim\nwhat the person asked', '## Aim\nwhat the person asked\nsuccess: eval shows 9 of 9 the same, `node eval.mjs`').replace('## Goal\nx', `## Goal\nx\nStage: ${cur}`) + `## Stages\n${TABLE}## Current stage: ${cur}\n${lines}`;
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
  const git = (r, ...a) => spawnSync('git', ['-C', r, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' });
  const mk = (name) => {
    const r = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), name)));
    spawnSync('git', ['init', '-q', r]); git(r, 'commit', '-q', '--allow-empty', '-m', 'x');
    // each tree holds a tracked a.mjs, which the steps change
    for (const t of ['w1', 'w2', 'w3']) { const d = path.join(r, '.claude/worktrees', t); git(r, 'worktree', 'add', '-q', '-b', `worktree-${t}`, d); fs.writeFileSync(path.join(d, 'a.mjs'), 'a\n'); git(d, 'add', 'a.mjs'); git(d, 'commit', '-q', '-m', 'a'); }
    return r;
  };
  const R = mk('rounds-a-'), R2 = mk('rounds-b-'), RS = [R, R2];
  const W = (t, r = R) => path.join(r, '.claude/worktrees', t);
  let clock = Date.now() - 3600 * 1000, k = 0;
  const at = (rec) => ({ ...rec, timestamp: new Date(clock += 1000).toISOString() });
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
  fs.writeFileSync(path.join(process.env.TMPDIR, `toolkit-gates-${old.id}.json`), JSON.stringify({ version: 4, rounds: { [W('w2')]: [{ id: 'a', at: Date.now() }, { id: 'b', at: Date.now() }] }, rootless: [] }));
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
  const stFile = path.join(process.env.TMPDIR, `toolkit-gates-${closed.id}.json`), kept = JSON.parse(fs.readFileSync(stFile, 'utf8'));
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

test('the start hook says when the edit hook does not see Agent calls, so the review-round gate cannot refuse', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'settings-'));
  const put = (name, matcher) => { const f = path.join(d, name); fs.writeFileSync(f, JSON.stringify({ hooks: { PreToolUse: [{ matcher, hooks: [{ type: 'command', command: 'node /opt/toolkit/tools/claude-hooks/hooks.mjs edit' }] }] } })); return f; };
  assert.match(reviewHookGap([put('a.json', 'Edit|Write|MultiEdit|NotebookEdit|Bash')]), /leaves out Agent/);
  assert.equal(reviewHookGap([put('b.json', 'Edit|Write|MultiEdit|NotebookEdit|Bash|Agent|Task|Skill|Workflow')]), '');
  assert.equal(reviewHookGap([put('c.json', 'Bash'), put('d.json', 'Agent')]), '', 'one settings file that matches is enough');
  assert.equal(reviewHookGap([path.join(d, 'none.json')]), '', 'no edit hook installed: nothing to say');
  fs.rmSync(d, { recursive: true, force: true });
});

test("the start hook says when the plan's brief has no UserPromptSubmit entry of its own beside the prompt entry", () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'settings-'));
  const put = (name, ...modes) => { const f = path.join(d, name); fs.writeFileSync(f, JSON.stringify({ hooks: { UserPromptSubmit: [{ hooks: modes.map((m) => ({ type: 'command', command: `node /toolkit/tools/claude-hooks/hooks.mjs ${m}` })) }] } })); return f; };
  try {
    assert.match(briefHookGap([put('a.json', 'prompt')]), /hooks\.mjs brief/);
    assert.equal(briefHookGap([put('b.json', 'prompt', 'brief')]), '');
    assert.equal(briefHookGap([put('c.json', 'prompt'), put('d.json', 'brief')]), '', 'one settings file that has it is enough');
    assert.equal(briefHookGap([path.join(d, 'none.json')]), '', 'no prompt hook installed: nothing to say');
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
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
const at = (rec, ms) => ({ ...rec, timestamp: new Date(ms).toISOString() });
const lines = (n) => Array(n).fill('line').join('\n');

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
  assert.equal(isPush('git push --dry-run'), false);
  const elsewhere = repo();
  const o = session([user('build it'), edit('a.mjs', 200)]);
  assert.equal(planGate(o.id, o.file, [TOOLKIT, elsewhere], { id: 'p3', name: 'Bash', input: { command: `git -C ${elsewhere} push` } }, TOOLKIT), null, "another repo's push is not held back");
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
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(os.tmpdir(), 'toolkit-gates-carry.json'), 'utf8')), {}, 'the carry file empties');
  } finally { for (const x of [a, b, c]) x.clean(); fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a carry file of the wrong shape is ignored, never crashes a gate', () => {
  fs.writeFileSync(path.join(os.tmpdir(), 'toolkit-gates-carry.json'), JSON.stringify({ x: { at: Date.now(), files: null, wide: [] }, y: 3 }));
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

test('a review is a read-only reviewer: an implementer applying review fixes, or a fork, is not one', () => {
  assert.equal(isReview({ name: 'Agent', input: { description: 'Review gate logic', subagent_type: 'Explore' } }), true);
  assert.equal(isReview({ name: 'Agent', input: { description: 'Apply review fixes', subagent_type: 'general-purpose' } }), false);
  assert.equal(isReview({ name: 'Agent', input: { description: 'Review it', subagent_type: 'fork' } }), false);
  // report 7afa35a0: a review the gate would not count is refused at launch; an Explore review and an implementer pass
  assert.match(String(reviewLaunch({ description: 'review front-size commit', subagent_type: 'general-purpose' })), /counts only .*Explore/);
  assert.match(String(reviewLaunch({ description: 'Review it', subagent_type: 'fork' })), /\(fork\) would not count/);
  assert.match(String(reviewLaunch({ description: 'review the diff' })), /\(general-purpose\)/);
  assert.equal(reviewLaunch({ description: 'review waits ledger fix', subagent_type: 'Explore' }), null);
  assert.equal(reviewLaunch({ description: 'Fix front-size review findings', subagent_type: 'general-purpose' }), null);
  assert.equal(reviewLaunch({ description: 'Apply review fixes', subagent_type: 'general-purpose' }), null);
  assert.equal(reviewLaunch({ description: 'Build the pnpm guard', subagent_type: 'general-purpose' }), null);
  for (const d of ['Preview the docs site', 'Reviewer setup', 'Write review gate tests', 'Implement review feedback', 'Addressing review notes', 'Updated after review', 'Rework per review', 'Applying the review'])
    assert.equal(reviewLaunch({ description: d, subagent_type: 'general-purpose' }), null, d);
  assert.equal(reviewLaunch({ description: 'Plan the review gate', subagent_type: 'Plan' }), null, 'a typed agent is its own work');
  assert.equal(isReview({ name: 'Agent', input: { description: 'Build it', prompt: 'then review', subagent_type: 'Explore' } }), false);
  assert.equal(isReview({ name: 'Agent', input: { description: 'Review the plan', subagent_type: 'Plan' } }), false, 'only Explore, as the push gate says');
  assert.equal(isReview({ name: 'Agent', input: { description: 'Review it', subagent_type: 'code-reviewer' } }), false, 'a custom type may write');
  assert.equal(isReview({ name: 'Skill', input: { skill: 'code-review' } }), true);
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
  for (const [prompt, lands] of [['the diff in /elsewhere', false], [`the diff in ${W}-2`, false], [`the diff in ${W}`, true]]) {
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
  assert.equal(planDone('Status: done\r\n'), true, 'a line ending in CRLF still says done');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('a plan that falls short says what it lacks', () => {
  const s = session([user('go'), edit('a.mjs', 200)]);
  fs.writeFileSync(planPath(s.id), '# Plan\n## Aim\nwhat the person asked\n## Goal\nx\n## Impact\nsummary\n');
  assert.match(planGate(s.id, s.file, REPOS, { name: 'Edit', input: { file_path: path.join(TOOLKIT, 'b.mjs'), old_string: 'a', new_string: 'b' } }, TOOLKIT), /lacks the Measure section and the Claims section and the Budget section[\s\S]* and a "before:" line under Measure/);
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
  fs.writeFileSync(path.join(os.tmpdir(), `toolkit-gates-${s.id}.json`), JSON.stringify({ version: 2, offsets: {}, total: { files: {}, wide: [] }, since: { files: {}, wide: [] }, owed: true }));
  assert.equal(stopGate(s.id, s.file, REPOS, 'Done.'), null);
  s.clean();
});

test("the last gate's state is carried forward: a long session is never re-read from its start", () => {
  const s = session([user('go'), edit('a.mjs', 5)]);
  const size0 = fs.statSync(s.file).size;
  fs.writeFileSync(path.join(os.tmpdir(), `toolkit-gates-${s.id}.json`), JSON.stringify({ version: 3, offsets: { [s.file]: size0 }, total: { files: {}, wide: [] }, since: { files: {}, wide: [] }, checks: { x: true }, checkedAt: '2026-11-01T00:00:00.000Z', firstEdit: '2026-11-01T00:00:00.000Z' }));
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

test.after(() => fs.rmSync(process.env.TMPDIR, { recursive: true, force: true }));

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

test('method: the terms an Aim lists, each piece\'s ticks, and the course review every third piece or day', () => {
  const day = new Date(2026, 10, 20);
  assert.deepEqual(methodTerms('Method, agreed with the person:\n- Top-down: a\n* **Direction**-agnostic: b\n- Never re-ask.\n\nApproved: x'), ['Top-down', 'Direction-agnostic']);
  assert.deepEqual(methodTerms('what the person asked'), [], 'no method listed');
  assert.deepEqual(methodTerms('Method:\n\n1. **Top-down:** a\n2. See https://x\n'), ['Top-down'], 'a blank line, a numbered list, bold; a URL is no term');
  assert.deepEqual(methodTerms('Method is not decided yet; options:\n- A: x'), [], 'prose starting with the word is no method');
  assert.deepEqual(methodGaps('## Aim\nkeep it\n## Goal\nx\n', day), [], 'a plan with no method listed is untouched');
  const plan = (goal, method, review) => `## Aim\nMethod:\n- Top-down: a\n- Agents: b\n## Goal\n${goal}\n## Method\n${method}\n## Course review\n${review}\n`;
  const ok = 'P3 (2026-11-20): z\ncourse: kept\nP2: y\ncourse: kept';
  assert.deepEqual(methodGaps(plan(ok, '- P3 (2026-11-20): **Top-down:** eval; Agents: none, one cause\nP2: top-down: a', '2026-11-20, after 2: kept'), day), []);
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

test('readOnlyShell: a call that only reads, and one that may write (report 42e49d14)', () => {
  // a long word with a `$` is refused at once: the word pattern backtracked exponentially on it (27 characters, 453 ms)
  const t0 = Date.now();
  assert.equal(readOnlyShell('ls ' + 'a'.repeat(28) + '$'), false);
  assert.ok(Date.now() - t0 < 50, `a 29-character word took ${Date.now() - t0} ms`);
  for (const c of ['git status --porcelain && git log --oneline -3', 'cd /x && git -C /y diff HEAD | head -5', 'ls ~/a; grep -n foo bar.js 2>/dev/null', 'sed -n 1,20p f.js', 'find . -name "*.md" | wc -l'])
    assert.equal(readOnlyShell(c), true, c);
  for (const c of ['sed -i "" s/a/b/ f.js', 'echo hi > f.txt', 'node script.mjs', 'git commit -m x', 'find . -name x -delete', 'cat a | tee b', 'git branch -D x', 'python3 - <<EOF\nprint(1)\nEOF', 'ls $(pwd)', 'git config user.name x', 'bin/land', 'grep x f >> log',
    "grep -n x f  # it's quick\nnpm run build", 'echo "<<EOF"\ntouch o', 'cat <<<EOF\ntouch o', 'ls () ( touch o ); ls', "x='$'\"(touch o)\"; echo ${(e)x}", "ls *(e:'touch o':)", 'cat =(touch o)', 'GIT_EXTERNAL_DIFF=touch git diff', 'X="touch o" git --config-env=core.fsmonitor=X status', `git grep -O'sh -c x' -e x`, 'git --namespace log reset --hard HEAD~1', 'git --work-tree status checkout -- .', `p='1p;w o'; sed -n "$p" f`, 'sed -n 1p -i f', 'sed -n 1p f -e w', 'echo hi >&ls', 'file -C -m f', 'LESSOPEN="|touch o %s" less f',
    'git fetch --upload=touch .', 'git fetch -q origin', "echo 'x; cat ' >OUT ';ls'", "echo 'x| cat ' >OUT '|ls'", "git diff --'output'=OUT", "git diff --out'put'=OUT", "find . '-delete'", "find . -name x '-exec' rm '{}' '+'", "sed -n 1p f '-i'", "echo 'open",
    'echo "$(touch f)"', 'echo "`touch f`"', 'grep -n "x\\"" a.js; npm run build; grep "y" b', "awk '{print > \"o\"}' f", "sed -n 'w o' f", "sed 's/a/b/w o' f", 'sort -o o f', 'uniq in out', 'git diff --output=o', 'find . -fls o', 'git -c core.pager=sh show'])
    assert.equal(readOnlyShell(c), false, c);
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
});

test('piece clock: an outcome written in the edit that changes the Goal counts for the new piece, one the old Goal held does not (§D 28)', () => {
  const s = session([user('build it')]);
  const P = planPath(s.id), key = path.resolve(P);
  const plan = (goal) => fs.writeFileSync(P, PLAN_TEXT.replace('## Goal\nx', `## Goal\n${goal}`));
  const last = () => fs.readFileSync(startFile(), 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((r) => r.plan === key).pop();
  let k = 0;
  // an edit's own gate call sees the plan as it stood before it; then the open piece is set past its appetite
  const see = () => planGate(s.id, s.file, REPOS, { id: `se${k++}`, name: 'Edit', input: { file_path: P, old_string: 'a', new_string: 'b' } }, TOOLKIT);
  const late = () => { see(); fs.appendFileSync(startFile(), JSON.stringify({ ...last(), at: Date.now() - 2 * 3600 * 1000 }) + '\n'); };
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
  const PLAN = (lines = '') => PLAN_TEXT.replace('# Plan', '# Size plan').replace('## Aim\nwhat the person asked', '## Aim\nwhat the person asked\nsuccess: eval shows 9 of 9 the same, `node eval.mjs`').replace('## Goal\nx', '## Goal\nx\nStage: S0') + `## Stages\n${TABLE}## Current stage: S0\n${lines}`;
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

test('review cap: after the Root-cause round, a further review is refused until the outcome says land or park (§D 28)', () => {
  const git = (r, ...a) => spawnSync('git', ['-C', r, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' });
  const R = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'cap-')));
  spawnSync('git', ['init', '-q', R]); git(R, 'commit', '-q', '--allow-empty', '-m', 'x');
  const W = path.join(R, '.claude/worktrees', 'w1');
  git(R, 'worktree', 'add', '-q', '-b', 'worktree-w1', W); fs.writeFileSync(path.join(W, 'a.mjs'), 'a\n'); git(W, 'add', 'a.mjs'); git(W, 'commit', '-q', '-m', 'a');
  let clock = Date.now() - 3600 * 1000, k = 0;
  const at = (rec) => ({ ...rec, timestamp: new Date(clock += 1000).toISOString() });
  const touch = () => fs.appendFileSync(path.join(W, 'a.mjs'), `x${k++}\n`);
  const ROOT = '\nRoot cause: both findings came from deriving the slot twice; the derive now has one owner.\nClass: the slot; readers a.mjs:3 (fixed), b.mjs:9 (reads the derived one)';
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
  assert.equal(gate(`Review ${W}${ROOT}`), null, 'an outcome of land lets the landing review run');
  fs.appendFileSync(startFile(), JSON.stringify({ plan: path.resolve(planPath(s.id)), goal: goalHash('x\noutcome: land'), outcomes: 'outcome: land', at: Date.now() }) + '\n');
  assert.match(String(gate(`Review ${W}${ROOT}`)), /^Review cap[^\n]*written before this piece began/, 'an outcome the piece started with lifts nothing, and the refusal says why');
  plan('x\noutcome: land, the parser alone');
  assert.equal(gate(`Review ${W}${ROOT}`), null, 'the same outcome in new words is this piece\'s');
  s.clean();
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
  const writes = (c) => { const w = fs.writeFileSync; let n = 0; fs.writeFileSync = (f, ...a) => { if (String(f).endsWith(`toolkit-gates-${s.id}.json`) && /^\s*at planGate \(/.test(new Error().stack.split('\n')[3] || '')) n++; return w(f, ...a); }; try { planGate(s.id, s.file, REPOS, c, TOOLKIT); } finally { fs.writeFileSync = w; } return n; };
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
  } finally { counter.run = () => COUNTS; }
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
  } finally { counter.run = () => COUNTS; }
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
  } finally { counter.run = () => COUNTS; fs.rmSync(W, { recursive: true, force: true }); }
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
  } finally { counter.run = () => COUNTS; }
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
  const state = path.join(os.tmpdir(), `toolkit-gates-${o.id}.json`), kept = JSON.parse(fs.readFileSync(state, 'utf8'));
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
  try { assert.equal(stopGate(s.id, s.file, REPOS, DONE + '\nDocs: README.md still right.'), null, 'kept: it closes'); } finally { counter.run = () => COUNTS; }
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
  more(withId(review(), 'v1'), checkResult('v1', MET('bin/check:1') + '\nNo High.\nClass: a reader that skips nested rows; also opened tools/shared/count.mjs:12'));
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

test('push gate: the review that lets work through answers every principle, each at a place that exists, or not met with its owner', () => {
  const push = (s, id) => String(planGate(s.id, s.file, REPOS, { id, name: 'Bash', input: { command: 'git push' } }, TOOLKIT));
  const s = session([user('build it'), edit('a.mjs', 200)]), more = (...r) => fs.appendFileSync(s.file, r.map((x) => JSON.stringify(x)).join('\n') + '\n');
  const all = principleList(), [a, b, c, d] = all, set = ANSWERS.split('\n').slice(-2).join('\n');
  assert.ok(all.length > 1 && all.every((p) => push(s, 'x1').includes(`\n  ${p.id} · ${p.name}`)), 'the brief asks each, as §D 0 lists them');
  const lines = (over) => all.map((p) => over[p.id] ?? `${p.id}: met — bin/check:1`).filter(Boolean).join('\n');
  let k = 0; const hear = (text) => more(withId(review(), `r${++k}`), checkResult(`r${k}`, text));
  hear(`${set}\n${lines({ [a.id]: '', [b.id]: `${b.id}: met — tools/gone.mjs:3`, [c.id]: `${c.id}: met — bin/check:99999`, [d.id]: `${d.id}: met — it is fine` })}`);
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

test('a principle\'s answer: only "met" or "not met" opens one, and a report that is not open owns nothing', () => {
  const [a, b] = principleList(), of = (t) => principleAnswers(t);
  assert.deepEqual(of(`${a.id}: unmet — bin/check:1\n${a.id}: partly met — bin/check:1`), {});
  assert.deepEqual(of(`${a.id}: met —\n  bin/check:1\n${b.id}: not met — S3\n\nbin/check:2`), { [a.id]: ['met —\n  bin/check:1'], [b.id]: ['not met — S3'] });
  const on = (r) => ({ trees: [TOOLKIT], stages: [], report: () => r });
  assert.equal(judged('not met — report 1a2b3c4d', on('open')), '');
  assert.match(judged('not met — report 1a2b3c4d', on('missing')), /1a2b3c4d is not open/);
  assert.match(judged('not met — later', on('open')), /no open report and no stage/);
  assert.match(judged('met — at 10:30, https://x.dev/a.mjs:1', on()), /names no file:line/, 'a time and an address are no file');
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
  } finally { counter.run = () => COUNTS; }
  s.clean();
});

test('counter: the counts of one hook share one limit, and each tree is counted once', () => {
  const ms = counter.ms;
  try {
    counter.ms = 1;
    assert.deepEqual(realCount(TOOLKIT, false, ['A1']), { '*': { late: true, why: 'the count took over 0.001 s' } });
    counter.ms = 60000;
    const got = realCount(TOOLKIT, false, ['A1']);
    assert.ok(got.A1.of > 0, JSON.stringify(got));
    counter.ms = 1;
    assert.equal(realCount(TOOLKIT, false, ['A1']), got, 'counted once');
    assert.ok(realCount(TOOLKIT, true, ['A1'])['*'].late, 'the time is spent');
  } finally { counter.ms = ms; }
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
  } finally { counter.run = () => COUNTS; }
  const got = realCount(TOOLKIT, false, ['H1']);
  assert.ok(got['*']?.late || (!got.H1.unasked && got.A1.unasked), JSON.stringify(got));
});

test('answers: "nothing" with its reason is one, and a cited line is one the change touched', () => {
  const dir = repo(), g = (...a) => assert.equal(spawnSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a]).status, 0, a.join(' '));
  fs.writeFileSync(path.join(dir, 'a.mjs'), 'one\ntwo\nthree\nfour\n'); fs.writeFileSync(path.join(dir, 'gone.mjs'), 'x\ny\n'); fs.writeFileSync(path.join(dir, 'README.md'), '# r\n');
  g('add', '.'); g('commit', '-qm', 'base'); g('update-ref', 'refs/remotes/origin/main', 'HEAD');
  fs.writeFileSync(path.join(dir, 'a.mjs'), 'one\nTWO\nthree\n'); fs.rmSync(path.join(dir, 'gone.mjs')); g('commit', '-qam', 'change');
  assert.deepEqual([...realTouched(dir, 'HEAD~1', 'HEAD')].sort(), ['a.mjs:2', 'a.mjs:4', 'gone.mjs:1', 'gone.mjs:2'], 'between two commits');
  assert.equal(realTouched(dir, 'HEAD', 'HEAD').size, 0, 'an empty range touched nothing');
  fs.writeFileSync(path.join(dir, 'new.mjs'), 'n\n');
  const stub = touched.of, says = (t) => answered(t, [dir]).join();
  touched.of = realTouched;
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

test('moves: the line and the answers are read as written, and the real tree gives numbers', () => {
  assert.deepEqual(movesOf('before: x\n**moves:** `A1` to 2; C1 to 0'), { to: { A1: 2, C1: 0 } });
  assert.deepEqual(movesOf('- moves: none — only docs change'), { none: 'only docs change' });
  assert.equal(movesOf('before: x'), null);
  assert.deepEqual(answered('**Class:** a reader that skips\n\nbin/check:3\nReplaced: the second reader there bin/check:4', [TOOLKIT]), ['Replaced'], 'a file:line past the answer\'s own paragraph is not its');
  assert.deepEqual(answered(`<result>Class: a reader that skips ${TOOLKIT}/bin/check:1</result>`, [TOOLKIT]), ['Class'], 'an answer on its tag\'s line, its path whole');
  const asked = ['A1', 'C1', 'D1', 'H1'], got = realCount(TOOLKIT, false, asked); // (every number is counted by the check's own principles step: a slow machine has no room for all of them here)
  assert.ok(asked.every((id) => Number.isInteger(got[id]?.n) && got[id].of > 0), JSON.stringify(got));
});
