#!/usr/bin/env node
// worktree.mjs in a scratch repo: a worktree per piece of work, reopened by name, refused to a second running
// session (the CLI's --join is the override), and made again after its folder was deleted by hand.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-worktree-')));
const env = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t', TOOLKIT_SESSIONS_DIR: path.join(tmp, 'sessions') };
Object.assign(process.env, env);
const git = (dir, ...a) => execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', env, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const remote = path.join(tmp, 'remote.git'), main = path.join(tmp, 'main');
execFileSync('git', ['init', '-q', '--bare', '-b', 'main', remote]);
execFileSync('git', ['clone', '-q', remote, main], { stdio: 'ignore' });
fs.writeFileSync(path.join(main, '.gitignore'), '.claude/\n'); git(main, 'add', '.'); git(main, 'commit', '-qm', 'base'); git(main, 'push', '-q', 'origin', 'main');
const { ensure, remember, claimedBy } = await import('./worktree.mjs');
let n = 0; const ok = (name, cond) => { n++; assert.ok(cond, name); };

const dir = ensure(main, 'Check cache!');
ok('the folder is named for the work, its branch worktree-<work>', dir === path.join(main, '.claude/worktrees/check-cache') && git(dir, 'rev-parse', '--abbrev-ref', 'HEAD') === 'worktree-check-cache');
ok('asked again, the same folder', ensure(main, 'check-cache') === dir);

// a second running session asking for the same work is told who holds it
remember(main, 'live', 'check-cache');
fs.mkdirSync(env.TOOLKIT_SESSIONS_DIR); fs.writeFileSync(path.join(env.TOOLKIT_SESSIONS_DIR, '1.json'), JSON.stringify({ sessionId: 'live', pid: process.pid, name: 'other' }));
ok('a running session holding the name is named', (await claimedBy(main, 'check-cache', 'me')).join() === 'other (session live)');
ok('the session itself is never its own rival', (await claimedBy(main, 'check-cache', 'live')).length === 0);
fs.writeFileSync(path.join(env.TOOLKIT_SESSIONS_DIR, '1.json'), JSON.stringify({ sessionId: 'live', pid: 999999, name: 'other' }));
ok('a session no longer running claims nothing', (await claimedBy(main, 'check-cache', 'me')).length === 0);

// a folder deleted by hand: made again on its branch, its commits kept
fs.writeFileSync(path.join(dir, 'w.txt'), 'x'); git(dir, 'add', 'w.txt'); git(dir, 'commit', '-qm', 'work');
fs.rmSync(dir, { recursive: true, force: true });
const again = ensure(main, 'check-cache');
ok('a folder deleted by hand is made again, with its branch\'s commits', again === dir && fs.readFileSync(path.join(again, 'w.txt'), 'utf8') === 'x');

// (report 077064cd: asked from a project's folder it made the toolkit's, so a project's was made by hand)
{
  const far = path.join(tmp, 'project.git'), project = path.join(tmp, 'project'), CLI = path.join(HERE, 'worktree.mjs');
  execFileSync('git', ['init', '-q', '--bare', '-b', 'trunk', far]);
  execFileSync('git', ['clone', '-q', far, project], { stdio: 'ignore' }); git(project, 'checkout', '-q', '-B', 'trunk');
  fs.writeFileSync(path.join(project, 'p.txt'), 'p'); git(project, 'add', '.'); git(project, 'commit', '-qm', 'base'); git(project, 'push', '-q', 'origin', 'trunk'); git(project, 'remote', 'set-head', 'origin', 'trunk');
  const cli = (...a) => spawnSync(process.execPath, [CLI, ...a], { cwd: project, encoding: 'utf8', env: { ...env, CLAUDE_CODE_SESSION_ID: '' } });
  const r = cli('--repo', project, 'a piece'), at = path.join(project, '.claude', 'worktrees', 'a-piece');
  ok('--repo makes the worktree in that project, from its own default branch', r.status === 0 && r.stdout.trim() === at && git(at, 'rev-parse', '--abbrev-ref', 'HEAD') === 'worktree-a-piece' && fs.existsSync(path.join(at, 'p.txt')));
  ok('…leaving its main checkout clean', git(project, 'status', '--porcelain') === '');
  ok('…and a --repo with no folder is refused, nothing made', cli('b', '--repo').status === 2 && !fs.existsSync(path.join(project, '.claude', 'worktrees', 'b')));
}

// A worktree made without ensure() (an agent harness's, `git worktree add` by hand) gets the installs from prepare(),
// which bin/check runs first: each package folder's node_modules linked where its lockfile is the main checkout's,
// installed in the worktree where it differs, the main checkout's own folders never written (2026-12-03: three fresh
// worktrees red or skipped on `Cannot find module 'sass'`).
{
  const { prepare, installs } = await import('./worktree.mjs');
  const m = path.join(tmp, 'deps');
  const put = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); }; // not-shared: every caller's path is under tmp (m, wt, wt2, cwd)
  execFileSync('git', ['init', '-q', '-b', 'main', m]);
  put(path.join(m, '.gitignore'), '.claude/\nnode_modules/\n');
  put(path.join(m, 'a/package.json'), '{}'); put(path.join(m, 'a/pnpm-lock.yaml'), 'A1');
  put(path.join(m, 'b/package.json'), '{}'); put(path.join(m, 'b/package-lock.json'), 'B1');
  put(path.join(m, 'el año/package.json'), '{}');
  git(m, 'add', '.'); git(m, 'commit', '-qm', 'packages');
  put(path.join(m, 'a/node_modules/x.txt'), 'main a'); put(path.join(m, 'b/node_modules/y.txt'), 'main b');
  put(path.join(m, 'el año/node_modules/z.txt'), 'z');
  ok('an install under a folder with a space or a letter outside ASCII in its name is found by that name', installs(m).sort().join() === 'a/node_modules,b/node_modules,el año/node_modules');
  fs.rmSync(path.join(m, 'el año/node_modules'), { recursive: true });
  const wt = path.join(m, '.claude/worktrees/agent-1');
  git(m, 'worktree', 'add', '-q', '-b', 'feat', wt);
  put(path.join(wt, 'b/package-lock.json'), 'B2'); git(wt, 'commit', '-qam', 'b moves');
  const calls = [], fake = (cwd, cmd, args) => { calls.push(`${path.relative(wt, cwd)} ${cmd} ${args.join(' ')}`); put(path.join(cwd, 'node_modules/own.txt'), 'installed'); };
  const isLink = (p) => { try { return fs.lstatSync(p).isSymbolicLink(); } catch { return false; } };
  const mainIntact = () => fs.readFileSync(path.join(m, 'a/node_modules/x.txt'), 'utf8') === 'main a' && fs.readFileSync(path.join(m, 'b/node_modules/y.txt'), 'utf8') === 'main b' && !fs.existsSync(path.join(m, 'a/node_modules/own.txt')) && !fs.existsSync(path.join(m, 'b/node_modules/own.txt'));
  ok('a harness-made worktree starts without node_modules', !fs.existsSync(path.join(wt, 'a/node_modules')));
  const said = prepare(wt, fake);
  ok('a folder whose lockfile is main\'s is linked to main\'s node_modules', isLink(path.join(wt, 'a/node_modules')) && fs.realpathSync(path.join(wt, 'a/node_modules')) === fs.realpathSync(path.join(m, 'a/node_modules')));
  ok('a folder whose lockfile differs is installed in the worktree, with its own tool', calls.join() === 'b npm ci' && !isLink(path.join(wt, 'b/node_modules')) && fs.existsSync(path.join(wt, 'b/node_modules/own.txt')) && said.length === 1);
  ok('the main checkout\'s node_modules are untouched', mainIntact());
  ok('the worktree reads clean', git(wt, 'status', '--porcelain') === '');
  prepare(wt, fake);
  ok('run again, nothing changes (idempotent)', calls.length === 1 && isLink(path.join(wt, 'a/node_modules')));
  ok('in the main checkout, nothing', prepare(m, fake).length === 0 && calls.length === 1 && mainIntact());
  // the branch moves a's lockfile: the link is replaced by an install, its target left whole
  put(path.join(wt, 'a/pnpm-lock.yaml'), 'A2'); git(wt, 'commit', '-qam', 'a moves');
  prepare(wt, fake);
  ok('a linked folder whose lockfile now differs: the link removed, installed in the worktree', calls.at(-1) === 'a pnpm install --frozen-lockfile' && !isLink(path.join(wt, 'a/node_modules')) && mainIntact());
  // b's lockfile back to main's: our install is replaced by the link
  put(path.join(wt, 'b/package-lock.json'), 'B1'); git(wt, 'commit', '-qam', 'b back');
  prepare(wt, fake);
  ok('our install whose lockfile is main\'s again is replaced by the link', isLink(path.join(wt, 'b/node_modules')) && mainIntact());
  // an install made by hand (no stamp) is never touched
  fs.unlinkSync(path.join(wt, 'b/node_modules')); put(path.join(wt, 'b/node_modules/hand.txt'), 'mine');
  prepare(wt, fake);
  ok('an install made by hand is left', fs.existsSync(path.join(wt, 'b/node_modules/hand.txt')) && !isLink(path.join(wt, 'b/node_modules')));

  // a second worktree on a branch whose a/ lockfile (A2) differs from main's
  const wt2 = path.join(m, '.claude/worktrees/agent-2');
  git(m, 'worktree', 'add', '-q', '-b', 'feat2', wt2, 'feat');
  // a failed install, or one stopped at its timeout, leaves no folder, so the next pass does not take it for a hand install
  const said2 = prepare(wt2, (cwd) => { put(path.join(cwd, 'node_modules/half.txt'), 'half'); throw new Error('pnpm install --frozen-lockfile took over 10 minutes: stopped'); });
  ok('a failed install leaves no folder behind, and says so', !fs.existsSync(path.join(wt2, 'a/node_modules')) && /left without node_modules/.test(said2.join()) && mainIntact());
  const calls2 = []; prepare(wt2, (cwd, cmd) => { calls2.push(cmd); put(path.join(cwd, 'node_modules/own.txt'), 'ok'); });
  ok('the next pass installs it', calls2.join() === 'pnpm' && fs.existsSync(path.join(wt2, 'a/node_modules/own.txt')));
  // never installing (bin/check --no-fix, a temporary tree of one commit): a differing folder is linked to main's as it stands
  fs.rmSync(path.join(wt2, 'a/node_modules'), { recursive: true });
  const said3 = prepare(wt2, null);
  ok('link-only: a differing folder is linked to main\'s, nothing installed, and said', isLink(path.join(wt2, 'a/node_modules')) && /no install here/.test(said3.join()) && mainIntact());
  const { temp } = await import('./worktree.mjs');
  const t = temp(m, git(m, 'rev-parse', 'feat'));
  ok('a temporary tree of one commit installs nothing: its folders are linked', isLink(path.join(t.dir, 'a/node_modules')) && isLink(path.join(t.dir, 'b/node_modules')));
  t.remove();
  // a temporary tree a killed run left (its pid gone, older than a step's ceiling) is removed by the next temp(); one
  // whose pid lives, or one younger than the ceiling, stays
  const { sweepTemp, TEMP_STALE_MS } = await import('./worktree.mjs');
  const sha = git(m, 'rev-parse', 'feat'), old = Date.now() - TEMP_STALE_MS - 1000;
  const left = (pid, at) => { const d = path.join(m, '.claude', 'worktrees', `.at-${sha.slice(0, 8)}-${pid}-${at}`); git(m, 'worktree', 'add', '-q', '--detach', d, sha); return d; };
  const dead = left(999999, old), live = left(process.pid, old), young = left(999998, Date.now());
  const t2 = temp(m, sha); t2.remove();
  ok('a killed run\'s temporary tree is removed by the next temp(), from disk and from git\'s list', !fs.existsSync(dead) && !git(m, 'worktree', 'list').includes(dead));
  ok('one whose pid lives stays', fs.existsSync(live));
  ok('one younger than a step\'s ceiling stays', fs.existsSync(young));
  ok('an alive check is asked, never assumed', sweepTemp(m, Date.now(), () => false).length === 1 && !fs.existsSync(live) && fs.existsSync(young));
  git(m, 'worktree', 'remove', '--force', young);

  // two checks in one worktree at once: one install, the other waits on the lock and finds it done
  fs.unlinkSync(path.join(wt2, 'a/node_modules'));
  const log = path.join(tmp, 'installs.log'), child = path.join(tmp, 'child.mjs');
  fs.writeFileSync(child, `import fs from 'node:fs'; import path from 'node:path';
const { prepare } = await import(${JSON.stringify(new URL('./worktree.mjs', import.meta.url).href)});
prepare(process.argv[2], (cwd) => { fs.appendFileSync(${JSON.stringify(log)}, 'start\\n'); Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 800); fs.mkdirSync(path.join(cwd, 'node_modules'), { recursive: true }); fs.appendFileSync(${JSON.stringify(log)}, 'end\\n'); }); // not-shared: the child's cwd is wt2, under tmp
`);
  const { spawn } = await import('node:child_process');
  const run = () => new Promise((res) => spawn(process.execPath, [child, wt2], { env, stdio: 'inherit' }).on('exit', res));
  await Promise.all([run(), run()]);
  ok('two prepares at once run one install', fs.readFileSync(log, 'utf8') === 'start\nend\n');
  // a lock whose holder is gone is taken over
  const gd = git(wt2, 'rev-parse', '--path-format=absolute', '--git-dir'), lk = path.join(gd, 'worktree-mjs-link.lock');
  fs.mkdirSync(lk); fs.writeFileSync(path.join(lk, 'pid'), '999999');
  ok('a lock left by a process that is gone is taken over', Array.isArray(prepare(wt2, fake)) && !fs.existsSync(lk));
}

// The fronts cap (at most two fronts at once, ruled 2026-12-04): a front is a worktree this session made whose branch holds
// commits origin/main lacks, unless the session's plan names it on a line that says "parked"; a third is refused
// unless the plan carries a Deviation line dated today.
{
  const { fronts, capRefusal } = await import('./worktree.mjs');
  const commit = (d, f) => { fs.writeFileSync(path.join(d, f), f); git(d, 'add', f); git(d, 'commit', '-qm', f); };
  for (const w of ['front-a', 'front-b', 'front-c', 'front-d', 'front-e']) remember(main, 'cap', w);
  remember(main, 'other', 'theirs');
  commit(ensure(main, 'front-a'), 'a.txt'); commit(ensure(main, 'front-b'), 'b.txt'); commit(ensure(main, 'front-c'), 'c.txt');
  commit(ensure(main, 'theirs'), 't.txt'); ensure(main, 'front-d'); // theirs: another session's; front-d: no commits yet
  const plan = '- front-c (this session): S4 — parked until S4 opens\n';
  ok('a front is this session\'s worktree with unlanded commits, a parked one left out', fronts(main, 'cap', plan).map((f) => f.name).join() === 'front-a,front-b');
  const no = capRefusal(main, 'cap', 'front-e', plan, '2026-12-04', '/plan.md');
  ok('a third front is refused, naming the open ones and how to pass', /third front/.test(no) && /front-a/.test(no) && /front-b/.test(no) && /Deviation \(2026-12-04\)/.test(no) && /\/plan\.md/.test(no));
  ok('reopening an open front is never refused', capRefusal(main, 'cap', 'front-a', plan, '2026-12-04', '/plan.md') === null);
  ok('a Deviation dated today lets a third through', capRefusal(main, 'cap', 'front-e', plan + 'Deviation (2026-12-04): land speed beside F0, ruled\n', '2026-12-04', '/plan.md') === null);
  ok('a Deviation from another day does not', capRefusal(main, 'cap', 'front-e', plan + 'Deviation (2026-12-01): old\n', '2026-12-04', '/plan.md') !== null);
  git(main, 'merge', '-q', '--ff-only', 'worktree-front-a'); git(main, 'push', '-q', 'origin', 'main'); git(main, 'fetch', '-q', 'origin');
  ok('a landed branch is no longer a front', capRefusal(main, 'cap', 'front-e', plan, '2026-12-04', '/plan.md') === null);
  ok('a session with no record has no fronts', fronts(main, 'nobody', '').length === 0);
  // bin/land cherry-picks: a branch landed under new SHAs, its own never reset, is no front (git cherry, by content)
  git(main, 'cherry-pick', 'worktree-front-b'); git(main, 'push', '-q', 'origin', 'main'); git(main, 'fetch', '-q', 'origin');
  ok('a branch landed by cherry-pick is no longer a front', !fronts(main, 'cap', plan).some((f) => f.name === 'front-b'));
  // "parked" exempts only where it follows the name and is not undone
  ok('a line saying a worktree is no longer parked does not exempt it', fronts(main, 'cap', '- front-c: no longer parked, S0 now\n').some((f) => f.name === 'front-c'));
  ok('a line naming the worktree after "parked" does not exempt it', fronts(main, 'cap', '- parked: nothing; front-c is live\n').some((f) => f.name === 'front-c'));
  ok('the name, then parked, exempts it', !fronts(main, 'cap', '- front-c (old session): S4 — parked until S4\n').some((f) => f.name === 'front-c'));
}

// (report bdaeed5f, 2026-12-23: a branch held 398 unlanded commits, a line in the plan passing each control) over
// UNLANDED_MAX commits of its own, a session starts nothing new until it lands, whatever its plan says
{
  const { capRefusal, overFronts, overSaid, fronts, UNLANDED_MAX } = await import('./worktree.mjs');
  const at = (w) => path.join(main, '.claude', 'worktrees', w), commit = (d, f) => { fs.writeFileSync(path.join(d, f), f); git(d, 'add', f); git(d, 'commit', '-qm', f); };
  const from = (session, w, base) => { git(main, 'worktree', 'add', '-q', '-b', `worktree-${w}`, at(w), base); remember(main, session, w); return at(w); };
  const overFront = (m, session) => overFronts(m, session)[0] ?? null;
  const plan = '- pile — parked until the joint land\nDeviation (2026-12-23): ruled\noutcome: land — one land for all\n';
  const ask = (name) => capRefusal(main, 'full', name, plan, '2026-12-23', '/plan.md');
  const pile = from('full', 'pile', 'origin/main');
  for (let i = 0; i < UNLANDED_MAX; i++) commit(pile, `p${i}.txt`);
  ok('a front at the limit: new work starts', overFront(main, 'full') === null && ask('next-piece') === null);
  commit(pile, 'last.txt');
  ok('one commit over it: none starts, though the plan says parked, Deviation and outcome: land', ask('next-piece') === overSaid({ name: 'pile', branch: 'worktree-pile', own: UNLANDED_MAX + 1, base: 0 }));
  ok('the refusal names the land and its first part', /bin\/land worktree-pile\b.*git branch pile-1 <commit>, then bin\/land pile-1/.test(ask('next-piece')));
  ok('the full front itself is reopened', ask('pile') === null);
  git(main, 'worktree', 'add', '-q', '--detach', at('handed-over'), 'origin/main');
  ok('a folder already there is reopened, whoever made it', ask('handed-over') === null);
  git(main, 'worktree', 'remove', '--force', at('handed-over'));
  git(pile, 'branch', '-m', 'renamed'); ok('its branch renamed, it still counts, and lands by its new name', overFront(main, 'full').own === UNLANDED_MAX + 1 && /\(bin\/land renamed\)/.test(ask('next-piece'))); git(pile, 'branch', '-m', 'worktree-pile');
  git(pile, 'checkout', '-q', '-b', 'next', 'origin/main'); ok('its folder moved to a new branch, the one it left still counts', overFront(main, 'full')?.own === UNLANDED_MAX + 1);
  git(pile, 'checkout', '-q', '--detach'); ok('nor does a folder on no branch hide it', overFront(main, 'full')?.own === UNLANDED_MAX + 1);
  git(pile, 'checkout', '-q', 'worktree-pile'); git(main, 'branch', '-qD', 'next');
  ok('another session starts its own work', overFront(main, 'someone') === null && overFront(main, '') === null);
  const joined = from('full', 'joined', 'worktree-pile'); commit(joined, 'j.txt');
  ok('a branch grown from another of the session counts both', overFront(main, 'full').name === 'joined' && overFront(main, 'full').own === UNLANDED_MAX + 2);
  const stacked = from('guest', 'stacked', 'worktree-joined'); commit(stacked, 'own.txt');
  // (another committer date, so every rebased commit takes a new SHA)
  execFileSync('git', ['-C', stacked, 'rebase', '-q', '--force-rebase', 'origin/main'], { env: { ...env, GIT_COMMITTER_DATE: '2030-01-01T00:00:00Z' } });
  ok('a front stacked on the pile of another session, rebased, answers for its own commits only', !git(main, 'rev-list', 'worktree-joined').includes(git(stacked, 'rev-parse', 'HEAD~1')) && fronts(main, 'guest')[0].ahead === UNLANDED_MAX + 3 && overFront(main, 'guest') === null);
  ok('and counts the ones it waits on', fronts(main, 'guest')[0].base === UNLANDED_MAX + 2);
  // the maker's branch log gone (expired, or its branch deleted or remade): its commits are not given to who holds them
  { const log = path.join(main, '.git', 'logs', 'refs', 'heads'), kept = ['worktree-joined', 'worktree-pile'].map((b) => [path.join(log, b), fs.readFileSync(path.join(log, b))]);
    for (const [f] of kept) fs.rmSync(f);
    ok('with no log to say who made them, commits count for nobody', overFront(main, 'guest') === null && fronts(main, 'guest')[0].own === 1);
    for (const [f, was] of kept) fs.writeFileSync(f, was); }
  ok('a front on its own has no base', fronts(main, 'full').every((f) => f.base === 0));
  for (let i = 0; i < UNLANDED_MAX; i++) commit(stacked, `s${i}.txt`);
  ok('over the limit on the pile of another, it is told its base, never to land whole', new RegExp(`holds ${UNLANDED_MAX + 1} commits of its own.*it holds ${UNLANDED_MAX + 2} commits that main lacks and no branch log of this session made, so land what main can take without them`).test(overSaid(overFront(main, 'guest'))) && !overSaid(overFront(main, 'guest')).includes('bin/land worktree-stacked,'));
  // an older worktree of another session merges the pile: it is still the pile of the one who made it
  const early = from('early', 'early', 'origin/main'); commit(early, 'e.txt'); git(early, 'merge', '-q', '--no-edit', 'worktree-pile');
  { const f = fronts(main, 'early')[0]; ok('a pile merged into another front counts for its maker alone', f.ahead === UNLANDED_MAX + 2 && f.own === 1 && overFront(main, 'early') === null && fronts(main, 'full').find((x) => x.name === 'pile').own === UNLANDED_MAX + 1);
    ok('and is no base: that front did not begin on it', f.base === 0); }
  // another session takes the pile by a fast-forward: still its maker's, and nothing the taker is refused for
  const taker = from('taker', 'taker', 'origin/main'); git(taker, 'merge', '-q', '--ff-only', 'worktree-pile');
  ok('a pile taken by a fast-forward counts for its maker alone', overFront(main, 'taker') === null && fronts(main, 'taker')[0].own === 0 && overFront(main, 'full').own > UNLANDED_MAX);
  git(main, 'worktree', 'remove', '--force', taker);
  // of two piles, the smaller one, its folder gone, is made again to land it
  git(main, 'worktree', 'remove', '--force', pile);
  ok('the smaller of two full fronts is reopened too', overFront(main, 'full').name === 'joined' && ask('pile') === null && ask('next-piece') !== null);
  git(main, 'worktree', 'add', '-q', pile, 'worktree-pile');
  // reopened by a new session once its own has ended, a front is on one record; shared (--join), on both
  remember(main, 'heir', 'pile'); ok('a front reopened by another session is that one to answer for', overFront(main, 'heir').name === 'pile' && !fronts(main, 'full').some((f) => f.name === 'pile'));
  remember(main, 'full', 'pile', { join: true }); ok('one shared is on both records', [fronts(main, 'full'), fronts(main, 'heir')].every((l) => l.some((f) => f.name === 'pile')));
  git(main, 'worktree', 'remove', '--force', early); git(main, 'worktree', 'remove', '--force', joined); git(main, 'branch', '-qD', 'worktree-joined');
  git(main, 'worktree', 'remove', '--force', pile);
  ok('its folder removed and its branch kept, nothing has landed: still refused, all but the folder it lands from', ask('next-piece') === overSaid({ name: 'pile', branch: 'worktree-pile', own: UNLANDED_MAX + 1, base: 0 }) && ask('pile') === null);
  git(main, 'worktree', 'add', '-q', pile, 'worktree-pile');
  { const base = git(main, 'rev-parse', 'origin/main'); git(main, 'update-ref', '-d', 'refs/remotes/origin/main');
    ok('no origin/main to compare with: each front is said unread, with why, and refuses nothing', overFront(main, 'full') === null && fronts(main, 'full')[0].unread === 'git cannot compare it with origin/main');
    for (const w of ['pile', 'stacked', 'early']) remember(main, 'blank', w, { join: true });
    ok('nor do unread fronts count to the most a session may have open', capRefusal(main, 'blank', 'x', '', '2026-12-23', '/plan.md') === null);
    git(main, 'update-ref', 'refs/remotes/origin/main', base); }
  // its first part lands as bin/land lands it, cherry-picked under a new SHA
  git(main, 'fetch', '-q', 'origin'); git(main, 'cherry-pick', git(pile, 'rev-list', '--reverse', 'origin/main..HEAD').split('\n')[0]); git(main, 'push', '-q', 'origin', 'main'); git(main, 'fetch', '-q', 'origin');
  ok('its first part landed, new work starts again', ask('next-piece') === null);
  git(pile, 'merge', '-q', '--no-edit', 'origin/main'); ok('main merged into it afterwards, the landed part still counts as landed', ask('next-piece') === null && fronts(main, 'full').find((f) => f.name === 'pile').own === UNLANDED_MAX);
  for (const w of [pile, stacked]) git(main, 'worktree', 'remove', '--force', w);
}

// a git worktree command is no name for work: `list` made a worktree called list (2026-12-22)
{ const run = (w) => spawnSync(process.execPath, [path.join(HERE, 'worktree.mjs'), w], { encoding: 'utf8', cwd: main, env: { ...env, CLAUDE_CODE_SESSION_ID: '' } });
  for (const w of ['list', 'Remove']) { const r = run(w); ok(`bin/worktree ${w} is refused, the git command named`, r.status === 2 && r.stderr.includes(`git worktree ${w.toLowerCase()}`) && r.stdout === ''); } }

// asked by a session, the command reads the plan's marks without waiting on itself: principles.mjs imports worktree.mjs, so
// importing it from the command's top-level await never settled and every session's bin/worktree exited 13 (2027-01-02)
{ const state = fs.mkdtempSync(path.join(tmp, 'state-')), r = spawnSync(process.execPath, [path.join(HERE, 'worktree.mjs'), 'a cycle'], { encoding: 'utf8', cwd: main, timeout: 60000, env: { ...env, CLAUDE_CODE_SESSION_ID: 'cycle-test', TOOLKIT_STATE_DIR: state } });
  ok('asked by a session with no plan, the command answers: refused for its end, never stuck on its own import', r.status === 1 && !/unsettled top-level await/.test(r.stderr) && r.stdout === '', r); }

// main's packages are its lockfiles': a folder installed from another one, or that does not say, is installed again, a
// failed or killed install leaves the old packages, known for what they are, and no worktree links to those (2026-12-23)
{ const { installMoved, unserved, link } = await import('./worktree.mjs');
  const repo = path.join(tmp, 'moved-packages'), g = (...a) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8', env }).trim();
  const at = (...f) => path.join(repo, ...f), put = (f, t) => { fs.mkdirSync(path.dirname(at(f)), { recursive: true }); fs.writeFileSync(at(f), t); }, has = (...f) => fs.readFileSync(path.join(...f), 'utf8');
  fs.mkdirSync(repo); g('init', '-q', '-b', 'main'); put('.gitignore', 'node_modules/\n');
  for (const p of ['moved', 'same', 'bare', 'gone']) { put(`${p}/package.json`, '{}'); put(`${p}/pnpm-lock.yaml`, 'one'); if (p !== 'bare') { put(`${p}/node_modules/x.txt`, 'one'); put(`${p}/node_modules/.pnpm/lock.yaml`, 'one'); } }
  put('npm/package.json', '{}'); put('npm/package-lock.json', 'one'); put('npm/node_modules/x.txt', 'one');
  g('add', '.'); g('commit', '-qm', 'one');
  for (const p of ['moved', 'bare']) put(`${p}/pnpm-lock.yaml`, 'two');
  g('add', '.'); g('commit', '-qm', 'two');
  const did = [], from = (dir) => { const l = ['pnpm-lock.yaml', 'package-lock.json'].find((f) => fs.existsSync(path.join(dir, f))); did.push(path.basename(dir)); fs.mkdirSync(path.join(dir, 'node_modules', '.pnpm'), { recursive: true }); fs.copyFileSync(path.join(dir, l), path.join(dir, 'node_modules', 'x.txt')); if (l === 'pnpm-lock.yaml') fs.copyFileSync(path.join(dir, l), path.join(dir, 'node_modules', '.pnpm', 'lock.yaml')); };
  const down = () => { throw new Error('no network'); };
  const failed = installMoved(repo, down);
  ok('an install that fails is said, with the command to run, the old packages in place', failed.length === 2 && failed.every((l) => /no network/.test(l) && /run (pnpm install|npm ci)/.test(l)) && has(repo, 'moved/node_modules/x.txt') === 'one', failed.join());
  const wt = path.join(tmp, 'moved-wt'); g('worktree', 'add', '-q', '-b', 'w', wt);
  let l = link(repo, wt, from);
  ok('a worktree never links to packages main did not install from its lockfile', has(wt, 'moved/node_modules/x.txt') === 'two' && !fs.lstatSync(path.join(wt, 'moved/node_modules')).isSymbolicLink() && !fs.lstatSync(path.join(wt, 'npm/node_modules')).isSymbolicLink() && fs.lstatSync(path.join(wt, 'same/node_modules')).isSymbolicLink(), l.join());
  fs.rmSync(path.join(wt, 'gone', 'package.json')); fs.rmSync(path.join(wt, 'gone', 'pnpm-lock.yaml')); l = link(repo, wt, from);
  ok('a package the branch deleted wants no packages: its link goes', !unserved(l).length && !fs.existsSync(path.join(wt, 'gone', 'node_modules')), l.join());
  // main itself without the package, its ignored folder left behind: no branch is refused for it
  put('left/keep.txt', ''); put('left/node_modules/x.txt', 'one'); fs.mkdirSync(path.join(wt, 'left')); l = link(repo, wt, from);
  ok('a folder main still has packages in, its package gone, wants none', !unserved(l).length && !fs.existsSync(path.join(wt, 'left', 'node_modules')), l.join());
  // a worktree's own install killed half way: another process, ended inside its install
  fs.rmSync(path.join(wt, 'moved/node_modules'), { recursive: true });
  spawnSync(process.execPath, ['--input-type=module', '-e', `import fs from 'node:fs'; import { link } from ${JSON.stringify(path.join(HERE, 'worktree.mjs'))}; link(${JSON.stringify(repo)}, ${JSON.stringify(wt)}, (d) => { fs.mkdirSync(d + '/node_modules'); fs.writeFileSync(d + '/node_modules/x.txt', 'half'); process.kill(process.pid, 'SIGKILL'); })`]);
  const half = has(wt, 'moved/node_modules/x.txt'); link(repo, wt, from);
  ok('an install killed half way is made again, never taken for one made by hand', half === 'half' && has(wt, 'moved/node_modules/x.txt') === 'two', has(wt, 'moved/node_modules/x.txt'));
  did.length = 0; const said = installMoved(repo, from);
  ok('main installs again only what is not its lockfile\'s', did.sort().join() === 'moved,npm' && said.length === 2 && has(repo, 'moved/node_modules/x.txt') === 'two', JSON.stringify({ did, said }));
  did.length = 0; ok('and nothing the next time', !installMoved(repo, from).length && !did.length);
  // killed between its renames: the pid is gone, the old packages aside
  const dead = spawnSync('true').pid, aside = at('.git', 'packages-before', `${dead}-${encodeURIComponent('same/node_modules')}`);
  fs.mkdirSync(path.dirname(aside), { recursive: true }); fs.renameSync(at('same', 'node_modules'), aside); link(repo, wt, from);
  ok('what a killed install left aside comes back', has(repo, 'same/node_modules/x.txt') === 'one' && !fs.existsSync(aside)); }

// W1.13: no tree until the piece's end is written in the session's plan Goal: outcome, check, looked:, mark:
{ const { endRefusal } = await import('./worktree.mjs');
  const goal = (...l) => `# Plan\n\n## Goal\n\n${l.join('\n')}\n\n## Budget\n\nappetite: 1h\n`;
  const all = ['outcome: the door refuses X', 'check: test-x.mjs case "x refused"', 'looked: old code tools/x.mjs:12 took; trials none; outside none', 'mark: W1.13'];
  ok('a piece asked with no plan is refused', /outcome/.test(endRefusal('') || ''));
  ok('a piece asked with no end is refused', /outcome/.test(endRefusal(goal('fix it')) || ''));
  ok('a piece with no looked: is refused', /looked:/.test(endRefusal(goal(...all.filter((l) => !l.startsWith('looked'))), ['W1.13']) || ''));
  ok('a piece with no mark: is refused', /mark:/.test(endRefusal(goal(...all.filter((l) => !l.startsWith('mark')))) || ''));
  ok('a piece with no check is refused', /check:/.test(endRefusal(goal(...all.filter((l) => !l.startsWith('check')))) || ''));
  ok('a one-line fix with its end written goes through', endRefusal(goal(...all), ['W1.13']) === null);
  ok('a piece whose mark: names no mark the measure prints is refused', /W9\.9/.test(endRefusal(goal(...all.slice(0, 3), 'mark: W9.9'), ['W1.13']) || ''));
  const measured = (...l) => goal(...l) + '\n## Measure\n\nbefore: python3 -I check.py --phase W1 → W1: 6 of 14 finished; left: W1.5, W1.13, W1.14\n';
  ok("a plan's own measure names its marks: an id its before: line printed goes through", endRefusal(measured(...all), ['A1']) === null);
  ok("and the principles' ids are not its marks", /A1/.test(endRefusal(measured(...all.slice(0, 3), 'mark: A1'), ['A1']) || ''));
  ok('marks the measure could not read refuse, never pass', /could not be read/.test(endRefusal(goal(...all), null) || ''));
  ok('a looked: short of its three parts is refused', /outside/.test(endRefusal(goal(...all.slice(0, 2), 'looked: old code tools/x.mjs:12; trials none', all[3]), ['W1.13']) || ''));
  const { endMessage } = await import('./worktree.mjs');
  ok("the piece's first commit carries its end: \"The end of <name>\" and the four lines", endMessage('fix-x', goal('fix it', ...all)) === `The end of fix-x\n\n${all.join('\n')}`);
  ok('a looked: part with no place and no "none" is refused', /trials/.test(endRefusal(goal(...all.slice(0, 2), 'looked: old code tools/x.mjs:12; trials; outside none', all[3]), ['W1.13']) || '')); }

console.log(`test-worktree: ${n} assertions passed`);
fs.rmSync(tmp, { recursive: true, force: true });
