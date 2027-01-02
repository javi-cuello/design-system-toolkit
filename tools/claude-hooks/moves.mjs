/*
 * The principles' numbers in a full-size toolkit piece (toolkit-standard §D 0, §D 28), for gates.mjs: the plan's
 * `moves:` line asked before the first edit, recorded once that edit is allowed and held at the push and the close, and
 * the review's hand-over, its two set answers, its hunt for shortcuts, and its answer to each principle, which a stage's
 * exit asks in the same form (tools/shared/status.mjs --exit). `node moves.mjs --form [tree]` prints the whole form a
 * reviewer answers in, for the prompt of the first review.
 * The numbers are principles.mjs's, counted on the work's own tree when one is needed, and kept only on the piece's
 * start record, as what it began from. A count that ran out of time is "not counted": it holds no edit, and it is no pass
 * at the push or the close, where a start still missing is counted on the tree the change began from.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { addedLines, VOCAB } from './loose-ends.mjs';
import { appetiteMs, dated, pieceOf, keepOnPiece, stageOrder, stagesToRun, headText, reportState, shownLines } from './stages.mjs';
import { listOf, nowhere } from '../toolkit-check/principles.mjs';
import { events, fold, heldName, HOLD } from './reports.mjs';
import { PROJECTS } from './owners.mjs';
import { plansDir } from './state-dir.mjs';

const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const TREES = /(\/\.claude\/worktrees\/[^/]+)+$/;
// (a worktree's folder may be gone while its branch is still there to land)
const main = (dir) => { for (const d of [dir, dir.replace(TREES, '')]) try { return fs.realpathSync(d).replace(TREES, ''); } catch { /* the next */ } return ''; };
export const isToolkit = (repo) => !!repo && main(repo) === main(HERE);

const COUNT_MS = 8000; // under the edit hook's 15 s: a hook killed at its timeout lets the call through
const LIST = 'tools/toolkit-check/principles.mjs';
const counted = new Map(); // what this process counted, and the time it took: a hook's counts share the one limit
let spent = 0;
/* Every number of the tree at `root` (`base`: of the one its change began from) → { <id>: { n, of } | { why } }, { '*': { why } }
   where no number came (`late`: it ran out of time), or null where the tree has no reader. `ids`: the only ones counted, as
   all of them together pass the limit; each other counter is there as { unasked }, so a wrong id is still told the right ones.
   An object, so a test counts nothing it does not mean to. */
export const counter = { ms: COUNT_MS, run(root, base = false, ids = null) {
  const file = path.join(root, LIST), only = ids && [...ids].sort().join(','), key = `${base} ${only} ${root}`, late = { '*': { late: true, why: `the count took over ${counter.ms / 1000} s` } };
  if (!fs.existsSync(file)) return null;
  if (counted.has(key)) return counted.get(key);
  if (spent >= counter.ms) return late;
  const from = Date.now(), r = spawnSync(process.execPath, [file, '--json', ...(base ? ['--base'] : []), ...(ids ? ['--only', only] : []), '--root', root], { encoding: 'utf8', timeout: counter.ms - spent });
  spent += Date.now() - from;
  if (r.error?.code === 'ETIMEDOUT') return late;
  let got; try { got = JSON.parse(r.stdout); } catch { got = { '*': { why: String(r.stderr || 'principles.mjs printed no numbers').trim().split('\n')[0] } }; }
  counted.set(key, got);
  return got;
} };
const say = (c) => (!c || c.unasked ? 'not counted' : c.late ? `not counted (${c.why})` : c.why ? `not measured (${c.why})` : `${c.n} of ${c.of}`);
export const numbers = (got) => Object.entries(got || {}).map(([id, c]) => (id === '*' ? say(c) : `${id} ${say(c)}`)).join(', ');

// a reason, or an answer, is in words: three of them, a file's name or a file:line none
const FILE_LINE = /[\w.@/-]+:\d+/g, PATH = /\S*\/\S*|[\w@.-]+\.[a-z]\w{1,4}\b/gi;
const unfiled = (t) => String(t || '').replace(FILE_LINE, '').replace(PATH, '');
const inWords = (t) => (unfiled(t).match(/[a-z]{2,}/gi) || []).length > 2;

// "A1 to 2, C1 to 0" → { A1: 2, C1: 0 }, null when it is not that
const targets = (line) => { const parts = line.split(/[,;]\s*/).filter(Boolean).map((p) => p.trim().match(/^([A-Z]\d+) to (\d+)\.?$/)); return parts.length && parts.every(Boolean) ? Object.fromEntries(parts.map((m) => [m[1], Number(m[2])])) : null; };
/* A card's "<word>: …" lines, a list's or a bold one too, each with the indented lines that carry it on, its markup off. */
const linesOf = (text, word) => [...String(text || '').matchAll(new RegExp(String.raw`^\W*(?:(?:x|\d+)\W+)?${word}\W*:(.*(?:\n[ \t]+\S.*)*)`, 'gim'))].map((m) => m[1].replace(/[*`]/g, '').trim());
// "none — <why>" → the why, null when the line is not one or its why is not in words
const noneOf = (line) => { const why = line.match(/^none\s*[—–:,-]+\s*(\S[^]*)$/i)?.[1]; return why && inWords(why) ? why : null; };
/* The plan's line → { none } | { to: { <id>: n } } | { bad } | null where Measure has none. */
export function movesOf(measure) {
  const line = linesOf(measure, 'moves')[0]?.split('\n')[0].replace(/_/g, '').trim();
  if (line === undefined) return null;
  const none = noneOf(line), to = targets(line);
  return none ? { none } : to ? { to } : { bad: line };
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
  const got = piece?.before || (!piece?.promised && Object.keys(h.to).length ? counter.run(root, false, Object.keys(h.to)) : undefined), now = got?.['*']?.late ? undefined : got;
  // (an id already promised was counted then, or ran late: the push asks it, never each edit)
  const from = piece?.before ? withNew(now, Object.fromEntries(Object.entries(h.to).filter(([id]) => !(id in (piece.promised || {})))), root) : now, grown = from !== now;
  const wrong = from ? unheld(wrongs(Object.fromEntries(Object.entries(h.to).filter(([id]) => !from[id]?.late)), from, piece?.before ? 'at the start' : 'now')) : [];
  if (wrong.length) return wrong;
  // (the edit is never held for a busy machine, and is told what it goes on without)
  const behind = Object.keys(h.to).filter((id) => got?.['*']?.late || from?.[id]?.late);
  if (behind.length) keep.late = `Went on without a start number for ${behind.join(', ')}: ${say({ late: true, why: (got?.['*']?.late ? got['*'] : from[behind[0]]).why })}. The push counts it, on the tree the change began from.`;
  if (!piece?.promised || grown || Object.keys(h.first).some((id) => !(id in piece.promised))) Object.assign(keep, { before: from && asked(from), root: grown ? root : piece?.root || root, promised: h.first, none: piece?.none || said?.none, seen: h.seen });
  return [];
}
/* Who reads the piece's facts already, said before its first edit (report 238a4965): a piece that writes a reader of its own
   beside one that stands learns it from a review, after the build. A place is looked for in the piece's tree, and in the
   checkout that tree is cut from: the piece may be what moves the reader. */
export const READER_LINE = '"reads: <what> — <file:line of the function that reads it already>" or "reads: none — <what was searched, in words>"';
export function readsGaps(claims, root) {
  if (!root || !fs.existsSync(path.join(root, LIST))) return []; // no toolkit file, or a tree from before the list
  const lines = linesOf(claims, 'reads'), ask = `a ${READER_LINE} line under Claims: what the piece reads and who reads it already, so no second reader is written`;
  if (!lines.length) return [ask];
  return lines.flatMap((line) => {
    if (noneOf(line)) return [];
    if (/^none\b/i.test(line)) return [`${ask}; "${line.slice(0, 60)}" does not say what was searched`];
    const cited = citations(line, [root, root.replace(TREES, '')]), wrong = cited.find((c) => c.why);
    return wrong ? [`a "reads:" line that stands; it ${wrong.why}`] : cited.some((c) => c.line) ? [] : [`${ask}; "${line.slice(0, 60)}" names no file:line`];
  });
}
/* A piece's start numbers, with those of a counter its work added since: counted by the tree that has the counter (`root`),
   on the tree its change began from. The same object where none is missing, or that tree has no such counter. */
function withNew(before, to, root) {
  const missing = Object.keys(to).filter((id) => !(id in before) && !before['*']);
  const got = missing.length && root ? counter.run(root, true, missing) || {} : {}, add = missing.filter((id) => (got[id] && !got[id].unasked) || got['*']?.late).map((id) => [id, got[id] || got['*']]);
  return add.length ? { ...before, ...Object.fromEntries(add) } : before;
}
export const keepPromise = (plan, keep) => { if (keep.promised) keepOnPiece(plan, keep); };
const recount = (piece, base, ids) => counter.run([piece.root, HERE].find((r) => r && fs.existsSync(r)), base, ids) || {};
// what is kept of a count: the numbers asked for that came in time
const asked = (got) => Object.fromEntries(Object.entries(got).filter(([, c]) => !c.late && !c.unasked));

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
  let before = piece.before || (judged ? recount(piece, true, Object.keys(h.to)) : {});
  if (judged && piece.before) {
    const from = withNew(before, h.to, root);
    // (one that ran out of time is asked again, never kept; the tree that has the counter is the one counted from here on)
    if (from !== before) { before = from; if (!Object.values(from).some((c) => c.late)) { keepOnPiece(plan, { before, root }); piece = { ...piece, before, root }; } }
  }
  const late = before['*']?.late;
  if (judged && !piece.before && !before['*']) keepOnPiece(plan, { before: asked(before) });
  const now = landed && ids.length ? recount(piece, false, Object.keys(h.to)) : {};
  return [...changeGap(h),
    ...(judged && late ? [`the numbers it began from: ${ids.map(([id]) => id).join(', ')} ${say(before['*'])}, which is no pass; try again`] : judged ? unheld(wrongs(h.to, before, 'at the start')) : []),
    ...(landed ? ids.filter(([id, n]) => !(now[id]?.n <= n)).map(([id, n]) => `the number it promised: ${id} from ${say(before[id])} to ${n}, now ${say(now[id] || now['*'])}; ${now['*']?.late ? 'which is no pass; try again' : 'move it, or say split, park or kill in place of land'}`) : []),
    ...(said === null ? [] : h.changes.filter((c) => c.said && !plain(said).includes(c.line)).map((c) => `its changed promise said in the closing message, as the plan has it: "${c.line}"`))];
}

/* The two set questions, worded once in §D 0, and the line that opens each answer. */
const SET = [['Class', /What class of fault[^?]*\?/], ['Replaced', /What did this add[^?]*\?/]];
/* The lines a tree's change touches, as "file:line": those it has now, those it removed (by their old number), and an
   untracked file whole. With `from` and `to`, those the commits between them touched. An object, like counter, so a test
   says what was touched. */
export const touched = { of(tree, from, to) {
  const git = (...a) => spawnSync('git', ['-C', tree, '-c', 'core.quotepath=off', ...a], { encoding: 'utf8', maxBuffer: 1 << 28 }).stdout || '';
  // (the branch a repo ships from is its own to name: origin's HEAD, else main)
  const base = from || git('merge-base', 'origin/HEAD', 'HEAD').trim() || git('merge-base', 'origin/main', 'HEAD').trim() || 'HEAD';
  const diff = (...a) => addedLines(git('diff', '-U0', '--no-color', '--no-ext-diff', '--no-renames', '--src-prefix=b/', '--dst-prefix=b/', ...a, base, ...(from ? [to] : []))).map((l) => `${l.file}:${l.line}`);
  const whole = from ? [] : git('ls-files', '--others', '--exclude-standard', '-z').split('\0').filter(Boolean).flatMap((f) => { try { return fs.readFileSync(path.join(tree, f), 'utf8').replace(/\n$/, '').split('\n').map((_, i) => `${f}:${i + 1}`); } catch { return []; /* gone since */ } });
  return new Set([...diff(), ...diff('-R'), ...whole]);
},
/* The tree as it stands, untracked files too, as a git tree `of` can start from or end at; '' where git gives none. */
now(tree) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'touched-')), env = { ...process.env, GIT_INDEX_FILE: path.join(dir, 'index') };
  const git = (...a) => spawnSync('git', ['-C', tree, ...a], { encoding: 'utf8', env });
  try {
    // (from the tree's own index, whose file times spare git reading every file again)
    try { fs.copyFileSync(path.resolve(tree, git('rev-parse', '--git-path', 'index').stdout.trim()), env.GIT_INDEX_FILE); } catch { git('read-tree', 'HEAD'); }
    return git('add', '-A').status === 0 ? git('write-tree').stdout.trim() : '';
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
} };
// a cited line, its path from the tree's root or whole, that the change touched
const cites = (ref, trees, read) => trees.some((t) => (read[t] ||= touched.of(t)).has(ref.startsWith(t + path.sep) ? ref.slice(t.length + 1) : ref));
// "nothing" is an answer to what was replaced once it says why (what follows its first stop), whatever line is cited beside it
const NONE = /^\W*(?:nothing|none)\b/i;
const says = (k, line, cited) => { const t = line.slice(line.indexOf(':') + 1); return k === 'Replaced' && NONE.test(t) ? inWords(unfiled(t).match(/(?:[—–:;,.]|\s-\s|\bbecause\b|\bsince\b)([\s\S]*)$/i)?.[1]) : inWords(t) && cited(t.match(FILE_LINE) || []); };
// (a notification wraps the report in tags, its first line on the tag's own. An answer ends at a blank line or at the next one's word)
// (a line that opens a set answer, or the answer on shortcuts (HUNT): either ends the answer before it)
const OPENS = `(?:\\W*(?:${SET.map(([k]) => k).join('|')})\\W*:|\\W*Shortcuts\\b)`;
export const answered = (text, trees, read = {}) => SET.map(([k]) => k).filter((k) => [...shownLines(text).map((l) => l.text).join('\n').replace(/<\/?[\w-]+>/g, '\n').matchAll(new RegExp(`^\\W*${k}\\W*:[\\s\\S]*?(?=\\n\\s*\\n|\\n${OPENS}|(?![\\s\\S]))`, 'gim'))].some((m) => says(k, m[0], (refs) => refs.some((ref) => cites(ref, trees, read)))));
export const unanswered = (st, trees) => SET.map(([k]) => k).filter((k) => trees.some((t) => st.answers?.[t] && !st.answers[t].got.includes(k)));
const asks = (questions) => {
  const md = fs.readFileSync(path.join(HERE, 'standards/toolkit-standard.md'), 'utf8'), q = md.slice(md.indexOf('### 0 · '), md.indexOf('### 1 · ')).replace(/\s+/g, ' ');
  return questions.map(([k, re]) => `  ${k}: ${(q.match(re) || [`(toolkit-standard §D 0 no longer asks it)`])[0]}`).join('\n');
};
export const setQuestions = (keys = SET.map(([k]) => k)) => asks(SET.filter(([k]) => keys.includes(k)));

/* The hunt for a shortcut nobody admits (§D 0, §D 10), asked of every repo's full-size review. Its answer is one JSON
   object after the word "Shortcuts": taken whole, or said back with the reason, and the push waits. */
const huntAsk = () => `${asks([['Shortcuts', /Which shortcut[^?]*\?/]])}
    Answered in JSON after the label, all three lists there, [] for none, and no words beside it: "read", a line the change touched in each changed code file; "found", a row per shortcut; "closed", each row now settled, its "at" and "what" as found, "by" the line that fixed it, "report <id>" (an open one) or "withdrawn: <why it is no shortcut>". Such as:
    Shortcuts: {"read": ["src/a.mjs:12", "src/b.mjs:3"], "found": [{"at": "src/a.mjs:12", "what": "the timeout is raised to 90 s", "fix": "find what is slow"}], "closed": [{"at": "src/b.mjs:3", "what": "the error is swallowed", "by": "src/b.mjs:4"}]}`;
const CODE = new RegExp(VOCAB.files.code);
// a line whose first word is "Shortcuts", past marks, digits and the tags the harness wraps a report in
const HUNT = /^(?:[\d_]|[^\w<\n]|<[^>\n]*>)*Shortcuts\b/im;
/* A report's answers → [{ text, json, keys: how many it writes, tried: it is no mere sentence, why: it is no whole answer }]. */
function huntAnswers(rest) {
  const out = [];
  for (let m; (m = rest.match(HUNT));) {
    rest = rest.slice(m.index + m[0].length);
    const open = rest.slice(0, rest.match(HUNT)?.index).match(/^(?:[^a-z{]|json)*\{|\{\s*"/i), from = open ? open.index + open[0].lastIndexOf('{') : 0;
    let json = null, end = 0;
    for (let i = rest.indexOf('}', from); open && !json && i >= 0; i = rest.indexOf('}', i + 1)) try { json = JSON.parse(rest.slice(from, i + 1).replace(/\s*\n\s*/g, ' ')); end = i + 1; } catch { /* not its last brace */ }
    const after = rest.slice(end).match(/^.*/)[0].replace(/<[^>]*>/g, '');
    out.push({ json, keys: rest.slice(from, end).match(KEY)?.length, tried: !!open, text: `Shortcuts${json ? rest.slice(0, end) + after : rest.match(/^\W*[\s\S]*?(?=\n\s*\n|\s*<\/|$)/)[0]}`,
      why: !json ? 'no whole JSON object follows the word' : /\p{L}/u.test(rest.slice(0, from).replace(/json/i, '') + after) ? 'words stand beside the JSON' : '' });
    rest = rest.slice(end);
  }
  return out;
}
// (a row that is no object lacks every key; its letters are none)
const misfits = (o, keys, fits, where = '') => [...(o && typeof o === 'object' ? Object.keys(o) : []).filter((k) => !keys.includes(k)), ...keys.filter((k) => !fits(o?.[k]))].map((k) => `"${k}" is no key of the form, or is missing or empty${where}`);
const KEY = /"\w+"\s*:/g, ROW = { found: ['at', 'what', 'fix'], closed: ['at', 'what', 'by'] };
const fileOf = (ref) => ref.replace(/:\d+$/, '');
// a file the change removed has its old lines alone
const goneFrom = (repo, change, file) => !fs.existsSync(path.join(repo, file)) && [...change].some((l) => fileOf(l) === file), GONE = 'it is removed, so name one of its old lines';
// every changed code file as it is now, less those `read`, a removed one said to be
const toRead = (repo, read = []) => { const change = touched.of(repo); return [...new Set([...change].map(fileOf))].filter((f) => CODE.test(f) && !read.includes(f)).map((f) => (goneFrom(repo, change, f) ? `${f} (${GONE})` : f)); };
// a hunt as this version keeps it; a new one ({}) and an older shape are one not yet answered
const huntOf = (hunt) => (Array.isArray(hunt.rows) ? hunt : Object.assign(hunt, { said: false, read: [], rows: [], odd: [] }));
/* A report's hunt heard into `hunt`: { said: a whole answer came, read: [<file>], rows: [{ at, what, fix, was: <the tree as it was
   heard>, closed }], odd: [{ text, why, by, others, done }] }. `by`: the ids of the reviewer heard; `all`: every reviewer's so far. What was
   said back is done once its own reviewer, or one launched since, answers whole. `report`: a test's own report store.
   No `by`: the reviewer of another tree, heard for the rows it finds or closes by a whole path alone. */
export function hearHunt(hunt, text, repo, by, all, report) {
  // (a message delivered twice may come back with its marks written as entities)
  const heard = huntAnswers(String(text || '').replace(/&(lt|gt|amp);/g, (_, k) => ({ lt: '<', gt: '>', amp: '&' })[k]));
  if (!heard.length) return;
  huntOf(hunt);
  const place = (ref) => path.relative(repo, path.resolve(repo, ref)), word = createRequire(import.meta.url)('../snapshot/projects.cjs').says, since = {};
  let now;
  const tree = () => (now ??= touched.now(repo)), change = touched.of(repo);
  const settles = (how, open) => (/^withdrawn:/i.test(how) ? how.slice(10).split(/\s+/).filter((w) => /\p{L}/u.test(w)).length > 2
    : /^report [0-9a-f]{8}$/.test(how) ? !judged(`not met — ${how}`, { trees: [], report })
      : open.every(({ was }) => was && tree() && (since[was] ||= touched.of(repo, was, now)).has(place(how))));
  // a row first said in an answer refused on its form keeps the tree it was said at, so the line that fixes it closes it, said again by a review known then: a later one found it anew (1853edf7)
  hunt.refused ||= [];
  const first = (f) => hunt.refused.find((r) => r.at === place(f.at) && r.what === f.what && by.every((id) => r.known.includes(id)));
  // (the same whole answer of one reviewer is one message twice, and finds nothing anew, save what they said again in an answer since sent back; any other finds its rows in the tree as it is)
  const own = by.length > 0, twice = (a) => (hunt.heard ||= []).some((h) => h.text === a.text && (own ? h.by.some((id) => by.includes(id)) : !h.by.length)), out = (r) => place(r.at).split(path.sep)[0] === '..', here = (r) => own || (path.isAbsolute(r.at) && !out(r));
  const take = (a) => {
    const { json, keys } = a, again = twice(a);
    const { read, found, closed } = json;
    // (every fault is said at once: one told at a time costs a round each, report 3eaa3da4)
    const shape = misfits(json, ['read', 'found', 'closed'], Array.isArray);
    if (![read, found, closed].every(Array.isArray)) return shape.join('; ');
    const wrong = [...shape, ...Object.keys(ROW).flatMap((list) => json[list].flatMap((r, i) => misfits(r, ROW[list], word, ` in "${list}" row ${i + 1}`)))];
    // (JSON.parse keeps the last alone. An answer with no other fault has the form's own count; beside one, those written against those kept)
    if (keys !== (wrong.length ? JSON.stringify(json).match(KEY).length : 3 + 3 * (found.length + closed.length))) wrong.push('a key stands twice in one object, or one stands where the form has none');
    if (![...read, ...found, ...closed].length) wrong.push('all three lists are empty');
    if (own) wrong.push(...read.filter((ref) => !word(ref) || !change.has(place(ref))).map((ref) => `"read" names ${JSON.stringify(ref)}, which is no line the change touched${word(ref) && goneFrom(repo, change, fileOf(place(ref))) ? `: ${GONE}` : ''}`));
    const rows = [...hunt.rows], done = [], taken = [];
    // (found again, an open row is as new as this finding, and a closed one is open anew; in an answer that closes it too it is told as what was found)
    for (const f of found.filter((r) => !misfits(r, ROW.found, word).length && here(r))) {
      const at = place(f.at), same = rows.filter((r) => r.at === at && r.what === f.what), is = same.filter((r) => r.fix === f.fix), held = is.find((r) => !r.closed);
      if (same.length && closed.some((c) => word(c?.at) && place(c.at) === at && c.what === f.what)) continue; // (its "fix" said in other words too)
      if (is.length && ((again && !(own && first(f))) || (!own && held))) continue;
      const anew = { ...f, at, was: (own && first(f)?.was) || tree() };
      if (held) rows[rows.indexOf(held)] = anew; else rows.push(anew);
      taken.push(first(f));
    }
    // (another tree's reviewer closes a row it names by its whole path; one that does not stand leaves the row open, and it is listed at that tree's push)
    for (const c of closed.filter((r) => !misfits(r, ROW.closed, word).length && (own || path.isAbsolute(r.at)))) {
      const same = (r) => r.at === place(c.at) && r.what === c.what, kept = own && !rows.some((r) => !r.closed && same(r)) && hunt.refused.findLast(same); // (said again by a later reviewer, it stood then)
      if (kept) rows.push({ at: kept.at, what: kept.what, fix: kept.fix, was: kept.was }); // (found in an answer that was refused, and fixed since: b59d0232)
      const there = rows.filter(same); // (two rows can stand at one line)
      if (!there.length && (!own || out(c))) continue;
      if (!there.length && found.some((f) => misfits(f, ROW.found, word).length && word(f?.at) && place(f.at) === place(c.at) && f.what === c.what)) continue; // (its row was found here and is told of above)
      if (!there.length) { wrong.push(`"closed" names ${c.at}, "${c.what}", which is no row found`); continue; }
      const shut = settles(c.by.trim(), there.filter((r) => !r.closed));
      if (!shut && !own) continue;
      if (!shut) wrong.push(`"${c.by}" does not close ${c.at}: it is no line changed since the row was heard, no open "report <id>", and no "withdrawn: <why>" of three words or more`);
      done.push(...there);
    }
    // (a finding of an answer sent back is never lost without a word)
    const mine = (r) => r.by?.some((id) => by.includes(id)), named = (r) => [...found, ...closed].some((x) => word(x?.at) && place(x.at) === r.at && x.what === r.what);
    for (const r of hunt.refused) if (mine(r) && !named(r)) wrong.push(`"found" of a refused answer held ${r.at}, "${r.what}", which this one leaves out: say it again in "found", or its end in "closed"`);
    if (wrong.length) return wrong.join('; ');
    for (const r of done) r.closed = true;
    // (a reviewer launched since answers for the one sent back: what that one found and nobody named stays open, as a row)
    const after = (r) => own && !mine(r) && !by.some((id) => r.known.includes(id));
    for (const r of hunt.refused) if (after(r) && !named(r)) rows.push({ at: r.at, what: r.what, fix: r.fix, was: r.was });
    hunt.refused = hunt.refused.filter((r) => !taken.includes(r) && !mine(r) && !after(r) && !done.some((d) => d.at === r.at && d.what === r.what));
    Object.assign(hunt, { rows }, own && { said: true, read: [...new Set([...hunt.read, ...read.map((ref) => fileOf(place(ref)))])] });
    return '';
  };
  for (const a of heard) {
    a.why ||= take(a);
    if (!a.why && !twice(a)) hunt.heard.push({ text: a.text, by });
    // (each row that says where and what, its fix missing or not; the same message twice adds none)
    if (own && a.why && Array.isArray(a.json?.found) && !hunt.odd.some((o) => o.text === a.text && o.by.some((id) => by.includes(id)))) hunt.refused.push(...a.json.found.filter((f) => word(f?.at) && word(f.what) && !first(f) && !hunt.rows.some((r) => !r.closed && r.at === place(f.at) && r.what === f.what)).map((f) => ({ at: place(f.at), what: f.what, fix: word(f.fix) ? f.fix : 'not said', was: tree(), by, known: [...all] })));
  }
  if (!by.length) return;
  const whole = heard.some((a) => !a.why), odd = heard.filter((a) => a.why && (a.tried || !whole));
  if (whole) for (const o of hunt.odd) o.done ||= !by.some((id) => o.others.includes(id)) && !odd.some((a) => a.text === o.text);
  for (const a of odd) if (!hunt.odd.some((o) => o.text === a.text && o.by.some((id) => by.includes(id)))) hunt.odd.push({ text: a.text, why: a.why, by, others: all.filter((id) => !by.includes(id)), done: false });
}
/* What the hunt still owes the push, '' for nothing: every changed code file as it is now must have been read. */
export function huntOwed(hunt, repo) {
  const { said, read, rows, odd } = huntOf(hunt), open = rows.filter((r) => !r.closed), back = odd.filter((o) => !o.done), list = (all) => all.map((l) => `\n  - ${l}`).join('');
  const left = said ? toRead(repo, read) : [];
  const owed = [
    !said && !back.length && 'answered no "Shortcuts:" line',
    back.length && `gave ${back.length} "Shortcuts" answer(s) not in the form; the reviewer who sent each, or a fresh one, answers again:${list(back.map((o) => `${o.why}:\n    > ${o.text.replace(/\n/g, '\n    > ')}`))}`,
    open.length && `left ${open.length} shortcut(s) open; build the proper solution of each, or open a report that owns it (${REPORT_HOW}), and have it closed:${list(open.map((r) => `${JSON.stringify(r, ROW.found)}\n    its row in "closed", "by" filled in: ${JSON.stringify({ at: r.at, what: r.what, by: '' })}`))}`,
    left.length && `named no line read in ${left.length} changed code file(s):${list(left)}`,
  ].filter(Boolean);
  return owed.length ? `the review of ${repo} ${owed.join('\nand it ')}\nAsk its reviewer again (SendMessage), or a fresh one whose prompt names it, then push (toolkit-standard §D 10):\n${huntAsk()}` : '';
}
export const NOTHING = 'in at least three words, or "Replaced: nothing — <why>", the why in three';
/* What a toolkit push hands its reviewers beside the rules: before, promised and now of each number, and the questions. */
export function movesBrief(plan, measure) {
  const piece = pieceOf(plan), { to, changes } = held(piece, measure), now = piece && Object.keys(to).length ? recount(piece, false, Object.keys(to)) : {};
  return (piece ? `\nThe principles' numbers this piece moves (before, promised, now): ${Object.entries(to).map(([id, n]) => `${id} ${say(piece.before?.[id])}, ${n}, ${say(now[id] || now['*'])}`).join('; ') || `none — ${piece.none || movesOf(measure)?.none || 'its plan says nothing'}`}.${changes.map((c) => ` ${c.line}.`).join('')}` : '')
    + twoAsked();
}
const twoAsked = () => `\nThe reviewers answer these two between them, each on a line opening with its word and naming a file:line the change touched (${NOTHING}); the push waits for both:\n${setQuestions()}`;

/* The principles answered one by one (§D 0; the person, 2026-12-23: "All work is held accountable on how they applied
   them"): the form a review and a stage's exit share. The letters and names are §D 0's own list, read here. */
const MET = '"<letter>: met — <file:line, or a test file, that shows it>"', PROVEN = '"<letter>: met — <a counter\'s id of that principle, a test §D 0 lists for it, or a test or file:line the reviewed diff touched>", with every number of the letter at 0';
export const ANSWER = MET + ', or "<letter>: not met — report <id>" (an open one), or "<letter>: not met — S<n>" (a stage of the plan not yet done, that owns it)';
// a stage's exit takes no stage alone: what it leaves is a report, held for the stage that builds it
export const EXIT_ANSWER = PROVEN + ', or "<letter>: not met — report <id>", an open one held for a stage of the plan still to run, or, while the plan has one, for a stage of another shared plan whose row names the report (bin/report claim <id>, then ' + HOLD + ')';
export const principleList = (root = HERE) => { try { return listOf(root).map(({ id, name }) => ({ id, name })); } catch { return []; } };
/* A review's answers, one closed reader for every caller: the push gate (a reviewer's report) and a stage's exit (the
   plan's review block). The grammar, whole:
     block      its heading, `### Principles review of <stage> at <commit> (<date>)` at any level, to the next heading as
                high or higher that holds no answer, or the text's end; of a stage's several, a stage has one: a second is an error, so none hides another
     letter     `<letter>: met …` or `<letter>: not met …`, the principle's own name allowed: `<letter> · <name>: met …`
     statement  `<n>.<n>: true|false|not shown — <reason, three words or more>`, in a block only
     either     one a line, a "- " before it allowed, a space after the colon, in plain text (none of ~ * < >)
   A reviewer's report is prose, so there only a line that sets out to answer a letter is judged: it may be bold, sit on a
   notification's tag, and run on to a blank line, a heading, a set answer or the next letter. In a block every line is
   judged. What an HTML comment or a code fence holds is no answer and ends no block. A line judged that does not fit is
   an error, said by its line, never dropped. A line that answers two letters answers neither. Outside a plan's block a note
   is its reader's to weigh: there only a line with a verdict (met, not met, fails), or an area said clean or read, is an answer gone astray. */
const CLOSED = 'a note goes under a heading of its own';
const HEADING = /^ {0,3}(#{1,6})\s+(.*)$/, STATEMENT = /^(?:- )?(\d+\.\d+): (true|false|not shown) — (\S.*)$/;
const SAYS = /\d+\.\d+: (?:true|false|not shown)\b/i, MARKS = /[~*<>]/;
export const REASON = 'who tried what, and what they saw';
const reasoned = (t) => (t.match(/\p{L}{2,}/gu) || []).length > 2 && !t.includes(REASON);
/* A line that sets out to answer a letter, in a report and a plan alike: the letters it names ("AB"), or ''. By how it opens, so a sentence
   that says "not met" on its way is prose, and prose is for its reader: a list's mark, a table's, a number or "Principle", the letter
   (more than one: "A and B"), then a colon, a dash or a table's mark with a verdict after it, or the verdict itself. */
const OPENING = /^\W*(?:\d+[.)]\s+)?(?:principles?\s+)?([A-Za-z])(?!['’\w])(?!-(?![A-Z]\b))((?:\s*(?:,\s*(?:and\b|or\b|&)?|&|and\b|or\b|to\b|\/|[–-])\s*[A-Z](?![\w'’-]))*)(.*)$/i, VERDICT = /(?<![\w-])(?:un)?met\b|\bfail(?:s|ed)?\b/i;
const sets = (l) => {
  const m = l.match(OPENING); if (!m) return '';
  const [, id, more, rest] = m, marked = /^\W*(?:·[^:|]*)?(?::|\||\s[—–-]\s|\()/.test(rest) && VERDICT.test(rest.split(/\s+/).slice(0, 8).join(' '));
  return marked || /^\W*(?:is|are)(?:n['’]t)?\s+(?:[\w-]+\s+){0,3}met\b/i.test(rest) || /^\W*(?:not\W+met\b|unmet\b|fails?\b(?!-)|met\s*(?:[—–:(,.;-]|$))/i.test(rest) ? lettersOf(id + more) : '';
};
/* The letters a run of them names, a range ("A–C", "A to C") every one between: "ABC". */
const lettersOf = (t) => [...t.toUpperCase().replace(/\b([A-Z])\s*(?:TO\b|[–-])\s*([A-Z])\b/g, (_, a, b) => Array.from({ length: Math.max(1, b.charCodeAt(0) - a.charCodeAt(0) + 1) }, (__, i) => String.fromCharCode(a.charCodeAt(0) + i)).join(' ')).matchAll(/\b[A-Z]\b/g)].join('');
const SET_IN = /^(?: {4}|\t)/, INDENTED = 'indented as code, where nothing is an answer';
// (a report's line that opens with a principle's letter and a colon or a dash is an answer in words of its own, whatever it says)
const opensWith = (l, list) => { const m = l.match(/^\W*(?:\d+[.)]\s+)?([A-Z])(?:\s*·[^:]*)?\W*?(?::|\s[—–-])\s/); return m && list.some((p) => p.id === m[1]) ? m[1] : ''; };
// (a line without the marks a report may set it in, by which it is judged whatever it is shown with)
const unmarked = (l) => l.replace(/\*\*/g, '').replace(/^(\s*)\* /, '$1- ');
/* The letters answered inside another letter's line ("A: met — x:1; B: not met — …"): what each says would go unheard. */
const within = (said, list) => [...said.matchAll(/(?<![\w-])([A-Z])(?:\s*·[^:;]*)?:\s*(?:not\s+)?met\b/g)].map((m) => m[1]).filter((id) => list.some((p) => p.id === id));
const answersOne = (l) => !!sets(l) || SAYS.test(l) || /^\W*\d+\.\d+\W*[:.]?\W*(?:true|false|not shown)\b/i.test(l);
function letterOf(l, list) {
  const m = l.match(/^ {0,3}(?:- )?([A-Z])(?: · ([^:]+))?: +((?:not )?met(?: [—–-](?: .*)?)?)$/), p = m && list.find((x) => x.id === m[1]);
  if (m) return !p ? { why: `${m[1]} is no principle's letter` } : m[2] && m[2] !== p.name ? { why: `${p.id} is "${p.name}"` } : { id: p.id, said: m[3].trim() };
  return { why: /^[^:]*:(?:not )?met\b/i.test(l) ? 'no space after the colon' : 'not written "<letter>: met — …" or "<letter>: not met — …"' };
}
/* → { letters: { <letter>: [what follows the colon] }, statements: [{ id, answer, saw, n }], errors: [{ n, line, why, id }] }, `id` the
   letter a line set out to answer. `statements`: the ids there are, which makes it a block, every line of it judged. */
export function readReview(text, { list = principleList(), statements = null, first = 1 } = {}) {
  const out = { letters: {}, statements: [], errors: [] };
  let last = null;
  for (const { n, raw, text: shown, hid } of shownLines(text, first)) {
    // (four spaces or a tab make a line a code block, as a fence does)
    if (statements && raw.trim() && SET_IN.test(raw)) { out.errors.push({ n, line: raw.trim(), why: INDENTED, id: sets(raw)[0] || '' }); continue; }
    const letter = (l) => sets(unmarked(l)) || (statements ? '' : opensWith(unmarked(l), list));
    const err = (why, l = raw, id = letter(l)) => { last = null; for (const one of id || ['']) out.errors.push({ n, line: l.trim(), why, id: one }); };
    const both = (got, l = raw) => { const more = within(got.said, list); for (const id of more.length ? [got.id, ...more] : []) err('two letters answered in one line, which answers neither', l, id); return more.length > 0; };
    if (!raw.trim()) { last = null; continue; }
    if (statements) {
      const l = raw.trim(), said = l.match(STATEMENT);
      if (hid) err(`inside ${hid}, where nothing is an answer`);
      else if (HEADING.test(raw)) err(`a heading inside the block: ${CLOSED}, as high as the block's`);
      else if (MARKS.test(l)) err('not plain text (none of ~ * < >)');
      else if (said) {
        if (!statements.includes(said[1])) err(`${said[1]} is no statement of the mission`);
        else if (!reasoned(said[3])) err(`its reason says nothing: "${REASON}", in three words or more`);
        else if (SAYS.test(said[3])) err('a second answer inside it');
        else out.statements.push({ id: said[1], answer: said[2], saw: said[3], n });
      } else if (sets(l)) {
        const got = letterOf(l, list);
        if (got.why) err(got.why); else if (both(got)) continue; else if (SAYS.test(l)) err('a second answer inside it'); else if (out.letters[got.id]) err(`a second answer for ${got.id}`); else out.letters[got.id] = [got.said];
      } else err(/^\W*\d+\.\d+/.test(l) ? `not written "<id>: true|false|not shown — <${REASON}>"${/^(?:- )?\d+\.\d+:\S/.test(l) ? ', no space after the colon' : ''}` : `neither a letter's answer nor a statement's: ${CLOSED}`);
      continue;
    }
    if (hid) { if (letter(raw)) err(`inside ${hid}, where nothing is an answer`); last = null; continue; }
    for (const part of shown.split(/<\/?[\w-]+>/).filter((x) => x.trim())) {
      const l = unmarked(part);
      if (!letter(l)) { if (HEADING.test(l) || answersOne(l) || new RegExp(`^${OPENS}`, 'i').test(l)) last = null; else if (last) last[last.length - 1] += `\n${part}`; continue; }
      const got = l.includes('~~') ? { why: 'struck through' } : letterOf(l, list);
      if (got.why) err(got.why, part); else if (!both(got, part)) (last = out.letters[got.id] ||= []).push(got.said);
    }
  }
  return out;
}
export const errorLine = (e) => `line ${e.n}, "${e.line.slice(0, 120)}": ${e.why}`;
/* What a principles review may hold beside its answers: `<counter>: moved by <sha> — <why it is not this stage's>` and `Its commits: <shas>|none`,
   each shown and on a line of its own. They are the exit's to hold to the facts (status.mjs movedBy), and stand blank in the body. */
const BESIDE = /^(?:[A-Z]\d+: moved by\b|Its commits:)/;
/* A plan's review of `stage` → { block: { at, date, body, first: its body's first line, beside: those lines } | null, errors }: what no block holds and would else go unsaid, a
   heading of its own that does not read, and an answer that stands in no block, under any heading but another stage's review. */
export function reviewBlock(text, stage, title = REVIEW) {
  const kind = title === REVIEW ? 'review' : 'sweep', answers = (l) => answersOne(l) || (title === SWEEP && AREA.test(l));
  const lines = shownLines(text), blocks = [], errors = [], inside = new Set(), of = new RegExp(`(?<![\\w-])${stage}(?!\\w)`, 'i'), own = (h) => (blockNamed(h) === title && of.test(h)) || (new RegExp(`^${title}`, 'i').test(h) && !/(?<![\w-])S\d/.test(h));
  const beside = (l) => title === REVIEW && !l.hid && BESIDE.test(l.text.trim());
  const strays = (l) => (title === REVIEW ? answersOne(l) : AREA.test(l) && /\bclean\b|\bleft\b|\bread by\b/i.test(l)); // ("docs: …" opens a note too)
  const err = (l, why) => errors.push({ n: l.n, line: l.raw.trim(), why, id: sets(l.raw)[0] || '' });
  const ends = (i, depth) => { const k = lines.findIndex((x, j) => { const g = j > i && !x.hid && x.text.match(HEADING); return !!g && g[1].length <= depth && !answers(g[2]); }); return k < 0 ? lines.length : k; };
  lines.forEach((l, i) => {
    const h = (l.hid ? l.raw.replace(/<!--\s*/, '') : l.text).match(HEADING);
    if (!h) return;
    const m = h[2].match(/^(Principles review|Exit sweep) of (S\d+[a-z]?) at ([0-9a-f]{7,40}) \((\d{4}-\d{2}-\d{2})\)\s*$/), end = ends(i, h[1].length);
    if (m && !l.hid) for (let j = i; j < end; j++) inside.add(j);
    if (!own(h[2])) return;
    if (l.hid) return void err(l, `a ${kind} inside ${l.hid}, where nothing is an answer`);
    if (!m || m[1] !== title || Number.isNaN(Date.parse(m[4]))) return void err(l, `a ${kind}'s heading is "### ${title} of ${stage} at <commit> (<yyyy-mm-dd>)"`);
    // (what follows its label holds no second answer: the line stands blank in the body, and that one would be lost)
    for (const x of lines.slice(i + 1, end)) if (beside(x) && /(?<![\w-])(?:[A-Z]\d*\W{0,4}\s(?:met|not met|moved by)\b|Its commits:)|\bnot met\b|(?<!\w)\d+\.\d+: (?:true|false|not shown)\b/i.test(x.text.trim().replace(BESIDE, ''))) err(x, 'two answers on one line: write each on its own');
    blocks.push({ at: m[3], date: m[4], first: l.n + 1, body: lines.slice(i + 1, end).map((x) => (beside(x) ? '' : x.raw)).join('\n'), beside: lines.slice(i + 1, end).filter(beside).map((x) => x.text.trim()) });
  });
  const [got, ...more] = blocks;
  // (one read and the others not would hide what those say, whichever is taken)
  for (const b of more) err(lines[b.first - 2], `a second ${kind} of ${stage}, beside line ${got.first - 1}'s: one stands, written in place of the old one`);
  let under = null; // the heading a line stands under, `said` where what it holds is said by it: one refused above, or another stage's
  lines.forEach((l, i) => {
    const h = !l.hid && l.text.match(HEADING);
    if (h) under = { n: l.n, said: own(h[2]) || /\b(?:review|sweep)/i.test(h[2]) && /(?<![\w-])S\d+[a-z]?(?!\w)/.test(h[2]) && !of.test(h[2]) };
    else if (!l.hid && !inside.has(i) && !(under && under.said) && strays(l.text)) err(l, `an answer in no ${kind}, under ${under ? `the heading at line ${under.n}` : 'no heading'}`);
  });
  return { block: got || null, errors };
}
/* A stage's exit sweep (toolkit-standard §D 28; the person, 2026-12-24: "all needs to be rechecked for loose ends and hacks before
   exiting a phase"; 2026-12-25: "one full read, then a check of the fixes only"): all the stage put on main read once, area by area, by
   readers who did not write it, then only what came after. `hacks` is the whole diff read once more for shortcuts and workarounds nobody
   admitted, whatever file they are in. Its block is `### Exit sweep of <stage> at <commit> (<date>)`, the commit the full read's, in
   reviewBlock's grammar, and holds these lines and nothing else, each in plain text:
     full read   `<area>: clean — read by agent <id>: <what was read>`, or `<area>: <n> left — read by agent <id>: <find>; <find>`: one an area
     short read  `fixes at <commit>: ` and the same: the whole diff since the read before it, whatever is in it, and each find that read
                 left. Owed where a read left a find or a commit of the stage came after it; the last one is clean.
   What was read, and each find, is three words or more, and the finds are as many as the line says. The id is the one its Agent call gave:
   an agent of a read-only kind, whose transcript is on this machine (`reader`), who began after the commit it read (`since`), and whose own
   last report on it has the line the plan has, "<area>: clean" or "<area>: <n> left, <find>; <find>" ("fixes:" for a short read), the finds
   together being that line's words, all of them and no other: the plan's word for it is never enough. Its task holds "sweep of <stage> at <commit>" and the area; a short read's, "sweep of <stage> at <commit> since <commit>",
   "fixes" and each find it checks, word for word, and its reader read nothing of this sweep before. Whether its words are true is the reader's
   to judge. → the reasons it does not stand, [] where it does; `full`: of the full read alone; `early`: why the full read's commit
   does not hold the stage's work up to when its first reader was asked, given that time (status.mjs earlyRead). */
/* Which of the two blocks a heading means, by how it opens ('' for neither), the stage before it or after: "Principles review", a review of
   the principles or "at <commit>", "Exit sweep". One that names them on its way ("Notes on the sweep of S0") is of another matter. */
const blockNamed = (h) => { const t = h.replace(/^\W*(?:S\d+[a-z]?\b\W*(?:s\s+)?)?(?:the\s+)?/i, ''); return /^(?:exit\W+)?sweep\b/i.test(t) ? SWEEP : /^principles?\W+review|^review\b.*(?:\bprinciple|\bat [0-9a-f]{7,40}\b)/i.test(t) ? REVIEW : ''; };
const REVIEW = 'Principles review';
export const SWEEP = 'Exit sweep', SWEPT = ['hacks', 'code', 'tests', 'docs', 'changelogs', 'commits', 'waivers'];
const READ = 'what was read, file by file or commit by commit', AREA = new RegExp(`^\\W*(?:${SWEPT.join('|')}|fixes at [0-9a-f]+)\\b\\W*:`, 'i');
export const SWEPT_BY = `clean — read by agent <id>: <${READ}>`;
export const LEFT_BY = '<n> left — read by agent <id>: <find>; <find>';
/* The commits a sweep read, in the order it says them: the full read's, then each short read's. */
export const sweepReads = ({ body, first = 1, at }) => [at, ...shownLines(body, first).filter((l) => !l.hid).map((l) => (l.raw.match(/^ {0,3}(?:- )?fixes at ([0-9a-f]{7,40}):/) || [])[1]).filter(Boolean)];
/* An agent by its id, from what Claude Code keeps of it (<project>/<session>/subagents/agent-<id>.jsonl, its .meta.json beside it) →
   { kind, began, asked, reports }, or null where this machine holds none. `began` and `asked`, when it was sent its task and the task's words:
   its first message; `reports`, each it handed back that was taken, oldest first (one refused is none; where it handed none back, the last words it wrote, never those on its way). A line before it may be a copy of its session's, older than the agent. */
export function readerOf(id, projects = PROJECTS()) {
  const list = (d) => { try { return fs.readdirSync(d, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => path.join(d, e.name)); } catch { return []; } };
  const at = list(projects).flatMap(list).map((s) => path.join(s, 'subagents', `agent-${id}`)).find((f) => fs.existsSync(`${f}.jsonl`));
  if (!at) return null;
  const json = (t) => { try { return JSON.parse(t) || {}; } catch { return {}; } }, kept = (end) => (fs.existsSync(at + end) ? fs.readFileSync(at + end, 'utf8') : '');
  const lines = kept('.jsonl').split('\n').map(json), first = lines.find((x) => x.type === 'user') || {}, words = first.message?.content || '';
  const parts = lines.flatMap((x) => (Array.isArray(x.message?.content) ? x.message.content : []).map((c) => ({ ...c, by: x.type }))), refused = new Set(parts.filter((c) => c.type === 'tool_result' && c.is_error).map((c) => c.tool_use_id));
  const own = parts.filter((c) => c.by === 'assistant'), back = own.filter((c) => c.type === 'tool_use' && c.name === 'SubagentHandback');
  const reports = back.length ? back.filter((c) => !refused.has(c.id)).map((c) => String(c.input?.message || '')) : own.filter((c) => c.type === 'text').slice(-1).map((c) => c.text);
  return { kind: json(kept('.meta.json')).agentType || '', began: first.timestamp || '', asked: typeof words === 'string' ? words : JSON.stringify(words), reports };
}
export const ONLY_READ = ['Explore', 'Plan']; // Claude Code's agents with no tool that edits a file, though both have a shell (code.claude.com/docs/en/sub-agents)
const asWords = (t) => ` ${t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
/* One commit, by two names of it: either may be the longer. */
const sameSha = (a, b) => { const n = Math.min(a.length, b.length); return a.slice(0, n) === b.slice(0, n); };
/* Why the agent `id` is no reader of `area` at `at`, whose line in the plan says `said`; `own`, the finds it lists; `from` and `finds`, a short read's: the read before it, and what that left. */
function notFresh(id, { since, reader, stage, at, area, said, own = [], from = '', finds = [] }) {
  const r = reader(id), sweep = `sweep of ${stage} at ${at}${from && ` since ${from}`}`;
  if (!r) return `agent ${id} has no transcript on this machine: the id its Agent call gave, on the machine it ran on`;
  if (!ONLY_READ.includes(r.kind)) return `agent ${id} is ${r.kind ? `a ${r.kind} agent` : 'of no kind its record says'}: a reader is ${ONLY_READ.join(' or ')}, which has no tool that edits a file`;
  // (its task says which sweep it is: a stage's name and an area's word stand in many a brief that is none, and a short read is no full one)
  const same = [...r.asked.matchAll(/\bsweep of (S\d+[a-z]?) at ([0-9a-f]{7,40})\b(?: since ([0-9a-f]{7,40})\b)?/gi)].some(([, of, on, after = '']) => of.toLowerCase() === stage.toLowerCase() && sameSha(on, at) && (from ? !!after && sameSha(after, from) : !after));
  if (!same) return `agent ${id} was not sent this sweep: its task says "${sweep}" nowhere`;
  if (!new RegExp(`(?<![\\w-])${area}(?![\\w-])`, 'i').test(r.asked)) return `agent ${id} was not asked to read ${area}: its task does not name it`;
  const untold = finds.find((f) => !asWords(r.asked).includes(asWords(f)));
  if (untold) return `agent ${id} was not asked whether "${untold.slice(0, 120)}" is fixed: its task holds each find of the read before it, word for word`;
  if (since && !(Date.parse(r.began) >= Date.parse(since))) return `agent ${id} began ${r.began || 'at no time its transcript says'}, before the commit this sweep is of (${since})`;
  // (its marks of emphasis are no words of it; a _ inside a name is the name's)
  const its = (t) => t.split('\n').map((l) => l.replace(/[*`#>]|(?<![\p{L}\p{N}])_+|_+(?![\p{L}\p{N}])/gu, '').trim().replace(/^- /, '')).filter((l) => new RegExp(`^${area}\\s*:`, 'i').test(l)), report = (r.reports || []).filter((t) => its(t).length).at(-1) || '', lines = its(report);
  // (words after "clean" are a find; after "<n> left", what they are)
  const not = lines.find((l) => l !== `${area}: ${said}` && (said === 'clean' || !new RegExp(`^${area}: ${said}(?![\\w-])`).test(l)));
  // (the finds together are the reader's own line: words from elsewhere in its report would stand in place of a find it left)
  const other = own.length && !not && lines.find((l) => asWords(l.slice(`${area}: ${said}`.length)) !== asWords(own.join(' '))), unsaid = other && own.find((f) => !asWords(other).includes(asWords(f)));
  return !lines.length ? `agent ${id} reported nothing of ${area}: its report has no line "${area}: ${said}"` : not ? `agent ${id} did not find ${area} ${said}: it reported "${not.slice(0, 120)}"` : unsaid ? `agent ${id} did not report "${unsaid.slice(0, 120)}": each find is written as its report says it, word for word, on its line "${other.slice(0, 120)}"` : other ? `agent ${id} reported more of ${area} than is written: its line is "${other.slice(0, 300)}", and the finds together are that line, word for word` : '';
}
// A line's finds, split on each ';' outside a quote ("…", “…” or `…`): a find that quotes a row word for word keeps its ';' (report 3e7a1a98)
const findsIn = (line) => line.match(/(?:"[^"]*"|“[^”]*”|`[^`]*`|[^;"“`]|["“`])+/g)?.map((x) => x.trim()).filter(Boolean) || [];
export function sweepFaults({ body, first = 1, since = null, stage, at, reader: find = readerOf, full = false, early = null }) {
  const met = new Map(), why = [], used = new Set(), found = [], short = [], read = new Map();
  // (one agent may read every area: its transcript is read once)
  const reader = (id) => { if (!read.has(id)) read.set(id, find(id)); return read.get(id); };
  // a line that reads → { said, who, finds }, or why it does not
  const lineOf = (l, m) => {
    const who = m[2].match(/^agent ([0-9a-f]{8,})$/), said = m[1], finds = said === 'clean' ? [] : findsIn(m[3]);
    if (!who) return { why: 'names no reader: "read by agent <id>", the id of the agent that read it, who wrote none of it' };
    if (!reasoned(m[3]) || m[3].includes(READ)) return { why: 'does not say what was read, in three words or more' };
    if (finds.length && (finds.length !== parseInt(said, 10) || !finds.every(reasoned))) return { why: `lists ${finds.length} find(s) and says ${said}: each, in three words or more, with a ";" between` };
    if (new Set(finds.map(asWords)).size < finds.length) return { why: 'lists one find twice' };
    return { said, who: who[1], finds };
  };
  for (const { n, raw, hid } of shownLines(body, first)) {
    const l = raw.trim(), err = (w) => why.push(errorLine({ n, line: l, why: w }));
    if (!l) continue;
    const m = l.match(/^(?:- )?(?:[a-z]+|fixes at [0-9a-f]{7,40}): (clean|[1-9]\d* left) — read by ([^:]+): (\S.*)$/), fix = (l.match(/^(?:- )?fixes at ([0-9a-f]{7,40}):/) || [])[1], area = fix ? 'fixes' : (l.match(/^(?:- )?([a-z]+):/) || [])[1];
    if (hid) err(`inside ${hid}, where nothing is an answer`);
    else if (SET_IN.test(raw)) err(INDENTED);
    else if (met.has(area)) err(`a second answer for ${area}, beside line ${met.get(area)}`);
    else if (MARKS.test(l) || !m) { if (SWEPT.includes(area)) met.set(area, n); if (fix) short.push({ at: fix, err }); err(MARKS.test(l) ? 'not plain text (none of ~ * < >)' : `not written "<area>: ${SWEPT_BY}", or "${LEFT_BY}"`); }
    else if (!fix && !SWEPT.includes(area)) err(`${area} is no area of a sweep (${SWEPT.join(', ')})`);
    else {
      const got = lineOf(l, m);
      if (fix) short.push({ at: fix, err, ...got }); else { met.set(area, n); found.push(...(got.finds || [])); }
      const old = got.why || (fix ? '' : notFresh(got.who, { since: since?.(at), reader, stage, at, area, said: got.said, own: got.finds }));
      if (old) err(old); else if (!fix) used.add(got.who);
    }
  }
  why.push(...SWEPT.filter((a) => !met.has(a)).map((a) => `${a}: no line`));
  const began = [...used].map((id) => Date.parse(reader(id).began)).filter(Boolean);
  if (began.length) why.push(...(early?.(Math.min(...began)) || []));
  if (full) return why;
  // each short read, after the one before it: what that left, and all that came since
  let from = at, finds = found;
  for (const s of short) {
    const old = !s.who ? '' : used.has(s.who) ? `agent ${s.who} read this sweep before: a short read is a fresh reader's` : notFresh(s.who, { since: since?.(s.at), reader, stage, at: s.at, area: 'fixes', said: s.said, own: s.finds, from, finds });
    if (old) s.err(old);
    used.add(s.who); from = s.at; finds = s.finds || [];
  }
  if (finds.length) why.push(`${finds.length} find(s) of the read at ${from} no reader has seen fixed: "${finds[0].slice(0, 120)}"`);
  return why;
}
/* A reviewer's report, for the gate that keeps what was heard: { <letter>: [its answers] }. A letter with a line that does not read
   has that line's error in place of its answers, so it is asked again; a hidden line counts only where nothing else answers. */
export const UNREAD = 'unread: ';
export function principleAnswers(text, list = principleList(), first = 1) {
  const { letters, errors } = readReview(text, { list, first }), out = { ...letters };
  // (one report that says both of a letter has not answered it)
  for (const [id, said] of Object.entries(letters)) if (said.some((x) => /^not/i.test(x)) && said.some((x) => !/^not/i.test(x))) out[id] = [`${UNREAD}met and not met, both in one report`];
  for (const quiet of [false, true]) for (const e of errors.filter((x) => x.id && x.why.startsWith('inside ') === quiet)) {
    if (quiet && letters[e.id]) continue;
    out[e.id] = [...(out[e.id] || []).filter((x) => x.startsWith(UNREAD)), UNREAD + errorLine(e)];
  }
  return out;
}
export const TEST_FILE = /(^|\/)(test-[^/]+|[^/]+\.(test|spec)\.[^/]+|tests\/cases\.md)$/;
/* The places an answer cites, a file:line or a test file, each with why it does not stand ('' where it does), read in the
   trees reviewed or by its whole path. */
export function citations(said, trees) {
  const read = (f) => { for (const at of path.isAbsolute(f) ? [f] : trees.map((t) => path.join(t, f))) try { return fs.readFileSync(at, 'utf8'); } catch { /* not in this tree */ } return null; };
  const out = [];
  for (const raw of said.split(/[\s`"'<>,;|]+|\]\(|—|–/)) {
    // (a path may hold brackets of its own, a route's "(site)/[slug]": taken whole first, then without those around it)
    const word = raw.replace(/[.:!?]+$/, ''), bare = word.replace(/^[([*_]+/, '').replace(/[)\]*_.]+$/, '');
    if (!word || word.includes('://')) continue;
    const tries = [...new Set([word, bare])].map((w) => { const m = w.match(/^(.+?):(\d+)(?!.*:\d)/); return m ? { file: m[1].replace(/^~(?=\/)/, process.env.HOME || '~'), line: Number(m[2]) } : { file: w }; }).filter((c) => (c.line === undefined ? TEST_FILE.test(c.file) : /[a-z]/i.test(c.file)));
    if (!tries.length) continue;
    const found = tries.map((c) => ({ ...c, text: read(c.file) })).find((c) => c.text !== null), { file, line } = found || tries.at(-1);
    if (!found && !/[./]/.test(file)) continue; // "Class:3" is no path
    const lines = found ? found.text.replace(/\n$/, '').split('\n').length : 0;
    out.push({ file, line, why: !found ? `cites ${file}${line === undefined ? '' : `:${line}`}, which does not exist in ${trees.join(' or ')}` : line !== undefined && (line < 1 || line > lines) ? `cites ${file}:${line}, and that file has ${lines} line(s)` : '' });
  }
  return out;
}
/* The plan's stages that may still own a principle not met: not done, and not `but`. */
export const openStages = (text, plan, but) => (text ? stageOrder(text, plan).stages.filter((s) => !s.done && s.id !== but).map((s) => s.id) : []);
/* The stage a report's hold names, '' where it is held for none. */
export const heldStage = (id) => heldName(fold(events()).get(id));
/* Does a stage still to run of another shared plan own this debt? Where its own row there names the report, so a stage nobody
   told owns nothing; in any cell but Needs, which names what a stage waits on, not what it pays. Never for a plan's last stage: with nothing of its own left to run, a plan settles what it owes. */
export const ownedElsewhere = (text, plan, stage) => (report, held) => openStages(text, plan, stage).length > 0 && !stageOrder(text, plan).stages.some((s) => s.id === held)
  && (stagesToRun({ shared: true }).get(held) || []).map((f) => path.join(plansDir(), f))
    .some((p) => stageOrder(headText(fs.readFileSync(p, 'utf8')), p).stages.some((s) => s.id === held && Object.entries(s.row.cells).some(([k, v]) => !/^\W*needs/i.test(k) && String(v).includes(report))));
/* Why one answer does not stand, '' when it does. `held`, a stage's exit's alone: gives the stage a report is held for,
   and "not met" then stands only on an open report held for one of `stages`, or for one that `elsewhere` says owns it (ownedElsewhere). `diff`, the [from, to] an exit's review
   read: "met" then speaks for the whole principle `id`. It stands where each of its numbers (`now`, principles.mjs's at
   this commit) holds no bad item, and on what shows it: a counter of its own that has a number, a test the list names for
   one of its parts, or a test or a line that diff touched. A part nothing here can measure holds no letter back and shows none met.
   `excused`: the numbers the review set at another commit's door, by facts that hold (status.mjs movedBy). */
export function judged(said, { trees, stages = [], elsewhere = null, report = reportState, held = null, diff = null, id = '', now = {}, excused = [] }) {
  if (said.startsWith(UNREAD)) return said;
  const cited = citations(said, trees), wrong = cited.find((c) => c.why);
  if (wrong) return wrong.why;
  if (diff && !/^not/i.test(said)) {
    const parts = trees.flatMap((t) => listOf(t)).filter((p) => p.id === id).flatMap((p) => p.parts), ids = [...new Set(parts.map((x) => x.id).filter(Boolean))], tests = new Set(parts.map((x) => x.test)), read = {};
    const bad = ids.filter((x) => !excused.includes(x) && now[x]?.n !== 0 && !nowhere(now[x]));
    if (bad.length) return `says met, and ${bad.map((x) => `${x} is ${say(now[x])}`).join(', ')}: "${id}: not met — report <id>"`;
    const own = (said.match(/\b[A-Z]\d+\b/g) || []).filter((x) => ids.includes(x) && now[x].n === 0);
    if (own.some((x) => now[x].of > 0)) return '';
    const shows = (c, t) => { const file = path.isAbsolute(c.file) ? path.relative(t, c.file) : c.file, lines = () => (read[t] ||= touched.of(t, ...diff)); return TEST_FILE.test(file) ? tests.has(file) || [...lines()].some((l) => l.startsWith(`${file}:`)) : lines().has(`${file}:${c.line}`); };
    if (cited.some((c) => trees.some((t) => shows(c, t)))) return '';
    if (own.length) return `says met by ${own.join(', ')}, which is 0 of 0: nothing was judged`;
    return cited.length ? `cites ${cited.map((c) => (c.line === undefined ? c.file : `${c.file}:${c.line}`)).join(', ')}, which the reviewed diff did not touch and §D 0 does not list for ${id}, and no measured counter of its own` : 'says met and names no measured counter of its own, no test and no line of the reviewed diff';
  }
  if (!/^not/i.test(said)) return cited.length ? '' : 'says met and names no file:line and no test file';
  const ids = [...said.matchAll(/\breport\W+([0-9a-f]{8})\b/gi)].map((m) => m[1].toLowerCase()), owners = said.match(/\bS\d+[a-z]?\b/g) || [];
  const open = ids.filter((id) => ['open', 'routed', 'unread'].includes(report(id)));
  if (held ? open.some((id) => stages.includes(held(id)) || elsewhere?.(id, held(id))) : open.length || owners.some((s) => stages.includes(s))) return '';
  if (ids.length && !open.length) return `says not met and report ${ids.join(', ')} is not open`;
  if (held) return open.length ? `says not met and report ${open.join(', ')} is held for no stage of the plan still to run${stages.length ? ` (${stages.join(', ')})` : ''}, nor for one whose row in another shared plan names it` : 'says not met and names no open report';
  return owners.length ? `says not met and ${owners.join(', ')} is no stage of the plan still to run${stages.length ? ` (${stages.join(', ')})` : ''}` : 'says not met and names no open report and no stage that owns it';
}
/* What each principle lacks → [{ id, name, why }]. `said`: principleAnswers' shape, or true for one already judged; one
   answer that stands is enough. A line of a letter the list has not is said beside each one with no answer. */
export const principleGaps = (said, on, list = principleList()) => list.flatMap(({ id, name }) => {
  const whys = said[id] === true ? [''] : (said[id] || []).map((t) => judged(t, { ...on, id })), stray = Object.entries(said).filter(([k]) => !list.some((p) => p.id === k)).flatMap(([, v]) => v);
  return whys.includes('') ? [] : [{ id, name, why: whys.at(-1) || ['no answer', ...stray].join('; ') }];
});
export const REPORT_HOW = `${path.join(HERE, 'bin/report')} open --where <toolkit file> --repro "<command>" --expected "…" --actual "…"`;
export const NO_LIST = `toolkit-standard §D 0 lists no principle in ${HERE}: its "### 0 · " heading and its "- **A · …**" lines are what every answer is asked from; put them back`;
export const principlesBrief = (list = principleList()) => `\nThe reviewers answer the principles between them, each on a line of its own, and the push waits for every one (toolkit-standard §D 0): ${ANSWER}.\n${list.map((p) => `  ${p.id} · ${p.name}`).join('\n')}\nEach also hunts for a shortcut nobody admits, and the push waits for the answer and for every row (§D 10):\n${huntAsk()}`;

/* The whole form a review of `tree` answers in, from the code that hears it: what the push asks, said before the first
   review. The files are named, never a line of them: a line is the reviewer's own proof of reading. */
const reviewForm = (tree) => `The answer form of a review of ${tree}, paths from there or whole.${isToolkit(tree) ? twoAsked() : ''}${principlesBrief()}\nThe changed code files "read" names a touched line of:${toRead(tree).map((f) => `\n  - ${f}`).join('') || ' none yet'}`;

if (process.argv[2] === '--form' && (() => { try { return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; /* no script path: imported */ } })()) {
  const top = spawnSync('git', ['-C', process.argv[3] || '.', 'rev-parse', '--show-toplevel'], { encoding: 'utf8' });
  if (top.status !== 0) { console.error(`moves --form: ${process.argv[3] || '.'} is in no git repo`); process.exit(2); }
  console.log(reviewForm(top.stdout.trim()));
}
