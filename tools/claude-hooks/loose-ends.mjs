#!/usr/bin/env node
/*
 * tools/claude-hooks/loose-ends.mjs — the one owner of what a loose end, a hack or an unsaid gap looks like in an added
 * line or a message (toolkit-standard §D 10): a marker (TODO, a skipped test, a bare ignore, `|| true` in a check, a
 * silent catch, commented-out code, --no-verify) in a line a change adds, and a deferral phrase ("not yet", "for now")
 * in a message outside its `Open:` section, a shortcut admitted in words with no owner ("a known limit", "Unfinished:"),
 * in either, and a gap a message settles with no source cited (unresearched). Its
 * vocabulary is loose-ends.json. An exception is a same-line
 * `keep(<kind>): <reason> — <owner>`, the owner an open report (`report <id>`), a stage not yet passed (`stage <id>`)
 * or `person <date>`; one whose owner does not resolve is a hit of its own.
 *
 * --check is bin/check's step (LE2): a branch's own loose ends refuse it; --replay and --bench only read.
 *   --check [--base origin/main]           the commits since the base and the lines not yet committed: exit 1 on any
 *   --all                                  every tracked file, and allowed entries gone stale (bin/check's full run)
 *   --all --count [--root <dir>]           how many, those allowed by name and the standing shortcuts with them, of the tracked files (§D 0)
 *   --messages <git range>                 the deferrals and shortcuts the range's messages say (messages-check.sh, before the cache)
 *   --replay --since <date> [--ref main]   walk the ref's commits since the date: added lines and messages, per kind
 *   --bench                                time the scan of a turn's diff (the last commits on the ref), p50 and p95
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import * as STAGES from './stages.mjs';
import { plansDir, hasTranscript } from './state-dir.mjs';
import { counting, countRoot, sayCount } from '../shared/count.mjs';
import { KINDS as STORES } from '../shared/facts.mjs';
import { code } from '../toolkit-check/strip.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const VOCAB = JSON.parse(fs.readFileSync(path.join(HERE, 'loose-ends.json'), 'utf8'));
const home = (p) => p.replace(/^~(?=\/|$)/, os.homedir());
const re = (s, f = '') => new RegExp(s, f);
const FILES = Object.fromEntries(Object.entries(VOCAB.files).map(([k, v]) => [k, re(v)]));
const MARKERS = VOCAB.markers.map((m) => ({ ...m, re: re(m.pattern), unless: m.unlessAfter ? re(m.unlessAfter) : null, inside: m.inside ? re(m.inside) : null }));
const LICENCE = re(VOCAB.vendored.licence, 'i');
const CATCH_OPEN = re(VOCAB.emptyCatchOpen), CATCH_CLOSE = re(VOCAB.emptyCatchClose);
/* A line the vocabulary allows a kind on, with its reason (loose-ends.json allowed.lines). */
const ALLOWED = (VOCAB.allowed && VOCAB.allowed.lines) || [];
const allowed = (file, kind, text) => ALLOWED.some((x) => x.file === file && x.kind === kind && String(text).includes(x.text));
const COMMENT = re(VOCAB.commented.comment), CODE = re(VOCAB.commented.code), JS_FAMILY = /\.(m?js|cjs|ts|tsx|jsx|css|scss|astro|vue|svelte)$/;
const OPEN = re(VOCAB.deferral.open, 'i');
// (the Open: label alone, its line-position part taken off: a transcript line is JSON, its newlines escaped)
const OPEN_LABEL = re(VOCAB.deferral.open.slice(VOCAB.deferral.open.indexOf('(?:Left ')), 'i');
const PHRASES = re(`\\b(${VOCAB.deferral.phrases.join('|')})\\b`, 'gi');
const GEN_START = re(VOCAB.generated.start), GEN_END = re(VOCAB.generated.end);
const OWNER = re(VOCAB.waiver.owner, 'g'), WAIVER = re(VOCAB.waiver.pattern + VOCAB.waiver.owner, 'g'), ANY_WAIVER = re(VOCAB.waiver.any, 'g');
export const KINDS = [...MARKERS.map((m) => m.kind), VOCAB.commented.kind, VOCAB.deferral.kind, VOCAB.shortcut.kind, VOCAB.waiver.kind];

/* ── owners ─────────────────────────────────────────────────────────────────────────────────────────────────────────── */

/* Whether a waiver's owner is a handle that resolves: a report bin/report holds open or routed (stages.mjs
   reportState, the one reader of that), a stage some plan's table names and no logged exit 0 has passed, or a person's
   ruling that can be found. `waiver` is what the owner waives ({ kind, reason }), which the ruling must name. */
export function ownerResolves(owner, ctx = defaultCtx(), waiver = {}) {
  const [kind, id] = String(owner).trim().split(/\s+/);
  // (a person's ruling, dated when it was made: a real date, never one still to come, and written where rulings live
  // (ctx.rulings: a CLAUDE.md, a standard, a project's decisions.md, a plan) on a line naming that date and the waiver's
  // reason; a date alone, any past day, waived anything)
  if (kind === 'person') {
    const d = new Date(`${id}T00:00:00Z`);
    if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== id || d.getTime() > Date.now()) return false;
    const dates = [id, `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`];
    // (the reason, never the kind alone: changelogs and plans name a kind beside a date for every day they were written)
    const names = [waiver.reason].map((x) => String(x || '').trim().toLowerCase()).filter((x) => x.length >= 8);
    return names.length > 0 && (ctx.rulings ? ctx.rulings() : []).some((l) => dates.some((x) => l.includes(x)) && names.some((n) => l.toLowerCase().includes(n)));
  }
  // (a machine that holds no report, a fresh clone or CI, cannot judge one: the owner stands where it cannot be read)
  if (kind === 'report') return ['open', 'routed', 'unread', 'unknown'].includes(ctx.report(id.toLowerCase()));
  if (kind === 'stage') return ctx.stage(id);
  return false;
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/* The lines a person's ruling may be written on: the CLAUDE.md files (the person's own and each repo's), the standards,
   each registered project's decisions.md and the plans, read once. A file that cannot be read adds nothing. */
export function rulingLines() {
  const toolkit = path.resolve(HERE, '../..');
  const files = [path.join(os.homedir(), '.claude', 'CLAUDE.md'), path.join(toolkit, 'CLAUDE.md')];
  const md = (dir) => { try { return fs.readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => path.join(dir, f)); } catch { return []; /* no such folder */ } };
  files.push(...md(path.join(toolkit, 'standards')), ...md(plansDir()));
  try {
    const contract = createRequire(import.meta.url)('../snapshot/projects.cjs');
    for (const p of contract.projects().list) {
      if (p.repo) files.push(path.join(p.repo, 'CLAUDE.md'));
      try { const l = contract.layout(null, p.name); if (l.doc) files.push(contract.decisionsOf(l.doc)); } catch { /* a project with no layout: its repo's CLAUDE.md alone */ }
    }
  } catch { /* no registry: the toolkit's own files alone */ }
  const out = [];
  for (const f of new Set(files)) { try { out.push(...fs.readFileSync(f, 'utf8').split('\n')); } catch { /* not there */ } }
  return out;
}

let ctxMemo = null, rulingsMemo = null;
export function defaultCtx() {
  if (ctxMemo) return ctxMemo;
  const stages = STAGES;
  ctxMemo = {
    ready: Promise.resolve(),
    report: (id) => (stages.reportsHeld() ? stages.reportState(id) : 'unknown'),
    rulings: () => (rulingsMemo ??= rulingLines()),
    stage: (id) => {
      const dir = plansDir();
      let named = false;
      try { for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.md'))) if (re(`^\\|\\s*${id}\\s*\\|`, 'm').test(fs.readFileSync(path.join(dir, f), 'utf8'))) named = true; } catch { /* no plans folder: no stage resolves */ }
      return named && !stages.loggedExits().some((e) => e.stage === id && e.code === 0);
    },
  };
  return ctxMemo;
}

/* The waivers on a line: { ok: Set<kind>, bare: [text] }. A waiver needs a reason (a word) and an owner that resolves. */
export function waivers(line, ctx) {
  const ok = new Set(), bare = [];
  const good = new Set();
  for (const m of String(line).matchAll(WAIVER)) {
    if (/\w/.test(m[2]) && ownerResolves(m[3], ctx, { kind: m[1], reason: m[2] })) { ok.add(m[1]); good.add(m.index); }
  }
  // only a waiver of a kind defined here: `keep(f)` in code is a call, never a waiver
  for (const m of String(line).matchAll(ANY_WAIVER)) if (KINDS.includes(m[1]) && !good.has(m.index)) bare.push(m[0]);
  return { ok, bare };
}

/* ── added lines ───────────────────────────────────────────────────────────────────────────────────────────────────── */

/* A unified diff's added lines: [{ file, line, text }]. `-U0` or any context; a deleted file adds nothing. */
export function addedLines(diff) {
  const out = [];
  let file = null, n = 0, prev = '';
  for (const l of String(diff).split('\n')) {
    // (a file header is "+++ " right after its "--- " line: an added line whose text starts "++ " is an added line; git ends a path with a space in it by a tab)
    const header = l.startsWith('+++ ') && prev.startsWith('--- ');
    prev = l;
    if (header) { file = l === '+++ /dev/null' ? null : l.slice(4).replace(/^b\/|\t$/g, ''); continue; }
    if (l.startsWith('--- ') || l.startsWith('diff --git')) continue;
    const h = l.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
    if (h) { n = Number(h[1]); continue; }
    if (!file) continue;
    if (l.startsWith('+')) out.push({ file, line: n++, text: l.slice(1) });
    else if (l.startsWith(' ')) n++;
  }
  return out;
}

/* ── admitted shortcuts ────────────────────────────────────────────────────────────────────────────────────────────── */

const SHORT = VOCAB.shortcut, anySpace = (s) => s.replace(/ /g, '\\s+');
const LABELS = anySpace(`(?:${SHORT.labels.join('|')})`) + '[\\s*_]*:', OPENING = anySpace(`(?:${SHORT.sentences.join('|')})`), LOG = re(SHORT.log);
// (a word list may hold another's name: named until none is left)
const named = (s) => { const t = s.replace(/\{([A-Z]+)\}/g, (_, k) => SHORT.words[k]); return t === s ? t : named(t); };
const SAYS = Object.entries(SHORT.says).map(([by, says]) => ({ by, re: re(anySpace(`(?<![\\w-])(?=\\w)(?:${named(says.join('|'))})(?![\\w-])`), 'gim') }));
const DENIED = re(anySpace(`(?<![\\w-])${SHORT.denied}(?![\\w-])`), 'i'), SETTLED = re(anySpace(`\\b(?:${SHORT.settled})\\b`), 'i');
// (a sentence opens after another's end, a list item's mark, or a line with nothing on the one before it: never where a wrapped line goes on)
const SHORTCUT = re(`${SHORT.start}(${LABELS})|(?:(?<!\\S[ \\t]*\\n)^[\\s*_>(]*|[.!?)]:?[*_]*\\s+|^\\s*(?:[-*+]|\\d+[.)])\\s+)(${OPENING})`, 'gm');
const spaces = (s) => s.replace(/[^\n]/g, ' '), plain = (s) => s.replace(/[\s*/#]+/g, ' ').trim();
const COMMENTS = Object.entries(SHORT.comments).filter(([k]) => k !== '_').map(([ending, stands]) => ({ ending: re(ending), stands: re(stands, 'gm') }));
const MARK = /^\s*(?:\/\/|\/?\*+(?!\/)|#+)/gm;
/* Where one sentence ends and the next begins: a full stop, a blank line, a list item, a trailer's or a label's line. */
const BREAK = /[.!?][)\]"'*_`]*\s+(?=[^a-z\s])|\n\s*\n|\n\s*(?:[-*+]|\d+[.)])\s|\n(?=[A-Z][\w-]*:\s)/g;

/* A code file's comments alone, each at its own line and column, everything else blank. */
function commentsOf(file, text) {
  const own = COMMENTS.find((c) => c.ending.test(file));
  if (own) { let out = '', at = 0; for (const m of text.matchAll(own.stands)) { out += spaces(text.slice(at, m.index)) + m[0]; at = m.index + m[0].length; } return (out + spaces(text.slice(at))).replace(/<!--|-->/g, spaces).replace(MARK, spaces); }
  if (!JS_FAMILY.test(file) && !/^#!.*\bnode\b/.test(text)) return text.replace(/^.*$/gm, (l) => { const m = l.match(/^\s*#|\s#(?=\s[^'"`]*$)/); return m ? ' '.repeat(m.index + m[0].length) + l.slice(m.index + m[0].length) : ''; });
  const bare = code(text).split('\n');
  return text.split('\n').map((l, i) => { let n = 0; if (bare[i].trim()) while (n < l.length && l[n] === bare[i][n]) n++; return ' '.repeat(n) + l.slice(n); }).join('\n').replace(MARK, spaces);
}

/* Where one clause ends and the next begins, in one sentence. */
const CLAUSE = /[;:]\s|,?\s(?:but|yet|though|although)\s/g;
/* Whether a sentence says, of the words standing at [from, to] in it, that they are denied or done with. */
function denied(sentence, from, to) {
  const cuts = [...sentence.matchAll(CLAUSE)], start = cuts.findLast((c) => c.index + c[0].length <= from), end = cuts.find((c) => c.index >= to);
  const at = start ? start.index + start[0].length : 0;
  return DENIED.test(sentence.slice(at, from)) || SETTLED.test(sentence.slice(at, end?.index));
}
/* The shortcuts a text admits with no owner in the sentence that admits them (shortcut in loose-ends.json), read outside
   quotes and code; `log`: the text records a change, so its `sentences` count. [{ line, phrase: the sentence, by: what
   the admission says, a key of `says`, or how it opens }] */
function admitted(text, ctx, log) {
  const bare = strip(text, spaces), found = [];
  for (const m of bare.matchAll(SHORTCUT)) if (log || !m[2]) found.push({ at: m.index + m[0].length - (m[1] || m[2]).length, by: m[1] ? 'label' : 'still' });
  for (const { by, re: say } of SAYS) for (const m of bare.matchAll(say)) found.push({ at: m.index, end: m.index + m[0].length, by });
  if (!found.length) return [];
  const breaks = [...text.matchAll(BREAK)], read = new Set(); // (a sentence is one hit, however many of its words match)
  return found.flatMap(({ at, end, by }) => {
    const before = breaks.findLast((b) => b.index + b[0].length <= at), to = breaks.find((b) => b.index > at)?.index;
    const from = before ? before.index + before[0].length : 0;
    // (a question asks, and admits nothing)
    if (read.has(from) || (end && (bare[to] === '?' || /\?\s*$/.test(bare.slice(from, to)) || denied(bare.slice(from, to), at - from, end - from)))) return [];
    read.add(from);
    const sentence = text.slice(from, to);
    const owned = outside(sentence) || waivers(sentence, ctx).ok.has(SHORT.kind) || [...sentence.matchAll(OWNER)].some(([o]) => ownerResolves(o, ctx));
    return owned ? [] : [{ line: text.slice(0, at).split('\n').length, phrase: plain(sentence), by }];
  }).sort((a, b) => a.line - b.line);
}

const MAY_OPEN = re(`${LABELS}|${OPENING}`), mayAdmit = (text) => MAY_OPEN.test(text) || SAYS.some(({ re: say }) => text.search(say) >= 0);
/* …and those a file's added lines hold, read in the whole file where `at` gives it, so a sentence is whole. One whose
   sentence the same change takes away elsewhere (`at.gone`) was moved, never added. */
function admittedIn(file, lines, prose, ctx, at) {
  if (!mayAdmit(lines.map((a) => a.text).join('\n').replace(MARK, spaces))) return [];
  const own = new Map(lines.map((a) => [a.line, a]));
  const text = at ? at.content(file) : Array.from({ length: lines.at(-1).line }, (_, i) => own.get(i + 1)?.text ?? '').join('\n');
  return admitted(prose ? text : commentsOf(file, text), ctx, LOG.test(file)).filter((h) => own.has(h.line) && !(prose ? DATA_LINE : TABLE_ROW).test(own.get(h.line).text) && !at?.gone?.().includes(h.phrase))
    .map((h) => ({ kind: SHORT.kind, file, line: h.line, text: own.get(h.line).text.trim(), phrase: h.phrase, by: h.by }));
}

const exempt = (file) => VOCAB.exempt.paths.some((p) => file === p || file.endsWith('/' + p));

/* The line ranges [from, to] a generator wrote in a file's text (its "generated start" to "generated end"). */
export function generatedRanges(text) {
  const out = [];
  let from = null;
  String(text || '').split('\n').forEach((l, i) => {
    if (from === null && GEN_START.test(l)) from = i + 1;
    else if (from !== null && GEN_END.test(l)) { out.push([from, i + 1]); from = null; }
  });
  if (from !== null) out.push([from, Infinity]);
  return out;
}

/* Whether a file sits in a folder below the root that carries its own licence, given `list(dir)`, that folder's names. */
export function vendored(file, list) {
  const parts = file.split('/').slice(0, -1);
  for (let i = parts.length; i > 0; i--) if (list(parts.slice(0, i).join('/')).some((n) => LICENCE.test(n))) return true;
  return false;
}

/* The hits in a change's added lines: [{ kind, file, line, text }]. Only what the change adds is read. With `at`
   ({ content(file), list(dir) }: the tree as changed), a hit inside a generated block is dropped (its source is read
   instead), and so is one in vendored code. */
export function scanAdded(lines, ctx = defaultCtx(), at = null) {
  const hits = [];
  const byFile = new Map();
  for (const a of lines) { if (exempt(a.file)) continue; if (!byFile.has(a.file)) byFile.set(a.file, []); byFile.get(a.file).push(a); }
  for (const [file, ls] of byFile) {
    const is = Object.fromEntries(Object.entries(FILES).map(([k, r]) => [k, r.test(file)]));
    const hit = (kind, a, w) => { if (!w.ok.has(kind)) hits.push({ kind, file, line: a.line, text: a.text.trim() }); };
    let run = [];
    const flush = () => { if (run.length >= VOCAB.commented.run && run.some((a) => !a.indented)) for (const a of run) hit(VOCAB.commented.kind, a, waivers(a.text, ctx)); run = []; };
    for (let i = 0; i < ls.length; i++) {
      const a = ls[i], w = waivers(a.text, ctx);
      for (const b of w.bare) hits.push({ kind: VOCAB.waiver.kind, file, line: a.line, text: a.text.trim(), note: b });
      for (const m of MARKERS) {
        const found = is[m.files] && a.text.match(m.re);
        // a marker a comment after it explains (`catch {} // why`) is said, not silent
        // (or one the line holds in a form the vocabulary allows, its `inside`: `x=$(cmd || true)`)
        if (found && !(m.unless && m.unless.test(a.text.slice(found.index + found[0].length))) && !(m.inside && m.inside.test(a.text.replace(/'[^']*'|"[^"]*"/g, "''"))) && !allowed(file, m.kind, a.text)) hit(m.kind, a, w);
      }
      // an empty catch over two added lines: `catch (e) {` then `}`
      const next = ls[i + 1];
      if (is.code && CATCH_OPEN.test(a.text) && next && next.line === a.line + 1 && CATCH_CLOSE.test(next.text) && !/\S/.test(next.text.replace(CATCH_CLOSE, '').replace(/[;)]/g, ''))) hit('empty-catch', a, w);
      // commented-out code: a run of consecutive added comment lines, each shaped like code
      // (a line opening `*` is a block comment's only in a JS-family file: in a shell script `*)` is a case)
      const c0 = is[VOCAB.commented.files] && a.text.match(COMMENT);
      const c = c0 && !(c0[1] === '*' && !JS_FAMILY.test(file)) ? c0 : null;
      const prev = run[run.length - 1];
      // (a run whose every line is indented past its marker is an example set off from prose, a formula or a usage, never
      // code left behind: flush counts a run only where one of its lines is not)
      const shaped = c && c[2].trim() && CODE.test(c[2].trim());
      const item = shaped ? { ...a, indented: /^\s{2,}/.test(c[2]) } : null;
      if (shaped && (!prev || prev.line === a.line - 1)) run.push(item);
      else { flush(); if (shaped) run.push(item); }
    }
    flush();
    if (is.code || is.prose || COMMENTS.some((c) => c.ending.test(file))) hits.push(...admittedIn(file, ls, is.prose, ctx, at));
  }
  if (!at) return hits;
  const ranges = new Map(), theirs = new Map();
  const inBlock = (h) => {
    if (!theirs.has(h.file)) theirs.set(h.file, vendored(h.file, at.list));
    if (theirs.get(h.file)) return true;
    if (!ranges.has(h.file)) ranges.set(h.file, generatedRanges(at.content(h.file)));
    return ranges.get(h.file).some(([a, b]) => h.line >= a && h.line <= b);
  };
  const heads = new Map();
  const inHead = (h) => { if (h.kind !== VOCAB.commented.kind) return false; if (!heads.has(h.file)) heads.set(h.file, headerEnd(at.content(h.file))); return h.line <= heads.get(h.file); };
  return hits.filter((h) => !inBlock(h) && !inHead(h));
}

/* The last line of a file's leading comment block (a shebang, blank lines and comment lines from the top): its usage,
   written as code on purpose, is never commented-out code. 0 where the file opens with code. */
export function headerEnd(text) {
  const ls = String(text).split('\n');
  let i = 0, inBlock = false;
  for (; i < ls.length; i++) {
    const l = ls[i].trim();
    if (inBlock) { if (l.includes('*/')) inBlock = false; continue; }
    if (!l || l.startsWith('#') || l.startsWith('//')) continue;
    if (l.startsWith('/*')) { inBlock = !l.includes('*/'); continue; }
    break;
  }
  return i;
}

/* The words a diff takes away, whatever file it takes them from. */
const goneFrom = (diff) => { let words; return () => (words ??= plain(diff.split('\n').filter((l) => /^-(?!-- )/.test(l)).map((l) => l.slice(1)).join('\n'))); };

/* The tree at a commit: a file's text ('' where the commit has none), a folder's names, each read once, and what its
   `diff` takes away. */
function atCommit(repo, sha, diff) {
  const dirs = new Map();
  return {
    gone: goneFrom(diff),
    content: (file) => { try { return git(repo, ['show', `${sha}:${file}`]); } catch { return ''; /* no file there: no block */ } },
    list: (dir) => {
      if (!dirs.has(dir)) { try { dirs.set(dir, git(repo, ['ls-tree', '--name-only', sha, `${dir}/`]).split('\n').map((n) => n.slice(dir.length + 1))); } catch { dirs.set(dir, []); /* no folder there */ } }
      return dirs.get(dir);
    },
  };
}

/* ── messages ──────────────────────────────────────────────────────────────────────────────────────────────────────── */

/* A message with what it quotes taken out: fenced blocks, code spans, double and curly quotes, single-quoted spans. With
   `put`, what stands in each one's place (spaces of its length, so every other character keeps its own). */
export function strip(text, put = null) {
  const out = put || (() => '');
  return String(text)
    .replace(/```[\s\S]*?```/g, put || ((m) => m.split('\n').map(() => '·').join('\n')))
    .replace(/`[^`\n]*`/g, out)
    .replace(/"[^"\n]*"/g, out)
    .replace(/“[^”\n]*”/g, out)
    .replace(/‘[^’\n]*’/g, out)
    .replace(/(^|[^\w])('[^'\n]*')(?!\w)/g, (m, before, quoted) => before + out(quoted));
}

/* The deferral phrases a message says outside its `Open:` section (from an `Open:` line to the next blank line or
   heading), and the shortcuts it admits anywhere (`open` where that is in the section): [{ kind, line, text, phrase }]. */
export function scanMessage(text, ctx = defaultCtx()) {
  const hits = [];
  const at = walkOpen(text);
  String(strip(text)).split('\n').forEach((l0, i) => {
    // (a head line's text before its `Open:` is outside it; a markdown table row is data, a status reported, never read)
    const l = at[i].state === 'head' ? at[i].before || '' : at[i].state === 'out' ? l0 : '';
    if (!l.trim() || TABLE_ROW.test(l)) return;
    const w = waivers(l, ctx);
    for (const b of w.bare) hits.push({ kind: VOCAB.waiver.kind, line: i + 1, text: l.trim(), note: b });
    if (w.ok.has(VOCAB.deferral.kind)) return;
    // (a phrase in a question asks the person, never defers: "Should I drop it for now?")
    const asked = [...l.matchAll(/[^.!?]*\?/g)].map((q) => [q.index, q.index + q[0].length]);
    for (const m of l.matchAll(PHRASES)) if (!asked.some(([a, b]) => m.index >= a && m.index < b)) hits.push({ kind: VOCAB.deferral.kind, line: i + 1, text: l.trim(), phrase: m[1].toLowerCase() });
  });
  const raw = String(text).split('\n');
  for (const h of admitted(String(text), ctx, true)) if (!TABLE_ROW.test(raw[h.line - 1])) hits.push({ kind: SHORT.kind, line: h.line, text: raw[h.line - 1].trim(), phrase: h.phrase, by: h.by, open: at[h.line - 1].state !== 'out' });
  return hits;
}

const NOTHING = re(VOCAB.openSection.nothing, 'i');
const CLOSER = re(VOCAB.openSection.closers);
const TABLE_ROW = /^\s*\|.*\|\s*$/, DATA_LINE = /^\s*\|.*\|\s*$|^#+\s/;
const BLOCKER = re(`\\b(${VOCAB.openSection.blockers.join('|')})\\b`, 'i');
const BULLET = /^\s*([-*+]|\d+[.)])\s+/;
const SELF_WAIT = re(VOCAB.openSection.selfWait, 'i');
/* Whether an Open: item names what blocks it, in one of openSection.blockers' forms. */
export const blocked = (text) => BLOCKER.test(text);

/* Where each line of a message stands to its `Open:` sections, read outside quotes and code: [{ state, rest }], state
   'head' (an `Open:` line, or one where it follows a sentence's end; `rest` what follows it on the raw line, so a
   blocker in a code span still names it, `before` what comes before it), 'item'
   (a line under it), 'cont' (an indented line wrapping the item above) or 'out'. A section runs to the next blank line,
   heading or line opening another closing label (openSection.closers: Docs:, Toolkit:, Needed from you: …); "Open: nothing" (or none, n/a, a dash) closes it at once; a bare "Open:" keeps it over one blank line. */
export function walkOpen(text) {
  const raw = String(text).split('\n');
  let inOpen = false, bare = false, item = false;
  return String(strip(text)).split('\n').map((l, i) => {
    const m = l.match(OPEN);
    if (m) {
      // (read on the raw line where it holds the same `Open:`, so a blocker in a code span still names it; the text
      // before a mid-line `Open:` ("Done. Open: nothing.") is the line's own, read as outside)
      const r = raw[i].match(OPEN) || m, on = raw[i].match(OPEN) ? raw[i] : l;
      const rest = on.slice(r.index + r[0].length).replace(/^[*_\s]+/, '').trim();
      inOpen = !NOTHING.test(rest); bare = inOpen && !rest; item = inOpen && !!rest;
      // (a mid-line Open: with its text is one item, said in passing: the lines after it are not its list)
      if (/^[.!?]/.test(m[0]) && rest) inOpen = item = false;
      return { state: 'head', rest, before: l.slice(0, m.index + (m[0].match(/^[.!?]/) ? 1 : 0)) };
    }
    if (!l.trim()) { if (!bare) inOpen = false; bare = false; return { state: 'out' }; }
    if (/^\s*#/.test(l) || CLOSER.test(l)) { inOpen = bare = false; return { state: 'out' }; }
    if (!inOpen) return { state: 'out' };
    bare = false;
    if (item && /^\s/.test(raw[i]) && !BULLET.test(raw[i])) return { state: 'cont' };
    item = true;
    return { state: 'item' };
  });
}

/* A message's `Open:` sections (walkOpen): { present, clear, items: [{ line, text }] }. An item is the rest of the
   `Open:` line, or each line under it with its bullet taken off and its wrapped lines joined; `clear` when one says
   "nothing". */
export function openItems(text) {
  const raw = String(text).split('\n');
  const items = [];
  let present = false, clear = false;
  walkOpen(text).forEach((w, i) => {
    if (w.state === 'head') { present = true; if (NOTHING.test(w.rest)) clear = true; else if (w.rest) items.push({ line: i + 1, text: w.rest }); }
    else if (w.state === 'item') items.push({ line: i + 1, text: raw[i].trim().replace(BULLET, '') });
    else if (w.state === 'cont' && items.length) items[items.length - 1].text += ' ' + raw[i].trim();
  });
  return { present, clear, items };
}

/* The lines of a message that settle a gap with no source cited on the same line, §D 10: a gap is settled only after
   external research, and a reading of the toolkit's own code is none. Settling (research.settles: set aside, unclosable,
   stays a gap, deferred) counts unless negated ("Nothing was set aside.", "Unclosable: none."); a call put to the
   person (research.toPerson) or a file left as found (research.settlesOnGap) counts only on a line naming a gap. A
   source (research.source, the cited helper) is a URL or domain path on no placeholder host, a test or probe in a repo,
   or a figma-fact id. A line that only describes the rule (research.describes: cites §D 10, names this check, states
   its condition) settles nothing. Read in a message (stopCheck, reportCheck), a plan's head (the plan gate, gates.mjs)
   and a stage's lines at its exit (status.mjs --exit). Settling is read outside quotes and code, so a ruling quoted is
   not one made, and outside the `Open:` and `Needed from you:` sections, which their own checks govern; the source
   anywhere on the raw line, a URL in backticks included.
   → [{ line, text, phrase }] */
const R = VOCAB.research;
const SETTLES = re(`(${R.settles.join('|')})`, 'gi'), ON_GAP = re(`(${[...R.settlesOnGap, ...R.toPerson].join('|')})`, 'i');
const GAP_WORDS = re(R.gapWords, 'i'), NEGATED = re(R.negated, 'i'), NONE_AFTER = re(R.noneAfter, 'i');
const DESCRIBES = re(`(?:${R.describes.join('|')})`, 'i');
const URL = re(R.source.url, 'gi'), DOMAIN = re(R.source.domain, 'gi'), PLACEHOLDER = re(R.source.placeholderHosts, 'i');
const TEST_PATH = re(R.source.test), FACT = re(R.source.fact, 'gi');
// the ids a fact's store holds, read once
const factIds = {};
const holdsFact = (kind, id) => (factIds[kind] ??= new Set(JSON.parse(fs.readFileSync(path.join(HERE, '../..', STORES[kind].store), 'utf8')).facts.map((f) => f.id))).has(id);
/* Whether a raw line cites a source: a test or probe path, a figma-fact, or a URL or domain path on a real host. */
export const cited = (line) => TEST_PATH.test(String(line || '')) || outside(line);
/* …one outside the repo: a figma-fact or a browser-fact its store holds, or a URL or domain path on a real host. */
function outside(line) {
  const l = String(line || '');
  for (const [, kind, id] of l.matchAll(FACT)) if (holdsFact(kind.toLowerCase(), id)) return true;
  const real = (host) => !PLACEHOLDER.test(host.replace(/^[^@]*@/, ''));
  let rest = l, ok = false;
  rest = rest.replace(URL, (m, host) => { if (real(host)) ok = true; return ' '; });
  for (const m of rest.matchAll(DOMAIN)) if (real(m[1])) ok = true;
  return ok;
}
/* Where each line stands to a `Needed from you:` section: true for its head and the lines under it, to the next blank
   line (one right after a bare head is kept), heading or other closing label. */
const NEEDED = /^\s*[*_]*Needed from you[*_]*\s*:/i;
function neededLines(text) {
  let inside = false, bare = false;
  return String(text).split('\n').map((l) => {
    if (NEEDED.test(l)) { inside = true; bare = !l.replace(NEEDED, '').replace(/[*_\s]/g, ''); return true; }
    if (!l.trim()) { if (!bare) inside = false; bare = false; return false; }
    if (/^\s*#/.test(l) || CLOSER.test(l)) { inside = false; return false; }
    bare = false;
    return inside;
  });
}
export function unresearched(text) {
  const raw = String(text || '').split('\n');
  const open = walkOpen(text || ''), needed = neededLines(text || '');
  const hits = [];
  String(strip(text || '')).split('\n').forEach((l0, i) => {
    // (an Open: head line's text before its `Open:` is the line's own; the section itself, and Needed from you:, are not read)
    const l = needed[i] ? '' : open[i].state === 'head' ? open[i].before || '' : open[i].state === 'out' ? l0 : '';
    if (!l.trim()) return;
    // (a settle negated, "nothing was set aside", "Unclosable: none", settles nothing)
    let m = [...l.matchAll(SETTLES)].find((x) => !NEGATED.test(l.slice(0, x.index)) && !NONE_AFTER.test(l.slice(x.index + x[0].length)));
    // (a call put to the person, or a thing left as found, settles a gap only on a line that names one)
    if (!m && GAP_WORDS.test(l)) m = l.match(ON_GAP);
    // (a line that describes the rule, read on the raw line so a check named in backticks counts, settles nothing)
    if (m && !cited(raw[i]) && !DESCRIBES.test(raw[i] || '')) hits.push({ line: i + 1, text: (raw[i] || '').trim(), phrase: m[1].toLowerCase() });
  });
  return hits;
}
const researchSay = (h) => `a gap settled with no source cited ("${h.phrase}"), line ${h.line}: ${h.text.slice(0, 120)}`;
const RESEARCH_FIX = 'Before a gap is set aside, named, deferred or put to the person, research it: the API\'s docs, the library\'s or framework\'s published code, the spec, each cited by its URL on the line, and a test on real input where one can run (its repo path, or the figma-fact it recorded, cites it); a reading of the toolkit\'s own code alone is not research (toolkit-standard §D 10). The person\'s call comes only after that, and says what the research found.';

/* An agent's report (its hand-back, or the text it ends on), §D 10's research check alone: the lines not yet said to
   this agent (`seen`, kept by the hook), so each is said once and a report rewritten with its sources passes.
   → { reason, keys } or null */
export function reportCheck(text, seen = new Set()) {
  const fresh = unresearched(text).map((h) => ({ key: `research|${h.text}`, say: researchSay(h) })).filter((f) => !seen.has(f.key));
  if (!fresh.length) return null;
  return { keys: fresh.map((f) => f.key), reason: `This report settles gaps without research:\n${fresh.map((f) => `  ${f.say}`).join('\n')}\n${RESEARCH_FIX} Then hand it back again.` };
}

/* The Stop hook's message checks (LE3), over a turn's last message: a deferral said outside `Open:` (scanMessage), an
   `Open:` item naming no blocker, a gap settled with no source cited (unresearched), and an `Open:` line that lists
   nothing. A missing `Open:` line is none (the person's ruling, 2026-12-19: an item is named once, never repeated):
   what is still open and named in no reply of the session is stateFindings'. Only a turn that wrote: one that answered
   a question is never touched. Each finding blocks once, by its key (`seen`, kept by the hook): a deferral by its phrase
   and line, an item by its text, an empty `Open:` once per turn (the person's message). → { reason, keys } or null */
export function stopCheck(message, { wrote, stepped = true, turn = '', seen = new Set(), ctx = defaultCtx(), state = null, failed = null } = {}) {
  const found = [];
  const open = openItems(message);
  // (an item waiting on the session's own agent, lock or land is blocked only if the turn took a step: one that only
  // waits has stopped, and stepped is false only on a turn with no tool call, so it never wrote)
  if (!stepped) for (const it of open.items) if (blocked(it.text) && SELF_WAIT.test(it.text)) found.push({ key: `self-wait|${turn}|${it.text}`, say: `an Open: item that waits on this session's own background work, on a turn that took no step, line ${it.line}: ${it.text.slice(0, 120)}. Take the step it allows now (read its output, check the lock or the land), or end only once it reports` });
  const ASK = 'say "lesson: report <id> — <the mistake that would repeat, one line>" (a report opened with bin/report open) or "lesson: none — <why it cannot repeat>" in the reply or the plan\'s Lessons (§D 28)';
  if (failed && !failed.lesson && !LESSON_SAID.test(String(message))) {
    if (failed.failures.length) found.push({ key: `lesson|${turn}`, say: `this turn shows a failure (${failed.failures.join('; ').slice(0, 300)}) and no lesson was written: ${ASK}` });
    // (slowness without a failure asks the same, once per front and crossing or per wait: its key is the crossing's)
    for (const s of failed.slow || []) if (!(s.keys || []).some((k) => seen?.has(k))) found.push({ key: s.key, say: `this session runs slow (${s.what}) and no lesson was written: ${ASK}` });
  }
  if (wrote) {
    for (const h of scanMessage(message, ctx)) {
      // (one under Open: is held by its blocker, below)
      if (h.kind === SHORT.kind) { if (!h.open) found.push({ key: `shortcut|${h.text}`, say: `a shortcut admitted with no owner, line ${h.line}: ${h.phrase.slice(0, 120)}` }); continue; }
      found.push(h.kind === VOCAB.deferral.kind
        ? { key: `deferral|${h.phrase}|${h.text}`, say: `"${h.phrase}" outside Open:, line ${h.line}: ${h.text.slice(0, 120)}` }
        : { key: `waiver|${h.note}|${h.text}`, say: `a waiver whose owner does not resolve, line ${h.line}: ${h.note}` });
    }
    for (const it of open.items) if (!blocked(it.text)) found.push({ key: `open-item|${it.text}`, say: `an Open: item naming no blocker, line ${it.line}: ${it.text.slice(0, 120)}` });
    for (const h of unresearched(message)) found.push({ key: `research|${h.text}`, say: researchSay(h) });
    if (open.present && !open.clear && !open.items.length) found.push({ key: `open-missing|${turn}`, say: 'an "Open:" line that lists nothing: name each blocked item with its blocker, or leave the line out' });
  }
  if (state) found.push(...stateFindings(state, open, wrote));
  const fresh = found.filter((f) => !seen.has(f.key)).filter((f, i, a) => a.findIndex((g) => g.key === f.key) === i);
  if (!fresh.length) return null;
  // (a failure's or slowness's lesson has its own fix: an Open: item does not meet it)
  const lesson = fresh.some((f) => f.key.startsWith('lesson|')), rest = fresh.some((f) => !f.key.startsWith('lesson|'));
  return {
    keys: fresh.map((f) => f.key),
    reason: `Loose ends in this turn (toolkit-standard §D 10):\n${fresh.map((f) => `  ${f.say}`).join('\n')}\n`
      + (lesson ? 'Write the "lesson:" line itself, in the reply or the plan: naming the failure or the slowness under Open: does not meet it. ' : '')
      + (rest ? `Close ${lesson ? 'each other one' : 'each'} now, or name it under "Open:" with what blocks it (blocked by, waits on, your decision, report <id>, another session, session <name>, stage <id>); `
      + 'a deferral that must stay takes keep(deferral): <reason> — <owner> on its line. ' : '')
      + (fresh.some((f) => f.key.startsWith('shortcut|')) ? `${SHORT.fix} ` : '')
      + (fresh.some((f) => f.key.startsWith('research|')) ? `${RESEARCH_FIX} ` : '')
      + 'Then end again. Each is said once.',
  };
}

/* ── failure ─────────────────────────────────────────────────────────────────────────────────────────────────────── */

const FAIL = VOCAB.failure;
const TIMEOUT = re(FAIL.timeout, 'm'), REFUSAL = re(FAIL.refusal), CLEAN = re(FAIL.clean, 'i');
const PLAN_PATH = re(`(?:^|/)${FAIL.planFile}$`), PLAN_NAMED = re(`(?:^|[\\s/'"=])${FAIL.planFile}\\b`);
const LESSON_SAID = re(FAIL.lesson, 'im');
// a shell or script write's text as lines: quotes and escaped newlines break a line, so a python write's string is read
const lessonIn = (cmd) => LESSON_SAID.test(String(cmd).replace(/\\n|["']/g, '\n'));
// a hand-back's agent and the first two lines of its report: those after the frame's "The report follows:", so the frame's
// own words are never read (a review's opening verdict is read there; whether the agent finished never is)
const HANDBACK = /agent-message from="([\w-]+)">\s*\[Subagent hand-back\][^\n]*?The report follows:[ \t]*\n?([^\n]*)\n?([^\n]*)/g;

/* What in the turn since the person's message `turn` shows a failure (loose-ends.json failure), read back from the
   transcript's end to that message: { failures: [what, said in a few words], lesson: whether the turn wrote a lesson
   line into a plan file }. `rounds` is the push gate's review rounds ({ tree: { n, ids } }, gates.mjs reviewRounds): a
   review's result counts only when its own call is in a round at its second or later and its report does not open
   clean. A land or check that failed is read from what it recorded of itself (events.mjs: `session`'s events whose time
   falls in the turn), never from a shell's text. An agent that did not finish is one the deadline hook denied
(events.mjs: an agent/deadline event for its id, any time), read at its hand-back, its background notification or its
foreground result, never from its report's words: a reviewer quotes failure phrases. `slow` is slowness's over `repos`
(a front past its appetite, a long lock wait). No transcript: none. */
export async function failureCheck(transcript, { turn = '', rounds = {}, session = '', events, repos = [], waits, budgetMs } = {}) {
  const out = { failures: [], lesson: false, slow: [] };
  if (!hasTranscript(fs, transcript)) return out;
  // (slowness without a failure: the same ask, from the session's fronts and lock waits, never the turn's text)
  out.slow = await slowness(session, { repos, waits, budgetMs });
  const { linesBackward, backgroundOutcomes, backgroundId, mayEnd, mayAgentLaunch } = await import('./stop-items.mjs');
  const { isReview } = await import('./gates.mjs');
  const calls = new Map(), results = [], notes = [];
  // (the turn's start: its message's time, else the earliest record read)
  let from = Infinity;
  const stamp = (line) => { const t = Date.parse((line.match(/"timestamp":"([^"]+)"/) || [])[1] || ''); if (t < from) from = t; };
  const take = (line, into = calls, res = results) => {
    let rec; try { rec = JSON.parse(line); } catch { return; /* a cut line */ }
    const content = rec.message?.content;
    if (typeof content === 'string') { notes.push(content); return; }
    for (const c of content || []) {
      if (c.type === 'tool_use') into.set(c.id, c);
      else if (c.type === 'tool_result') res.push(c);
      else if (c.type === 'text' && c.text) notes.push(c.text);
    }
  };
  // (read by hand, never for-of: a for-of's break closes the generator, and the launches below read on from here)
  const lines = linesBackward(fs, transcript);
  for (let n = lines.next(); !n.done; n = lines.next()) {
    const line = n.value;
    // (the turn's own message may be a hand-back, which starts a turn as the person's does: its report is read too)
    if (turn && line.includes(`"uuid":"${turn}"`)) { from = Infinity; stamp(line); if (mayEnd(line)) take(line); break; }
    stamp(line);
    if (!line.includes('"tool_use"') && !line.includes('"tool_result"') && !mayEnd(line)) continue;
    take(line);
  }
  // (a hand-back's agent was launched in an earlier turn as a rule: its launch is looked for back through the whole
  // transcript, only while a hand-back's agent is still unmapped, and only the Agent calls and their launch results)
  const textOf = (r) => typeof r.content === 'string' ? r.content : Array.isArray(r.content) ? r.content.map((x) => x.text || '').join('\n') : '';
  const isAgent = (c) => c && (c.name === 'Agent' || c.name === 'Task');
  const byAgent = new Map();
  const mapAgents = (cs, rs) => { for (const r of rs) { const c = cs.get(r.tool_use_id); if (!isAgent(c)) continue; const a = backgroundId(c.name, textOf(r)); if (a) byAgent.set(a, c); } };
  mapAgents(calls, results);
  const wanted = new Set(notes.flatMap((n) => [...n.matchAll(HANDBACK)].map((m) => m[1])).filter((a) => !byAgent.has(a)));
  if (wanted.size) {
    const earlier = new Map(), launched = [], ids = new Map();
    for (const line of lines) {
      if (line.includes('"tool_result"') && mayAgentLaunch(line)) {
        let rec; try { rec = JSON.parse(line); } catch { continue; }
        for (const c of rec.message?.content || []) if (c.type === 'tool_result') { const a = backgroundId('Agent', textOf(c)); if (a && wanted.has(a)) { launched.push(c); ids.set(c.tool_use_id, a); } }
      } else if (ids.size && line.includes('"tool_use"')) {
        let rec; try { rec = JSON.parse(line); } catch { continue; }
        for (const c of rec.message?.content || []) if (c.type === 'tool_use' && ids.has(c.id)) { earlier.set(c.id, c); wanted.delete(ids.get(c.id)); }
        if (!wanted.size) break;
      }
    }
    mapAgents(earlier, launched);
  } else lines.return();
  const said = (x) => out.failures.push(x);
  const { failuresIn, deadlineAgents, EVENTS } = await import('./events.mjs');
  const late = deadlineAgents(events || EVENTS());
  const callAgent = new Map([...byAgent].map(([a, c]) => [c.id, a]));
  // (a review's call in a tree's second round or later: the round is the reviewed tree's, by the call's id)
  const second = (id) => !!id && Object.values(rounds).some((r) => r && r.n >= 2 && (r.ids || []).includes(id));
  // (a review's report that opens clean found nothing: a second round's clean verdict is no failure)
  const findings = (t) => !CLEAN.test(String(t || '').trim().split('\n')[0].trim());
  const counted = new Set(), again = (id, what) => { if (counted.has(id)) return; counted.add(id); said(`a review's findings again, a tree at its second round: ${what}`); };
  for (const n of notes) {
    for (const { status, task, summary, body: b } of backgroundOutcomes(n)) {
      const what = summary.split('\n')[0].slice(0, 100), use = (b.match(/<tool-use-id>([^<]+)<\/tool-use-id>/) || [])[1];
      if (FAIL.statuses.includes(status)) said(`a background job ${status}: ${what}`);
      else if (late.has(task) || late.has(callAgent.get(use))) said(`an agent did not finish, denied at its deadline: ${what}`);
      else if (second(use) && findings((b.match(/<result>([\s\S]*?)(?:<\/result>|$)/) || [])[1])) again(use, what);
    }
    for (const [, agent, a0, b0] of n.matchAll(HANDBACK)) {
      const [a, b] = [a0.trim(), b0.trim()], c = byAgent.get(agent);
      if (late.has(agent)) said(`an agent did not finish, denied at its deadline: ${String(c?.input?.description || a).slice(0, 100)}`);
      else if (c && isReview(c) && second(c.id) && findings(a)) again(c.id, String(c.input?.description || a).slice(0, 80));
    }
  }
  for (const r of results) {
    const c = calls.get(r.tool_use_id), text = typeof r.content === 'string' ? r.content : Array.isArray(r.content) ? r.content.map((x) => x.text || '').join('\n') : '';
    if (!c || REFUSAL.test(text)) continue; // (a gate's refusal: the call never ran)
    const cmd = String(c.input?.command || ''), launched = backgroundId(c.name, text) !== null, agent = c.name === 'Agent' || c.name === 'Task';
    if (c.name === 'Bash' && TIMEOUT.test(text)) said(`a command killed by its timeout: ${cmd.split('\n')[0].slice(0, 80)}`);
    else if (agent && !launched && late.has((text.match(/agentId: ([\w-]+)/) || [])[1])) said(`an agent did not finish, denied at its deadline: ${String(c.input?.description || '').slice(0, 80)}`);
    else if (agent && !launched && isReview(c) && second(c.id) && findings(text)) again(c.id, String(c.input?.description || '').slice(0, 80));
  }
  // (a land refused or red, a check red: as the program recorded it, in the turn)
  if (session && Number.isFinite(from)) {
    // (an agent's deadline is read at its report, above: never twice, never before the agent hands back)
    for (const e of failuresIn(session, from, Date.now(), events || EVENTS()).filter((x) => x.kind !== 'agent')) said(`a ${e.kind} ${e.outcome}: ${String(e.why || '').slice(0, 100)}`);
  }
  // (a lesson written to the plan this turn: an Edit or Write to a plan file whose text holds the line, or a shell
  // command naming a plan file whose text holds it, a heredoc or a script's write)
  for (const c of calls.values()) {
    const i = c.input || {}, put = [i.new_string, i.content, ...(i.edits || []).map((e) => e.new_string)].filter((x) => typeof x === 'string').join('\n');
    if (PLAN_PATH.test(String(i.file_path || '')) && LESSON_SAID.test(put)) out.lesson = true;
    if (c.name === 'Bash' && PLAN_NAMED.test(String(i.command || '')) && lessonIn(i.command)) out.lesson = true;
  }
  return out;
}

/* ── slowness ─────────────────────────────────────────────────────────────────────────────────────────────────────── */

const SLOW = VOCAB.slow, MIN = 60e3;
const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/* A front's appetite in ms: the plan's line "appetite (<front>): N min" (h, d) naming it, else the default (loose-ends.json
   slow), never under `floorMin`: a tiny appetite would cross a new multiple on almost every Stop. */
export function frontAppetiteMs(plan, name) {
  const line = String(plan || '').match(new RegExp(`^\\W*appetite\\W*\\(\\s*(?:worktree-)?${esc(name)}\\s*\\)\\W*:.*$`, 'im'));
  return Math.max((line && STAGES.appetiteMs(line[0])) || SLOW.frontMin * MIN, SLOW.floorMin * MIN);
}
/* The crossing a front's age has reached, in multiples of its appetite: 1, 2, 4, 8 … (0 under it), so a front left
   open is asked again ever more rarely, never on every multiple. */
export const crossing = (age, ms) => { const k = Math.floor(age / ms); return k < 1 ? 0 : 2 ** Math.floor(Math.log2(k)); };
/* What says this session is slow, from data no prose resets (§D 28, report 2eef2e4e; values in loose-ends.json slow):
   each front of `session` (worktree.mjs fronts, in each repo of `repos`) older than its appetite, its age from the
   earlier of its folder's creation (land-history.jsonl's born) and its first unlanded commit's author time, keyed by
   the crossing reached (crossing), so each is asked once; and the lock waits of `session` (lock.mjs lockWaits, or
   `waits`) longer than the default, ended or live, those begun during one wait asked about with it, keyed by its start,
   every member's key kept (`keys`): a wait asked about once is not asked again when an earlier one comes to light:
   commands queued at once wait on one cause (report fb42dd51). → [{ key, what }]; the Stop hook asks for a
   lesson on each as on a failure (stopCheck). `plan` defaults to the session's plan file. It runs at every Stop: its
   git calls share one budget (`budgetMs`), each capped at 3 s; past it, what was read is said, and once a session how
   many fronts were not (silent before 2026-12-23: a session with nine open fronts never heard of one). */
export async function slowness(session, { repos = [], plan, now = Date.now(), waits, budgetMs = SLOW.budgetMs } = {}) {
  if (!session) return [];
  const deadline = Date.now() + budgetMs;
  if (plan === undefined) { try { plan = fs.readFileSync((await import('./state-dir.mjs')).planPath(session), 'utf8'); } catch { plan = ''; } }
  const { fronts, landWay } = await import('../shared/worktree.mjs');
  const out = [];
  for (const main of new Set(repos)) {
    let open = []; try { open = fronts(main, session, plan, { deadline }); } catch { /* not a repo */ }
    const unread = open.filter((f) => f.unread), causes = [...new Set(unread.map((f) => f.unread))].join('; ');
    if (unread.length) out.push({ key: `lesson|slow|unread|${main}`, what: `${unread.length} of ${open.length} open fronts not read (${causes}; ${budgetMs} ms for all): ${unread.map((f) => f.name).join(', ')}, so neither their age nor their size is known` });
    for (const f of open) {
      if (f.unread) continue;
      let born = null; try { born = fs.statSync(path.join(main, '.claude', 'worktrees', f.name)).birthtimeMs || null; } catch { /* gone */ }
      const times = [born, f.first].filter((t) => Number.isFinite(t) && t > 0);
      if (!times.length) continue;
      const start = Math.min(...times), ms = frontAppetiteMs(plan, f.name), k = crossing(now - start, ms);
      if (!k) continue;
      out.push({ key: `lesson|slow|front|${main}|${f.name}|${ms}|${k}`, what: `front ${f.name} at ${Math.round((now - start) / MIN)} min, past its appetite of ${Math.round(ms / MIN)} min; ${landWay(f)}, mark it parked on its line in the plan, or remove the worktree (git worktree remove)` });
    }
  }
  if (!waits) { try { waits = (await import('../shared/lock.mjs')).lockWaits(); } catch { waits = []; } }
  const spans = [], long = waits.filter((x) => x.session === session).map((w) => ({ at: w.at, end: w.end ?? now, live: !w.end })).filter((w) => w.end - w.at > SLOW.waitMin * MIN);
  for (const w of long.sort((a, b) => a.at - b.at)) {
    const s = spans.at(-1), ms = w.end - w.at;
    // (joined to the span's first wait only: joined one to the next, a day of waits would be one, asked once)
    if (!s || w.at > s.end) spans.push({ at: w.at, end: w.end, n: 1, all: [w.at], live: w.live, longest: ms });
    else { s.n++; s.all.push(w.at); if (ms > s.longest) { s.longest = ms; s.live = w.live; } }
  }
  for (const s of spans) out.push({ key: `lesson|slow|wait|${s.at}`, keys: s.all.map((at) => `lesson|slow|wait|${at}`), what: `a lock wait of ${Math.round(s.longest / MIN)} min, over ${SLOW.waitMin} min${s.n > 1 ? `, the longest of ${s.n} at once` : ''}${s.live ? ' (still waiting)' : ''}` });
  return out;
}

/* ── state ─────────────────────────────────────────────────────────────────────────────────────────────────────────── */

const LAND = re(VOCAB.state.land, 'i');
const NO_VERIFY = MARKERS.find((m) => m.kind === 'no-verify').re;
// (only a git command whose hooks the flag skips: a search for the flag, or a script taking one of its own, is none)
const GIT_HOOKED = /^(?:\w+=\S*\s+)*git\s+(?:-[Cc]\s+\S+\s+)*(?:commit|push|merge|rebase|am|cherry-pick|revert)\b/;
const SCRATCH = re(VOCAB.state.scratchpad);

/* The state checks (LE3's second piece), over sessionState's findings and the last message's Open: section (openItems).
   An Open: item counts in the last message, or with its blocker in the session's latest earlier reply that has an Open:
   section (state.named): it stays named until its state changes (the worktree gone, the land done) or a later Open:
   section drops it, so no reply repeats it. An earlier item names a land only beside the commits' branch or repo.
   On a writing turn: a worktree, branch or stash this session made that still exists, unless an Open: item names it; its
   commits not on origin/main with no land queued or running, unless an Open: item names the land (Decision 4); a temp
   file it wrote outside its repos and the scratchpad, always. On any turn, "Open: nothing" while one of its background
   tasks or agents runs. Each by its own key, so it blocks once a session: → [{ key, say }] */
export function stateFindings(state, open, wrote) {
  const out = [];
  const word = (n) => new RegExp(`(^|[^\\w-])${n.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}(?![\\w-])`);
  const earlier = (state.named || []).map((text) => ({ text }));
  const items = [...open.items, ...earlier];
  const names = (list, ns) => list.some((it) => ns.some((n) => n && word(n).test(it.text)));
  const named = (ns) => names(items, ns);
  const landNamed = (u) => open.items.some((it) => LAND.test(it.text))
    || names(earlier.filter((it) => LAND.test(it.text)), [u.branch, u.branch && u.branch.replace(/^worktree-/, ''), path.basename(u.repo)]);
  if (wrote) {
    for (const m of state.made || []) if (!named(m.names)) out.push({ key: `made|${m.kind}|${m.id}`, say: `a ${m.kind} this session made still exists and no Open: item names it: ${m.id}. Remove it, or name it under Open: with what blocks it` });
    for (const u of state.unlanded || []) if (!u.landing && !landNamed(u)) out.push({ key: `unlanded|${u.repo}|${u.sha}`, say: `this session's commits on ${u.branch || 'a detached HEAD'} in ${u.repo} (to ${u.sha.slice(0, 8)}) are not on origin/main and no land is queued or running: land them (bin/land), or name the land under Open: with what blocks it` });
    for (const h of state.added || []) out.push({ key: `added|${h.kind}|${h.file}|${h.text}`, say: `${h.kind} in a line this session added, ${h.file === 'message' ? `commit ${h.commit}'s message` : `${h.file}:${h.line}${h.commit ? ` (commit ${h.commit})` : ''}`}: ${h.text.slice(0, 120)}. Close it, or waive it on its line: keep(${h.kind}): <reason> — <owner>` });
    for (const b of state.bypass || []) out.push({ key: `bypass|${b}`, say: `a hook bypassed by this session's own command (--no-verify): ${b}. Run it again through its hooks` });
    for (const t of state.temps || []) out.push({ key: `temp|${t}`, say: `a temp file this session wrote outside its repos and the scratchpad: ${t}. Delete it, or move what is worth keeping to ${VOCAB.state.keep}` });
  }
  for (const p of state.outliving || []) out.push({ key: `outliving|${p.pid}`, say: `a process outlives the agent that started it, under ${p.worktree}: pid ${p.pid} ${p.command}. Stop it: ${p.kill}` });
  if (open.clear) for (const r of state.running || []) out.push({ key: `running|${r.id}`, say: `"Open: nothing" while this session's background ${r.kind} ${r.id} (${r.what.slice(0, 80)}) still runs: name it under Open: with what it waits on, or stop it` });
  return out;
}

/* A shell command's parts, each with the folder it runs in: heredoc bodies and quoted text taken out (a message that
   says `git branch x` makes no branch), split at && || ; | and newlines, a `cd <dir>` part moving the folder for those
   after it. */
export function shellParts(command, cwd) {
  const cmd = String(command || '').replace(/<<-?\s*['"]?(\w+)['"]?[\s\S]*?\n\1\b/g, '')
    .replace(/'([^'\s$`]+)'|"([^"\s$`\\]+)"/g, (_, a, b) => a ?? b).replace(/'[^']*'|"(?:[^"\\]|\\.)*"/g, "''");
  let dir = cwd;
  const out = [];
  for (const p of cmd.split(/&&|\|\||[;|\n]/)) {
    const t = p.trim();
    if (!t) continue;
    const cd = t.match(/^cd\s+(\S+)$/);
    if (cd) { dir = path.resolve(dir, home(cd[1])); continue; }
    out.push({ dir, text: t });
  }
  return out;
}

/* What one shell part makes that outlives it: { kind, dir, ... } or null. A worktree (git worktree add, its path and
   -b branch; bin/worktree, its path read from the result), a branch (checkout -b, switch -c, branch <name>), a stash
   (its description read from the result), a commit (its branch and sha read from the result). */
export function makes({ dir, text: raw }) {
  const text = raw.replace(/\s+\d*>>?&?\s*\S+/g, '').trim();
  const wt = text.match(/(?:^|\/)(?:bin\/worktree|worktree\.mjs)\s+([^-\s]\S*)\s*$/);
  if (wt) return { kind: 'worktree-tool', dir };
  const g = text.match(/^(?:\w+=\S*\s+)*git\s+((?:-[Cc]\s+\S+\s+)*)(.*)$/);
  if (!g) return null;
  const c = g[1].match(/-C\s+(\S+)/);
  const at = c ? path.resolve(dir, home(c[1])) : dir;
  const rest = g[2];
  const add = rest.match(/^worktree\s+add\s+(.*)$/);
  if (add) {
    const t = add[1].split(/\s+/);
    let branch = null, where = null;
    for (let i = 0; i < t.length; i++) {
      if (/^-[bB]$/.test(t[i])) branch = t[++i];
      else if (/^--(reason|orphan)$/.test(t[i])) i++;
      else if (!t[i].startsWith('-') && where === null) where = t[i];
    }
    return where && where !== "''" ? { kind: 'worktree', dir: at, path: path.resolve(at, home(where)), branch } : null;
  }
  const nb = rest.match(/^(?:checkout|switch)\s+(?:\S+\s+)*?-[bBcC]\s+([^-\s]\S*)/) || rest.match(/^branch\s+([^-\s']\S*)(?:\s+\S+)?\s*$/);
  if (nb) return { kind: 'branch', dir: at, name: nb[1] };
  if (/^stash(?:\s+(?:push|save)\b.*|\s+-.*)?$/.test(rest)) return { kind: 'stash', dir: at };
  if (/^commit\b/.test(rest)) return { kind: 'commit', dir: at };
  return null;
}

const resultText = (c) => (typeof c.content === 'string' ? c.content : Array.isArray(c.content) ? c.content.map((x) => x.text || '').join('\n') : '');
const inside = (f, dirs) => dirs.some((d) => f === d || f.startsWith(d.endsWith('/') ? d : d + '/'));

/* What this session made and still holds, from its own tool calls in its transcript, checked against git and the disk
   now (LE3's second piece): { made: [{ kind, id, names }], running: [{ kind, id, what }], unlanded: [{ repo, branch,
   sha, landing }], temps: [path], named: [Open: item text] }, `named` the Open: items with a blocker in the session's
   latest reply with an Open: section (an assistant text, a subagent's sidechain not counted; "Open: nothing" names none). Only the session's own calls are read; a worktree a harness made for it (a
   subagent's) is never its own. `repos`: the folders a commit, branch or worktree counts in (the toolkit and the
   registered projects, their worktrees inside them). No transcript: nothing. */
export async function sessionState(transcript, { repos = [], tmpdir = os.tmpdir(), session = path.basename(String(transcript || '')).replace(/\.jsonl$/, ''), added = true, cwd = process.cwd(), probe = liveProcesses } = {}) {
  const none = { made: [], running: [], outliving: [], unlanded: [], temps: [], added: [], bypass: [], named: [], note: '' };
  if (!hasTranscript(fs, transcript)) return none;
  const { transcriptLines, written, backgroundId, backgroundEnds, mayEnd, mayLaunch } = await import('./stop-items.mjs');
  const pending = new Map(); // tool_use id → what its result says
  const worktrees = new Map(), branches = [], stashes = [], commits = [], temps = new Set(), running = new Map(), edited = new Map(), bypass = new Set(), monitors = [], agents = new Map();
  let named = [];
  const tmpRoots = [...new Set([tmpdir, ...VOCAB.state.tmp])].map((d) => (d.endsWith('/') ? d : d + '/'));
  const isTemp = (f) => tmpRoots.some((d) => f.startsWith(d)) && !SCRATCH.test(f) && !inside(f, repos);
  for (const line of transcriptLines(fs, transcript)) {
    // (only a line that may be a call, a pending result or a task's end is parsed: the rest is skipped unread)
    const call = line.includes('"tool_use"');
    // (a reply of the session's that may hold an Open: section)
    const reply = line.includes('"assistant"') && OPEN_LABEL.test(line);
    let result = !call && pending.size && line.includes('"tool_result"') && [...line.matchAll(/"tool_use_id":"([^"]+)"/g)].map((m) => m[1]).filter((id) => pending.has(id));
    // (a shell call's result is read for a background id only where it may say one (mayLaunch): every shell call may be
    // sent there, and parsing each result whole would cost the budget)
    if (result && !mayLaunch(line)) {
      for (const id of result) { const w = pending.get(id).filter((x) => !x.lazy); if (w.length) pending.set(id, w); else pending.delete(id); }
      result = result.some((id) => pending.has(id));
    } else result = !!(result && result.length);
    const ended = !call && !result && !reply && mayEnd(line);
    if (!call && !result && !ended && !reply) continue;
    if (ended) {
      // (the transcript writes an end several times, some copies after the agent was started again: an agent's is read
      // where it arrives, its enqueue record; a shell job never starts again, so any copy ends it)
      const arrives = /"operation":"enqueue"/.test(line);
      for (const e of backgroundEnds(line)) if (arrives || !agents.has(e.task)) running.delete(e.task);
      continue;
    }
    let rec;
    try { rec = JSON.parse(line); } catch { continue; /* a cut line: its record is lost to every reader */ }
    if (rec.sessionId && session && rec.sessionId !== session) continue;
    if (rec.type !== 'assistant' && rec.type !== 'user') continue; // (a request's copy of the messages, with no time of its own)
    for (const c of rec.message?.content || []) {
      if (c.type === 'text' && rec.type === 'assistant' && !rec.isSidechain) {
        // (the latest Open: section replaces what an earlier one named: an item dropped, or "Open: nothing", is owed again)
        const o = openItems(c.text);
        if (o.present) named = o.items.filter((it) => blocked(it.text)).map((it) => it.text);
        continue;
      }
      if (c.type === 'tool_result' && pending.has(c.tool_use_id)) {
        const what = pending.get(c.tool_use_id), text = resultText(c);
        pending.delete(c.tool_use_id);
        for (const w of what) {
          if (w.kind === 'background') { const id = backgroundId(w.type === 'task' ? 'Bash' : 'Agent', text); if (id) running.set(id, w); if (id && w.type === 'agent') agents.set(id, { ...w, since: Date.parse(rec.timestamp) || 0 }); if (agents.has(id)) running.set(id, agents.get(id)); }
          // (a message to an agent that had ended, or ends before it reads it, starts it again, with its brief and what it left running)
          if (w.kind === 'resume') { const id = (text.match(/"resumedAgentId":"([^"]+)"/) || text.match(/Message queued for delivery to ([\w-]+)/) || [])[1]; if (agents.has(id)) running.set(id, agents.get(id)); }
          if (w.kind === 'worktree-tool') { const p = (text.match(/^\/\S+$/m) || [])[0]; if (p) worktrees.set(p, { path: p, branch: `worktree-${path.basename(p)}` }); }
          if (w.kind === 'stash') { const d = (text.match(/Saved working directory and index state (.+)/) || [])[1]; if (d) stashes.push({ dir: w.dir, desc: d.trim() }); }
          if (w.kind === 'commit') { const m = text.match(/^\[(.+?) ([0-9a-f]{7,40})\]/m); if (m) commits.push({ dir: w.dir, branch: m[1].replace(/^detached HEAD$/, '').replace(/ \(root-commit\)$/, ''), sha: m[2] }); }
        }
        continue;
      }
      if (c.type !== 'tool_use') continue;
      const input = c.input || {};
      const cwd = rec.cwd || process.cwd();
      for (const f of written(c, cwd)) {
        if (isTemp(f)) { temps.add(f); continue; }
        if (!inside(f, repos)) continue;
        // (what an Edit or Write put in, so an uncommitted line someone else left in the file is not this session's;
        // a shell write's text is unknown, and every uncommitted line of its file counts)
        const put = c.name === 'Bash' ? null : [input.new_string, input.content, ...(input.edits || []).map((e) => e.new_string)].filter((x) => typeof x === 'string').join('\n');
        const had = edited.get(f);
        edited.set(f, had === null || put === null ? null : (had ? had + '\n' : '') + put);
      }
      const wait = [];
      if (c.name === 'Agent' || c.name === 'Task') wait.push({ kind: 'background', type: 'agent', what: input.description || '', command: '', prompt: String(input.prompt || '') });
      if (c.name === 'Bash') wait.push({ kind: 'background', type: 'task', what: input.description || input.command || '', command: input.command || '', lazy: true });
      if (c.name === 'SendMessage') wait.push({ kind: 'resume' });
      // (a Monitor's end is not told apart from its events: its shell still alive is what says it runs, outlivers)
      if (c.name === 'Monitor' && input.command) monitors.push(input.command);
      if (['TaskStop', 'KillShell'].includes(c.name)) running.delete(input.task_id || input.shell_id);
      if (c.name === 'Bash') {
        for (const part of shellParts(input.command, cwd)) {
          // (a hook bypassed by the session's own command, its quoted text taken out: a message that names the flag is none)
          if (GIT_HOOKED.test(part.text) && NO_VERIFY.test(part.text)) bypass.add(String(input.command).trim().split('\n')[0].slice(0, 160));
          const m = makes(part);
          if (!m || !inside(m.dir, repos)) continue;
          if (m.kind === 'worktree') worktrees.set(m.path, { path: m.path, branch: m.branch, dir: m.dir });
          else if (m.kind === 'branch') branches.push(m);
          else wait.push(m);
        }
      }
      if (wait.length && c.id) pending.set(c.id, wait);
    }
  }
  const git = (dir, args) => { try { return execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', timeout: 3000, stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; } };
  const made = [];
  const held = new Set();
  for (const w of worktrees.values()) {
    if (!fs.existsSync(w.path)) continue;
    made.push({ kind: 'worktree', id: w.path, names: [path.basename(w.path), w.branch].filter(Boolean) });
    if (w.branch) held.add(w.branch);
  }
  const common = new Map();
  const repoOf = (dir) => { if (!common.has(dir)) common.set(dir, git(dir, ['rev-parse', '--path-format=absolute', '--git-common-dir'])); return common.get(dir); };
  // (a branch a worktree of this session holds is named with it; one bin/worktree made outlives its folder)
  for (const w of worktrees.values()) if (w.branch && !fs.existsSync(w.path)) branches.push({ dir: w.dir || path.dirname(w.path), name: w.branch });
  const seenBranch = new Set();
  for (const b of branches) {
    if (held.has(b.name) || git(b.dir, ['rev-parse', '--verify', '-q', `refs/heads/${b.name}`]) === null) continue;
    const id = `${b.name} in ${(repoOf(b.dir) || b.dir).replace(/\/\.git$/, '')}`;
    if (seenBranch.has(id)) continue;
    seenBranch.add(id);
    made.push({ kind: 'branch', id, names: [b.name, b.name.replace(/^worktree-/, '')] });
  }
  const lists = new Map();
  for (const s of stashes) {
    if (!lists.has(s.dir)) lists.set(s.dir, (git(s.dir, ['stash', 'list', '--format=%gs']) || '').split('\n'));
    if (lists.get(s.dir).includes(s.desc)) made.push({ kind: 'stash', id: s.desc, names: ['stash', s.desc] });
  }
  const run = [...running].map(([id, r]) => ({ id, kind: r.type, what: r.what, command: r.command }));
  // (a worktree of this session that no running agent of this session was briefed on, and not the one the session works
  // in: a process there outlived its agent)
  const real = (f) => { try { return fs.realpathSync(f); } catch { return null; } };
  const here = real(cwd);
  const briefs = [...running.values()].filter((r) => r.type === 'agent' && r.prompt).map((r) => r.prompt);
  const idle = [...worktrees.values()].map((w) => real(w.path)).filter((p) => p && !(here && inside(here, [p])) && !briefs.some((b) => briefedOn(b, p, real)));
  // (the first launch among the agents running now: what started since may be one of theirs, wherever its brief sends it)
  const since = Math.min(...[...running.values()].filter((r) => r.type === 'agent').map((r) => r.since));
  let outliving = [], note = '';
  if (idle.length) { const pr = probe(); note = pr.note || ''; outliving = pr.note ? [] : outlivers(idle, { ...pr, tasks: run.filter((r) => r.kind === 'task').map((r) => r.id), monitors, since }); }
  // the last commit on each branch this session committed to: the ones before it are its ancestors, or were amended away
  const unlanded = [];
  const tips = new Map();
  for (const c of commits) {
    const dir = fs.existsSync(c.dir) ? c.dir : repos.find((r) => inside(c.dir, [r]));
    const repo = dir && repoOf(dir);
    if (repo) tips.set(`${repo}|${c.branch}`, { ...c, dir, repo });
  }
  if (tips.size) {
    const { merged } = await import('../toolkit-check/leftovers.mjs');
    const { queued } = await import('../shared/land.mjs');
    for (const t of tips.values()) {
      // (the branch as it stands, rebased or added to since; a commit on no branch by its own sha)
      const ref = t.branch && git(t.dir, ['rev-parse', '--verify', '-q', `refs/heads/${t.branch}`]);
      if (ref) t.sha = ref;
      if (git(t.dir, ['rev-parse', '--verify', '-q', 'origin/main']) === null || git(t.dir, ['cat-file', '-e', `${t.sha}^{commit}`]) === null) continue;
      if (merged(t.dir, t.sha, 'origin/main')) continue;
      // (a commit no local branch holds any more was dropped on purpose, not left)
      if (!git(t.dir, ['for-each-ref', '--count=1', '--contains', t.sha, 'refs/heads'])) continue;
      const landing = queued(t.dir).some((q) => q.branch === t.branch) || run.some((r) => /\bbin\/land\b|\bland\.mjs\b/.test(r.command));
      unlanded.push({ repo: t.repo.replace(/\/\.git$/, ''), branch: t.branch, sha: t.sha, landing });
    }
  }
  return { made, running: run, outliving, note, unlanded, temps: [...temps].filter((f) => fs.existsSync(f)), added: added ? turnAdded(edited, commits, repos) : [], bypass: [...bypass], named };
}

/* Whether an agent's brief names the worktree `wt` (its real path): a path in it, absolute or from ~, that resolves (a
   symlink, /tmp for /private/tmp) to the worktree or inside it, or the worktree's folder name as `.claude/worktrees/<name>`
   or `worktree <name>`. */
export function briefedOn(brief, wt, real = (f) => { try { return fs.realpathSync(f); } catch { return null; } }) {
  const name = path.basename(wt).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (new RegExp(`(?:\\.claude/worktrees/|\\bworktree[ \\t]+)${name}(?![\\w-])`).test(brief)) return true;
  for (const [m] of String(brief).matchAll(/(?:~|\/)[^\s'"`),;:<>]*/g)) {
    // (a path not made yet resolves through its nearest folder that exists)
    let f = home(m.replace(/[.]+$/, '')), rest = '';
    for (let n = 0; f && f !== '/' && n < 64 && !real(f); n++) { rest = path.join(path.basename(f), rest); f = path.dirname(f); }
    const r = real(f);
    if (r && inside(path.join(r, rest), [wt])) return true;
  }
  return false;
}

// (one probe command, killed at the budget's end so a hung lsof cannot overrun it: → { out, why })
const probeRun = (cmd, args, ms) => {
  if (ms < 20) return { out: '', why: `${cmd}: no time left in the budget` };
  // (a UTF-8 locale: in C, ps writes é as M-CM-), and a command's text is matched)
  const r = spawnSync(cmd, args, { encoding: 'utf8', timeout: ms, killSignal: 'SIGKILL', maxBuffer: 1 << 24, stdio: ['ignore', 'pipe', 'ignore'], env: { ...process.env, LC_ALL: 'en_US.UTF-8' } });
  if (r.error) return { out: '', why: `${cmd}: ${r.error.code === 'ETIMEDOUT' ? `past ${ms} ms` : r.error.message}` };
  if (!r.stdout) return { out: '', why: `${cmd}: no output (exit ${r.status})` };
  return { out: r.stdout, why: '' };
};

/* The live processes now, read once under one budget (VOCAB.state.processBudgetMs): one `ps` for each pid, its parent,
   its group, its start and its command, and one `lsof` for the folder (cwd) and output of the root's descendants only, this hook's chain and
   lands (and what runs under them) left out; none, no lsof (a whole-machine lsof overran the budget under load). `root`:
   the session's own claude process, the hook's nearest ancestor running claude, unless given. `run`: the command runner
   (tests inject it). → { procs: [{ pid, ppid, pgid, start, command, cwd, task }], self: Set of this hook's pid and its ancestors,
   root, note: why the probe did not run, or '' }, `task` the background task whose output file it writes to, if any */
export function liveProcesses(budget = VOCAB.state.processBudgetMs, { root = null, run = probeRun } = {}) {
  const end = Date.now() + budget;
  const ps = run('ps', ['-axo', 'pid=,ppid=,pgid=,etime=,command='], end - Date.now());
  if (ps.why) return { procs: [], self: new Set(), root, note: `orphan probe did not run: ${ps.why}` };
  const procs = new Map(), now = Date.now();
  for (const l of ps.out.split('\n')) {
    const m = l.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(?:(\d+)-)?([\d:]+)\s+([\s\S]*)$/); // (a U+2028 in a command ends no line; etime is [[dd-]hh:]mm:ss)
    if (m) procs.set(+m[1], { pid: +m[1], ppid: +m[2], pgid: +m[3], start: now - 1000 * (86400 * (m[4] || 0) + m[5].split(':').reduce((n, x) => 60 * n + +x, 0)), command: m[6], cwd: null });
  }
  const self = new Set();
  for (let p = process.pid; p > 1 && !self.has(p); p = procs.get(p)?.ppid ?? 0) {
    self.add(p);
    if (root === null && p !== process.pid && /(?:^|\/)claude(?:\s|$)|claude-code\/cli\.m?js/.test(procs.get(p)?.command || '')) root = p;
  }
  if (root === null) return { procs: [], self, root, note: 'orphan probe did not run: no claude process among the hook\'s ancestors' };
  const kids = new Map();
  for (const p of procs.values()) { if (!kids.has(p.ppid)) kids.set(p.ppid, []); kids.get(p.ppid).push(p.pid); }
  const want = [];
  for (const queue = [...(kids.get(root) || [])], seen = new Set([root]); queue.length;) {
    const p = queue.shift();
    if (seen.has(p) || LAND_RUN.test(procs.get(p).command)) continue;
    seen.add(p);
    if (!self.has(p)) want.push(p);
    queue.push(...(kids.get(p) || []));
  }
  if (!want.length) return { procs: [...procs.values()], self, root, note: '' };
  const ls = run('lsof', ['-a', '-d', 'cwd,1,2', '-p', want.join(','), '-Fnf'], end - Date.now());
  if (ls.why) return { procs: [], self, root, note: `orphan probe did not run: ${ls.why}` };
  let pid = null, fd = '';
  for (const l of ls.out.split('\n')) {
    if (l[0] === 'p') pid = +l.slice(1);
    else if (l[0] === 'f') fd = l.slice(1);
    else if (l[0] === 'n' && procs.has(pid)) { const p = procs.get(pid); if (fd === 'cwd') p.cwd = l.slice(1); else p.task ||= (l.match(/\/tasks\/([\w-]+)\.output$/) || [])[1]; }
  }
  return { procs: [...procs.values()], self, root, note: '' };
}

const LAND_RUN = /(?:^|[\s/])bin\/land(?:\s|$)|(?:^|[\s/])land\.mjs(?:\s|$)/;

/* The process groups under a worktree no running agent of the session holds (`idle`), by their folder (cwd), counting
   only the session's own claude process's descendants (`root`). A land and what runs under it are left out (the land
   check owns it), and so are this hook and its ancestors. One per group, named by its leader, stopped by the group
   (a group the hook's ancestors share is stopped by pid). What runs under a background command of the session's own
   that is still live (`tasks`: their ids) is that command's, no agent's: the harness gives each the output file
   tasks/<id>.output, which it keeps through an `exec` that leaves none of the command's text (report eebf2778). A
   Monitor's writes to a socket, so it is known by its text (`monitors`): the harness runs it as
   `zsh -c … eval '<command>' [< /dev/null] && pwd -P >| …`, matched whole, so another shell of the same text is taken for
   it: which of the two is an agent's is not known, and a kill line on the session's own is the worse miss. What
   started once an agent that still runs was launched (`since`) may be that one's, whatever worktree it was sent to
   (report 0970d836), and nothing the probe reads says whose: it is named once those agents have ended. The start read
   is that of its shell, the process right under the root. → [{ pid, pgid, command, worktree, kill }] */
const bare = (s) => String(s).replace(/\\[0-7]{3}|[^\x21-\x7e]|['"\\?]/g, '').replace(/M-\^?[!-\[\]-~]|\^[@-\[\]-_]/g, ''); // macOS's ps writes a newline as \012, a carriage return as ^M, Linux's either as ?; the shell's quoting goes too
export function outlivers(idle, { procs = [], self = new Set(), root = null, tasks = [], monitors = [], since = Infinity } = {}) {
  const by = new Map(procs.map((p) => [p.pid, p]));
  const lands = new Set(procs.filter((p) => LAND_RUN.test(p.command)).map((p) => p.pid));
  const texts = monitors.map(bare).filter(Boolean).map((c) => `eval${c}`), whole = (c) => texts.some((t) => ['</dev/null', ''].some((i) => c.includes(`${t}${i}&&pwd-P>|`)));
  const shells = new Set(procs.filter((p) => tasks.includes(p.task) || (texts.length && p.command.includes('eval ') && whole(bare(p.command)))).map((p) => p.pid));
  const own = new Set([...self].map((p) => by.get(p)?.pgid).filter(Boolean));
  const up = (pid, hit) => { for (let p = by.get(pid)?.ppid ?? 0, n = 0; p > 1 && n < 64; p = by.get(p)?.ppid ?? 0, n++) { const h = hit(p); if (h === 'stop') return false; if (h) return true; } return false; };
  const groups = new Map();
  for (const p of procs) {
    if (self.has(p.pid) || lands.has(p.pid) || !p.cwd || root === null || !up(p.pid, (q) => q === root) || up(p.pid, (q) => q === root ? 'stop' : lands.has(q)) === true) continue; // a land between it and the root: a land above the root (the hook run inside a land) is not its
    const w = idle.find((d) => inside(p.cwd, [d]));
    if (!w || shells.has(p.pid) || up(p.pid, (q) => q === root ? 'stop' : shells.has(q))) continue;
    let top = p.pid;
    up(p.pid, (q) => { if (q === root) return 'stop'; top = q; return false; });
    if (by.get(top)?.start > since - 2000) continue; // (etime counts whole seconds)
    const g = own.has(p.pgid) ? `pid ${p.pid}` : `group ${p.pgid}`;
    if (!groups.has(g)) groups.set(g, { w, p, own: own.has(p.pgid) });
  }
  return [...groups.values()].map(({ w, p, own: o }) => {
    const lead = (!o && by.get(p.pgid)) || p;
    return { pid: lead.pid, pgid: p.pgid, command: lead.command.slice(0, 80), worktree: w, kill: o ? `kill ${p.pid}` : `kill -- -${p.pgid}` };
  });
}

/* The loose ends in the lines this session added (finding 1 of the whole-work review): in each repo it touched (the
   toolkit, a registered project, a worktree of either), the uncommitted lines of the files it edited, and its own
   commits still on a local branch and not on origin/main, their messages and their added lines, through the same
   detectors as bin/check (scanAdded, scanMessage). Each git call is bounded at 3 s; one that fails reads nothing.
   → [{ kind, file, line, text, commit }] */
export function turnAdded(edited, commits, repos, ctx = defaultCtx(), budget = VOCAB.state.addedBudgetMs) {
  // (every git call shares one deadline, so the scan holds the Stop hook's 2 s whatever the number of repos; a call past
  // it reads nothing, and its repo's lines are not said this stop)
  const end = Date.now() + budget;
  const git = (dir, args) => { const left = end - Date.now(); if (left < 20) return null; try { return execFileSync('git', ['-C', dir, '--literal-pathspecs', ...args], { encoding: 'utf8', timeout: left, maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return null; } };
  const tops = new Map();
  const top = (dir) => { if (!tops.has(dir)) tops.set(dir, (git(dir, ['rev-parse', '--show-toplevel']) || '').trim() || null); return tops.get(dir); };
  const near = (f) => { let d = path.dirname(f); while (d !== path.dirname(d) && !fs.existsSync(d)) d = path.dirname(d); return d; };
  const byRepo = new Map(), put = new Map();
  const at = (r) => { if (!byRepo.has(r)) byRepo.set(r, { files: new Set(), shas: new Set() }); return byRepo.get(r); };
  const files = edited instanceof Map ? edited : new Map([...edited].map((f) => [f, null]));
  for (const [f, text] of files) { const r = top(near(f)); if (r && inside(f, [r])) { at(r).files.add(path.relative(r, f)); put.set(path.join(r, path.relative(r, f)), text); } }
  for (const c of commits) { const r = fs.existsSync(c.dir) && top(c.dir); if (r) at(r).shas.add(c.sha); }
  const out = [];
  for (const [repo, { files, shas }] of byRepo) {
    if (files.size) {
      const rel = [...files];
      const diff = git(repo, ['diff', 'HEAD', '-U0', '--no-color', '--no-ext-diff', '--', ...rel]) || '', lines = addedLines(diff);
      for (const f of (git(repo, ['ls-files', '-o', '--exclude-standard', '-z', '--', ...rel]) || '').split('\0').filter(Boolean)) {
        let text = ''; try { text = fs.readFileSync(path.join(repo, f), 'utf8'); } catch { continue; /* gone since listed */ }
        if (!text.includes('\0')) text.split('\n').forEach((t, i) => lines.push({ file: f, line: i + 1, text: t }));
      }
      // (an uncommitted line counts where the session's own Edit or Write put it in: one left there before is another's)
      const own = (h) => { const t = put.get(path.join(repo, h.file)); return t == null || t.includes(h.text); };
      for (const h of scanAdded(lines, ctx, atDisk(repo, diff))) if (own(h)) out.push({ ...h, commit: '' });
    }
    if (!shas.size || git(repo, ['rev-parse', '--verify', '-q', 'origin/main']) === null) continue;
    // (its commits a local branch still holds and origin/main lacks: one amended away, rebased or landed is not read)
    const live = new Set((git(repo, ['rev-list', '--branches', 'HEAD', '--not', 'origin/main']) || '').split('\n').filter(Boolean));
    const mine = [...live].filter((x) => [...shas].some((s) => x.startsWith(s)));
    if (!mine.length) continue;
    for (const rec of (git(repo, ['show', '--no-walk', '-U0', '--no-color', '--no-ext-diff', '--format=%x1e%H%x1f%B%x1d', ...mine]) || '').split('\x1e').slice(1)) {
      const [head, diff = ''] = rec.split('\x1d');
      const [sha, body = ''] = head.split('\x1f');
      // (a branch may save unfinished work that says so; the land refuses it)
      for (const h of scanMessage(body, ctx)) if (h.kind !== SHORT.kind) out.push({ ...h, file: 'message', commit: sha.slice(0, 8) });
      for (const h of scanAdded(addedLines(diff), ctx, atCommit(repo, sha, diff))) out.push({ ...h, commit: sha.slice(0, 8) });
    }
  }
  return out;
}

/* ── replay ────────────────────────────────────────────────────────────────────────────────────────────────────────── */

const git = (repo, args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'pipe'] });

/* Every commit on `ref` since `since` (no merges), its message's hits and its added lines' hits, each with the commit. */
export function replay(repo, { since, ref = 'main', ctx = defaultCtx() } = {}) {
  const range = ['--no-merges', `--since=${since}`, ref];
  const hits = [];
  let commits = 0;
  for (const rec of git(repo, ['log', '--format=%x1e%H%x1f%B', ...range]).split('\x1e').slice(1)) {
    const [sha, body] = rec.split('\x1f');
    commits++;
    for (const h of scanMessage(body, ctx)) hits.push({ ...h, commit: sha.slice(0, 8), where: 'message' });
  }
  for (const rec of git(repo, ['log', '-p', '-U0', '--no-color', '--no-ext-diff', '--format=%x1e%H', ...range]).split('\x1e').slice(1)) {
    const nl = rec.indexOf('\n');
    const sha = rec.slice(0, nl);
    for (const h of scanAdded(addedLines(rec.slice(nl + 1)), ctx, atCommit(repo, sha, rec.slice(nl + 1)))) hits.push({ ...h, commit: sha.slice(0, 8), where: 'code' });
  }
  return { commits, hits };
}

export function counts(hits) {
  const c = Object.fromEntries(KINDS.map((k) => [k, 0]));
  for (const h of hits) c[h.kind]++;
  return c;
}

/* `n` hits of each kind, evenly spaced over its list (repeatable: the same history samples the same hits). */
export function samples(hits, n = VOCAB.replay.samples) {
  const out = {};
  for (const k of KINDS) {
    const all = hits.filter((h) => h.kind === k);
    out[k] = all.length <= n ? all : Array.from({ length: n }, (_, i) => all[Math.floor((i * all.length) / n)]);
  }
  return out;
}

function writeLog(repo, since, ref, result) {
  const dir = home(VOCAB.replay.dir);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `replay-since-${since}.log`);
  const c = counts(result.hits), s = samples(result.hits);
  const lines = [`loose-ends replay of ${path.basename(repo)} ${ref} since ${since}: ${result.commits} commits, written ${new Date().toISOString()}`, ''];
  for (const k of KINDS) {
    lines.push(`## ${k}: ${c[k]} hit(s), ${s[k].length} sampled`, '');
    for (const h of s[k]) lines.push(`${h.commit} ${h.where === 'message' ? 'message' : h.file}:${h.line}${h.phrase ? ` [${h.phrase}]` : ''}  ${h.text.slice(0, 200)}`);
    lines.push('');
  }
  fs.writeFileSync(file, lines.join('\n'));
  return file;
}

/* The tree as it stands on disk: a file's text, a folder's names and what `diff` takes away, for the lines a change has
   not committed yet. */
function atDisk(repo, diff = '') {
  return {
    gone: goneFrom(diff),
    content: (file) => { try { return fs.readFileSync(path.join(repo, file), 'utf8'); } catch { return ''; /* gone or never there: no block */ } },
    list: (dir) => { try { return fs.readdirSync(path.join(repo, dir)); } catch { return []; /* no folder there */ } },
  };
}

/* The two dates a kind is enforced by: its own (enforced.kinds), else the gate's. */
const enforced = (kind) => VOCAB.enforced.kinds[kind] || VOCAB.enforced;
/* Where a hit goes: warned where its commit was authored before its kind's `since` and the warning window is still
   open (`warnUntil`), else refused. */
function sorter(now = Date.now()) {
  const refused = [], warned = [];
  const put = (h, at) => (now < Date.parse(enforced(h.kind).warnUntil) && Number.isFinite(at) && at < Date.parse(enforced(h.kind).since) ? warned : refused).push(h);
  return Object.assign(put, { refused, warned });
}

/* The deferrals and shortcuts the messages of a range say (git rev-list arguments), sorted as checkBranch sorts. bin/check
   reads them before its cache, as messages-check.sh reads project names: a message is not in the tree a cached green is
   keyed by. CHECK_SAVING=1 (the commit-msg hook, and a push to any branch but main): the commits are saved, not landed, so
   a shortcut is warned: unfinished work is saved saying what is left of it, and main does not receive it unowned. */
export function checkMessages(repo, range, ctx = defaultCtx(), now = Date.now()) {
  const put = sorter(now);
  let commits = 0;
  for (const rec of git(repo, ['log', '--no-merges', '--format=%x1e%H%x1f%aI%x1f%B', ...range]).split('\x1e').slice(1)) {
    const [sha, when, body] = rec.split('\x1f');
    commits++;
    for (const h of scanMessage(body, ctx)) {
      const hit = { ...h, commit: sha.slice(0, 8), where: 'message' };
      if (h.kind === SHORT.kind && process.env.CHECK_SAVING === '1') put.warned.push(hit); else put(hit, Date.parse(when));
    }
  }
  return { refused: put.refused, warned: put.warned, commits };
}

/* A branch's own loose ends: each commit since its base (its messages and its added lines) and the lines not yet
   committed. A hit in a commit authored before VOCAB.enforced.since is warned, never refused: a branch begun before the
   gate landed is held to what it was told, as the standards gate holds one (LE2; the person's ruling, 2026-12-11: "even
   for small work"). Lines not committed yet are always held. → { refused: [hit], warned: [hit], commits } */
export function checkBranch(repo, { base, ctx = defaultCtx(), now = Date.now(), committed = false } = {}) {
  let from; try { from = git(repo, ['merge-base', base, 'HEAD']).trim(); } catch { throw Object.assign(new Error(`no base to check from: ${base} and HEAD share no commit here`), { code: 'NOBASE' }); }
  const put = sorter(now);
  const m = checkMessages(repo, [`${from}..HEAD`], ctx, now);
  put.refused.push(...m.refused); put.warned.push(...m.warned);
  for (const rec of git(repo, ['log', '--no-merges', '-p', '-U0', '--no-color', '--no-ext-diff', '--format=%x1e%H%x1f%aI', `${from}..HEAD`]).split('\x1e').slice(1)) {
    const nl = rec.indexOf('\n');
    const [sha, when] = rec.slice(0, nl).split('\x1f');
    for (const h of scanAdded(addedLines(rec.slice(nl + 1)), ctx, atCommit(repo, sha, rec.slice(nl + 1)))) put({ ...h, commit: sha.slice(0, 8), where: 'code' }, Date.parse(when));
  }
  // (a push sends only commits: what is not committed is not read for it)
  if (committed) return { refused: put.refused, warned: put.warned, commits: m.commits };
  // (the lines not committed yet, a new file's included: git diff leaves untracked files out; a binary one has no lines)
  const diff = git(repo, ['diff', 'HEAD', '-U0', '--no-color', '--no-ext-diff']), lines = addedLines(diff);
  for (const f of git(repo, ['ls-files', '-o', '--exclude-standard', '-z']).split('\0').filter(Boolean)) {
    let text = ''; try { text = fs.readFileSync(path.join(repo, f), 'utf8'); } catch { continue; /* gone since listed */ }
    if (text.includes('\0')) continue;
    text.split('\n').forEach((t, i) => lines.push({ file: f, line: i + 1, text: t }));
  }
  for (const h of scanAdded(lines, ctx, atDisk(repo, diff))) put.refused.push({ ...h, commit: 'uncommitted', where: 'code' });
  return { refused: put.refused, warned: put.warned, commits: m.commits };
}
/* One hit as the checks say it: its kind, where (a commit's message line, or file:line) and its text. */
export const said = (h) => `${h.kind}: ${h.commit}${h.where === 'message' ? ` message line ${h.line}` : ` ${h.file}:${h.line}`}: ${h.text.slice(0, 120)}${h.phrase ? ` ("${h.phrase.slice(0, 160)}")` : ''}${h.note ? ` (${h.note})` : ''}`;
/* What to do about hits, beyond closing each: what their kinds say for themselves (shortcut.fix). '' for none. */
export const howTo = (hits) => (hits.some((h) => h.kind === SHORT.kind) ? SHORT.fix : '');

/* The whole tree: every tracked file's lines read as added (LE4, bin/check's full run), and each allowed line (loose-ends.json
   allowed.lines) whose line is gone or whose owner no longer resolves, said so the list holds only what is still owed.
   A shortcut admitted there with no owner stands from before its kind was refused, since a change adds none: `standing`,
   said and not refused.
   → { hits, standing, stale: [entry with gone: 'line' | 'owner'] } */
export function checkAll(repo, { ctx = defaultCtx(), allowedLines = ALLOWED } = {}) {
  const lines = [];
  for (const f of git(repo, ['ls-files', '-z']).split('\0').filter(Boolean)) {
    let text = ''; try { text = fs.readFileSync(path.join(repo, f), 'utf8'); } catch { continue; /* listed, gone from the disk: nothing to read */ }
    if (text.includes('\0')) continue;
    text.split('\n').forEach((t, i) => lines.push({ file: f, line: i + 1, text: t }));
  }
  const { hits = [], standing = [] } = Object.groupBy(scanAdded(lines, ctx, atDisk(repo)), (h) => (h.kind === SHORT.kind ? 'standing' : 'hits'));
  // (an entry owed to someone, its `owner` a handle as a waiver's is, holds only while that owner resolves)
  const stale = allowedLines.filter((x) => !lines.some((l) => l.file === x.file && l.text.includes(x.text))).map((x) => ({ ...x, gone: 'line' }));
  for (const x of allowedLines) if (x.owner && !stale.some((y) => y.file === x.file && y.text === x.text) && !ownerResolves(x.owner, ctx, { kind: x.kind, reason: x.why })) stale.push({ ...x, gone: 'owner' });
  return { hits, standing, stale };
}

/* ── bench ─────────────────────────────────────────────────────────────────────────────────────────────────────────── */

const pct = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)]; };

/* A turn's diff stood for by one commit: the last `turns` commits on `ref`, each fetched (git show -U0) and scanned. */
export function bench(repo, { ref = 'main', turns = VOCAB.bench.turns, ctx = defaultCtx() } = {}) {
  const shas = git(repo, ['rev-list', '--no-merges', `--max-count=${turns}`, ref]).trim().split('\n').filter(Boolean);
  const scan = [], total = [];
  for (const sha of shas) {
    const t0 = performance.now();
    const diff = git(repo, ['show', '-U0', '--no-color', '--no-ext-diff', '--format=%B', sha]);
    const message = git(repo, ['log', '-1', '--format=%B', sha]);
    const t1 = performance.now();
    scanAdded(addedLines(diff), ctx, atCommit(repo, sha, diff));
    scanMessage(message, ctx);
    const t2 = performance.now();
    scan.push(t2 - t1); total.push(t2 - t0);
  }
  const r = (x) => Math.round(x * 10) / 10;
  return { turns: shas.length, scanP50: r(pct(scan, 50)), scanP95: r(pct(scan, 95)), p50: r(pct(total, 50)), p95: r(pct(total, 95)) };
}

/* ── command line ──────────────────────────────────────────────────────────────────────────────────────────────────── */

async function main(argv) {
  const arg = (name) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : null; };
  const repo = arg('--repo') || path.resolve(HERE, '../..');
  const ref = arg('--ref') || 'main';
  if (ref.startsWith('-')) { console.error('loose-ends: --ref takes a ref, never an option'); return 2; }
  const ctx = defaultCtx();
  await ctx.ready;
  if (argv.includes('--all')) {
    // --all --count [--root <dir>]: the loose ends, those allowed by name and the shortcuts admitted with no owner with them, beside
    // every tracked file (toolkit-standard §D 0). The shortcuts joined the count on 2026-12-24: listed and not counted, they
    // could grow unseen; both sides of a comparison are read by the tree's own counter, so none is new by that
    if (counting(argv)) {
      const root = countRoot(repo, argv);
      const named = JSON.parse(fs.readFileSync(path.join(root, 'tools/claude-hooks/loose-ends.json'), 'utf8')).allowed?.lines ?? [];
      const ends = new Map();
      // (each line an entry allows is one, so a second copy of it is counted)
      const copies = ({ file, text }) => { try { return fs.readFileSync(path.join(root, file), 'utf8').split('\n').filter((l) => l.includes(text)).length; } catch { return 1; /* its file gone: --all says so */ } };
      const { hits, standing } = checkAll(root, { ctx });
      for (const { file, kind, text } of [...hits, ...standing, ...named.flatMap((x) => Array(copies(x) || 1).fill(x))]) {
        const at = `${file}\n${kind}\n${text}`;
        ends.set(at, { file, what: `${kind}: ${text}`, text, bad: (ends.get(at)?.bad || 0) + 1 });
      }
      sayCount([...git(root, ['ls-files', '-z']).split('\0').filter(Boolean).map((file) => ({ file, bad: 0 })), ...ends.values()], argv);
      return 0;
    }
    const r = checkAll(repo, { ctx });
    for (const h of r.hits) console.log(`${h.kind}: ${h.file}:${h.line}: ${h.text.slice(0, 120)}`);
    for (const x of r.stale) console.log(x.gone === 'owner' ? `allowed, its owner gone: ${x.file} (${x.kind}): ${x.owner} no longer resolves; fix the line, or give the entry an owner that does` : `allowed, its line gone: ${x.file} (${x.kind}): take the entry out of loose-ends.json`);
    for (const h of r.standing) console.log(`standing ${h.kind}: ${h.file}:${h.line}: ${h.phrase.slice(0, 120)}`);
    console.log(r.hits.length || r.stale.length ? `${r.hits.length} loose end(s) in the tree, ${r.stale.length} allowed entr(ies) gone stale` : `no loose end in the tree${r.standing.length ? `; ${r.standing.length} shortcut(s) stand admitted with no owner, counted by --count` : ''}`);
    return r.hits.length || r.stale.length ? 1 : 0;
  }
  if (argv.includes('--messages')) {
    const range = argv.slice(argv.indexOf('--messages') + 1).filter((a) => a !== '--repo' && a !== arg('--repo'));
    // (rev-list's range options only, as messages-check.sh's callers pass them (bin/land: --no-walk and its commits; the
    // pre-push hook: --not --remotes): never one that writes, such as --output)
    const RANGE_OPT = /^--(not|all|no-merges|no-walk(=(sorted|unsorted))?|remotes(=.+)?|branches(=.+)?|tags(=.+)?|exclude=.+)$/;
    if (!range.length || range.some((a) => a.startsWith('-') && !RANGE_OPT.test(a))) { console.error('loose-ends: --messages takes a git range'); return 2; }
    const r = checkMessages(repo, range, ctx);
    if (process.env.CHECK_SAVING === '1') for (const h of r.warned) if (h.kind === SHORT.kind) console.error(`saved on a branch; the land refuses it: ${said(h)}`);
    for (const h of r.refused) console.log(said(h));
    if (howTo(r.refused)) console.log(howTo(r.refused));
    return r.refused.length ? 1 : 0;
  }
  if (argv.includes('--check')) {
    const base = arg('--base') || 'origin/main';
    if (base.startsWith('-')) { console.error('loose-ends: --base takes a ref, never an option'); return 2; }
    let r; try { r = checkBranch(repo, { base, ctx }); } catch (e) { console.error(e.code === 'NOBASE' ? `loose-ends: ${e.message}` : `loose-ends: the check failed: ${String(e.stack || e.message || e).split('\n').slice(0, 3).join(' | ')}`); return 2; }
    for (const h of r.warned) console.log(`warn (authored before ${enforced(h.kind).since}, refused from ${enforced(h.kind).warnUntil}) ${said(h)}`);
    for (const h of r.refused) console.log(said(h));
    if (r.refused.length) console.log(`${r.refused.length} loose end(s) added: close each, or waive it on its line with keep(<kind>): <reason> — <owner> (an open report, a stage, or person <date>)${howTo(r.refused) && `\n${howTo(r.refused)}`}`);
    else console.log(`no loose end added (${r.commits} commit(s) since ${base}${r.warned.length ? `; ${r.warned.length} in older commits, warned` : ''})`);
    return r.refused.length ? 1 : 0;
  }
  if (!argv.includes('--replay') && !argv.includes('--bench')) {
    console.error('usage: loose-ends.mjs --check [--base origin/main] | --all | --messages <git range> | --replay --since <YYYY-MM-DD> [--ref main] [--repo <dir>] | --bench [--ref main]');
    return 2;
  }
  if (argv.includes('--replay')) {
    const since = arg('--since');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(since || '')) { console.error('loose-ends: --replay needs --since <YYYY-MM-DD>'); return 2; }
    const result = replay(repo, { since, ref, ctx });
    const c = counts(result.hits);
    console.log(`loose-ends replay: ${ref} since ${since}, ${result.commits} commits`);
    for (const k of KINDS) console.log(`  ${k.padEnd(15)} ${String(c[k]).padStart(5)}`);
    console.log(`samples: ${writeLog(repo, since, ref, result)}`);
  }
  if (argv.includes('--bench')) {
    const b = bench(repo, { ref, ctx });
    console.log(`loose-ends bench: ${b.turns} turns (the last commits on ${ref}): scan p50 ${b.scanP50} ms, p95 ${b.scanP95} ms; with git show p50 ${b.p50} ms, p95 ${b.p95} ms`);
  }
  return 0;
}

const run = (() => { try { return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; /* no script path: imported */ } })();
// (a failure exits 2, never node's 1, which callers read as "loose ends found" and, with nothing printed, as clean)
if (run) process.exitCode = await main(process.argv.slice(2)).catch((e) => { console.error(`loose-ends: ${String(e?.message ?? e).split('\n')[0]}`); return 2; });
