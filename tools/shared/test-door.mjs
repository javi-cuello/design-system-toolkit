// The door (.github/workflows/door.yml and its scripts in door/): a piece joined onto main gives one hash on every machine,
// or its conflicting files; the oldest marked request of this repository is taken; what close does with a piece; and the
// workflow keeps every secret out of the jobs that run piece code, and merges with its own key, never GITHUB_TOKEN.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { scratchRepo } from './scratch-repo.mjs';
import { join, gitIn } from '../../.github/workflows/door/join.mjs';
import * as joining from '../../.github/workflows/door/join.mjs'; // (changedIn read off the module: an old door fails at its case, not at import)
import { waiting, badName, tooBig, sharedWith, noAsk, unrecorded, boundBeside, doorBeside, refusalsOf, toolsAt, COMMITS_MAX, LINES_MAX } from '../../.github/workflows/door/pick.mjs';
import { verdict, failedLines, answer } from '../../.github/workflows/door/close.mjs';
import { refusedOf, gather } from '../../.github/workflows/door/refused.mjs';
import { ended, bodyOf, askedBody } from './ship.mjs';
import * as ship from './ship.mjs'; // (stackedOn read off the module: an old ship fails at its case, not at import)
import * as redFirst from '../toolkit-check/red-first.mjs';
import * as widened from '../toolkit-check/widened.mjs';
import { touchesDoor, toolFiles, TOOLS, turnOf, settleOf, standIn } from '../../.github/workflows/door/turn.mjs';
import { held } from './door-time.mjs';
import { addedLines } from './added-lines.mjs';
import * as pick from '../../.github/workflows/door/pick.mjs'; // (linesChanged read off the module: an old pick fails at its case, not at import)

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), FLOWS = path.join(ROOT, '.github/workflows');
/* The commands GitHub's runner would take from a log, by its own rule (actions/runner, ActionCommand.cs and
   ActionCommandManager.cs, read 2 January 2027): "::name …::" opening a line, or "##[name …]" anywhere in it; after stop-commands
   none until its token. */
const obeyed = (log) => {
  const took = []; let token = '';
  for (const line of log.split(/\r\n|\r|\n/)) {
    const [, name, data] = /^\s*::([^\s:]+)(?:\s.*?)?::(.*)$/.exec(line) || /##\[([^\]\s]+)[^\]]*\](.*)/.exec(line) || [];
    if (!name) continue;
    if (token) { if (name === token) token = ''; } else if (name === 'stop-commands') token = data; else took.push(name);
  }
  return took;
};
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'door-'));
try {
  // join: the origin holds main and two pieces; two clones join one piece with the same three facts
  const o = path.join(tmp, 'origin'); fs.mkdirSync(o);
  const r = scratchRepo(o);
  r.git('init', '-q', '-b', 'main'); r.put('a.txt', 'one\n'); r.put('b.txt', 'b\n'); r.git('add', '-A'); r.git('commit', '-qm', 'main');
  const MAIN0 = r.git('rev-parse', 'HEAD');
  r.git('checkout', '-qb', 'piece'); r.put('c.txt', 'new\n'); r.git('add', '-A'); r.git('commit', '-qm', 'a piece');
  const PIECE = r.git('rev-parse', 'HEAD');
  r.git('checkout', '-qb', 'clash', MAIN0); r.put('a.txt', 'clash\n'); r.git('commit', '-qam', 'a clash');
  const CLASH = r.git('rev-parse', 'HEAD');
  r.git('checkout', '-q', 'main'); r.put('a.txt', 'two\n'); r.git('commit', '-qam', 'main moves');
  const MAIN = r.git('rev-parse', 'HEAD');
  const clone = (name) => { const d = path.join(tmp, name); spawnSync('git', ['clone', '-q', o, d]); return d; };
  const facts = { MAIN, HEAD: PIECE, AT: '1767000000', N: '7' };
  const one = join(facts, clone('c1')), two = join(facts, clone('c2'));
  assert.match(one.sha, /^[0-9a-f]{40}$/, 'a piece that merges gives its commit');
  assert.equal(two.sha, one.sha, 'the same three facts give the same hash on another machine');
  const c1 = scratchRepo(path.join(tmp, 'c1'));
  assert.equal(c1.git('rev-parse', `${one.sha}^1`), MAIN, "the join's first parent is the main it was joined onto");
  assert.equal(c1.git('rev-parse', `${one.sha}^2`), PIECE, "and its second the piece's own tip, its hash kept");
  assert.notEqual(join({ ...facts, AT: '1767000001' }, path.join(tmp, 'c1')).sha, one.sha, 'another hour, another hash');
  const clash = join({ ...facts, HEAD: CLASH }, path.join(tmp, 'c1'));
  assert.deepEqual(clash, { conflict: ['a.txt'] }, 'a piece that does not merge gives the files in conflict');
  assert.equal(c1.git('status', '--porcelain'), '', 'and leaves no merge half made');
  const cli = (SHA) => spawnSync(process.execPath, [path.join(FLOWS, 'door/join.mjs'), path.join(tmp, 'c2')], { encoding: 'utf8', env: { ...process.env, ...facts, SHA } });
  assert.equal(cli(one.sha).status, 0, 'the parts go on when they made the hash the door proved');
  const off = cli('0'.repeat(40));
  assert.equal(off.status, 1, 'and stop when they made another');
  assert.match(off.stderr, /the door proved 0{40}/);
  console.log('ok join');

  // the door's private names: bin/door-names records their sha beside them, and bin/ship says when the projects moved since (report 690282ee)
  {
    const doorNames = await import('./door-names.mjs').catch(() => ({})), said = (p, r) => doorNames.namesSaid?.(p, r);
    assert.match(said('(acmeweb)', '') || '', /never set: run bin\/door-names/, 'names never set are said, with the command');
    assert.equal(said('(acmeweb)', `${doorNames.shaOf?.('(acmeweb)\n')}\n`), '', 'the same pattern, its trailing newline aside, says nothing');
    assert.match(said('(acmeweb)|(other)', doorNames.shaOf?.('(acmeweb)')) || '', /projects have moved since .* run bin\/door-names/, 'a pattern moved since is said');
    assert.equal(said('', doorNames.shaOf?.('(?!)')), '', 'no private projects is the pattern that matches nothing, and says nothing once set');
    assert.doesNotMatch([said('(acmeweb)', ''), said('(acmeweb)', 'x')].join(' '), /acmeweb/, 'the pattern is never printed');
    // (node on PATH, and a gh first on it that fails as a missing one would: a CI runner has a real gh in /usr/bin)
    const bin = fs.mkdtempSync(path.join(os.tmpdir(), 'no-gh-'));
    let got = '';
    try {
      fs.symlinkSync(process.execPath, path.join(bin, 'node'));
      fs.writeFileSync(path.join(bin, 'gh'), '#!/bin/sh\necho "gh: not on this machine" >&2\nexit 127\n', { mode: 0o755 });
      got = spawnSync(process.execPath, ['-e', "import('./door-names.mjs').then(m=>console.log(m.namesCheck()))"], { cwd: path.dirname(fileURLToPath(import.meta.url)), env: { ...process.env, PATH: `${bin}:/usr/bin:/bin` }, encoding: 'utf8' }).stdout;
    } finally { fs.rmSync(bin, { recursive: true, force: true }); }
    assert.match(got || '', /could not be checked \(.*gh/, 'the check reaches gh, missing here');
    assert.match(got || '', /could not be checked/, 'a machine without gh is told the check could not run, and bin/ship goes on');
  }


  // bin/ship pushes a door/ branch deleted on GitHub afresh: the lease expects it absent, where this clone's old copy could
  // never hold (report 2d00beac, round-trip's door/round-trip-part3)
  {
    const sd = clone('lease'), s = scratchRepo(sd), git = (...a) => s.git(...a);
    const push = (lease) => spawnSync('git', ['-C', sd, 'push', '-q', lease, 'origin', 'HEAD:door/n'], { encoding: 'utf8' }).status;
    const lease = () => (ship.leaseOf ? ship.leaseOf(git, 'n') : '--force-with-lease');
    s.git('checkout', '-qb', 'n', MAIN); s.put('n.txt', 'n\n'); s.git('add', '-A'); s.git('commit', '-qm', 'n');
    s.git('push', '-q', 'origin', 'HEAD:door/n'); s.git('fetch', '-q', 'origin'); s.git(...ship.FETCH);
    assert.equal(lease(), '--force-with-lease', 'a door/ branch origin holds is leased on what this clone pushed');
    const pushed = s.git('rev-parse', 'HEAD'); r.git('update-ref', 'refs/heads/door/n', MAIN); s.git(...ship.FETCH); // (another clone moves door/n on origin)
    assert.equal(s.git('rev-parse', 'refs/remotes/origin/door/n'), pushed, "bin/ship's fetch leaves origin/door/<name>, the push's lease, as this clone pushed it");
    assert.notEqual(push(lease()), 0, 'so the push refuses to overwrite what another clone pushed since');
    r.git('update-ref', 'refs/heads/door/n', pushed); s.git(...ship.FETCH);
    r.git('branch', '-D', 'door/n'); s.git(...ship.FETCH); s.git('commit', '-q', '--amend', '-m', 'n again');
    assert.equal(push(lease()), 0, 'a door/ branch deleted on the origin since this clone pushed it is pushed afresh');
    s.git(...ship.FETCH);
    assert.equal(lease(), '--force-with-lease', 'and once it is there again, the lease is what this clone pushed');
    r.git('branch', '-D', 'door/n');
  }

  // bin/ship asks nothing of the door for a piece that shares commits with another door/* piece above main: the door
  // refuses both (report 80b0da5e, round-trip's #59); once the piece below merges, the one above ships as it is
  {
    const sd = clone('stacked'), s = scratchRepo(sd), tip = () => s.git('rev-parse', 'HEAD');
    const commit = (f) => { s.put(f, `${f}\n`); s.git('add', '-A'); s.git('commit', '-qm', f); return tip(); };
    const fetch = () => s.git(...ship.FETCH), on = (name) => (ship.stackedOn ? ship.stackedOn(sd, name) : []);
    s.git('checkout', '-qb', 'x', MAIN); const X = commit('x.txt'); s.git('push', '-q', 'origin', 'HEAD:door/x');
    s.git('checkout', '-qb', 'y'); commit('y.txt'); fetch();
    assert.match(on('y').join('\n'), new RegExp(`commit ${X.slice(0, 10)} is also in door/x`), "a piece stacked on a door/ piece that waits is refused before it is pushed, in the door's own words");
    s.git('push', '-q', 'origin', 'HEAD:door/y'); s.git('checkout', '-q', 'x'); fetch();
    assert.equal(on('x').length, 1, 'and the piece below is told while a door/ branch above holds its commits');
    s.git('checkout', '-q', 'y'); assert.deepEqual(on('y').filter((l) => l.includes('door/y')), [], 'its own door/ branch is never counted');
    r.git('merge', '-q', '--no-ff', '--no-edit', 'door/x'); s.git('push', '-q', 'origin', ':door/y'); fetch();
    assert.deepEqual(on('y'), [], 'once the piece below merged, the one above ships as it is, no rebase');
    r.git('reset', '-q', '--hard', MAIN); s.git('push', '-q', 'origin', ':door/x');
  }

  // pick: the oldest open request onto main that carries the mark and comes from a branch of this repository
  const pr = (number, created, o2 = {}) => ({ number, state: 'open', created_at: created, base: { ref: 'main' }, head: { repo: { full_name: 'o/r' } }, labels: [{ name: 'ship' }], ...o2 });
  const pulls = [pr(4, '2026-12-30T10:05:00Z'), pr(3, '2026-12-30T10:00:00Z'), pr(5, '2026-12-30T09:00:00Z', { labels: [] }),
    pr(6, '2026-12-30T08:00:00Z', { head: { repo: { full_name: 'stranger/r' } } }), pr(8, '2026-12-30T07:00:00Z', { base: { ref: 'other' } }), pr(9, '2026-12-30T06:00:00Z', { state: 'closed' })];
  test('the door takes only a request marked for it, the oldest first', () => {
    assert.deepEqual(waiting(pulls, 'o/r', 'ship').map((p) => p.number), [3, 4], "unmarked, a fork's, onto another branch and closed are not taken; the oldest first");
  });

  // the door's refusals (W1.6): judged in pick from git and the API, before any piece code runs
  assert.equal(badName('door/w16-refusals'), '', 'a door/<name> branch is taken');
  assert.match(badName('worktree-w16'), /^its branch worktree-w16 is no door\/<name>/, 'a non-door branch is refused');
  assert.match(badName('door/W16_x'), /no door\/<name>/, 'and a door branch with another name shape');
  // the size leaves out a file whose own text says it is generated (the door's saysGenerated), and counts every other
  {
    const gd = path.join(tmp, 'gen'); fs.mkdirSync(gd); const g = scratchRepo(gd);
    g.git('init', '-q', '-b', 'main'); g.put('hand.mjs', 'export const a = 1;\n'); g.put('gone.mjs', 'a\nb\nc\n'); g.git('add', '-A'); g.git('commit', '-qm', 'base');
    const base = g.git('rev-parse', 'HEAD'), { saysGenerated } = await toolsAt(ROOT);
    g.put('made.css', `/* Generated by tools/x/make.mjs */\n${'.a{}\n'.repeat(899)}`);
    g.put('data/held.json', JSON.stringify({ heldBy: 'tools/x/test-x.mjs "remakes held"', items: Array.from({ length: 600 }, (_, i) => i) }, null, 1));
    g.put('hand.mjs', 'export const a = 2;\nexport const b = 3;\n'); g.put('a b.mjs', 'export const c = 4;\n');
    g.put('data/plain.json', JSON.stringify({ items: [1, 2] }, null, 1));
    g.put('blocky.css', '.hand{}\n/* figui3 generated start — written by plugins/_shared/sync.mjs */\n.a{}\n/* figui3 generated end */\n.more{}\n');
    g.put('late.mjs', 'export const l = 1;\n// Generated by tools/x/make.mjs\n'); g.git('rm', '-q', 'gone.mjs');
    g.put('data/src.json', JSON.stringify({ source: 'https://example.org/x.json', items: [1] }, null, 1)); g.put('tab\tname.mjs', 'export const t = 5;\n');
    g.git('add', '-A'); g.git('commit', '-qm', 'piece');
    const got = pick.linesChanged?.((...a) => g.git(...a), base, g.git('rev-parse', 'HEAD'), saysGenerated);
    assert.deepEqual(got && { lines: got.lines, generated: [...got.generated].sort() }, { lines: 3 + 1 + 6 + 5 + 2 + 3 + 6 + 1, generated: ['data/held.json', 'made.css'] }, 'a file that says it is generated is counted apart, a hand file and a plain JSON counted');
    // (a block claims only itself, a banner past the opening comment claims nothing, a bare source is never compared so
    // claims nothing, a file taken away counts what it took, and a tab in a name is read whole, by numstat's -z)
  }
  assert.deepEqual(tooBig(4, LINES_MAX), [], `four commits and ${LINES_MAX} lines are taken`);
  assert.deepEqual(tooBig(5, 50), [`5 commits over main, over ${COMMITS_MAX}: split it`], '5 commits are refused');
  assert.deepEqual(tooBig(1, 2000), [`2000 lines changed, over ${LINES_MAX}: split it (a file a script writes counts apart where it says so: says-generated.mjs)`], 'a big squash in one commit is refused by its lines');
  assert.deepEqual(sharedWith(['a1', 'b2'], [{ name: '#30', commits: ['c3'] }, { name: 'door/other', commits: ['b2', 'c3'] }]), ['commit b2 is also in door/other'], 'a shared commit is refused, naming where else it is');
  assert.deepEqual(sharedWith(['a1'], [{ name: '#30', commits: ['c3'] }]), [], 'commits of its own alone are taken');
  assert.match(noAsk('A piece\n\nSent with bin/ship.'), /no "Ask:" line/, 'a request with no Ask: line is refused');
  assert.equal(noAsk(bodyOf('A piece')), '', "bin/ship's body carries its Ask: line");
  assert.match(bodyOf('A piece'), /^Ask: A piece$/m, "the last commit's subject");
  const why = ['abcdef12@1796218403 (f1aa2a22aa): no red run on record', 'abcdef12@1796218157 (d32a21041d): no red run on record'];
  assert.deepEqual(unrecorded(why, ['f1aa2a22aa0123456789f1aa2a22aa01234567']), ['fix abcdef12@1796218403 (f1aa2a22aa): no red run on record'], "an unrecorded fix of the piece's own is refused; main's older ones are not its");
  assert.deepEqual(unrecorded(why, ['0123456789']), [], 'a piece with no unrecorded fix is taken');
  {
    const names = String.raw`(acmeweb)|\b(acme[-_. ]web|kit)\b`, clean = { names, branch: 'door/a', messages: [{ sha: 'a'.repeat(40), text: 'A change\n\nRules: none' }], files: ['tools/a.mjs'], added: [{ file: 'tools/a.mjs', line: 3, text: 'const toolkit = 1;' }] };
    const named = (o) => pick.namedIn?.({ ...clean, ...o });
    assert.deepEqual(named({}), [], 'a piece with no private name is taken, a word that holds a short one ("toolkit") included');
    assert.deepEqual(named({ added: [{ file: 'tools/a.mjs', line: 7, text: 'see Acme Web for it' }] }), ['tools/a.mjs:7 carries a private project name'], 'a name in an added line is refused at its line, never repeated');
    assert.deepEqual(named({ messages: [{ sha: 'b'.repeat(40), text: 'useAcmewebTheme moved' }] }), [`commit ${'b'.repeat(10)}'s message, author or committer carries a private project name`], 'in a message, joined inside a word');
    assert.deepEqual(named({ branch: 'door/acme-web-fix' }), ['its branch name carries a private project name'], 'in the branch');
    assert.deepEqual(named({ files: ['tools/a.mjs', 'data/acmeweb.json'] }), ["the path of a file it changes carries a private project name (2 of its 2 files, in git's order)"], 'in a path');
    assert.match(named({ names: '' })[0] || '', /holds no private names .* takes none/, 'with no names the door judges nothing, so it takes nothing');
    assert.doesNotMatch(named({ names: '(acmeweb' })[0] || 'acmeweb', /acmeweb/, 'a pattern it cannot read is said without its text');
    assert.deepEqual(named({ files: ['data/acmeweb.json'], added: [{ file: 'data/acmeweb.json', line: 2, text: '"for": "Acme Web"' }] }), ["the path of a file it changes carries a private project name (1 of its 1 files, in git's order)", 'file 1 of its 1, line 2, carries a private project name'], 'a path that carries a name is never written, even beside its line');
    assert.deepEqual(named({ messages: [{ sha: 'c'.repeat(40), text: 'a <a@acmeweb.example.com>\nt <t@example.com>\nA change' }] }), [`commit ${'c'.repeat(10)}'s message, author or committer carries a private project name`], "an author's address is read with the message");
    assert.deepEqual(named({ files: ['q\tacmeweb.txt'], added: [{ file: '"q\\tacmeweb.txt"', line: 1, text: 'Acme Web' }] }), ["the path of a file it changes carries a private project name (1 of its 1 files, in git's order)", 'a file it changes, line 1, carries a private project name'], 'a path git quotes in its diff is never written either');
    assert.deepEqual(named({ names: '(?!)' }), [], 'the pattern bin/door-names sets on a machine with no private projects matches nothing and refuses nothing');
    {
      const nd = path.join(tmp, 'names'); fs.mkdirSync(nd); const g = scratchRepo(nd);
      g.git('init', '-q', '-b', 'main'); g.put('gone-acmeweb.txt', 'x\n'); g.put('keep.txt', 'a\n'); g.git('add', '-A'); g.git('commit', '-qm', 'base');
      const base = g.git('rev-parse', 'HEAD');
      g.git('rm', '-q', 'gone-acmeweb.txt'); fs.writeFileSync(path.join(nd, 'blob.bin'), Buffer.from('\0\0made for Acme Web\0\n')); g.git('add', '-A');
      g.git('commit', '-qm', 'a piece', '--author=a <a@acmeweb.example.com>'); // (the suite's env names the committer)
      const got = pick.carried?.((...a) => g.git(...a), base, g.git('rev-parse', 'HEAD'), addedLines);
      assert.deepEqual(got?.files, ['blob.bin'], 'a path it deletes is no path it carries');
      fs.writeFileSync(path.join(nd, 'café-acmeweb.txt'), 'x\n'); g.git('add', '-A'); g.git('commit', '-qm', 'an accented path');
      assert.deepEqual(pick.carried((...a) => g.git(...a), base, g.git('rev-parse', 'HEAD'), addedLines).files, ['blob.bin', 'café-acmeweb.txt'], 'an accented path is read as written, not quoted, so a name in it is seen');
      g.git('reset', '-q', '--hard', 'HEAD~1');
      assert.deepEqual(named(got || {}), [`commit ${g.git('rev-parse', 'HEAD').slice(0, 10)}'s message, author or committer carries a private project name`, 'blob.bin:1 carries a private project name'], 'a binary file is read as text, and the author\'s address with the message');
    }
    const diff = 'diff --git a/n.md b/n.md\n--- a/n.md\n+++ b/n.md\n@@ -1,2 +1,2 @@\n-made for Acme Web\n+made for a project\n keep\n';
    assert.deepEqual(named({ added: addedLines(diff) }), [], 'a name in a line taken away is carried no more: only added lines are read (added-lines.mjs, the door\'s tool)');
    assert.deepEqual(named({ added: addedLines('diff --git a/q.sql b/q.sql\n--- a/q.sql\n+++ b/q.sql\n@@ -1 +1 @@\n--- x\n+++ made for Acme Web\n') }), ['a file it changes, line 1, carries a private project name'], 'a line `-- x` made `++ made for Acme Web` reads in -U0 as `--- x`/`+++ …`: it is content inside its hunk, and refused');
  }
  const B = widened;
  assert.match(boundBeside([{ file: 'tools/x.mjs', before: 'const LIMIT = 5; // chosen (2026-12-01)\nrun();\n', after: 'const LIMIT = 9; // chosen (2026-12-31)\nrun(2);\n' }], B), /raises LIMIT in tools\/x\.mjs beside other changes/, 'a raised bound beside another change in its file is refused');
  assert.match(boundBeside([{ file: 'tools/x.mjs', before: 'const LIMIT = 5;\n', after: 'const LIMIT = 9;\n' }, { file: 'README.md', before: 'a\n', after: 'b\n' }], B), /raises LIMIT/, 'and beside a change in another file');
  assert.equal(boundBeside([{ file: 'tools/x.mjs', before: '// chosen (2026-12-01)\nconst LIMIT = 5;\nrun();\n', after: '// chosen (2026-12-31): more\nconst LIMIT = 9;\nrun();\n' }], B), '', 'a bound raised alone, its comment with it, is taken');
  assert.equal(boundBeside([{ file: 'tools/x.mjs', before: 'const LIMIT = 5;\nrun();\n', after: 'const LIMIT = 5;\nrun(2);\n' }], B), '', 'no bound moved: taken');
  assert.match(boundBeside([{ file: 'tools/x.mjs', before: 'const LIMIT = 5;\nconst PORT = 80;\n', after: 'const LIMIT = 9;\nconst PORT = 70;\n' }], B), /raises LIMIT/, 'another const changed beside a raised bound is a change beside it');
  assert.equal(boundBeside([{ file: 'tools/x.mjs', before: 'const LIMIT = 9;\nrun();\n', after: 'const LIMIT = 5;\nrun(2);\n' }], B), '', 'a lowered bound beside other changes is a tightening: taken');
  assert.equal(boundBeside([{ file: 'tools/test-x.mjs', before: 'const LIMIT = 5;\nrun();\n', after: 'const LIMIT = 9;\nrun(2);\n' }], B), '', "a test's const is no bound (widened.mjs's own exclusions): taken");
  assert.match(boundBeside([{ file: 'tools/x.mjs', before: 'const RUNS_MIN = 5;\nrun();\n', after: 'const RUNS_MIN = 3;\nrun(2);\n' }], B), /raises RUNS_MIN/, 'a floor lowered is a widening too: refused');
  assert.match(doorBeside(['.github/workflows/door/pick.mjs', 'README.md'], [], redFirst), /changes the door .*beside other files/, 'a door script beside another file is refused');
  assert.match(doorBeside(['.github/workflows/door.yml', 'tools/x.mjs'], [], redFirst), /changes the door/, 'and door.yml beside one');
  assert.equal(doorBeside(['.github/workflows/door.yml', '.github/workflows/door/pick.mjs', 'tools/shared/test-door.mjs'], [], redFirst), '', 'the door alone, its own suite with it, is taken');
  assert.equal(doorBeside(['README.md', 'tools/x.mjs'], [], redFirst), '', 'a piece that leaves the door alone is taken');
  const record = `tools/toolkit-check/red-cases/1e13283f@${Date.UTC(2027, 0, 1) / 1000}.json`;
  assert.equal(doorBeside(['.github/workflows/door/pick.mjs', 'tools/shared/test-door.mjs', record], [record], redFirst), '', "a door fix's red record it adds rides with it");
  assert.match(doorBeside(['.github/workflows/door/pick.mjs', record], [], redFirst), /changes the door/, '…but not one it edits or takes away');
  assert.match(doorBeside(['.github/workflows/door/pick.mjs', 'tools/toolkit-check/red-cases/x.mjs'], ['tools/toolkit-check/red-cases/x.mjs'], redFirst), /changes the door/, '…and nothing else in that folder');
  assert.equal(doorBeside(['.github/workflows/door/pick.mjs', 'kept/one'], ['kept/one'], { recordOf: (f) => (f === 'kept/one' ? 'kept' : null) }), '', "which file is a red record is asked of red-first.mjs's recordOf, never a pattern of the door's own");
  assert.deepEqual(refusalsOf({ branch: 'door/a', body: bodyOf('a'), commits: 1, lines: 10, shared: [], unrecorded: [], bound: '', door: '' }), [], 'a piece with none of them is taken');
  assert.equal(refusalsOf({ branch: 'x', body: '', commits: 5, lines: 10, shared: ['s'], unrecorded: ['u'], bound: 'b', door: 'd' }).length, 7, 'each refusal a line of its own');
  // the tools the refusals run are the door's own, from its ref's tree, and a change to any file they run through is the door
  const tools = await toolsAt(ROOT);
  assert.equal(typeof tools.fresh, 'function', "worktree.mjs's fresh, from the tree given");
  assert.equal(typeof tools.raisedIn, 'function', "widened.mjs's raisedIn");
  assert.equal(typeof tools.redFirst.read, 'function', "red-first.mjs's read");
  assert.equal(typeof tools.saysGenerated, 'function', "says-generated.mjs's saysGenerated");
  // the picker run whole, with the door's tools from this tree: a door piece with the red record it adds is joined, one with another file refused
  {
    const po = path.join(tmp, 'pick-origin'), bin = path.join(tmp, 'pick-bin'), listed = path.join(tmp, 'pulls.json'), redAt = (at) => `${redFirst.RECORDS}/0a0b0c0d@${at}.json`; fs.mkdirSync(po); fs.mkdirSync(bin);
    const pr = scratchRepo(po); pr.git('init', '-q', '-b', 'main'); pr.git('config', 'uploadpack.allowAnySHA1InWant', 'true');
    const quoting = { GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'core.quotePath', GIT_CONFIG_VALUE_0: 'true' }; // (git's own default, whatever this machine sets)
    pr.put('a.txt', 'one\n'); pr.put(redAt(4), '{"at":4}\n'); pr.git('add', '-A'); pr.git('commit', '-qm', 'main\n\nReport: 0a0b0c0d');
    fs.writeFileSync(path.join(bin, 'gh'), '#!/bin/sh\ncat "$PULLS"\n', { mode: 0o755 });
    const picked = (name, beside, door = '.github/workflows/door/x.mjs', text = '1\n') => {
      pr.git('checkout', '-qb', `door/${name}`, 'main'); pr.put(door, text); pr.put(beside, '{}\n'); pr.git('add', '-A'); pr.git('commit', '-qm', name);
      const sha = pr.git('rev-parse', 'HEAD'), work = path.join(tmp, `pick-${name}`), out = path.join(tmp, `${name}.out`); pr.git('checkout', '-q', 'main');
      pr.git('clone', '-q', po, work);
      fs.writeFileSync(listed, JSON.stringify([[{ number: 5, state: 'open', created_at: '2027-01-01T00:00:00Z', body: bodyOf(name), labels: [{ name: 'ship' }], base: { ref: 'main' }, head: { ref: `door/${name}`, sha, repo: { full_name: 'a/b' } } }]]));
      const ranPick = spawnSync(process.execPath, [path.join(FLOWS, 'door/pick.mjs')], { cwd: work, encoding: 'utf8', env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, PULLS: listed, ...quoting, GITHUB_REPOSITORY: 'a/b', MARK: 'ship', GITHUB_OUTPUT: out, DOOR_TREE: ROOT, TRIAL_BRANCH: '' } });
      assert.equal(ranPick.status, 0, ranPick.stderr);
      return Object.fromEntries([['said', ranPick.stdout + ranPick.stderr], ...fs.readFileSync(out, 'utf8').trim().split('\n').map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)])]);
    };
    const joined = picked('with-record', redAt(5)), turned = picked('with-other', 'tools/x.mjs');
    assert.deepEqual([/^[0-9a-f]{40}$/.test(joined.sha), joined.conflict, joined.refused], [true, '[]', '[]'], 'the picker run whole takes a door piece with the red record it adds');
    assert.deepEqual([turned.sha, turned.conflict, JSON.parse(turned.refused).length, /changes the door/.test(turned.refused)], ['', '[]', 1, true], '…and refuses one with another file beside it, for that alone');
    assert.match(picked('with-old-record', redAt(4)).refused, /changes the door/, '…or with a red record it edits, which it did not add');
    assert.match(picked('with-accent', 'tools/x.mjs', '.github/workflows/door/é.mjs').refused, /changes the door/, "a door file whose name git would put in quotes is known as the door's");
    assert.match(picked('with-space', ' tools/shared/test-door.mjs').refused, /changes the door/, 'nor is a file whose name opens with a space taken for the suite');
    const broken = picked('with-break', 'tools/x.mjs', '.github/workflows/door/a\n::error::x.mjs');
    assert.deepEqual([/changes the door/.test(broken.refused), JSON.parse(broken.refused).join('').includes('\n'), obeyed(broken.said)], [true, false, []], 'a line break in a name writes no line of its own, here or where the close prints it');
    const made = picked('with-generated', 'b.txt', 'made\n::x.mjs', '// Generated by tools/x.mjs\n');
    assert.deepEqual([/counts apart .*made ::x\.mjs/.test(made.said), obeyed(made.said)], [true, []], 'nor does the name of a file counted apart');
    // what a piece says is never the runner's command, wherever in a line it stands: the close and the parts' gathering, run whole
    const words = ['::error file=a:1::a', '  ::add-mask::b', 'a file named ##[error]c', 'd\r::warning::e'], told = path.join(tmp, 'pick-told'); fs.mkdirSync(path.join(told, 'refused-0'), { recursive: true });
    fs.writeFileSync(path.join(told, 'refused-0', 'refused.txt'), `${words.join('\n')}\n`); fs.writeFileSync(listed, '[[]]');
    const ranDoor = (script, args, env, ends = 0) => { const r = spawnSync(process.execPath, [path.join(FLOWS, 'door', script), ...args], { cwd: path.join(tmp, 'pick-with-record'), encoding: 'utf8', env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, PULLS: listed, GITHUB_OUTPUT: path.join(tmp, 'ran.out'), ...env } }); assert.equal(r.status, ends, r.stderr); return r.stdout + r.stderr; };
    const closing = { N: 'trial', HEAD: 'a'.repeat(40), MAIN: 'b'.repeat(40), MARK: 'ship', GITHUB_REPOSITORY: 'a/b', REFUSES: JSON.stringify(words) };
    for (const said of [ranDoor('close.mjs', [], closing), ranDoor('refused.mjs', ['--gather', told, 'success', '1'], {})])
      assert.deepEqual([words.every((w) => said.includes(w)), obeyed(said)], [true, []], "a piece's words come out whole, and none as a command of the runner's");
    const named = picked('with-command', 'tools/x.mjs', '.github/workflows/door/##[error]x.mjs');
    assert.deepEqual([named.said.includes('##[error]x.mjs'), obeyed(named.said)], [true, []], 'nor is the name of a file the pick refuses');
    // GitHub's answer holds every request's title and body: where asking it fails, Node prints it with the error nobody caught
    fs.writeFileSync(listed, `${words.join('\n')}\n`); fs.writeFileSync(path.join(bin, 'gh'), '#!/bin/sh\ncat "$PULLS"; cat "$PULLS" >&2; exit 1\n');
    for (const said of [ranDoor('close.mjs', [], closing, 1), ranDoor('pick.mjs', [], closing, 1)])
      assert.deepEqual([said.includes(words[0]), obeyed(said)], [true, []], 'nor what an error nobody caught prints');
    fs.writeFileSync(path.join(bin, 'gh'), '#!/bin/sh\ncat "$PULLS"\n');
    assert.deepEqual(obeyed(words.join('\n')), ['error', 'add-mask', 'error', 'warning'], '(each of them is one where nothing holds it back)');
    pr.git('checkout', '-qb', 'clash-a', 'main'); pr.put('é\n::x.txt', 'a\n'); pr.git('add', '-A'); pr.git('commit', '-qm', 'a'); pr.git('checkout', '-qb', 'clash-b', 'main'); pr.put('é\n::x.txt', 'b\n'); pr.git('add', '-A'); pr.git('commit', '-qm', 'b');
    const clashing = path.join(tmp, 'pick-clash'); pr.git('clone', '-q', po, clashing);
    assert.deepEqual(join({ MAIN: pr.git('rev-parse', 'clash-a'), HEAD: pr.git('rev-parse', 'clash-b'), AT: '1767000000', N: '8' }, clashing), { conflict: ['é ::x.txt'] }, 'a conflict names its file as it is, in one line');
    pr.git('checkout', '-qb', 'moved', 'door/with-other'); pr.git('mv', '.github/workflows/door/x.mjs', 'tools/y.mjs'); pr.git('commit', '-qm', 'moved');
    assert.ok(touchesDoor(joining.changedIn(gitIn(po), 'door/with-other', 'moved')), 'a file moved out of the door is a change to it');
  }
  await assert.rejects(toolsAt(''), /no tree of the door's own/, 'no tree given: a throw, which the pick answers like a conflict');
  const ran = await toolFiles(ROOT);
  for (const f of [...Object.values(TOOLS), 'tools/shared/count.mjs']) assert.ok(ran.includes(f), `${f} is a file the door's tools run through`);
  assert.equal(touchesDoor(['tools/shared/count.mjs'], ran), true, "a change to a file the door's tools run through is the door");
  console.log('ok refusals');

  // close: what it does with a piece, in the order it asks
  const base = { pull: { state: 'open', labels: [{ name: 'ship' }], head: { sha: 'h' } }, HEAD: 'h', MARK: 'ship', conflict: [], parts: 'success', mainNow: 'm', MAIN: 'm' };
  assert.equal(verdict(base).act, 'push', 'a green piece onto the main it was proven on is pushed');
  assert.equal(verdict({ ...base, pull: { ...base.pull, labels: [] } }).act, 'drop', 'its mark taken off: dropped');
  assert.equal(verdict({ ...base, pull: { ...base.pull, state: 'closed' } }).act, 'drop', 'closed: dropped');
  assert.equal(verdict({ ...base, pull: { ...base.pull, head: { sha: 'h2' } } }).act, 'again', 'pushed to while proven: taken again');
  assert.deepEqual(verdict({ ...base, conflict: ['a.txt'], parts: 'skipped' }), { act: 'back', why: 'it conflicts with main', lines: ['conflict in a.txt'] }, 'a conflict goes back with its files');
  assert.deepEqual(verdict({ ...base, conflict: ['the door could not take it: fetch failed'], parts: 'skipped' }), { act: 'back', why: 'the door could not take it', lines: ['the door could not take it: fetch failed'] }, 'a piece the door could not take goes back as such, not as a conflict');
  test('a piece goes back unless its check in parts passed', () => {
    assert.deepEqual(verdict({ ...base, parts: 'failure' }), { act: 'back', why: 'its check is red' }, 'a red check goes back');
    assert.equal(verdict({ ...base, parts: 'cancelled' }).act, 'back', 'a check that never ended is no pass');
    assert.equal(verdict({ ...base, parts: 'failure', mainNow: 'm2' }).act, 'back', 'a red piece goes back whether main moved or not');
  });
  assert.equal(verdict({ ...base, mainNow: 'm2' }).act, 'again', 'main moved while it was proven: never pushed untested, taken again');
  assert.deepEqual(verdict({ ...base, refuses: ['5 commits over main, over 4: split it'], parts: 'skipped' }), { act: 'back', why: 'the door refuses it', lines: ['5 commits over main, over 4: split it'] }, "a piece the pick refused goes back with the pick's lines");
  assert.deepEqual(failedLines([{ name: 'parts / part (3)', conclusion: 'failure', steps: [{ name: 'this part of bin/check', conclusion: 'failure' }, { name: 'pnpm', conclusion: 'success' }] }, { name: 'pick', conclusion: 'success' }]),
    ['parts / part (3)', '  this part of bin/check'], 'the failed jobs and their failed steps, a line each');
  // what a red part tells the door: its check's closing summary, under the part's name (W1.3)
  const OUT = 'step one ok\n\u001b[31mstep two FAIL\u001b[0m\n== 1 FAILED (detail above each):\n  - every README and skill reads plainly\n   what each failure said, in brief:\n   | tools/shared/README.md: 825 words of prose (limit 800)\n';
  assert.deepEqual(refusedOf(OUT, 'part 1'), ['part 1', '  == 1 FAILED (detail above each):', '    - every README and skill reads plainly', '     what each failure said, in brief:', '     | tools/shared/README.md: 825 words of prose (limit 800)'], "a red part's summary, under its name, colour gone");
  assert.deepEqual(refusedOf('a\nb\nkilled\n', 'part 2'), ['part 2', '  a', '  b', '  killed'], 'with no summary, its last lines');
  const told = path.join(tmp, 'told'); for (const [n, t] of [['0', ''], ['1', 'part 1\n  == 1 FAILED\n']]) { fs.mkdirSync(path.join(told, `refused-${n}`), { recursive: true }); fs.writeFileSync(path.join(told, `refused-${n}`, n), t); }
  assert.deepEqual(gather(told, 'success'), { result: 'failure', refused: ['part 1', '  == 1 FAILED'] }, 'the parts told together: one red part makes the piece red');
  fs.writeFileSync(path.join(told, 'refused-1', '1'), '');
  assert.deepEqual(gather(told, 'success'), { result: 'success', refused: [] }, 'no part told anything: green');
  assert.deepEqual(gather(told, 'failure'), { result: 'failure', refused: ['the parts are not the whole check: a step ran in none, or in two'] }, 'every part green but not the whole check: red, said');
  assert.deepEqual(gather(told, 'success', 3), { result: 'failure', refused: ['part 2', '  told nothing: it stopped before its end (cancelled, timed out, or a step before its check failed)'] }, 'a part that told nothing is named, not blamed on the deal');
  assert.deepEqual(gather(path.join(tmp, 'none'), 'success'), { result: 'failure', refused: ['no part told the door what it found'] }, 'nothing told at all is no pass');
  const said = answer('its check is red', ['part 1', '  x'], 'ship');
  assert.match(said, /^\*\*Not merged: its check is red\.\*\*/, 'the answer leads with why');
  assert.match(said, /\nrefused:\n```text\npart 1\n  x\n```$/, 'and holds one refused: list');

  // ship: the session's wait ends when the door ends the piece, merged or back with its list (W1.3)
  const since = '2026-12-31T10:00:00Z', open = { state: 'open', merged_at: null, labels: [{ name: 'ship' }] };
  test('the end of a request reaches its bin/ship, a refusal as its list', () => {
    assert.equal(ended({ pull: open, comments: [], since, mark: 'ship' }), null, 'still marked: still waiting');
    assert.deepEqual(ended({ pull: { ...open, state: 'closed', merged_at: '2026-12-31T10:12:00Z' }, comments: [], since, mark: 'ship' }), { end: 'merged', at: '2026-12-31T10:12:00Z' }, 'merged: done');
    const back = { created_at: '2026-12-31T10:13:00Z', body: `${said}\n\n[The door's run](u), on abc` };
    assert.deepEqual(ended({ pull: { ...open, labels: [] }, comments: [back], since, mark: 'ship' }), { end: 'back', lines: ['Not merged: its check is red.', 'part 1', '  x'] }, "back: the door's answer, its refused: list");
    assert.deepEqual(ended({ pull: { ...open, labels: [] }, comments: [{ ...back, created_at: '2026-12-31T09:00:00Z' }], since, mark: 'ship' }), { end: 'unmarked' }, "an answer from before this ask is not this one's: unmarked with no answer, which the wait ends on if it lasts");
    assert.deepEqual(ended({ pull: { ...open, state: 'closed' }, comments: [], since, mark: 'ship' }), { end: 'closed' }, 'closed unmerged: done, said');
    assert.deepEqual(ended({ pull: { ...open, labels: [] }, comments: [{ created_at: '2026-12-31T10:14:00Z', body: 'lgtm' }], since, mark: 'ship' }), { end: 'unmarked' }, "a later comment that is not the door's answer is no refusal");
  });
  assert.match(askedBody('A piece\n\nSent with bin/ship.', 'A piece'), /^Ask: A piece\n\nA piece\n\nSent with bin\/ship\.$/, "a request opened before, with no Ask: line, gets its line on top");
  assert.equal(noAsk(askedBody('', 'A piece')), '', 'which the door takes');
  assert.equal(askedBody(bodyOf('A piece'), 'A piece'), null, 'one that has it is left as it is');

  // turn: a new door takes over only once its own code has landed a test change (W1.4)
  assert.equal(touchesDoor(['README.md', '.github/workflows/door/close.mjs']), true, "a door script is the door");
  assert.equal(touchesDoor(['.github/workflows/check-parts.yml']), true, 'so is the check in parts');
  assert.equal(touchesDoor(['.github/workflows/door.yml']), true, "door.yml, the shell, live on its merge, is still tried, so a broken one is told");
  assert.equal(touchesDoor(['tools/x.mjs', '.github/workflows/check.yml']), false, 'the rest is no door');
  assert.deepEqual(turnOf({ live: 'a1', next: 'b2' }), { mode: 'next', ref: 'b2' }, 'a candidate: this run is its trial');
  assert.deepEqual(turnOf({ live: 'a1', next: 'a1' }), { mode: 'live', ref: 'a1' }, 'door-next at door-live: no candidate (both tags always stand)');
  assert.throws(() => turnOf({ live: 'a1', next: null }), /must both be tagged/, 'a missing tag is said, never run around');
  assert.equal(settleOf({ mode: 'next', landed: true }).act, 'move', 'its trial landed: door-live moves to it');
  assert.equal(settleOf({ mode: 'next', landed: false }).act, 'drop', 'its trial did not land: it is dropped, door-live stays');
  assert.equal(settleOf({ mode: 'next', landed: false, closed: '', moved: true }).act, 'drop', 'a close that failed beside a main that moved is dropped, not taken again (report 75797eff)');
  assert.equal(settleOf({ mode: 'next', landed: false, closed: 'again' }).act, 'again', 'the close said again (main moved while it was proven): taken again, not dropped');
  assert.equal(settleOf({ mode: 'next', landed: false, closed: 'back' }).act, 'drop', 'a trial sent back is dropped');
  assert.equal(settleOf({ mode: 'live', landed: true, files: ['.github/workflows/door/pick.mjs'] }).act, 'try', 'a door piece landed: its code is tried next');
  assert.equal(settleOf({ mode: 'live', landed: true, files: ['README.md'] }).act, 'none', 'any other piece: nothing turns');
  assert.equal(settleOf({ mode: 'live', landed: true, files: ['tools/shared/count.mjs'], tools: ['tools/shared/count.mjs'] }).act, 'try', "a piece changing a file the door's tools run through: tried next");
  assert.equal(settleOf({ mode: 'live', landed: false, files: ['.github/workflows/door/pick.mjs'] }).act, 'none', 'a door piece sent back: nothing turns');
  assert.deepEqual(verdict({ pull: standIn('m1', 'ship'), HEAD: 'm1', MARK: 'ship', conflict: [], parts: 'success', mainNow: 'M', MAIN: 'M' }), { act: 'push' }, "the trial's stand-in request is closed like any piece");
  console.log('ok turn');

  // the workflow: the parts are check-parts.yml's, called with the pick's facts; no job that runs piece code holds a secret
  const door = fs.readFileSync(path.join(FLOWS, 'door.yml'), 'utf8'), parts = fs.readFileSync(path.join(FLOWS, 'check-parts.yml'), 'utf8');
  const jobs = Object.fromEntries(door.slice(door.indexOf('\njobs:\n')).split(/\n(?= {2}[a-z-]+:)/).slice(1).map((b) => [/^ {2}([a-z-]+):/.exec(b)[1], b]));
  assert.deepEqual(Object.keys(jobs), ['turn', 'pick', 'parts-live', 'parts-next', 'close', 'settle'], "the turn, the piece's three steps with the parts at either door, and the settle: the reader is W1.8's, not here");
  assert.match(jobs['parts-live'], /uses: [\w.-]+\/[\w.-]+\/\.github\/workflows\/check-parts\.yml@door-live\n/, 'the live parts are check-parts.yml at door-live');
  assert.match(jobs['parts-next'], /uses: [\w.-]+\/[\w.-]+\/\.github\/workflows\/check-parts\.yml@door-next\n/, "a trial's at door-next");
  const same = (job, m) => job.replaceAll(`door-${m}`, 'D').replaceAll(`parts-${m}`, 'X').replaceAll(`'${m}'`, "'M'");
  assert.equal(same(jobs['parts-live'], 'live'), same(jobs['parts-next'], 'next'), 'the two differ only in their door');
  for (const job of ['pick', 'close']) assert.match(jobs[job], /node "\$RUNNER_TEMP\/door\/[a-z]+\.mjs"/, `${job} runs the door's code at the turn's ref, never main's`);
  for (const f of fs.readdirSync(path.join(FLOWS, 'door'))) if (f !== 'join.mjs') assert.doesNotMatch(fs.readFileSync(path.join(FLOWS, 'door', f), 'utf8'), /--name-(only|status)/, `${f} reads a diff's file names through join.mjs's changedIn alone`);
  assert.match(jobs.settle, /node "\$RUNNER_TEMP\/door\/turn\.mjs" --settle/, 'the settle runs the live door\'s turn.mjs');
  for (const f of fs.readdirSync(path.join(FLOWS, 'door'))) if (f !== 'turn.mjs') assert.doesNotMatch(fs.readFileSync(path.join(FLOWS, 'door', f), 'utf8'), /refs\/tags|door-live|door-next/, `${f}: only turn.mjs moves the door's tags`);
  jobs.parts = jobs['parts-live'];
  const given = [...jobs.parts.matchAll(/^ {6}([a-z]+): \$\{\{ needs\.pick\.outputs\.\1 \}\}$/gm)].map((m) => m[1]).sort();
  const takes = [...parts.slice(parts.indexOf('workflow_call:'), parts.indexOf('\npermissions:')).matchAll(/^ {6}([a-z]+): \{ type: string, required: true \}$/gm)].map((m) => m[1]).sort();
  assert.deepEqual(given, takes, 'the door gives check-parts every fact it takes, each from the pick');
  assert.ok(given.length === 5, 'main, head, at, n and sha');
  for (const [name, text] of Object.entries(jobs)) if (!['close', 'settle', 'parts', 'pick'].includes(name)) assert.doesNotMatch(text, /secrets\.|environment:/, `${name}: no secret, no environment`);
  assert.deepEqual([...jobs.pick.matchAll(/secrets\.([A-Z_]+)/g)].map((m) => m[1]), ['DOOR_NAMES'], 'the pick, which runs no piece code, holds the private names alone, never a key');
  assert.match(jobs.pick, /^ {4}environment: door\b/m, 'from the door environment, which opens to main only');
  assert.doesNotMatch(parts, /secrets\.|environment:/, 'nor the check in parts');
  assert.match(jobs.close, /KEY: \$\{\{ secrets\.DOOR_KEY \}\}/, 'the close merges with the door key');
  assert.doesNotMatch(door + parts, /contents: write|self-hosted/, 'no job may push with GITHUB_TOKEN, none runs on a self-hosted machine');
  const nameOf = /^ {4}name: '(close #)\$\{\{ needs\.pick\.outputs\.n \}\}'/m.exec(jobs.close);
  assert.ok(nameOf, "the close job is named for its request");
  assert.deepEqual(held([{ name: 'pick', started_at: '2026-12-30T10:00:00Z' }, { name: `${nameOf[1]}12`, completed_at: '2026-12-30T10:05:00Z', conclusion: 'success' }]), { n: 12, from: Date.parse('2026-12-30T10:00:00Z') / 1000, to: Date.parse('2026-12-30T10:05:00Z') / 1000 }, 'and the measure reads that name');
  // the parts tell the door, not a failed run (W1.3): the step goes on when called by the door, and its verdict reaches the close
  const step = parts.slice(parts.indexOf('- name: this part of bin/check'), parts.indexOf('- name: what this part tells the door'));
  assert.match(step, /continue-on-error: \$\{\{ inputs\.sha != '' \}\}/, "a part's check goes on when red, only for the door");
  assert.match(step, /timeout-minutes: (\d+)/, 'and has its own ceiling');
  assert.ok(+/timeout-minutes: (\d+)/.exec(step)[1] < +/ {4}timeout-minutes: (\d+)/.exec(parts)[1], "under the part's job's, so a hung check is still told");
  assert.match(parts, /refused: \{ value: '\$\{\{ jobs\.whole\.outputs\.refused \}\}' \}/, 'the check in parts gives its refused: list');
  const n = /part: \[([\d, ]+)\]/.exec(parts)[1].split(',').length;
  assert.match(parts, new RegExp(`--gather "\\$RUNNER_TEMP/told" "\\$\\{\\{ steps\\.whole\\.outcome \\}\\}" ${n} `), 'whole gathers every one of the matrix\'s parts');
  assert.match(jobs.close, /PARTS: \$\{\{ needs\.parts-live\.outputs\.result \|\| needs\.parts-next\.outputs\.result \|\| \(needs\.parts-live\.result == 'skipped' && needs\.parts-next\.result \|\| needs\.parts-live\.result\) \}\}/, "the close takes the parts' verdict at either door, their job's result where they told none");
  assert.match(jobs.close, /REFUSED: \$\{\{ needs\.parts-live\.outputs\.refused \|\| needs\.parts-next\.outputs\.refused \}\}/, 'and their list');
  assert.match(jobs.pick, /refused: \$\{\{ steps\.p\.outputs\.refused \}\}/, "the pick gives its refusals (W1.6)");
  assert.match(jobs.close, /REFUSES: \$\{\{ needs\.pick\.outputs\.refused \}\}/, 'and the close answers them');
  for (const [job, ref] of [['pick', 'ref'], ['settle', 'live']]) {
    assert.match(jobs[job], new RegExp(`git archive "\\$\\{\\{ needs\\.turn\\.outputs\\.${ref} \\}\\}" tools standards \\| tar -x -C "\\$RUNNER_TEMP/tree"`), `${job} takes the door's tools from its ref, never main's`);
    assert.match(jobs[job], /DOOR_TREE: \$\{\{ runner\.temp \}\}\/tree/, 'and gives their tree');
  }
  assert.doesNotMatch(parts, /node \.github\/workflows\/door\//, "check-parts runs the door's own scripts, never the piece's tree's");
  assert.match(parts, /git show "\$\{\{ job\.workflow_sha \}\}:\.github\/workflows\/door\/refused\.mjs"/, 'taken from its own commit');
  console.log('ok the workflow');
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
