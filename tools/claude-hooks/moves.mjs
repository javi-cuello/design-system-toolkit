/*
 * The principles' numbers in a full-size toolkit piece (toolkit-standard §D 0, §D 28), for gates.mjs: the plan's
 * `moves:` line asked before the first edit, recorded once that edit is allowed and held at the push and the close, and
 * the review's hand-over and its two set answers.
 * The numbers are principles.mjs's, counted on the work's own tree when one is needed, and kept only on the piece's
 * start record, as what it began from. A count that ran out of time is "not counted": it holds no edit, and it is no pass
 * at the push or the close, where a start still missing is counted on the tree the change began from.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { addedLines } from './loose-ends.mjs';
import { appetiteMs, dated, pieceOf, keepOnPiece } from './stages.mjs';

const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const main = (dir) => { try { return fs.realpathSync(dir).replace(/\/\.claude\/worktrees\/[^/]+$/, ''); } catch { return ''; } };
export const isToolkit = (repo) => !!repo && main(repo) === main(HERE);

const COUNT_MS = 8000; // under the edit hook's 15 s: a hook killed at its timeout lets the call through
const LIST = 'tools/toolkit-check/principles.mjs';
const counted = new Map(); // what this process counted, and the time it took: a hook's counts share the one limit
let spent = 0;
/* Every number of the tree at `root` (`base`: of the one its change began from) → { <id>: { n, of } | { why } }, { '*': { why } }
   where no number came (`late`: it ran out of time), or null where the tree has no reader.
   An object, so a test counts nothing it does not mean to. */
export const counter = { ms: COUNT_MS, run(root, base = false) {
  const file = path.join(root, LIST), key = `${base} ${root}`, late = { '*': { late: true, why: `the count took over ${counter.ms / 1000} s` } };
  if (!fs.existsSync(file)) return null;
  if (counted.has(key)) return counted.get(key);
  if (spent >= counter.ms) return late;
  const from = Date.now(), r = spawnSync(process.execPath, [file, '--json', ...(base ? ['--base'] : []), '--root', root], { encoding: 'utf8', timeout: counter.ms - spent });
  spent += Date.now() - from;
  if (r.error?.code === 'ETIMEDOUT') return late;
  let got; try { got = JSON.parse(r.stdout); } catch { got = { '*': { why: String(r.stderr || 'principles.mjs printed no numbers').trim().split('\n')[0] } }; }
  counted.set(key, got);
  return got;
} };
const say = (c) => (!c ? 'not counted' : c.late ? `not counted (${c.why})` : c.why ? `not measured (${c.why})` : `${c.n} of ${c.of}`);
export const numbers = (got) => Object.entries(got || {}).map(([id, c]) => (id === '*' ? say(c) : `${id} ${say(c)}`)).join(', ');

// a reason, or an answer, is in words: three of them, a file's name or a file:line none
const FILE_LINE = /[\w.@/-]+:\d+/g, PATH = /\S*\/\S*|[\w@.-]+\.[a-z]\w{1,4}\b/gi;
const unfiled = (t) => String(t || '').replace(FILE_LINE, '').replace(PATH, '');
const inWords = (t) => (unfiled(t).match(/[a-z]{2,}/gi) || []).length > 2;

// "A1 to 2, C1 to 0" → { A1: 2, C1: 0 }, null when it is not that
const targets = (line) => { const parts = line.split(/[,;]\s*/).filter(Boolean).map((p) => p.trim().match(/^([A-Z]\d+) to (\d+)\.?$/)); return parts.length && parts.every(Boolean) ? Object.fromEntries(parts.map((m) => [m[1], Number(m[2])])) : null; };
/* The plan's line → { none } | { to: { <id>: n } } | { bad } | null where Measure has none. */
export function movesOf(measure) {
  const line = (String(measure || '').match(/^\W*moves\W*:[ \t]*(.*)$/im) || [])[1]?.replace(/[*`_]/g, '').trim();
  if (line === undefined) return null;
  const none = line.match(/^none\s*[—–:-]+\s*(\S.*)$/i), to = targets(line);
  return none && inWords(none[1]) ? { none: none[1] } : to ? { to } : { bad: line };
}
export const SHAPE = '"moves: <id> to <n>" (several, comma-separated) or "moves: none — <why, in words>"';
const CHANGE = '"moves changed (<date>): <id> to <n> — <why>" (or "none — <why>"), the why in words';

/* What the piece is held to: the promise its start record keeps, whatever the plan's line says since (an id added later
   joins it), then each dated change under Measure, but one the plan already had when the promise was recorded: an earlier piece's. */
const plain = (t) => String(t || '').replace(/[*`_]/g, '').replace(/\s+/g, ' ').trim();
const changesIn = (measure) => dated(String(measure || ''), 'moves changed').map((c) => ({ line: plain(`moves changed (${c.date}): ${c.body}`), said: Number.isFinite(Date.parse(c.date)) && [plain(c.body).match(/^(.+?) [—–-]+ (\S.*)$/)].find((m) => inWords(m?.[2])) }));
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

// the promised numbers that cannot be held against what the piece began from
const wrongs = (to, from, at) => Object.entries(to).flatMap(([id, n]) => {
  const c = from[id] || from['*'];
  if (!c) return [`${id}, which no counter has (a part with no check has no number): one of ${Object.keys(from).join(', ')}`];
  if (c.why) return [`${id}, ${say(c)}`];
  return n < c.n ? [] : [`${id} to ${n}, no better than its ${c.n} ${at}`];
});
const unheld = (wrong) => (wrong.length ? [`a "moves:" line that can be held; it names ${wrong.join('; ')}`] : []);

/* What the plan lacks of its promise, [] when nothing. `keep` is handed what to record once the edit is allowed (keepPromise). */
export function movesGaps(text, { plan, measure, budget, root, keep = {} }) {
  if (!root || !fs.existsSync(path.join(root, LIST))) return []; // no toolkit file, or a tree from before the list
  const piece = pieceOf(plan), said = movesOf(measure), h = held(piece, measure);
  if (!piece && appetiteMs(budget) === null) return ['a duration in its "appetite:" line (the piece keeps its numbers on the clock that starts)'];
  if (!piece?.promised && (!said || said.bad)) return [`a ${SHAPE} line under Measure, the principles' numbers this piece moves (§D 0)${said ? `, which "${said.bad.slice(0, 60)}" is not` : ''}`];
  if (h.bad) return changeGap(h);
  // counted as the piece starts only: once it moved a number, this tree no longer says what it began from (movesOwed asks the base's)
  const got = piece?.before || (!piece?.promised && Object.keys(h.to).length ? counter.run(root) : undefined), now = got?.['*']?.late ? undefined : got;
  const wrong = now ? unheld(wrongs(h.to, now, piece?.before ? 'at the start' : 'now')) : [];
  if (wrong.length) return wrong;
  if (!piece?.promised || Object.keys(h.first).some((id) => !(id in piece.promised))) Object.assign(keep, { before: now, root: piece?.root || root, promised: h.first, none: piece?.none || said?.none, seen: h.seen });
  return [];
}
export const keepPromise = (plan, keep) => { if (keep.promised) keepOnPiece(plan, keep); };
const recount = (piece, base) => counter.run([piece.root, HERE].find((r) => r && fs.existsSync(r)), base) || {};

/* What a piece still owes of its promise, at its push and at its close: the line itself where a toolkit piece (`root`)
   recorded none, a start not counted when the piece began, each promised number missed once its outcome says it `landed`, and each change of the promise the
   closing message (`said`; null at a push) does not carry. */
export function movesOwed(plan, { text = '', measure, budget, landed, said = null, root }) {
  let piece = pieceOf(plan);
  if (!piece?.promised) {
    const keep = {}, gaps = movesGaps(text, { plan, measure, budget, root, keep });
    if (gaps.length || !keep.promised) return gaps;
    keepPromise(plan, keep); piece = { ...piece, ...keep };
  }
  const h = held(piece, measure), ids = Object.entries(h.to), judged = ids.length && (landed || said === null);
  const before = piece.before || (judged ? recount(piece, true) : {}), late = before['*']?.late;
  if (judged && !piece.before && !before['*']) keepOnPiece(plan, { before });
  const now = landed && ids.length ? recount(piece) : {};
  return [...changeGap(h),
    ...(judged && late ? [`the numbers it began from: ${ids.map(([id]) => id).join(', ')} ${say(before['*'])}, which is no pass; try again`] : judged ? unheld(wrongs(h.to, before, 'at the start')) : []),
    ...(landed ? ids.filter(([id, n]) => !(now[id]?.n <= n)).map(([id, n]) => `the number it promised: ${id} from ${say(before[id])} to ${n}, now ${say(now[id] || now['*'])}; ${now['*']?.late ? 'which is no pass; try again' : 'move it, or say split, park or kill in place of land'}`) : []),
    ...(said === null ? [] : h.changes.filter((c) => c.said && !plain(said).includes(c.line)).map((c) => `its changed promise said in the closing message, as the plan has it: "${c.line}"`))];
}

/* The two set questions, worded once in §D 0, and the line that opens each answer. */
const SET = [['Class', /What class of fault[^?]*\?/], ['Replaced', /What did this add[^?]*\?/]];
/* The lines a tree's change touches, as "file:line": those it has now, those it removed (by their old number), and an
   untracked file whole. An object, like counter, so a test says what was touched. */
export const touched = { of(tree) {
  const git = (...a) => spawnSync('git', ['-C', tree, '-c', 'core.quotepath=off', ...a], { encoding: 'utf8', maxBuffer: 1 << 28 }).stdout || '';
  const base = git('merge-base', 'origin/main', 'HEAD').trim() || 'HEAD';
  const diff = (...a) => addedLines(git('diff', '-U0', '--no-color', '--no-ext-diff', '--no-renames', '--src-prefix=b/', '--dst-prefix=b/', ...a, base)).map((l) => `${l.file}:${l.line}`);
  const whole = git('ls-files', '--others', '--exclude-standard', '-z').split('\0').filter(Boolean).flatMap((f) => { try { return fs.readFileSync(path.join(tree, f), 'utf8').replace(/\n$/, '').split('\n').map((_, i) => `${f}:${i + 1}`); } catch { return []; /* gone since */ } });
  return new Set([...diff(), ...diff('-R'), ...whole]);
} };
// a cited line, its path from the tree's root or whole, that the change touched
const cites = (ref, trees, read) => trees.some((t) => (read[t] ||= touched.of(t)).has(ref.startsWith(t + path.sep) ? ref.slice(t.length + 1) : ref));
// "nothing" is an answer to what was replaced once it says why (what follows its first stop), whatever line is cited beside it
const NONE = /^\W*(?:nothing|none)\b/i;
const says = (k, line, cited) => { const t = line.slice(line.indexOf(':') + 1); return k === 'Replaced' && NONE.test(t) ? inWords(unfiled(t).match(/(?:[—–:;,.]|\s-\s|\bbecause\b|\bsince\b)([\s\S]*)$/i)?.[1]) : inWords(t) && cited(t.match(FILE_LINE) || []); };
// (a notification wraps the report in tags, its first line on the tag's own. An answer ends at a blank line or at the next one's word)
const OPENS = `\\W*(?:${SET.map(([k]) => k).join('|')})\\W*:`;
export const answered = (text, trees, read = {}) => SET.map(([k]) => k).filter((k) => [...String(text || '').replace(/<\/?[\w-]+>/g, '\n').matchAll(new RegExp(`^\\W*${k}\\W*:[\\s\\S]*?(?=\\n\\s*\\n|\\n${OPENS}|(?![\\s\\S]))`, 'gim'))].some((m) => says(k, m[0], (refs) => refs.some((ref) => cites(ref, trees, read)))));
export const unanswered = (st) => (st.answers ? SET.map(([k]) => k).filter((k) => !st.answers.got.includes(k)) : []);
export function setQuestions(keys = SET.map(([k]) => k)) {
  const md = fs.readFileSync(path.join(HERE, 'standards/toolkit-standard.md'), 'utf8'), q = md.slice(md.indexOf('### 0 · '), md.indexOf('### 1 · ')).replace(/\s+/g, ' ');
  return SET.filter(([k]) => keys.includes(k)).map(([k, re]) => `  ${k}: ${(q.match(re) || [`(toolkit-standard §D 0 no longer asks it)`])[0]}`).join('\n');
}
export const NOTHING = 'in at least three words, or "Replaced: nothing — <why>", the why in three';
/* What a toolkit push hands its reviewers beside the rules: before, promised and now of each number, and the questions. */
export function movesBrief(plan, measure) {
  const piece = pieceOf(plan), { to, changes } = held(piece, measure), now = piece && Object.keys(to).length ? recount(piece) : {};
  return (piece ? `\nThe principles' numbers this piece moves (before, promised, now): ${Object.entries(to).map(([id, n]) => `${id} ${say(piece.before?.[id])}, ${n}, ${say(now[id] || now['*'])}`).join('; ') || `none — ${piece.none || movesOf(measure)?.none || 'its plan says nothing'}`}.${changes.map((c) => ` ${c.line}.`).join('')}` : '')
    + `\nThe reviewers answer these two between them, each on a line opening with its word and naming a file:line the change touched (${NOTHING}); the push waits for both:\n${setQuestions()}`;
}
