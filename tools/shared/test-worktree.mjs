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

// A worktree made without ensure() (an agent harness's, `git worktree add` by hand) gets the installs from prepare(),
// which bin/check runs first: each package folder's node_modules linked where its lockfile is the main checkout's,
// installed in the worktree where it differs, the main checkout's own folders never written (2026-12-03: three fresh
// worktrees red or skipped on `Cannot find module 'sass'`).
{
  const { prepare } = await import('./worktree.mjs');
  const m = path.join(tmp, 'deps');
  const put = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); }; // not-shared: every caller's path is under tmp (m, wt, wt2, cwd)
  execFileSync('git', ['init', '-q', '-b', 'main', m]);
  put(path.join(m, '.gitignore'), '.claude/\nnode_modules/\n');
  put(path.join(m, 'a/package.json'), '{}'); put(path.join(m, 'a/pnpm-lock.yaml'), 'A1');
  put(path.join(m, 'b/package.json'), '{}'); put(path.join(m, 'b/package-lock.json'), 'B1');
  git(m, 'add', '.'); git(m, 'commit', '-qm', 'packages');
  put(path.join(m, 'a/node_modules/x.txt'), 'main a'); put(path.join(m, 'b/node_modules/y.txt'), 'main b');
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

// a git worktree command is no name for work: `list` made a worktree called list (2026-12-22)
{ const run = (w) => spawnSync(process.execPath, [path.join(HERE, 'worktree.mjs'), w], { encoding: 'utf8', cwd: main, env: { ...env, CLAUDE_CODE_SESSION_ID: '' } });
  for (const w of ['list', 'Remove']) { const r = run(w); ok(`bin/worktree ${w} is refused, the git command named`, r.status === 2 && r.stderr.includes(`git worktree ${w.toLowerCase()}`) && r.stdout === ''); } }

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

console.log(`test-worktree: ${n} assertions passed`);
fs.rmSync(tmp, { recursive: true, force: true });
