// tools/project-check/stand-in-toolkit.mjs: a stand-in toolkit for the tests only (test-pin.mjs, test-upgrade-notices.mjs):
// a repo and its bare origin in a temp folder, the real toolkit's files it names, and those they import, copied in at the same paths, and
// bin/land's green tags pushed to origin as land.mjs pushes them (names that sort by time).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { importClosure } from '../shared/import-closure.mjs';

export const git = (dir, ...a) => execFileSync('git', ['-C', dir, '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

/* { origin, tk, put, commit, green }: put(rel, text) writes a file in the stand-in; commit(msg) commits everything and
   pushes it, returning its commit; green(sha, tag?) pushes a green tag on it, the next of green/20261201T0000NNZ unless
   one is named, returning the tag. */
export function standInToolkit(tmp, real, files = []) {
  const origin = path.join(tmp, 'origin.git'), tk = path.join(tmp, 'toolkit');
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', origin]);
  execFileSync('git', ['clone', '-q', origin, tk], { stdio: 'ignore' });
  const put = (rel, text) => { fs.mkdirSync(path.dirname(path.join(tk, rel)), { recursive: true }); fs.writeFileSync(path.join(tk, rel), text); };
  // with every file they import, read from the code: a list typed by the test misses the next import (2026-12-23)
  const gone = files.filter((f) => !fs.existsSync(path.join(real, f)));
  if (gone.length) throw new Error(`the stand-in toolkit names no file at ${gone.join(', ')}`);
  for (const f of importClosure(files.map((f) => path.join(real, f)))) put(path.relative(real, f), fs.readFileSync(f, 'utf8'));
  const commit = (msg) => { git(tk, 'add', '-A'); git(tk, 'commit', '-qm', msg); git(tk, 'push', '-q', 'origin', 'HEAD:main'); return git(tk, 'rev-parse', 'HEAD'); };
  let gn = 0;
  const green = (sha, tag = `green/20261201T0000${String(gn++).padStart(2, '0')}Z`) => { git(tk, 'push', '-q', 'origin', `${sha}:refs/tags/${tag}`); return tag; };
  return { origin, tk, put, commit, green };
}
