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
  const m = path.join(tmp, 'deps'), put = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };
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
}

console.log(`test-worktree: ${n} assertions passed`);
fs.rmSync(tmp, { recursive: true, force: true });
