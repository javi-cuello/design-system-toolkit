#!/usr/bin/env node
// The commits whose trailers git does not read: node trailers-unread.mjs <git rev-list arguments…>
// Prints one "<short sha> <Key>: <advice>" line per line of a commit's message that starts with a trailer's key
// (Toolkit, Figma-shape, Reading, Report, Knowledge, Old-tool, Rules, Co-Authored-By, Claude-Session; case aside) whose value git's
// %(trailers) does not return for that key: a block glued to the body, or split by a blank line, is read as body, and
// every gate that reads trailers then reads none (twice on one branch, 2026-12-03). Compared by key and value, its
// spaces and folds aside, so a trailer git reads in another spacing is never refused. Nothing where every one is read.
// Exits 2, saying why on stderr, where the commits could not be listed or a message read. Run through
// messages-check.sh, the one entry bin/check, bin/land and the pre-push hook call.
import { execFileSync } from 'node:child_process';

const KEYS = ['Toolkit', 'Figma-shape', 'Reading', 'Report', 'Knowledge', 'Figma-facts', 'Browser-facts', 'Old-tool', 'Rules', 'Co-Authored-By', 'Claude-Session'];
const KEY = new RegExp(`^(${KEYS.join('|')})\\s*:(.*)$`, 'i');
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const flat = (s) => s.replace(/\s+/g, ' ').trim();

let commits;
try { commits = git('rev-list', ...process.argv.slice(2)).split('\n').filter(Boolean); }
catch (e) { console.error(`the commits could not be listed (git rev-list ${process.argv.slice(2).join(' ')}): ${String(e.stderr || e.message).trim()}`); process.exit(2); }
const out = [];
for (const c of commits) {
  let msg, short;
  try { msg = git('log', '-1', '--format=%B', c).replace(/\n+$/, ''); short = git('log', '-1', '--format=%h', c).trim(); }
  catch (e) { console.error(`commit ${c} could not be read: ${String(e.stderr || e.message).trim()}`); process.exit(2); }
  const lines = msg.split('\n');
  const lastPara = lines.length - [...lines].reverse().findIndex((l) => !l.trim()); // index after the last blank line
  const start = lines.some((l) => !l.trim()) ? lastPara : lines.length;
  // (git's own trailers, in order, each [key, value]: a line of the message is read only where it is the next of them,
  // key and value alike, so an empty value is read and a body line repeating a trailer is not)
  let read;
  try { read = git('log', '-1', '--format=%(trailers:unfold)', c).split('\n').filter((l) => l.includes(':')).map((l) => [l.slice(0, l.indexOf(':')).trim().toLowerCase(), flat(l.slice(l.indexOf(':') + 1))]); }
  catch (e) { console.error(`commit ${c} could not be read: ${String(e.stderr || e.message).trim()}`); process.exit(2); }
  let at = 0;
  lines.forEach((l, i) => {
    const m = i > 0 && KEY.exec(l); // (the subject is never a trailer: a commit titled "toolkit: …" says nothing of one)
    if (!m) return;
    // (a folded value: the lines after it that start with a space)
    let v = m[2];
    for (let j = i + 1; j < lines.length && /^\s+\S/.test(lines[j]); j++) v += ' ' + lines[j];
    const next = i >= start ? read.findIndex(([k, x], n) => n >= at && k === m[1].toLowerCase() && x === flat(v)) : -1;
    if (next >= 0) { at = next + 1; return; }
    out.push(`${short} ${m[1]}: ${i >= start ? 'a trailer git does not read: set the trailer block apart from the body by one blank line, with none inside it' : `a body line starting with "${m[1]}:" — reword it, or move it into the trailer block`}`);
  });
}
if (out.length) console.log(out.join('\n'));
