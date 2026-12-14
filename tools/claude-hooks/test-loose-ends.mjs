import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { addedLines, scanAdded, scanMessage, strip, waivers, ownerResolves, generatedRanges, vendored, replay, counts, samples, KINDS, checkBranch, checkMessages } from './loose-ends.mjs';

// owners resolved by stubs: one open report, one stage not yet passed
const ctx = { report: (id) => (id === 'abcdef12' ? 'open' : id === '0badc0de' ? null : 'missing'), stage: (id) => id === 'LE2' };

/* A diff adding `lines` to `file` from line 1. */
const diff = (file, ...lines) => `diff --git a/${file} b/${file}\n--- a/${file}\n+++ b/${file}\n@@ -0,0 +1,${lines.length} @@\n${lines.map((l) => '+' + l).join('\n')}\n`;
const kinds = (d, at) => scanAdded(addedLines(d), ctx, at).map((h) => h.kind);

test('added lines carry their file and new line number; context and removed lines are not added', () => {
  const d = 'diff --git a/x.js b/x.js\n--- a/x.js\n+++ b/x.js\n@@ -3,2 +3,3 @@\n a\n-b\n+c\n+d\n';
  assert.deepEqual(addedLines(d), [{ file: 'x.js', line: 4, text: 'c' }, { file: 'x.js', line: 5, text: 'd' }]);
  assert.deepEqual(addedLines('diff --git a/x.js b/x.js\n--- a/x.js\n+++ /dev/null\n@@ -1 +0,0 @@\n-a\n'), []);
});

test('a TODO, FIXME, XXX or HACK in code is a hit; in prose it is not', () => {
  for (const m of ['TODO', 'FIXME', 'XXX', 'HACK']) assert.deepEqual(kinds(diff('a.mjs', `const a = 1; // ${m} tidy`)), ['todo'], m);
  assert.deepEqual(kinds(diff('notes.md', 'TODO tidy')), []);
});

test('.only and .skip in a test file are hits; elsewhere they are not', () => {
  assert.deepEqual(kinds(diff('test-a.mjs', "test.only('x', () => {});")), ['only-skip']);
  assert.deepEqual(kinds(diff('a.test.js', "it.skip('x', () => {});")), ['only-skip']);
  assert.deepEqual(kinds(diff('test-a.mjs', "test('x', { skip: true }, () => {});")), ['only-skip']);
  assert.deepEqual(kinds(diff('src/list.js', 'const x = list.skip(2);')), []);
});

test('a bare ignore is a hit; one that says why is not', () => {
  assert.deepEqual(kinds(diff('a.js', '// eslint-disable-next-line no-console')), ['bare-ignore']);
  assert.deepEqual(kinds(diff('a.js', '// eslint-disable-next-line no-console -- the CLI prints')), []);
  assert.deepEqual(kinds(diff('a.ts', '// @ts-ignore')), ['bare-ignore']);
  assert.deepEqual(kinds(diff('a.ts', '// @ts-expect-error the typings lag the API')), []);
  assert.deepEqual(kinds(diff('a.py', 'import os  # noqa')), ['bare-ignore']);
  assert.deepEqual(kinds(diff('a.py', 'import os  # noqa: F401 re-exported')), []);
});

test('|| true in a check, bin/ or a test is a hit; in other code it is not', () => {
  assert.deepEqual(kinds(diff('bin/land', 'git fetch || true')), ['or-true']);
  assert.deepEqual(kinds(diff('tools/toolkit-check/check.sh', 'rm x || true')), ['or-true']);
  assert.deepEqual(kinds(diff('tests/unit/run.sh', 'make x || true')), ['or-true']);
  assert.deepEqual(kinds(diff('.github/workflows/ci.yml', '      - run: npm test || true')), ['or-true']);
  // (in JS it is logic, never a swallowed failure: the review of LE1)
  assert.deepEqual(kinds(diff('test-a.mjs', 'const v = opts.flag || true;')), []);
  assert.deepEqual(kinds(diff('src/a.js', 'const on = a || true;')), []);
});

test('an empty catch with no comment is a hit; the house form and a trailing comment are not', () => {
  assert.deepEqual(kinds(diff('a.mjs', 'try { f(); } catch {}')), ['empty-catch']);
  assert.deepEqual(kinds(diff('a.mjs', 'try { f(); } catch (e) { }')), ['empty-catch']);
  assert.deepEqual(kinds(diff('a.mjs', 'try {', '  f();', '} catch (e) {', '}')), ['empty-catch']);
  assert.deepEqual(kinds(diff('a.py', 'except Exception: pass')), ['empty-catch']);
  assert.deepEqual(kinds(diff('a.mjs', 'try { f(); } catch { /* gone already */ }')), []);
  assert.deepEqual(kinds(diff('a.mjs', 'try { f(); } catch {} // gone already')), []);
  assert.deepEqual(kinds(diff('a.mjs', '} catch (e) {', '  log(e);', '}')), []);
});

test('three added comment lines shaped like code are commented-out code; two, or prose, are not', () => {
  assert.deepEqual(kinds(diff('a.mjs', '// const a = f();', '// if (a) {', '//   g(a);')), ['commented-code', 'commented-code', 'commented-code']);
  assert.deepEqual(kinds(diff('a.mjs', '// const a = f();', '// g(a);')), []);
  assert.deepEqual(kinds(diff('a.mjs', '// The variant names are sent beside', '// the components, so the store says them', '// rather than the walk stopping')), []);
  assert.deepEqual(kinds(diff('a.mjs', '/** @type {string[]} */ const a = [];', '/** @type {number} */ let b = 0;', '/** @type {number} */ let c = 0;')), []);
});

test('--no-verify and commit -n are hits', () => {
  assert.deepEqual(kinds(diff('a.mjs', "git(['commit', '--no-verify', '-m', 'x']);")), ['no-verify']);
  assert.deepEqual(kinds(diff('bin/x', 'git commit -qn -m x')), ['no-verify']);
  assert.deepEqual(kinds(diff('bin/x', 'git commit -q -m x')), []);
});

test('a waiver with a reason and an owner that resolves is accepted', () => {
  assert.deepEqual(kinds(diff('bin/x', 'git fetch || true # keep(or-true): offline is fine here — person 2026-12-10')), []);
  assert.deepEqual(kinds(diff('bin/x', 'git fetch || true # keep(or-true): offline is fine — report abcdef12')), []);
  assert.deepEqual(kinds(diff('bin/x', 'git fetch || true # keep(or-true): offline is fine — stage LE2')), []);
  assert.equal(ownerResolves('person 2026-02-30', ctx), false, 'a date that is no date');
  assert.equal(ownerResolves('person 2999-01-01', ctx), false, 'a ruling not yet made');
});

test('a bare waiver is refused: no owner, no reason, or an owner that does not resolve', () => {
  assert.deepEqual(kinds(diff('bin/x', 'git fetch || true # keep(or-true): offline is fine')).sort(), ['or-true', 'waiver']);
  assert.deepEqual(kinds(diff('bin/x', 'git fetch || true # keep(or-true): — person 2026-12-10')).sort(), ['or-true', 'waiver']);
  assert.deepEqual(kinds(diff('bin/x', 'git fetch || true # keep(or-true): offline — report 0badc0de')).sort(), ['or-true', 'waiver'], 'a settled report');
  assert.deepEqual(kinds(diff('bin/x', 'git fetch || true # keep(or-true): offline — stage LE9')).sort(), ['or-true', 'waiver'], 'a stage no plan holds');
  assert.deepEqual(waivers('const kept = list.filter((x) => keep(x));', ctx), { ok: new Set(), bare: [] }, 'a call named keep is no waiver');
});

test('a hit in a generated block or in vendored code is dropped', () => {
  const text = 'a\n/* x generated start */\ntry { f(); } catch {}\n/* x generated end */\ntry { g(); } catch {}\n';
  assert.deepEqual(generatedRanges(text), [[2, 4]]);
  const d = 'diff --git a/p/code.js b/p/code.js\n--- a/p/code.js\n+++ b/p/code.js\n@@ -0,0 +3,1 @@\n+try { f(); } catch {}\n@@ -0,0 +5,1 @@\n+try { g(); } catch {}\n';
  const at = { content: () => text, list: () => [] };
  assert.deepEqual(scanAdded(addedLines(d), ctx, at).map((h) => h.line), [5]);
  const lic = { content: () => '', list: (dir) => (dir === 'lib/vendor' ? ['LICENSE', 'x.js'] : []) };
  assert.equal(vendored('lib/vendor/x.js', lic.list), true);
  assert.deepEqual(kinds(diff('lib/vendor/x.js', 'try{a()}catch(e){}'), lic), []);
});

test('quotes and code spans are stripped before the phrases are read', () => {
  assert.equal(strip('say "not yet" and `for now` then ‘later’'), 'say  and  then ');
  assert.deepEqual(scanMessage('A check refuses "not yet" and `for now` in a message.', ctx), []);
  assert.deepEqual(scanMessage("It's the sessions' work, not yet landed.", ctx).map((h) => h.phrase), ['not yet']);
});

test('a deferral phrase outside Open: is a hit; inside Open: it is not', () => {
  const msg = 'x: a fix\n\nThe suite is not yet rerun; the docs follow-up comes next.\n\nOpen: the land, not yet run (waits on the lock).\n- the review, for now pending\n\nDone.';
  assert.deepEqual(scanMessage(msg, ctx).map((h) => [h.line, h.phrase]), [[3, 'not yet'], [3, 'follow-up']]);
});

test('"later" is a deferral only as one, never as an adjective or a time', () => {
  assert.deepEqual(scanMessage('Fix the rest later.', ctx).map((h) => h.kind), ['deferral']);
  assert.deepEqual(scanMessage('Left for later.', ctx).map((h) => h.kind), ['deferral']);
  assert.deepEqual(scanMessage('A later stage reads it; a picker opened 9 s later listed it.', ctx), []);
  assert.deepEqual(scanMessage('Until it finished, but every later call waited.', ctx), []);
  assert.deepEqual(scanMessage('Not yet run — keep(deferral): the lock is held — person 2026-12-10', ctx), []);
});

test('the replay walks a repo\'s commits since a date: added lines and messages, per kind, with samples', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loose-ends-'));
  try {
    const g = (...a) => execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...a], { stdio: 'pipe', encoding: 'utf8' });
    g('init', '-q', '-b', 'main');
    fs.writeFileSync(path.join(dir, 'a.mjs'), 'try { f(); } catch {}\n');
    g('add', 'a.mjs'); g('commit', '-q', '-m', 'a: first\n\nThe review is not yet run.');
    fs.writeFileSync(path.join(dir, 'a.mjs'), 'try { f(); } catch {}\ntry { g(); } catch { /* gone */ }\n');
    fs.mkdirSync(path.join(dir, 'bin'));
    fs.writeFileSync(path.join(dir, 'bin', 'go'), 'git fetch || true\n');
    g('add', 'a.mjs', 'bin/go'); g('commit', '-q', '-m', 'a: second\n\nOpen: the land, for now (waits on the lock).');
    const r = replay(dir, { since: '2000-01-01', ref: 'main', ctx });
    assert.equal(r.commits, 2);
    const c = counts(r.hits);
    assert.deepEqual(Object.keys(c), KINDS);
    assert.equal(c['empty-catch'], 1, 'the second commit adds only the house form');
    assert.equal(c['or-true'], 1);
    assert.equal(c.deferral, 1, 'the second message says it under Open:');
    assert.ok(r.hits.every((h) => /^[0-9a-f]{8}$/.test(h.commit)));
    assert.equal(samples(r.hits, 1)['empty-catch'].length, 1);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

// the review of LE1: each point it found, held
test('a fenced block keeps its lines: an Open: section runs on past it, and line numbers hold', () => {
  assert.deepEqual(scanMessage('Open:\n- a\n```\nx\n```\n- not yet wired, waits on report abcdef12', ctx), []);
  assert.deepEqual(scanMessage('```\nx\n```\nFix the rest later.', ctx).map((h) => h.line), [4]);
});
test('an added line whose text starts "++ " is an added line, never a file header', () => {
  const d = 'diff --git a/bin/x b/bin/x\n--- a/bin/x\n+++ b/bin/x\n@@ -0,0 +1,2 @@\n+++ counter\n+git fetch || true';
  assert.deepEqual(scanAdded(addedLines(d), ctx).map((h) => `${h.kind} ${h.file}:${h.line}`), ['or-true bin/x:2']);
});
test('-n is no-verify only among commit\'s own flags, never inside its message', () => {
  assert.deepEqual(kinds(diff('bin/x', 'git commit -n -m "x"')), ['no-verify']);
  assert.deepEqual(kinds(diff('bin/x', 'git commit -m "add -n flag"')), []);
});
test('a skipped test is found in nested test folders and Python test files too', () => {
  assert.deepEqual(kinds(diff('tests/unit/a.mjs', 'it.only("x", () => {});')), ['only-skip']);
  assert.deepEqual(kinds(diff('pkg/test_foo.py', '@pytest.mark.skip')), ['only-skip']);
});

// LE2: a branch's own loose ends, refused from the gate's date on, warned in older commits, refused while uncommitted
test('the branch check refuses what a branch adds after the gate, warns what it added before, and holds the tree', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loose-ends-'));
  try {
    const g = (env, ...a) => execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...a], { stdio: 'pipe', encoding: 'utf8', env: { ...process.env, ...env } });
    g({}, 'init', '-q', '-b', 'main');
    fs.writeFileSync(path.join(dir, 'a.mjs'), 'f();\n'); g({}, 'add', 'a.mjs'); g({}, 'commit', '-q', '-m', 'base');
    g({}, 'checkout', '-q', '-b', 'work');
    const old = { GIT_AUTHOR_DATE: '2026-12-01T10:00:00Z', GIT_COMMITTER_DATE: '2026-12-01T10:00:00Z' };
    fs.writeFileSync(path.join(dir, 'a.mjs'), 'f();\ntry { g(); } catch {}\n'); g(old, 'commit', '-q', '-am', 'older: a silent catch');
    const clean = checkBranch(dir, { base: 'main', ctx });
    assert.equal(clean.refused.length, 0, 'a commit authored before the gate is warned only');
    assert.deepEqual(clean.warned.map((h) => h.kind), ['empty-catch']);
    fs.writeFileSync(path.join(dir, 'a.mjs'), 'f();\ntry { g(); } catch {}\n// TODO wire it\n'); g({ GIT_AUTHOR_DATE: '2026-12-20T10:00:00Z', GIT_COMMITTER_DATE: '2026-12-20T10:00:00Z' }, 'commit', '-q', '-am', 'newer: wired, the rest for now');
    const now = checkBranch(dir, { base: 'main', ctx });
    assert.deepEqual(now.refused.map((h) => h.kind).sort(), ['deferral', 'todo'], 'a newer commit is held, its message too');
    fs.writeFileSync(path.join(dir, 'a.mjs'), 'f();\ntry { g(); } catch {}\n// TODO wire it\ntry { h(); } catch {}\n');
    const tree = checkBranch(dir, { base: 'main', ctx });
    assert.ok(tree.refused.some((h) => h.commit === 'uncommitted' && h.kind === 'empty-catch'), 'a line not yet committed is held');
    assert.equal(tree.commits, 2);
    // (the review of LE2: the warning window closes, an untracked file is read, and the messages alone are checked)
    const late = checkBranch(dir, { base: 'main', ctx, now: Date.parse('2026-12-22T00:00:00Z') });
    assert.ok(late.refused.some((h) => h.kind === 'empty-catch' && h.commit !== 'uncommitted') && !late.warned.length, 'after the window an older commit is refused too');
    fs.writeFileSync(path.join(dir, 'new.mjs'), 'try { k(); } catch {}\n');
    assert.ok(checkBranch(dir, { base: 'main', ctx }).refused.some((h) => h.file === 'new.mjs'), 'a new file not yet added is read');
    assert.deepEqual(checkMessages(dir, ['main..HEAD'], ctx).refused.map((h) => h.kind), ['deferral']);
    assert.throws(() => checkBranch(dir, { base: 'nowhere', ctx }), (e) => e.code === 'NOBASE');
    // (each way messages-check.sh is called: bin/check's range, bin/land's --no-walk and its commits, pre-push's --not --remotes)
    const cli = (...a) => spawnSync(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), 'loose-ends.mjs'), '--repo', dir, '--messages', ...a], { encoding: 'utf8' }).status;
    const head = execFileSync('git', ['-C', dir, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
    assert.equal(cli('main..HEAD'), 1);
    assert.equal(cli('--no-walk', head), 1, 'bin/land\'s form is read');
    assert.equal(cli(head, '--not', '--remotes'), 1, 'the pre-push hook\'s form is read');
    assert.equal(cli('--output=/tmp/x', 'main..HEAD'), 2, 'an option that writes is refused');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

// LE4's first part: the false forms a whole-tree scan found, each held
test('the detectors\' precision: data, idioms and examples are not loose ends', () => {
  assert.deepEqual(kinds(diff('tests/test-a.mjs', 'd = tree({ rule: "// TODO key" });')), [], 'a TODO inside a string is data');
  assert.deepEqual(kinds(diff('a.mjs', 'f(); // TODO wire it')), ['todo'], 'a TODO in a comment is one');
  assert.deepEqual(kinds(diff('bin/x', 'ts=$(command -v tailscale || true)')), [], 'an answer that may be empty');
  assert.deepEqual(kinds(diff('bin/x', "printf '%s' \"$OUT\" | grep -E 'x' || true")), [], 'a search that may find nothing');
  assert.deepEqual(kinds(diff('bin/x', "grep -E 'a: |b' f || true")), [], 'a search whose pattern holds a bar');
  assert.deepEqual(kinds(diff('bin/x', 'make all || true')), ['or-true'], 'a swallowed failure still is one');
  assert.deepEqual(kinds(diff('bin/deploy', '  *" --public "*) MODE=public ;;', '  *" --password "*) MODE=password ;;', '  *) echo refused; exit 2 ;;')), [], 'a shell case is no comment');
  assert.deepEqual(kinds(diff('a.mjs', '//   FLOOR = 3', '//   alpha = 1 - max(x, FLOOR) / 255', '//   base = round(t / alpha)')), [], 'an indented formula is an example');
  assert.deepEqual(kinds(diff('bin/relay', 'out=$(cmd 2>&1) || true')), [], 'a line the vocabulary allows, with its reason');
});
