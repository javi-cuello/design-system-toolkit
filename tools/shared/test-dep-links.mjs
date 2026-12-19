#!/usr/bin/env node
// dep-links.mjs: a main checkout's package link that dangles or points into a worktree is named, with its reinstall.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { strayLinks, linkedInstall } from './dep-links.mjs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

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
// --refuse-linked, each package's preinstall: refused where node_modules is a link, let through where it is a folder or absent
const cli = fileURLToPath(new URL('./dep-links.mjs', import.meta.url));
const pkg = (name) => { const d = path.join(main, 'pkg', name); fs.mkdirSync(d, { recursive: true }); return d; };
const run = (d) => spawnSync(process.execPath, [cli, '--refuse-linked'], { cwd: d, encoding: 'utf8' });
const linked = pkg('linked'), target = pkg('target');
fs.symlinkSync(target, path.join(linked, 'node_modules'));
let r = run(linked);
assert.ok(r.status === 1 && /refused/.test(r.stderr) && linkedInstall(linked), 'an install where node_modules links to the main checkout\'s is refused, saying why');
const own = pkg('own'); fs.mkdirSync(path.join(own, 'node_modules'));
assert.ok(run(own).status === 0 && run(pkg('fresh')).status === 0, 'a folder of its own, or none yet (a fresh clone), installs');
for (const f of ['docs-site', 'system-mcp', 'tokens']) assert.equal(JSON.parse(fs.readFileSync(fileURLToPath(new URL(`../${f}/package.json`, import.meta.url)), 'utf8')).scripts?.preinstall, 'node ../shared/dep-links.mjs --refuse-linked', `${f}'s package.json runs the guard before an install`);
} finally { fs.rmSync(main, { recursive: true, force: true }); }
console.log('test-dep-links: 8 assertions passed');
