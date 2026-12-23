/*
 * A test's own git repo in a temp folder: `put(file, text)` writes a file under it, its folders made, and `git(...args)`
 * runs git there as a made-up person and gives what it said, trimmed. The folder is the caller's to make and to remove.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export const scratchRepo = (root) => ({
  put(file, text) { fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true }); fs.writeFileSync(path.join(root, file), text); },
  git: (...args) => execFileSync('git', ['-C', root, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { encoding: 'utf8' }).trim(),
});
