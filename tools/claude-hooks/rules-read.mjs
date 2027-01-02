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
import { commitOwner, signsWith, unreadLine } from './owners.mjs';
import { shellCommands, gitCall, gitCalls, MENTIONS, RUNS_TEXT, mentioned } from './gates.mjs';
import { HEREDOC } from './heredoc.mjs';
import { expandHome } from '../shared/real-path.mjs';
import { spaces } from '../shared/strip.mjs';
import { predates } from '../shared/gate-base.mjs';

// a command's words, quotes taken off; a quoted word may span lines
const words = (s) => [...s.matchAll(/'([^']*)'|"((?:[^"\\]|\\.)*)"|([^\s'"]+)/g)].map((m) => m[1] ?? (m[2] !== undefined ? m[2].replace(/\\(["\\$`])/g, '$1') : m[3]));

/* The git commits the command runs, in order: each one's words, the folder it runs in, and the heredoc fed to it. As the
   shell reader sees them; one it does not see, place or read whole (inside quotes, behind pushd, a loop's or a read's variable, a folder
   only the shell knows, a $( ) among its words) is found by its words, save where they are only mentioned: after an echo
   or a search, in a comment, or in the body of a here-doc, in a command that runs no shell (report ff47615e). A commit
   such a body runs through another language is not seen. Where one is found by its words, it is the first alone, and only
   where none before it had a message in a flag of its own (-m, -F): what a row of flags says (-am) lets no later one by. */
function commitsOf(command, cwd) {
  const cmd = String(command || ''), runs = RUNS_TEXT.test(cmd), moves = /(?:^|[;&|({\n]|\b(?:do|then|else|if|while|until)\s)[ \t]*(?:\w+=\S*[ \t]+)*(?:pushd|for|select|read)\s/.test(cmd.replace(HEREDOC, '$2'));
  const found = [], told = () => found.some((c) => messageOf({ ...c, guessed: true }) !== null); // (one with no message here, a bare amend, says nothing of the rest)
  let lost = false, // (one the reader could not place)
    carried = 0, other = 0; // (the commands that only carry their words or pass text on, and the rest)
  // a commit's own here-doc that no line closes is fed whole, to the command's end
  const open = (its) => (its.some((w) => /(?<!<)<<(?!<)/.test(w)) ? /(?<!<)<<(?!<)[^\n]*\n([^]*)$/.exec(cmd.replace(HEREDOC, ''))?.[1] ?? null : null);
  read: for (const { words, dir, at, heredoc } of moves ? [] : shellCommands(cmd, cwd)) {
    if (MENTIONS.test(`${words[0]} `)) { carried++; continue; }
    if (!/^(?:cd|tail|head|cut|\d)$/.test(words[0])) other++; // (a digit: the end of a 2>&1)
    const note = words.findIndex((w) => w.startsWith('#')), end = note < 0 ? words.length : note;
    for (const c of gitCalls(words, dir, at)) {
      if (c.sub !== 'commit' || c.at >= end) continue;
      if (!c.dir || /[$<>]$/.test(c.args.at(-1) || '')) { lost = true; break read; }
      found.push({ words: c.args, dir: c.dir, heredoc: heredoc ?? open(c.args) });
    }
  }
  if (found.length && (told() || (!runs && !lost))) return found;
  // (a line of such commands alone holds none, whatever their words name, report ffaa1f76: unless a part of it could run
  // from inside a text, or a quote in a ${ }, a \\ that ends a line or a comment's quote or backslash could have misled the reader)
  if (carried && !other && !runs && !lost && !/\$[({]|`|<<|[<>]\(|\$'/.test(cmd.replace(/\\[^]/g, '')) && !/\\[\\\r]\r?\n/.test(cmd) && !/(?:^|\s)#[^\n]*['"\\]/.test(cmd)) return found;
  const run = cmd.replace(HEREDOC, (doc, word, rest, body) => {
    const live = runs || (!/^<<-?\s*['"]/.test(doc) && /\$\(|`/.test(body)), end = doc.indexOf('\n');
    return live ? doc : doc.slice(0, end) + spaces(doc.slice(end));
  });
  const commented = (before) => /(?:^|\s)#[^'"]*$/.test(before.slice(before.lastIndexOf('\n') + 1).split(/[;&|()`]/).at(-1));
  const at = [...run.matchAll(/\bgit\b(?:\s+-[Cc]\s+\S+|\s+-[\w-]+(?:=\S+)?)*\s+commit\b/g)].map((x) => x.index).find((i) => runs || (!mentioned(run.slice(0, i)) && !commented(run.slice(0, i)))) ?? -1;
  if (at < 0) return found;
  const [heredoc] = cmd.slice(at).matchAll(HEREDOC);
  const head = cmd.slice(at).replace(HEREDOC, '');
  const end = head.search(/\s(?:&&|\|\||;|\|)\s|\)\s*$/);
  const w = words(end < 0 ? head : head.slice(0, end));
  // the folder: each cd before it (joined by &&, ; or a subshell's paren), then git's own -C
  let dir = cwd;
  for (const [, , d] of cmd.slice(0, at).matchAll(/(?:^|[\s;&|(])(?:cd|pushd)\s+(['"]?)([^\s'";&|()]+)\1/g)) dir = path.resolve(dir, expandHome(d));
  for (let i = 1; i < w.length && w[i] !== 'commit'; i++) if (w[i] === '-C') dir = path.resolve(dir, expandHome(w[++i]));
  const its = { words: w.slice(w.indexOf('commit') + 1), dir, heredoc: heredoc ? heredoc[3] : open(w), guessed: true };
  return found.some((c) => c.words.join('\0') === its.words.join('\0')) ? found : [...found, its];
}
/* Why a `git commit --amend` would rewrite another session's commit, or null (report ebe00f9d: in a shared checkout an amend
   put one session's change under another's message, and it was pushed). HEAD is another's where its Claude-Session: line
   names another session than `own`, or, where that cannot be told, where another session's transcript shows it made; one
   nothing tells of passes. Read by gates.mjs shellCommands; what it cannot read for sure is asked for plainly. */
const idOf = (x) => x.split('/').pop().replace(/^(?:session|cse)_/, '');
const MOVES = /^(?:commit|checkout|switch|reset|merge|pull|rebase|cherry-pick|revert)$/;
export function amendsAnother(command, cwd, own = process.env.CLAUDE_CODE_BRIDGE_SESSION_ID, id = process.env.CLAUDE_CODE_SESSION_ID || '', owner = commitOwner, signs = signsWith) {
  let moved = false;
  for (const { words, dir: from, at } of shellCommands(command, cwd)) {
    const git = gitCall(words, from, at);
    if (!git) continue;
    const { sub, args: all, dir } = git, end = all.indexOf('--'), args = end < 0 ? all : all.slice(0, end);
    if (sub !== 'commit' || !args.some((x, i) => /^--amend(?:\d?>.*)?$/.test(x) && !/^(?:-\w*[mF]|--message|--file)$/.test(args[i - 1] || ''))) { if (MOVES.test(sub || '') && (end < 0 || sub === 'commit')) moved = true; continue; }
    if (!dir) return 'This amends a commit in a folder only the shell knows, so whose commit it is cannot be read: write the folder out, then retry.';
    if (moved) return 'This amends after moving HEAD in the same command, so whose commit it will be cannot be read yet: run the amend as a command of its own.';
    const r = spawnSync('git', ['-C', dir, 'log', '-1', '--format=%h %s%x00%ct%x00%(trailers:key=Claude-Session,valueonly,separator=%x20)'], { encoding: 'utf8' });
    if (r.status !== 0) continue; // (no commit there: git says so itself)
    const [head, made, signed] = r.stdout.trim().split('\0'), its = signed.split(/\s+/).filter(Boolean).map(idOf);
    if (own && its.includes(idOf(own))) continue;
    const mine = its.length ? signs(id) : null;
    if (its.some((x) => mine?.has(x))) continue;
    const who = its.length && (own || mine?.size) ? 'another session' : owner(head.split(' ')[0], { except: id, since: made * 1000 });
    if (!who && unreadLine()) throw new Error(`whose "${head}" is, by the logs (${unreadLine()})`);
    if (who) return `This would amend "${head}", made by ${who}: your change would stand under its message. Make a new commit instead, with your own message; where only its message is wrong, that session rewords it.`;
  }
  return null;
}
/* the message git would write, or null where it cannot be seen; -m and -F also close a row of flags that take no word
   (-am), read only where the shell reader placed the commit: a folder guessed from the words is often a throwaway repo's
   (`cd "$D"`), and there no more is asked than was (24f3fe15: 8 of 3,718 real commands, 2026-12-31) */
function messageOf(c, written = null) {
  const ms = [];
  let file = null;
  for (let i = 0; i < c.words.length; i++) {
    const a = c.words[i], [, flag, its] = (c.guessed ? /^-([mF])([^]*)$/ : /^-[aeinopqsvz]*([mF])([^]*)$/).exec(a) || [];
    if (a === '--') break;
    if (a === '--message' || (flag === 'm' && !its)) ms.push(c.words[++i] ?? '');
    else if (flag === 'm') ms.push(its);
    else if (a.startsWith('--message=')) ms.push(a.slice(10));
    else if (a === '--file' || (flag === 'F' && !its)) file = c.words[++i];
    else if (flag === 'F') file = its;
    else if (a.startsWith('--file=')) file = a.slice(7);
  }
  if (ms.length) return ms.map((m) => (/^\$\(cat\s*\)$/.test(m) && c.heredoc !== null ? c.heredoc : m)).join('\n\n'); // (-m "$(cat <<E …)" is its here-doc)
  if (file === '-') return c.heredoc;
  if (file && written?.(file)) return null; // (the command writes it: commitMessages)
  if (file) { try { return fs.readFileSync(path.resolve(c.dir, expandHome(file)), 'utf8'); } catch { return null; } }
  return null;
}
/* The messages of the commits a command makes, those this can see, one given by a file among them; a file the command
   itself writes is left out: what it held before is no message, and the command's own words hold the new one. */
export const commitMessages = (command, cwd) => {
  const to = [...String(command).matchAll(/(?:(?<!>)>(?!>)\|?|\btee(?!\s+-a))\s*(?:"([^"]+)"|'([^']+)'|([^\s;&|'"<>]+))/g)].map((m) => m[1] ?? m[2] ?? m[3]);
  const at = (dir, file) => path.resolve(dir, expandHome(file));
  // (one named through a variable: as the shared reader, which knows its value, gives it)
  for (const { words } of shellCommands(command, cwd || '/')) words.forEach((w, i) => { const m = /^>\|?(?!>)([^]*)$/.exec(w); if (m) to.push(m[1] || words[i + 1] || ''); });
  return commitsOf(command, cwd).map((c) => messageOf(c, (file) => to.some((t) => [c.dir, cwd || c.dir].some((d) => at(d, t) === at(c.dir, file))))).filter((m) => m !== null);
};
/* the message's trailers of one key (Rules, Figma-facts…), as git reads them */
export function trailersOf(message, key) {
  const r = spawnSync('git', ['interpret-trailers', '--parse', '--no-divider'], { input: message, encoding: 'utf8' });
  if (r.status !== 0) return [...message.matchAll(new RegExp(`^\\s*${key}:(.*)$`, 'gmi'))].map((m) => m[1].trim()); // no git: read by hand
  return r.stdout.split('\n').filter((l) => l.includes(':') && l.slice(0, l.indexOf(':')).trim().toLowerCase() === key.toLowerCase()).map((l) => l.slice(l.indexOf(':') + 1).trim());
}
/* the commit's own checkout: the worktree it runs in, else the main one; null where the commit is not the toolkit's */
function checkoutOf(c, toolkit) {
  const home = unworktree(toolkit), dir = real(c.dir);
  if (unworktree(dir) !== home && !unworktree(dir).startsWith(home + path.sep)) return null;
  const wt = dir.match(/^(.*\/\.claude\/worktrees\/[^/]+)(?:\/|$)/);
  return wt ? wt[1] : home;
}
const lineAt = (text, i) => text.slice(0, i).split('\n').length;

export function rulesUnread(command, transcript, toolkit, cwd = process.cwd()) {
  return judgeEach(command, cwd, toolkit, 'tools/claude-hooks/rules-read.mjs', ({ message, root }) => check(message, transcript, root));
}
/* What `judge` finds wrong with the toolkit commits of a command whose message the hook can see ({ c, message, root }), or
   null where it has none. A finding is said by its commit's first line where there are several. Warn-only where each
   commit with a finding is on a branch begun before `gate` landed; else those alone are left out. */
export function judgeEach(command, cwd, toolkit, gate, judge) {
  const seen = commitsOf(command, cwd).map((c) => ({ c, message: messageOf(c), root: checkoutOf(c, toolkit) })).filter((x) => x.root && x.message !== null);
  if (!seen.length) return null;
  const all = seen.flatMap((x) => { const said = judge(x); return said.length ? [{ old: predates(x.root, gate), said: seen.length < 2 ? said : said.map((t) => `the commit "${x.message.trim().split('\n')[0].slice(0, 60)}": ${t}`) }] : []; });
  const held = all.filter((x) => !x.old), out = (held.length ? held : all).flatMap((x) => x.said);
  if (all.length && !held.length) out.warnOnly = true;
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
