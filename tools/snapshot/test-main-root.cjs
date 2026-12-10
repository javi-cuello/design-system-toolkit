#!/usr/bin/env node
// The default projects root is the main checkout's parent from any linked worktree, wherever git made it
// (projects.cjs mainOf). The review of 2026-12-09 found bin/review's tree, under the temp folder, reading the temp
// folder's parent as the root: no project, and the running dashboards' check red on every changed tree.
// Run: node tools/snapshot/test-main-root.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { mainOf, MAIN } = require('./projects.cjs');

const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'main-root-')));
try {
  const main = path.join(tmp, 'projects', 'toolkit');
  fs.mkdirSync(main, { recursive: true });
  const git = (...a) => execFileSync('git', ['-C', main, ...a], { stdio: 'ignore' });
  git('init', '-q'); git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'x');
  // a worktree outside the checkout, as bin/review makes it, and one under .claude/worktrees, as bin/worktree does
  const away = path.join(tmp, 'elsewhere', 'review-tree');
  const inside = path.join(main, '.claude', 'worktrees', 'piece');
  git('worktree', 'add', '-q', '--detach', away);
  git('worktree', 'add', '-q', '--detach', inside);
  assert.equal(fs.realpathSync(mainOf(away)), main, 'a worktree under another folder reads the main checkout');
  assert.equal(fs.realpathSync(mainOf(inside)), main, 'a worktree under .claude/worktrees reads the main checkout');
  assert.equal(mainOf(main), main, 'the main checkout reads itself');
  assert.equal(mainOf(path.join(tmp, 'projects')), path.join(tmp, 'projects'), 'a folder with no .git reads itself');
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
// and this checkout's own reading is never a linked worktree's folder
assert.ok(!fs.existsSync(path.join(MAIN, '.git')) || !/^gitdir:.*[\\/]\.git[\\/]worktrees[\\/]/m.test(fs.statSync(path.join(MAIN, '.git')).isFile() ? fs.readFileSync(path.join(MAIN, '.git'), 'utf8') : ''), `MAIN ${MAIN} is a linked worktree`);
console.log('ok the projects root is the main checkout\'s parent from a worktree anywhere');
