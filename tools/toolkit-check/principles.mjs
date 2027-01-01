#!/usr/bin/env node
/*
 * The principles' numbers, and whether this change made one worse (toolkit-standard §D 0, which holds the one
 * list: each principle's rules, its parts, and the script that counts each part).
 *
 *   node tools/toolkit-check/principles.mjs            every part: its id and how many of how many, "by a test", or "no check"
 *   node tools/toolkit-check/principles.mjs --check    the list is whole and no number is worse than origin/main's
 *   node tools/toolkit-check/principles.mjs --json     the numbers alone, for the plan gate (claude-hooks/moves.mjs)
 *   … --json --base                                    the same, of the tree this change began from
 *   … --record                                     the readings the counters ask for and this machine lacks, made and kept:
 *                                                  this tree's and its base's (bin/land, before it checks what it joined)
 *   … --check --part=<i>/<n>                         the i-th of n parts of the counters, and the list whole in each; --record too
 *   … --json --only <ids>                              the same, counting only those (A1,C1): each other is { unasked }
 *   … --json --at <commit>                             the same, of that commit's tree, by this tree's counters
 *   … --root <dir>                                     another tree (the tests')
 *
 * The base's items are kept (`principles/` in the lock folder) for the counters named in KEPT, which read nothing but the
 * tree they are given and their own code, under the base's commit and a hash of that code (codeOf); the rest run each time.
 * A tree that is the base's own commit with nothing uncommitted (a push to main) is counted once: both sides are it.
 * A few counters run at once, and one that passes its limit runs again alone: a loaded machine is not a worse number.
 * No number is typed here. A counter is a script's own `--count`, which says which items it read and which are bad
 * (tools/shared/count.mjs); fewer is better. A new counter is one line of the list. "not measured" is a counter that
 * gave no number here, never a 0; one whose reason begins "not measurable here" could have none in this tree, whoever ran it.
 * --check takes origin/main's merge base out into a clone of its own and compares item by item, never two totals: this
 * tree's counters run on both trees, so a counter that changed judges both sides alike, and each list is read from its
 * own tree, so nothing leaves by being taken off a list. Where a counter's own file changed, the base's reads this tree as
 * well: what only the new one lets go is said, and red without a line `counts less (<date>, <id>): <why>` in that file, its id the counter's. Red: a part of the base's list this one dropped, unchecked or
 * counts by another script; an item newly bad, or with more faults, whatever else was fixed; an item no longer counted
 * though what it names is still here; a counter with no number on either side, unless its part is new. A counter
 * moved to another letter is the one it was, by its script and flags, and is compared under its new id.
 * A counter changed where its own file did, or one it imports, however far down, or a list one of these reads beside its code; the line stands in its own file either way.
 * An item gone with the text that held it is said, never red: another may have come in its place, the number the same.
 * --check is red too on a criterion an open phase holds to "none worse" that no part counts and no suite here proves, and leaves a clean tree's numbers
 * for the land's line (tools/shared/land-counts.mjs).
 * A stage's exit (tools/shared/status.mjs) asks the same comparison, from the commit the stage began at.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFile, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { countRoot, readItems, tally, keyOf } from '../shared/count.mjs';
import { answer } from '../shared/output.mjs';
import { parted } from '../shared/part.mjs';
import { importClosure } from '../shared/import-closure.mjs';
import { lockDir } from '../shared/lock.mjs';
import { endsWithMe, owned } from '../shared/owned-run.mjs';
import { pidAlive, link, mainOf } from '../shared/worktree.mjs';
import { storePath } from '../claude-hooks/reports.mjs';
import { plansDir } from '../claude-hooks/state-dir.mjs';
import { notSlower, RECORD } from './step-times.mjs';
import { cleanTree, keep, leave, phasesIn, uncounted } from '../shared/land-counts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const LIST = 'standards/toolkit-standard.md';
const git = (root, ...a) => execFileSync('git', ['-C', root, ...a], { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'pipe'] }).trim();

/* The list as §D 0 writes it → [{ id, name, rules, parts }]. A part is counted, { id, text, script, args }; or held by a test
   that passes or fails, { text, test, case }; or without a check, { text, none: <the stage that builds it> }; else { text, bad }. */
export function principles(md) {
  const from = md.indexOf('### 0 · '), out = [];
  for (const line of from < 0 ? [] : md.slice(from, (md.indexOf('\n### 1 · ', from) + 1 || md.length + 1) - 1).split('\n')) {
    const head = line.match(/^- \*\*([A-Z]) · ([^*]+?)\.?\*\*/), part = line.match(/^ {2}- (.*)/), last = out.at(-1);
    if (head) { out.push({ id: head[1], name: head[2], rules: line.match(/ Rules: ([^.]+)\./)?.[1] || '', parts: [] }); continue; }
    if (/^\S/.test(line)) { if (last) last.done = true; continue; }
    if (!last || last.done) continue;
    if (!part) continue;
    const c = part[1].match(/^`([A-Z]\d+)` (.+): `(\S+)((?: \S+)*)`\.?$/), none = part[1].match(/^no check \((S\d+[a-z]?)\): (.+?)\.?$/), test = part[1].match(/^(?!no check|`)([^*]+?)\.? \*Checked:\* `([^`]+)` "([^"]+)"/);
    last.parts.push(c ? { id: c[1], text: c[2], script: c[3], args: c[4].trim().split(' ').filter(Boolean) } : none ? { text: none[2], none: none[1] } : test ? { text: test[1], test: test[2], case: test[3] } : { text: part[1], bad: true });
  }
  return out;
}
export const listOf = (root) => principles(fs.readFileSync(path.join(root, LIST), 'utf8'));
const countersOf = (list) => list.flatMap((p) => p.parts.filter((x) => x.id));

/* The list with only the counters `keep` says yes to, each asked by its script, once: a script's counters share what it reads. */
export const ofScripts = (list, keep) => { const own = new Set([...new Set(countersOf(list).map((c) => c.script))].filter(keep)); return list.map((p) => ({ ...p, parts: p.parts.filter((x) => !x.id || own.has(x.script)) })); };

const AT_ONCE = Math.max(1, Math.min(4, Math.floor(os.availableParallelism() / 3))); // chosen (2026-12-23): 41 started together on 12 cores each had a fraction of one
const LIMIT = 60000; // chosen: twice the longest counter's time alone on a loaded machine (26 s, load 31 on 12 cores, 2026-12-23)
const ALONE = 5; // chosen (2026-12-23): how many times its limit a counter that passed it gets when run again by itself

/* One counter, by `code`'s script, on the tree at `root` → { n, of, items, beside? } or { why, late? }. `beside`: what it says on stderr.
   What this machine keeps (a double reading) is told to it: a base's counter runs from a clone, whose own .git holds none, and which stands
   beside no shared repo to read the plans in. */
const run = (code, c, root, limit) => new Promise((done) => execFile(process.execPath, [path.join(code, c.script), ...c.args, '--items', '--root', root], { encoding: 'utf8', timeout: limit, maxBuffer: 1 << 26, env: { ...process.env, TOOLKIT_LOCK_DIR: lockDir() } }, (e, out, err) => {
  const items = e ? null : readItems(out);
  done(items ? { ...tally(items), items, ...(err.trim() && { beside: err.trim().split('\n') }) } : e?.killed && e.signal === 'SIGTERM' ? { late: true, why: `it ran past ${limit / 1000} s` }
    : { why: reasonOf(err || (e && e.message) || 'it printed no items (tools/shared/count.mjs)') });
}));
/* What a counter with no number said of it: a crash's own message (Node prints the place it broke at first), else its first line. */
const reasonOf = (text) => { const lines = String(text).trim().split('\n'); return (lines.find((l) => /^\w*[Ee]rror( \[\w+\])?: \S/.test(l)) || lines[0]).slice(0, 200); };

/* The counters whose answer for a commit is kept: those that take seconds and read only the tree they are given, its history
   and their own code. One that reads the reports, the kept times, git's settings, Chrome or main's branch, or runs other
   scripts that could fail for a reason of the moment, is never here. */
const KEPT = ['outside-lists', 'traced-values', 'same-body', 'name-branches', 'widened', 'source-matches', 'unused-exports', 'run-leaves'].map((n) => `tools/toolkit-check/${n}.mjs`);
const KEEP = 3; // chosen (2026-12-23): how many answers of one counter stay, for a few branches' bases
/* A hash of what a script runs from: itself and every file of `code` its text names, by the file's own name, followed
   through each script. More than it reads, never less, save a file whose name is put together at run time. */
export function codeOf(code, script) {
  const named = new Map(), seen = new Set(), h = createHash('sha1');
  for (const f of git(code, 'ls-files', '-co', '--exclude-standard', '-z').split('\0').filter(Boolean)) named.set(path.basename(f), [...(named.get(path.basename(f)) || []), f]);
  const visit = (f) => {
    if (seen.has(f) || !fs.statSync(path.join(code, f), { throwIfNoEntry: false })?.isFile()) return;
    seen.add(f);
    if (/\.[cm]?js$/.test(f)) for (const [name] of fs.readFileSync(path.join(code, f), 'utf8').matchAll(/[\w.@-]+\.\w+/g)) for (const to of named.get(name) || []) visit(to);
  };
  for (const f of [script, 'package.json', 'package-lock.json']) visit(f);
  for (const f of [...seen].sort()) h.update(`${f}\0`).update(fs.readFileSync(path.join(code, f))).update('\0');
  return h.digest('hex');
}
/* `make`'s answer for one counter on the tree of the commit `sha`, or the one kept. Only an answer with items is kept. */
async function keptOr(code, c, sha, make) {
  if (!sha || !KEPT.includes(c.script)) return make();
  const file = path.join(lockDir(), 'principles', `${c.id}-${createHash('sha1').update(JSON.stringify([sha, c.script, c.args, process.version, codeOf(code, c.script)])).digest('hex')}.json`);
  if (fs.existsSync(file)) { const items = readItems(fs.readFileSync(file, 'utf8')); if (items) return { ...tally(items), items }; }
  const got = await make();
  if (got.why) return got;
  keep(file, JSON.stringify(got.items), `${c.id}-`, KEEP);
  return got;
}
const UNKEPT = /^not recorded here: /;
/* The reading a counter found not kept, made by its own `--record` on the tree it counts: a land joins its branch with a main nobody
   read it on, and was red for that alone (2026-12-24, twice). No limit here: it may wait for a measuring slot. It is owned by this
   process, so a land, a stage's exit or a count that ends, by itself or by a signal it hears, ends its reading too (owned-run.mjs). → what it said, where it failed. */
async function recorded(code, c, root) {
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'reading-'))), run = owned([path.join(code, c.script), '--record', '--root', root], tmp, { env: { ...process.env, TOOLKIT_LOCK_DIR: lockDir(), TMPDIR: tmp } });
  const ended = await run.done; await run.stop();
  return ended === 0 ? '' : reasonOf(run.out() || `exit ${ended}`);
}
/* → { <id>: { n, of, items } | { why } }. `sha`: the commit `root` holds, whole and unchanged, where its answers may be kept.
   `record`, a list: a reading not kept is made first, which takes a measuring slot, and one that could not be is told in it. */
export async function counts(root, { code = root, list = listOf(code), sha = null, limit = LIMIT, only = null, record = null } = {}) {
  const all = countersOf(list), got = {}, queue = all.filter((c) => !only || only.includes(c.id)), ask = async (c, ms) => { got[c.id] = await keptOr(code, c, sha, () => run(code, c, root, ms)); };
  await Promise.all(Array.from({ length: AT_ONCE }, async () => { for (let c; (c = queue.shift());) await ask(c, limit); }));
  for (const c of all) if (got[c.id]?.late) await ask(c, limit * ALONE);
  if (record) for (const c of all) if (UNKEPT.test(got[c.id]?.why || '')) { const failed = await recorded(code, c, root); if (failed) record.push(`${c.id}: making it failed: ${failed}`); if (failed) got[c.id] = { why: `its reading was not kept, and making it failed: ${failed}` }; else await ask(c, limit * ALONE); }
  // (a counter names its own --record, which is one of up to three readings owed, each by its own script: report 3f29de4e)
  if (!record) for (const c of Object.values(got)) if (UNKEPT.test(c.why || '')) c.why = `${c.why.replace(/: node .*$/s, '')}: node tools/toolkit-check/principles.mjs --record makes every one missing, here and at its base`;
  return Object.fromEntries(all.map((c) => [c.id, got[c.id] || { unasked: true }]));
}

/* What is wrong with the list itself: a principle with no part, a part that is none of the three, or one with no check;
   a counter or a script twice or gone. */
export function wrongs(list, root) {
  const out = [], seen = new Set();
  if (!list.length) out.push(`${LIST} §D 0 lists no principle`);
  for (const p of list) {
    if (!p.parts.length) out.push(`${p.id}: has no part`);
    for (const x of p.parts) {
      if (x.bad) out.push(`${p.id}: "${x.text.slice(0, 80)}" is none of: \`<id>\` <sentence>: \`<script> <flags>\` · <sentence>. *Checked:* \`<test>\` "<case>" · no check (<the stage that builds it>): <sentence>`);
      if (x.none) out.push(`${p.id}: "${x.text.slice(0, 80)}" says "no check (${x.none})": every part is counted or held by a test. Write what checks it and its line in ${LIST} §D 0: \`<id>\` <sentence>: \`<script> <flags>\`, or <sentence>. *Checked:* \`<test>\` "<case>"`);
      if (!x.id) continue;
      if (x.id[0] !== p.id) out.push(`${x.id}: listed under ${p.id}`);
      if (seen.has(x.id)) out.push(`${x.id}: listed twice`);
      seen.add(x.id);
      if (!fs.existsSync(path.join(root, x.script))) out.push(`${x.id}: its counter is gone: ${x.script}`);
    }
  }
  return out;
}

/* The base's list with each counter that stands under another id here, by the same script and flags, under that id: so a part moved to
   another principle is still compared, item by item. `tell` is handed each. */
export function renumbered(old, list, now = (f) => f, tell = () => {}) {
  const here = countersOf(list), ids = new Set(here.map((c) => c.id)), by = (script, args) => [script, ...args].join(' ');
  return old.map((p) => ({ ...p, parts: p.parts.map((x) => {
    const to = x.id && !ids.has(x.id) && here.find((y) => by(y.script, y.args) === by(now(x.script), x.args));
    if (!to) return x;
    tell(`${x.id}: counted as ${to.id} now`);
    return { ...x, id: to.id };
  }) }));
}

/* What each counter of `list` was called on a day: → (its id, a time in seconds) → the id main's list then gave it, or undefined where it had
   none. The lands' lines keep the ids of their own day (land-counts.mjs). */
export function calledThen(root, list) {
  const lists = new Map(), at = (sha) => { if (!lists.has(sha)) { const old = principles(git(root, 'show', `${sha}:${LIST}`)), now = countersOf(renumbered(old, list)); lists.set(sha, new Map(countersOf(old).map((c, i) => [now[i].id, c.id]))); } return lists.get(sha); };
  return (id, when) => { const sha = git(root, 'rev-list', '-1', `--before=${when}`, 'refs/remotes/origin/main', '--', LIST); return sha ? at(sha).get(id) : undefined; };
}

/* What the base's list held and this one does not. A counted part keeps its id, script and flags; one held by a test
   keeps its sentence or its case, and a check; one with no check is still there, or another part of its principle took
   its place. A principle may go where each of its parts stands under another. `now` gives a renamed file's new path; `tell` is handed each part kept in other words or by another case,
   which no script can say asks as much. */
export function lost(old, list, now = (f) => f, tell = () => {}, from = 'origin/main') {
  const out = [], free = new Set(list.flatMap((p) => p.parts));
  const take = (part) => { free.delete(part); return part; };
  const find = (fits) => [...free].find(fits) || list.flatMap((p) => p.parts).find(fits);
  const none = [];
  for (const p of old) {
    const before = out.length, left = none.length;
    for (const x of p.parts) {
      const same = take(find((y) => (x.id ? y.id === x.id : y.text === x.text)) || (x.test && find((y) => y.test === now(x.test) && y.case === x.case)));
      const by = (y) => [y.script === x.script ? y.script : now(y.script), ...y.args].join(' ');
      if (same && same.text !== x.text) tell(`${x.id || p.id}: reworded, does it ask as much? "${x.text}" → "${same.text}"`);
      if (same?.test && x.test && (same.test !== now(x.test) || same.case !== x.case)) tell(`${p.id}: "${same.text}" is held by another case, does it ask as much? "${x.case}" → "${same.case}"`);
      if (x.id) {
        if (!same) out.push(`${x.id}: ${from} counts it and this list does not`);
        else if (same.script !== now(x.script) || same.args.join(' ') !== x.args.join(' ')) out.push(`${x.id}: counted by \`${by(x)}\` on ${from}, by \`${by(same)}\` here: a new count is a new id beside it`);
      } else if (x.test) {
        if (!same) out.push(`${p.id}: "${x.text}" is held by a test on ${from} and is not on this list`);
        else if (same.none) out.push(`${p.id}: "${x.text}" lost its check`);
      } else if (!same) none.push([p.id, x]);
      else if (same.none && same.none !== x.none) tell(`${p.id}: "${x.text}" has no check until ${same.none}, was ${x.none}`);
    }
    if (list.some((q) => q.id === p.id)) continue;
    const lostParts = out.splice(before).length + none.splice(left).length;
    if (lostParts || !p.parts.length) out.push(`${p.id}: "${p.name}" is gone, and ${lostParts} of its ${p.parts.length} part(s) with it`); else tell(`${p.id}: "${p.name}" is gone, each of its parts under another principle`);
  }
  for (const [id, x] of none) {
    const next = list.find((q) => q.id === id).parts.find((y) => free.has(y));
    if (next) { take(next); tell(`${id}: with no check, and another part in its place, does it ask as much? "${x.text}" → "${next.text}"`); } else out.push(`${id}: "${x.text}" (no check) is gone, and no part took its place`);
  }
  return out;
}

export const nowhere = (c) => /^not measurable here: /.test(c?.why || ''); // nothing in that tree could give the part a number: no run would
const SAID = 5; // of one counter's findings, those printed; the rest are counted
/* Whether a file still holds an item's text: whole, never the end of a longer word (a folder named `c-` moved with its
   test read as still there in `static-gates`, 2026-12-25). */
export const holds = (src, text) => { for (let i = -1; (i = src.indexOf(text, i + 1)) >= 0;) if (!/^\w/.test(text) || !/\w/.test(src[i - 1] || '')) return true; return false; };
/* What got worse between two counts, item by item. `was`: the ids the base's list had. `has(file, text)`: this tree
   holds the file, with the text in it. `now(file)`: its path here, where it was renamed. `from`: what the base is called. `tell`: handed each part
   neither tree could measure, or only this one: that is no worse, and is said. `most`: how many of a counter's findings are named before the rest are counted. One the base had a number for is red. */
export function worse(before, after, { was = Object.keys(before), has = () => true, now = (f) => f, tell = () => {}, from = 'origin/main', most = SAID } = {}) {
  const out = [];
  for (const [id, a] of Object.entries(after)) {
    const b = before[id];
    if (nowhere(b) && (!a.why || nowhere(a))) { tell(a.why ? `${id}: ${a.why}` : `${id}: ${a.n} of ${a.of}, its first number: on ${from}'s tree, ${b.why}`); continue; }
    if (a.why) { out.push(`${id}: not measured: ${a.why}`); continue; }
    for (const l of (a.beside || []).slice(0, SAID)) tell(`${id}: ${l}`);
    if (!was.includes(id)) continue;
    if (!b || b.why) { out.push(`${id}: not measured on ${from}'s tree, so not compared: ${b?.why || 'no count'}`); continue; }
    const old = new Map(b.items.map((i) => [keyOf({ ...i, file: now(i.file) }), i])), here = new Map(a.items.map((i) => [keyOf(i), i])), bad = [];
    for (const [key, i] of here) if (i.bad > (old.get(key)?.bad || 0)) bad.push(`${id}: ${old.get(key)?.bad ? `worse, ${old.get(key).bad} → ${i.bad}` : 'newly bad'}: ${key}`);
    for (const [key, i] of old) if (!here.has(key) && has(now(i.file), i.text)) bad.push(`${id}: no longer counted, though ${now(i.file)} ${i.text ? 'still holds it' : 'is still here'}: ${key}`);
    // (one its file alone names went with that file; one with a name of its own is said wherever it was)
    const gone = [...old].filter(([key, i]) => !here.has(key) && !has(now(i.file), i.text) && (i.id || has(now(i.file)))).map(([key, i]) => (i.id ? `${key} (${now(i.file)})` : key));
    if (gone.length) tell(`${id}: ${gone.length} no longer counted, gone from the file that held ${gone.length > 1 ? 'them' : 'it'}: ${gone.slice(0, SAID).join(', ')}${gone.length > SAID ? ` and ${gone.length - SAID} more` : ''}`);
    out.push(...bad.slice(0, most), ...(bad.length > most ? [`${id}: and ${bad.length - most} more`] : []));
  }
  return out;
}

const TIMED = 'H3'; // its items are times kept of runs before this one: read again now where they are this tree's alone
const stepOf = (item) => item.what ?? `s_suite ${item.file}`; // (slower() of step-times.mjs names a suite by its file)
/* Each step over its time here and not in the tree this came from is run again now, here first, then on the other where still over, and let go where it is no slower here (notSlower). */
function settle(root, dir, before, after, tell) {
  const items = after[TIMED]?.items, then = before[TIMED]?.items;
  if (!items || !then) return;
  const was = new Map(then.map((i) => [keyOf(i), i])), over = items.filter((i) => i.bad && !was.get(keyOf(i))?.bad); // (a step this change adds is not on the base, and is run again here alone: report a538cde1)
  if (!over.length) return;
  link(mainOf(root), dir, null);
  const list = execFileSync(path.join(root, 'bin/check'), ['--list'], { cwd: root, encoding: 'utf8', env: { ...process.env, TOOLKIT_LOCK_HELD: '1' }, maxBuffer: 1 << 26 });
  const fine = notSlower(over.map(stepOf), { here: root, there: dir, isNew: (name) => !then.some((i) => stepOf(i) === name), list, record: JSON.parse(fs.readFileSync(path.join(root, RECORD), 'utf8')), tell: (l) => tell(`${TIMED}: ${l}`) });
  for (const i of over) if (fine.includes(stepOf(i))) Object.assign(i, { bad: 0, ranAgain: true });
}
/* The reports as they stand now, read by every count of this run: one opened or closed meanwhile (any session's) would
   be this change's doing. → what puts it back. */
/* (the shared plans, whose stages hold a report, are named for both sides too: a counter run from the base's clone looks for them
   beside the clone, finds none, and calls each report a stage holds unheld (2026-12-26)) */
export function oneStore() {
  const had = process.env.TOOLKIT_REPORTS_FILE, plans = process.env.TOOLKIT_PLANS_DIR, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'principles-' + process.pid)), file = path.join(dir, 'reports.jsonl');
  try { fs.copyFileSync(storePath(), file); } catch (e) { if (e.code !== 'ENOENT') throw e; } // (none yet: none on both sides)
  process.env.TOOLKIT_REPORTS_FILE = file; process.env.TOOLKIT_PLANS_DIR = plansDir();
  return () => { if (had === undefined) delete process.env.TOOLKIT_REPORTS_FILE; else process.env.TOOLKIT_REPORTS_FILE = had; if (plans === undefined) delete process.env.TOOLKIT_PLANS_DIR; else process.env.TOOLKIT_PLANS_DIR = plans; fs.rmSync(dir, { recursive: true, force: true }); };
}

/* The tree this change began from, or `at`'s, in a clone of its own (the repo's worktrees and index are never written). */
function baseTree(root, at) {
  let sha; try { sha = at ? git(root, 'rev-parse', '--verify', '--quiet', '--end-of-options', `${at}^{commit}`) : git(root, 'merge-base', 'refs/remotes/origin/main', 'HEAD'); } catch { return null; }
  // (each new one clears what killed runs left: its name is the pid it is for and the six characters mkdtemp adds)
  for (const f of fs.readdirSync(os.tmpdir())) { const pid = /^principles-(\d+).{6}$/.exec(f)?.[1]; if (pid && !pidAlive(+pid)) fs.rmSync(path.join(os.tmpdir(), f), { recursive: true, force: true }); }
  // (in a folder of its own: a toolkit looks for its projects in the folder beside it, and straight in the temp folder that is
  // all that every run left there, 298,317 entries listed again at each write (report b41763a5))
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'principles-' + process.pid)), dir = path.join(top, 'toolkit'), clear = () => fs.rmSync(top, { recursive: true, force: true });
  try {
    git(root, 'clone', '-q', '--shared', '--no-checkout', root, dir);
    git(dir, 'checkout', '-q', '--detach', sha);
  } catch (e) { clear(); throw e; }
  // (a counter that reads the repo's own address reads the same one on both sides)
  try { git(dir, 'remote', 'set-url', 'origin', git(root, 'remote', 'get-url', 'origin')); } catch { /* the repo has no origin to copy */ }
  const moved = new Map(), f = git(root, 'diff', '-M', '--diff-filter=R', '--name-status', '-z', sha).split('\0');
  for (let i = 0; i + 2 < f.length; i += 3) moved.set(f[i + 1], f[i + 2]);
  return { sha, dir, clear, now: (file) => moved.get(file) || file };
}

const LESS = /counts less \((20\d\d-\d\d-\d\d), ([A-Z]\d+)\): (\S.*)/g;
/* What a counter changed since the base lets go: the base's own, where its file differs, reads this tree too, and each item
   it finds worse than the new one does is named, but for a step settle() ran again and cleared. Red without a line of the
   new file, one the base's lacks, that names the counter, one file holding several, and gives the reason in words, dated the base commit's day or later (widened.mjs asks
   the same of a bound). Only the counter's own file may say it. Compared with it: the files it imports, and each list one of
   them reads beside its own code, written `join(HERE, '<list>.json')`, `join(ROOT, …)` or `new URL('<list>.json', import.meta.url)`.
   A list read from the tree it counts is worse()'s, item by item. */
const LISTS = /\bjoin\((HERE|ROOT), '([\w./-]+\.json)'\)|\bnew URL\('([\w./-]+\.json)', import\.meta\.url\)/g;
async function letGo(root, base, then, after, { from = 'origin/main', tell = () => {}, record = null }) {
  const read = (dir, f) => { try { return fs.readFileSync(path.join(dir, f), 'utf8'); } catch { return null; } };
  const moved = new Map(), differs = (script) => { // (a file only this tree's counter imports: the one that names it changed too)
    if (!moved.has(script)) moved.set(script, importClosure([path.join(base.dir, script)]).map((f) => path.relative(base.dir, f)).flatMap((f) => [f, ...[...(read(base.dir, f) || '').matchAll(LISTS)].map((m) => path.join(m[1] === 'ROOT' ? '' : path.dirname(f), m[2] || m[3]))]).some((f) => read(base.dir, f) !== read(root, base.now(f))));
    return moved.get(script);
  };
  const changed = countersOf(then).map((c) => ({ ...c, was: read(base.dir, c.script), is: read(root, base.now(c.script)) })).filter((c) => c.was !== null && c.is !== null && after[c.id]?.items && differs(c.script));
  if (!changed.length) return [];
  // (the clone has no packages of its own: this tree's, or those of a folder above it, as Node finds them)
  for (let d = root; ; d = path.dirname(d)) { const at = path.join(d, 'node_modules'); if (fs.existsSync(at)) { if (!fs.existsSync(path.join(base.dir, 'node_modules'))) fs.symlinkSync(at, path.join(base.dir, 'node_modules')); break; } if (d === path.dirname(d)) break; }
  // (and a tool with a package file of its own, those of its own folder)
  for (const f of git(root, 'ls-files', '-z', 'package.json', '*/package.json').split('\0').filter(Boolean)) {
    const [at, to] = [root, base.dir].map((d) => path.join(d, path.dirname(f), 'node_modules'));
    if (fs.existsSync(at) && fs.existsSync(path.dirname(to)) && !fs.existsSync(to)) fs.symlinkSync(at, to);
  }
  const old = await counts(root, { code: base.dir, list: [{ parts: changed }], record }), day = git(base.dir, 'log', '-1', '--format=%as', base.sha), out = [];
  for (const { id, was, is } of changed) {
    const o = old[id], here = new Map(after[id].items.map((i) => [keyOf(i), i.ranAgain ? Infinity : i.bad])), gone = (o.items || []).filter((i) => i.bad > (here.get(keyOf(i)) || 0)).map(keyOf);
    if (nowhere(o) || (!o.why && !gone.length)) continue;
    const why = [...is.matchAll(LESS)].find(([line, date, of, said]) => of === id && !was.includes(line) && date >= day && (said.match(/[a-z]{2,}/gi) || []).length > 2)?.[3].replace(/\s*\*\/\s*$/, '');
    const line = o.why ? `${id}: a changed counter, and ${from}'s own gives this tree no number (${o.why})` : `${id}: counted by a changed counter: ${o.n} → ${after[id].n}, ${gone[0]} the first it lets go${gone.length > 1 ? `, of ${gone.length}` : ''}`;
    if (why) tell(`${line}: ${why}`); else out.push(`${line}; count it again, or say in the counter's file "counts less (<date>, ${id}): <why>"`);
  }
  return out;
}

/* The tree at `root` against the one it began from, or `at`'s (`list` and `after`: this tree's list and counts): { sha, bad, was, before }, or null where that commit is
   not here. `bad`: every part of that list this one lost, and every item worse. A stage's exit gives `at` and its name,
   `from`: only the parts with a number are its, and one its start's list lacks is compared all the same where this
   tree's counter gives that tree a number; with none, it is new. `own`: the list with the counters `after` holds alone. */
export async function against(root, { at = null, from, list, own = list, after, tell, record = null, most }) {
  const base = baseTree(root, at);
  if (!base) return null;
  const has = (file, text) => { const f = path.join(root, file); return fs.existsSync(f) && (!text || holds(fs.readFileSync(f, 'utf8'), text)); };
  try {
    if (record) link(mainOf(root), base.dir, null); // (a reading runs the base's own tools, which a clone has no packages for)
    const then = at && !fs.existsSync(path.join(base.dir, LIST)) ? [] : renumbered(listOf(base.dir), list, base.now, tell), same = git(root, 'rev-parse', 'HEAD') === base.sha && !git(root, 'status', '--porcelain'), before = same ? after : await counts(base.dir, { code: root, list: own, sha: base.sha, record }), numbered = (l) => (at ? l.map((p) => ({ ...p, parts: p.parts.filter((x) => x.id) })) : l);
    const listed = countersOf(then).map((c) => c.id), was = at ? [...new Set([...listed, ...Object.keys(before).filter((id) => !before[id].why)])] : listed;
    if (!at && !record) settle(root, base.dir, before, after, tell); // (a stage's exit holds no lock to run a step again under)
    return { sha: base.sha, was, before, bad: [...lost(numbered(then), numbered(list), base.now, tell, from), ...worse(before, after, { was, has, now: base.now, tell, from, most }), ...await letGo(root, base, then, after, { from, tell, record })] };
  } finally { base.clear(); }
}

const said = (x, c) => (x.none ? `no check (${x.none})` : x.test ? 'by a test' : c.why ? `not measured: ${c.why}` : [`${c.n} of ${c.of}`, ...[(c.items || []).filter((i) => i.recorded).length].filter(Boolean).map((n) => `${n} recorded, not proven`), ...(c.beside || []).filter((l) => l.startsWith('not measured: '))].join('; '));
export const table = (list, got) => list.flatMap((p) => [`${p.id}  ${p.name}`, ...p.parts.map((x) => `   ${(x.id || '-').padEnd(3)} ${said(x, got[x.id]).padEnd(13)} ${x.text}`)]);

const NUMBERS = (k, v) => (['items', 'beside'].includes(k) ? undefined : v);
const isMain = (() => { try { return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
if (isMain) {
  const root = countRoot(ROOT), list = listOf(root), part = parted(), own = ofScripts(list, () => part.mine());
  const at = process.argv.includes('--at') ? process.argv[process.argv.indexOf('--at') + 1] || 'nothing' : null;
  const only = process.argv.includes('--only') && process.argv.includes('--json') ? String(process.argv[process.argv.indexOf('--only') + 1]).split(',') : null;
  if (at || process.argv.includes('--base')) {
    const base = baseTree(root, at), clear = () => { if (base) base.clear(); };
    const letGo = endsWithMe(clear); // (its caller's limit is a signal)
    if (!base) { console.error(at ? `${root} has no commit ${at}` : 'no origin/main here to count from'); process.exit(1); }
    try { await answer(await counts(base.dir, { code: root, list, sha: base.sha, only }), NUMBERS); } finally { clear(); letGo(); }
    process.exit(0);
  }
  if (process.argv.includes('--check')) process.on('exit', oneStore());
  if (process.argv.includes('--record')) {
    // (whether a counter has a reading to keep is its own script's to say, by the flag that makes it)
    const kept = own.map((p) => ({ ...p, parts: p.parts.filter((x) => x.id && fs.existsSync(path.join(root, x.script)) && fs.readFileSync(path.join(root, x.script), 'utf8').includes("'--record'")) })).filter((p) => p.parts.length);
    const none = [], now = await counts(root, { list: kept, record: none }), base = await against(root, { list: kept, after: now, tell: () => {}, record: none });
    if (!base) none.push('its base was not read: no origin/main here; git fetch origin main');
    for (const [where, got] of [['here', now], ['at its base', base?.before || {}]]) for (const [id, c] of Object.entries(got)) if (c.why && !none.some((l) => l.startsWith(`${id}:`))) none.push(`${id} ${where}: ${c.why}`);
    console.log(none.join('\n') || `${countersOf(kept).map((c) => c.id).join(', ') || 'no counter'}: read, here and at its base`);
    process.exit(none.length ? 1 : 0);
  }
  const tree = process.argv.includes('--check') ? cleanTree(root) : null, now = await counts(root, { list: own, only });
  const dirty = git(root, 'status', '--porcelain') ? ' and what is not committed' : '';
  if (process.argv.includes('--json')) console.log(JSON.stringify(now, NUMBERS));
  else if (!process.argv.includes('--check')) console.log([...table(list, now), `counted at ${git(root, 'rev-parse', '--short', 'HEAD')}${dirty}`].join('\n'));
  else {
    const gates = uncounted(phasesIn(root), list), bad = [...wrongs(list, root), ...gates.red], base = await against(root, { list, own, after: now, tell: console.log });
    bad.push(...(base ? base.bad : ['not compared: no origin/main here to count from; git fetch origin main', ...worse({}, now, { was: [], tell: console.log })]));
    // (the tree as it was before and after: one written to while it was counted is no commit's; a part's counts are not
    // the tree's, so a part leaves none)
    if (tree && !process.argv.some((x) => x.startsWith('--part'))) { const rest = await counts(root, { list: [{ parts: gates.rest }] }); if (cleanTree(root) === tree) leave(tree, { ...now, ...rest }); }
    // (the worse lines under a heading of their own, apart from the ones only told above it, which look the same: report 52c1773e)
    if (bad.length) console.log(`— worse or wrong (${bad.length}):`);
    for (const b of bad) console.log(b);
    const parts = list.flatMap((p) => p.parts), of = (k) => parts.filter((x) => x[k]).length;
    console.log(`${Object.keys(now).length} number(s), ${bad.length} worse or wrong${base ? ` against ${base.sha.slice(0, 9)}` : ''}; of ${parts.length} parts ${of('test')} are held by a test and ${of('none')} by no check`);
    process.exitCode = bad.length ? 1 : 0;
  }
}
