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
   a sync.mjs inlines. The path is resolved from the file's folder, then from the repo's root; else, where a single
   repo file has that name, to it (`path.join(HERE, 'x.mjs')` of a folder above). A path built from parts that name no
   file is not seen. `dir` a checkout; none where git cannot list it. */
export function dependents(dir, files) {
  const ls = spawnSync('git', ['-C', dir, 'ls-files', '-z'], { encoding: 'utf8', maxBuffer: 1 << 27 });
  if (ls.status !== 0) return new Map();
  const all = new Set(ls.stdout.split('\0').filter(Boolean)), named = new Map(), readBy = new Map();
  for (const f of all) { const b = path.posix.basename(f); named.set(b, named.has(b) ? null : f); }
  for (const f of all) {
    if (!CODE.test(f)) continue;
    let src;
    try { if (fs.statSync(path.join(dir, f)).size > MAX) continue; src = fs.readFileSync(path.join(dir, f), 'utf8'); } catch { continue; }
    for (const [, , p] of src.matchAll(/(['"`])((?:\.{0,2}\/)?[\w.@-]+(?:\/[\w.@-]+)*\.\w+)\1/g)) {
      const to = [path.posix.join(path.posix.dirname(f), p), path.posix.normalize(p).replace(/^\//, '')].find((x) => all.has(x)) || named.get(path.posix.basename(p));
      if (to && to !== f) { if (!readBy.has(to)) readBy.set(to, new Set()); readBy.get(to).add(f); }
    }
  }
  const far = new Map(files.map((f) => [f, 0])), queue = [...files];
  for (const f of queue) for (const by of readBy.get(f) || []) if (!far.has(by)) { far.set(by, far.get(f) + 1); queue.push(by); }
  for (const f of files) far.delete(f);
  return far;
}
