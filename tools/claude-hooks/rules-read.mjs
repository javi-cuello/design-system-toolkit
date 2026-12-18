/*
 * tools/claude-hooks/rules-read.mjs — a toolkit commit names the rules its change applied (toolkit-standard §D 0).
 *
 *   rulesUnread(command, transcript, toolkit, cwd) → null where the command is no toolkit commit whose message the hook
 *     can see; else what is wrong with its `Rules:` trailer ([] when nothing)
 *
 * The trailer cites each rule the change applied (toolkit-standard §D 13, skill-standard §A clause E, code-standard rule
 * 9): each resolves through check-standards' own resolver (tools/toolkit-check/rules.mjs) and its section was opened in
 * the caller's transcript (opened.mjs, the one notion of opened the edit hook's read gate shares). "Rules: none — <why>"
 * still names the rule judged not to apply, held the same way. The message is the one git would write: a heredoc, the
 * -m flags joined by a blank line as git joins them, or a -F file; its trailers are read by git interpret-trailers, so
 * a Rules: line in the body is no trailer. The repo is the one the shell runs git in (git -C, a cd before it, ~ as the
 * home folder), and each rule's lines are read from that checkout's copy of the standard.
 * Added 2026-12-13: a rule list handed beside the first change was read past, and nothing showed which rules a change
 * had weighed. Limits: a message typed in an editor is not seen (null).
 * A branch begun before this gate landed (gate-base.mjs: its merge base lacks this file) is told warn-only: the list
 * carries warnOnly, and the hook warns instead of refusing.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { citations, rulesOf } from '../toolkit-check/rules.mjs';
import { unworktree, real } from './standards-read.mjs';
import { calls, opened } from './opened.mjs';
import { expandHome } from '../shared/real-path.mjs';
import { predates } from '../shared/gate-base.mjs';

// a command's words, quotes taken off; a quoted word may span lines
const words = (s) => [...s.matchAll(/'([^']*)'|"((?:[^"\\]|\\.)*)"|([^\s'"]+)/g)].map((m) => m[1] ?? (m[2] !== undefined ? m[2].replace(/\\(["\\$`])/g, '$1') : m[3]));

/* the git commit in the command: its words, the folder it runs in, and the heredoc fed to it */
export function commitOf(command, cwd) {
  const cmd = String(command || '');
  const at = cmd.search(/\bgit\b(?:\s+-[Cc]\s+\S+|\s+--?[\w-]+(?:=\S+)?)*\s+commit\b/);
  if (at < 0) return null;
  const heredoc = cmd.slice(at).match(/<<-?\s*['"]?(\w+)['"]?[^\n]*\n([\s\S]*?)\n\1\b/);
  const head = cmd.slice(at).replace(/<<-?\s*['"]?(\w+)['"]?[^\n]*\n[\s\S]*?\n\1\b/, '');
  const end = head.search(/\s(?:&&|\|\||;|\|)\s|\)\s*$/);
  const w = words(end < 0 ? head : head.slice(0, end));
  // the folder: each cd before it (joined by &&, ; or a subshell's paren), then git's own -C
  let dir = cwd;
  for (const [, , d] of cmd.slice(0, at).matchAll(/(?:^|[\s;&|(])(?:cd|pushd)\s+(['"]?)([^\s'";&|()]+)\1/g)) dir = path.resolve(dir, expandHome(d));
  for (let i = 1; i < w.length && w[i] !== 'commit'; i++) if (w[i] === '-C') dir = path.resolve(dir, expandHome(w[++i]));
  return { words: w.slice(w.indexOf('commit') + 1), dir, heredoc: heredoc ? heredoc[2] : null };
}
/* the message git would write, or null where it cannot be seen */
export function messageOf(c) {
  const ms = [];
  let file = null;
  for (let i = 0; i < c.words.length; i++) {
    const a = c.words[i];
    if (a === '--') break;
    if (a === '-m' || a === '--message') ms.push(c.words[++i] ?? '');
    else if (/^-m./.test(a)) ms.push(a.slice(2));
    else if (a.startsWith('--message=')) ms.push(a.slice(10));
    else if (a === '-F' || a === '--file') file = c.words[++i];
    else if (/^-F./.test(a)) file = a.slice(2);
    else if (a.startsWith('--file=')) file = a.slice(7);
  }
  if (ms.length) return ms.join('\n\n');
  if (file === '-') return c.heredoc;
  if (file) { try { return fs.readFileSync(path.resolve(c.dir, expandHome(file)), 'utf8'); } catch { return null; } }
  return null;
}
/* the message's trailers of one key (Rules, Figma-facts…), as git reads them */
export function trailersOf(message, key) {
  const r = spawnSync('git', ['interpret-trailers', '--parse', '--no-divider'], { input: message, encoding: 'utf8' });
  if (r.status !== 0) return [...message.matchAll(new RegExp(`^\\s*${key}:(.*)$`, 'gmi'))].map((m) => m[1].trim()); // no git: read by hand
  return r.stdout.split('\n').filter((l) => l.includes(':') && l.slice(0, l.indexOf(':')).trim().toLowerCase() === key.toLowerCase()).map((l) => l.slice(l.indexOf(':') + 1).trim());
}
/* the commit's own checkout: the worktree it runs in, else the main one; null where the commit is not the toolkit's */
export function checkoutOf(c, toolkit) {
  const home = unworktree(toolkit), dir = real(c.dir);
  if (unworktree(dir) !== home && !unworktree(dir).startsWith(home + path.sep)) return null;
  const wt = dir.match(/^(.*\/\.claude\/worktrees\/[^/]+)(?:\/|$)/);
  return wt ? wt[1] : home;
}
const lineAt = (text, i) => text.slice(0, i).split('\n').length;

export function rulesUnread(command, transcript, toolkit, cwd = process.cwd()) {
  const c = commitOf(command, cwd);
  if (!c) return null;
  const root = checkoutOf(c, toolkit);
  if (!root) return null;
  const message = messageOf(c);
  if (message === null) return null;
  const out = check(message, transcript, root);
  if (out.length && predates(root, 'tools/claude-hooks/rules-read.mjs')) out.warnOnly = true;
  return out;
}

function check(message, transcript, root) {
  const values = trailersOf(message, 'Rules');
  if (!values.length) return ['it has no Rules: trailer'];
  const cited = values.flatMap((v) => citations(v));
  if (!cited.length) return [`"Rules: ${values[0]}" names no rule handle${/^none\b/i.test(values[0]) ? ': a none names the rule it judged not to apply' : ''}`];
  const out = [], sections = new Map();
  for (const { std, handle } of cited) {
    const key = `${std} ${handle}`;
    if (sections.has(key)) continue;
    let md = '';
    try { md = fs.readFileSync(path.join(root, 'standards', `${std}.md`), 'utf8'); } catch { /* no such standard */ }
    const r = (rulesOf(std, md) || []).find((x) => x.handle === handle);
    if (!r) { out.push(`${std} has no rule ${handle}`); sections.set(key, null); continue; }
    sections.set(key, { std, handle, range: [lineAt(md, r.index), lineAt(md, r.index + r.block.length)] });
  }
  const live = [...sections.values()].filter(Boolean);
  const found = live.length ? calls(transcript, [...new Set(live.map((s) => `standards/${s.std}.md`))]) : null;
  for (const s of live) if (!opened(found, `standards/${s.std}.md`, root, s.range)) out.push(`${s.std} ${s.handle} was never opened in this session (lines ${s.range[0]}–${s.range[1]})`);
  return out;
}
