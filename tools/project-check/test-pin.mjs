#!/usr/bin/env node
/* Tests for pin.mjs (PS4): a stand-in toolkit whose main turns a stand-in project red; the project pinned at the
   commit before stays green through its check and its push hook, its input and exit code passed through; unpinned,
   red. Run: node tools/project-check/test-pin.mjs */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), REAL = path.resolve(HERE, '../..');
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'pin-')));
const git = (dir, ...a) => execFileSync('git', ['-C', dir, '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
let passed = 0;
const ok = (name, cond, got) => { assert.ok(cond, `${name}${got === undefined ? '' : `\n  got: ${JSON.stringify(got)}`}`); passed++; };
try {
  // the stand-in toolkit: the real pin.mjs and repo-config, and two entries that say which commit ran them
  const origin = path.join(tmp, 'origin.git'), tk = path.join(tmp, 'toolkit'), proj = path.join(tmp, 'project'), pins = path.join(tmp, 'pins');
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', origin]);
  execFileSync('git', ['clone', '-q', origin, tk], { stdio: 'ignore' });
  const put = (rel, text) => { fs.mkdirSync(path.dirname(path.join(tk, rel)), { recursive: true }); fs.writeFileSync(path.join(tk, rel), text); };
  put('tools/project-check/pin.mjs', fs.readFileSync(path.join(REAL, 'tools/project-check/pin.mjs'), 'utf8'));
  for (const f of ['tools/shared/repo-config.cjs', 'tools/shared/worktree.mjs']) put(f, fs.readFileSync(path.join(REAL, f), 'utf8'));
  const entry = (code) => `import fs from 'node:fs';\nimport path from 'node:path';\nimport { handOff } from './pin.mjs';\nawait handOff(path.resolve(process.argv[2]), 'tools/project-check/check.mjs');\nif (process.argv[3] === '--root') console.log('root ' + process.env.TOOLKIT_PROJECTS_ROOT);\nconst input = process.argv[3] === '--stdin' ? fs.readFileSync(0, 'utf8') : '';\nif (process.argv[3] === '--nested') { const r = (await import('node:child_process')).spawnSync(process.execPath, [process.env.TK_LIVE, process.argv[2]], { encoding: 'utf8' }); console.log('nested: ' + r.stdout.trim()); }\nconsole.log('ran at ' + fs.readFileSync(new URL('../../VERSION', import.meta.url), 'utf8').trim() + (input ? ' read ' + input.trim() : ''));\nprocess.exit(${code});\n`;
  put('tools/project-check/check.mjs', entry(0)); put('VERSION', 'A\n');
  git(tk, 'add', '-A'); git(tk, 'commit', '-qm', 'A: green'); git(tk, 'push', '-q', 'origin', 'main');
  const A = git(tk, 'rev-parse', 'HEAD');
  put('tools/project-check/check.mjs', entry(1)); put('VERSION', 'B\n');
  git(tk, 'add', '-A'); git(tk, 'commit', '-qm', 'B: a change that turns the project red'); git(tk, 'push', '-q', 'origin', 'main');
  fs.mkdirSync(proj); fs.writeFileSync(path.join(proj, 'snapshot.config.json'), '{\n  "name": "stand-in"\n}\n');
  // (a projects root the caller set, as CI does, is passed through as is: cleared here, so the root read is the checkout's)
  const env = { ...process.env, TOOLKIT_PROJECTS_ROOT: '', TOOLKIT_PINS: pins, TK_LIVE: path.join(tk, 'tools/project-check/check.mjs') };
  const run = (args, input) => spawnSync(process.execPath, [path.join(tk, 'tools/project-check/check.mjs'), proj, ...args], { encoding: 'utf8', env, input });
  const pin = (...a) => spawnSync(process.execPath, [path.join(tk, 'tools/project-check/pin.mjs'), ...a], { encoding: 'utf8', env });
  // (a land's green tag on origin, as land.mjs pushes it: names that sort by time)
  let gn = 0; const green = (sha) => git(tk, 'push', '-q', 'origin', `${sha}:refs/tags/green/20261201T0000${String(gn++).padStart(2, '0')}Z`);

  const live = run([]);
  ok('unpinned, the project runs on the live toolkit: main\'s change turns it red', live.status === 1 && /ran at B/.test(live.stdout), live);

  const none = pin(proj, 'main');
  ok('with no green tag on origin, `main` is refused, saying the next land tags one', none.status === 2 && /no land has tagged/.test(none.stderr) && !JSON.parse(fs.readFileSync(path.join(proj, 'snapshot.config.json'), 'utf8')).toolkitPin, none);
  green(A);
  const untagged = pin(proj, git(tk, 'rev-parse', 'origin/main'));
  ok('a landed commit no green tag marks (a batch\'s earlier commit) is refused, naming the newest that is', untagged.status === 2 && /not a tip a land checked whole/.test(untagged.stderr) && untagged.stderr.includes(A.slice(0, 10)), untagged);
  const set = pin(proj, A.slice(0, 10));
  const cfg = JSON.parse(fs.readFileSync(path.join(proj, 'snapshot.config.json'), 'utf8'));
  ok('pin.mjs writes the full commit as toolkitPin, the file\'s indent kept', set.status === 0 && cfg.toolkitPin === A && cfg.name === 'stand-in' && fs.readFileSync(path.join(proj, 'snapshot.config.json'), 'utf8').includes('\n  "toolkitPin"'), set);

  const pinned = run([]);
  ok('pinned at the commit before, the same entry runs from the pinned copy: green while main is red', pinned.status === 0 && /ran at A/.test(pinned.stdout) && fs.existsSync(path.join(pins, A)), pinned);
  const piped = run(['--stdin'], 'refs/heads/main abc\n');
  ok('…its input passed through, as a push hook\'s is', piped.status === 0 && /ran at A read refs\/heads\/main abc/.test(piped.stdout), piped);

  fs.writeFileSync(path.join(pins, A, 'VERSION'), 'edited in the copy\n');
  const edited = run([]);
  ok('a copy edited since it was made is refused, never handed off to itself again', edited.status === 2 && /has been edited since it was made/.test(edited.stderr), edited);
  git(path.join(pins, A), 'config', '--unset', 'toolkit.pin');
  const unmarked = spawnSync(process.execPath, [path.join(pins, A, 'tools/project-check/check.mjs'), proj], { encoding: 'utf8', env, timeout: 20000 });
  ok('…and an unmarked edited copy run directly refuses too, never handing off to itself', unmarked.status === 2 && /not that commit as committed/.test(unmarked.stderr), unmarked);
  git(path.join(pins, A), 'config', 'toolkit.pin', A);
  git(path.join(pins, A), 'checkout', '-q', '--', 'VERSION');
  const cfgNow = fs.readFileSync(path.join(proj, 'snapshot.config.json'), 'utf8');
  fs.writeFileSync(path.join(proj, 'snapshot.config.json'), JSON.stringify({ name: 'stand-in', toolkitPin: A.slice(0, 8) }));
  const short = run([]);
  ok('a pin that is not a full commit is refused, saying how to set one', short.status === 2 && /not a full commit/.test(short.stderr), short);
  fs.writeFileSync(path.join(proj, 'snapshot.config.json'), cfgNow);
  const nested = run(['--nested']);
  ok('a pinned run that starts the live toolkit\'s entry again (a push hook\'s bin/check, through the project\'s shim) stays at the pin', nested.status === 0 && /nested: ran at A/.test(nested.stdout), nested);
  execFileSync('git', ['init', '-q', proj]);
  const hooked = spawnSync(process.execPath, [path.join(tk, 'tools/project-check/check.mjs'), proj], { encoding: 'utf8', env: { ...env, GIT_DIR: path.join(proj, '.git'), GIT_WORK_TREE: proj } });
  ok('a hook\'s GIT_DIR (a commit from a subfolder or a project\'s worktree) never points the pin\'s own git at the project', hooked.status === 0 && /ran at A/.test(hooked.stdout), hooked);
  const pins2 = path.join(tmp, 'pins2'), both = await Promise.all([0, 1].map(() => new Promise((res) => {
    const c = spawn(process.execPath, [path.join(tk, 'tools/project-check/check.mjs'), proj], { env: { ...env, TOOLKIT_PINS: pins2 } });
    let out = ''; c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { out += d; }); c.on('close', (code) => res({ code, out }));
  })));
  ok('two first runs of one pin at once make it once, both green', both.every((b) => b.code === 0 && /ran at A/.test(b.out)) && fs.readdirSync(pins2).filter((f) => !f.startsWith('.')).length === 1, both);
  git(path.join(pins, A), 'checkout', '-q', '--detach', `${A}`); fs.writeFileSync(path.join(pins, A, 'VERSION'), 'tampered\n'); git(path.join(pins, A), 'commit', '-qam', 'not the pin');
  const remade = run([]);
  ok('a copy whose HEAD is not the pin is made again, never trusted', remade.status === 0 && /ran at A/.test(remade.stdout), remade);

  git(tk, 'checkout', '-q', '--detach', A);
  const here = run([]);
  fs.rmSync(path.join(pins, A), { recursive: true, force: true });
  const here2 = run([]);
  ok('a toolkit already at the pin runs the entry itself, making no copy', here.status === 0 && here2.status === 0 && /ran at A/.test(here2.stdout) && !fs.existsSync(path.join(pins, A)), here2);
  fs.writeFileSync(path.join(tk, 'VERSION'), 'edited, never committed\n');
  const dirty = run([]);
  ok('a toolkit at the pin with a tracked file edited is not the pin: the copy runs, never the edit', dirty.status === 0 && /ran at A/.test(dirty.stdout) && !/edited/.test(dirty.stdout), dirty);
  git(tk, 'checkout', '-q', '--', 'VERSION');
  git(tk, 'checkout', '-q', 'main');

  git(tk, 'commit', '-q', '--allow-empty', '-m', 'local, never landed');
  const notLanded = pin(proj, git(tk, 'rev-parse', 'HEAD'));
  ok('a commit not on origin/main is refused as a pin', notLanded.status === 2 && /not on the toolkit's origin\/main/.test(notLanded.stderr), notLanded);
  green(git(tk, 'rev-parse', 'origin/main'));
  // (a hand-pushed name greenTag never makes is no green tag, however it sorts; an annotated one counts by its commit)
  git(tk, 'push', '-q', 'origin', `${A}:refs/tags/green/manual`);
  git(tk, 'tag', '-a', '-m', 'redo', 'green/20261130T000000Z', A); git(tk, 'push', '-q', 'origin', 'refs/tags/green/20261130T000000Z');
  const annotated = pin(proj, A);
  ok('an annotated green tag vouches for its commit', annotated.status === 0, annotated);
  const toMain = pin(proj, 'main');
  ok('`main` pins the newest green tag\'s commit, said with the one it replaces', toMain.status === 0 && JSON.parse(fs.readFileSync(path.join(proj, 'snapshot.config.json'), 'utf8')).toolkitPin === git(tk, 'rev-parse', 'origin/main') && /was /.test(toMain.stdout), toMain);

  const rooted = run(['--root']);
  ok('the pinned run is given the live checkout\'s projects root, never the pins folder', rooted.stdout.includes(`root ${path.dirname(tk)}`), rooted);

  // installs: a fake pnpm on PATH stands in for the install, marking the folder it made
  const bin = path.join(tmp, 'bin'); fs.mkdirSync(bin);
  fs.writeFileSync(path.join(bin, 'pnpm'), '#!/bin/sh\ngrep -q BAD pnpm-lock.yaml && exit 1\nmkdir -p node_modules && echo installed > node_modules/marker\n', { mode: 0o755 });
  const envI = { ...env, PATH: `${bin}:${process.env.PATH}` };
  const runI = () => spawnSync(process.execPath, [path.join(tk, 'tools/project-check/check.mjs'), proj], { encoding: 'utf8', env: envI });
  put('.gitignore', 'node_modules/\n'); put('pkg/package.json', '{"v":1}\n'); put('pkg/pnpm-lock.yaml', 'L1\n');
  git(tk, 'add', '-A'); git(tk, 'commit', '-qm', 'D'); git(tk, 'push', '-q', 'origin', 'main');
  const D = git(tk, 'rev-parse', 'HEAD');
  put('pkg/pnpm-lock.yaml', 'BAD\n'); git(tk, 'commit', '-qam', 'F: a lockfile that will not install'); git(tk, 'push', '-q', 'origin', 'main');
  const F = git(tk, 'rev-parse', 'HEAD');
  green(D); green(F);
  put('pkg/pnpm-lock.yaml', 'L1\n'); git(tk, 'commit', '-qam', 'G'); git(tk, 'push', '-q', 'origin', 'main');
  fs.mkdirSync(path.join(tk, 'pkg/node_modules')); fs.writeFileSync(path.join(tk, 'pkg/node_modules/x'), 'main\n');
  pin(proj, D);
  const own = runI();
  const nm = path.join(pins, D, 'pkg/node_modules');
  ok('a pin\'s node_modules is installed from its own lockfile, never linked to the main checkout\'s, even where the lockfiles match', own.status === 1 && /ran at B/.test(own.stdout) && fs.existsSync(nm) && !fs.lstatSync(nm).isSymbolicLink() && fs.readFileSync(path.join(nm, 'marker'), 'utf8').trim() === 'installed', own);
  fs.writeFileSync(path.join(tk, 'pkg/pnpm-lock.yaml'), 'L2\n');
  const later = runI();
  ok('…and left alone after: main\'s later lockfile changes nothing under the pin', later.status === 1 && fs.readFileSync(path.join(nm, 'marker'), 'utf8').trim() === 'installed' && !/pin /.test(later.stderr), later);
  pin(proj, F);
  const uninstalled = runI();
  ok('a copy whose install failed is never put in place: the entry stops, saying so', uninstalled.status === 2 && /could not be installed/.test(uninstalled.stderr) && !fs.existsSync(path.join(pins, F)), uninstalled);

  // nothing of the live checkout but pin.mjs is loaded before a hand-off: the real entries import only node and pin.mjs statically
  for (const f of ['tools/project-check/check.mjs', 'tools/project-check/pre-push.mjs', 'tools/project-check/commit-msg.mjs', 'tools/tokens/build.mjs']) {
    const statics = [...fs.readFileSync(path.join(REAL, f), 'utf8').matchAll(/^import .* from '([^']+)';$/gm)].map((m) => m[1]).filter((m) => !m.startsWith('node:') && !/pin\.mjs$/.test(m));
    ok(`${f} loads no toolkit module but pin.mjs before its hand-off`, !statics.length, statics);
  }
  ok('a pinned copy is a local clone marked with its pin, its objects its own', git(path.join(pins, D), 'config', '--get', 'toolkit.pin') === D && !fs.existsSync(path.join(pins, D, '.git/objects/info/alternates')));
  fs.writeFileSync(path.join(proj, 'snapshot.config.json'), JSON.stringify({ name: 'stand-in', toolkitPin: 'f'.repeat(40) }));
  const unknown = run([]);
  ok('a pin no toolkit holds stops the entry, saying how to set a landed one', unknown.status === 2 && /do not hold/.test(unknown.stderr), unknown);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`${passed} passed`);
