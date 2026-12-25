/* Loaded before a reading's own code (NODE_OPTIONS, reading-gate.mjs readOutside) in every node process it starts: each
   file of the toolkit tree TOOLKIT_OPENED_UNDER it opens, and each folder it lists or copies (its path ending in `/`), is
   written once to the file TOOLKIT_OPENED, by its path in the tree. A first line `started` says it ran at all. That file is
   there before the reading starts; one that cannot be written is removed, so that no reading is taken as recorded whole
   when it was not. Not seen: what a program that is not node opens, and a path only asked for (is it there?): in two real
   readings, every one of those outside the key was the import reader's own, which the key is made by (2026-12-25). What a
   call answers is never changed, nor does the record failing stop the reading. Tested by test-opened-files.mjs. */
'use strict';
const fs = require('node:fs'), path = require('node:path'), { syncBuiltinESMExports } = require('node:module'), { fileURLToPath } = require('node:url');
const log = process.env.TOOLKIT_OPENED, under = process.env.TOOLKIT_OPENED_UNDER;
// (opened once, never made: a file open more than the process may have, or a log removed, is no fault of the reading's)
const lost = () => { try { fs.rmSync(log, { force: true }); } catch { /* its folder is gone too */ } return null; };
const { writeSync } = fs;
let fd = null;
if (log && under) { try { fd = fs.openSync(log, fs.constants.O_WRONLY | fs.constants.O_APPEND); } catch { fd = lost(); } }
if (fd !== null) {
  const seen = new Set(), tops = [...new Set([path.resolve(under), fs.realpathSync(under)])];
  const say = (line) => { if (fd === null || seen.has(line)) return; seen.add(line); try { writeSync(fd, `${line}\n`); } catch { fd = lost(); } };
  say('started');
  const note = (p, end) => {
    const at = typeof p === 'string' ? path.resolve(p) : p instanceof URL && p.protocol === 'file:' ? fileURLToPath(p) : Buffer.isBuffer(p) ? path.resolve(p.toString()) : null;
    const top = at && tops.find((t) => at === t || at.startsWith(t + path.sep));
    if (top) say(path.relative(top, at) + end);
  };
  const seeing = (o, names, end) => { for (const n of names) { const was = o[n]; o[n] = function (p, ...rest) { note(p, end); return was.call(this, p, ...rest); }; } };
  seeing(fs, ['readFileSync', 'openSync', 'readFile', 'open', 'createReadStream', 'copyFileSync', 'copyFile'], '');
  seeing(fs.promises, ['readFile', 'open', 'copyFile'], '');
  seeing(fs, ['readdirSync', 'readdir', 'opendirSync', 'opendir', 'cpSync', 'cp'], '/');
  seeing(fs.promises, ['readdir', 'opendir', 'cp'], '/');
  syncBuiltinESMExports();
}
