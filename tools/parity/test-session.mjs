#!/usr/bin/env node
// session.mjs: the story build's cache key is a content hash of its inputs —
// a changed byte rebuilds, a touched file does not. Run by bin/check.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { inputsHash, scratch, lockfiles, measuredOf, session } from './session.mjs';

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
  await assert.rejects(opened(), /stamped with no tag/, 'a build with no stamp is refused');
  fs.writeFileSync(path.join(dir, '.parity-tag'), 'v1\n');
  await assert.rejects(opened(), /stamped "v1", not the tag v2/, 'a build stamped with another tag is refused');
  fs.writeFileSync(path.join(dir, '.parity-tag'), 'v2\n');
  const S = await opened();
  try {
    assert.deepEqual(await (await fetch(`${S.PAGE.base}/index.json`)).json(), { v: 5, entries: {} }, 'the pinned build is served from disk');
    assert.ok(!fs.existsSync(path.join(dir, '.parity-hash')), 'and never built: no build stamp written');
  } finally { S.close(); fs.rmSync(dir, { recursive: true, force: true }); } }

console.log('test-session: 22 assertions passed');
