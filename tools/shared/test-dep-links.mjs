#!/usr/bin/env node
// dep-links.mjs: a main checkout's package link that dangles or points into a worktree is named, with its reinstall.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as links from './dep-links.mjs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const { strayLinks } = links;

const main = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'dep-links-')));
try {
const nm = path.join(main, 'tools', 'tokens', 'node_modules');
fs.mkdirSync(path.join(nm, '.pnpm', 'ok@1', 'node_modules', 'ok'), { recursive: true });
fs.symlinkSync('.pnpm/ok@1/node_modules/ok', path.join(nm, 'ok'));
const wt = path.join(main, '.claude', 'worktrees', 'deps', 'tools', 'tokens', 'node_modules', '.pnpm', 'sd@5', 'node_modules', 'sd');
fs.mkdirSync(wt, { recursive: true });
fs.symlinkSync(path.relative(nm, wt), path.join(nm, 'sd'));
fs.mkdirSync(path.join(nm, '@scope'));
fs.symlinkSync('../.claude/gone', path.join(nm, '@scope', 'pkg'));
fs.symlinkSync('../gone', path.join(nm, '.ignored_x'));
let got = strayLinks(main).map((b) => `${b.dir} ${b.name} ${b.why}`).sort();
assert.deepEqual(got, ['tools/tokens @scope/pkg dangles', 'tools/tokens sd points into a worktree'], 'a link into a worktree and a dangling scoped one are named; the store\'s own link and pnpm\'s dot-names are not');
// a store link (.pnpm/<pkg>/node_modules/<dep>) into a worktree, and a link reached through a store folder that is itself a link
const store = path.join(nm, '.pnpm', 'ok@1', 'node_modules');
fs.symlinkSync(path.relative(store, wt), path.join(store, 'dep'));
got = strayLinks(main).map((b) => `${b.name} ${b.why}`).sort();
assert.ok(got.includes(path.join('.pnpm', 'ok@1', 'node_modules', 'dep') + ' points into a worktree'), 'a link inside the store that points into a worktree is named too');
fs.rmSync(path.join(store, 'dep'));
const other = path.join(main, 'tools', 'other', 'node_modules');
fs.mkdirSync(other, { recursive: true });
fs.symlinkSync(path.join(main, '.claude', 'worktrees', 'deps', 'tools', 'tokens', 'node_modules', '.pnpm'), path.join(other, '.pnpm'));
fs.symlinkSync('.pnpm/sd@5/node_modules/sd', path.join(other, 'sd'));
got = strayLinks(main).map((b) => `${b.dir} ${b.name} ${b.why}`);
assert.ok(got.includes('tools/other sd points into a worktree'), 'a link whose store folder is itself a link into a worktree is followed to where it lands');
fs.rmSync(path.join(main, 'tools', 'other'), { recursive: true });
fs.rmSync(path.join(main, '.claude'), { recursive: true });
got = strayLinks(main).map((b) => `${b.name} ${b.why}`).sort();
assert.deepEqual(got, ['@scope/pkg dangles', 'sd dangles'], 'once the worktree is removed its links dangle, as they did on the main checkout');
const hoisted = path.join(nm, '.pnpm', 'node_modules');
fs.mkdirSync(hoisted, { recursive: true });
fs.symlinkSync('../gone/x', path.join(hoisted, 'x'));
assert.ok(strayLinks(main).some((b) => b.name === path.join('.pnpm', 'node_modules', 'x') && b.why === 'dangles'), 'pnpm\'s hoisted links under .pnpm/node_modules are read as links');
// guardLinked, pnpm's updateConfig hook: what writes through a link is refused, what does not goes through
const pkg = (name) => { const d = path.join(main, 'tools', name); fs.mkdirSync(d, { recursive: true }); return d; };
const linked = pkg('linked'), target = pkg('target'), own = pkg('own');
fs.mkdirSync(path.join(target, 'node_modules')); fs.symlinkSync('../target/node_modules', path.join(linked, 'node_modules'));
fs.mkdirSync(path.join(own, 'node_modules'));
const lets = (dir, cmd) => { try { return links.guardLinked?.({ dir }, () => cmd); } catch (e) { assert.match(e.message, /^refused: .*--lockfile-only/); return null; } };
for (const c of ['install', 'i --ignore-scripts', 'it', 'pipeline x', 'up hono', 'add hono', 'rm hono', 'un hono', 'rb', 'dedupe', '-r update', 'recursive install', '-C run link ../y', '--reporter list install', 'install run']) {
  assert.equal(lets(linked, `pnpm ${c}`), null, `a command that writes through the link is refused: pnpm ${c}`);
  assert.ok(lets(own, `pnpm ${c}`) && lets(pkg('fresh'), `pnpm ${c}`), `a folder of its own, or none yet, is let through: pnpm ${c}`);
}
assert.equal(lets(linked, ''), null, 'a command that cannot be read is refused');
assert.ok(lets(linked, 'node /x/pnpm.cjs run install') && !lets(linked, 'node /x/pnpm.cjs install'), 'pnpm run by node is read the same way');
for (const name of ['pnpm', 'pn', '/cache/pnpm-native', 'node /x/pnpm.mjs']) assert.ok(lets(linked, `${name} add hono --lockfile-only`) && !lets(linked, `${name} add hono`), `under each name pnpm runs by, the lockfile alone may change and an add is refused: ${name}`);
for (const c of ['add hono --lockfile-only', 'list', 'run build', 'run update', '-C x ls', 'exec tsc', 'ci', '--version']) assert.equal(lets(linked, `pnpm ${c}`)?.verifyDepsBeforeRun, false, `what writes nothing there goes through, with no install before a script: pnpm ${c}`);
// each package folder CI installs names the hook, and its lockfile keeps the hook file's own checksum (a frozen install refuses another)
const root = fileURLToPath(new URL('../..', import.meta.url));
const folders = [...fs.readFileSync(path.join(root, '.github/workflows/check.yml'), 'utf8').matchAll(/\(cd (\S+) && pnpm install --frozen-lockfile\)/g)].map((m) => m[1]);
const hook = path.join(root, 'tools/shared/pnpmfile.cjs');
const sum = fs.existsSync(hook) && createHash('sha256').update(fs.readFileSync(hook)).digest('base64');
assert.ok(folders.length > 0, 'the folders CI installs are read from its workflow');
for (const f of folders) {
  const text = (n) => { try { return fs.readFileSync(path.join(root, f, n), 'utf8'); } catch { return ''; } };
  const named = text('pnpm-workspace.yaml').match(/^pnpmfile: (\S+)$/m)?.[1];
  assert.equal(named && path.resolve(root, f, named), hook, `every package folder CI installs names the guard: ${f}`);
  assert.equal(text('pnpm-lock.yaml').match(/^pnpmfileChecksum: sha256-(\S+)$/m)?.[1], sum, `its lockfile keeps the guard file's checksum: ${f}`);
}
// the real pnpm, offline: pnpm add in a linked folder
if (spawnSync('pnpm', ['--version'], { cwd: main }).status !== 0) console.log('skip: no pnpm here, so its own run of the guard is not tried');
else {
  fs.mkdirSync(path.join(main, 'tools/shared'));
  for (const f of ['pnpmfile.cjs', 'dep-links.mjs']) fs.copyFileSync(path.join(root, 'tools/shared', f), path.join(main, 'tools/shared', f));
  fs.writeFileSync(path.join(pkg('dep'), 'package.json'), '{"name":"dep","version":"1.0.0"}');
  fs.writeFileSync(path.join(linked, 'package.json'), '{"name":"linked","private":true}');
  fs.writeFileSync(path.join(linked, 'pnpm-workspace.yaml'), 'pnpmfile: ../shared/pnpmfile.cjs\n');
  const add = (...a) => spawnSync('pnpm', ['add', '../dep', '--offline', ...a], { cwd: linked, encoding: 'utf8' });
  const no = add();
  assert.ok(no.status !== 0 && /refused/.test(no.stdout + no.stderr) && fs.readdirSync(path.join(target, 'node_modules')).length === 0, `pnpm add in a linked folder is refused before it writes: ${no.stdout}${no.stderr}`);
  const lock = add('--lockfile-only');
  assert.ok(lock.status === 0 && fs.existsSync(path.join(linked, 'pnpm-lock.yaml')) && fs.readdirSync(path.join(target, 'node_modules')).length === 0, `pnpm add --lockfile-only there changes the lockfile alone: ${lock.stdout}${lock.stderr}`);
}
} finally { fs.rmSync(main, { recursive: true, force: true }); }
console.log('test-dep-links: passed');
