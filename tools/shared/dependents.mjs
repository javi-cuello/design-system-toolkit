/*
 * The files that read a changed file, by how many steps away they are: for bin/land, which runs their suites before a
 * branch queues (report 96bd66ee: a file inlined into a plugin's code was changed, and its plugin's suite went red
 * under the lock, half an hour later).
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const CODE = /\.(?:m?js|cjs)$/;
const MAX = 2e6; // (a file past 2 MB is a bundle: what it holds is generated, and its source is what names files)

/* → Map of each repo file that reads one of `files`, straight or through others, to its distance (1: names it itself).
   A file reads another where a quoted path in its code names it: an import, a require, a script a test spawns, a source
   a sync.mjs inlines. Quoted arguments side by side are one path (`join(HERE, '..', 'scripts', 'x.mjs')`), up to one
   with an extension. It is resolved from the file's folder, then from the repo's root; else to the single repo file
   ending in it, a data file only with a folder named (a bare `figma.json` is any project's). A path built from parts
   that name no file is not seen. A changed file the checkout no longer holds (the old path of a move) is looked for
   too. `dir` a checkout; none where git cannot list it. */
export function dependents(dir, files) {
  const ls = spawnSync('git', ['-C', dir, 'ls-files', '-z'], { encoding: 'utf8', maxBuffer: 1 << 27 });
  if (ls.status !== 0) return new Map();
  const held = new Set(ls.stdout.split('\0').filter(Boolean)), all = new Set([...held, ...files]), called = new Map(), readBy = new Map();
  for (const f of all) { const b = path.posix.basename(f); if (!called.has(b)) called.set(b, []); called.get(b).push(f); }
  const exact = (f, p) => [path.posix.join(path.posix.dirname(f), p), path.posix.normalize(p).replace(/^\//, '')].find((x) => all.has(x));
  // (a file still there before one that is gone, so a move to another folder leaves its reader's path one meaning)
  const ending = (p) => { const tail = '/' + p.replace(/^(?:\.{0,2}\/)+/, ''), hits = (called.get(path.posix.basename(p)) || []).filter((x) => ('/' + x).endsWith(tail)); for (const some of [hits.filter((x) => held.has(x)), hits]) if (some.length === 1) return some[0]; };
  const read = (by, f) => { if (f && f !== by) { if (!readBy.has(f)) readBy.set(f, new Set()); readBy.get(f).add(by); } };
  for (const f of held) {
    if (!CODE.test(f)) continue;
    let src;
    try { if (fs.statSync(path.join(dir, f)).size > MAX) continue; src = fs.readFileSync(path.join(dir, f), 'utf8'); } catch { continue; }
    for (const [run] of src.matchAll(/(['"`])[\w.@/-]+\1(?:\s*,\s*(['"`])[\w.@/-]+\2)*/g)) {
      let parts = [];
      for (const [, , part] of run.matchAll(/(['"`])([\w.@/-]+)\1/g)) {
        parts.push(part);
        const whole = parts.join('/'), named = /\.\w+$/.test(part);
        // (an argument before the path is not part of it: `run('node', 'x.mjs')`)
        const to = parts.map((_, k) => exact(f, parts.slice(k).join('/'))).find(Boolean) || (named && (CODE.test(part) || /\w\//.test(whole)) && ending(whole));
        read(f, to);
        if (to || named) parts = [];
      }
    }
  }
  const far = new Map(files.map((f) => [f, 0])), queue = [...files];
  for (const f of queue) for (const by of readBy.get(f) || []) if (!far.has(by)) { far.set(by, far.get(f) + 1); queue.push(by); }
  for (const f of files) far.delete(f);
  return far;
}
