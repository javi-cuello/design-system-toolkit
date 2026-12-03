#!/usr/bin/env node
// dep-links.mjs: a main checkout's package link that dangles or points into a worktree is named, with its reinstall.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { strayLinks } from './dep-links.mjs';

const main = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'dep-links-')));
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
fs.rmSync(path.join(main, '.claude'), { recursive: true });
got = strayLinks(main).map((b) => `${b.name} ${b.why}`).sort();
assert.deepEqual(got, ['@scope/pkg dangles', 'sd dangles'], 'once the worktree is removed its links dangle, as they did on the main checkout');
fs.rmSync(main, { recursive: true, force: true });
console.log('test-dep-links: 2 assertions passed');
