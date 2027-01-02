#!/usr/bin/env node
// leftovers.mjs: what the closing pass removes on its own, and what bin/check only warns of.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'leftovers-')));
// a fake transcripts tree: the session that ran agent-abc123 (whose worktree is below)
process.env.TOOLKIT_TRANSCRIPTS = path.join(tmp, 'projects');
fs.mkdirSync(path.join(tmp, 'projects/p/sess-0001/subagents'), { recursive: true });
fs.writeFileSync(path.join(tmp, 'projects/p/sess-0001/subagents/agent-abc123.jsonl'), '');
const { sweep, leftovers, merged } = await import('./leftovers.mjs');

const repo = path.join(tmp, 'repo');
fs.mkdirSync(repo);
const env = { ...process.env, GIT_AUTHOR_NAME: 'x', GIT_AUTHOR_EMAIL: 'x@x', GIT_COMMITTER_NAME: 'x', GIT_COMMITTER_EMAIL: 'x@x' };
const git = (cwd, ...a) => execFileSync('git', ['-C', cwd, ...a], { encoding: 'utf8', env, stdio: ['ignore', 'pipe', 'ignore'] });
const commit = (cwd, file, msg) => { fs.writeFileSync(path.join(cwd, file), msg + Math.random()); git(cwd, 'add', file); git(cwd, 'commit', '-q', '-m', msg); }; // not-shared: cwd, a temp repo each caller passes
git(repo, 'init', '-q', '-b', 'main'); commit(repo, 'a.txt', 'one');
const wt = (name) => { const d = path.join(repo, '.claude/worktrees', name); git(repo, 'worktree', 'add', '-q', '-b', `wt-${name}`, d); return d; };

const fast = wt('agent-merged');          // no commit of its own: merged
const picked = wt('agent-picked');        // its commit reached main under another hash
git(picked, 'commit', '-q', '--allow-empty', '-m', 'base'); fs.writeFileSync(path.join(picked, 'p.txt'), 'same'); git(picked, 'add', 'p.txt'); git(picked, 'commit', '-q', '-m', 'the picked change');
git(repo, 'cherry-pick', 'wt-agent-picked'); // the same change on main under another hash
const open = wt('agent-abc123');          // a commit main does not have
commit(open, 'o.txt', 'unmerged work');
const dirty = wt('agent-dirty');          // merged, but an uncommitted file
fs.writeFileSync(path.join(dirty, 'new.txt'), 'x');
const ignored = wt('agent-ignored');      // merged, but an ignored file (a local .env) git worktree remove would delete
fs.writeFileSync(path.join(repo, '.git/info/exclude'), '.env\n'); fs.writeFileSync(path.join(ignored, '.env'), 'k');
const linked = wt('linked');               // merged, holding only bin/worktree's links to installs and a build cache
fs.appendFileSync(path.join(repo, '.git/info/exclude'), '/tool-bin\n/la caña\n/.astro/\n');
fs.writeFileSync(path.join(repo, 'tool'), 'x'); fs.symlinkSync(path.join(repo, 'tool'), path.join(linked, 'tool-bin')); fs.symlinkSync(path.join(repo, 'tool'), path.join(linked, 'la caña')); // (a name git would put in quotes)
fs.mkdirSync(path.join(linked, '.astro')); fs.writeFileSync(path.join(linked, '.astro', 'c'), 'x');
const parked = wt('half-done');             // a piece of work committed but never landed
commit(parked, 'h.txt', 'unfinished: what is left');
const halfDirty = wt('half-dirty');        // the same, with a file never committed
commit(halfDirty, 'd.txt', 'unfinished'); fs.writeFileSync(path.join(halfDirty, 'loose.txt'), 'x');
const wip = wt('agent-wip');              // a "wip" that only shares its subject with one on main
commit(wip, 'w.txt', 'wip'); commit(repo, 'other.txt', 'wip');
git(repo, 'branch', 'old-merged');        // a branch alone, merged
git(repo, 'branch', 'old-open', 'wt-agent-abc123'); // a branch alone, unmerged
fs.writeFileSync(path.join(repo, 'a.txt'), 'stashed'); git(repo, 'stash', '-q');

assert.equal(merged(repo, 'wt-agent-picked', 'main'), true, 'a change on main under another hash counts as merged');
assert.equal(merged(repo, 'wt-agent-abc123', 'main'), false);
assert.equal(merged(repo, 'wt-agent-wip', 'main'), false, 'a subject on main over other files is not the same commit');
// a "fix typo" on the same file with other content is not merged either (the subject-and-files test let it through)
const typo = wt('agent-typo'); fs.writeFileSync(path.join(typo, 'a.txt'), 'their fix'); git(typo, 'commit', '-qam', 'fix typo');
fs.writeFileSync(path.join(repo, 'a.txt'), 'main fix'); git(repo, 'commit', '-qam', 'fix typo');
assert.equal(merged(repo, 'wt-agent-typo', 'main'), false, 'same subject, same file, other content: unmerged');
// landed as a rebased copy, then main edited the same line again: the tree test conflicts, the patch is on main
const relanded = wt('agent-relanded'); fs.writeFileSync(path.join(relanded, 'r.txt'), 'A'); git(relanded, 'add', 'r.txt'); git(relanded, 'commit', '-qm', 'the landed change');
git(repo, 'cherry-pick', 'wt-agent-relanded'); fs.writeFileSync(path.join(repo, 'r.txt'), 'B'); git(repo, 'commit', '-qam', 'edited again on main');
assert.equal(merged(repo, 'wt-agent-relanded', 'main'), true, 'a rebased landing whose lines main edited since is merged');

// under a day old: nothing goes, nothing is warned of
assert.deepEqual(sweep(repo), [], 'a worktree under a day old is left alone');
assert.deepEqual(await leftovers(repo), [], 'and is not warned of');

const later = Date.now() + 2 * 864e5;
const gone = sweep(repo, later).map((g) => g.replace(/ \(was [0-9a-f]{8}\)$/, '')).sort();
assert.deepEqual(gone, ['.claude/worktrees/agent-merged', '.claude/worktrees/agent-picked', '.claude/worktrees/agent-relanded', '.claude/worktrees/linked', 'old-merged'], 'merged, clean and a day old: removed, links to installs and a build cache being nobody\'s work');
assert.ok(fs.existsSync(path.join(repo, 'tool')), "a link's target in the main checkout stays");
assert.ok(!fs.existsSync(fast) && !fs.existsSync(picked), 'their folders are gone');
assert.equal(git(repo, 'branch', '--list', 'wt-agent-merged', 'wt-agent-picked', 'old-merged').trim(), '', 'with their branches');
assert.ok(fs.existsSync(path.join(open, 'o.txt')) && fs.existsSync(path.join(dirty, 'new.txt')), 'the unmerged and the dirty worktree are untouched');
assert.ok(fs.existsSync(path.join(ignored, '.env')) && fs.existsSync(path.join(wip, 'w.txt')), 'and the one with an ignored file, and the "wip"');
assert.match(git(repo, 'stash', 'list'), /stash@\{0\}/, 'the stash is untouched');
assert.match(git(repo, 'branch', '--list', 'old-open'), /old-open/, 'the unmerged branch is untouched');

const warned = await leftovers(repo, later);
assert.equal(warned.length, 9, warned.join('\n')); // with half-done and half-dirty: under a week, warned of, not yet parked
assert.ok(warned.some((l) => /worktree \.claude\/worktrees\/agent-abc123 \(wt-agent-abc123\): commits not on main — session sess-000/.test(l)), 'the unmerged worktree, with the session that ran its agent');
assert.ok(warned.some((l) => /agent-dirty.*uncommitted files/.test(l)), 'the dirty worktree');
assert.ok(warned.some((l) => /branch old-open: commits not on main/.test(l)), 'the unmerged branch');
assert.ok(warned.some((l) => /^2d  stash stash@\{0\}/.test(l)), 'every stash, with its age');
assert.deepEqual(sweep(repo, later), [], 'a second sweep removes nothing more');

// looking is not touching: a file whose date alone moved makes a plain git status write the index back, and the index's
// date is the worktree's age, so the look that listed it once made it young, off the list for another day
{
  const index = path.join(git(open, 'rev-parse', '--absolute-git-dir').trim(), 'index'), old = new Date(later - 3 * 864e5);
  fs.utimesSync(path.join(open, 'o.txt'), old, old); fs.utimesSync(index, old, old);
  const seen = fs.statSync(index).mtimeMs, count = async () => (await leftovers(repo, later)).filter((l) => /agent-abc123 /.test(l)).length;
  assert.equal(await count(), 1, 'the unmerged worktree is listed');
  assert.equal(fs.statSync(index).mtimeMs, seen, 'and its index is as it was, so its age is too');
}

// main checked out in a linked worktree is never removed, nor the main branch with it
const side = path.join(tmp, 'side'); fs.mkdirSync(side);
git(side, 'init', '-q', '-b', 'main'); commit(side, 'a.txt', 'one'); git(side, 'checkout', '-q', '-b', 'feature');
git(side, 'worktree', 'add', '-q', path.join(side, '.claude/worktrees/on-main'), 'main');
assert.deepEqual(sweep(side, later), [], 'a worktree holding main stays');
assert.match(git(side, 'branch', '--list', 'main'), /main/, 'and main with it');

// a week on, the unlanded clean worktree is parked: folder gone, branch kept; the dirty one stays, warned of
{
  const week = Date.now() + 8 * 864e5;
  const res = sweep(repo, week);
  assert.ok(res.some((g) => /^\.claude\/worktrees\/half-done parked: its work stays on wt-half-done; bin\/worktree half-done reopens it$/.test(g)), res.join('\n'));
  assert.ok(!fs.existsSync(parked) && git(repo, 'rev-parse', '--verify', '-q', 'wt-half-done').trim(), 'its folder is gone, its branch and commits stay');
  assert.ok(res.some((g) => /^\.claude\/worktrees\/half-dirty parked \(its uncommitted files committed first\): its work stays on wt-half-dirty/.test(g)), 'loose files are committed on its own branch, then it is parked');
  assert.ok(!fs.existsSync(halfDirty) && git(repo, 'show', 'wt-half-dirty:loose.txt').trim() === 'x', 'the loose file is on its branch, not lost');
  assert.match(git(repo, 'log', '-1', '--format=%s', 'wt-half-dirty'), /^Parked by the sweep/, 'and the commit says why');
  assert.notEqual(git(repo, 'rev-parse', 'main').trim(), git(repo, 'rev-parse', 'wt-half-dirty').trim(), 'never on main');
  assert.ok(fs.existsSync(open), "an agent's worktree is not parked: its session merges it");
  // a worktree a running session claims stays, however old
  const kept = wt('in-use'); commit(kept, 'u.txt', 'in progress');
  const common = git(repo, 'rev-parse', '--path-format=absolute', '--git-common-dir').trim();
  fs.writeFileSync(path.join(common, 'worktree-sessions.json'), JSON.stringify({ 'live-session': ['in-use'] }));
  const reg = path.join(tmp, 'sessions'); fs.mkdirSync(reg, { recursive: true }); process.env.TOOLKIT_SESSIONS_DIR = reg;
  fs.writeFileSync(path.join(reg, 'test-live.json'), JSON.stringify({ sessionId: 'live-session', pid: process.pid }));
  try {
    sweep(repo, week);
    assert.ok(fs.existsSync(kept), 'a running session\'s worktree is never parked');
    // one that never claimed it but works in it (claude -w, or a cd) keeps it too
    const cdIn = wt('cd-in'); commit(cdIn, 'c.txt', 'in progress');
    fs.writeFileSync(path.join(reg, 'test-cd.json'), JSON.stringify({ sessionId: 'cd-session', pid: process.pid, cwd: path.join(cdIn) }));
    sweep(repo, week);
    assert.ok(fs.existsSync(cdIn), "a running session whose folder is in the worktree keeps it");
    fs.rmSync(path.join(reg, 'test-cd.json'));
    // one started elsewhere that cd'd in: its transcript's last cwd says where it is
    const later2 = wt('cd-later'); commit(later2, 'l.txt', 'in progress');
    fs.writeFileSync(path.join(reg, 'test-later.json'), JSON.stringify({ sessionId: 'later-session', pid: process.pid, cwd: tmp }));
    const proj = path.join(process.env.TOOLKIT_TRANSCRIPTS, 'p'); fs.mkdirSync(proj, { recursive: true });
    fs.writeFileSync(path.join(proj, 'later-session.jsonl'), JSON.stringify({ cwd: tmp }) + '\n' + JSON.stringify({ cwd: later2 }) + '\n');
    sweep(repo, week);
    assert.ok(fs.existsSync(later2), "a running session that cd'd in, by its transcript, keeps it");
    fs.rmSync(path.join(reg, 'test-later.json'));
    // a merge in progress is never committed or removed
    const mid = wt('mid-merge'); commit(mid, 'm.txt', 'mine');
    const admin = git(mid, 'rev-parse', '--absolute-git-dir').trim(); fs.writeFileSync(path.join(admin, 'MERGE_HEAD'), git(repo, 'rev-parse', 'main'));
    fs.writeFileSync(path.join(mid, 'm.txt'), '<<<<<<< conflict');
    sweep(repo, week);
    assert.ok(fs.existsSync(path.join(mid, 'm.txt')) && git(repo, 'log', '-1', '--format=%s', 'wt-mid-merge').trim() === 'mine', 'a merge in progress stays as it is');
    // an ignored file someone wrote (.env) keeps the folder: removing it would delete the file
    const withEnv = wt('with-env'); commit(withEnv, 'e.txt', 'work'); fs.writeFileSync(path.join(withEnv, '.env'), 'k');
    sweep(repo, week);
    assert.ok(fs.existsSync(path.join(withEnv, '.env')), 'an ignored file of its own keeps the folder');
  } finally { delete process.env.TOOLKIT_SESSIONS_DIR; }
}

// Headless Chromes the toolkit started (cdp.mjs: --user-data-dir=<tmpdir>/parity-chrome-*), from a fake ps listing:
// reaped only when their parent is gone (ppid 1, or no such pid), at any age; one under a living parent is never
// killed, whatever runs it, and over a day old it is said once. The user's browser and another tool's are never touched.
{
  const { toolkitChromes, reapChromes, chromeItems } = await import('./leftovers.mjs'), { sweepProfiles } = await import('../shared/chromes.mjs');
  const T = path.join(tmp, 'T'); fs.mkdirSync(T);
  const prof = (id) => { const d = path.join(T, `parity-chrome-${id}`); fs.mkdirSync(d, { recursive: true }); return d; };
  const CH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome --headless=new';
  const HELP = '/Applications/Google Chrome.app/Contents/Frameworks/Helpers/Google Chrome Helper (Renderer) --type=renderer';
  const now = new Date(2026, 10, 24, 12, 0, 0).getTime();
  const NOW = 'Tue Nov 24 11:50:00 2026', HOURS2 = 'Tue Nov 24 10:00:00 2026', DAYS2 = 'Sun Nov 22 09:00:00 2026';
  const ps = [
    `  500     1 ${DAYS2} /Applications/Google Chrome.app/Contents/MacOS/Google Chrome`,                         // the user's browser
    `  501   500 ${DAYS2} /Applications/Google Chrome.app/Contents/Frameworks/Helpers/Google Chrome Helper --type=renderer`,
    `  600     1 ${HOURS2} ${CH} --user-data-dir=${T}/puppeteer_dev_chrome_profile-x`,                              // another tool's, orphaned
    `  650     1 ${HOURS2} ${CH} --user-data-dir=/srv/caller/parity-chrome-mine`,                                       // a caller's own profile
    `  700     1 ${DAYS2} ${CH} --user-data-dir=${prof('orphan')}`,                                                  // ours, orphaned: reaped
    `  701   700 ${DAYS2} ${HELP} --user-data-dir=${prof('orphan')}`,                                                // its helper: reaped
    `  702   701 ${NOW} ${HELP}`,                                                                                    // a helper's child: reaped
    `  800   999 ${NOW} ${CH} --user-data-dir=${prof('dead')}`,                                                      // ours, young, parent gone: reaped
    `  690     1 ${DAYS2} /usr/bin/python3 tool.py --user-data-dir=${prof('impostor')}`,                         // not a Chrome, orphaned: never
    `  905     1 ${DAYS2} /usr/bin/python3 tool.py --user-data-dir=${prof('live')}`,                             // not a Chrome, sorted first in live's group
    `  900   100 ${NOW} /usr/local/bin/node tools/parity/run.mjs`,
    `  910   900 ${NOW} ${CH} --user-data-dir=${prof('live')}`,                                                      // ours, live run: kept
    `  911   910 ${NOW} ${HELP} --user-data-dir=${prof('live')}`,
    `  912     1 ${NOW} ${CH} --user-data-dir=${prof('live')}`,                                                      // a second browser, orphaned: the live one keeps it
    `  920   100 ${HOURS2} bun tools/ui-check/check.mjs`,
    `  930   920 ${HOURS2} ${CH} --user-data-dir=${prof('bun')}`,                                                    // ours, 2h, a bun runner: kept, unsaid
    `  940   100 ${DAYS2} /bin/zsh -c bin/check`,
    `  950   940 ${DAYS2} ${CH} --user-data-dir=${prof('stuck')}`,                                                   // ours, 2 days, live shell: kept, said
  ].join('\n');
  assert.deepEqual(toolkitChromes(ps, [T], now).map((c) => c.dir.split('-').pop()).sort(), ['bun', 'dead', 'live', 'orphan', 'stuck'], 'only parity-chrome-* under tmpdir is the toolkit\'s');
  const killed = [];
  const { reaped, left } = reapChromes({ ps, tmp: [T], now, kill: (pid) => killed.push(pid), again: () => ps });
  assert.deepEqual(killed.sort((a, b) => a - b), [700, 701, 702, 800], 'only the parentless, at any age, with their helpers');
  assert.equal(reaped.length, 2);
  for (const id of ['orphan', 'dead']) assert.ok(!fs.existsSync(path.join(T, `parity-chrome-${id}`)), `${id}'s profile removed`);
  for (const id of ['live', 'bun', 'stuck']) assert.ok(fs.existsSync(path.join(T, `parity-chrome-${id}`)), `${id}'s profile kept`);
  assert.deepEqual(left.map((c) => c.main), [910, 930, 950], 'a living parent keeps its Chrome, whatever runs it and however old');
  assert.ok(fs.existsSync(path.join(T, 'parity-chrome-impostor')), 'an orphan that is not a Chrome, carrying the profile, kills nothing');
  // a profile whose Chrome is gone too: its folder alone is left, and only its age and the listing tell it from one starting now
  const F = path.join(tmp, 'F'), REAL = path.join(tmp, 'F-real'); fs.mkdirSync(REAL); fs.symlinkSync(REAL, F);
  const folder = (name, hours) => { const d = path.join(F, name); fs.mkdirSync(path.join(d, 'Default'), { recursive: true }); fs.writeFileSync(path.join(d, 'Default/f'), 'x'); fs.utimesSync(d, new Date(now - hours * 36e5), new Date(now - hours * 36e5)); return d; };
  const there = () => fs.readdirSync(F).sort();
  for (const [name, hours] of [['parity-chrome-left', 2], ['parity-chrome-young', 0.5], ['parity-chrome-held', 50], ['parity-chrome-spelt', 50], ['parity-chrome-tool', 50], ['another-old', 50]]) folder(name, hours);
  fs.writeFileSync(path.join(F, 'parity-chrome-file'), 'x'); fs.utimesSync(path.join(F, 'parity-chrome-file'), 0, 0);
  const psF = `  910   900 ${NOW} ${CH} --user-data-dir=${F}/parity-chrome-held\n  900   100 ${NOW} node run.mjs\n  911   900 ${NOW} ${CH} --user-data-dir=${REAL}/parity-chrome-spelt\n  690   100 ${DAYS2} /usr/bin/python3 tool.py ${F}/parity-chrome-tool`;
  const all = there(), sweepF = (more) => sweepProfiles({ ps: psF, tmp: [F, REAL], now, ...more });
  const LISTS = 'a launch reaps without listing the temp folder, which can hold hundreds of thousands of entries: the check alone clears the profiles nobody names';
  reapChromes({ ps: psF, tmp: [F, REAL], now, kill: () => {}, again: () => psF }); assert.deepEqual(there(), all, LISTS); console.log(`ok ${LISTS}`);
  sweepF({ ps: '' });
  assert.deepEqual(there(), all, 'with no listing of what runs, no profile folder is taken for a left one');
  sweepF();
  const LEFT = 'a profile folder no running process names goes once it is an hour old; a younger one, one a process names, a file and another folder stay';
  assert.deepEqual(there(), all.filter((f) => f !== 'parity-chrome-left'), LEFT); console.log(`ok ${LEFT}`);
  // a pile goes in parts, so no one launch waits on all of it
  for (let i = 0; i < 60; i++) folder(`parity-chrome-pile${i}`, 3);
  const pile = () => there().filter((f) => f.includes('-pile')).length;
  sweepF(); assert.ok(pile() > 0 && pile() < 60, 'one run removes some of a pile'); for (let i = 0; i < 5; i++) sweepF();
  assert.equal(pile(), 0, 'and the next ones the rest');
  { // folders that cannot be removed, as many as one run takes, stand before one that can
    const held = Array.from({ length: 30 }, (_, i) => folder(`parity-chrome-a${i}`, 3)); for (const d of held) fs.chmodSync(path.join(d, 'Default'), 0o555);
    const last = folder('parity-chrome-z', 3); sweepF();
    const HELD = 'folders that cannot be removed never keep one that can'; try { assert.ok(held.every((d) => fs.existsSync(d)) && !fs.existsSync(last), HELD); console.log(`ok ${HELD}`); } finally { for (const d of held) { fs.chmodSync(path.join(d, 'Default'), 0o755); fs.rmSync(d, { recursive: true, force: true }); } }
  }
  // the Stop hook's item: one over a day under a living parent, worded to ask, never to kill, and the same line an hour later
  // a pid whose command changed between the look and the kill (reused) is left
  const moved = [];
  reapChromes({ ps: `  700     1 ${DAYS2} ${CH} --user-data-dir=${prof('reused')}\n  701   700 ${DAYS2} ${HELP}`, tmp: [T], now, kill: (pid) => moved.push(pid),
    again: () => `  700     1 ${DAYS2} ${CH} --user-data-dir=${T}/parity-chrome-reused\n  701     1 ${NOW} /usr/bin/vim notes.txt` });
  assert.deepEqual(moved, [700], 'a pid whose command changed since the snapshot is not killed');
  // keyed by the parent's pid and its start, never its command text (a process title can change)
  const items = chromeItems(left);
  assert.deepEqual(items, [`a toolkit Chrome under pid 940 (started 2026-11-22 09:00) has run since 2026-11-22 09:00; check whether that run is still wanted`]);
  const later = reapChromes({ ps, tmp: [T], now: now + 36e5, kill: () => {}, again: () => ps }).left;
  assert.deepEqual(chromeItems(later), items, 'its key does not move with the hours');
  // brief mode (the Stop hook): a reap is a note on stderr, never a stdout line that would read as open
  const { chromeOutput } = await import('./closing.mjs');
  const ps2 = `  700     1 ${DAYS2} ${CH} --user-data-dir=${prof("orphan2")}\n${ps.split("\n").filter((l) => / 9[45]0 /.test(l)).join("\n")}`;
  const brief = chromeOutput({ brief: true, ps: ps2, tmp: [T], now, kill: () => {}, again: () => ps2 });
  assert.deepEqual(brief.out, [], 'nothing reaped is said on stdout in brief mode');
  assert.match(brief.err.join('\n'), /reaped 1 headless Chrome/);
  assert.deepEqual(brief.items, items);
  const full = chromeOutput({ brief: false, ps: `  700     1 ${DAYS2} ${CH} --user-data-dir=${prof('orphan3')}`, tmp: [T], now, kill: () => {} });
  assert.match(full.out.join('\n'), /reaped 1 headless Chrome/);
}

fs.rmSync(tmp, { recursive: true, force: true });
console.log('test-leftovers: 40 assertions passed');
