/*
 * A test's own git repo in a temp folder: `put(file, text)` writes a file under it, its folders made, and `git(...args)`
 * runs git there as a made-up person and gives what it said, trimmed. `count(tool, ...args)` adds every file, then runs a
 * counter (count.mjs) on it and gives the run. The folder is the caller's to make and to remove.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

export const scratchRepo = (root) => {
  const git = (...args) => execFileSync('git', ['-C', root, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { encoding: 'utf8' }).trim();
  return {
    git,
    put(file, text) { fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true }); fs.writeFileSync(path.join(root, file), text); },
    count(tool, ...args) { git('add', '-A'); return spawnSync(process.execPath, [tool, '--count', '--root', root, ...args], { encoding: 'utf8' }); },
  };
};
/* Whether the process `pid` a test had ended is gone, waited for up to 20 s: a loaded machine takes a while to clear one
   that was killed. Its state is read, since one not reaped yet still answers to its pid. */
export async function cleared(pid) {
  const up = () => /^[^Z\s]/.test(spawnSync('ps', ['-o', 'state=', '-p', String(pid)], { encoding: 'utf8' }).stdout.trim());
  for (const t0 = Date.now(); up() && Date.now() - t0 < 20000;) await new Promise((r) => setTimeout(r, 50));
  return !up();
}
