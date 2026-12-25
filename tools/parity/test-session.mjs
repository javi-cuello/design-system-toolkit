#!/usr/bin/env node
// session.mjs: the story build's cache key is a content hash of its inputs —
// a changed byte rebuilds, a touched file does not. Run by bin/check.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { inputsHash, scratch, lockfiles, measuredOf, session, servedFrom, foreignApp, sharedPages, readShares, windowFor, drivePage } from './session.mjs';
import { spawn } from 'node:child_process';

const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'parity-inputs-'));
fs.mkdirSync(path.join(repo, 'src/a'), { recursive: true });
fs.writeFileSync(path.join(repo, 'src/a/one.css'), '.a { color: red }');
fs.writeFileSync(path.join(repo, 'package.json'), '{"name":"x"}');
fs.mkdirSync(path.join(repo, 'src/node_modules/dep'), { recursive: true });
fs.writeFileSync(path.join(repo, 'src/node_modules/dep/index.js'), 'ignored');
const inputs = ['src', 'package.json'];
const first = inputsHash(repo, inputs);
assert.equal(first.length, 16, 'a short digest');
const then = new Date(Date.now() + 86400000);
fs.utimesSync(path.join(repo, 'src/a/one.css'), then, then);
assert.equal(inputsHash(repo, inputs), first, 'a touched file reuses the build: the key is content, never a timestamp');
fs.writeFileSync(path.join(repo, 'src/a/one.css'), '.a { color: blue }');
assert.notEqual(inputsHash(repo, inputs), first, 'a changed byte rebuilds');
const changed = inputsHash(repo, inputs);
fs.writeFileSync(path.join(repo, 'src/node_modules/dep/index.js'), 'still ignored, changed');
assert.equal(inputsHash(repo, inputs), changed, 'node_modules under an input is not an input');
fs.renameSync(path.join(repo, 'src/a/one.css'), path.join(repo, 'src/a/two.css'));
assert.notEqual(inputsHash(repo, inputs), changed, 'a file moved is a change: the path is hashed with the bytes');
assert.notEqual(inputsHash(repo, inputs, 'build --test'), inputsHash(repo, inputs, 'build'), 'a changed build command rebuilds');
assert.equal(inputsHash(repo, ['missing']), inputsHash(repo, []), 'an input that does not exist hashes as nothing');
const before = inputsHash(repo, ['.']);
fs.mkdirSync(path.join(repo, '.git'));
fs.writeFileSync(path.join(repo, '.git/HEAD'), 'ref: refs/heads/main');
assert.equal(inputsHash(repo, ['.']), before, 'the whole repo as an input leaves out its .git: a commit is not a change to the build');
fs.mkdirSync(path.join(repo, 'out'));
fs.writeFileSync(path.join(repo, 'out/.parity-hash'), 'last build');
assert.equal(inputsHash(repo, ['.'], '', [path.join(repo, 'out')]), before, 'the build\'s own folder inside an input is not an input: a build never changes the next one\'s key');
fs.rmSync(path.join(repo, 'out'), { recursive: true });
fs.mkdirSync(path.join(repo, 'web'));
fs.writeFileSync(path.join(repo, 'web/pnpm-lock.yaml'), 'x');
assert.deepEqual(lockfiles(repo, path.join(repo, 'web')).dirs, [path.join(repo, 'web')], 'a build folder with its own lockfile is installed there, not at the root');
fs.writeFileSync(path.join(repo, 'package-lock.json'), 'y');
assert.deepEqual(lockfiles(repo, path.join(repo, 'web')).dirs, [repo, path.join(repo, 'web')], 'with a lockfile at the root too, each is installed where it is');
assert.deepEqual(lockfiles(repo, repo).dirs, [repo], 'a build at the root installs once');
fs.rmSync(repo, { recursive: true, force: true });
assert.notEqual(scratch('site', '/a/site', 'build'), scratch('site', '/tmp/eval-x/site', 'build'), 'an eval copy and its original never share a build folder');
assert.equal(scratch('site', '/a/site', 'build'), scratch('site', '/a/site', 'build'));

// the window a variant is drawn in, which the parity run and the code reader share (report 32a5e39c)
{ const t = { kind: 'component', mapping: {} }, at = (name, w, P = {}, on = t) => windowFor(on, { name, w, h: 50 }, { breakpoints: { axis: 'Breakpoint', windows: { md: { atLeast: 1024 }, sm: { atMost: 402 }, own: {} } }, ...P }, 900);
  assert.deepEqual([at('Size=lg, Breakpoint=md', 216), at('Breakpoint=md', 1440)], [[1024, 900], [1440, 900]], 'atLeast: the frame\'s own width, never under the bound');
  assert.deepEqual([at('Breakpoint=sm', 800), at('Breakpoint=sm', 216.4)], [[402, 900], [216, 900]], 'atMost: the frame\'s own width, never over the bound');
  assert.deepEqual([at('Breakpoint=own', 640), at('Breakpoint=sm', 800, { window: [1280, 1400] })], [[640, 900], [402, 1400]], 'a value stated with no bound is its frame\'s width; the height is the project\'s window\'s, where it names one');
  assert.deepEqual([at('Breakpoint=xl', 800), at('Size=sm', 800), at('Breakpoint=sm', 800, { breakpoints: undefined }), at('Size=sm', 800, { window: [1280, 1400] })], [null, null, null, [1280, 1400]], 'no rule: the project\'s window, none where it names none');
  assert.deepEqual(at('Breakpoint=sm', 800, {}, { kind: 'component', mapping: { viewport: true } }), [800, 50], 'a mapping that needs the window takes the variant\'s box'); }

// what a live page must hold still is what is measured: the root, then the job's measured documents, deduped; with
// none given every layer the mapping and its variants name; a screen mapped with no layers is its root
{ const t = { mapping: { root: 'main', layers: { A: '.a', B: null } }, variants: new Map([['v', { layers: { C: '.c', D: '.a' } }]]) };
  assert.deepEqual(measuredOf(t), ['main', '.a', '.c'], 'the root, the mapping\'s layers and each variant\'s, deduped');
  assert.deepEqual(measuredOf(t, [{ status: 'measure', selector: '.x' }, { status: 'absent', selector: '.y' }, { status: 'measure', selector: 'main' }, { status: 'structural', selector: null }]), ['main', '.x'], 'given a job\'s documents, the root and what they measure');
  assert.deepEqual(measuredOf({ mapping: { root: '#screen' } }), ['#screen'], 'a screen mapped with no layers is its root'); }

// a compared library read from a build pinned on disk (host.dir): served as it is, never built; a folder that holds no
// built Storybook, or whose stamp is not the tag its project names, is refused by name
{ const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'parity-pinned-'));
  const project = { repo: dir, config: { project: 'x' }, where: { doc: path.join(dir, 'context.md') }, parity: { host: { kind: 'storybook', dir: '.', tag: 'v2' } }, storybookOut: dir };
  const opened = () => session(project, { app: false, browser: false, say: () => {} });
  await assert.rejects(opened(), /holds no built Storybook/, 'a folder with no index.json is refused');
  fs.writeFileSync(path.join(dir, 'index.json'), '{"v":5,"entries":{}}');
  await assert.rejects(opened(), /holds no built Storybook/, 'one with no iframe.html is refused too');
  fs.writeFileSync(path.join(dir, 'iframe.html'), '');
  await assert.rejects(opened(), /stamped with no tag/, 'a build with no stamp is refused');
  fs.writeFileSync(path.join(dir, '.parity-tag'), 'v1\n');
  await assert.rejects(opened(), /stamped "v1", not the tag v2/, 'a build stamped with another tag is refused');
  fs.writeFileSync(path.join(dir, '.parity-tag'), 'v2\n');
  const S = await opened();
  try {
    assert.deepEqual(await (await fetch(`${S.PAGE.base}/index.json`)).json(), { v: 5, entries: {} }, 'the pinned build is served from disk');
    assert.ok(!fs.existsSync(path.join(dir, '.parity-hash')), 'and never built: no build stamp written');
  } finally { S.close(); fs.rmSync(dir, { recursive: true, force: true }); } }


let ran = 33;
// a running app is reused only when this checkout serves it: another checkout's app on the same port is refused
{
  const here = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'parity-own-')));
  const elsewhere = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'parity-other-')));
  fs.mkdirSync(path.join(here, 'web'));
  assert.equal(foreignApp([], here), null, 'a folder not known is not a refusal');
  assert.equal(foreignApp(here, here), null, 'this checkout\'s own app is reused');
  assert.equal(foreignApp(path.join(here, 'web'), here), null, 'an app run from a folder inside the checkout is its own');
  assert.equal(foreignApp(elsewhere, here), elsewhere, 'another checkout\'s app is named');
  assert.equal(foreignApp(here + '-founders', here), here + '-founders', 'a sibling whose name starts with this one\'s is another checkout');
  assert.equal(foreignApp(path.dirname(here), path.join(here, 'web')), null, 'a monorepo\'s root serving the package is its own');
  assert.equal(foreignApp(path.parse(here).root, here), null, 'a proxy running from / (Docker\'s) is not taken for another checkout');
  const child = spawn(process.execPath, ['-e', "require('http').createServer((q,r)=>r.end('ok')).listen(0,'127.0.0.1',function(){console.log(this.address().port)})"], { cwd: elsewhere, stdio: ['ignore', 'pipe', 'ignore'] });
  let port;
  try {
    port = await Promise.race([new Promise((res) => child.stdout.once('data', (d) => res(String(d).trim()))), new Promise((_, rej) => setTimeout(() => rej(new Error('the test server never said its port')), 10000))]);
    const read = servedFrom(port, '127.0.0.1');
    if (!read.length) { console.log('servedFrom: lsof gave nothing here, did not run'); ran -= 3; }
    else {
      assert.deepEqual(read, [elsewhere], 'the listening server\'s folder is read from the port');
      assert.equal(foreignApp(read, here), elsewhere, 'so an app another folder serves is refused, as it was where a check measured a sibling checkout\'s app');
      assert.equal(foreignApp([elsewhere, here], here), null, 'of two listeners on one port, one of this checkout\'s is enough');
    }
  } finally { child.kill(); }
  await new Promise((res) => child.exitCode !== null ? res() : child.once('exit', res));
  assert.deepEqual(servedFrom(port), [], 'nothing listening reads as not known');
}
console.log(`test-session: ${ran} assertions passed`);

// sharedPages: a target's variants that ask the same page share it, in order; a driven page and a different ask do not
{
  const btn = { name: 'button', mapping: {} }, chip = { name: 'chip', mapping: {} }, form = { name: 'form', mapping: { page: { click: '.x' } } };
  const j = (t, args, pseudo) => ({ t, r: { args, pseudo } });
  const ask = (x) => ({ args: x.r.args, keepFocus: /focus/.test(x.r.pseudo || '') });
  const a = j(btn, { size: 's' }), b = j(btn, { size: 's' }, 'hover'), c = j(btn, { size: 'm' }), d = j(btn, { size: 's' }, 'focus-visible');
  const e = j(btn, { size: 's' }, 'active'), f = j(chip, { size: 's' }), g = j(form, {}), h = j(form, {}, 'hover');
  const groups = sharedPages([a, b, c, d, e, f, g, h], ask);
  assert.deepEqual(groups, [[a, b, e], [c], [d], [f], [g], [h]], 'same target and same ask share a page, in order; focus asks its own; another target never shares; a driven page is its own');
}
console.log('sharedPages: ok');

// readShares (report 7125609f): one page's accessibility reads, each its own section, split over tabs in runs of at
// least `least`, in order, every read in exactly one; a read asked twice (one target|variant) read once, the first
{
  const J = (k) => ({ k });
  const list = Array.from({ length: 10 }, (_, i) => J(`t|${i}`)), key = (x) => x.k;
  const flat = (sh) => sh.flat().map(key).join();
  const four = readShares(list, key, { tabs: 4, least: 2 }), few = readShares(list.slice(0, 3), key, { tabs: 8, least: 2 });
  assert.deepEqual(four.map((x) => x.length), [3, 3, 2, 2], 'ten reads over four tabs, the runs as even as can be');
  assert.equal(flat(four), list.map(key).join(), 'every read once, in order');
  assert.deepEqual(few.map((x) => x.length), [3], 'fewer reads than two runs of `least` stay on the one tab');
  assert.deepEqual(readShares([J('a'), J('b'), J('a')], key, { tabs: 1, least: 1 }).flat().map(key), ['a', 'b'], 'a read asked twice is read once');
  assert.deepEqual(readShares([], key, { tabs: 4, least: 2 }), [], 'nothing to read, no tab');
}
console.log('readShares: ok');

// one repo's story build started by several processes at once (eval.mjs --refresh's --jobs workers, each its own
// session, starting from no build): built once, by one of them, the rest waiting and reusing it; never one folder
// written by two builds, which failed them all and left a build of 5 files of 19 trusted as current (2026-12-04)
{
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'parity-race-'));
  fs.writeFileSync(path.join(repo, 'in.txt'), 'x');
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'parity-race-out-')), 'build');
  const count = path.join(repo, '..', path.basename(repo) + '-builds.log');
  // a slow build of 19 files, each written apart, that counts itself
  const builder = path.join(repo, '..', path.basename(repo) + '-build.cjs');
  fs.writeFileSync(builder, `const fs = require('fs'), path = require('path'); const out = process.argv[2]; fs.appendFileSync(${JSON.stringify(count)}, 'b\\n'); fs.mkdirSync(out, { recursive: true }); for (let i = 0; i < 19; i++) { fs.writeFileSync(path.join(out, 'f' + i), String(i)); Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 40); }`);
  const build = { run: `node ${JSON.stringify(builder)} {out}`, inputs: ['in.txt'] };
  const one = () => new Promise((done) => {
    const c = spawn(process.execPath, ['--input-type=module', '-e', `import { buildStories } from ${JSON.stringify(new URL('./session.mjs', import.meta.url).href)}; buildStories(${JSON.stringify(repo)}, ${JSON.stringify(build)}, ${JSON.stringify(out)}, () => {}, 'race');`], { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = ''; c.stderr.on('data', (d) => { err += d; }); c.on('exit', (code) => done({ code, err }));
  });
  const runs = await Promise.all([one(), one(), one(), one()]);
  assert.deepEqual(runs.map((r) => r.code), [0, 0, 0, 0], `every one of four builds at once ends well: ${runs.map((r) => r.err.split('\n').find((l) => /Error/.test(l))).filter(Boolean).join(' | ')}`);
  assert.equal(fs.readFileSync(count, 'utf8'), 'b\n', 'built once, the others waiting and reusing it');
  assert.equal(fs.readdirSync(out).filter((f) => /^f\d+$/.test(f)).length, 19, 'the build trusted is whole');
  assert.ok(fs.existsSync(path.join(out, '.parity-hash')), 'and stamped');
  assert.deepEqual(fs.readdirSync(path.dirname(out)).sort(), ['build'], 'nothing left beside it: no lock, no half-built folder');
  for (const f of [repo, path.dirname(out), count, builder]) fs.rmSync(f, { recursive: true, force: true });
  console.log('buildStories: four at once, built once: ok');
}
// (each run's own next and old folders, and the lock, are build output to the repo's walk, as the shared .next and .old were)
{
  const { walkRepo } = await import('../shared/walk.mjs');
  const r = fs.mkdtempSync(path.join(os.tmpdir(), 'parity-walk-'));
  for (const d of ['build.next-123', 'storybook-static.old-5', 'build.lock', 'build.next', 'src']) { fs.mkdirSync(path.join(r, d)); fs.writeFileSync(path.join(r, d, 'a.css'), ''); }
  assert.deepEqual(walkRepo(r, ['.css']).map((f) => path.relative(r, f)), [path.join('src', 'a.css')], 'a run\'s next, old and lock beside a build folder are not source');
  fs.rmSync(r, { recursive: true, force: true });
}
// the build lock, after review: a lock is let go only while it is still its own (a waiter that took over a dead one
// meanwhile keeps it); a wait is bounded, failing with a line naming the holder; a lock older than the bound is stale
// though its holder lives; a dead run's next and old folders are removed under the lock; the build itself is bounded
{
  const { holdBuild, buildStories, dropLock } = await import('./session.mjs');
  const { spawnSync } = await import('node:child_process');
  const deadPid = spawnSync(process.execPath, ['-e', '']).pid;
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'parity-lock-')), lock = path.join(d, 'build.lock');
  const free = holdBuild(lock);
  fs.writeFileSync(path.join(lock, 'pid'), String(deadPid + 1));
  free();
  assert.ok(fs.existsSync(lock), 'a lock another took over is not let go by its old holder');
  fs.rmSync(lock, { recursive: true, force: true });
  // (held by a live process, this one's parent: waited on, then refused by name)
  fs.mkdirSync(lock); fs.writeFileSync(path.join(lock, 'pid'), String(process.ppid));
  assert.throws(() => holdBuild(lock, () => {}, { wait: 300, stale: 60000 }), new RegExp(`waited .* for pid ${process.ppid} building into ${d.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/build`), 'a wait past its bound fails, naming the holder');
  const old = new Date(Date.now() - 120000); fs.utimesSync(lock, old, old);
  holdBuild(lock, () => {}, { wait: 300, stale: 60000 })();
  assert.ok(!fs.existsSync(lock), 'a lock older than the bound is stale though its holder lives: taken over, then let go');
  // (a lock with no pid file, older than the bound: taken over by its age, never a busy loop on the missing pid)
  fs.mkdirSync(lock); fs.writeFileSync(path.join(lock, 'note'), 'an older format'); const older = new Date(Date.now() - 120000); fs.utimesSync(lock, older, older);
  holdBuild(lock, () => {}, { wait: 2000, stale: 60000 })();
  assert.ok(!fs.existsSync(lock), 'a stale lock with no pid file is taken over by its age, then let go');
  // two takers of one dead lock at once: one holds it at a time
  fs.mkdirSync(lock); fs.writeFileSync(path.join(lock, 'pid'), String(deadPid));
  const spans = path.join(d, 'spans');
  const taker = () => new Promise((done) => { const c = spawn(process.execPath, ['--input-type=module', '-e', `import fs from 'node:fs'; import { holdBuild } from ${JSON.stringify(new URL('./session.mjs', import.meta.url).href)}; const f = holdBuild(${JSON.stringify(lock)}); const a = Date.now(); Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 300); fs.appendFileSync(${JSON.stringify(spans)}, a + ' ' + Date.now() + '\\n'); f();`], { stdio: 'ignore' }); c.on('exit', done); });
  await Promise.all([taker(), taker(), taker()]);
  const s = fs.readFileSync(spans, 'utf8').trim().split('\n').map((l) => l.split(' ').map(Number)).sort((x, y) => x[0] - y[0]);
  assert.ok(s.length === 3 && s.every((x, i) => i === 0 || x[0] >= s[i - 1][1]), `three takers of a dead lock hold it one at a time: ${JSON.stringify(s)}`);
  assert.ok(!fs.existsSync(lock), 'and the last lets it go');
  // a dead run's next and old folders beside the build: removed by the next build, under the lock
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'parity-left-')); fs.writeFileSync(path.join(repo, 'in.txt'), 'x');
  const out = path.join(d, 'build');
  for (const f of [`build.next-${deadPid}`, `build.old-${deadPid}`]) fs.mkdirSync(path.join(d, f));
  buildStories(repo, { run: `node -e "require('fs').mkdirSync(process.argv[1])" {out}`, inputs: ['in.txt'] }, out, () => {}, 'left');
  assert.deepEqual(fs.readdirSync(d).filter((f) => f.startsWith('build')).sort(), ['build'], 'a dead run\'s next and old folders are removed');
  // the build bounded: one that outruns it fails, saying so
  fs.writeFileSync(path.join(repo, 'in.txt'), 'y');
  assert.throws(() => buildStories(repo, { run: `node -e "setTimeout(() => {}, 5000)" {out}`, inputs: ['in.txt'] }, out, () => {}, 'left', { timeout: 300 }), /the build outran its 0\.3 s/, 'a build past its bound fails, said');
  for (const f of [d, repo]) fs.rmSync(f, { recursive: true, force: true });
  // a lock released while others queue for it: the release never fails on the next holder's lock (a release that emptied
  // the folder in place let a waiter's rename land on it, and the releaser then failed: a finished build ended 1)
  fs.mkdirSync(d, { recursive: true });
  // dropLock, each window: a lock whose holder is not the one expected (another took it between the check and the
  // removal) goes back whole; if its name was taken meanwhile theirs stays and the copy is removed; never a live one lost
  fs.mkdirSync(lock); fs.writeFileSync(path.join(lock, 'pid'), '4242');
  assert.equal(dropLock(lock, (pid) => pid === 1), false, 'a lock not the expected holder\'s is not dropped');
  assert.equal(fs.readFileSync(path.join(lock, 'pid'), 'utf8'), '4242', 'and goes back whole');
  assert.ok(!fs.existsSync(`${lock}.gone-${process.pid}`), 'with nothing left beside it');
  fs.mkdirSync(`${lock}.gone-${process.pid}`); fs.writeFileSync(path.join(`${lock}.gone-${process.pid}`, 'junk'), '');
  assert.equal(dropLock(lock, (pid) => pid === 4242), true, 'the expected holder\'s is dropped, a same-named leftover cleared first');
  assert.deepEqual(fs.readdirSync(d), [], 'leaving nothing');
  fs.mkdirSync(lock); fs.writeFileSync(path.join(lock, 'pid'), '4242');
  assert.equal(dropLock(lock, (pid, age) => { fs.mkdirSync(lock); fs.writeFileSync(path.join(lock, 'pid'), '777'); return false; }), false, 'a lock another took in the window...');
  assert.equal(fs.readFileSync(path.join(lock, 'pid'), 'utf8'), '777', '...stays theirs, ours removed');
  assert.deepEqual(fs.readdirSync(d), ['build.lock'], 'with no copy left');
  fs.rmSync(lock, { recursive: true, force: true });
  // a run's lock-side leftovers (.gone, .new) from a crash are cleared with the dead run's next and old
  {
    const r = fs.mkdtempSync(path.join(os.tmpdir(), 'parity-left-')); fs.writeFileSync(path.join(r, 'in.txt'), 'x');
    const o = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'parity-left-out-')), 'build');
    for (const n of ['build.lock.gone-' + deadPid, 'build.lock.new-' + deadPid, 'build.next-' + deadPid]) fs.mkdirSync(path.join(path.dirname(o), n));
    buildStories(r, { run: `node -e "require('fs').mkdirSync(process.argv[1],{recursive:true})" {out}`, inputs: ['in.txt'] }, o, () => {}, 'left');
    assert.deepEqual(fs.readdirSync(path.dirname(o)).sort(), ['build'], 'a dead run\'s .gone, .new and .next are removed');
    fs.rmSync(r, { recursive: true, force: true }); fs.rmSync(path.dirname(o), { recursive: true, force: true });
  }
  const hammer = () => new Promise((done) => { const c = spawn(process.execPath, ['--input-type=module', '-e', `import { holdBuild } from ${JSON.stringify(new URL('./session.mjs', import.meta.url).href)}; for (let i = 0; i < 100; i++) holdBuild(${JSON.stringify(lock)})();`], { stdio: ['ignore', 'ignore', 'pipe'] }); let err = ''; c.stderr.on('data', (x) => { err += x; }); c.on('exit', (code) => done({ code, err })); });
  const hs = await Promise.all(Array.from({ length: Math.max(4, os.cpus().length) }, hammer)); // one per core: the old release failed 30 of 30 of these on an idle machine
  assert.deepEqual(hs.map((h) => h.code), hs.map(() => 0), `a process per core taking and letting go one lock all end well: ${hs.map((h) => h.err.split('\n').find((l) => /Error/.test(l))).filter(Boolean).join(' | ')}`);
  fs.rmSync(d, { recursive: true, force: true });
  console.log('holdBuild: ok');
}
// a build folder inside a git checkout: its next, old and lock are staged in the git folder, so git lists nothing new
{
  const { buildStories, stageOf } = await import('./session.mjs');
  const { execFileSync } = await import('node:child_process');
  const r = fs.mkdtempSync(path.join(os.tmpdir(), 'parity-stage-'));
  execFileSync('git', ['init', '-q', r]); fs.writeFileSync(path.join(r, '.gitignore'), 'build\n'); fs.writeFileSync(path.join(r, 'in.txt'), 'x');
  const seen = path.join(os.tmpdir(), `parity-stage-seen-${process.pid}`);
  buildStories(r, { run: `node -e "require('fs').mkdirSync(process.argv[1]); require('fs').writeFileSync(process.argv[2], process.argv[1])" {out} ${seen}`, inputs: ['in.txt'] }, path.join(r, 'build'), () => {}, 'stage');
  const into = fs.readFileSync(seen, 'utf8'); fs.rmSync(seen, { force: true });
  assert.ok(into.startsWith(path.join(fs.realpathSync(r), '.git', 'parity-build')) || into.startsWith(path.join(r, '.git', 'parity-build')), `the build ran into the git folder's stage, not beside the build: ${into}`);
  assert.ok(fs.existsSync(path.join(r, 'build', '.parity-hash')), 'and was swapped into place');
  assert.deepEqual(execFileSync('git', ['-C', r, 'status', '--porcelain'], { encoding: 'utf8' }).trim().split('\n').sort(), ['?? .gitignore', '?? in.txt'], 'git lists nothing of the build\'s own');
  assert.equal(stageOf(path.join(os.tmpdir(), 'no-repo-here', 'build')), path.join(os.tmpdir(), 'no-repo-here'), 'outside a checkout: beside the build');
  // a worktree shares the git folder: its build of a same-named folder takes a lock of its own, so neither waits on the other
  execFileSync('git', ['-C', r, 'add', '.gitignore', 'in.txt']); execFileSync('git', ['-C', r, '-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-qm', 'x']);
  const w = path.join(os.tmpdir(), `parity-stage-wt-${process.pid}`); execFileSync('git', ['-C', r, 'worktree', 'add', '-q', w]);
  // (the main checkout's build held under the name a basename key would give both: the worktree must not wait on it)
  const shared = path.join(stageOf(path.join(r, 'build')), 'build.lock'); fs.mkdirSync(shared, { recursive: true }); fs.writeFileSync(path.join(shared, 'pid'), String(process.ppid));
  const t0 = Date.now();
  buildStories(w, { run: `node -e "require('fs').mkdirSync(process.argv[1])" {out}`, inputs: ['in.txt'] }, path.join(w, 'build'), () => {}, 'stage-wt', { timeout: 20000 });
  assert.ok(Date.now() - t0 < 15000, 'the worktree did not wait on the main checkout\'s lock');
  fs.rmSync(shared, { recursive: true, force: true });
  assert.ok(fs.existsSync(path.join(w, 'build', '.parity-hash')), 'the worktree\'s build ran though both are named build');
  const pid = (await import('node:child_process')).spawnSync(process.execPath, ['-e', '']).pid;
  const dead = path.join(r, 'build.lock'); fs.mkdirSync(dead); fs.writeFileSync(path.join(dead, 'pid'), String(pid));
  fs.writeFileSync(path.join(r, 'in.txt'), 'y');
  buildStories(r, { run: `node -e "require('fs').mkdirSync(process.argv[1])" {out}`, inputs: ['in.txt'] }, path.join(r, 'build'), () => {}, 'stage');
  assert.ok(!fs.existsSync(dead), 'an old lock left beside the build by a dead run is removed');
  execFileSync('git', ['-C', r, 'worktree', 'remove', '--force', w]);
  fs.rmSync(r, { recursive: true, force: true });
  console.log('buildStories: staged in the git folder: ok');
}
// (2026-12-24, a review: a page driven into a pointer's focus was given keyboard focus with it, so a component that draws
// the two apart was measured with the ring its design holds back) what each target forces, read from the calls the tab takes
{
  const forced = async (state) => {
    const sent = [], list = (id) => ({ result: id === 'pair' ? [{ name: '0', value: { objectId: 'hit' } }, { name: '1', value: { objectId: 'above' } }] : id === 'hit' ? [{ name: '0', value: { objectId: 'el' } }] : [] });
    const tab = { send: async (method, p) => {
      if (method === 'CSS.forcePseudoState' && p.forcedPseudoClasses.length) sent.push(p.forcedPseudoClasses.join('+'));
      return method === 'Runtime.evaluate' ? { result: { objectId: 'pair' } } : method === 'Runtime.getProperties' ? list(p.objectId) : method === 'DOM.requestNode' ? { nodeId: 1 } : method === 'DOM.describeNode' ? { node: { backendNodeId: 1 } } : {};
    } };
    await drivePage(tab, { mapping: {} }, { ...state, on: 'button' });
    return sent.join();
  };
  assert.deepEqual([await forced({ pseudo: 'focus', plain: true }), await forced({ pseudo: 'focus' }), await forced({ pseudo: 'hover' })], ['focus', 'focus+focus-visible', 'hover'], 'drivePage: a pointer\'s focus is forced by itself');
  console.log('drivePage: a pointer\'s focus is forced by itself: ok');
}
