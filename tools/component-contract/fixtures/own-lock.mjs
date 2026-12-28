// A suite that runs from-code.mjs's CLI, which holds the measuring lock, imports this first: a lock of its own, so its
// children never queue on the real one, where each waiter's want note kept the land's short reads off the measuring slots
// (report 48ec009a). Removed when the suite ends.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { lockDir } from '../../shared/lock.mjs';

if (!process.env.TOOLKIT_LOCK_DIR) { const own = process.env.TOOLKIT_LOCK_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'from-code-lock-')); process.on('exit', () => fs.rmSync(own, { recursive: true, force: true })); }
const real = execFileSync('git', ['-C', path.dirname(new URL(import.meta.url).pathname), 'rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).trim();
assert.notEqual(fs.realpathSync(lockDir()), fs.realpathSync(real), 'the suite\'s from-code runs take a lock of their own, never the real measuring lock');
