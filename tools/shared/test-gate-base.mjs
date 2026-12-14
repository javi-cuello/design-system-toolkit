#!/usr/bin/env node
// tools/shared/gate-base.mjs: whether a branch began before a gate landed, so the gate warns on it instead of refusing.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { predates } from './gate-base.mjs';

const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-base-'));
const g = (...a) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' }).trim();
let n = 0;
const ok = (name, cond) => { n++; assert.ok(cond, name); console.log('ok', name); };
try {
  g('init', '-q');
  fs.writeFileSync(path.join(repo, 'a'), '1'); g('add', 'a'); g('commit', '-q', '-m', 'old main');
  ok('no origin/main to read: never warn-only, the gate refuses', predates(repo, 'tools/x/gate.mjs') === false);
  g('update-ref', 'refs/remotes/origin/main', 'HEAD');
  g('checkout', '-q', '-b', 'old-branch'); fs.writeFileSync(path.join(repo, 'b'), '1'); g('add', 'b'); g('commit', '-q', '-m', 'work');
  ok('a branch whose base lacks the gate predates it', predates(repo, 'tools/x/gate.mjs') === true);
  g('checkout', '-q', '-'); g('checkout', '-q', 'refs/remotes/origin/main');
  fs.mkdirSync(path.join(repo, 'tools/x'), { recursive: true }); fs.writeFileSync(path.join(repo, 'tools/x/gate.mjs'), '');
  g('add', 'tools'); g('commit', '-q', '-m', 'the gate lands'); g('update-ref', 'refs/remotes/origin/main', 'HEAD');
  g('checkout', '-q', '-b', 'new-branch'); fs.writeFileSync(path.join(repo, 'c'), '1'); g('add', 'c'); g('commit', '-q', '-m', 'work');
  ok('a branch begun after it landed does not', predates(repo, 'tools/x/gate.mjs') === false);
  ok('…and the old branch still does, judged by its own tip', predates(repo, 'tools/x/gate.mjs', 'old-branch') === true);
} finally { fs.rmSync(repo, { recursive: true, force: true }); }
console.log(`${n}/${n} passed`);
