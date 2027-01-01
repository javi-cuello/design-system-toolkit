#!/usr/bin/env node
// closing.mjs: what the closing pass computes — the user-facing files among a
// change, a repo's unshipped state, cases proven on paper. Run by bin/check.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { facing, repoState, upstreamLines, fetchDue, markFetch, fetchFailed, tracedCases, pluginsChanged, stillNamed, sessionsOwed, ciMain, pass, plansOwed } from './closing.mjs';
import { folderName } from '../memory-check/check.mjs';
import { seenLine } from '../shared/machines.mjs';

assert.deepEqual(facing(['site/templates/home.php', 'assets/design-system/base/_layout.sass', 'public/fonts/Inter.woff2', 'src/design-system/button/button.scss',
  'tests/parity/screens.json', 'src/design-system/button/button.stories.tsx', 'content/jobs/1.txt', 'tools/parity/run.mjs', 'kirby/src/x.php', 'README.md']),
  ['site/templates/home.php', 'assets/design-system/base/_layout.sass', 'public/fonts/Inter.woff2', 'src/design-system/button/button.scss'],
  'templates, styles and fonts face the user; tests, stories, content, vendored code and docs do not');

// a repo with no upstream, one commit, one uncommitted change
const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'closing-'));
const git = (...a) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'x', GIT_AUTHOR_EMAIL: 'x@x', GIT_COMMITTER_NAME: 'x', GIT_COMMITTER_EMAIL: 'x@x' } });
git('init', '-q'); fs.writeFileSync(path.join(repo, 'a.txt'), '1'); git('add', 'a.txt'); git('commit', '-q', '-m', 'one');
fs.writeFileSync(path.join(repo, 'b.css'), 'x');
fs.writeFileSync(path.join(repo, 'el año.css'), 'x'); // a space and a letter outside ASCII: named as it is, never in git's quotes
fs.writeFileSync(path.join(repo, 'a.txt'), '2'); // a modified tracked file sorts first, its status column a space
const s = repoState(repo);
assert.equal(s.upstream, '', 'no upstream is said as such');
assert.deepEqual(upstreamLines(s), ['no upstream branch: nothing here is shipped'], 'no upstream is flagged');
{ // report 08622fea: two machines on one origin; the one that did not fetch hears it once it does
  const env = { ...process.env, GIT_AUTHOR_NAME: 'x', GIT_AUTHOR_EMAIL: 'x@x', GIT_COMMITTER_NAME: 'x', GIT_COMMITTER_EMAIL: 'x@x' };
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'closing-two-'));
  try {
  const at = (d) => (...a) => execFileSync('git', ['-C', d, ...a], { encoding: 'utf8', env, stdio: ['ignore', 'pipe', 'ignore'] });
  const origin = path.join(top, 'origin.git'), mini = path.join(top, 'mini'), laptop = path.join(top, 'laptop');
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', origin]);
  execFileSync('git', ['clone', '-q', origin, mini], { stdio: 'ignore' });
  at(mini)('checkout', '-q', '-B', 'main'); at(mini)('commit', '-q', '--allow-empty', '-m', 'one'); at(mini)('push', '-q', '-u', 'origin', 'main');
  execFileSync('git', ['clone', '-q', origin, laptop], { stdio: 'ignore' });
  assert.equal(fetchDue(laptop), true, 'a clone that never fetched (no FETCH_HEAD) is due');
  at(laptop)('fetch', '-q');
  assert.equal(fetchDue(laptop, { now: Date.now() }), false, 'just fetched: no fetch due');
  assert.equal(fetchDue(laptop, { now: Date.now() + 11 * 60 * 1000 }), true, 'ten minutes on, a fetch is due');
  at(laptop)('commit', '-q', '--allow-empty', '-m', 'laptop'); // unpushed, its check red
  at(mini)('commit', '-q', '--allow-empty', '-m', 'mini'); at(mini)('push', '-q', 'origin', 'HEAD:main');
  assert.match(upstreamLines(repoState(laptop))[0], /^1 unpushed commit\(s\).*fix the red, push main$/, 'before a fetch, the laptop sees only its own commit, and is told to fix the red and push main (PS6)');
  assert.doesNotMatch(upstreamLines(repoState(laptop))[0], /wip/, 'never a wip branch (PS6)');
  at(laptop)('fetch', '-q');
  const lines = upstreamLines(repoState(laptop));
  assert.match(lines[0], /^diverged from origin\/main: 1 commit\(s\) here it lacks, 1 there/, 'after a fetch, ahead and behind is said as diverged');
  at(mini)('fetch', '-q');
  assert.match(upstreamLines(repoState(mini))[0] || '', /^$/, 'the machine that pushed is level');
  at(laptop)('reset', '-q', '--hard', 'HEAD~1');
  fs.writeFileSync(path.join(laptop, 'botón.css'), 'x'); at(laptop)('add', '-A'); at(laptop)('commit', '-q', '-m', 'a style');
  assert.deepEqual(repoState(laptop).facing, ['botón.css'], 'a style with a letter outside ASCII in its name faces the user');
  at(laptop)('mv', 'botón.css', 'moved.css');
  assert.deepEqual(repoState(laptop).dirty.map((l) => l.slice(3)).sort(), ['botón.css', 'moved.css'], 'a file moved and not committed is named whole, where it was and where it is');
  at(laptop)('reset', '-q', '--hard', 'HEAD~1');
  assert.match(upstreamLines(repoState(laptop))[0], /^1 commit\(s\) behind origin\/main: pull/, 'behind alone is said, with the pull');
  fs.writeFileSync(path.join(mini, 'snapshot.config.json'), JSON.stringify({ check: { exempt: ['content/'] } }));
  at(mini)('add', '-A'); at(mini)('commit', '-q', '-m', 'config'); at(mini)('push', '-q', 'origin', 'HEAD:main');
  at(laptop)('pull', '-q', '--ff-only');
  fs.mkdirSync(path.join(mini, 'content')); fs.writeFileSync(path.join(mini, 'content/post.txt'), 'x');
  at(mini)('add', '-A'); at(mini)('commit', '-q', '-m', 'Content autocommit'); at(mini)('push', '-q', 'origin', 'HEAD:main');
  at(laptop)('fetch', '-q');
  assert.deepEqual(upstreamLines(repoState(laptop)), [], 'a commit touching only exempt content is not behind');
  at(laptop)('commit', '-q', '--allow-empty', '-m', 'laptop again');
  assert.match(upstreamLines(repoState(laptop))[0], /^diverged.*1 there this lacks \(1 content only\).*git pull --rebase.*push main/, 'ahead of a content commit is diverged: the push would be refused; a project rebases and pushes main');
  assert.doesNotMatch(upstreamLines(repoState(laptop))[0], /wip/, 'a diverged project is never told of a wip branch (PS6)');
  assert.match(upstreamLines(repoState(laptop), { land: true })[0], /bin\/land/, 'the toolkit is told bin/land');
  assert.doesNotMatch(upstreamLines({ upstream: 'origin/main', unpushed: ['x'], behind: [], behindAll: 0 }, { land: true })[0], /wip/, 'nor wip when only ahead');
  at(laptop)('worktree', 'add', '-q', path.join(top, 'wt'));
  at(path.join(top, 'wt'))('fetch', '-q');
  assert.equal(fetchDue(path.join(top, 'wt')), false, 'a worktree reads its own FETCH_HEAD: just fetched, not due');
  // a try that failed still counts: one attempt in ten minutes
  const lone = path.join(top, 'lone'); execFileSync('git', ['init', '-q', lone]);
  assert.equal(fetchDue(lone), true, 'never tried: due');
  markFetch(lone);
  assert.equal(fetchDue(lone), false, 'tried, even if it failed: not due again for ten minutes');
  // exempt is a prefix, as pre-push reads it
  fs.writeFileSync(path.join(mini, 'snapshot.config.json'), JSON.stringify({ check: { exempt: ['cont'] } }));
  at(mini)('add', '-A'); at(mini)('commit', '-q', '-m', 'prefix'); at(mini)('push', '-q', 'origin', 'HEAD:main');
  at(laptop)('reset', '-q', '--hard', 'origin/main'); at(laptop)('pull', '-q', '--ff-only');
  fs.mkdirSync(path.join(mini, 'contents')); fs.writeFileSync(path.join(mini, 'contents/b.txt'), 'y');
  at(mini)('add', '-A'); at(mini)('commit', '-q', '-m', 'content again'); at(mini)('push', '-q', 'origin', 'HEAD:main');
  at(laptop)('fetch', '-q');
  assert.deepEqual(upstreamLines(repoState(laptop)), [], 'an exempt entry matches as a prefix, contents/ under cont');
  } finally { fs.rmSync(top, { recursive: true, force: true }); }
}
assert.equal(fetchFailed({ status: 0 }), null, 'a fetch that worked says nothing');
assert.match(fetchFailed({ status: 128, stderr: 'fatal: unable to access\n' }), /^origin not fetched \(fatal: unable to access\): behind/, 'a failed fetch is an open item naming why');
const { quietEnv } = createRequire(import.meta.url)('../shared/quiet-git.cjs');
assert.equal(quietEnv(repo, { GIT_SSH_COMMAND: 'ssh -i k' }).GIT_SSH_COMMAND, 'ssh -i k -o BatchMode=yes -o ConnectTimeout=10', 'the chosen ssh command keeps its key, never prompts');
assert.equal(quietEnv(repo, { GIT_SSH: '/x/ssh' }).GIT_SSH_COMMAND, "'/x/ssh' -o BatchMode=yes -o ConnectTimeout=10", 'GIT_SSH set: run in batch mode too (review 2026-12-16)');
assert.equal(quietEnv(repo, { GIT_SSH: '/x/plink.exe' }).GIT_SSH_COMMAND, undefined, 'a plink-style GIT_SSH takes no ssh options: left alone');
assert.equal(quietEnv(repo, { GIT_SSH_COMMAND: 'ssh -o BatchMode=yes' }).GIT_SSH_COMMAND, 'ssh -o BatchMode=yes -o ConnectTimeout=10', 'each option added unless already there (review 2026-12-16)');
{ const q = quietEnv(repo, {}), again = quietEnv(repo, q); assert.ok(q.GIT_TERMINAL_PROMPT === '0' && q.GCM_INTERACTIVE === 'never' && q.GIT_CONFIG_KEY_0 === 'credential.interactive' && q.GIT_CONFIG_VALUE_0 === 'never' && JSON.stringify(again) === JSON.stringify(q), 'no prompt, no credential dialog, and quiet twice is quiet once'); }
assert.deepEqual(s.dirty.map((l) => l.slice(3)), ['a.txt', 'b.css', 'el año.css'], 'uncommitted files are listed by their whole path, the first line included');
assert.deepEqual(tracedCases(repo, []), [], 'no changed cases, nothing traced');
// a file deleted since the upstream that a workflow still names
git('add', '-A'); git('commit', '-q', '-m', 'two');
fs.mkdirSync(path.join(repo, '.github/workflows'), { recursive: true });
fs.writeFileSync(path.join(repo, 'gate.php'), '<?php');
fs.writeFileSync(path.join(repo, '.github/workflows/check.yml'), 'run: php gate.php');
git('add', '-A'); git('commit', '-q', '-m', 'three'); git('branch', 'up');
git('rm', '-q', 'gate.php'); git('commit', '-q', '-m', 'gone');
assert.deepEqual(stillNamed(repo, 'up'), ['gate.php is deleted and still named in .github/workflows/check.yml'], 'a deleted file a workflow still runs is named');
// a deleted folder whose file name others share is searched for by folder
fs.mkdirSync(path.join(repo, 'screens/old'), { recursive: true }); fs.mkdirSync(path.join(repo, 'screens/kept'), { recursive: true });
fs.writeFileSync(path.join(repo, 'screens/old/figma.json'), '{}'); fs.writeFileSync(path.join(repo, 'screens/kept/figma.json'), '{}');
fs.writeFileSync(path.join(repo, 'map.mjs'), "screen: 'kept' // reads figma.json");
git('add', '-A'); git('commit', '-q', '-m', 'four'); git('branch', '-f', 'up');
git('rm', '-q', '-r', 'screens/old'); git('commit', '-q', '-m', 'gone too');
assert.deepEqual(stillNamed(repo, 'up'), [], 'a shared file name ("figma.json") is not a reference to the folder that went');
fs.writeFileSync(path.join(repo, 'map.mjs'), "screen: 'screens/old'"); git('add', '-A'); git('commit', '-q', '-m', 'five');
assert.deepEqual(stillNamed(repo, 'up'), ['screens/old/ is deleted and still named in map.mjs'], 'and the folder still named is');
// one file of a shared name deleted from a folder that lives on is not the folder deleted
fs.writeFileSync(path.join(repo, 'screens/kept/extra.txt'), 'x'); fs.mkdirSync(path.join(repo, 'screens/other'));
fs.writeFileSync(path.join(repo, 'screens/other/figma.json'), '{}');
fs.writeFileSync(path.join(repo, 'map.mjs'), "screen: 'screens/kept'");
git('add', '-A'); git('commit', '-q', '-m', 'six'); git('branch', '-f', 'up');
git('rm', '-q', 'screens/kept/figma.json'); git('commit', '-q', '-m', 'one file');
assert.deepEqual(stillNamed(repo, 'up'), [], 'a folder that keeps files is not said deleted for the shared-name file it lost');
fs.writeFileSync(path.join(repo, 'map.mjs'), "read('screens/kept/figma.json')"); git('add', '-A'); git('commit', '-q', '-m', 'seven');
assert.deepEqual(stillNamed(repo, 'up'), ['screens/kept/figma.json is deleted and still named in map.mjs'], 'and its own path still named is');
// cases added since the base that say they were only traced are named, by every marker that means it
git('branch', '-f', 'up'); fs.mkdirSync(path.join(repo, 'skills/x/tests'), { recursive: true });
fs.writeFileSync(path.join(repo, 'skills/x/tests/cases.md'), 'Traced: 2026-11-11 — to step 3.\nRuns: node t.mjs "a"\nNot walked.\n');
git('add', '-A'); git('commit', '-q', '-m', 'eight');
assert.deepEqual(tracedCases(repo, ['skills/x/tests/cases.md'], 'up').length, 2, 'a Traced: case and a Not walked case are on paper; a Runs: case is not');
fs.rmSync(repo, { recursive: true, force: true });
assert.deepEqual(pluginsChanged(['plugins/design-system-snapshot/code.js', 'plugins/design-system-snapshot/CHANGELOG.md', 'plugins/_shared/ui-base.css', 'tools/x.mjs']), ['design-system-snapshot'], 'a changed plugin is named once; the shared base is not a plugin');
// a project folder whose sessions hold an older copy of a name, or a week-old unnamed one, is said by kind, with
// what deletes it; a live copy is not; a folder said once; an unreadable one is said as not read
{
  const proj = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'closing-proj-'))), root = fs.mkdtempSync(path.join(os.tmpdir(), 'closing-root-'));
  try {
    const dir = path.join(root, folderName(proj)); fs.mkdirSync(dir);
    const make = (id, hours, name = 'main') => { const f = path.join(dir, `${id}.jsonl`); fs.writeFileSync(f, name ? `{"type":"custom-title","customTitle":"${name}","sessionId":"${id}"}\n` : '{"type":"user"}\n'); const t = (Date.now() - hours * 36e5) / 1000; fs.utimesSync(f, t, t); };
    make('new', 2); make('open', 5);
    assert.deepEqual(sessionsOwed(proj, { root, open: ['open'] }).items, [], 'one session per name is tidy, and a live older copy is not owed');
    make('old', 9);
    assert.deepEqual(sessionsOwed(proj, { root, open: ['open'] }).items, ['older copies of a session name: /checkout --prune in that project folds and deletes them']);
    make('side', 8 * 24, null);
    assert.deepEqual(sessionsOwed(proj, { root, open: ['open'] }).items, ['older copies of a session name and stale side sessions: /checkout --prune in that project folds and deletes them']);
    const seen = new Set(); sessionsOwed(proj, { root, open: [] }, seen);
    assert.deepEqual(sessionsOwed(proj, { root, open: [] }, seen).items, [], 'a folder two repos share is said once');
    assert.ok(sessionsOwed(path.join(proj, 'gone'), { root }).unread, 'a folder that cannot be read is said as not read');
  } finally { fs.rmSync(proj, { recursive: true, force: true }); fs.rmSync(root, { recursive: true, force: true }); }
}
{ // main's CI: red said with how many runs in a row and since when; green, none and unread each said as what they are
  const run = (conclusion, createdAt, sha, workflowName = 'check') => ({ conclusion, createdAt, headSha: sha.padEnd(40, '0'), workflowName, event: workflowName === 'check' ? 'push' : 'dynamic' });
  const ask = (runs) => () => JSON.stringify(runs);
  const red = ciMain('.', ask([run('success', '2026-12-01T06:23:46Z', 'a2027484', 'scan'), run('failure', '2026-12-01T06:23:45Z', 'a2027484'), run('success', '2026-12-01T05:00:00Z', 'c', 'scan'), run('failure', '2026-11-30T22:43:04Z', '5e198cc8'), run('success', '2026-11-30T21:47:14Z', '8d372641')]));
  assert.deepEqual(red, { reds: [{ workflow: 'check', red: 2, since: '2026-11-30T22:43:04Z', sha: 'a2027484', more: false }] }, 'a red workflow is said with its count and first red run, another workflow\'s green runs between never hiding it');
  assert.deepEqual(ciMain('.', ask([run('success', '2026-12-01T07:00:00Z', 'b')])), { green: true }, 'a green newest run is green');
  assert.deepEqual(ciMain('.', ask([])), { none: true }, 'no run is none, never green');
  assert.deepEqual(ciMain('.', ask([run('success', '2026-12-23T08:10:00Z', 'd'), run('failure', '2026-12-23T06:49:11Z', 'e', 'Dependabot Updates')])), { green: true }, 'a failed Dependabot update never reads as a red main');
  assert.equal(ciMain('.', ask([run('failure', '2026-12-23T06:49:11Z', 'e', 'scan')])).reds?.length, 1, 'a failed scan is said with no push among the runs read');
  assert.match(ciMain('.', ask([run('failure', '2026-12-23T06:49:11Z', 'e', 'Dependabot Updates'), run('success', '2026-12-23T06:40:00Z', 'e', 'scan')])).unread || '', /none of the last 2 runs is a push/, 'main is not read, never green or none, where no run read is a push\'s check');
  assert.equal(ciMain('.', ask([run('cancelled', '2026-12-24T02:00:00Z', 'f'), run('failure', '2026-12-24T01:23:00Z', 'e'), run('success', '2026-12-24T00:10:00Z', 'd')])).reds?.[0].red, 1, 'a cancelled newest run never hides the red before it');
  assert.match(ciMain('.', ask([run('cancelled', '2026-12-24T02:00:00Z', 'f'), run('success', '2026-12-24T00:10:00Z', 'd')])).unread || '', /newest.*cancelled/, 'an older green never answers for a newest push whose check was cancelled');
  assert.match(ciMain('.', ask([{ ...run('success', '2026-12-24T02:01:00Z', 'f'), workflowName: 'pages' }, run('cancelled', '2026-12-24T02:00:00Z', 'f'), run('success', '2026-12-24T00:10:00Z', 'd')])).unread || '', /cancelled/, 'the green of another workflow on that push does not hide a cancelled check');
  assert.ok(ciMain('.', ask([run('cancelled', '2026-12-24T02:00:00Z', 'f')])).unread, 'runs that judged nothing are main not read, never green or none');
  assert.ok(ciMain('.', () => { throw new Error('gh: not logged in'); }).unread, 'gh unreadable is said as not read, never as green');
}
// namedIn (multigrep.mjs) says what `git grep -l -F` says for each needle: overlapping needles (one part of another),
// a binary file, the pathspec, a tracked file gone from the tree; checked against git itself on a repo of its own
{
  const { namedIn } = await import('./multigrep.mjs');
  const r = fs.mkdtempSync(path.join(os.tmpdir(), 'multigrep-'));
  const g = (...a) => execFileSync('git', ['-C', r, ...a], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'x', GIT_AUTHOR_EMAIL: 'x@x', GIT_COMMITTER_NAME: 'x', GIT_COMMITTER_EMAIL: 'x@x' } });
  try {
    g('init', '-q'); fs.mkdirSync(path.join(r, 'content')); fs.mkdirSync(path.join(r, 'd'));
    fs.writeFileSync(path.join(r, 'a.md'), 'see button.png and x-button.png\nsearch-input.png\n');
    fs.writeFileSync(path.join(r, 'b.md'), 'only x-button.png here, and héllo.png');
    fs.writeFileSync(path.join(r, 'content/c.md'), 'button.png'); fs.writeFileSync(path.join(r, 'yarn.lock'), 'button.png');
    fs.writeFileSync(path.join(r, 'd/CHANGELOG.md'), 'button.png'); fs.writeFileSync(path.join(r, 'gone.md'), 'button.png');
    fs.writeFileSync(path.join(r, 'bin.dat'), Buffer.concat([Buffer.from([0, 1, 2, 0]), Buffer.from('input.png'), Buffer.from([0, 255])]));
    fs.writeFileSync(path.join(r, 'abc.txt'), 'abc'); fs.symlinkSync('x-button.png', path.join(r, 'sym'));
    g('add', '-A'); g('commit', '-q', '-m', 'one'); fs.rmSync(path.join(r, 'gone.md'));
    const needles = ['button.png', 'x-button.png', 'input.png', 'search-input.png', 'héllo.png', 'a.md', 'nothing.png', 'd', 'abcd', 'bc', ...Array.from({ length: 2100 }, (_, i) => `filler-${i}.png`)];
    const spec = ['.', ':!content', ':!*.lock', ':!**/CHANGELOG.md'];
    const got = namedIn(r, needles, spec);
    for (const n of needles) {
      let want = []; try { want = g('grep', '-l', '-F', n, '--', ...spec).split('\n').filter(Boolean); } catch { /* no match */ }
      assert.deepEqual(got.get(n), want, `"${n}": the files named are what git grep names`);
    }
    assert.deepEqual(got.get('bc'), ['abc.txt'], 'a needle that is the tail of a state no needle ends at (abc, on the way to abcd) is found');
    assert.ok(!Object.values([...got.values()]).flat().includes('sym'), 'a symlink is not searched, as git grep does not');
    assert.ok(got.get('input.png').includes('bin.dat') && got.get('button.png').includes('a.md'), 'the control: a binary file and an overlapping needle are found');
  } finally { fs.rmSync(r, { recursive: true, force: true }); }
}
{ // one project's broken file is one line about that project: a malformed snapshot.config.json crashed the whole pass
  // (JSON.parse outside any try), and the session hooks said only that the pass did not finish, every repo's items lost
  const top = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'closing-pass-')));
  try {
    const env = { ...process.env, GIT_AUTHOR_NAME: 'x', GIT_AUTHOR_EMAIL: 'x@x', GIT_COMMITTER_NAME: 'x', GIT_COMMITTER_EMAIL: 'x@x' };
    const make = (name, files) => {
      const d = path.join(top, name); fs.mkdirSync(d); execFileSync('git', ['init', '-q', d]);
      for (const [f, text] of Object.entries(files)) fs.writeFileSync(path.join(d, f), text);
      execFileSync('git', ['-C', d, 'add', '-A'], { env }); execFileSync('git', ['-C', d, 'commit', '-q', '-m', 'one'], { env });
      return d;
    };
    const broken = make('broken', { 'snapshot.config.json': '{ "parity": { "baseline": ' });
    const fine = make('fine', { 'a.txt': '1' }); fs.writeFileSync(path.join(fine, 'a.txt'), '2');
    // (shelf, archived, holds the same broken file: its parity facts are owed nothing, so never read)
    const shelf = make('shelf', { 'snapshot.config.json': '{ "parity": { "baseline": ' });
    const contract = { archived: createRequire(import.meta.url)('../snapshot/projects.cjs').archived, projects: () => ({ list: [{ name: 'broken', repo: broken }, { name: 'fine', repo: fine }, { name: 'shelf', repo: shelf, phase: 'archived' }] }) };
    const said = [];
    const open = await pass([['broken', broken], ['fine', fine], ['shelf', shelf]], { brief: true, contract, out: (l) => said.push(l), err: () => {} });
    assert.ok(!said.some((l) => /^shelf: parity/.test(l)), 'an archived project\'s parity facts are not read: ' + said.join(' | '));
    assert.ok(said.some((l) => /^broken: parity facts not read: snapshot\.config\.json is not readable JSON/.test(l)), 'the broken project\'s file is named, on a line of its own: ' + said.join(' | '));
    assert.ok(said.includes('fine: 1 uncommitted: a.txt'), 'the repo after it is still listed: ' + said.join(' | '));
    // (each branch's place on main asked of git at every turn's end was 11 s of it)
    const old = { ...env, GIT_AUTHOR_DATE: '2026-01-01T00:00:00Z', GIT_COMMITTER_DATE: '2026-01-01T00:00:00Z' }, swept = path.join(top, 'swept'), g = (...a) => execFileSync('git', ['-C', swept, ...a], { env: old, encoding: 'utf8' }).trim();
    fs.mkdirSync(swept); g('init', '-q', '-b', 'main'); g('commit', '-q', '--allow-empty', '-m', 'one');
    const left = async () => { await pass([['swept', swept]], { brief: true, contract, out: () => {}, err: () => {} }); return g('branch', '--format=%(refname:short)').split('\n').join(); };
    g('branch', 'landed'); assert.equal(await left(), 'main', 'the first pass of a day takes an old branch that is on main');
    g('branch', 'landed'); assert.equal(await left(), 'landed,main', 'a pass soon after a sweep asks nothing of the branches');
    fs.utimesSync(path.join(swept, '.git', 'toolkit-swept'), new Date(), new Date(Date.now() - 25 * 36e5)); assert.equal(await left(), 'main', 'a day on, it is asked again');
    g('branch', 'landed'); fs.utimesSync(path.join(swept, '.git', 'toolkit-swept'), new Date(), new Date(Date.now() + 30 * 864e5)); assert.equal(await left(), 'main', 'a mark of a day to come holds nothing back');
    g('worktree', 'add', '-q', '-b', 'side', path.join(top, 'side')); g('branch', 'landed'); await pass([['side', path.join(top, 'side')]], { brief: true, contract, out: () => {}, err: () => {} });
    assert.match(g('branch', '--format=%(refname:short)'), /^landed$/m, 'a linked worktree has the same mark');
    // (1 January: on a busy machine four projects' gates "could not be planned: exit 0", their answers long given)
    const PATH = process.env.PATH, shim = path.join(top, 'shim'), heard = [];
    fs.mkdirSync(shim); fs.writeFileSync(path.join(shim, 'gh'), `#!/bin/sh\necho '[{"workflowName":"w","conclusion":"failure","status":"completed","headSha":"abcdef123","createdAt":"2027-01-01T00:00:00Z","event":"push"}]'\n`, { mode: 0o755 });
    try { process.env.PATH = `${shim}:${PATH}`; await pass([['toolkit', fine]], { brief: true, contract, out: (l) => { if (!heard.length) spawnSync('sleep', ['4.3']); heard.push(l); }, err: () => {} }); } finally { process.env.PATH = PATH; }
    assert.ok(heard.some((l) => /main's CI is red: w failed/.test(l)), 'an answer given in time is heard, however late this process turns to it: ' + heard.join(' | '));
    assert.equal(open, said.filter((l) => /^(broken|fine|shelf): /.test(l) && !/: removed \d/.test(l)).length, 'every line said is counted open');
  } finally { fs.rmSync(top, { recursive: true, force: true }); }
}
{ // a command past its limit is stopped and said, and a process it left behind holding its pipes holds nothing up
  const { later } = await import('./closing.mjs'); // (here and not above: the code before it, where the case over this one is seen red, has none)
  const t0 = Date.now(), slow = await later('sh', ['-c', 'trap "exit 0" TERM; echo half; sleep 20 & wait'], { timeout: 300 }), left = await later('sh', ['-c', 'echo whole; sleep 20 & exit 0'], { timeout: 300 });
  assert.deepEqual([slow.status, slow.stdout, slow.stderr, left.status, left.stdout, left.stderr], [null, '', 'no answer in 0.3 s', 0, 'whole\n', ''], 'one still running has no answer; one that ended has its own');
  assert.ok(Date.now() - t0 < 10000, 'neither waits for what the command left behind');
}
{ // PS6 review: other machines' wip branches are said every session while any exists, from the daily review's list,
  // with its age; never their names, never a line once the list is empty
  const now = Date.parse('2026-12-16T12:00:00Z');
  const rec = { at: '2026-12-14T09:00:00Z', branches: 2, repos: ['p-1234abcd'], unread: 0, keys: ['p-1234abcd wip/a', 'p-1234abcd wip/b'] };
  assert.equal(seenLine(rec, now), "2 wip branch(es) on project origins: merge into main; bin/status --machines (the daily review's list, read 2 day(s) ago)", 'the count, what to do and the list\'s age');
  assert.match(seenLine({ ...rec, at: '2026-12-16T03:00:00Z' }, now), /read today\)$/, 'a list read today says so');
  assert.equal(seenLine({ ...rec, branches: 0, keys: [] }, now), '', 'no branch, no line');
  assert.equal(seenLine(null, now), '', 'no list yet (the review never ran), no line');
  assert.match(seenLine({ keys: ['p-1 wip/a'] }, now), /^1 wip branch\(es\).*age unknown\)$/, 'the old shape, a bare list, is said with its age unknown');
  const src = fs.readFileSync(new URL('./closing.mjs', import.meta.url), 'utf8');
  assert.match(src, /if \(name === 'toolkit'\) \{ const w = seenLine\(readSeen\(path\.join\(stateDir\(\), SEEN\)\)\); if \(w\) flag\(w\); \}/, 'the pass flags it under the toolkit, every session');
}
{ // toolkit-standard §D 28: every plan has an owner and every stage an estimate; a done plan leaves the folder
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'closing-plans-')), state = fs.mkdtempSync(path.join(os.tmpdir(), 'closing-state-'));
  const table = (est) => `| Stage | Goal | Exit | Estimate |\n|---|---|---|---|\n| S1 one | a | \`run-s1\` | ${est} |\n| S2 two | b | \`run-s2\` | |\n`;
  fs.writeFileSync(path.join(dir, 'owned.md'), `# Owned\n\nOwner: alpha\n\n${table('2 h')}`);
  fs.writeFileSync(path.join(dir, 'orphan.md'), `# Orphan\n\n${table('1 d')}`);
  fs.writeFileSync(path.join(dir, 'finished.md'), '# Finished\n\nOwner: beta\nStatus: done\n');
  fs.writeFileSync(path.join(dir, 'waived.md'), `# Waived\n\nOwner: gamma\nDeviation (2026-12-17): exit S2: superseded\n\n${table('3 h')}`);
  fs.writeFileSync(path.join(state, 'toolkit-plan-1234abcd-x.md'), `# Live\n\n${table('')}`);
  fs.writeFileSync(path.join(state, 'toolkit-plan-9999-x.done.md'), `# Old\n\n${table('')}`);
  const old = path.join(state, 'toolkit-plan-5555eeee-x.md'); fs.writeFileSync(old, `# Abandoned\n\n${table('')}`);
  fs.utimesSync(old, new Date(Date.now() - 20 * 86400e3), new Date(Date.now() - 20 * 86400e3));
  // S2's exit passed for orphan.md alone: owned.md's S2 with the same id and command still owes its estimate
  const exits = [{ stage: 'S2', code: 0, command: 'run-s2', plan: path.join(dir, 'orphan.md') }];
  const out = plansOwed({ dir, state, exits });
  assert.ok(out.some((l) => /finished\.md is done: beta removes it/.test(l)), 'a done plan in the folder is its owner\'s to remove');
  assert.ok(!out.some((l) => /finished\.md (names|\()/.test(l)), 'a done plan owes nothing else');
  assert.ok(out.some((l) => /orphan\.md names no owner/.test(l)) && !out.some((l) => /owned\.md names no owner/.test(l)), 'a plan without an Owner: line is said, one with it is not');
  assert.ok(out.some((l) => /owned\.md \(alpha\): stage\(s\) S2 with no estimate/.test(l)), 'an unestimated stage is said with its owner; an estimated one is not');
  assert.ok(!out.some((l) => /orphan\.md.*no estimate/.test(l)), 'a stage whose own plan logged its exit 0 owes no estimate');
  assert.ok(!out.some((l) => /waived\.md.*no estimate/.test(l)), 'a stage whose exit is waived owes no estimate');
  assert.ok(out.some((l) => /session plan 1234abcd: stage\(s\) S1, S2 with no estimate/.test(l)), 'a session\'s open plan owes estimates too');
  assert.ok(!out.some((l) => /9999|5555eeee/.test(l)), 'a session plan put aside as done, or untouched for two weeks, is not read');
  assert.ok(!out.some((l) => /report/.test(l)), 'a report owes no plan: it is a fix with its own owner');
  assert.deepEqual(plansOwed({ dir: path.join(dir, 'none'), state: path.join(state, 'none') }), [], 'no plans folder is nothing owed');
}
console.log('test-closing: 24 groups of assertions passed');
