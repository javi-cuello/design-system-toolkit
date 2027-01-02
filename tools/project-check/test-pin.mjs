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
import { createRequire } from 'node:module';
import { git, standInToolkit } from './stand-in-toolkit.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), REAL = path.resolve(HERE, '../..');
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'pin-')));
let passed = 0;
const ok = (name, cond, got) => { assert.ok(cond, `${name}${got === undefined ? '' : `\n  got: ${JSON.stringify(got)}`}`); passed++; };
try {
  // the stand-in toolkit: the real pin.mjs and repo-config, and two entries that say which commit ran them
  const proj = path.join(tmp, 'project'), pins = path.join(tmp, 'pins');
  // (named from the call, not destructured: check-shares follows a name set from tmp, so the stand-in's writes read as temp)
  const st = standInToolkit(tmp, REAL, ['tools/project-check/pin.mjs', 'tools/shared/green-tags.cjs', 'tools/shared/quiet-git.cjs', 'tools/shared/toolkit-pin.cjs', 'tools/shared/privacy.cjs', 'tools/shared/repo-config.cjs', 'tools/shared/worktree.mjs']);
  const tk = st.tk, put = st.put, tag = st.green;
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
  const green = (sha) => { tag(sha); };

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
  // (a hand-pushed name not of tagAt's form is no green tag, however it sorts; an annotated one counts by its commit)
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
  const pinI = (...a) => spawnSync(process.execPath, [path.join(tk, 'tools/project-check/pin.mjs'), ...a], { encoding: 'utf8', env: envI });
  pinI(proj, D);
  const own = runI();
  const nm = path.join(pins, D, 'pkg/node_modules');
  ok('a pin\'s node_modules is installed from its own lockfile, never linked to the main checkout\'s, even where the lockfiles match', own.status === 1 && /ran at B/.test(own.stdout) && fs.existsSync(nm) && !fs.lstatSync(nm).isSymbolicLink() && fs.readFileSync(path.join(nm, 'marker'), 'utf8').trim() === 'installed', own);
  fs.writeFileSync(path.join(tk, 'pkg/pnpm-lock.yaml'), 'L2\n');
  const later = runI();
  ok('…and left alone after: main\'s later lockfile changes nothing under the pin', later.status === 1 && fs.readFileSync(path.join(nm, 'marker'), 'utf8').trim() === 'installed' && !/pin /.test(later.stderr), later);
  const uninstalled = pinI(proj, F);
  ok('a copy whose install failed is never put in place: setting that pin stops, saying so, the pin left as it was', uninstalled.status === 2 && /could not be installed/.test(uninstalled.stderr) && !fs.existsSync(path.join(pins, F)) && JSON.parse(fs.readFileSync(path.join(proj, 'snapshot.config.json'), 'utf8')).toolkitPin === D, uninstalled);
  fs.writeFileSync(path.join(proj, 'snapshot.config.json'), JSON.stringify({ name: 'stand-in', toolkitPin: F }));
  const atRun = runI();
  ok('…and a pin set by hand whose install fails stops the entry, saying so', atRun.status === 2 && /could not be installed/.test(atRun.stderr) && !fs.existsSync(path.join(pins, F)), atRun);

  // nothing of the live checkout but pin.mjs is loaded before a hand-off: the real entries import only node and pin.mjs statically
  // (every entry that hands off, found by its call: a list kept by hand here had left the parity run out)
  const entries = execFileSync('git', ['-C', REAL, 'grep', '-l', '-E', 'await handOff\\(', '--', 'tools/*.mjs', ':!*/test-*'], { encoding: 'utf8' }).trim().split('\n').filter((f) => f !== 'tools/project-check/pin.mjs');
  ok('the gates a project runs hand off to its pin: its check, its hooks, its token build and its parity run', ['tools/project-check/check.mjs', 'tools/project-check/pre-push.mjs', 'tools/project-check/commit-msg.mjs', 'tools/tokens/build.mjs', 'tools/parity/run.mjs'].every((f) => entries.includes(f)), entries);
  for (const f of entries) {
    const statics = [...fs.readFileSync(path.join(REAL, f), 'utf8').matchAll(/^import .* from '([^']+)';$/gm)].map((m) => m[1]).filter((m) => !m.startsWith('node:') && !/pin\.mjs$/.test(m));
    ok(`${f} loads no toolkit module but pin.mjs before its hand-off`, !statics.length, statics);
  }
  ok('a pinned copy is a local clone marked with its pin, its objects its own', git(path.join(pins, D), 'config', '--get', 'toolkit.pin') === D && !fs.existsSync(path.join(pins, D, '.git/objects/info/alternates')));
  fs.writeFileSync(path.join(proj, 'snapshot.config.json'), JSON.stringify({ name: 'stand-in', toolkitPin: 'f'.repeat(40) }));
  const unknown = run([]);
  ok('a pin no toolkit holds stops the entry, saying how to set a landed one', unknown.status === 2 && /do not hold/.test(unknown.stderr), unknown);

  // the bump (PS4): setting the pin re-derives the project's contracts with the pinned copy's own tools, held to the old
  // pin, and commits both in one project commit; over uncommitted changes, or when the write fails, nothing is kept
  const LOG = path.join(tmp, 'derive.log');
  const fake = (ver) => {
    put('tools/snapshot/projects.cjs', "if (process.argv[2] === 'stores') console.log('stand-in2\\t' + process.env.STORE);\n");
    put('tools/snapshot/check-specs.cjs', "const fs = require('fs'), path = require('path'); const a = process.argv.slice(2); fs.appendFileSync(process.env.LOG, a.join(' ') + '\\n'); const dirs = a.slice(0, a.indexOf('--against')); console.log(JSON.stringify(Object.fromEntries(dirs.map((d) => [path.resolve(d), process.env.NO_BASE ? { rederive: [], none: 'the base x could not be read (its derive ran over 600 s and was stopped)', bad: ['no answer: the base x could not be read'] } : { rederive: fs.readdirSync(d).filter((f) => f !== 'hand'), bad: fs.existsSync(path.join(d, 'hand')) ? ['hand: contract.json is what neither derive makes'] : [] }]))));\n"); // not-shared: a stand-in script's text, run only in the temp toolkit's copy
    put('tools/component-contract/write.cjs', `const fs = require('fs'), path = require('path'); const [d, , ...only] = process.argv.slice(2); if (process.env.FAIL_WRITE) { fs.writeFileSync(path.join(d, only[0], 'contract.json'), 'half\\n'); process.exit(3); } for (const f of only) fs.writeFileSync(path.join(d, f, 'contract.json'), '${ver}\\n');\n`); // not-shared: a stand-in script's text, run only in the temp toolkit's copy
    put('VERSION', ver + '\n'); git(tk, 'add', '-A'); git(tk, 'commit', '-qm', ver); git(tk, 'push', '-q', 'origin', 'main');
    const sha = git(tk, 'rev-parse', 'HEAD'); green(sha); return sha;
  };
  const H1 = fake('H1'), H2 = fake('H2');
  const proj2 = path.join(tmp, 'project2'), store = path.join(proj2, 'store');
  for (const f of ['a', 'b', 'botón', 'hand']) { fs.mkdirSync(path.join(store, f), { recursive: true }); fs.writeFileSync(path.join(store, f, 'contract.json'), f === 'hand' ? 'by hand\n' : 'H1\n'); }
  fs.writeFileSync(path.join(proj2, 'snapshot.config.json'), JSON.stringify({ name: 'stand-in2', toolkitPin: H1 }, null, 2) + '\n');
  execFileSync('git', ['init', '-q', proj2]); git(proj2, 'add', '-A'); git(proj2, 'commit', '-qm', 'stand-in2');
  const who = { GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
  const bump = (extra = {}) => spawnSync(process.execPath, [path.join(tk, 'tools/project-check/pin.mjs'), proj2, H2], { encoding: 'utf8', env: { ...envI, ...who, STORE: store, LOG, ...extra } });
  const pinned2 = () => JSON.parse(fs.readFileSync(path.join(proj2, 'snapshot.config.json'), 'utf8')).toolkitPin;
  const contract = (f) => fs.readFileSync(path.join(store, f, 'contract.json'), 'utf8').trim();
  const head0 = git(proj2, 'rev-parse', 'HEAD');
  fs.writeFileSync(path.join(store, 'a', 'contract.json'), 'edited\n');
  const dirtyBump = bump();
  ok('a bump over uncommitted changes to a store is refused, nothing written', dirtyBump.status === 2 && /uncommitted changes to store\/a\/contract.json/.test(dirtyBump.stderr) && pinned2() === H1 && contract('b') === 'H1' && git(proj2, 'rev-parse', 'HEAD') === head0, dirtyBump);
  git(proj2, 'checkout', '-q', '--', 'store/a/contract.json');
  const failed = bump({ FAIL_WRITE: '1' });
  ok('a write that fails puts every written file back: the old pin, the contracts as committed, no commit', failed.status === 2 && /write\.cjs at .* failed/.test(failed.stderr) && pinned2() === H1 && contract('a') === 'H1' && git(proj2, 'status', '--porcelain') === '' && git(proj2, 'rev-parse', 'HEAD') === head0, failed);
  // (a derive stopped at its limit once left the new pin over the old one's contracts, committed)
  const noBase = bump({ NO_BASE: '1' });
  ok('a bump whose old pin gave no answer on the contracts keeps nothing: the old pin, no commit', noBase.status === 2 && /not pinned, nothing kept: the base x could not be read/.test(noBase.stderr) && pinned2() === H1 && git(proj2, 'status', '--porcelain') === '' && git(proj2, 'rev-parse', 'HEAD') === head0, noBase);
  const moved = bump();
  const files = git(proj2, 'show', '--name-only', '--format=%s%n%b', 'HEAD');
  ok('a bump re-derives with the new pin\'s write.cjs the contracts the old pin\'s derive made, held to the old pin', moved.status === 0 && pinned2() === H2 && contract('a') === 'H2' && contract('b') === 'H2' && fs.readFileSync(LOG, 'utf8').trim().split('\n').pop().endsWith(`--against ${H1} --contracts --json`), { moved, log: fs.readFileSync(LOG, 'utf8') });
  ok('…a component with a letter outside ASCII in its name among them, committed like the rest', git(proj2, 'show', 'HEAD:store/botón/contract.json') === 'H2', moved);
  ok('…a contract neither derive accounts for is said and left as it is', contract('hand') === 'by hand' && /left as it is, 1 contract\(s\).*hand/.test(moved.stdout), moved);
  ok('…and the pin and the re-derived contracts go in one project commit with a Toolkit: trailer, nothing left uncommitted', /^Toolkit pinned at /.test(files) && /Toolkit: tools\/project-check\/pin\.mjs/.test(files) && ['snapshot.config.json', 'store/a/contract.json', 'store/b/contract.json'].every((f) => files.includes(f)) && git(proj2, 'rev-list', '--count', `${head0}..HEAD`) === '1' && git(proj2, 'status', '--porcelain') === '', files);
  const again = bump();
  ok('a bump to the pin already set changes nothing', again.status === 0 && /already pinned/.test(again.stdout) && git(proj2, 'rev-list', '--count', `${head0}..HEAD`) === '1', again);
  // (S28's review: bump read the pin untrimmed, so the same commit with a space around it was bumped again)
  fs.writeFileSync(path.join(proj2, 'snapshot.config.json'), JSON.stringify({ name: 'stand-in2', toolkitPin: ` ${H2}\n` }, null, 2) + '\n');
  git(proj2, 'commit', '-qam', 'the pin spaced'); const spacedHead = git(proj2, 'rev-parse', 'HEAD');
  const spaced = bump();
  ok('…nor does a bump to the pin set with spaces around it: the pin is read trimmed', spaced.status === 0 && /already pinned/.test(spaced.stdout) && git(proj2, 'rev-parse', 'HEAD') === spacedHead, spaced);
  // (S28's review: a pin set but not a full commit was handed to check-specs as its --against base, as written)
  const setPin = (v, m) => { fs.writeFileSync(path.join(proj2, 'snapshot.config.json'), JSON.stringify({ name: 'stand-in2', toolkitPin: v }, null, 2) + '\n'); git(proj2, 'commit', '-qam', m); return git(proj2, 'rev-parse', 'HEAD'); };
  const noneHead = setPin('not-a-commit', 'a pin naming no commit');
  const noCommit = spawnSync(process.execPath, [path.join(tk, 'tools/project-check/pin.mjs'), proj2, H1], { encoding: 'utf8', env: { ...envI, ...who, STORE: store, LOG } });
  ok('a bump from a pin that names no commit is refused, nothing written: no derive is known to have made the contracts', noCommit.status === 2 && /not a full commit and names no single commit here/.test(noCommit.stdout + noCommit.stderr) && git(proj2, "rev-parse", "HEAD") === noneHead && git(proj2, "status", "--porcelain") === "", noCommit);
  // (review: a branch name resolves to wherever it points now, so it is refused as naming no single commit)
  const branchHead = setPin('main', 'a branch for a pin');
  const branch = spawnSync(process.execPath, [path.join(tk, 'tools/project-check/pin.mjs'), proj2, H1], { encoding: 'utf8', env: { ...envI, ...who, STORE: store, LOG } });
  ok('…and so is one naming a branch, which moves: never read as where it points now', branch.status === 2 && /names no single commit here/.test(branch.stdout + branch.stderr) && git(proj2, 'rev-parse', 'HEAD') === branchHead, branch);
  setPin(H2.slice(0, 10), 'a short pin');
  const fromShort = spawnSync(process.execPath, [path.join(tk, 'tools/project-check/pin.mjs'), proj2, H1], { encoding: 'utf8', env: { ...envI, ...who, STORE: store, LOG } });
  ok('…one that is a short commit is held to the full commit it names, never the text', fromShort.status === 0 && pinned2() === H1 && fs.readFileSync(LOG, 'utf8').trim().split('\n').pop().endsWith(`--against ${H2} --contracts --json`), { fromShort, log: fs.readFileSync(LOG, 'utf8') });

  // pinOf, the pin's one judge (S28's review: four readers judged a pin four ways): a full commit, trimmed, or why not
  {
    const { pinOf, pinAbove } = createRequire(import.meta.url)(path.join(REAL, 'tools/shared/toolkit-pin.cjs'));
    const dir = path.join(tmp, 'judge'), store = path.join(dir, 'store'), at = (v) => { fs.writeFileSync(path.join(dir, 'snapshot.config.json'), JSON.stringify(v === undefined ? { name: 'x' } : { toolkitPin: v })); return pinOf(dir); };
    fs.mkdirSync(store, { recursive: true });
    const full = 'a1'.repeat(20);
    const got = { none: at(), empty: at('  '), full: at(` ${full}\n`), short: at('a1a1a1a'), tag: at('green/20261201T000000Z'), upper: at(full.toUpperCase()), above: pinAbove(store), missing: pinOf(path.join(tmp, 'no-such')) };
    ok('pinOf: null where none is named, { sha } for a full commit read trimmed, { pin, why } for a short one, a tag or capitals', got.none === null && got.empty === null && got.missing === null && got.full.sha === full && !got.full.why && got.short.why === 'pins toolkit "a1a1a1a", not a full commit' && !got.short.sha && /^pins toolkit "green\/20261201T000000Z", not a full commit$/.test(got.tag.why) && got.upper.why && !got.upper.sha && got.above.why === got.upper.why, got);
  }

  // prunePins: the copies no one pins or judges go (upgrade-notices runs it after each run); one being made (its lock
  // there), a half-made one (a dot folder) and anything not named as a commit are left
  {
    const dir = path.join(tmp, 'prune'), sha = (c) => c.repeat(40);
    for (const d of [sha('a'), sha('b'), sha('c'), `.${sha('c')}.lock`, '.cccccccccccc-x1', 'notes']) fs.mkdirSync(path.join(dir, d), { recursive: true });
    process.env.TOOLKIT_PINS = dir;
    const { prunePins } = await import(path.join(REAL, 'tools/project-check/pin.mjs'));
    const gone = prunePins([sha('a')]);
    ok('prunePins removes a copy neither kept nor being made, and only that', JSON.stringify(gone) === JSON.stringify([sha('b')]) && fs.readdirSync(dir).sort().join(',') === [`.${sha('c')}.lock`, '.cccccccccccc-x1', sha('a'), sha('c'), 'notes'].sort().join(','), { gone, left: fs.readdirSync(dir) });
    // (review 2026-12-16: a half-made copy whose maker is gone, closing's 10 s probe having killed it, or with no lock at
    // all, is removed; it leaked a folder each session)
    const dead = spawnSync('true').pid;
    for (const d of ['.dddddddddddd-x2', `.${sha('e')}.lock`, '.eeeeeeeeeeee-x3']) fs.mkdirSync(path.join(dir, d), { recursive: true });
    fs.writeFileSync(path.join(dir, `.${sha('e')}.lock`, 'pid'), String(dead));
    prunePins([sha('a'), sha('c')]);
    ok('…and a half-made copy whose maker is gone, or that no lock holds, removed; one being made kept', !fs.existsSync(path.join(dir, '.dddddddddddd-x2')) && !fs.existsSync(path.join(dir, '.eeeeeeeeeeee-x3')) && fs.existsSync(path.join(dir, '.cccccccccccc-x1')), fs.readdirSync(dir));
  }
  // (review 2026-12-16: closing's --plan probe, 10 s at most, never hands off: a first pin copy being made was killed
  // there every session; the plan is the live toolkit's)
  {
    fs.writeFileSync(path.join(proj, 'snapshot.config.json'), JSON.stringify({ name: 'stand-in', toolkitPin: 'abc' }));
    const planned = spawnSync(process.execPath, [path.join(REAL, 'tools/project-check/check.mjs'), '--repo', proj, '--plan'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PINS: path.join(tmp, 'plan-pins') }, timeout: 60000 });
    ok('check.mjs --plan never hands off to a pin', !/pins toolkit/.test(planned.stderr) && !fs.existsSync(path.join(tmp, 'plan-pins')), planned);
  }
  // (review 2026-12-16: pin.mjs reads and fetches the toolkit's origin never prompting and bounded, its process group
  // killed past the bound: a hung ssh stopped, ssh's own child too, and said; it waited without end before)
  {
    const fake = path.join(tmp, 'hang-ssh'), spid = path.join(tmp, 'hang.pid'), was = git(tk, 'remote', 'get-url', 'origin');
    fs.writeFileSync(fake, `#!/bin/sh\nsleep 30 & echo $! > '${spid}'\nwait\n`, { mode: 0o755 });
    git(tk, 'remote', 'set-url', 'origin', 'ssh://fakehost/toolkit.git');
    const t0 = Date.now(), hung = spawnSync(process.execPath, [path.join(tk, 'tools/project-check/pin.mjs'), proj, 'main'], { encoding: 'utf8', env: { ...env, GIT_SSH_COMMAND: fake, TOOLKIT_ORIGIN_TIMEOUT_MS: '1500', TOOLKIT_FETCH_TIMEOUT_MS: '1500' }, timeout: 30000 });
    git(tk, 'remote', 'set-url', 'origin', was);
    const sleeper = fs.existsSync(spid) ? +fs.readFileSync(spid, 'utf8') : 0, alive = (p) => { try { process.kill(p, 0); return true; } catch { return false; } };
    // (a killed child is gone once its new parent reaps it, which a loaded machine does late: asked for up to 5 s; read
    // the moment pin.mjs returned, a land under load saw it still there, 2026-12-19)
    for (const end = Date.now() + 5000; sleeper > 0 && alive(sleeper) && Date.now() < end;) spawnSync('sleep', ['0.1']);
    ok('an origin that hangs: pin.mjs stops past its bound and says origin could not be asked, ssh\'s child stopped too', hung.status === 2 && /could not be asked/.test(hung.stderr) && Date.now() - t0 < 20000 && sleeper > 0 && !alive(sleeper), { status: hung.status, stderr: hung.stderr, ms: Date.now() - t0, sleeper });
  }
  // (review 2026-12-16: a pin's fetch has a bound of its own, larger than a read's, and a fetch cut by it says it timed
  // out, never that origin does not hold the pin)
  {
    const fake = path.join(tmp, 'hang-ssh'), was = git(tk, 'remote', 'get-url', 'origin');
    fs.writeFileSync(path.join(proj, 'snapshot.config.json'), JSON.stringify({ name: 'stand-in', toolkitPin: 'e'.repeat(40) }));
    git(tk, 'remote', 'set-url', 'origin', 'ssh://fakehost/toolkit.git');
    const cut = spawnSync(process.execPath, [path.join(tk, 'tools/project-check/check.mjs'), proj], { encoding: 'utf8', env: { ...env, GIT_SSH_COMMAND: fake, TOOLKIT_ORIGIN_TIMEOUT_MS: '1000', TOOLKIT_FETCH_TIMEOUT_MS: '2500' }, timeout: 30000 });
    git(tk, 'remote', 'set-url', 'origin', was);
    ok('a pin\'s fetch cut at its own bound says it timed out, never that origin does not hold the pin', cut.status === 2 && /timed out after 2\.5 s/.test(cut.stderr) && !/do not hold/.test(cut.stderr), { status: cut.status, stderr: cut.stderr });
  }
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`${passed} passed`);
