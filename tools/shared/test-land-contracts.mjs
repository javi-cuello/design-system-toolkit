#!/usr/bin/env node
// bin/land and a derive change, end to end with the real snapshot/check-specs.cjs and component-contract/write.cjs: a
// scratch toolkit (this tree's tools and standards, a bin/check that runs the stored-specs step as bin/check's s_specs
// does) and a fixture project with its own repo and remote. The branch moves derive.cjs; its land's check is green with
// the project's contracts as main's derive made them, and after the push the project's contracts are re-derived and
// committed alone (2026-12-01: projects re-derived by hand and pushed ahead of their land turned every other land red).
// test-land.mjs case (v) walks each refusal with stand-ins; this one proves the real scripts' command lines meet.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), TOP = path.join(HERE, '..', '..');
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-land-contracts-')));
process.env.TOOLKIT_LOCK_DIR = path.join(tmp, 'lock');
process.env.TOOLKIT_LOCK_SLOTS = '1';
process.env.TOOLKIT_CHECK_SPECS_CACHE = path.join(tmp, 'cache');
process.env.TOOLKIT_PROJECTS_ROOT = path.join(tmp, 'projects');
delete process.env.TOOLKIT_LOCK_HELD; delete process.env.TOOLKIT_CHECK_FRESH;
process.env.GIT_AUTHOR_NAME = process.env.GIT_COMMITTER_NAME = 't';
process.env.GIT_AUTHOR_EMAIL = process.env.GIT_COMMITTER_EMAIL = 't@t';
const { land } = await import('./land.mjs');
const git = (dir, ...a) => execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const quiet = async (f) => { const log = console.log; const out = []; console.log = (l) => out.push(l); try { return { code: await f(), out: out.join('\n') }; } finally { console.log = log; } };
try {
  // the scratch toolkit: this tree's tools and standards, and a check that is the stored-specs step alone
  const remote = path.join(tmp, 'toolkit.git'), main = path.join(tmp, 'toolkit');
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', remote]);
  execFileSync('git', ['clone', '-q', remote, main], { stdio: 'ignore' });
  for (const d of ['tools', 'standards']) fs.cpSync(path.join(TOP, d), path.join(main, d), { recursive: true, filter: (s) => !/[\\/](node_modules|\.git)$/.test(s) });
  fs.mkdirSync(path.join(main, 'bin'));
  fs.writeFileSync(path.join(main, 'bin', 'check'), `#!/bin/sh
cd "$(dirname "$0")/.."
case " $* " in *" --quick "*) echo "green (quick)"; exit 0;; esac
BASE=$(git merge-base HEAD origin/main)
node tools/snapshot/projects.cjs homes | while IFS="$(printf '\\t')" read -r label home; do
  node tools/snapshot/check-specs.cjs "$home/snapshot/components" --against "$BASE" --label "$label" || exit 1
done || { echo "== 1 FAILED (stored specs)"; exit 1; }
echo green
`, { mode: 0o755 });
  fs.writeFileSync(path.join(main, '.gitignore'), '.claude/\n');
  git(main, 'add', '.'); git(main, 'commit', '-qm', 'base'); git(main, 'push', '-q', 'origin', 'main');

  // the fixture project, registered by its context document, its contracts written by main's derive
  const req = createRequire(path.join(main, 'tools', 'snapshot', 'x.cjs'));
  const made = req('./projects.cjs').create('px', { library: 'AbCdEfGhIjKl0123' });
  assert.ok(!made.error, made.error);
  const repo = path.join(tmp, 'projects', 'px'), origin = path.join(tmp, 'px.git'), comps = path.join(made.home, 'snapshot', 'components');
  const { compact } = req('./spec.cjs');
  const node = (name, type, props = {}, children) => ({ name, type, ...props, ...(children ? { children } : {}) });
  const button = { name: 'Button', type: 'COMPONENT_SET', componentPropertyDefinitions: { Size: { type: 'VARIANT', defaultValue: 'md', variantOptions: ['md', 'lg'] } },
    variants: ['md', 'lg'].map((s, i) => node(`Size=${s}`, 'COMPONENT', { layoutMode: 'HORIZONTAL', paddingLeft: 12 + 4 * i, paddingRight: 12 + 4 * i }, [node('Label', 'TEXT', { characters: 'Label' })])) };
  fs.mkdirSync(path.join(comps, 'button'), { recursive: true });
  fs.writeFileSync(path.join(comps, 'button', 'figma.json'), JSON.stringify(compact(button), null, 2));
  execFileSync(process.execPath, [path.join(main, 'tools', 'component-contract', 'write.cjs'), comps], { stdio: 'ignore' });
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', origin]);
  git(repo, 'init', '-q', '-b', 'main'); git(repo, 'remote', 'add', 'origin', origin);
  git(repo, 'add', '.'); git(repo, 'commit', '-qm', 'start'); git(repo, 'push', '-q', '-u', 'origin', 'main');

  // the branch: derive gives every contract a field it did not have
  const wt = path.join(main, '.claude', 'worktrees', 'moved');
  git(main, 'worktree', 'add', '-q', '-b', 'worktree-moved', wt, 'origin/main');
  fs.appendFileSync(path.join(wt, 'tools', 'component-contract', 'derive.cjs'), '\n{ const d0 = module.exports.derive; module.exports.derive = (...a) => ({ ...d0(...a), movedByTheChange: true }); }\n');
  git(wt, 'commit', '-qam', 'derive: a field every contract carries');
  const r = await quiet(() => land(wt));
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /landed worktree-moved/, r.out);
  assert.equal(git(origin, 'log', '-1', '--format=%s', 'main'), 'Contracts re-derived after derive: a field every contract carries', r.out);
  assert.match(git(origin, 'log', '-1', '--format=%b', 'main'), /^Toolkit: tools\/component-contract\/derive\.cjs$/m);
  assert.deepEqual(git(origin, 'show', '--name-only', '--format=', 'main').split('\n'), ['figma-design-system/snapshot/components/button/contract.json']);
  assert.equal(JSON.parse(git(origin, 'show', 'main:figma-design-system/snapshot/components/button/contract.json')).movedByTheChange, true);
  assert.match(r.out, /px: button re-derived, committed and pushed/, r.out);
  // and the check on main now holds the project's contracts to main's derive: green with nothing to re-derive
  const after = execFileSync(process.execPath, [path.join(main, 'tools', 'snapshot', 'check-specs.cjs'), comps, '--against', git(remote, 'rev-parse', 'main'), '--json'], { encoding: 'utf8', cwd: main });
  const at = JSON.parse(after)[comps];
  assert.ok(at.bad.length === 0 && at.rederive.length === 0, after);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log('test-land-contracts: passed');
