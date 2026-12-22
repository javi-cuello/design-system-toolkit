/*
 * The principles' numbers in a full-size toolkit piece (toolkit-standard §D 0, §D 28), for gates.mjs: the plan's
 * `moves:` line asked before the first edit, recorded once that edit is allowed and held at the push and the close, and
 * the review's hand-over and its two set answers.
 * The numbers are principles.mjs's, counted on the work's own tree when one is needed, and kept only on the piece's
 * start record, as what it began from.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { appetiteMs, dated, pieceOf, keepOnPiece } from './stages.mjs';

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

// "A1 to 2, C1 to 0" → { A1: 2, C1: 0 }, null when it is not that
const targets = (line) => { const parts = line.split(/[,;]\s*/).filter(Boolean).map((p) => p.trim().match(/^([A-Z]\d+) to (\d+)\.?$/)); return parts.length && parts.every(Boolean) ? Object.fromEntries(parts.map((m) => [m[1], Number(m[2])])) : null; };
/* The plan's line → { none } | { to: { <id>: n } } | { bad } | null where Measure has none. */
export function movesOf(measure) {
  const line = (String(measure || '').match(/^\W*moves\W*:[ \t]*(.*)$/im) || [])[1]?.replace(/[*`_]/g, '').trim();
  if (line === undefined) return null;
  const none = line.match(/^none\s*[—–:-]+\s*(\S.*)$/i), to = targets(line);
  return none ? { none: none[1] } : to ? { to } : { bad: line };
}
export const SHAPE = '"moves: <id> to <n>" (several, comma-separated) or "moves: none — <why>"';
const CHANGE = '"moves changed (<date>): <id> to <n> — <why>" (or "none — <why>")';

/* What the piece is held to: the promise its start record keeps, whatever the plan's line says since (an id added later
   joins it), then each dated change under Measure, but one the plan already had when the promise was recorded: an earlier piece's. */
const plain = (t) => String(t || '').replace(/[*`_]/g, '').replace(/\s+/g, ' ').trim();
const changesIn = (measure) => dated(String(measure || ''), 'moves changed').map((c) => ({ line: plain(`moves changed (${c.date}): ${c.body}`), said: Number.isFinite(Date.parse(c.date)) && plain(c.body).match(/^(.+?) [—–-]+ (\S.*)$/) }));
function held(piece, measure) {
  const first = { ...movesOf(measure)?.to, ...piece?.promised }, all = changesIn(measure), changes = all.filter((c) => !(piece?.promised ? piece.seen || [] : all.map((x) => x.line)).includes(c.line));
  let to = first, bad = (String(measure || '').match(/^\W*moves changed\b/gim) || []).length > all.length;
  for (const c of changes) {
    const next = c.said && (/^none$/i.test(c.said[1]) ? {} : targets(c.said[1]));
    if (!next) bad = true; else to = Object.keys(next).length ? { ...to, ...next } : {};
  }
  return { first, to, changes, bad, seen: piece?.promised ? piece.seen : all.map((c) => c.line) };
}
const changeGap = (h) => (h.bad ? [`its change of promise written ${CHANGE}, with a real date and a reason`] : []);

/* What the plan lacks of its promise, [] when nothing. `keep` is handed what to record once the edit is allowed (keepPromise). */
export function movesGaps(text, { plan, measure, budget, root, keep = {} }) {
  if (!root || !fs.existsSync(path.join(root, LIST))) return []; // no toolkit file, or a tree from before the list
  const piece = pieceOf(plan), said = movesOf(measure), h = held(piece, measure);
  if (!piece && appetiteMs(budget) === null) return ['a duration in its "appetite:" line (the piece keeps its numbers on the clock that starts)'];
  if (!piece?.promised && (!said || said.bad)) return [`a ${SHAPE} line under Measure, the principles' numbers this piece moves (§D 0)${said ? `, which "${said.bad.slice(0, 60)}" is not` : ''}`];
  if (h.bad) return changeGap(h);
  const now = piece?.before || (Object.keys(h.to).length ? counter.run(root) : undefined);
  const wrong = Object.entries(h.to).flatMap(([id, n]) => {
    const c = now[id] || now['*'];
    if (!c) return [`${id}, which no counter has (a part with no check has no number): one of ${Object.keys(now).join(', ')}`];
    if (c.why) return [`${id}, ${say(c)}`];
    return n < c.n ? [] : [`${id} to ${n}, no better than its ${c.n} now`];
  });
  if (wrong.length) return [`a "moves:" line that can be held; it names ${wrong.join('; ')}`];
  if (!piece?.promised || (now && !piece.before) || Object.keys(h.first).some((id) => !(id in piece.promised))) Object.assign(keep, { before: now, root: piece?.root || root, promised: h.first, none: piece?.none || said?.none, seen: h.seen });
  return [];
}
export const keepPromise = (plan, keep) => { if (keep.promised) keepOnPiece(plan, keep); };
const recount = (piece) => counter.run([piece.root, HERE].find((r) => r && fs.existsSync(r))) || {};

/* What a piece still owes of its promise, at its push and at its close: the line itself where a toolkit piece (`root`)
   recorded none, each promised number missed once its outcome says it `landed`, and each change of the promise the
   closing message (`said`; null at a push) does not carry. */
export function movesOwed(plan, { text = '', measure, budget, landed, said = null, root }) {
  let piece = pieceOf(plan);
  if (!piece?.promised) {
    const keep = {}, gaps = movesGaps(text, { plan, measure, budget, root, keep });
    if (gaps.length || !keep.promised) return gaps;
    keepPromise(plan, keep); piece = { ...piece, ...keep };
  }
  const h = held(piece, measure), ids = Object.entries(h.to), now = landed && ids.length ? recount(piece) : {};
  return [...changeGap(h),
    ...(landed ? ids.filter(([id, n]) => !(now[id]?.n <= n)).map(([id, n]) => `the number it promised: ${id} from ${say(piece.before?.[id])} to ${n}, now ${say(now[id] || now['*'])}; move it, or say split, park or kill in place of land`) : []),
    ...(said === null ? [] : h.changes.filter((c) => c.said && !plain(said).includes(c.line)).map((c) => `its changed promise said in the closing message, as the plan has it: "${c.line}"`))];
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
export const unanswered = (st) => (st.answers ? SET.map(([k]) => k).filter((k) => !st.answers.got.includes(k)) : []);
export function setQuestions(keys = SET.map(([k]) => k)) {
  const md = fs.readFileSync(path.join(HERE, 'standards/toolkit-standard.md'), 'utf8'), q = md.slice(md.indexOf('### 0 · '), md.indexOf('### 1 · ')).replace(/\s+/g, ' ');
  return SET.filter(([k]) => keys.includes(k)).map(([k, re]) => `  ${k}: ${(q.match(re) || [`(toolkit-standard §D 0 no longer asks it)`])[0]}`).join('\n');
}
/* What a toolkit push hands its reviewers beside the rules: before, promised and now of each number, and the questions. */
export function movesBrief(plan, measure) {
  const piece = pieceOf(plan), { to, changes } = held(piece, measure), now = piece && Object.keys(to).length ? recount(piece) : {};
  return (piece ? `\nThe principles' numbers this piece moves (before, promised, now): ${Object.entries(to).map(([id, n]) => `${id} ${say(piece.before?.[id])}, ${n}, ${say(now[id] || now['*'])}`).join('; ') || `none — ${piece.none || movesOf(measure)?.none || 'its plan says nothing'}`}.${changes.map((c) => ` ${c.line}.`).join('')}` : '')
    + `\nThe reviewers answer these two between them, each on a line opening with its word and naming a file:line; the push waits for both:\n${setQuestions()}`;
}
