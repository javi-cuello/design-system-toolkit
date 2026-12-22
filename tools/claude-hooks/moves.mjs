/*
 * The principles' numbers in a full-size toolkit piece (toolkit-standard §D 0, §D 28), for gates.mjs: the plan's
 * `moves:` line asked before the first edit, held at the close, and the review's hand-over and its two set answers.
 * The numbers are principles.mjs's, counted on the work's own tree when one is needed, and kept only on the piece's
 * start record, as what it began from.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { appetiteMs, openPiece, keepOnPiece } from './stages.mjs';

const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const main = (dir) => { try { return fs.realpathSync(dir).replace(/\/\.claude\/worktrees\/[^/]+$/, ''); } catch { return ''; } };
export const isToolkit = (repo) => !!repo && main(repo) === main(HERE);

const COUNT_MS = 8000; // under the edit hook's 15 s: a hook killed at its timeout lets the call through
const LIST = 'tools/toolkit-check/principles.mjs';
/* Every number of the tree at `root` → { <id>: { n, of } | { why } }, or null where the tree has no reader.
   An object, so a test counts nothing it does not mean to. */
export const counter = { run(root) {
  const file = path.join(root, LIST);
  if (!fs.existsSync(file)) return null;
  const r = spawnSync(process.execPath, [file, '--json', '--root', root], { encoding: 'utf8', timeout: COUNT_MS });
  try { return JSON.parse(r.stdout); } catch { return { '*': { why: r.error?.code === 'ETIMEDOUT' ? `the count took over ${COUNT_MS / 1000} s` : String(r.stderr || 'principles.mjs printed no numbers').trim().split('\n')[0] } }; }
} };
const say = (c) => (!c ? 'not counted' : c.why ? `not measured (${c.why})` : `${c.n} of ${c.of}`);
export const numbers = (got) => Object.entries(got || {}).map(([id, c]) => `${id} ${say(c)}`).join(', ');

/* The plan's line → { none } | { to: { <id>: n } } | { bad } | null where Measure has none. */
export function movesOf(measure) {
  const line = (String(measure || '').match(/^\W*moves\W*:[ \t]*(.*)$/im) || [])[1]?.replace(/[*`_]/g, '').trim();
  if (line === undefined) return null;
  const none = line.match(/^none\s*[—–:-]+\s*(\S.*)$/i);
  if (none) return { none: none[1] };
  const parts = line.split(/[,;]\s*/).filter(Boolean).map((p) => p.match(/^([A-Z]\d+) to (\d+)\.?$/));
  return parts.length && parts.every(Boolean) ? { to: Object.fromEntries(parts.map((m) => [m[1], Number(m[2])])) } : { bad: line };
}
export const SHAPE = '"moves: <id> to <n>" (several, comma-separated) or "moves: none — <why>"';

/* What the plan lacks of its promise, [] when nothing: asked of a piece begun since this line exists, never of one already
   open (its start record carries no `asks`; a plan with no duration keeps no record, so begun edits, `settled`, say it is open). */
export function movesGaps(text, { plan, goal, measure, budget, root, st }) {
  if (!root || !fs.existsSync(path.join(root, LIST))) return []; // no toolkit file, or a tree from before the list
  const piece = openPiece(plan, goal);
  if (piece ? !piece.asks : Object.keys(st.settled || {}).length) return [];
  if (!piece && appetiteMs(budget) === null) return ['a duration in its "appetite:" line (the piece keeps its numbers on the clock that starts)'];
  const said = movesOf(measure);
  if (said?.none) return [];
  if (!said || said.bad) return [`a ${SHAPE} line under Measure, the principles' numbers this piece moves (§D 0)${said ? `, which "${said.bad.slice(0, 60)}" is not` : ''}`];
  const now = piece?.before || counter.run(root);
  const wrong = Object.entries(said.to).flatMap(([id, n]) => {
    const c = now[id] || now['*'];
    if (!c) return [`${id}, which no counter has (a part with no check has no number): one of ${Object.keys(now).join(', ')}`];
    if (c.why) return [`${id}, ${say(c)}`];
    return n < c.n ? [] : [`${id} to ${n}, no better than its ${c.n} now`];
  });
  if (wrong.length) return [`a "moves:" line that can be held; it names ${wrong.join('; ')}`];
  if (piece && !piece.before) keepOnPiece(plan, goal, { before: now, root, promised: said.to });
  return [];
}
// what the piece promised: its first promise stands, an id added later joins it
const promise = (piece, measure) => ({ ...movesOf(measure)?.to, ...piece?.promised });
const recount = (piece) => counter.run([piece.root, HERE].find((r) => r && fs.existsSync(r))) || {};

/* At the close: each promise the piece did not keep, when its outcome says it landed. */
export function movesOwed(plan, goal, measure, landed) {
  const piece = openPiece(plan, goal), to = promise(piece, measure);
  if (!piece?.before || !landed || !Object.keys(to).length) return [];
  const now = recount(piece);
  return Object.entries(to).filter(([id, n]) => !(now[id]?.n <= n)).map(([id, n]) => `the number it promised: ${id} from ${say(piece.before[id])} to ${n}, now ${say(now[id] || now['*'])}; move it, or say split, park or kill in place of land`);
}

/* The two set questions, worded once in §D 0, and the line that opens each answer. */
const SET = [['Class', /What class of fault[^?]*\?/], ['Replaced', /What did this add[^?]*\?/]];
const FILE_LINE = /[\w.@/-]+:\d+/g;
// a file:line that is there: a file of one of the work's trees, by its path from the tree's root or whole, with that many lines
const there = (ref, trees) => {
  const [, file, n] = ref.match(/^(.*):(\d+)$/);
  return trees.some((t) => {
    const at = path.resolve(t, file);
    try { return at.startsWith(t + path.sep) && n > 0 && n <= fs.readFileSync(at, 'utf8').replace(/\n$/, '').split('\n').length; } catch { return false; /* no such file, or a folder */ }
  });
};
// (a notification wraps the report in tags, its first line on the tag's own)
export const answered = (text, trees) => SET.map(([k]) => k).filter((k) => [...String(text || '').replace(/<\/?[\w-]+>/g, '\n').matchAll(new RegExp(`^\\W*${k}\\W*:[\\s\\S]*?(?=\\n\\s*\\n|(?![\\s\\S]))`, 'gim'))].some((m) => (m[0].match(FILE_LINE) || []).some((ref) => there(ref, trees))));
// a piece open since before this was asked owes no answer; one closed before its push still does
export const exempt = (plan, goal) => { const p = openPiece(plan, goal); return !!p && !p.asks; };
export const unanswered = (st, plan, goal) => (st.answers && !exempt(plan, goal) ? SET.map(([k]) => k).filter((k) => !st.answers.got.includes(k)) : []);
export function setQuestions(keys = SET.map(([k]) => k)) {
  const md = fs.readFileSync(path.join(HERE, 'standards/toolkit-standard.md'), 'utf8'), q = md.slice(md.indexOf('### 0 · '), md.indexOf('### 1 · ')).replace(/\s+/g, ' ');
  return SET.filter(([k]) => keys.includes(k)).map(([k, re]) => `  ${k}: ${(q.match(re) || [`(toolkit-standard §D 0 no longer asks it)`])[0]}`).join('\n');
}
/* What a toolkit push hands its reviewers beside the rules: before, promised and now of each number, and the questions. */
export function movesBrief(plan, goal, measure) {
  const piece = openPiece(plan, goal);
  if (piece && !piece.asks) return '';
  const to = promise(piece, measure), now = Object.keys(to).length ? recount(piece) : {};
  return (piece ? `\nThe principles' numbers this piece moves (before, promised, now): ${Object.entries(to).map(([id, n]) => `${id} ${say(piece.before?.[id])}, ${n}, ${say(now[id] || now['*'])}`).join('; ') || `none — ${movesOf(measure)?.none || 'its plan says nothing'}`}.` : '')
    + `\nThe reviewers answer these two between them, each on a line opening with its word and naming a file:line; the push waits for both:\n${setQuestions()}`;
}
