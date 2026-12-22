#!/usr/bin/env node
/*
 * The pipeline held to its goal, end to end: a component that goes from Figma to code, or to Figma and back, comes back
 * the same contract. Each official contract (official.mjs) is compared by value (to-figma's roundTrip: every combination
 * the library draws, expanded from both sides) with
 *
 *   browser  the contract from-code read off the code as it renders (parity/from-code/<component>.json, kept by
 *            from-code: a run that reads the same writes nothing)
 *   self     the contract from-code read off the toolkit's own rendering of the contract (from-code --self: to-markup's
 *            web component and to-code's sheet, no project code; <home>/round-trip/self/from-code/<component>.json,
 *            written by --self). What differs here is the toolkit's loss; what differs only in browser is the project's
 *   figma    the contract read back from to-figma's drawing of it by the snapshot's walk and derive, and that walk's
 *            reading held to the stored figma.json layer by layer (its `geometry` rows, geometry.mjs)
 *            (<home>/round-trip/<component>.roundtrip.json, written by --draw; its walked drawing kept there, `walked`,
 *            and compared again at each report, as the self leg's reading is: heldInStore)
 *
 * and the differing rows are counted per component and per field. The counts accepted are stored
 * (<home>/round-trip/accepted.json); --check fails where a count rose, or a reading went, against them, and --accept
 * stores the present ones. A count only falls by a fix: the difference is a battery case first (test-battery.mjs),
 * then a row of the translation table (rules.mjs), then the count drops and is accepted.
 *
 *   node tools/component-contract/eval.mjs --project <label> [--fields] [--check | --accept [--lose <component,…>]]   an accept refuses to give up a component accepted as the same unless named (lostOf)
 *   node tools/component-contract/eval.mjs --project <label> --check --pinned   the push gate's: each reading held to the toolkit commit it was read on, stale only by the project's own inputs (measure `pinned`)
 *   node tools/component-contract/eval.mjs --project <label> --draw <scratch fileKey> [--keep-unchanged] [--panel [--held-out]] [components…]
 *   node tools/component-contract/eval.mjs --project <label> --screens --draw <copy fileKey> [--reference <git rev>] [--library <fileKey>] [--in-place | --redraw-templates] [--pictures-at <version id>] [screen ids…]
 *   node tools/component-contract/eval.mjs --project <label> --self [--twice] [--panel [--held-out]] [components…]
 *   node tools/component-contract/eval.mjs --project <label> --browser [--jobs N] [components…]   the browser leg read from the project's code (from-code)
 *   node tools/component-contract/eval.mjs --project <label> --causes
 *   node tools/component-contract/eval.mjs --project <label> --diff [--accept]
 *   node tools/component-contract/eval.mjs --project <label> --make-panel 30, then --panel with any of the above
 *   node tools/component-contract/eval.mjs --project <label> --make-held-out 10 [--seed S], then --held-out beside --panel on a draw   a held-out set, measured on a line of its own, never accepted
 *   node tools/component-contract/eval.mjs --project <label> --mutate [--sample N] [--seed S] [--check]   the comparer proven: each leg's share of known changes caught, beside the headline (mutate.mjs)
 *   node tools/component-contract/eval.mjs --project <label> --second [components…]
 *   node tools/component-contract/eval.mjs --project <label> --standing [--reader-only]   read only: every component's self and second readings as they stand today, one JSON line (standing; --reader-only stale by reader code alone), what bin/train ready holds a front's to main's by (regressedOf)
 *   node tools/component-contract/eval.mjs --project <label> --refresh [--legs self,second,browser] [--jobs N] [components…]   every stale reading read again, each said by whether its rows came back the same (refresh)
 *   node tools/component-contract/eval.mjs --projects <label,label…> [--legs self,second] [--jobs N] [--log <file>]
 *   node tools/component-contract/eval.mjs --projects <label,label…> --mechanisms [--legs self] [--top 25] [--near 15]   the panels' rows by mechanism, across libraries, and the components nearest the same: what to fix first
 *   node tools/component-contract/eval.mjs --projects <label,label…> --draw [--keep-unchanged] [--jobs N] [--log <file>]   each library's panel drawn into its draw.scratch, through one service started for the run and stopped after, up to N libraries at once (3 unless said, 4 at most), each into its own file (drawAll)
 *   node tools/component-contract/eval.mjs --project <label> --adopt-legacy <scratch fileKey>   (or --projects <label,label…> --adopt-legacy: each draw.scratch) what the Desktop Bridge kept in private plugin data of this tool's records (page records, node marks, the file's owner claim) copied to shared, so Figma's cloud reads them; through a service started for it, idempotent, copies nothing else
 *   node tools/component-contract/eval.mjs --projects <label,label…> --offline-figma [--check]   the Figma leg's drawing run in Node, no Figma: each panel component's drawn shape; --check, the land's gate, red where this change moves one unsaid (offline-figma.mjs)
 *
 * Each leg says how many components came back the same of all, how many were measured, and its rows folded to causes (a
 * part missing or extra is one cause at its root, `causes`); a reading taken of another contract than today's, or kept
 * from an earlier drawing, is stale and said (taken.json); so is a self or second reading taken from other inputs than
 * today's (selfInputs: the reader's code, the generator, tokens, settings, the browser, fonts and system), and any
 * reading taken under another Chrome major than the one installed (Chrome 158 read flex-start as flow-start; from-code
 * records it as `chrome`). A reading taken before its inputs or its Chrome were recorded shows as stale until it is read
 * again. A stale reading is never the same and not measured in the headline (`stale N`); its rows stay in the counts. A Figma reading drawn from another stored figma.json, walk VERSION or drawing code than
 * today's is stale too (figmaInputs); one that kept its walked drawing only where what it would draw or the walk moved
 * (drawingMoved). A component is the same on a leg (isSame) only with no row, none left to code, no
 * combination predicted instead of read (from-code's `unread`, said `N combinations predicted, not read`) and none cut. --twice reads the self leg twice and fails where a reading
 * differs: a measure is trusted only where it repeats. --second goes round the self leg again from what the first came
 * back as (from-code --second, <home>/round-trip/self2/from-code/), and the `second` leg holds that to the first: a row
 * there is the translation not settling, a cause the first leg's count cannot show. --projects runs, per project in turn,
 * each leg on its panel (--jobs 4 unless said) and then --diff, each its own eval.mjs, each measuring leg taking and
 * letting go the lock, logged `== HH:MM <args>` and `== rc N` (to --log, appended, read from the folder run in, else the terminal),
 * stopping after three failures in a row (rc 2 or more) and ending `== done HH:MM`; each diff step appends the rounds
 * ledger (round-trip-rounds.jsonl at the projects root, roundLines); run under a lock holder, the steps
 * stay under its lock. It exits 2 on a usage error, an unknown label or a --log it cannot write (before any step), 1 where a step
 * ended with rc 2 or more, else 0.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isColourFunction } from '../shared/colour.js';
import { execFileSync, execFile, spawnSync, spawn as spawnChild } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { contracts, hashOf } from './official.mjs';
import { ACCOUNT_SPENT } from './cloud-draw.mjs';
import { COST_LINE } from './lend.mjs';
import { warnings } from '../shared/figma-route.mjs';
import { roundTrip, drawSettings, restKey, unansweredFrom, NOT_ANSWERING, UNMEASURED, PAGE_HOLDS, ADOPT, drawRoute, chooseRoute, drawingKey, storeContext, heldInStore, unpackWalked, houseSettings, writeKept } from './to-figma.mjs';
import { parseColour } from '../parity/values.mjs';
import { oneParagraph, PARAGRAPH_SPACING } from './rules.mjs';
import { libraryOf } from '../parity/project.mjs';
import { partsOf, unexposed, pointerWords, swapKeysOf, unsaidIn, requiredIn, withProjectIcons, ownIconFiles } from './to-markup.mjs';
import { expand, variantDefaults, foreignOpened, placedOf, hiddenFromPublishing, contractLibrary } from './layers.mjs';
import { tokenNames, pointerModesOf, pointerNamesOf, pointerWithOf, ownPointerOf, placedPseudo, settingFor } from './to-code.mjs';
import { installedChrome } from '../shared/cdp.mjs';
import { importClosure } from '../shared/import-closure.mjs';
import { panelFile, readPanel, heldOutFile, readHeldOut } from './panel.mjs';
import { closureOf, closuresOf } from './site.mjs';
import { facesOf } from './faces.mjs';
import { autoLined, autoLinedLibrary, autoLines } from './line-box.mjs';
import { byCodePoint } from '../shared/output.mjs';
import { lockDir } from '../shared/lock.mjs';
import { readerCode as fromCodeReader, cacheStatsOf, UNKEYED_RING } from './from-code.mjs';
import { toDtcgSnapshot } from '../tokens/from-snapshot.mjs';
export { importClosure, closureOf, readPanel };

const req = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
/* The modes that write into a project refuse a real one from a toolkit branch not on its upstream (shared/trial.cjs);
   the reports, --check, --diff and --mechanisms only read, and run anywhere. */
const guardLabels = (labels) => { const { refuseLabelWrite } = req('../shared/trial.cjs'); for (const l of labels) refuseLabelWrite(l); };

/* A row's field, with the element said as * (a field that differs in many elements is one cause). */
export const fieldOf = (at) => (at.includes('.') ? `*.${at.split('.').slice(1).join('.')}` : at).replace(/\.\d+(?=\.|$)/g, '.N');

export { hashOf };
/* A reader's output, last line first, without Node's own warnings ("(node:123) [DEP0…] …" and its "(Use `node
   --trace-…`" hint), which say nothing of the read: a failure named by one hid the real error (2026-12-03). */
/* a draw refused for the Claude account's usage limit (cloud-draw's ACCOUNT_SPENT): every component after it would fail
   alike, so the run stops at once and exits 3, which stops drawAll's run of libraries too */
export const accountSpent = (line) => String(line || '').includes(`refused: ${ACCOUNT_SPENT}`);
export const ACCOUNT_RC = 3; // chosen: above the 1 of a failed draw and the 2 of a refused run, so drawAll tells it apart
export const outputLines = (out) => String(out || '').trim().split('\n').filter((l) => !/^\(node:\d+\) |^\(Use `node --trace-/.test(l)).reverse();
/* The line that says why a read failed, from outputLines' (last first): its own summary line, else the error's message
   (a class name, a colon: `ReadStopped: …`, `TypeError: …`), else the last line that is not a stack frame. Node prints a thrown error's own
   fields after its stack (`  refused: true`, `  what: '…'`), so the last line alone named a field, never the cause. */
export const failureLine = (lines, folder) => lines.find((l) => l.startsWith(`${folder}:`)) || lines.find((l) => /^[A-Z][A-Za-z]+: \S/.test(l)) || lines.find((l) => !/^\s+at /.test(l) && /\w{3}/.test(l)) || '';
/* When each reading was taken, of which contract: <home>/round-trip/taken.json, { self|second|figma: { <component>: { hash,
   kept?, inputs?, own?, reader?, chrome?, toolkit? } } }: a self or second reading also the hash of its inputs (selfInputs),
   of the project's own inputs alone (selfKeys `own`), of the reader's code (readerCode) and the Chrome major it was read
   under; every reading the toolkit commit it was read on (`toolkit`, its pin: said where a push holds it to it). */
const takenFile = (home) => path.join(home, 'round-trip', 'taken.json');
/* A reading's own key: its content less what every run changes (its date and seconds; shared/output.mjs writeReport's
   volatile fields), as readTwice compares two passes; null with no reading. What a repeat mark and a round line bind to. */
export const readingKey = (r) => { if (!r) return null; const { at, seconds, ...rest } = r; return createHash('sha1').update(JSON.stringify(rest)).digest('hex'); };
/* A measure with each self and second reading's own key (readingKey of its file now) on its entry, `reading`: what a
   round line binds (roundLines `read`) and staleToday reports, so --meets holds a line to the readings judged today.
   Kept out of measure, the measuring rule, which counts nothing by it. Returns `m`. */
export function withReadings(home, m, before = null) {
  const now = readingKeysNow(home);
  for (const leg of ['self', 'second']) for (const [f, x] of Object.entries((m.legs || {})[leg] || {})) if (x.rows) {
    const k = now[leg][f] ?? null;
    // (`before`, the keys taken just before the measure: a reading that moved between the two was not the one measured,
    // so its line binds none and --meets fails it, never binding a reading nobody measured)
    x.reading = before && (before[leg] || {})[f] !== k ? null : k;
  }
  return m;
}
/* Each self and second reading with rows, not stale, given its rows' kinds (`kinds`, rowKinds given its gap list, the
   reading's `unsaid`): what isSameApartFromGaps reads. Read from the store `where` routes to; a reading with no row needs
   none. Returns m. */
export function withKinds(where, m) {
  for (const leg of ['self', 'second']) for (const [f, x] of Object.entries((m.legs || {})[leg] || {})) if (x.rows && x.rows.length && !x.stale) x.kinds = rowKinds(where, f, x.rows, x.unsaid || [], leg);
  return m;
}
/* Every self and second reading's own key now, by folder: { self: { folder: key }, second: { … } }. withReadings'
   `before`, taken just before a measure. */
export function readingKeysNow(home) {
  const out = {};
  for (const [leg, dir] of [['self', path.join(home, 'round-trip', 'self', 'from-code')], ['second', path.join(home, 'round-trip', 'self2', 'from-code')]]) {
    out[leg] = {};
    let names = []; try { names = fs.readdirSync(dir).filter((n) => n.endsWith('.json')); } catch { /* none read */ }
    for (const n of names) { try { out[leg][n.slice(0, -5)] = readingKey(JSON.parse(fs.readFileSync(path.join(dir, n), 'utf8'))); } catch { /* a torn file: no key */ } }
  }
  return out;
}
/* What a report shows and diffs with --held-out given: the panel alone (the held-out set is the round's lines only, never
   the headline, a diff or the accessibility line; its units restated said by count, `said`). → { m, scope, only, said } */
export const reportView = (m, scope, only, held) => (!held || !held.length ? { m, scope, only, said: [] }
  : { m: { ...m, legs: Object.fromEntries(Object.entries(m.legs).map(([leg, cs]) => [leg, Object.fromEntries(Object.entries(cs).filter(([c]) => !held.includes(c)))])) },
    scope: scope.filter((c) => !held.includes(c)), only: only && only.filter((c) => !held.includes(c)),
    said: Object.entries(m.legs).flatMap(([leg, cs]) => { const k = held.filter((c) => (cs[c]?.restated || []).length).length; return k ? [`${leg} held-out: ${k} unit${k > 1 ? 's' : ''} restated at the library's size of a parent (a held-out unit is never named)`] : []; }) });
const readTaken = (home) => { try { return JSON.parse(fs.readFileSync(takenFile(home), 'utf8')); } catch { return {}; } };
function noteTaken(home, leg, folder, contract, kept = false, seen = {}) {
  const t = readTaken(home);
  const known = Object.fromEntries(Object.entries(seen).filter(([, v]) => v != null));
  t[leg] = { ...(t[leg] || {}), [folder]: kept && t[leg] && t[leg][folder] ? { ...t[leg][folder], kept: true } : { hash: hashOf(contract), ...(kept && { kept: true }), ...known } };
  // written whole and renamed into place, so a reader never meets half a file (two runs at once can still lose one entry,
  // which then reads stale: the safe side)
  fs.mkdirSync(path.dirname(takenFile(home)), { recursive: true });
  const tmp = `${takenFile(home)}.${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(t, null, 2) + '\n');
  fs.renameSync(tmp, takenFile(home));
}
/* Each self reading named marked `repeated` on its taken.json entry (readTwice), the mark its own key (readingKey of
   the file in `dir` now): read the same twice, and only that reading, so one read again by any route (from-code by hand
   too) no longer matches and is not trusted (staleToday). An entry or a file not there is left unmarked. */
export function markRepeated(home, folders, dir) {
  if (!folders.length) return;
  const t = readTaken(home);
  for (const f of folders) { let r = null; try { r = JSON.parse(fs.readFileSync(path.join(dir, `${f}.json`), 'utf8')); } catch { /* none */ }
    if (t.self && t.self[f] && r) t.self[f] = { ...t.self[f], repeated: readingKey(r) }; }
  const tmp = `${takenFile(home)}.${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(t, null, 2) + '\n');
  fs.renameSync(tmp, takenFile(home));
}
/* When each drawing was made and how long each step took: { figma: { <component>: { at, times } } }, kept apart from
   taken.json, which says what a reading was taken from and changes only when that does, and out of the project's folder,
   which a project commits: a clock read every run would move both every run. It lives with the machine's measuring
   state (shared/lock.mjs lockDir, beside the read cache), one file per project home: round-trip-times/<project>-<hash>.json. */
const timesFile = (home) => { const abs = path.resolve(home); return path.join(lockDir(), 'round-trip-times', `${path.basename(path.dirname(abs))}-${createHash('sha1').update(abs).digest('hex').slice(0, 8)}.json`); };
/* Where the Figma leg's compare of a walked drawing is kept between reports (measure): the machine's measuring state, as
   timesFile, one folder per project home, one file per component holding its last compare under its key. */
const figmaCacheDir = (home) => { const abs = path.resolve(home); return path.join(lockDir(), 'round-trip-figma', `${path.basename(path.dirname(abs))}-${createHash('sha1').update(abs).digest('hex').slice(0, 8)}`); };
export const readTimes = (home) => { try { return JSON.parse(fs.readFileSync(timesFile(home), 'utf8')); } catch { return {}; } };
function noteTimes(home, leg, folder, when) {
  const t = readTimes(home);
  t[leg] = { ...(t[leg] || {}), [folder]: when };
  fs.mkdirSync(path.dirname(timesFile(home)), { recursive: true });
  const tmp = `${timesFile(home)}.${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(t, null, 2) + '\n');
  fs.renameSync(tmp, timesFile(home));
}

/* The rows folded to their causes: a part missing or extra on one side in every combination compared is one cause at the
   shallowest such part, folded into it what is gone with it: the parts inside it gone the same way through parts gone too, its own fields,
   and a part's `parent` row naming it (a child the other side places elsewhere). A part inside it that both sides draw
   keeps its own field rows, causes of their own: they differ whether or not the wrapper is there (2026-12-04: a frame
   the code folds into its root held 74 rows, its children's own sizes and gaps among them). Any other row is its own, a
   part missing in only some combinations included (its field rows come from the others, and are causes of their own).
   Rows are merged across combinations, `in` saying how many. { cause: rows }. */
export function causes(rows, combinations) {
  const gone = rows.filter((r) => !r.at.includes('.') && r.at !== 'props' && (r.library == null || r.drawn == null));
  const inAll = (at) => combinations == null || gone.filter((r) => r.at === at).reduce((a, r) => a + (r.in || 1), 0) >= combinations;
  // (a gone part's side from all its rows, whatever their order: extra, missing, or mixed where it is both, which is
  // never one cause whole)
  const side = new Map();
  for (const r of gone) { const s = r.library == null ? 'extra' : 'missing'; side.set(r.at, side.has(r.at) && side.get(r.at) !== s ? 'mixed' : s); }
  const goneAt = new Set(side.keys()), whole = new Set([...goneAt].filter((at) => side.get(at) !== 'mixed' && inAll(at)));
  const out = {};
  for (const r of rows) {
    const el = r.at.split('.')[0], field = r.at.slice(el.length + 1);
    // (the part the row is folded by: one gone itself, a field of a part gone in every combination, or a parent row
    // naming a gone part, which it then is folded by; and the side it is gone on)
    const by = r.at === el ? (goneAt.has(el) ? el : null) : whole.has(el) ? el
      : field === 'parent' ? [r.library, r.drawn].find((v) => typeof v === 'string' && whole.has(v)) || null : null;
    const dir = !by ? null : r.at === el ? (r.library == null ? 'extra' : 'missing') : side.get(by);
    // (only through parts gone too: one gone under a part both sides draw is gone for its own reason, a slot the code
    // leaves out inside a list it draws, whatever its wrapper)
    const segs = by ? by.split('/') : [];
    let top = segs.length;
    while (top > 1 && goneAt.has(segs.slice(0, top - 1).join('/'))) top--;
    // (the shallowest part gone whole on the row's own side: one gone the other way, extra inside a missing one, is
    // passed over, and a part deeper on the row's side is looked for)
    let root = null;
    for (let i = top; i <= segs.length && !root; i++) { const at = segs.slice(0, i).join('/'); if (whole.has(at) && side.get(at) === dir) root = at; }
    // (a design value the code was not driven to, by why: an axis held reads apart from one the code lacks)
    const key = r.unoffered ? `${r.at} (${r.cause})` : root ? `${root} (${side.get(root)})` : r.at;
    out[key] = (out[key] || 0) + 1;
  }
  return out;
}

/* Rows grouped by mechanism, the ranking a fix is chosen from: the field a row differs in (its last part's field, or
   `element` for a whole part) and the shape of each side (none, a word, a token path, a number, an element's kind), so one
   cause across libraries is one group; an entry that names its own mechanism (`mechanism`: a row left to code by its gap,
   a field guessed from the design by its rule, mechanismEntries) is grouped by it. { key: { components, finishes,
   finishesSame, rows, examples } }: `finishes` the components whose every entry is in it, `finishesSame` those whose every entry but the
   guesses (`assist`) is: exact only where every blocker is an entry, as mechanismEntries makes it, ranked
   by finishes, then finishesSame, then components, then rows, as the goal counts components, not rows. `by` is
   { component: entries }. */
const shapeOf = (v) => (v == null ? 'none' : Array.isArray(v) ? 'array' : typeof v === 'object' ? (v.kind ? `el:${v.kind}` : 'obj') : typeof v === 'number' ? 'num' : typeof v === 'string' ? (v.includes('/') && !isColourFunction(v) ? 'token' : 'word') : typeof v);
const mechanismOf = (r) => {
  if (r.mechanism) return r.mechanism;
  const last = r.at.split('/').pop();
  const field = last.includes('.') ? last.slice(last.indexOf('.') + 1).replace(/\.\d+(?=\.|$)/g, '.N') : ['props', 'name'].includes(r.at) ? r.at : 'element';
  return `${field} | ${shapeOf(r.library)} → ${shapeOf(r.drawn)}`;
};
export function mechanisms(by) {
  const out = new Map();
  for (const [c, rows] of Object.entries(by)) for (const r of rows) {
    const key = mechanismOf(r);
    const g = out.get(key) || { components: new Set(), rows: 0, examples: [], per: {} };
    g.components.add(c); g.rows++;
    if (g.examples.length < 2) g.examples.push(r.assist ? `${c}: ${r.at}` : `${c}: ${r.at} ${JSON.stringify(r.library)?.slice(0, 60)} | ${JSON.stringify(r.drawn)?.slice(0, 60)}`);
    g.per[c] = (g.per[c] || 0) + 1;
    out.set(key, g);
  }
  const finishes = (g) => Object.entries(g.per).filter(([c, k]) => k === by[c].length).length;
  // (a guess never holds a component out of the same: fixing a mechanism finishes it to the same where every other entry is in it)
  const finishesSame = (g, key) => Object.keys(g.per).filter((c) => { const hold = by[c].filter((r) => !r.assist); return hold.length && hold.every((r) => mechanismOf(r) === key); }).length;
  return [...out].map(([key, g]) => ({ key, components: g.components.size, finishes: finishes(g), finishesSame: finishesSame(g, key), rows: g.rows, examples: g.examples })).sort((a, b) => b.finishes - a.finishes || b.finishesSame - a.finishesSame || b.components - a.components || b.rows - a.rows || byCodePoint(a.key, b.key));
}
/* A stage's causes and each project's phase (toolkit-standard §D 28), from { project: { unit: entries } }, each unit's
   entries as mechanismEntries gives them. A cause is a shape: the row's path pattern (each part's name a `*`, so its depth
   stays and the unit's own names go), then its field and the kind of each side (mechanismOf); an entry naming its own
   mechanism (a row left to code, a guess, a reading's blocker) is that mechanism. A cause is a `mechanism` where its shape
   fails in two units or more, or in two projects or more, otherwise a `detail`; causes rank by the units they complete
   (every entry of the unit is theirs, a guess included: the strict exit), then the units they touch, then rows, then name. */
export const shapeKey = (r) => {
  if (r.mechanism) return r.mechanism;
  const part = r.at.split('.')[0];
  // (the component's own props keep their word, so a prop never merges with a part's field of the same name)
  const pattern = r.at === 'name' ? '' : part === 'props' ? 'props' : part.split('/').map(() => '*').join('/');
  return `${pattern ? `${pattern} ` : ''}${mechanismOf(r)}`;
};
export function stageCauses(byProject) {
  const out = new Map(), len = new Map();
  for (const [p, by] of Object.entries(byProject)) for (const [u, rows] of Object.entries(by)) {
    // (one component read on two legs is one unit: rankReadings keys each leg's reading `label:c (leg)`)
    const unit = `${p}\0${u.replace(/ \((?:self|second|browser)\)$/, '')}`;
    len.set(unit, (len.get(unit) || 0) + rows.length);
    for (const r of rows) {
      const key = shapeKey(r), g = out.get(key) || { per: new Map(), in: {}, rows: 0 };
      g.per.set(unit, (g.per.get(unit) || 0) + 1);
      (g.in[p] ||= new Set()).add(unit);
      g.rows++;
      out.set(key, g);
    }
  }
  return [...out].map(([key, g]) => {
    const projects = Object.keys(g.in).sort(byCodePoint);
    return { key, units: g.per.size, completes: [...g.per].filter(([u, k]) => k === len.get(u)).length, projects, unitsIn: Object.fromEntries(projects.map((p) => [p, g.in[p].size])), rows: g.rows, kind: g.per.size >= 2 || projects.length >= 2 ? 'mechanism' : 'detail' };
  }).sort((a, b) => b.completes - a.completes || b.units - a.units || b.rows - a.rows || byCodePoint(a.key, b.key));
}
/* Each project's phase from stageCauses' causes (toolkit-standard §D 28), with a one-line `reason`: `detail` once the
   biggest cause among its own units covers two or fewer of them, none of its causes spans projects, and lands stop moving
   units they did not touch; that third condition no data here reads (a round's flips name no commit's touched units), so
   a detail says it is judged at review. `mechanics` otherwise, `none` with no cause left. The one place the phase is
   computed: eval.mjs --mechanisms prints it (phaseLines), bin/train next reads that line. */
export const PHASE_DETAIL_MAX = 2;
export const UNTOUCHED_NOT_COMPUTED = 'untouched-unit moves: not computed, judged at review';
export const stagePhases = (projects, causes) => projects.map((p) => {
  const mine = causes.filter((c) => c.unitsIn[p]);
  const biggest = Math.max(0, ...mine.map((c) => c.unitsIn[p])), spanning = mine.filter((c) => c.projects.length > 1).length;
  const [phase, reason] = !mine.length ? ['none', 'no cause left']
    : biggest > PHASE_DETAIL_MAX ? ['mechanics', `a cause covers ${biggest} of its units (over ${PHASE_DETAIL_MAX})`]
      : spanning ? ['mechanics', `${spanning} cause(s) span projects`]
        : ['detail', `its biggest cause covers ${biggest} unit(s) and none spans projects; ${UNTOUCHED_NOT_COMPUTED}`];
  return { project: p, phase, reason, biggest, spanning, mechanisms: mine.filter((c) => c.kind === 'mechanism').length, causes: mine.length };
});
/* --mechanisms' phase lines from each project's rankReadings result, read on the self leg (the quick leg, §D 28) by name,
   whatever leg comes first: a project with a stale self reading is not computed (a stale reading is left out of the
   ranking, so its biggest cause could under-count), nor one whose run read no self leg. { project: result } → [line]. */
export function phaseLines(results) {
  const ok = Object.entries(results).filter(([, r]) => r.self && !r.self.stale.length);
  const ph = new Map(stagePhases(ok.map(([p]) => p), stageCauses(Object.fromEntries(ok.map(([p, r]) => [p, r.self.by])))).map((x) => [x.project, x]));
  return Object.entries(results).map(([p, r]) => {
    if (!r.self) return `  phase ${p}: not computed — the self leg not read (--legs without self)`;
    if (r.self.stale.length) return `  phase ${p}: not computed — ${r.self.stale.length} stale reading(s)`;
    const x = ph.get(p);
    return `  phase ${p}: ${x.phase} — ${x.reason}; ${x.causes} cause(s), ${x.mechanisms} mechanism(s)`;
  });
}
/* A measured reading's entries for the ranking: its differing rows, each row left to code as `left to code: <gap>` (one
   the library's stored file holds as `the library's stored file: <gap>`: it holds out of the same too, so it ranks, labelled
   as nothing the toolkit can fix), and
   each field guessed from the design as `assisted: <rule>` (an `assist`: it holds a component out of strictly the same,
   not out of the same), as causesOf's strict causes name them. */
// (and every other thing that holds a component out of the same, one entry each, so `finishes` is exact: combinations
// predicted, cut, or skipped by the mapping, a Figma reading's missing geometry; and, out of strictly only, a reading
// never tagged. A stale reading is never ranked: the callers leave it out)
export const mechanismEntries = (x) => [...(x.rows || []),
  ...(x.left || []).map((r) => ({ ...r, mechanism: `${leftLabel(r.gap)}: ${r.gap}` })),
  ...Object.entries(x.assisted || {}).flatMap(([rule, l]) => l.map((at) => ({ at, mechanism: `assisted: ${rule}`, assist: true }))),
  ...(x.predicted ? [{ at: '(reading)', mechanism: 'combinations predicted, not read' }] : []),
  ...(x.cut ? [{ at: '(reading)', mechanism: 'combinations cut' }] : []),
  ...(x.skippedCombinations ? [{ at: '(reading)', mechanism: 'combinations the mapping skips' }] : []),
  ...(x.lacks ? [{ at: '(reading)', mechanism: `lacks ${x.lacks}` }] : []),
  ...(x.notCompared && x.notCompared.length ? [{ at: '(reading)', mechanism: 'fields not compared' }] : []),
  ...(x.combinations === 0 ? [{ at: '(reading)', mechanism: 'no combination compared' }] : []),
  ...(x.untagged ? [{ at: '(reading)', mechanism: 'untagged, not known strictly', assist: true }] : [])];
/* The components nearest strictly the same, by how many mechanisms they have left, then their entries, then name. */
export const nearest = (by) => { const sum = (gs) => gs.reduce((s, g) => s + g.rows, 0); return Object.entries(by).filter(([, r]) => r.length).map(([c, r]) => [c, mechanisms({ [c]: r })]).sort((a, b) => a[1].length - b[1].length || sum(a[1]) - sum(b[1]) || byCodePoint(a[0], b[0])); };

/* What the toolkit's own markup leaves to the code that uses it, by design: a part drawn only at a pointer state inside a
   placed component or a slot (that component's or a caller's: frontend-build's, said as a gap in the markup; one of this
   component's own the markup holds and the sheet shows at that state alone, and a focus ring is an outline).
   (What a slot holds in the design is no gap: the markup draws it as the slot's fallback.) The self legs count the
   rows of these apart (`left`), never among the differences, and never dropped. `settings`: the library's, as the sheet
   is written under (which pointer state is focus, so which part is a ring). */
import { STORED_GAPS, storedGap, STORED_SOURCE, textWidths, boundValues } from './stored-state.mjs';
import { UNDRAWN } from './geometry.mjs';
/* What a row moved aside is: left to code, the library's stored file (Figma's, stored-state.mjs), or a field the Figma
   leg's drawing does not draw or its drawn side cannot state (geometry.mjs UNDRAWN). */
const leftLabel = (gap) => (gap in STORED_GAPS ? 'the library\'s stored file' : gap in UNDRAWN ? 'not drawn by the Figma leg' : 'left to code');
/* The Figma leg's gap of a row: a geometry row on a field the drawing does not draw, or its drawn side cannot state, by
   its own name (geometry.mjs UNDRAWN), else what the library's stored file holds (`stored`, storedGap's). */
export const figmaGap = (stored) => (at, r) => (r && r.undrawn in UNDRAWN ? r.undrawn : stored(at, r));
export const GAPS = {
  ...STORED_GAPS,
  ...UNDRAWN,
  'pointer-only-part': 'a part drawn only at a pointer state inside a placed component or a slot: no markup here holds it',
  'unexposed-override': 'an override inside a placed component that no prop of it carries',
  'exposed-unforwarded': 'an override of a nested instance the placed component exposes, whose props the markup does not forward yet',
  'pointer-with': 'a placed instance\'s props only a pointer state gives',
  'pointer-name': 'a layer\'s name only a pointer state gives (a part the design renames at hover): the markup names a part by its attributes, which no pointer state changes, so code holds the rest\'s name there',
  'pointer-modes': 'variable modes only a pointer state sets, or drops by drawing the part again (a card\'s at focus, a link\'s icon at press): the markup holds modes as attributes, which no pointer state changes',
  'path-radius': 'a vector\'s corners rounded vertex by vertex (vertexRadii), or its radius held only as mixed, where the code draws no outline of it to round: the walk stores no paths for a vector inside an instance (the snapshot plugin\'s paths, its drawing its component\'s), and a vector stroked inside or outside a closed path, or casting a shadow, is drawn as a box (rules.mjs vectorAsSvg), whose corners say no vertex\'s',
  'unwritten-visibility': 'a layer a variable the snapshot holds as a boolean shows or hides per mode (contract `visible`), where the sheet cannot set it per mode: a page-wide switch moves its axis (a colour scheme, a breakpoint), whose base and media queries the token build alone writes, two collections hold its name at other values, or the layer is a placed component, whose display its own sheet gives',
  'one-css-name': 'a token the design names that code spells as the same custom property as another (a name marked with an emoji beside the plain one), the two the same in every mode, so the token build writes them as one (from-snapshot `deduped`): no sheet can tell the two apart',
  'placed-own-look': 'a placed component\'s own look the design overrides on the instance',
  'inside-foreign': 'the insides of a component the library does not hold, where the markup leaves it closed (a prop swaps it, or it sits in a held component): one it draws open is compared',
  'foreign-own': 'the props, layout and clipping of a component the library does not hold, where the markup leaves it closed',
  'unbound-prop': 'a prop the placed component declares that drives no layer of it (no layer references it, the snapshot\'s links): the library\'s defect, a prop bound to nothing, so the design draws the same whatever it is given and no markup has a layer to pass it to',
};
/* The props a component declares that drive no layer, by the stored spec (snapshot `figma.json`): a text, boolean or
   swap property no layer's componentPropertyReferences names, hidden layers included (the plugin's propLinks, 0.50.0
   on). A defect of the library, which declares a prop bound to nothing. Only where the spec shows its plugin read links:
   it records some (`links`), or a walked layer says its place among its siblings (`index`, 0.83.0 on, after links).
   A spec from before either says nothing of its links, so no prop is taken for unbound there. Figma's names. */
export function unboundProps(spec) {
  if (!spec || typeof spec !== 'object') return new Set();
  const links = spec.links || {};
  const indexed = (n) => !!n && typeof n === 'object' && (n.children || []).some((c) => (c && typeof c.index === 'number') || indexed(c));
  const read = Object.keys(links).length > 0 || [spec.default, ...(spec.variants || [])].some(indexed);
  if (!read) return new Set();
  return new Set(Object.entries(spec.props || {}).filter(([p, t]) => ['TEXT', 'BOOLEAN', 'INSTANCE_SWAP'].includes(t) && !Object.hasOwn(links, p)).map(([p]) => p));
}
/* A code leg's fields not compared: roundTrip's, and each outline its reading says no part of the design keys
   (from-code UNKEYED_RING, among its notes) and each thing it could not tell from the page (its own field, `untold`,
   from-code's sayUntold), never a row, never silent. */
// (and, with them, what roundTrip restated at the library's size of a parent, both sizes said: said, never short of strict)
export const notComparedOf = (r, reading) => { const xs = [...(r.notCompared || []), ...((reading && reading.notes) || []).filter((x) => typeof x === 'string' && x.includes(UNKEYED_RING)), ...((reading && reading.untold) || [])]; return { ...(xs.length && { notCompared: xs }), ...(r.restated && { restated: r.restated }) }; };
/* A browser reading's rows inside a placed instance of a component the library holds, split off where that component's
   own reading already has the same row (the same field inside it, the same values either side: a placed Button's
   content width, which the Button's own reading counts): counted there, once, never again in each component that places
   it. `reading` is the reading as Figma (its instances, base and variants' additions), `library` the library by
   component name (each with its folder), `ownRowsOf(folder)` that component's own rows, each with the combinations it
   was found in (roundTrip's `whens`), or null where it has none measured or that reading is stale or failed. Only where
   the own row was found at the combination the instance is placed at (its `with`, by Figma's names, at the component's
   props: derive's propsAt), in every form the reading places it in: a row the component has at other props alone is
   this one's. { rows, owned }. Tested by test-eval.mjs. */
export function ownedRows(rows, reading, library, ownRowsOf) {
  const { propsAt } = req('./derive.cjs');
  const parts = [reading.anatomy || {}, ...(reading.variants || []).map((v) => v.add || {})];
  const placed = new Map();
  // (each placed component as placedOf finds it, by its key first: two of one name are two folders)
  for (const A of parts) for (const [id, e] of Object.entries(A)) {
    const m = e && e.kind === 'instance' && placedOf(library, e);
    if (!m || !m.folder) continue;
    const p = placed.get(id) || { folder: m.folder, at: [] };
    p.at.push(propsAt(m, e.with || {})); placed.set(id, p);
  }
  const key = (at, r) => JSON.stringify([at, r.library, r.drawn]);
  const keys = new Map(), keysOf = (f) => { if (!keys.has(f)) { const own = ownRowsOf(f); keys.set(f, own ? new Map(own.map((r) => [key(r.at, r), r.whens || []])) : null); } return keys.get(f); };
  const meets = (w, at) => Object.entries(w || {}).every(([k, v]) => String(at[k]) === String(v));
  const out = { rows: [], owned: [] };
  for (const r of rows) {
    // (the innermost placed instance the row lies inside)
    const inst = [...placed.keys()].filter((id) => String(r.at).startsWith(`${id}/`)).sort((a, b) => b.length - a.length)[0];
    const own = inst && keysOf(placed.get(inst).folder), whens = own && own.get(key(r.at.slice(inst.length + 1), r));
    if (whens && placed.get(inst).at.every((at) => whens.some((w) => meets(w, at)))) out.owned.push({ ...r, owner: placed.get(inst).folder }); else out.rows.push(r);
  }
  return out;
}
/* Which gap of GAPS excuses a row (at, row), or null where it is a difference: leftToCode, by name. */
/* The instances a reading from code draws open: another library's (the library holds none of it), with a layer listed
   inside, in the base or a variant's adds. A project's code may draw an icon so; what it draws closed lists nothing. */
export function openedIn(reading, library = {}) {
  const parts = [reading.anatomy || {}, ...((reading.variants || []).map((v) => v.add || {}))], all = Object.assign({}, ...parts);
  const out = new Set();
  for (const A of parts) for (const [id, e] of Object.entries(A)) if (e && e.kind === 'instance' && !placedOf(library, e) && Object.values(all).some((x) => x && x.parent === id)) out.add(id);
  return out;
}
/* What the snapshot's tokens (its tokens.json) say of a variable name, as the token build reads them (from-snapshot
   toDtcgSnapshot over its variables alone, its styles being no variable's, once per tokens read): `kept`, the token each holding of the name is written as, a collection and a
   name (a copy or a same-named sibling the same in every mode is its holder's, `deduped`); `types`, its Figma types. */
const tokenFacts = (() => { const seen = new WeakMap(); return (tokens) => {
  if (!seen.has(tokens)) {
    const t = toDtcgSnapshot({ collections: tokens.collections || {} }), kept = new Map(), types = new Map(), add = (m, k, v) => m.set(k, new Set([...(m.get(k) || []), v]));
    // (and `at`, the token one holding is written as, by its collection and name: a layer that says which collection it
    // bound a name from, `collections`, is held to that holding alone)
    const typeOf = new Map(), at = new Map();
    for (const c of t.collections) for (const v of c.variables) { const k = `${c.figmaName || c.name}\0${v.name}`; add(kept, v.name, k); add(types, v.name, v.type); typeOf.set(k, v.type); at.set(k, k); }
    for (const d of t.deduped) { const h = `${d.holder}\0${d.holderName}`; add(kept, d.variable, h); at.set(`${d.collection}\0${d.variable}`, h); if (typeOf.has(h)) add(types, d.variable, typeOf.get(h)); }
    seen.set(tokens, { kept, types, at });
  }
  return seen.get(tokens);
}; })();
/* The instances the self legs' markup draws open (layers.mjs foreignOpened), less each mark a reading of it found the
   project's own icon drawn in place in (from-code ownIconsRead, its `ownIcons`): that one is one mark, compared as a
   closed one is, its box, size and colour, and its design's insides are never walked (the person's ruling of
   2026-12-15: the icon is drawn, so its Figma layers are no part the code lacks). A Set of its own: foreignOpened's is
   shared. Tested by test-eval.mjs. */
export function openedFor(contract, library, ...readings) {
  const inPlace = new Set(readings.flatMap((r) => (r && Array.isArray(r.ownIcons) ? r.ownIcons : [])));
  return new Set([...(library && Object.keys(library).length ? foreignOpened(contract, library) : [])].filter((id) => !inPlace.has(id)));
}
/* A self reading's rows less those at the colour of the project's own icon drawn in place (its `ownIcons`) that say
   that icon's own colour two ways: one side none, the icon's own (the design leaving it its component's, derive's
   cut), the other the very colour its component draws it in (derive ownGlyphOf, the library's mains.glyphOf), as the
   reading reads the colour it draws, never cleared by the design's record (from-code asIcon). Held at every
   combination the row was found in; any other colour stays a row. Tested by test-eval.mjs. */
export function ownColourRows(rows, contract, reading, mains) {
  const ids = new Set((reading && Array.isArray(reading.ownIcons) && reading.ownIcons) || []);
  if (!ids.size) return rows;
  const { ownGlyphOf } = req('./derive.cjs'), defaults = variantDefaults(contract);
  const own = (id, w) => { const e = expand(contract, { ...defaults, ...w })[id], g = e && ownGlyphOf(mains, e.component, e.key, e.with); return g ? g.token : null; };
  return rows.filter((r) => {
    const m = /^(.+)\.background$/.exec(r.at);
    const said = r.drawn == null ? r.library : r.library == null ? r.drawn : null;
    if (!m || !ids.has(m[1]) || typeof said !== 'string' || !Array.isArray(r.whens) || !r.whens.length) return true;
    return !r.whens.every((w) => own(m[1], w) === said);
  });
}
export function gapOf(contract, mainOf = null, settings = undefined, { read = null, library = null, specOf = null, settingsOf = null, tokens = null, opened: drawnOpened = null } = {}) {
  // (`tokens`: the snapshot's tokens.json, for what a variable is (tokenFacts): with none, no gap that hangs on one)
  const facts = () => (tokens ? tokenFacts(tokens) : null);
  // (the collections the part records for the name at any combination: its base and added entries, and each variant's
  // `<part>.collections` set, which carries one the base leaves to its component (ownStyling), as to-code's collectionsIn)
  const holdingsOf = (el, n) => [...new Set([(all[el] || {}).collections, ...(contract.variants || []).map((v) => (v.set || {})[`${el}.collections`])].flatMap((cs) => [].concat(((cs && typeof cs === 'object') ? cs : {})[n] ?? [])))];
  const heldAs = (f, el, n) => { const cs = holdingsOf(el, n); if (!f) return null; if (!cs.length) return f.kept.get(n); const at = cs.map((c) => f.at.get(`${c}\0${n}`)); return at.every(Boolean) ? new Set(at) : null; };
  const oneToken = (el, a, b) => { const f = facts(), ka = heldAs(f, el, a), kb = heldAs(f, el, b); return !!ka && !!kb && new Set([...ka, ...kb]).size === 1; };
  const isBoolean = (n) => { const f = facts(), t = f && f.types.get(n); return !!t && t.size === 1 && t.has('BOOLEAN'); };
  // (a boolean the sheet declares per mode, settings `booleanModes` (to-code booleanDecls), shown or hidden on a part not
  // placed (css.mjs): written, so a reading with none is a difference, never the gap)
  const visibilityWritten = (el, n) => !!(settings && settings.booleanModes && Object.prototype.hasOwnProperty.call(settings.booleanModes, n)) && (all[el] || {}).kind !== 'instance';
  // (`library`: the one the markup was drawn with, { component: contract }; another library's instance it draws open,
  // its insides, props and layout this component's own, is held to the design as any part: layers.mjs openForeign)
  // (`opened`: those the leg's reading says the markup drew open, openedFor; else foreignOpened's)
  const opened = drawnOpened || (library && Object.keys(library).length ? foreignOpened(contract, library) : new Set());
  // (`read`: the reading, as a contract; the parts it draws at any combination)
  const readIds = read ? new Set([...Object.keys(read.anatomy || {}), ...(read.variants || []).flatMap((v) => Object.keys(v.add || {}))]) : null;
  // (a part inside a placed component no prop of it carries, an override the markup cannot pass: to-markup's gap)
  const parts = partsOf(contract, settings);
  // (not one the markup draws open, or a layer of it: a part swapped into a held one where it has no prop, drawn open in
  // that part's place, to-markup's insideOf, so the markup does pass it: layers.mjs openForeign lists it)
  // (a held one opened in one variant alone, swapped there for another library's, is held at the rest: its insides there
  // are its own, their overrides unpassed as any held one's; the parts that variant adds are listed themselves)
  const everywhere = [...opened].filter((o) => !((contract.anatomy || {})[o] && contract.anatomy[o].kind === 'instance' && placedOf(library, contract.anatomy[o])));
  const drawnOpen = (id) => everywhere.some((o) => id === o || id.startsWith(`${o}/`));
  const unpassed = (id) => (drawnOpen(id) ? null : unexposed(contract, id, mainOf));
  const reasonOf = (p) => (p.pointerOnly && !p.ring ? 'pointer-only-part' : ((u) => (!u ? null : /^exposed/.test(u) ? 'exposed-unforwarded' : 'unexposed-override'))(mainOf && unpassed(p.id)));
  const reasons = new Map([...parts.values()].map((p) => [p.id, reasonOf(p)]).filter(([, r]) => r));
  const ids = [...reasons.keys()];
  // (per placed instance, the props its pointer states give it, pointer-with's below)
  const words = new Map();
  for (const v of contract.variants || []) for (const [k, w] of Object.entries(v.set || {})) if (k.endsWith('.with') && pointerWords(contract, v.when)) words.set(k, [...(words.get(k) || []), w]);
  // (only where the reading drew what the design holds at rest there, roundTrip's `rest`: the markup holds no pointer
  // state, so the rest is all code is entitled to draw at a pointer combination; anything else there is code's, a
  // difference. A row with no `rest` (found apart from pointer states, or over combinations whose rests differ) stays one)
  const atRest = (row) => !!row && row.pointer === true && Object.hasOwn(row, 'rest') && restKey(row.drawn) === restKey(row.rest);
  const over = new Map(mainOf ? [...parts.values()].map((p) => [p.id, unpassed(p.id)]).filter(([, w]) => w) : []);
  // (of such an override, only what markup would pass: the part itself, its kind, component, words and props; its
  // styles the sheet reaches, and a name the reading gives it is the reader's)
  // (and the keys of its swaps, derive's withKeys, which say what its `with` says by key)
  const passed = new Set(['', 'kind', 'component', 'content', 'with', 'withKeys']);
  // (a swap into an exposed instance is a prop the placed component declares, which the markup does not forward yet:
  // its key, modes and look are the swapped-in component's own, held to its main's root: exposed-unforwarded, below)
  const SWAPPED = /^(key|modes|background|radius|border|shadow|layout|overflow|smoothing)(\.|$)/;
  const swappedIn = (el, field, row) => { const e = all[el]; return !!mainOf(e.component, e.key) && asOwn(el, field, row, { roots: true }); };
  // (a whole part the component does not draw takes its insides with it; a field it draws otherwise, only that field)
  const all = { ...(contract.anatomy || {}), ...Object.assign({}, ...(contract.variants || []).map((v) => v.add || {})) };
  // what code that draws each placed component as its own draws at a part, the placed main's own value (a gap excuses a
  // row only where the reading drew that: the markup cannot pass the design's override, so the component's own is all
  // code is entitled to draw there; anything else is code's, a difference). Each element that may stand for it: the
  // part's own component's root, where it is a placed instance (its glyph's colour as its own background, as the rows fold
  // it); the outermost placed component it sits in, as placed (derive's placedAs: its swaps applied, its layers named as
  // the instance names them), down through the instances nested in it; and the nearest instance it sits in, at its props
  const { atProps, placedAs, glyphColour } = req('./derive.cjs');
  const down = (m, w, rel) => {
    const A = atProps(m, w);
    if (!rel) return A.root;
    if (A[rel]) return A[rel];
    const s = rel.split('/');
    for (let i = s.length - 1; i >= 1; i--) { const x = A[s.slice(0, i).join('/')]; if (x && x.kind === 'instance') { const n = mainOf(x.component, x.key); return n ? down(n, x.with, s.slice(i).join('/')) : UNKNOWN; } }
    return undefined;
  };
  // (inside an instance the library holds no main for, what is there is not known: no candidate, never none)
  const UNKNOWN = Symbol('unknown');
  // (at the combinations the row was found in, as roundTrip's `whens` gives them, each a real one: the placed main's own
  // there is the one at that combination's props, a list's items Small where the list is, never at another; a row with
  // no `whens` is held at none: no excuse, as the combinations it was found in are not said, no-guess audit row 88)
  const OWN = new Set(req('./derive.cjs').OWN);
  const anatomyAt = (() => { const seen = new Map(); return (w) => { const k = JSON.stringify(w); if (!seen.has(k)) seen.set(k, expand(contract, { ...variantDefaults(contract), ...w })); return seen.get(k); }; })();
  // (a combination in another side's words, the second leg's reading: each prop by its key or its Figma name exactly, its
  // value by its Figma word or its own value exactly; a prop or a value none of ours is, as spelt, is no combination of
  // ours, null: no excuse there (no-guess audit row 87: names and words were matched in any case))
  const NONE = {};
  const inOurs = (w) => { const out = {}; for (const [k, v] of Object.entries(w || {})) {
    // (one prop's key another's Figma name: which is meant is not said, so none)
    const hits = Object.entries(contract.props || {}).filter(([x, y]) => x === k || y.figma === k);
    if (hits.length !== 1) return null;
    const [mk, q] = hits[0];
    if (q.type !== 'enum') { out[mk] = v; continue; }
    const i = (q.figmaValues || []).indexOf(v), x = i >= 0 ? q.values[i] : q.values.find((y) => y === v);
    if (x === undefined) return null;
    out[mk] = x;
  } return out; };
  // (the anatomies a row is held at: its own combinations; with none given, the default one; a combination not ours, an
  // empty anatomy, where nothing is excused)
  const rowAnatomies = (row) => (row && Array.isArray(row.whens) && row.whens.length ? row.whens.map((w) => { const c = inOurs(w); return c ? anatomyAt(c) : NONE; }) : [NONE]);
  const ownsSeen = new Map();
  const ownsIn = (A, el) => {
    const s = el.split('/'), hosts = s.map((_, i) => s.slice(0, i).join('/')).filter((h) => h && (A[h] || {}).kind === 'instance');
    const key = JSON.stringify([el, A[el], ...hosts.map((h) => [h, A[h]])]);
    if (ownsSeen.has(key)) return ownsSeen.get(key);
    const out = [], e = A[el] || {};
    // (its own root says its look alone: which component it is, its props and words are the holder's to place)
    const m = e.kind === 'instance' && mainOf(e.component, e.key);
    if (m) { const r = atProps(m, e.with).root || {}, g = glyphColour(m, e.with); out.root = r.background == null && g != null ? { ...r, background: g } : r; }
    const host = hosts.find((h) => mainOf(A[h].component, A[h].key));
    if (host) { try { const hm = mainOf(A[host].component, A[host].key), { M } = placedAs(A, host, hm, mainOf), rel = el.slice(host.length + 1); out.push(rel in M ? M[rel] : swappedAt(M, rel, A[el] || all[el] || {}) || down(hm, A[host].with, rel)); } catch { /* a main placedAs cannot read: no candidate */ } }
    const near = hosts[hosts.length - 1], nm = near && mainOf(A[near].component, A[near].key);
    if (nm && near !== host) out.push(down(nm, A[near].with, el.slice(near.length + 1)));
    const known = out.filter((x) => x !== UNKNOWN);
    if (out.root) known.root = out.root;
    ownsSeen.set(key, known);
    return known;
  };
  // (a part a swap the instance's prop passes put there, kept under the swapped-out part's name where the library holds
  // no main for the target (placedAs): the one beside it that is the same component, by key where both carry one, else
  // by its whole name (never by its last segment: `Filled/Check` is not `Outlined/Check`)
  const swappedAt = (M, rel, { component: comp, key } = {}) => {
    if (typeof comp !== 'string') return undefined;
    const up = rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/')) : '';
    // (a main's part that carries a key the instance does not is not told apart by name: no match)
    const same = (x) => (key && x.key ? x.key === key : x.key ? false : x.component === comp);
    const k = Object.keys(M).find((x) => (x.includes('/') ? x.slice(0, x.lastIndexOf('/')) : '') === up && M[x] && typeof M[x].component === 'string' && same(M[x]));
    return k ? M[k] : undefined;
  };
  // (a placed instance's prop at its component's default is unstated: a reading leaves it out. By the prop's Figma name
  // and its default's Figma word, each exactly (no-guess audit row 87); the default itself where the prop keeps no word
  // of its own, its values being its words)
  // (a flag's, derive's boolean axis, by its False/True word: its figmaValues, else Figma's own False and True, which the
  // walk states by omission (derive's figmaValues))
  const restWord = (q) => { if (q.type === 'boolean') { const i = (q.values || [false, true]).indexOf(q.default); return (q.figmaValues || ['False', 'True'])[i]; } const i = (q.values || []).indexOf(q.default); return q.figmaValues ? q.figmaValues[i] : q.default; };
  const isRest = (q, v) => v === restWord(q) || (q.type === 'boolean' && v === q.default);
  const placedProp = (m, k) => m && Object.values(m.props || {}).find((y) => y.figma === k);
  const unstated = (el, k, v) => {
    const e = all[el] || {}, m = e.kind === 'instance' && mainOf(e.component, e.key);
    const q = placedProp(m, k);
    if (!q) return v == null;
    return v == null || isRest(q, v);
  };
  const props = (el, w) => restKey(w && typeof w === 'object' ? Object.fromEntries(Object.entries(w).filter(([k, v]) => !unstated(el, k, v))) : w);
  const colour = (v) => typeof v === 'string' && /^(#|rgba?\()/i.test(v.trim()) && JSON.stringify(parseColour(v));
  // (at every combination the row was found in, the drawn value one the main draws there; `roots` alone, the part's own
  // component's: a swap's, swappedIn)
  const asOwn = (el, field, row, { roots = false } = {}) => !!row && rowAnatomies(row).every((A) => {
    if (A === NONE) return false;
    const found = ownsIn(A, el);
    const useRoot = found.root && field !== '' && !/^(with|content|component|kind)(\.|$)/.test(field);
    const owns = roots ? (found.root ? [found.root] : []) : useRoot ? [found.root, ...found] : found;
    if (!owns.length) return false;
    const d = row.drawn ?? null;
    // (a whole part: there where the main draws one, gone where it draws none)
    if (field === '') return owns.some((x) => (x == null) === (d == null));
    // (none read where the reader clears what equals the component's own: a field of derive's OWN on an instance of a held
    // main, which ownStyling drops on every reading; anywhere else none read is a value, held as any other)
    if (d == null && found.root && OWN.has(field) && (roots || useRoot)) return true;
    return owns.some((x) => {
      const v = field.split('.').reduce((y, q) => (y == null ? undefined : y[q]), x) ?? null;
      if (field === 'with') return props(el, v) === props(el, d);
      // (a prop at its component's default is unstated on both sides, roundTrip's atDefault)
      if (field.startsWith('with.')) return restKey(v) === restKey(d) || (d == null && unstated(el, field.slice(5), v));
      return restKey(v) === restKey(d) || (!!colour(v) && colour(v) === colour(d));
    });
  });
  // a placed component's own look the design overrides on the instance (its layout, corners, stroke, effect, clipping,
  // smoothing): code places a component and leaves its look to its own sheet (to-code's PLACED, code-standard rule 5),
  // so what the markup cannot pass is code's to say. (Not its fill: on an instance that is an icon's colour, which code
  // writes)
  const LOOK = new Set(['layout', 'padding', 'radius', 'border', 'shadow', 'overflow', 'smoothing']);
  // (only where the design states one: a look the reading shows and the design leaves to the component is the
  // component's own sheet drifting, a difference)
  // (and only where the reading drew the placed component's own there, asOwn: a look code drew of its own is a difference;
  // one swapped in where no prop swaps it stays a difference, or is exposed-unforwarded's)
  const ownLook = (el, field, row) => !!mainOf && !!row && row.library != null && LOOK.has(field.split('.')[0]) && (all[el] || {}).kind === 'instance' && !!mainOf(all[el].component, all[el].key) && !/^(exposed-)?part$/.test(String(over.get(el))) && asOwn(el, field, row);
  // a component the library does not hold (an icon set's, or one the snapshot never read): to-markup can only mark where
  // it goes (data-icon), so its insides, the props it is given and its own layout and clipping are its own component's,
  // which code draws; its size and place in this one are this one's, and stay measured. (A drawing the library holds,
  // swapped by a prop, has a main: its look is held to that, placed-own-look's)
  // (its insides only where the library holds no main for it: a drawing it holds, swapped by a prop, is drawn by name
  // from that main, so what is inside it is compared)
  // (only one the markup leaves closed, a mark: one it draws open is drawn, openForeign)
  const noMain = (el) => { const e = all[el] || {}; return !!mainOf && e.kind === 'instance' && !mainOf(e.component, e.key) && !opened.has(el); };
  const inForeign = (el) => el.split('/').some((_, i, s) => i < s.length - 1 && noMain(s.slice(0, i + 1).join('/')));
  // (but its Size: to-markup passes that one among its props, data-with, and from-code reads it back)
  // (nor a swap: the prop whose value names the component placed in it, its glyph, which code draws or does not, and
  // which is measured: excused, a wrong glyph read as the same)
  const swapKeys = (el) => swapKeysOf(contract, el);
  const swapRow = (el, field, row) => {
    if (field.startsWith('with.')) return swapKeys(el).has(field.slice(5));
    if (field !== 'with' || !row || !row.library || typeof row.library !== 'object') return false;
    const drawn = row.drawn && typeof row.drawn === 'object' ? row.drawn : {};
    return [...swapKeys(el)].some((k) => k in row.library && JSON.stringify(row.library[k]) !== JSON.stringify(drawn[k]));
  };
  // (never its size or place inside this one, which the sheet writes, however the layout holds them)
  // (and only where the reading drew that component's own as the snapshot knows it, the instance's own fields at the
  // row's own combinations; a prop none, as the markup passes none; where the snapshot does not draw it there, no excuse)
  // (nor the props of one placed by no prop of this one's and in no placed component: its mark says them, data-with,
  // and from-code reads them back (markWithRead), so they are measured)
  const swappedByProp = (el) => Object.values(contract.props || {}).some((p) => (p.type === 'instance' || p.type === 'swap') && (p.swaps || []).includes(el));
  const inInstance = (el) => { for (let up = (all[el] || {}).parent; up; up = (all[up] || {}).parent) if ((all[up] || {}).kind === 'instance') return true; return false; };
  const saysWith = (el) => !swappedByProp(el) && !inInstance(el);
  const foreignOwn = (el, field, row) => noMain(el) && field !== 'with.Size' && /^(with|layout|padding|overflow)(\.|$)/.test(field) && !(/^with(\.|$)/.test(field) && saysWith(el)) && !/^layout\.(width|height|position)(\.|$)/.test(field) && !swapRow(el, field, row) && foreignAsOwn(el, field, row);
  const foreignAsOwn = (el, field, row) => !!row && rowAnatomies(row).every((A) => {
    const x = A !== NONE && A[el], d = row.drawn ?? null;
    // (no instance there, no own to hold it to: no excuse)
    if (!x) return false;
    if (/^with(\.|$)/.test(field) && d == null) return true;
    const v = field.split('.').reduce((y, q) => (y == null ? undefined : y[q]), x) ?? null;
    // (of its props, those the reading has: each the snapshot's, the rest none, as the markup passes none)
    if (field === 'with' && d && typeof d === 'object') return Object.entries(d).every(([k, w]) => restKey(w) === restKey((v || {})[k] ?? null));
    return restKey(v) === restKey(d) || (!!colour(v) && colour(v) === colour(d));
  });
  // a radius the design holds only as mixed on a path (a vector's corners, each its own, which the snapshot records
  // for no part but a box's four): no CSS box's corners say it and the contract does not hold it (css.mjs says it
  // unread). A box's mixed (an older snapshot's), or a part some layer makes or keeps a box, stays a difference
  const vs = contract.variants || [];
  const onPath = (el) => { const rs = [contract.anatomy?.[el], ...vs.map((v) => (v.add || {})[el])].filter(Boolean); return rs.length > 0 && rs.every((e) => e.kind === 'graphic' && !e.shape) && !vs.some((v) => [`${el}.kind`, `${el}.shape`].some((k) => k in (v.set || {}))); };
  // and a visibility only where the snapshot holds the variable as a boolean (a
  // string or number one the token build does write), and one token name for another only where the two are one token,
  // the same in every mode (tokenFacts): at other values they differ, whatever CSS name they share
  // (each only where the reading drew what the sheet writes instead: a path's corners as none, null or 0; anything else
  // drawn there is code's, a difference)
  const unwritten = (at, row) => (!row ? null : row.library === 'mixed' && /\.radius$/.test(at) && onPath(at.slice(0, -'.radius'.length)) && (row.drawn == null || row.drawn === 0) ? 'path-radius'
    : Array.isArray(row.library) && row.drawn == null && /\.vertexRadii$/.test(at) && onPath(at.slice(0, -'.vertexRadii'.length)) ? 'path-radius'
    : typeof row.library === 'string' && row.drawn == null && /\.visible$/.test(at) && isBoolean(row.library) && !visibilityWritten(at.slice(0, -'.visible'.length), row.library) ? 'unwritten-visibility'
    : typeof row.library === 'string' && typeof row.drawn === 'string' && row.library !== row.drawn && /\.(background|color|radius|border|shadow|type|typography|width|height|min\w*|max\w*|opacity|layout)(\.|$)/.test(at) && !/^(#|rgba?\(|literal$|mixed$|scale$)/.test(row.library) && tokenNames.token(row.library) === tokenNames.token(row.drawn) && oneToken(at.split('.')[0], row.library, row.drawn) ? 'one-css-name' : null);
  // a placed instance's props only a pointer state gives: one of its own (a definition drawn hovered, its State Hover), or
  // the props this component's pointer state alone sets on it (a slider's item Active at hover): no markup holds either,
  // to-markup's gap. Only where every prop the design's side names there is such a one
  const ownPointer = (el, k, v) => {
    const m = mainOf && (all[el] || {}).kind === 'instance' && mainOf(all[el].component, all[el].key);
    const q = m && Object.values(m.props || {}).find((y) => y.role === 'interaction' && y.figma === k), o = q && ownPointerOf(m, { [q.figma]: v });
    // (one with a pseudo-class is drawn by this component's sheet where nothing forwards it, to-code's drawnAsOf, and read
    // back so where the page shows it so, from-code's drawnAsSeen: no gap; one it does not stays a difference)
    return !!o && !placedPseudo(m, o.v, settingsOf, settings);
  };
  const pointerWith = (el, field, row) => {
    if (!row || !/^with(\.|$)/.test(field)) return false;
    const lib = field === 'with' ? row.library : { [field.slice(5)]: row.library };
    if (!lib || typeof lib !== 'object' || !Object.keys(lib).length) return false;
    // (a value the instance holds at rest too, or another state adds it with, is no pointer state's: a rest the reading
    // lost stays a difference; per prop. One another state sets is roundTrip's `pointer` to tell, per combination)
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const rest = ((contract.anatomy || {})[el] || {}).with || {};
    const elsewhere = (k, v) => same(rest[k], v) || vs.some((x) => !pointerWords(contract, x.when) && (((x.add || {})[el] || {}).with || {})[k] !== undefined && same(((x.add || {})[el] || {}).with[k], v));
    // (only where the markup draws no copy of it for that state, to-code's pointerWithOf: one it does is read there)
    const byMine = atRest(row) && ![...copied.keys()].some((id) => el === id || el.startsWith(`${id}/`)) && Object.entries(lib).every(([k, v]) => !elsewhere(k, v))
      && (words.get(`${el}.with`) || []).some((w) => w && typeof w === 'object' && Object.entries(lib).every(([k, v]) => same(w[k], v)));
    // (an instance's own pointer state: code places it at its rest, so the reading draws those props at their default or
    // leaves them out; anything else it draws there is a difference)
    const m = mainOf && (all[el] || {}).kind === 'instance' && mainOf(all[el].component, all[el].key);
    const drawnRest = (k, v) => { const q = placedProp(m, k); return v == null || (!!q && restWord(q) !== undefined && isRest(q, v)); };
    const drawn = field === 'with' ? row.drawn : row.drawn == null ? null : { [field.slice(5)]: row.drawn };
    const ownAtRest = drawn == null || (typeof drawn === 'object' && Object.entries(drawn).every(([k, v]) => k in lib && drawnRest(k, v)));
    // (its own pointer state is the browser's where this one is at one of its own: the reader forces it there, from-code
    // forwardedAt, and reads it back; left to code only where another of this one's props gives it)
    return byMine || (ownAtRest && Object.entries(lib).every(([k, v]) => ownPointer(el, k, v)) && rowWhens(row).some((w) => !pointerWords(contract, w)));
  };
  const copied = pointerWithOf(contract, settings, mainOf || undefined);
  // (none where the row says none: no-guess audit row 88)
  const rowWhens = (row) => (Array.isArray(row.whens) ? row.whens : []);
  // modes a pointer state's variant sets on that layer at the design's value, or drops by adding the layer again, at every
  // combination the row was found in (roundTrip's `pointer`, read per combination from the variants that apply there): one
  // no pointer state sets there stays a difference, and so does one where the reading drew other modes than the rest's
  // (roundTrip's `rest`): code holds modes as attributes, so at a pointer combination it is entitled to the rest's alone
  // (only where the sheet cannot set them: modes it re-declares under the state, or states as the part's own custom
  // property where the token build declares nothing under their key, to-code's pointerModesOf, are read there, so a row
  // there is a difference)
  const setByState = pointerModesOf(contract, settings);
  const pointerModes = (el, field, row) => {
    if (!atRest(row) || !/^modes(\.|$)/.test(field) || setByState.has(el)) return false;
    const at = (x) => { const m = (x.set || {})[`${el}.modes`] !== undefined ? x.set[`${el}.modes`] : (x.add || {})[el] ? x.add[el].modes || null : undefined; return field === 'modes' || m === undefined ? m : m == null ? null : m[field.slice(6)] ?? null; };
    const key = (v) => JSON.stringify(v, (_, w) => (w && typeof w === 'object' && !Array.isArray(w) ? Object.fromEntries(Object.entries(w).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : w));
    return vs.some((x) => pointerWords(contract, x.when) && at(x) !== undefined && key(at(x)) === key(row.library));
  };
  // a placed instance's prop its component declares and drives no layer with (unboundProps, by that component's stored
  // spec, `specOf(main)`): what the design gives it changes nothing the design draws, so code has nothing to draw it
  // with. Only a prop given otherwise than the reading has it, each one unbound; the instance's other props stay measured
  const unboundOf = (() => { const seen = new Map(); return (m) => { if (!seen.has(m)) seen.set(m, specOf ? unboundProps(specOf(m)) : new Set()); return seen.get(m); }; })();
  const unbound = (el, field, row) => {
    const e = all[el] || {}, m = !!row && specOf && mainOf && e.kind === 'instance' && mainOf(e.component, e.key);
    if (!m || !/^with(\.|$)/.test(field)) return false;
    const off = unboundOf(m), named = (k) => off.has(k);
    if (field !== 'with') return named(field.slice(5));
    const lib = row.library && typeof row.library === 'object' ? row.library : {}, drawn = row.drawn && typeof row.drawn === 'object' ? row.drawn : {};
    const moved = [...new Set([...Object.keys(lib), ...Object.keys(drawn)])].filter((k) => restKey(lib[k] ?? null) !== restKey(drawn[k] ?? null));
    return moved.length > 0 && moved.every(named);
  };
  return (at, row) => {
    const el = at.split('.')[0], field = at.slice(el.length + 1);
    if (unbound(el, field, row)) return 'unbound-prop';
    // (a name only pointer states' variants give at every combination the row was found in, the reading the rest's there.
    // Sources: Figma's `name` is "the name of the layer that appears in the layers panel" (developers.figma.com/docs/plugins/
    // api/properties/nodes-name); a selector, :hover and :focus among them, is "a boolean predicate" that tests whether an
    // element matches (w3.org/TR/selectors-4/#useraction-pseudos), and CSS-generated content "is not included in the DOM"
    // (MDN, CSS content): no pointer state rewrites the attribute the markup names a part by. Only where the sheet does
    // not state the name at that state as the part's own custom property, to-code's pointerNamesOf: one it does is read
    // there, from-code's statedName, so a row there is a difference)
    if (field === 'name' && atRest(row) && !pointerNamesOf(contract, settings).has(el)) return 'pointer-name';
    const id = ids.find((x) => (el === x || el.startsWith(`${x}/`)) && !(over.has(x) && !((el !== x && /^(exposed-)?part$/.test(String(over.get(x)))) || passed.has(field) || (field.startsWith('with.') && el === x) || (el === x && over.get(x) === 'exposed-part' && SWAPPED.test(field)))));
    // (modes, the markup's attributes, that only pointer states' variants set at every combination the row was found in:
    // roundTrip's `pointer`)
    // (a part only a pointer state draws inside a placed component is left to code only where the reading lacks it: one
    // it reads, its placed component forced to that state too (from-code forwardedAt), differs as any part does, and so
    // does a field of it the reading leaves out; one it never read as its own part, drawn only as its placed main's own
    // words or props there (a chip's own "Value" where the design says "2 selected" at focus), is the override the
    // markup holds no pointer state to pass: left to code)
    // (the insides of another library's instance drawn only at a pointer state, inside a placed component, where the
    // reading lacks them: never drawn, as the instance they sit in is not (to-markup draws a pointer-only part as a gap
    // line), so pointer-only-part's, as that instance's own row is; never inside-foreign, as the walk holds them)
    const pointerOnlyHost = !!id && el !== id && reasons.get(id) === 'pointer-only-part' && (!row || row.drawn == null) && !(readIds && readIds.has(el)) && !(readIds && readIds.has(id));
    return pointerWith(el, field, row) ? 'pointer-with' : pointerModes(el, field, row) ? 'pointer-modes' : unwritten(at, row) || (ownLook(el, field, row) ? 'placed-own-look' : pointerOnlyHost && inForeign(el) ? 'pointer-only-part' : inForeign(el) && (!row || row.drawn == null) ? 'inside-foreign'
      : foreignOwn(el, field, row) ? 'foreign-own' : id ? (reasons.get(id) === 'pointer-only-part' ? ((row && row.drawn != null && !(mainOf && passed.has(field) && asOwn(el, field, row))) || (readIds && readIds.has(el)) ? null : reasons.get(id))
        // (an override the markup cannot pass is left to code only where the reading drew the placed main's own there)
        // (a swap into an exposed instance, its key, modes and look: held to the swapped-in component's own, swappedIn)
        : (over.get(id) === 'exposed-part' && el === id && SWAPPED.test(field) ? swappedIn(el, field, row) : asOwn(el, field, row)) ? reasons.get(id) : null) : null);
  };
}
/* What the toolkit's own markup leaves to code (gapOf), as yes or no. */
export function leftToCode(...args) { const g = gapOf(...args); return (at, row) => !!g(at, row); }
// (each row left to code carries the gap that excuses it)
const splitLeft = (rows, gap) => { const out = { rows: [], left: [] }; for (const r of rows) { const g = gap(r.at, r); if (g) out.left.push({ ...r, gap: g }); else out.rows.push(r); } return out; };
/* The three classes of a field a reading takes from the design (REFERENCE.md, eval.mjs, "Strictly the same counts only
   guesses"; the maintainer's ruling, 2026-11-29). An input is a harness parameter given the renderer and the reader
   alike: a field that only echoes it is not scored. A complement is a field the code provably cannot carry, admitted only
   with a witness, a test in test-eval.mjs (keyed `<rule> <field>`) drawing two contracts differing only in that field
   through site.mjs selfDrawn to identical markup, sheet (its comments aside) and mapping; an entry whose witness is missing or fails fails
   the suite, and it applies only on the legs (`legs`) that renderer draws. Each entry names a part's field (`anatomy.<id>.
   <field>`, or a variant layer's `variants.<n>.set|add.<id>.<field>`, the id an exact key of the reading's contract);
   `root`, that the part is the root (no parent); `holds`, what the part must satisfy in every variant that adds it or
   sets it, in the reading (`contract`), given the part's form and { contract, id, design: what the page was drawn from
   (the official contract, or a list: on the second leg the first reading as Figma and the official contract) }. Every other field is a
   guess, and only guesses hold a component out of strictly the same. These lists change only through review. */
// (whether the library of the design a page was drawn from rules that a root laid out at a drawn number takes its
// container's width: the official contract's settings, the last of a second leg's designs)
const fluidRoots = (design) => { const d = Array.isArray(design) ? design[design.length - 1] : design; return !!d && typeof d === 'object' && settingFor(d, 'rootWidth') === 'fill'; };
export const INPUTS = [
  // the canvas a fill root is placed in: the harness's own width, given the page and the reading (from-code roomTaken);
  // the root's width taken from that room is still a guess, since the renderer is not given that number (but for a
  // root laid out at a drawn number under a library that rules such roots fill their container: COMPLEMENT)
  { rule: 'design-room', field: 'canvas.width', root: true },
  // the words a text inside a placed instance draws, passed down by a code prop no design prop joins (from-code
  // placedEcho): the story's own words, given the renderer and the reader alike; the design fixes them on the instance
  { rule: 'placed-words-echo', field: 'content' },
];
export const COMPLEMENT = [
  // the width of a root laid out in auto layout at a drawn number (from-code roomTaken), where its library rules that such
  // a root takes its container's width (audit-settings components.rootWidth "fill", for the library or by component
  // name, read from the design the page was drawn from): to-code writes it `inline-size: 100%` whatever its number, so a holder's stretch is obeyed, and reads
  // it in a room that wide: two roots differing only in that number draw one page. Only a root every form of which lays
  // out at a number or hugs; one with no layout is written at its own length (rootSaysWidth), as is one under a library
  // that rules nothing (S2 NG-b: the number, the design's), and a fill's width is its canvas's
  { rule: 'design-room', field: 'width', root: true, legs: ['self', 'second'], holds: (e, { design }) => fluidRoots(design) && !!(e.layout && e.layout.direction) && (typeof e.width === 'number' || e.width === 'hug') },
  // the self leg names a rectangle by its structure (from-code drawnShape) and takes the name back where the design
  // draws a vector with no path, and names it a line where the design draws Figma's LINE (asShape): a graphic left with
  // no shape, a line or the rectangle the code itself named (in a form the design took nothing at: the rule borrows no
  // rectangle, design-kind does), no path and no glyph, one box to CSS either way
  { rule: 'design-shape', field: 'shape', legs: ['self', 'second'], holds: (e) => e.kind === 'graphic' && (!e.shape || e.shape === 'line' || e.shape === 'rectangle') && !e.paths && !e.icon },
  // spacing between paragraphs on a text whose words are one paragraph (rules.mjs oneParagraph), taken from the design
  // (from-code one-paragraph-spacing): it draws nothing in the self page (no CSS spaces one element's lines; p + p needs a
  // second paragraph); on the browser leg a guess, as every complement there (REFERENCE, "Strictly the same")
  ...PARAGRAPH_SPACING.map((field) => ({ rule: 'one-paragraph-spacing', field, legs: ['self', 'second'], holds: oneParagraph })),
  // which child paints on top (firstOnTop) taken from the design (from-code stackLikeDesign): the reading takes it only
  // at a combination that draws the box one child or none, keeping the code's own wherever two or more are drawn
  // (to-code says it there by z-index, restacked, 2026-12-10); one child has nothing to stack against and no order to
  // say it by, so the page is drawn alike either way (css.mjs names the field in a comment, no declaration). Only the
  // stacking alone, never a layout taken whole (from-code stackPaths says which), and never a placed instance's, whose
  // children its own component's sheet stacks
  { rule: 'stack-like-design', field: 'layout.firstOnTop', legs: ['self', 'second'], holds: (e) => e.kind !== 'instance' },
];
// (the part a path names, by the contract's exact keys: its id, and the part as it stands in the base anatomy, in every
// variant's additions, and with every variant's set of its fields over each of those; null where no key is the id)
function partAt(c, at, field) {
  // (a variant's addition or set of the field is the same part's: `variants.<n>.add.<id>.<field>`, `variants.<n>.set.<id>.<field>`)
  at = at.replace(/^variants\.\d+\.(add|set)\./, 'anatomy.');
  const pre = 'anatomy.', post = `.${field}`;
  if (!c || !at.startsWith(pre) || !at.endsWith(post)) return null;
  const id = at.slice(pre.length, -post.length), adds = (c.variants || []).map((v) => (v.add || {})[id]).filter(Boolean);
  const base = [(c.anatomy || {})[id], ...adds].filter(Boolean);
  if (!base.length) return null;
  const forms = [...base];
  for (const v of c.variants || []) {
    const mine = Object.entries(v.set || {}).filter(([k]) => k.startsWith(`${id}.`));
    if (!mine.length) continue;
    for (const b of base) { const e = { ...b }; for (const [k, x] of mine) { const rest = k.slice(id.length + 1), top = rest.split('.')[0]; e[top] = rest === top ? x : (e[top] ?? true); } forms.push(e); }
  }
  return { id, root: (c.anatomy || {})[id] ? (c.anatomy[id].parent == null) : false, forms };
}
const fits = (e, rule, at, contract, leg, ctx = {}) => {
  if (e.rule !== rule || (e.legs && !e.legs.includes(leg))) return false;
  const p = partAt(contract, at, e.field);
  return !!p && (!e.root || p.root) && (!e.holds || p.forms.every((f) => e.holds(f, { ...ctx, contract, id: p.id })));
};
/* A taken field's class: 'input', 'complement' or 'guess', on `leg` (none: every leg), by the reading's own `contract`
   (none: no entry applies) and `ctx` ({ design }, what an entry's holds is given beside it). Tested by
   test-eval.mjs. */
export function assistClass(rule, at, contract = null, leg = null, ctx = {}) {
  if (INPUTS.some((e) => fits(e, rule, at, contract, leg, ctx))) return 'input';
  if (COMPLEMENT.some((e) => fits(e, rule, at, contract, leg, ctx))) return 'complement';
  return 'guess';
}
/* A reading's tags split by class: { assisted: the guesses, complement, input }, each { rule: [path] }. */
export function classified(assisted, contract = null, leg = null, ctx = {}) {
  const out = { assisted: {}, complement: {}, input: {} };
  for (const [rule, l] of Object.entries(assisted || {})) for (const at of l) { const k = assistClass(rule, at, contract, leg, ctx), o = out[k === 'guess' ? 'assisted' : k]; (o[rule] = o[rule] || []).push(at); }
  return out;
}
/* A reading's tags of what it took from the design (from-code's `assisted`), by class: { assisted (the guesses),
   complement, input } where it carries them, else { untagged }, a reading taken before the tags, never known strictly.
   `design` what the page was drawn from (the official contract; on the second leg the first reading as Figma, with
   the official one). */
const tagsOf = (r, leg, design = null) => (r && r.assisted && typeof r.assisted === 'object' ? { ...classified(r.assisted, r.contract, leg, { design }), ...(Array.isArray(r.declared) && r.declared.length && { declared: r.declared }) } : { untagged: true });
/* The readings whose name or keys the code declares (from-code's `declared`, its modules' labels), said apart from the
   assisted: identity the code states, never measured. Tested by test-eval.mjs. */
/* The readings the generated code left something unwritten in, as no source states it (`unsaid`, to-markup unsaidOf),
   by kind: said beside the strict count they keep components out of. Tested by test-eval.mjs. */
export const unsaidNote = (m) => {
  const by = {}; let n = 0;
  for (const [, x] of m) if (x.unsaid && x.unsaid.length) { n++; for (const u of x.unsaid) by[u.kind] = (by[u.kind] || 0) + 1; }
  // (and the names the generated type requires from the caller, to-markup requiredIn: never unsaid, said apart so they stay
  // visible; 2026-12-17, delegated by the person, agreed between the round-trip session and a project's session)
  const req = m.filter(([, x]) => x.required && x.required.length), r = req.reduce((k, [, x]) => k + x.required.length, 0);
  return `${n ? `; ${n} with something no source states, left unwritten (${Object.entries(by).sort((p, q) => q[1] - p[1] || (p[0] < q[0] ? -1 : 1)).map(([k, v]) => `${k} ${v}`).join(', ')})` : ''}${r ? `; ${r} name${r === 1 ? '' : 's'} required from the caller (${req.length} component${req.length === 1 ? '' : 's'})` : ''}`;
};
/* Each reading short of strictly the same, by name, and why: its rows, rows left to code, fields guessed from the design
   and the kinds left unwritten (strictCount's parts), as [[name, reading]] gives them; one not tagged is not known
   strictly, so none. Said under the strict count (report) and kept on the round's line (roundLines), so a later read
   names it without reading again. Tested by test-eval.mjs. */
export const notStrictOf = (m) => m.filter(([, x]) => x.rows && !x.untagged && !isStrict(x)).map(([name, x]) => ({ name, rows: x.rows.length, left: (x.left || []).length, assisted: assistedFields(x), unsaid: (x.unsaid || []).map((u) => u.kind), ...(heldOf(x).length && { held: heldOf(x) }) }));
/* Why one of notStrictOf's entries is short of strictly: report's `not strict:` line and measure.mjs's falls say it so. */
export const notStrictWhy = (e) => { const k = {}; for (const u of e.unsaid || []) k[u] = (k[u] || 0) + 1;
  return `rows ${e.rows} · left ${e.left} · assisted ${e.assisted} · unsaid ${Object.entries(k).sort((p, q) => q[1] - p[1] || byCodePoint(p[0], q[0])).map(([u, v]) => `${u} ${v}`).join(', ') || 'none'}${e.held ? ` · ${e.held.join(', ')}` : ''}`; };
// (and what else holds it out, compared() and isSame's own tests, so no line reads all zeros: round 1 review, 2026-12-19)
const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
const heldOf = (x) => [x.stale && `stale: ${x.stale}`, x.predicted && `predicted ${x.predicted}`, x.cut && `cut ${x.cut}`, x.combinations === 0 && 'no combination compared',
  x.lacks && `lacks ${x.lacks}`, x.notCompared && x.notCompared.length && `${plural(x.notCompared.length, 'field')} not compared`,
  x.skippedCombinations && `${plural(x.skippedCombinations, 'combination')} skipped`, !x.assisted && 'not tagged'].filter(Boolean);
export const identifiedNote = (m) => { const k = m.filter(([, x]) => x.declared && x.declared.length).length; return k ? `; ${k} identified by the code's own label` : ''; };

/* The measuring rule's versions, recorded on every line of the rounds ledger (roundLines), so a trend never compares two
   numbers measured by different rules: { version: hash of definitionSource }. What it hashes, by source text: the inputs
   and the complement, the guess rule (partAt, fits, assistClass, classified, tagsOf), what is left to code (GAPS, gapOf,
   leftToCode, splitLeft, the foreign and library tiers), the verdicts (isSame, isStrict and the tiers) and the stale
   rules (measure and figmaStale, which hold them, and drawnMoved). Not what those call: a helper gapOf calls can move a count with
   no new version, so a reviewer reads a fix to one. test-eval.mjs holds today's hash to the highest version's and every
   version's hash distinct, so a change adds a version in the same commit. */
export const DEFINITIONS = { 1: '8376b2fc9de633e5ae3996986c83a836e35f1bfa', 2: '5ef91dc2eb1bc279e894b9571cc0d1c0022a9c92', 3: 'acada13249489b8d90da85d4ec7529fb61a2148e', 4: '811bc5f7de3fca5005c005d780f022478a83899e', 5: '8c26c6ae9aa0fdd439dd48ec603efbc4bcb64350', 6: 'bc39d369db26bbc6c4b974cd1126eb6466fb0216', 7: '57fb84aaf114891e25be1e09cf3a82e82b9cd923', 8: 'fe1715f9bfcdf996032e29edddea36de0067102a', 9: '7037995f403378f7e5c94f4941ccaa8f6aa88e44', 10: 'a3d5c9d30ee2b317d5164b475f957f44ec1bd57c', 11: 'c11aad22214f9d468d32f8fe09770587708adf0b', 12: '04daef029b6c92025a4192ad72d099c58ec504e9', 13: 'b35d27cf8d822f44a0fad96d66b51f6b0064e000', 14: 'd9e3aebf50c80b23e14acb6a29bd81042086b95f', 15: '2dc94b3906e5d42f992ab58a0335c8c4379ceb5c', 16: 'a9bc4bcd45aad9de1981779b79412c130a766234', 17: '72d02d61b603fad5cf757929a4abca1fd411e8b8', 18: 'dcfbed8830e47d741a260e82d6672e96dc21e0b7', 19: '54690b65246d0a8aa4a74894738d75fa1a73cf94', 20: '192345092e5c5060e150d2055050a07ae6bc084f', 21: 'b3e968c37895a20022bcf17c9bee6d65afa7fad7', 22: 'af449e34e68f261588f5265b860213ca6e64b331', 23: 'ab243eba7c215ccf505620a8696826c4e7c8130b', 24: 'ff040ca08ee6651fd343b4888d0fd6518c080c27', 25: '34bd21d83000fad9ae92ac7e2b7e65d032905148', 26: 'd5e2022e30eb041a379562890ecf21ecd0375db2', 27: '2bf73577499e6b672f771817939d177c7d5d3782', 28: '16ef80fac23c3653775907fd6dba2a31312cc6f1', 29: 'ac9f101aed67d7f5cf6fa7f15cf956248ba5a413', 30: 'f9a86f0dbd8b8e68f19d04ff35ac6cb3151375ae', 31: '2c6a1eba591581be4713d33024981669dacb5faf', 32: 'bbc6678ad55f027b6c982d62ce7ca137ed17a705', 33: 'f0920494b790b676feeecfd784d706d4f5dd6b00', 34: 'b3b1ace418fb1ae576bd69296763a0accd47fff5', 35: '53e93df6eb4c5d1b19759e49c400c6a79805b8a0', 36: '3c6bf085bac431546d23a6d8e21a1fcc0266d87a', 37: '8783d224785ce060002959173e632639fe21ec23', 38: '0a60af36d9e79007242eec2c2a2cc0f093bd7c85', 39: 'a32ac81264c6d838ec223234cbc6c0727bad1b79', 40: '73dd16c9dcdc8ad146a17f7d1845a486edc01690', 41: '2ae0e0ac23e07b06e239acaf11c0eeb4793cc61b', 42: '33dc7d98b1a362466d68a56af5024a9937bd20dc', 43: 'fd4c595b66795db961733726bc66e8b771b468e0', 44: '2f6cbe641326e21eb083bce2f65e64ed87d89a02', 45: '342d8d64bb316606979bc0eae60d3209761b0432', 46: 'd3016573035e7a7547251a219fb5ecd644080522', 47: 'cb57b290546e15206475c92687df49d9905c3005', 50: '665ffda479d5113d8f59f00d9b91a707f449259f', 51: '1cb337dbaec73e43534ca72e0567a9ce5c6a1630', 52: '65a801341d3672deb9173db266643e4562bf7a29', 53: 'ae81f8a4880c21c9b7aa61cc72e272125c2dabcb', 54: '4f499d8652a63434dd4c0b1a83a8ad1452cfb16b', 55: 'a55da2f3f1c6254e1d0b244692e2770355720363', 56: 'c684a24f9aab71e38e7ef646ea1526b3c3af9bc2', 57: '56c4faba30784748c6487ba1122e98bc4768ee81', 58: 'd0b323c43f486f89cb671ddab55bb0118ce34279', 59: 'f3ff077079175b9ee26b959f0f14f5a69bd4020f', 60: '13c82be8f8dea16f75bf5c402b7c6ece1da1057d', 61: '7ab7ca959ac6b401cafe26338e497f7d97243d6c', 62: 'a37e37cd41338e2236d1efac41d17224d63bef03', 63: '14095c855ba559844551642594aac03b7af2ffe6', 64: '5be26cc58cde538c3d00896eff526a05961ec913', 65: 'b0e86a0c8e3bd1e5e2f4ace3b3ff5e64fb42ab84', 66: '0d008b9b58a8e1dc2004f0c4352c0a2b31c1f89b', 67: '5986de102fca59974db379b6b8f33110cccab3c9', 68: '3cb56a637042120e07ec66f3277a9a9335f76e46' };
export const DEFINITION_VERSION = Math.max(...Object.keys(DEFINITIONS).map(Number));
export const definitionSource = () => JSON.stringify({ INPUTS, COMPLEMENT: COMPLEMENT.map((e) => ({ ...e, ...(e.holds && { holds: String(e.holds) }) })), GAPS, tiers: [[...FOREIGN], [...LIBRARY], NAMED_GAPS],
  code: [partAt, fits, assistClass, classified, tagsOf, gapOf, leftToCode, splitLeft, compared, isSame, isStrict, isSameApartFromForeign, isSameApartFromLibrary, isSameApartFromSkipped, isSameApartFromGaps, rowKinds, measure, figmaStale, drawnMoved, drawingMoved, routeMoved, unanswered, storedGap, figmaGap, ownedRows].map(String), stored: STORED_SOURCE });

/* The components whose stored contract.json is missing, or not what derive.cjs makes of their spec today (check-specs' own test),
   of `only` (folder names) when given: derive runs on those alone, not the whole store. */
/* The command that rewrites a stale store: under the projects root this run read (TOOLKIT_PROJECTS_ROOT), since what
   derive writes depends on the project it resolves, and one rewritten without it stays stale to this run (2026-11-27). */
export const rewriteHint = (dir, root = process.env.TOOLKIT_PROJECTS_ROOT) =>
  `${root ? `TOOLKIT_PROJECTS_ROOT=${root} ` : ''}node tools/component-contract/write.cjs ${dir}`;

/* `only` and every component those place, transitively: a reading draws them too, so a stale one nested in a component asked
   for moves its rows as its own would (2026-12-19: a front read 0 rows on a store whose nested contracts were stale, 10
   once rewritten, report f6851cc3). */
const withPlaced = (dir, only) => {
  const pairs = fs.readdirSync(dir).flatMap((f) => { try { return [[f, JSON.parse(fs.readFileSync(path.join(dir, f, 'contract.json'), 'utf8'))]]; } catch { return []; } });
  return [...new Set([...only, ...closureOf(contractLibrary(pairs), only)])];
};

export function staleContracts(dir, only = null) {
  if (!dir || !fs.existsSync(dir)) return [];
  const { checkSpecs } = req('../snapshot/check-specs.cjs');
  if (only) only = withPlaced(dir, only);
  return (checkSpecs(dir, { only, contracts: true }).bad || []).filter((b) => /contract\.json is not what the spec derives|no contract\.json beside the spec|no contract can be derived/.test(b)).map((b) => b.split(':')[0].trim());
}

/* A project's built tokens (its paths.styles, the DTCG files beside the snapshot) against what the token build writes
   from its snapshot today (tools/tokens/build.mjs --check, its own function): null current, or no repo to build in;
   else { refuse, said }, refuse when they are out of date (with the rebuild) or the build refuses (a collision, no
   snapshot: its own line, since a rebuild would refuse again), not when it cannot run here (no paths.styles, no
   style-dictionary, a build that throws), which is said. The code is read with yesterday's _tokens.scss otherwise: a
   re-snapshot moved a border colour, and four components reported border rows the code did not have (2026-11-28). */
export async function staleTokens(repo) {
  if (!repo) return null;
  const { tokenBuild, rebuildCommand } = await import('../tokens/build.mjs');
  let r;
  try { r = await tokenBuild(repo, { check: true, quiet: true }); } catch (e) { return { refuse: false, said: `the project's tokens were not checked against its snapshot (the build could not run: ${String(e && e.message || e).split('\n')[0]})` }; }
  if (r.code === 0) return null;
  const why = r.err.filter((l) => !/ out of date — run /.test(l)).map((l) => l.trim());
  if (r.refused) return { refuse: true, said: `the project's snapshot builds no tokens (${why.join('; ')}): fix it in Figma and take the snapshot again` };
  if (r.code !== 1) return { refuse: false, said: `the project's tokens were not checked against its snapshot (${why.join('; ')})` };
  return { refuse: true, said: `the project's built tokens are not what its snapshot builds now (${why.slice(0, 2).join('; ')}${why.length > 2 ? '; …' : ''}): run ${rebuildCommand(repo)}` };
}

/* Every leg for one project: { home, legs: { browser, self, figma } }, each leg { <component>: { rows, combinations, cut? } | { skipped } }.
   `now` is what a reading is read from today ({ inputs: selfInputs, reader: readerCode, chrome: installedChrome, browserReader:
   from-code's whole readerCode }); a
   field left out is not checked. */
// The names a run was given that the library lacks: one a panel lists is said (a panel shrinks out loud), one typed
// refuses the run. Pure, for its test.
export function unknownNames(names, folders, panel = [], held = []) {
  const have = new Set(folders), missing = names.filter((x) => !have.has(x));
  return { said: missing.filter((c) => panel.includes(c) || held.includes(c)).map((c) => `${panel.includes(c) ? 'panel' : 'held-out'}: ${c} is not in the library now`), refused: missing.filter((c) => !panel.includes(c) && !held.includes(c)) };
}
/* The components a --panel run reads: the names typed beside it alone, where any are (the panel narrowed to them:
   2026-12-10, --self --panel with two names read all thirty), else the panel and then the held-out set, each once. */
export const panelNames = (named, panel, held = []) => (named.length ? [...named] : [...new Set([...panel, ...(held || [])])]);
/* What a report or an accept measures: the panel's names where one is given, else the whole library less its held-out
   set (never accepted, so never gated on), [] (every component) where there is none. */
export const reportScope = (panelNames, folders, held = []) => (panelNames ? panelNames : held.length ? folders.filter((c) => !held.includes(c)) : []);

/* The snapshot walk's VERSION, the reader of every Figma reading; undefined with no walk. */
const walkVersion = () => { try { return (fs.readFileSync(path.join(HERE, '..', '..', 'plugins', 'design-system-snapshot', 'code.js'), 'utf8').match(/const VERSION = '([^']+)'/) || [])[1]; } catch { return undefined; } };
/* A library snapshot walked before a release that began recording something the plugin records now: the store's own
   arrival steps (store.cjs ARRIVALS, the releases alignReleases takes a first arrival out at) name them, so an older
   walk's absence is read as drawn wrong (a stroke's place, a set's auto layout) and the Figma leg is no measure until
   the snapshot is retaken (report b78c61e7). store.cjs does not say which key each release added in code, only in its
   comment, so the rule is any arrival release in (the oldest stored walk, today's plugin]. Why, or null. Null too where
   today's plugin is unknown (no walk code to compare with: nothing to judge, and the figma inputs say they could not
   be checked) and where the store records no walk at all (nothing recorded to be behind). */
export const libraryBehind = (tokens, plugin) => {
  const { ARRIVALS } = req('../snapshot/store.cjs'), { oldestRelease, versionLess } = req('../snapshot/spec.cjs');
  const was = plugin && oldestRelease(tokens);
  if (!was) return null;
  const since = ARRIVALS.filter((v) => versionLess(was, v) && !versionLess(plugin, v)).sort((a, b) => (versionLess(a, b) ? -1 : 1));
  return since.length ? `library walked by ${was}, plugin is ${plugin} (it records what ${since.join(', ')} began recording): retake the snapshot before comparing the Figma leg` : null;
};
/* What a run says of a library walked behind today's plugin (libraryBehind), read from its stored tokens file: a draw
   (`drawing`) is refused, its Figma leg being no measure until the snapshot is retaken; anything else is warned.
   { refuse, said }, or null where the library is not behind or has no stored tokens. */
export const behindRefusal = (tokensFile, plugin, drawing) => {
  let said = null;
  try { said = libraryBehind(JSON.parse(fs.readFileSync(tokensFile, 'utf8')), plugin); } catch { return null; }
  return said ? { refuse: !!drawing, said } : null;
};
/* A Figma reading drawn from another stored figma.json, walk or drawing code than today's (figmaInputs) is stale: why,
   or null. */
// (a drawing whose lookup in the library file went unanswered drew with only what the snapshot keys: stale whatever moved)
const unanswered = (was) => (was && was.lookup ? `its lookup in the library file went unanswered (${was.lookup})` : null);
// (under a push, `pin`: the toolkit's walk and drawing code moved since are the pin's to say (pin(why), null), never stale)
const TOOLKIT_DRAWN = ['walk', 'code'];
/* A reading drawn on another route than today's (drawRoute): stale, never compared as the same, whatever else held. One
   drawn before the route was recorded was drawn through the bridge, the one route there was. */
const ROUTE_SAID = { cloud: "Figma's cloud", bridge: 'the Desktop Bridge' };
export const routeMoved = (was, today) => (today && today.route && ((was && was.route) || 'bridge') !== today.route ? `drawn through ${ROUTE_SAID[(was && was.route) || 'bridge']}, today's route ${ROUTE_SAID[today.route]}` : null);
const drawnMoved = (was, today, pin = null) => {
  if (unanswered(was)) return unanswered(was);
  if (!today) return null;
  if (!was) return 'taken before its spec, walk and code were recorded';
  if (routeMoved(was, today)) return routeMoved(was, today);
  // (what it was drawn before was recorded is said so, never as a change, beside what did change)
  const unrecorded = (k) => was[k] === undefined && today[k] !== undefined;
  const before = [['store', 'the stored snapshot was'], ['settings', 'the drawing settings were']].filter(([k]) => unrecorded(k)).map(([, w]) => `taken before ${w} recorded`);
  const all = [['spec', 'its stored figma.json'], ['store', 'the stored snapshot'], ['walk', 'the walk'], ['code', 'the drawing\'s code'], ['settings', 'the project\'s drawing settings']].filter(([k]) => !unrecorded(k) && was[k] !== today[k]);
  const changed = all.filter(([k]) => !pin || !TOOLKIT_DRAWN.includes(k)).map(([, w]) => w), toolkit = pin ? all.filter(([k]) => TOOLKIT_DRAWN.includes(k)).map(([, w]) => w) : [];
  const said = [...before, ...(changed.length ? [`${changed.join(', ')} changed since`] : [])];
  // (the toolkit's code moved with the contracts it places, or with them not recorded: what moved is not known to be the toolkit's alone)
  if (!said.length && toolkit.length && was.contracts !== today.contracts) return `${toolkit.join(', ')} changed since, ${was.contracts === undefined ? 'taken before the contracts it places were recorded' : 'with the contracts it places'}`;
  return said.length ? said.join('; ') : toolkit.length ? pin(`${toolkit.join(', ')} changed since`) : null;
};
/* A Figma reading that kept its walked drawing is measured again at each report against the store as it stands, so it
   is stale only when the drawing itself would be another (figmaInputs `drawing`: its contract, the drawing's code, what
   the store gives it, the draw settings) or the walk that read it moved: why, or null. A change to the compare, derive,
   geometry or the rest of the store is measured, never stale. */
const drawingMoved = (was, today, pin = null) => {
  if (unanswered(was)) return unanswered(was);
  if (!today) return null;
  if (was && was.drawing === undefined && was.drawingUnchecked) return `what it drew could not be computed when it was drawn (${was.drawingUnchecked})`;
  if (!was || was.drawing === undefined) return 'taken before its drawing was recorded';
  if (routeMoved(was, today)) return routeMoved(was, today);
  if (today.drawing === undefined) return `what it would draw today could not be computed (${today.drawingUnchecked || 'not said'})`;
  const changed = [['drawing', 'what it would draw'], ['walk', 'the walk']].filter(([k]) => was[k] !== today[k]).map(([, w]) => w);
  if (!changed.length) return null;
  // (under a push, `pin`: the walk is the toolkit's, and what it would draw is too where the drawing's code moved and the
  // project's own inputs it was drawn from (its spec, the store, the settings) did not; else it is the project's, stale)
  const mine = was.drawing !== today.drawing && (was.code === today.code || ['spec', 'store', 'settings', 'contracts'].some((k) => was[k] !== today[k]));
  return pin && !mine ? pin(`${changed.join(', ')} changed since`) : `${changed.join(', ')} changed since`;
};

/* Why a Figma reading is stale against today's inputs, or null: the one rule measure reads every Figma reading by and
   status.mjs --meets holds a ledger's sets to (figmaStaleToday). `t` its taken.json entry, `back` its
   <folder>.roundtrip.json, `now` today's (figmaNow: libraryBehind, libraryBehindAt, figma), `pin` a push's (measure's
   `pinned`), else null. A library walked behind today's plugin makes it no measure; under a push, one whose own drawing's
   walk (drawnFrom.walk) the library was not behind is the toolkit's to have moved: pinned, said, read on as before. One
   that kept its walked drawing (`back.walked`) is stale by what it would draw and the walk alone (drawingMoved); one that
   did not, by all its inputs (drawnMoved), and by the geometry it was not compared on. */
export function figmaStale(t, folder, contract, back, now = {}, pin = null) {
  const at = t && t.drawnFrom && t.drawnFrom.walk;
  const behind = !t || !now.libraryBehind ? null : pin && at && now.libraryBehindAt && !now.libraryBehindAt(at) ? pin(now.libraryBehind) : now.libraryBehind;
  const why = !t ? 'taken before readings were fingerprinted' : behind ? behind : t.failed ? `its last read failed (${t.failed}): this one is older` : t.kept ? 'kept from an earlier drawing (this run did not draw it)' : t.hash !== hashOf(contract) ? 'its contract changed since' : (back.walked ? drawingMoved : drawnMoved)(t.drawnFrom, now.figma && now.figma[folder], pin);
  return (back.walked ? why : [!back.geometry && 'taken before geometry was compared, draw again', why].filter(Boolean).join('; ')) || null;
}

/* A contract with the values a reading from code did not render (`skipped`, { prop: [values] }: from-code joinsOf) added to
   the combinations it does not draw, so the round trip leaves them out as it leaves out the library's own invalid ones.
   Tested by test-eval.mjs. */
export const skippedAsInvalid = (contract, skipped) => (!skipped || !Object.keys(skipped).length ? contract
  : { ...contract, invalid: [...(contract.invalid || []), ...Object.entries(skipped).flatMap(([k, vs]) => vs.map((v) => ({ [k]: v })))] });

/* A row for each design value a reading from code was not driven to (from-code joinsOf `unoffered`, { prop: [{ value,
   cause }] }): the design draws it and the code was never shown at it, so it is a difference, carrying why it was not
   (an axis held is not the code lacking it). Tested by test-eval.mjs. */
export const unofferedRows = (contract, unoffered) => Object.entries(unoffered || {}).flatMap(([k, vs]) => vs.map(({ value, cause }) => ({ at: `props.${k}`, library: value, drawn: null, unoffered: true, cause })));
// (a reading from before each value carried its cause holds bare values: stale, read again, never given a cause here)
const causeless = (unoffered) => Object.values(unoffered || {}).some((vs) => vs.some((v) => !v || typeof v !== 'object' || !v.cause));

/* `pinned` (a push's: eval.mjs --check --pinned): a reading is held to the toolkit commit it was read on, so the
   toolkit's code moving since (the reader, the drawing code, the walk) leaves it current, said `pinned` with that commit
   and what moved, and only the project's own inputs moving (its contract, its own key, selfKeys `own`, its spec, store,
   settings, build and Chrome) stale it. Run by hand, unpinned, such a reading stays stale: the headline says what
   today's toolkit makes of it. */
export function measure(where, only = [], now = {}, { legs: asked = null, older = false, pinned = false } = {}) {
  const home = where.projectDir;
  const readings = path.join(home, 'parity', 'from-code');
  const drawn = path.join(home, 'round-trip');
  const read = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  const legs = { browser: {}, self: {}, second: {}, figma: {} };
  const taken = readTaken(home);
  // a reading of another contract than today's, or one kept when its drawing went unanswered, is stale: measured, said apart
  // (a self or second reading when today's inputs could not be computed is stale with why, never taken as current; one
  // whose last read failed is stale with what it said, the file being an older reading's)
  const unchecked = (leg) => ((leg === 'self' || leg === 'second') && now.selfUnchecked ? `its inputs could not be checked today (${now.selfUnchecked})` : null);
  // (under a push, what the toolkit moved since a reading was read on it: { leg: { folder: why } }, said, never stale.
  // pinOr: a self or second reading whose own key (`own`, recorded at its read) is today's is pinned, else `why` stands)
  const pins = {};
  const pin = (leg, folder) => (why) => { const t = (taken[leg] || {})[folder] || {}, was = (pins[leg] ||= {})[folder]; pins[leg][folder] = was ? `${was}; ${why}` : `pinned to ${t.toolkit ? t.toolkit.slice(0, 9) : 'a toolkit commit not recorded'}, toolkit moved: ${why}`; return null; };
  const pinOr = (leg, folder, own, why) => { const t = (taken[leg] || {})[folder]; return pinned && t && t.own && own && t.own === own ? pin(leg, folder)(why) : why; };
  const pinnedOf = (leg, folder, st) => (!st && pins[leg] && pins[leg][folder] ? { pinned: pins[leg][folder] } : {});
  const ownNow = (folder) => now.own && now.own[folder];
  // (a Figma reading's own rule is figmaStale's, which --meets reads too: one owner)
  const stale = (leg, folder, contract) => { const t = (taken[leg] || {})[folder]; return !t ? 'taken before readings were fingerprinted' : t.failed ? `its last read failed (${t.failed}): this one is older` : unchecked(leg) ? unchecked(leg) : t.kept ? 'kept from an earlier drawing (this run did not draw it)' : t.hash !== hashOf(contract) ? 'its contract changed since' : leg === 'self' ? moved(t, now.inputs && now.inputs[folder], 'self', folder, ownNow(folder)) : null; };
  const figmaStaleOf = (folder, contract, back) => figmaStale((taken.figma || {})[folder], folder, contract, back, now, pinned ? pin('figma', folder) : null);
  // a reading from code of another pinned build than today's (its tag or its stories), or of none recorded, is stale
  const builtMoved = (was) => (!now.built ? null : !was ? 'taken before its build was recorded' : was.tag !== now.built.tag ? `read from the build of ${was.tag}, ${now.built.tag} pinned now` : was.index !== now.built.index ? 'its build\'s stories changed since' : null);
  // a reading from code taken under another Chrome major, or before its Chrome was recorded, is stale
  const browserMoved = (was) => (!now.chrome ? null : !was ? 'taken before its Chrome was recorded' : was !== now.chrome ? `taken under Chrome ${was}, ${now.chrome} installed now` : null);
  // a reading from code read by other reader code than today's (from-code's `reader`, its whole import closure), or before
  // its reader was recorded, is stale: as the self leg's, the code that read it is part of what it measures
  // (under a push, other reader code is the pin's to say: the contract, build and Chrome, checked first, are the project's)
  const readerMoved = (was, folder) => (now.browserUnchecked ? `its reader could not be checked today (${now.browserUnchecked})` : !now.browserReader ? null : !was ? 'read before its reader\'s code was recorded' : was !== now.browserReader ? (pinned ? pin('browser', folder)('read by other reader code than today\'s') : 'read by other reader code than today\'s') : null);
  // a self or second reading read from other inputs than today's, or under another Chrome major, is stale too
  // (under a push, inputs moved with its own key today's are the toolkit's: pinOr)
  const moved = (t, key, leg, folder, own) => ((t.chrome && browserMoved(t.chrome)) || (!key ? null : !t.inputs ? 'taken before its inputs were recorded' : t.inputs === key ? null : pinOr(leg, folder, own, 'its inputs changed since')));
  // a self or second reading read by other reader code than today's, or whose last read failed (the file an older
  // reading's), is no measure of today's code: never counted, with why (a face check added since may refuse it)
  const olderCode = (leg, folder, own) => { const t = (taken[leg] || {})[folder]; return !t ? null : t.failed ? `its last read failed (${t.failed}): the stored reading is an older one` : !now.reader ? null : !t.reader ? 'read before its reader\'s code was recorded' : t.reader !== now.reader ? pinOr(leg, folder, own, 'read by other reader code than today\'s') : null; };
  // each component by its name, as the pipeline resolves it, for what an instance of it draws at its defaults
  const mains = req('./derive.cjs').byComponentName(contracts(where).map(({ contract }) => contract));
  // and the library the self leg's markup is drawn with (from-code selfSource), for what it draws open (gapOf), with the
  // project's own icons as the self leg's page draws them (web components: each stored SVG in place)
  const library = withProjectIcons(contractLibrary(contracts(where).map(({ folder, contract }) => [folder, contract])), where, { framework: 'web-components' });
  // the combinations a reading left unread and predicted from its layers (from-code's `unread`; one read before it was
  // kept, its self-check's words): held apart, never measured. One that does not say (a self-check that failed, or
  // none) is `unknown`: never the same, and no count
  const unreadOf = (r) => (typeof r.unread === 'number' ? r.unread : typeof r.selfCheck === 'string' ? +((r.selfCheck.match(/(\d+) of five props or more left unread/) || [])[1] || 0) : undefined);
  const predicted = (r) => ({ predicted: unreadOf(r) ?? 'unknown' });
  const selfDir = path.join(drawn, 'self', 'from-code');
  // (what the markup leaves to the code, under the library's settings, the ones the self leg writes under)
  const settingsOf = req('../snapshot/projects.cjs').librarySettingsFor(where.paths.components);
  // (and a placed component's stored spec, for the props it declares that drive no layer, the library's own defect:
  // unboundProps; by the folder the library holds it under)
  const specs = new Map(), specOfMain = (m) => { const f = m && (m.folder || (placedOf(library, m) || {}).folder); if (!f) return null; if (!specs.has(f)) specs.set(f, read(path.join(where.paths.components, f, 'figma.json'))); return specs.get(f); };
  // (the snapshot's tokens, for what a bound variable is)
  const tokens = where.paths.tokens ? read(where.paths.tokens) : null;
  const gaps = { library, specOf: specOfMain, settingsOf, tokens };
  // (what the generated code does not write, as no source states it: to-markup's unsaidIn, the generated file's own gap
  // list; counted on the self and second legs, never strict while any is left. By the contract, the library and the
  // settings the self leg draws with)
  // (a markup the generator refuses to draw at all, its refusal thrown, is one such: `refused`, never a reading counted clean)
  // (and each name its generated type requires from the caller, to-markup requiredIn: listed, never unsaid)
  // (worked out once a folder, as the self and second legs both carry it of the same contract: the generator's build is
  // most of a measure's time)
  // (the self leg's contract: each text at Auto line height at the px its served face draws it at, as its page drew it,
  // from-code's self source, line-box.mjs; the rest of the leg reads the contract as stored. Faces refused draw no page)
  const selfLines = (() => { try { return autoLines(facesOf(where)); } catch { return null; } })(), selfOf = (contract) => (selfLines ? autoLined(contract, selfLines) : contract);
  const unsaidAt = new Map(), unsaidLeg = (contract, folder) => { if (!unsaidAt.has(folder)) unsaidAt.set(folder, unsaidOnce(contract, folder)); return structuredClone(unsaidAt.get(folder)); };
  const unsaidOnce = (contract, folder) => { try { const required = requiredIn(contract, { library }); return { unsaid: unsaidIn(contract, { library, settings: settingsOf(folder) }).map(({ at, kind }) => ({ at, kind })), ...(required.length && { required }) }; } catch (e) { return { unsaid: [{ at: 'root', kind: 'refused', why: e.message }] }; } };
  // (what the Figma leg's compare reads of the store, read once and only where a reading kept its walked drawing)
  let figmaCtx = null;
  // (and a walked drawing's compare kept between reports, under all it reads: the drawing, its contract, every
  // contract (the mains) and the house's settings, the stored snapshot, the read-back settings, the compare's code, the walk and the measuring
  // rule's version; with no inputs of today's to key it by, compared every time)
  let allContracts = null;
  const comparedOnce = (folder, contract, walked, compare) => {
    const f = now.figma && now.figma[folder];
    if (!f || !f.store || !f.code) return compare();
    // (the house's settings too: a contract with none of its library's is read under them)
    allContracts ||= createHash('sha1').update(JSON.stringify([contracts(where), houseSettings()])).digest('hex');
    const key = createHash('sha1').update(JSON.stringify([createHash('sha1').update(walked).digest('hex'), hashOf(contract), allContracts, f.store, f.settings, f.code, f.walk, DEFINITION_VERSION])).digest('hex');
    const file = path.join(figmaCacheDir(home), `${folder}.json`), kept = read(file);
    if (kept && kept.key === key) return kept;
    const r = compare();
    try { fs.mkdirSync(path.dirname(file), { recursive: true }); const tmp = `${file}.${process.pid}`; fs.writeFileSync(tmp, JSON.stringify({ key, rt: { rows: r.rt.rows, combinations: r.rt.combinations, ...(r.rt.cut && { cut: r.rt.cut }), ...(r.rt.notCompared && { notCompared: r.rt.notCompared }) }, geo: r.geo })); fs.renameSync(tmp, file); } catch { /* not kept: compared again next time */ }
    return r;
  };
  // (the instances of components the library does not hold: drawn open, compared; left closed, their insides left to code)
  const foreignOf = (contract) => { if (!Object.keys(library).length) return { none: 'no library' }; const all = [contract.anatomy || {}, ...(contract.variants || []).map((v) => v.add || {})].flatMap((A) => Object.entries(A)), opened = foreignOpened(contract, library);
    const ids = new Set(all.filter(([, e]) => e && e.kind === 'instance' && !placedOf(library, e)).map(([id]) => id));
    return { open: [...ids].filter((id) => opened.has(id)).length, closed: [...ids].filter((id) => !opened.has(id)).length }; };
  // (the rows only the library's stored file holds, Figma's to give and no drawing's: the library tier, stored-state.mjs)
  // (the widths the library's own layers store each text at, read once, the first time a reading has rows to split)
  const allSpecs = () => fs.readdirSync(where.paths.components).map((f) => read(path.join(where.paths.components, f, 'figma.json'))).filter(Boolean);
  let textWidth = null;
  const widths = (t) => { textWidth ||= textWidths(allSpecs()); return textWidth(t); };
  // (and the value the library's own layers store each bound corner's variable at)
  let boundValue = null;
  const bound = (name) => { boundValue ||= boundValues(allSpecs()); return boundValue(name); };
  const storedOf = (folder, contract) => figmaGap(storedGap(read(path.join(where.paths.components, folder, 'figma.json')), contract, { textWidth: widths, boundValue: bound }));
  // (a browser reading's rows against its contract: roundTrip, with each value the code was not driven to a row)
  // (and, the browser leg alone, a raw value the project's code wrote held to the design's token by value, `tokens`, counted in
  // byValue: the self and second legs hold none so, as to-code writes var() for every token, a raw one there is a row)
  const browserRows = (contract, code, whens = false) => {
    const lib = skippedAsInvalid(contract, { ...(code.skipped || {}), ...Object.fromEntries(Object.entries(code.unoffered || {}).map(([k, vs]) => [k, [...((code.skipped || {})[k] || []), ...vs.map((v) => (v && typeof v === 'object' ? v.value : v))]])) });
    const r0 = roundTrip(lib, code.asFigma, { mains, layoutUnit: true, opened: openedIn(code.asFigma, library), belowZero: settingsOf(folderOfContract.get(contract)).belowZero, settings: settingsOf(folderOfContract.get(contract)), whens, tokens });
    const old = causeless(code.unoffered);
    return { ...r0, old, rows: [...r0.rows, ...(old ? [] : unofferedRows(contract, code.unoffered))] };
  };
  // (why a browser reading is stale, or null: its read failed, of another contract, build, Chrome or reader than today's)
  const browserStale = (folder, contract, code, old) => { const failedCode = ((taken.browser || {})[folder] || {}).failed;
    return failedCode ? `its last read failed (${failedCode}): this one is older` : !code.of ? 'taken before readings were fingerprinted' : code.of !== hashOf(contract) ? 'its contract changed since' : old ? 'taken before each value it was not driven to carried its cause' : builtMoved(code.built) || browserMoved(code.chrome) || readerMoved(code.reader, folder); };
  const folderOfContract = new Map(contracts(where).map(({ folder, contract }) => [contract, folder]));
  // (each placed component's own browser rows, read once, for the rows a placing component's reading shares with it: ownedRows)
  const ownBrowser = new Map();
  const ownRowsOf = (f) => {
    // (none where that reading failed or is stale, as its own leg says it: a row is then this component's, kept)
    if (!ownBrowser.has(f)) { const c = contracts(where).find((x) => x.folder === f), code = c && read(path.join(readings, `${f}.json`)); const r = c && code && code.asFigma ? browserRows(c.contract, code, true) : null; ownBrowser.set(f, r && !browserStale(f, c.contract, code, r.old) ? r.rows : null); }
    return ownBrowser.get(f);
  };
  for (const { folder, contract } of contracts(where)) {
    if (only.length && !only.includes(folder)) continue;
    const code = read(path.join(readings, `${folder}.json`));
    const failedCode = ((taken.browser || {})[folder] || {}).failed;
    if (!code || !code.asFigma) legs.browser[folder] = { skipped: failedCode ? `its read failed (${failedCode})` : 'no reading from code (eval.mjs --browser, or from-code.mjs, has not read it)' };
    // from-code fingerprints a reading from code with the contract it read against (`of`)
    // (the icons a project's code draws open, read from its reading (openedIn): there a glyph's box stays, elsewhere it
    // goes whole, to-figma's glyph; the self legs' markup draws open what foreignOpened lists)
    // the values the reading did not render are combinations it cannot compare: the person's skips, each with its why,
    // uncounted and said (the component then the same only apart from them); a value the code was not driven to (no
    // option says it, no join reached its axis, a state not forced: from-code joinsOf `unoffered`) one row each, a
    // difference, never a combination quietly not drawn
    else {
      const r1 = browserRows(contract, code), old = r1.old;
      // (a row inside a placed component its own reading already counts: counted there, once)
      const split = ownedRows(r1.rows, code.asFigma, library, (f) => (f === folder ? null : ownRowsOf(f)));
      const r = { ...r1, rows: split.rows, owned: split.owned };
      const st = browserStale(folder, contract, code, old);
      legs.browser[folder] = { rows: r.rows, ...(r.owned.length && { owned: r.owned }), ...tagsOf(code, 'browser', contract), combinations: r.combinations, ...(r.byValue && { byValue: r.byValue.length }), ...predicted(code), ...(r.cut && { cut: r.cut }), ...notComparedOf(r, code), ...(st && { stale: st }), ...pinnedOf('browser', folder, st),
        ...(Object.keys(code.skipped || {}).length && { skippedCombinations: (roundTrip(skippedAsInvalid(contract, code.skipped), code.asFigma, { limit: 0 }).invalid || 0) - (roundTrip(contract, code.asFigma, { limit: 0 }).invalid || 0) }),
        ...((code.unmatched || []).length && { unmatched: code.unmatched }) }; }
    const own = read(path.join(selfDir, `${folder}.json`));
    const failedSelf = ((taken.self || {})[folder] || {}).failed, olderSelf = own && own.asFigma && olderCode('self', folder, ownNow(folder));
    if (!own || !own.asFigma || (olderSelf && !older)) legs.self[folder] = { skipped: olderSelf || (failedSelf ? `its read failed (${failedSelf})` : 'not read from the toolkit\'s own rendering (eval.mjs --self)'), ...(olderSelf && { older: true }) };
    else { const opened = openedFor(contract, library, own), r = roundTrip(selfOf(contract), own.asFigma, { mains, layoutUnit: true, whens: true, opened, belowZero: settingsOf(folder).belowZero, settings: settingsOf(folder), tokens }), st = olderSelf || stale('self', folder, contract); legs.self[folder] = { ...splitLeft(ownColourRows(r.rows, contract, own, mains), gapOf(contract, mains, settingsOf(folder), { read: own.asFigma, ...gaps, opened })), foreign: foreignOf(contract), ...tagsOf(own, 'self', contract), combinations: r.combinations, ...predicted(own), ...notComparedOf(r, own), ...(r.cut && { cut: r.cut }), ...(st && { stale: st }), ...pinnedOf('self', folder, st), ...unsaidLeg(selfOf(contract), folder) }; }
    // the second trip, held to the first: what it changes is the translation not settling (idempotence)
    const again = read(path.join(drawn, 'self2', 'from-code', `${folder}.json`));
    // (its own key, as readSelf records it: the project's own inputs and the first reading it went round from)
    const ownSecond = again && own && ownNow(folder) && secondKey(ownNow(folder), fs.readFileSync(path.join(selfDir, `${folder}.json`), 'utf8'));
    const olderSecond = again && again.asFigma && (olderCode('second', folder, ownSecond) || (olderSelf && `its first reading is not counted: ${olderSelf}`));
    if (!again || !again.asFigma || !own || !own.asFigma || (olderSecond && !older)) legs.second[folder] = { skipped: olderSecond || 'not read a second time (eval.mjs --second)', ...(olderSecond && { older: true }) };
    else {
      // held to the first reading as it stands: one taken again since the second trip went round is stale
      // only the combinations the library draws (a reading carries no invalid list of its own)
      const opened = openedFor(contract, library, own, again);
      const r = roundTrip({ ...own.asFigma, invalid: contract.invalid }, again.asFigma, { mains, layoutUnit: true, pointerFrom: contract, whens: true, opened, belowZero: settingsOf(folder).belowZero, settings: settingsOf(folder) }), t = (taken.second || {})[folder];
      const key = now.inputs && now.inputs[folder] && secondKey(now.inputs[folder], fs.readFileSync(path.join(selfDir, `${folder}.json`), 'utf8'));
      const st = olderSecond ? olderSecond : !t ? 'taken before readings were fingerprinted' : unchecked('second') ? unchecked('second') : t.hash !== hashOf(own.asFigma) ? 'its first reading was taken again since' : legs.self[folder].stale ? `its first reading is stale (${legs.self[folder].stale})` : moved(t, key, 'second', folder, ownSecond);
      legs.second[folder] = { ...splitLeft(r.rows, gapOf(contract, mains, settingsOf(folder), { read: again.asFigma, ...gaps, opened })), foreign: foreignOf(contract), ...tagsOf(again, 'second', [own.asFigma, contract]), combinations: r.combinations, ...predicted(again), ...notComparedOf(r, again), ...(r.cut && { cut: r.cut }), ...(st && { stale: st }), ...pinnedOf('second', folder, st), ...unsaidLeg(selfOf(contract), folder) };
    }
    const back = read(path.join(drawn, `${folder}.roundtrip.json`));
    // a drawing that could not be measured (a font Figma's cloud lacks): its reason, never rows (to-figma's UNMEASURED)
    if (back && back.unmeasured) { legs.figma[folder] = { skipped: back.unmeasured }; continue; }
    // a reading that kept its walked drawing (to-figma --verify's `walked`) is held to the store and the compare as they
    // stand, now (heldInStore, the one compare --verify ran): stale only by what it would draw and the walk
    if (back && back.walked) {
      // (a run that does not ask for the Figma leg, --mechanisms on the self leg, never compares it)
      if (asked && !asked.includes('figma')) { legs.figma[folder] = { skipped: 'the Figma leg was not asked' }; continue; }
      const st = figmaStaleOf(folder, contract, back);
      let r;
      try { r = comparedOnce(folder, contract, back.walked, () => { figmaCtx ||= storeContext(where, { mains, walkVersion: walkVersion() }); return heldInStore(figmaCtx, folder, contract, unpackWalked(back.walked)); }); } catch (e) { legs.figma[folder] = { skipped: `its walked drawing could not be measured (${String(e.message).split('\n')[0]})` }; continue; }
      // (no stored figma.json: its geometry not compared, never the same by what it lacks, and not stale by it)
      legs.figma[folder] = { ...splitLeft([...r.rt.rows, ...(r.geo || [])], storedOf(folder, contract)), untagged: true, combinations: r.rt.combinations, ...(r.rt.cut && { cut: r.rt.cut }), ...(r.rt.notCompared && { notCompared: r.rt.notCompared }), ...(st && { stale: st }), ...pinnedOf('figma', folder, st), ...(!r.geo && { lacks: 'geometry' }) };
      continue;
    }
    // one that did not (stored before it was kept) is its stored rows: a reading whose geometry was not compared (taken
    // before it was kept, or with no stored figma.json) is stale, as one taken before fingerprints is, and never the
    // same (isSame) by the geometry it lacks
    const st = back && figmaStaleOf(folder, contract, back);
    legs.figma[folder] = back ? { ...splitLeft([...back.rows, ...(back.geometry || [])], storedOf(folder, contract)), untagged: true, combinations: back.combinations, ...(back.cut && { cut: back.cut }), ...(back.notCompared && { notCompared: back.notCompared }), ...(st && { stale: st }), ...pinnedOf('figma', folder, st), ...(!back.geometry && { lacks: 'geometry' }) } : { skipped: 'not drawn and read back (eval.mjs --draw)' };
  }
  return { home, legs };
}

/* Measured, before what its rows say: rows read, none stale, nothing it lacks, every combination read and none cut, at
   least one combination compared, and every field compared (roundTrip's notCompared: a field one side does not state).
   A reading that compared nothing, or left a field uncompared, is unmeasured there, never the same (2026-12-04 audit). */
const compared = (x) => !!x.rows && !x.rows.length && !x.stale && !x.lacks && !x.predicted && !x.cut && x.combinations !== 0 && !(x.notCompared && x.notCompared.length);
/* A reading the same, one definition on every leg: measured, no row, no row left to code (what code is left to say is
   not shown the same), no combination predicted instead of read, none cut, nothing it was not compared on (a Figma
   reading with no geometry), and not stale: a reading of other inputs than today's measures something else, so it is
   said `stale N` in the headline and never counted the same (2026-11-30: every Figma reading was stale and 31 counted
   the same). */
export const isSame = (x) => compared(x) && !(x.left && x.left.length) && !x.skippedCombinations;
/* The same but for the combinations the person's mapping skips, each with its why: said beside, never counted the same. */
export const isSameApartFromSkipped = (x) => !!x.skippedCombinations && isSame({ ...x, skippedCombinations: 0 });
/* The same strictly: the same, and no field guessed from the design (`assisted`, the guesses of from-code's tags, tagsOf;
   a complement or an input echo is not scored), so every field was compared.
   A reading not tagged (taken before the tags; the Figma leg, whose drawer's copies are not tagged yet) is not known
   strictly, so never strictly the same. */
// (and nothing the generated code left unwritten as no source states it, `unsaid`, to-markup's unsaidOf: said in the
// file, counted here; the person's rule, 2026-12-11. A name the generated type requires from the caller is not unsaid
// (`required`, to-markup requiredIn, said apart by unsaidNote): 2026-12-17, delegated by the person, agreed between the
// round-trip session and a project's session; where no type can require it, the untyped snippet, its file still says it)
export const isStrict = (x) => isSame(x) && !!x.assisted && !Object.keys(x.assisted).length && !(x.unsaid && x.unsaid.length);
/* A weaker tier, said beside the same and never instead: the same, or held back only by rows left to code inside or on a
   component another library holds (inside-foreign, foreign-own), which the markup marks and does not draw. */
const FOREIGN = new Set(['inside-foreign', 'foreign-own']);
export const isSameApartFromForeign = (x) => compared(x) && (x.left || []).every((r) => FOREIGN.has(r.gap)) && !x.skippedCombinations;
/* A third tier, beside the other two: held back only by what the library itself holds back, another library's insides
   and an override no prop of the placed component carries (one on an instance it exposes is ours, exposed-unforwarded,
   and holds a component out of this tier), and a prop a placed component declares and binds to nothing (unbound-prop).
   The user's ruling, 2026-11-26: what Figma allows and no code can express is counted apart, never among the toolkit's
   differences. Never with combinations the mapping skips (`skippedCombinations`), as isSame: what was not compared is no
   tier's. */
// (and, beside them, a field the Figma leg's drawing does not draw or its drawn side cannot state (geometry.mjs UNDRAWN),
// counted by its name in the round's set-aside rows: a field the walk began recording is no flip of a drawing that never
// drew it, and no component the same by it)
const LIBRARY = new Set([...FOREIGN, 'unexposed-override', 'unbound-prop', ...Object.keys(STORED_GAPS), ...Object.keys(UNDRAWN)]);
export const isSameApartFromLibrary = (x) => compared(x) && (x.left || []).every((r) => LIBRARY.has(r.gap)) && !x.skippedCombinations;
/* A fourth tier, S2's exit, beside strictly and never instead (the person's ruling, 2026-12-15, the round trip's plan,
   Rulings, "S2's tier", as S1's library tier of 2026-12-08): the same apart from named gaps, what the generated code
   leaves unwritten (`unsaid`, to-markup unsaidIn) of a kind NAMED_GAPS allows, and the rows at its places, each tagged
   generator-unsaid by rowKinds given that list (the reading's `kinds`, withKinds). Measured as isSame is but for those
   rows; never with a row of another kind or none tagged, a row left to code (another library's insides included), a
   field guessed from the design, a reading not tagged, or a combination the mapping skips. `allowed` the list (tests). */
/* The kinds set aside, each only once PROVEN that no source of the contract can state it (the person, 2026-12-15: "we
   need to be 100% sure these are gaps that cannot be solved, otherwise we are cheating"): kind → the name of the test in
   test-eval.mjs that shows it, each landed by its own proof step (primary-source research into what Figma's plugin and
   REST APIs and the snapshot's walk can record, a probe or test showing no source states it, an independent review);
   test-eval holds each name to a case. Empty: no kind is proven, so every gap counts against the exit. */
/* A row kind may be set aside too, by its own key: text-width-rounded (figma-fact:auto-width-text-rounds-up, the person's
   ruling of 2026-12-17 on S2 B2: no calc-size). */
export const NAMED_GAPS = { 'text-width-rounded': 'text-width-rounded: proven by its figma fact and probe, a component held back by such rooms alone is the same apart from named gaps, never strictly' };
export const isSameApartFromGaps = (x, allowed = NAMED_GAPS) => !!x.rows && compared({ ...x, rows: [] }) && x.rows.every((r, i) => { const k = (x.kinds || [])[i]; return k === 'generator-unsaid' ? !(r && r.unsaid && !Object.hasOwn(allowed, r.kind)) : !!k && Object.hasOwn(ROW_KINDS, k) && Object.hasOwn(allowed, k); })
  && !(x.left && x.left.length) && !x.skippedCombinations && !!x.assisted && !Object.keys(x.assisted).length && (x.unsaid || []).every((u) => Object.hasOwn(allowed, u.kind));
/* A component's strict count: its rows, its rows left to code and its fields guessed from the design. */
const assistedFields = (x) => Object.values(x.assisted || {}).reduce((a, l) => a + l.length, 0);
const strictCount = (x) => x.rows.length + (x.left || []).length + assistedFields(x) + (x.unsaid || []).length;

/* The kinds a row is tagged with, each from a fact the stored snapshot gives the reader, never from how a row moved: what
   the land's reading gate (reading-gate.mjs) excuses a held-out component's move by, named in a `Reading-cause:` trailer,
   since a held-out component is never named (panel.mjs readHeldOut). */
export const ROW_KINDS = {
  'text-default-unrecorded': 'a row at a text a text property sets, or at a placed instance whose component has a text property, where the stored figma.json records no default for that property (no textDefaults entry: a walk before snapshot 0.136.0)',
  'slot-layers-unrecorded': 'a row at a slot layer or inside one, or a props row differing in slot properties alone, of a component whose stored figma.json records no slot property\'s layers (no slots[].layers: a walk before snapshot 0.137.0)',
  'generator-unsaid': 'a row at a place the generated file\'s gap list holds, as the reading\'s `unsaid` gives it (to-markup unsaidIn, S2 NG-b): one of its own entries, a row at or inside a part it names, a text a prop it names sets, or a props row differing only in props it names',
  'raw-against-token': 'a row where one side names a token and the other holds a plain number or colour, the value the code wrote with no var naming that token (from-code keeps it raw, S2 NG-a), which the compare could not hold to the token by its value there',
  'zero-token-assisted': 'an entry the reading marks assisted by design-zero-token (from-code: a zero the code wrote raw, given the design\'s zero token at that place, counted in the strict count, never a value of its own)',
  'text-width-rounded': 'a row at a box\'s xRoom, the box hugging auto-width texts alone, wider in code than in the design by less than 1 px a text along the box (a column: 1), or a part scaled with such a box by that share of it: Figma rounds each such text\'s width up to a whole px, the browser keeps its fraction (figma-fact:auto-width-text-rounds-up; textWidthRounded, scaledTextWidthRounded)',
};
/* Whether a row is a box's room that the rounding of its texts' widths alone accounts for (text-width-rounded): at
   `<box>.absolute.xRoom`, both sides numbers, code's (drawn) wider than the design's (library) by more than 0 and less
   than 1 px for each auto-width text the box lays along its width (a row: each; a column: its widest, 1), where, in
   every combination of the component that holds the box (`anatomies`, each its parts by id as layers.mjs expand
   resolves them, combinationAnatomies), the box hugs its width and holds those texts alone, each hugging its width
   (width_and_height), and its parent's width is the same on both sides: a number, or filling a parent of one (across a
   column, or alone in a row's flow), up to a number. Figma rounds such a text's width up to a whole px
   (figma-fact:auto-width-text-rounds-up), so the box is up to that much wider there and its room that much less;
   anything past it stays a row. Only the self leg's rows (rowKinds): the second leg holds code against code. */
export function textWidthRounded(anatomies, r) {
  const m = r && typeof r.at === 'string' && /^(.+)\.absolute\.xRoom$/.exec(r.at);
  if (!m || typeof r.library !== 'number' || typeof r.drawn !== 'number') return false;
  const held = (anatomies || []).filter((A) => A.get(m[1]));
  if (!held.length) return false;
  const most = new Set();
  for (const A of held) {
    const box = A.get(m[1]), kids = [...A].filter(([, e]) => e && e.parent === m[1]).map(([, e]) => e);
    if (box.width !== 'hug' || !box.layout || !['row', 'column'].includes(box.layout.direction) || !kids.length) return false;
    if (!kids.every((e) => e.kind === 'text' && e.autoResize === 'width_and_height' && e.width === 'hug' && !e.absolute && e.position !== 'absolute')) return false;
    // (the parent's width, the same on both sides: a number, or filling one up a chain of single or cross-axis fills)
    const fixed = (id) => { const e = A.get(id); if (!e) return false; if (typeof e.width === 'number') return true;
      const p = e.width === 'fill' && !e.absolute && e.position !== 'absolute' && A.get(e.parent);
      if (!p || !p.layout) return false;
      const flow = [...A].filter(([, x]) => x && x.parent === e.parent && !x.absolute && x.position !== 'absolute');
      return (p.layout.direction === 'column' || (p.layout.direction === 'row' && flow.length === 1)) && fixed(e.parent); };
    if (!fixed(box.parent)) return false;
    most.add(box.layout.direction === 'row' ? kids.length : 1);
  }
  const over = r.drawn - r.library;
  return most.size === 1 && over > 0.005 && over < [...most][0];
}
/* The auto-width texts a layer's width is made of, where nothing else in it can vary: `{ n, texts }`, `n` the px the
   rounding of their widths can add along it (a row: each text; a column: its widest, 1), `texts` their ids; or null.
   A number is fixed (none); a text hugging its words (width_and_height) is one; a box hugging its width, no minimum
   or maximum, sums its flow's (a row) or takes their most (a column), each fixed or so made; a box filling a parent
   that hugs it alone takes its own flow's, as that parent's width is then this one's own. A placed instance is its
   own component's at its props (`placed(e)`: that contract's anatomy at them, or null), whose texts are another's
   words, never counted: it adds a text or is null. */
function widthOfTexts(A, id, placed = () => null, seen = 0) {
  const e = A.get(id);
  if (!e || seen > 12) return null;
  if (typeof e.width === 'number') return { n: 0, texts: [] };
  // (a min or max width on any box on the way bounds it otherwise than its texts: none counted)
  if (e.minWidth != null || e.maxWidth != null) return null;
  if (e.kind === 'text') return e.autoResize === 'width_and_height' && e.width === 'hug' ? { n: 1, texts: [id] } : null;
  const flowOf = (G, at) => [...G].filter(([, x]) => x && x.parent === at && !x.absolute && x.position !== 'absolute' && x.visible !== false);
  const boxOf = (G, at, b) => {
    if (!b || !b.layout || !['row', 'column'].includes(b.layout.direction) || b.minWidth != null || b.maxWidth != null) return null;
    const kids = flowOf(G, at);
    if (!kids.length) return null;
    const each = kids.map(([k]) => widthOfTexts(G, k, placed, seen + 1));
    if (each.some((x) => !x)) return null;
    return { n: b.layout.direction === 'row' ? each.reduce((a, x) => a + x.n, 0) : Math.max(...each.map((x) => x.n)), texts: each.flatMap((x) => x.texts) };
  };
  if (e.kind === 'instance') {
    const P = placed(e);
    if (!P || !P.get('root')) return null;
    const r = typeof P.get('root').width === 'number' ? { n: 0 } : boxOf(P, 'root', P.get('root'));
    return r && r.n === 0 && (e.width === 'hug' || e.width === undefined) ? { n: 0, texts: [] } : null;
  }
  if (e.width === 'hug') return boxOf(A, id, e);
  if (e.width === 'fill') {
    const up = A.get(e.parent);
    return up && up.width === 'hug' && up.minWidth == null && up.maxWidth == null && flowOf(A, e.parent).length === 1 && flowOf(A, e.parent)[0][0] === id ? boxOf(A, id, e) : null;
  }
  return null;
}
/* Whether a row is a part scaled with its parent (Figma's scale constraint, a share of the parent in code) that the
   rounding of the parent's texts' widths alone moves (text-width-rounded too, the same fact seen through a share): at
   `<part>.width`, `.absolute.x` or `.absolute.end`, both sides numbers, in a combination (`anatomies`) whose part
   states that value, scaled horizontally, its x, width and end numbers, so its parent as wide as their sum; the
   parent's width made of auto-width texts alone (widthOfTexts); the code's value that share of a parent wider than the
   design's by more than 0 and less than 1 px a text along it. Returns the texts, or null. Only the self leg's rows. */
export function scaledTextWidthRounded(anatomies, r, placed = () => null) {
  const m = r && typeof r.at === 'string' && /^(.+)\.(width|absolute\.x|absolute\.end)$/.exec(r.at);
  if (!m || typeof r.library !== 'number' || typeof r.drawn !== 'number' || Math.abs(r.library) < 0.5) return null;
  const valueOf = (e) => (m[2] === 'width' ? e.width : e.absolute[m[2] === 'absolute.x' ? 'x' : 'end']);
  let texts = null;
  for (const A of anatomies || []) {
    // (a combination whose part has the row's value is one the row may stand for: one not scaled there, or not placed
    // by numbers, makes the row a difference of its own)
    const e = A.get(m[1]), placedBy = !!e && !!e.absolute && [e.width, e.absolute.x, e.absolute.end].every((v) => typeof v === 'number');
    if (!e || !(placedBy ? Math.abs(valueOf(e) - r.library) <= 0.01 : m[2] === 'width' && e.width === r.library)) continue;
    if (!placedBy || !e.constraints || e.constraints.horizontal !== 'scale') return null;
    const P = e.absolute.x + e.width + e.absolute.end, w = widthOfTexts(A, e.parent, placed);
    if (!w || !w.n || P <= 0) return null;
    const over = (r.drawn * P) / r.library - P;
    if (!(over > 0.005 && over < w.n)) return null;
    texts = [...new Set([...(texts || []), ...w.texts])];
  }
  return texts;
}
/* Every combination of a contract's enum and boolean props, each anatomy as layers.mjs expand resolves it (its parts by
   id), or null past 512 combinations (none tagged then, never a sample). */
export function combinationAnatomies(contract) {
  const axes = Object.entries(contract.props || {}).filter(([, p]) => p && (p.type === 'enum' || p.type === 'boolean')).map(([k, p]) => [k, p.type === 'boolean' ? [false, true] : p.values || []]);
  if (axes.reduce((n, [, v]) => n * Math.max(1, v.length), 1) > 512) return null;
  let combos = [{}];
  for (const [k, vs] of axes) combos = combos.flatMap((c) => vs.map((v) => ({ ...c, [k]: v })));
  return combos.map((w) => new Map(Object.entries(expand(contract, { ...variantDefaults(contract), ...w }))));
}
/* (a row's own shape, the kinds that need no stored fact: a token name against a plain value, an assisted zero token) */
const looksRaw = (v) => typeof v === 'number' || (typeof v === 'string' && /^(#|rgba?\()/i.test(v.trim()));
const namesToken = (v) => typeof v === 'string' && v.includes('/') && !/^(#|rgba?\(|var\(|calc\(|\{)/i.test(v.trim());
const shapeKind = (r) => (!r ? null : r.assisted === 'design-zero-token' ? 'zero-token-assisted'
  : !r.assisted && !r.unsaid && !r.gap && ((namesToken(r.library) && looksRaw(r.drawn)) || (namesToken(r.drawn) && looksRaw(r.library))) ? 'raw-against-token' : null);
/* Each row's kind (a ROW_KINDS key) or null, in order: `rows` a component's entries, `folder` its folder in the store
   `where` routes to, read with its official contract and the stored figma.json of it and of each component it places;
   `unsaid` the reading's gap list (measure's `unsaid`: what the generated code left unwritten, to-markup unsaidIn), none
   given none read. */
export function rowKinds(where, folder, rows, unsaid = [], leg = null) {
  const read = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  const all = contracts(where), own = all.find((x) => x.folder === folder), specOf = (f) => read(path.join(where.paths.components, f, 'figma.json'));
  const spec = specOf(folder);
  if (!own || !spec) return rows.map(shapeKind);
  const contract = own.contract;
  // (the text properties whose default a spec does not record, by their Figma names; whether it records no slot's layers)
  const textUnrecorded = (s) => new Set(Object.entries((s && s.props) || {}).filter(([p, t]) => t === 'TEXT' && typeof ((s.textDefaults || {})[p]) !== 'string').map(([p]) => p));
  const slotsUnrecorded = (s) => Object.entries((s && s.props) || {}).some(([p, t]) => t === 'SLOT' && !Array.isArray(((s.slots || {})[p] || {}).layers));
  const parts = new Map();
  for (const A of [contract.anatomy || {}, ...(contract.variants || []).map((v) => v.add || {})]) for (const [id, e] of Object.entries(A)) if (e && typeof e === 'object' && !parts.has(id)) parts.set(id, e);
  // (this component's texts set by a text property whose default the spec does not record: by the prop's `sets`, or a
  // text whose words are that prop's reference)
  const unrecorded = textUnrecorded(spec), ownText = new Set();
  for (const [id, p] of Object.entries(contract.props || {})) if (p && p.type === 'string' && unrecorded.has(p.figma)) {
    for (const s of p.sets || []) ownText.add(s);
    for (const [pid, e] of parts) if (e.content === `{${id}}`) ownText.add(pid);
  }
  const slots = slotsUnrecorded(spec), slotParts = new Set(slots ? [...parts].filter(([, e]) => e.kind === 'slot').map(([id]) => id) : []);
  // (a placed component's folder by its key first, as placedOf finds it: two of one name are two folders)
  const held = contractLibrary(all.filter((x) => x.contract).map((x) => [x.folder, x.contract])), placed = new Map();
  const placedText = (e) => { const f = e && e.kind === 'instance' && (placedOf(held, e) || {}).folder; if (!f) return false; if (!placed.has(f)) placed.set(f, textUnrecorded(specOf(f)).size > 0); return placed.get(f); };
  // (the gap list's places: the props it names, by contract key and by Figma name, the texts they set, and the parts it names)
  const gapProps = new Set((unsaid || []).filter((u) => u && typeof u.at === 'string' && u.at.startsWith('props.')).map((u) => u.at.slice(6)).filter((k) => (contract.props || {})[k]));
  const gapFigma = new Set([...gapProps].map((k) => contract.props[k].figma || k)), gapParts = new Set((unsaid || []).filter((u) => u && typeof u.at === 'string' && !u.at.startsWith('props.')).map((u) => u.at)), gapText = new Set();
  for (const k of gapProps) { for (const s of contract.props[k].sets || []) gapText.add(s); for (const [pid, e] of parts) if (e.content === `{${k}}`) gapText.add(pid); }
  // (a placed instance's own anatomy at the props it is given, by its contract's Figma names and values; null where one
  // does not map)
  const placedAt = (e) => {
    const c = placedOf(held, e);
    if (!c || !c.props) return null;
    const when = {};
    for (const [name, v] of Object.entries(e.with || {})) {
      const [k, p] = Object.entries(c.props).find(([k, p]) => p && (p.figma === name || k === name)) || [];
      if (!p) return null;
      if (p.type === 'enum') { const i = (p.figmaValues || []).indexOf(v); when[k] = i >= 0 ? p.values[i] : (p.values || []).includes(v) ? v : undefined; if (when[k] === undefined) return null; }
      else if (p.type === 'boolean') when[k] = v === true || v === 'true';
    }
    return new Map(Object.entries(expand(c, { ...variantDefaults(c), ...when })));
  };
  let combined;
  const anatomies = () => (combined === undefined ? (combined = combinationAnatomies(contract)) : combined);
  return rows.map((r) => {
    if (!r || typeof r.at !== 'string') return null;
    // (an entry of the gap list itself, as the gate's runner keeps it beside the rows)
    if (r.unsaid) return 'generator-unsaid';
    if (shapeKind(r)) return shapeKind(r);
    if (r.at === 'props') {
      // (each side as the row holds it: an object, or its key, restKey's JSON)
      const side = (v) => { if (typeof v === 'string') { try { v = JSON.parse(v); } catch { return {}; } } return v && typeof v === 'object' ? v : {}; };
      const l = side(r.library), d = side(r.drawn);
      const moved = [...new Set([...Object.keys(l), ...Object.keys(d)])].filter((k) => l[k] !== d[k]);
      if (slots && moved.length && moved.every((k) => (l[k] ?? d[k]) === 'slot')) return 'slot-layers-unrecorded';
      return moved.length && moved.every((k) => gapFigma.has(k)) ? 'generator-unsaid' : null;
    }
    const el = r.at.split('.')[0], segs = el.split('/');
    if (segs.some((_, i) => slotParts.has(segs.slice(0, i + 1).join('/')))) return 'slot-layers-unrecorded';
    if (ownText.has(el) || placedText(parts.get(el))) return 'text-default-unrecorded';
    if (gapText.has(el) || segs.some((_, i) => gapParts.has(segs.slice(0, i + 1).join('/')))) return 'generator-unsaid';
    // (Figma's rounding is on the self leg alone, the design against code; the second leg holds code against code. And
    // never where a text's words are another's to say: a text default unrecorded, a gap list's prop, a placed text)
    if (leg === 'self' && textWidthRounded(anatomies(), r)) {
      const kids = [...parts].filter(([, e]) => e && e.parent === el);
      if (!kids.some(([id, e]) => ownText.has(id) || gapText.has(id) || placedText(e))) return 'text-width-rounded';
    }
    // (and a part scaled with a box such texts alone make as wide: the same rounding, through its share)
    const scaled = leg === 'self' && scaledTextWidthRounded(anatomies(), r, placedAt);
    if (scaled && !scaled.some((id) => ownText.has(id) || gapText.has(id))) return 'text-width-rounded';
    return null;
  });
}

/* The counts a measure stands at, and what rose or went against the accepted ones. A stale reading is not measured, so it
   has no count: against an accept it is a reading gone, until it is read again. */
// (what is left to code is held too, as its own leg: a part that comes to be drawn only at a pointer state moves its rows
// there, and that rise is said, not hidden)
export const counts = (legs) => Object.fromEntries(Object.entries(legs).flatMap(([leg, cs]) => {
  const out = [[leg, Object.fromEntries(Object.entries(cs).filter(([, x]) => x.rows && !x.stale).map(([c, x]) => [c, x.rows.length]))]];
  // (every component the leg splits, 0 included: one whose left rows fall to none is measured, not gone)
  const left = Object.entries(cs).filter(([, x]) => x.rows && !x.stale && x.left);
  if (left.length) out.push([`${leg} left`, Object.fromEntries(left.map(([c, x]) => [c, x.left.length]))]);
  // (and the combinations predicted, not read: every component that says how many, 0 included, as `left`: one read in
  // full since its accept is a count that fell, never a reading gone)
  const said = Object.entries(cs).filter(([, x]) => x.rows && !x.stale && typeof x.predicted === 'number');
  if (said.length) out.push([`${leg} predicted`, Object.fromEntries(said.map(([c, x]) => [c, x.predicted]))]);
  // (and the strict count of every tagged reading: rows, rows left to code, fields assisted)
  const tagged = Object.entries(cs).filter(([, x]) => x.rows && !x.stale && x.assisted);
  if (tagged.length) out.push([`${leg} strict`, Object.fromEntries(tagged.map(([c, x]) => [c, strictCount(x)]))]);
  return out;
}));
// A strict count (`<leg> strict`) that accepted.json does not hold at all is new bookkeeping of a leg already accepted,
// not a rise: unaccepted says it, worse passes it. Any other count absent (a base leg, `left`, `predicted`) is still
// held, each reading newly measured.
const derivedOnly = (leg, accepted) => / strict$/.test(leg) && (accepted || {})[leg] === undefined;
export const unaccepted = (now, accepted) => Object.entries(now).filter(([leg, cs]) => derivedOnly(leg, accepted) && Object.keys(cs).length)
  .map(([leg, cs]) => `${leg}: not yet accepted (${Object.keys(cs).length} component${Object.keys(cs).length === 1 ? '' : 's'}): --accept once to hold it`);
/* Where a measure is worse than the counts it is held to, one row each: { leg, component, was, now, fresh } (fresh:
   newly measured, was undefined; now null: not measured). worse() says them; the land's reading gate (reading-gate.mjs) judges a change by
   them against its base's counts, so one rule decides a fall. */
export function worseRows(now, accepted) {
  const out = [];
  for (const [leg, cs] of Object.entries(accepted || {})) for (const [c, n] of Object.entries(cs)) {
    const m = (now[leg] || {})[c];
    if (m === undefined) out.push({ leg, component: c, was: n, now: null });
    else if (m > n) out.push({ leg, component: c, was: n, now: m });
  }
  // a component measured since the accept is held from its first count: accepted once, with what its rows say
  for (const [leg, cs] of Object.entries(now)) if (!derivedOnly(leg, accepted)) for (const [c, m] of Object.entries(cs)) if (m > 0 && ((accepted || {})[leg] || {})[c] === undefined) out.push({ leg, component: c, now: m, fresh: true });
  return out;
}
export const worse = (now, accepted) => worseRows(now, accepted).map((r) => `${r.leg} ${r.component}: ${r.now === null ? `accepted at ${r.was}, now not measured` : r.fresh ? `newly measured at ${r.now}, not accepted yet` : `${r.was} → ${r.now}`}`);

/* The components the accept held as the same that are not now, per base leg: { leg, component, why }. The same as
   accepted is a count of 0 on the leg, with nothing left to code and nothing predicted beside it; not now is a reading
   that differs (or is not the same for another reason, isSame's), one stale, or one not measured at all. A stale reading
   is a loss here too: an accept that keeps its old count hides that nobody knows whether it still holds (2026-11-30: the
   Figma leg fell from 28 to 9 of 90, and nothing named one of them). */
export function lostOf(was, legs) {
  const out = [];
  for (const [leg, cs] of Object.entries(was || {})) {
    if (leg.includes(' ') || !(leg in legs)) continue;
    for (const [c, n] of Object.entries(cs)) {
      if (n !== 0 || ((was[`${leg} left`] || {})[c] || 0) || ((was[`${leg} predicted`] || {})[c] || 0)) continue;
      const x = legs[leg][c];
      if (!x || !x.rows) out.push({ leg, component: c, why: 'not measured' });
      else if (x.stale) out.push({ leg, component: c, why: `stale (${x.stale})` });
      else if (!isSame(x)) out.push({ leg, component: c, why: x.rows.length ? `${x.rows.length} differing row(s)` : 'no longer the same' });
    }
  }
  return out;
}
/* An accept's refusal over lost components (lostOf): those not named with --lose, each said; none, null. */
export function refusedLoss(lost, named = []) {
  const unnamed = lost.filter((l) => !named.includes(l.component));
  return unnamed.length ? `${unnamed.length} component(s) accepted as the same are not now: ${unnamed.map((l) => `${l.leg} ${l.component} (${l.why})`).join(', ')}; name each one this accept gives up with --lose <component>, or read it again` : null;
}
/* What an --accept writes, or why it refuses: { refused } or { counts, causes, given, kept }. `was`/`wasCauses` the
   accepted files, `now`/`nowCauses` this measure's (counts, causesOf), `legs` the measure's. A component accepted as the
   same that is not now is given up only by name (`lose`, lostOf); any component named that is stale or not measured,
   accepted as the same or at a count, has its accepted value dropped, never kept, and needs no --accept-stale; a stale one
   not named still does. `held` the held-out set, whose entries leave both files; `only` a panel's components,
   every other's kept; `store` every component the library holds now: one gone from it leaves both files. */
export function acceptOutcome(was, wasCauses, now, nowCauses, legs, { only = null, lose = [], acceptStale = false, store = null, held = [] } = {}) {
  const lost = lostOf(only ? scoped(was, only) : was, legs);
  const refused = refusedLoss(lost, lose);
  if (refused) return { refused };
  const stale = Object.fromEntries(Object.entries(staleOf(legs)).map(([l, cs]) => [l, cs.filter((c) => !lose.includes(c))]).filter(([, cs]) => cs.length));
  const nStale = Object.values(stale).reduce((a, l) => a + l.length, 0);
  if (nStale && !acceptStale) return { refused: `${nStale} stale reading(s) (${Object.entries(stale).map(([l, cs]) => `${l}: ${cs.slice(0, 3).join(', ')}${cs.length > 3 ? ', …' : ''}`).join('; ')}): read them again, or --accept-stale to accept the rest and keep their accepted counts` };
  const given = lost.filter((l) => lose.includes(l.component));
  // (every named component a leg keeps the accepted value of, stale or not measured, whatever it was accepted as: one
  // never the same, accepted at 13, is given up by name as one accepted at 0 is, never kept to refuse again)
  // (within the accept's scope: a panel's accept leaves every other component's value as it was)
  const dropped = Object.entries(keptOf(legs)).flatMap(([leg, cs]) => cs.filter((c) => lose.includes(c) && (!only || only.includes(c)) && ((was || {})[leg] || {})[c] !== undefined).map((component) => ({ leg, component, was: was[leg][component] })));
  const settle = (x) => {
    for (const { leg, component } of dropped) for (const k of Object.keys(x)) if (k === leg || k.startsWith(`${leg} `)) { const { [component]: _, ...rest } = x[k]; x[k] = rest; }
    if (store) for (const k of Object.keys(x)) x[k] = Object.fromEntries(Object.entries(x[k] || {}).filter(([c]) => store.includes(c)));
    // a held-out component is never accepted nor gated on, so any entry for it (one accepted before the set was made) is stale: dropped
    for (const k of Object.keys(x)) x[k] = Object.fromEntries(Object.entries(x[k] || {}).filter(([c]) => !held.includes(c)));
    return x;
  };
  // (kept: the accepted counts not measured now that stay, those dropped by name left out)
  const kept = keptUnmeasured(settle(structuredClone(was || {})), legs);
  return { counts: settle(accepting(was, now, legs, only)), causes: settle(accepting(wasCauses, nowCauses, legs, only)), given, dropped, kept };
}
/* What a --check says against the accepted counts, and whether it fails: { lines, fail }. Each component accepted as the
   same that is not now is said as lost, a stale one too; any loss or rise fails. */
export function checkOutcome(was, now, legs) {
  const lines = unaccepted(now, was).map((u) => `  ${u}`);
  const lost = lostOf(was, legs);
  for (const l of lost) lines.push(`  lost: ${l.leg} ${l.component}, accepted as the same, now ${l.why}`);
  const bad = worse(now, was);
  for (const b of bad) lines.push(`  rose: ${b}`);
  if (bad.length) lines.push('a count rose against the accepted one: fix what the rows say, or accept with a reason in the commit');
  else if (lost.length) lines.push('a component accepted as the same is not now: read it again, or accept naming it with --lose');
  return { lines, fail: !!(bad.length || lost.length) };
}

/* The Figma leg's ledger line(s) for a measure (roundLines, its leg alone), marked with what wrote it (`at`: draw or
   accept), so a fall in the leg can be bisected by the toolkit commit each was measured on. */
// (a held-out set's line, `set`, keeps its counts and mechanism keys and names no component in them, nor keeps the ones
// short of strict, notStrict: it is watched, never worked;
// its sameSet and setAsideSet stay, so a flip in it is named as one on the panel is: roundFlips)
/* The Figma round a draw is held to: the last line of the leg and set (null, the panel; 'held-out') whose commit is on
   origin/main (onMain), so a round drawn from a branch or a trial copy is never the base, nor a draw of part of the set
   (`partial`), nor a line whose own flips were not judged (`unjudged`), nor a report's line holding stale readings (`stale`,
   no `at`: a stale reading is in no set, so its component's flip went unnamed; and a draw held to it named none of a panel's five flips,
   2026-12-11). lines → line or null. */
export const figmaBase = (lines, set, onMain) => [...lines].reverse().find((l) => l.leg === 'figma' && !l.partial && !l.unjudged && !(l.stale > 0 && !l.at) && (l.set || null) === (set || null) && l.commit && onMain(l.commit)) || null;
/* What a draw lost against its base: each component the same, or the same with what the library holds back set aside,
   there and neither now (sameSet, setAsideSet), but one a Figma-shape trailer since the base names (`excused`,
   <library>/<component>) and one not drawn this round (`drawn`, a Set; a timeout or a refusal keeps its last reading,
   which is neither a flip nor the same; `undrawn`, a Map, says why where the draw knew it). `now` is the draw's own line;
   `rowsOf(component)` gives its reading, { rows, left, stale }, for the said line: one drawn this round with no reading
   measured (none, or `skipped`) is not drawn and read, said with why, never a flip of 0 rows. A base written before the sets cannot name a flip: said once, no failure.
   What the base owed (`owed`: flipped or not drawn at its own draw) counts as the same there, so a flip stays named at
   every later draw until it reads the same or a trailer excuses it. → { flipped: [said line], notDrawn: [component],
   said: [line], owed: [component] (the line's own `owed`) }. Pure. */
export function roundFlips(now, base, { excused = new Map(), drawn = null, undrawn = new Map(), rowsOf = () => null } = {}) {
  const set = now.set ? `the ${now.set} set` : 'the panel';
  if (!base) return { flipped: [], notDrawn: [], said: [`${now.library}: no Figma round of ${set} from origin/main to hold this one to`] };
  if (!Array.isArray(base.sameSet)) return { flipped: [], notDrawn: [], said: [`${now.library}: the last Figma round of ${set} from origin/main (${String(base.commit).slice(0, 8)}) recorded no sets, so it cannot name a flip`] };
  // (what the base still owed, a flip or a component not drawn then, is owed again until it reads the same: `owed`)
  const was = new Set([...base.sameSet, ...(base.setAsideSet || []), ...(base.owed || [])]), is = new Set([...(now.sameSet || []), ...(now.setAsideSet || [])]);
  const gone = [...was].filter((c) => !is.has(c)).sort(byCodePoint);
  const notDrawn = gone.filter((c) => drawn && !drawn.has(c)), flipped = [], said = [], lost = [];
  for (const c of notDrawn) said.push(`not drawn: ${now.library}/${c}: the same at ${String(base.commit).slice(0, 8)}, not drawn this round${undrawn.has(c) ? ` (${undrawn.get(c)})` : ''}`);
  for (const c of gone.filter((x) => !notDrawn.includes(x))) {
    if (excused.has(`${now.library}/${c}`)) { said.push(`moved on purpose: ${now.library}/${c} (Figma-shape: ${excused.get(`${now.library}/${c}`)})`); continue; }
    const x = rowsOf(c);
    // (drawn, but no reading of it measured: not drawn and read, with why; said "now 0 rows (no rows read)", it read as a
    // pass, report 5977a55f)
    if (!x || x.skipped) { notDrawn.push(c); said.push(`not drawn: ${now.library}/${c}: the same at ${String(base.commit).slice(0, 8)}, drawn this round but not read back (${(x && x.skipped) || 'no reading of it measured'})`); continue; }
    const rows = [...(x.rows || []), ...(x.left || [])];
    // (the place most of its rows are at, its element and field: where to look first)
    const at = new Map(); for (const r of rows) if (r.at) at.set(r.at, (at.get(r.at) || 0) + 1);
    const top = [...at].sort((a, b) => b[1] - a[1] || byCodePoint(a[0], b[0]))[0];
    lost.push(c);
    // (a reading with no row held out of the same by what it was not compared on, mechanismEntries' own words: lacks
    // geometry, fields not compared, combinations cut, none compared)
    const held = mechanismEntries(x).filter((r) => r.at === '(reading)' && !r.assist).map((r) => r.mechanism);
    flipped.push(`flipped: ${now.library}/${c}: the same at ${String(base.commit).slice(0, 8)}, now ${rows.length || x.stale || held.length ? `${rows.length} rows` : 'not the same'} (${x.stale ? `stale: ${x.stale}` : top ? top[0] : held.length ? held.join(', ') : 'not the same, its reason not said'})`);
  }
  return { flipped, notDrawn, said, owed: [...lost, ...notDrawn].sort(byCodePoint) };
}
/* What a draw says of a ledger line it appended: per library the same, strictly where known, and the same with what the
   library holds back set aside, its rows by fact. */
export const roundSaid = (l, file) => { const r = Object.entries(l.setAsideRows || {}).sort(([a], [b]) => byCodePoint(a, b));
  return `round: ${l.library}: the Figma leg after the draw${l.set ? `, the ${l.set} set` : ''}${l.partial ? ' (part of it: never a base or a reading)' : ''}, ${l.same} the same of ${l.of}${l.strictly == null ? '' : `, ${l.strictly} strictly`}, ${l.setAside} with what the library holds back set aside${r.length ? ` (${r.map(([g, n]) => `${g} ${n}`).join(', ')})` : ''} (${l.stale} stale), appended to ${file}`; };
/* The library's own sets, from its files: `panel`, its panel.json, else every component off the held-out set (a library
   with no panel is measured whole), and `held`, its held-out.json (`heldGiven` where that does not read). Never the run's
   flags: a held-out component drawn by name is never a panel line's. */
export function librarySets(home, folders, heldGiven = []) {
  let held = heldGiven || []; try { held = readHeldOut(home) || []; } catch { /* unreadable: what the run was given */ }
  let panel = null; try { panel = readPanel(home); } catch { /* unreadable: none, as a draw reads it */ }
  return { panel: panel || folders.filter((c) => !held.includes(c)), held };
}
/* The ledger sets a run's components go to (librarySets: the panel, `set` null, and the held-out set), each component
   in the one its library's files put it in, one in neither in none; `whole` where the run measured all of its set, else
   its line is `partial`: held to its base for what it measured, never a base or a set's reading (figmaBase, status.mjs
   ledgers). The draw's lines and the accept's both, so they never drift. Pure. → [{ set, names, whole }] */
export function ledgerSets(names, { panel = [], held = [] }) {
  const own = names.filter((c) => !held.includes(c) && panel.includes(c)), apart = names.filter((c) => held.includes(c));
  const whole = (ns, all) => all.length > 0 && all.every((c) => ns.includes(c));
  return [...(own.length ? [{ set: null, names: own, whole: whole(own, panel) }] : []), ...(apart.length ? [{ set: 'held-out', names: apart, whole: whole(apart, held) }] : [])];
}
/* A set's Figma ledger lines (lineOf, figmaRoundLines') marked `partial` where the set was not measured whole. Pure. */
export const setLines = (sets, lineOf) => sets.flatMap(({ set, names, whole }) => lineOf(names, set).map((l) => (whole ? l : { ...l, partial: true })));
/* A draw's Figma ledger: each set's line (setLines), held to the last round of its set from origin/main (`baseOf(set)`,
   figmaBase over the ledger read before this draw) by roundFlips, so a line names what it `owed` before it is
   appended, and appended once (`append(lines)`) in a finally: a throw in the flip check (a git merge-base that fails)
   never loses a completed draw's line; a line whose flips were not judged says so (`unjudged`, why) and is never a
   base, so no flip is forgotten through it (figmaBase). `excusedOf(line, base)` gives the trailers' excuses, `rowsOf`,
   `drawn` and `undrawn` are roundFlips'. Pure but for what it is given. → { lines, flipped (count), said: [line] } */
export async function drawLedger(sets, { lineOf, baseOf, excusedOf = async () => new Map(), drawn = null, undrawn = new Map(), rowsOf = () => null, append }) {
  const lines = setLines(sets, lineOf), said = [];
  let flipped = 0, judged = 0;
  try {
    for (const l of lines) {
      const base = baseOf(l.set);
      const r = roundFlips(l, base, { excused: await excusedOf(l, base), drawn, undrawn, rowsOf });
      said.push(...r.said, ...r.flipped);
      if (r.owed && r.owed.length) l.owed = r.owed;
      if (r.flipped.length) { flipped += r.flipped.length; said.push(`${l.library}: ${r.flipped.length} component(s) the same at the last round are not now: fix the drawing or revert the change, or name a meant move in a Figma-shape trailer`); }
      judged++;
    }
  } catch (e) {
    for (const l of lines.slice(judged)) l.unjudged = String((e && e.message) || e).split('\n')[0];
    throw Object.assign(e instanceof Error ? e : new Error(String(e)), { ledger: { lines, flipped, said } });
  } finally {
    // (appended once each line knows what it owes: a flipped round never becomes a base that forgets the flip)
    if (lines.length) append(lines);
  }
  return { lines, flipped, said };
}
export const figmaRoundLines = (label, m, { commit, date, at, set = null, route = null }) => roundLines(label, { legs: { figma: (m.legs || {}).figma || {} } }, { commit, date }).map(({ notStrict, ...l }) => ({ ...l, at, ...(route && { route }), ...(!set && notStrict && { notStrict }), ...(set && { set, mechanisms: l.mechanisms.map(({ components, ...g }) => g) }) }));

/* A fixed panel of components to measure a library on, so a trend compares the same components run to run: those
   already read from the toolkit's own rendering first (the measure so far stays comparable), then one page at a time
   in a fixed order (by a hash of the page's name), each page's next component by a hash of its folder, every published
   one before any hidden from publishing (a name with a part starting `.` or `_`, a building block), until n. Pure: the
   same library gives the same panel. [{ folder, page, hidden }] → [folder]. A `seed` salts the hash (a held-out set's draw,
   --make-held-out): another seed, another pick; none, the panel's own order. */
export function pickPanel(all, read, n = 30, seed = null) {
  const h = (s) => createHash('sha1').update(seed == null ? s : `${seed}:${s}`).digest('hex');
  const out = all.filter((c) => read.includes(c.folder)).map((c) => c.folder).sort().slice(0, n);
  for (const hidden of [false, true]) {
    const pages = new Map();
    for (const c of all.filter((x) => !out.includes(x.folder) && !!x.hidden === hidden).sort((a, b) => byCodePoint(h(a.folder), h(b.folder)))) pages.set(c.page || '', [...(pages.get(c.page || '') || []), c.folder]);
    const order = [...pages.keys()].sort((a, b) => byCodePoint(h(a), h(b)));
    for (let i = 0; out.length < n && order.some((p) => pages.get(p).length > i); i++) for (const p of order) if (out.length < n && pages.get(p)[i]) out.push(pages.get(p)[i]);
  }
  return out;
}
/* Accepted counts or causes kept to some components ({ leg: { component: x } }), and those merged back over the whole:
   a panel's check, diff and accept touch only its own components. */
export const scoped = (byLeg, only) => Object.fromEntries(Object.entries(byLeg || {}).map(([leg, cs]) => [leg, Object.fromEntries(Object.entries(cs).filter(([c]) => only.includes(c)))]));
export const merged = (whole, part, only) => { const out = scoped(whole, Object.keys(Object.assign({}, ...Object.values(whole || {}))).filter((c) => !only.includes(c))); for (const [leg, cs] of Object.entries(part)) out[leg] = { ...(out[leg] || {}), ...cs }; return out; };

/* The stale readings of a measure, by leg: { leg: [component] }; and an accept that keeps each one's accepted value (on
   its leg and every count derived from it, `<leg> left` and the rest) rather than dropping it. */
export const staleOf = (legs) => Object.fromEntries(Object.entries(legs).map(([leg, cs]) => [leg, Object.entries(cs).filter(([, x]) => x.rows && x.stale).map(([c]) => c)]).filter(([, l]) => l.length));
export const keepingStale = (was, now, stale) => { const out = { ...now }; for (const [k, prev] of Object.entries(was || {})) { const base = k.split(' ')[0]; for (const c of stale[base] || []) if (prev[c] !== undefined) out[k] = { ...(out[k] || {}), [c]: prev[c] }; } return out; };
/* The readings an accept keeps the accepted value of, by leg: the stale ones and those not measured now (a leg with no
   reading for a component still in the store, as when only the Figma leg was read: 2026-11-30, an accept wrote
   `"self": {}` and dropped every accepted self and second count of three libraries). A component gone from the store has
   no entry on any leg (measure walks the store), so its accepted values are dropped: deleting it from the library is how
   it leaves accepted.json. { leg: [component] } */
export const unmeasuredOf = (legs) => Object.fromEntries(Object.entries(legs).map(([leg, cs]) => [leg, Object.entries(cs).filter(([, x]) => !x.rows).map(([c]) => c)]).filter(([, l]) => l.length));
export const keptOf = (legs) => { const out = staleOf(legs); for (const [leg, l] of Object.entries(unmeasuredOf(legs))) out[leg] = [...(out[leg] || []), ...l]; return out; };
/* What an accept writes over what was accepted: today's counts (or causes), each reading kept by keptOf holding its
   accepted value, and for a panel every other component's left as it was. */
// (a leg measure did not build at all keeps every accepted count on it, and those derived from it: never dropped unread)
export const accepting = (was, now, legs, only) => { const out = keepingStale(was, now, keptOf(legs)); for (const [k, v] of Object.entries(was || {})) if (!(k.split(' ')[0] in legs) && !(k in out)) out[k] = v; return only ? merged(was, out, only) : out; };
/* How many accepted counts an accept keeps for components not measured now, by leg (base legs only). */
export const keptUnmeasured = (was, legs) => Object.fromEntries(Object.entries(unmeasuredOf(legs)).map(([leg, l]) => [leg, l.filter((c) => ((was || {})[leg] || {})[c] !== undefined).length]).filter(([, n]) => n));
/* Each component's causes, per leg, as --accept keeps them beside the counts (accepted-causes.json), so --diff can say
   which causes a count moved by. { leg: { component: { cause: rows } } } */
export const causesOf = (legs) => Object.fromEntries(Object.entries(legs).flatMap(([leg, cs]) => {
  const out = [[leg, Object.fromEntries(Object.entries(cs).filter(([, x]) => x.rows && !x.stale).map(([c, x]) => [c, causes(x.rows, x.combinations)]))]];
  const left = Object.entries(cs).filter(([, x]) => x.rows && !x.stale && x.left);
  if (left.length) out.push([`${leg} left`, Object.fromEntries(left.map(([c, x]) => [c, causes(x.left, x.combinations)]))]);
  // the strict count's causes: the rows', each gap's rows left to code, each rule's fields assisted
  const tagged = Object.entries(cs).filter(([, x]) => x.rows && !x.stale && x.assisted);
  const strictOf = (x) => { const o = causes(x.rows, x.combinations); for (const r of x.left || []) { const k = `${leftLabel(r.gap)}: ${r.gap}`; o[k] = (o[k] || 0) + 1; } for (const [rule, l] of Object.entries(x.assisted || {})) o[`assisted: ${rule}`] = l.length; for (const u of x.unsaid || []) o[`unsaid: ${u.kind}`] = (o[`unsaid: ${u.kind}`] || 0) + 1; return o; };
  if (tagged.length) out.push([`${leg} strict`, Object.fromEntries(tagged.map(([c, x]) => [c, strictOf(x)]))]);
  return out;
}));

/* The measure now against the accepted one, component by component: every count that moved, either way, largest first,
   with the causes it moved by where the accept kept them; a leg's total is over the components measured both times, so
   a component newly read or no longer read is said apart, never folded into the trend. Lines to print. */
export function diff(now, accepted = {}, nowCauses = {}, accCauses = {}) {
  const out = [];
  for (const leg of [...new Set([...Object.keys(accepted), ...Object.keys(now)])]) {
    const a = accepted[leg] || {}, n = now[leg] || {};
    const comps = [...new Set([...Object.keys(a), ...Object.keys(n)])];
    if (!comps.length) continue;
    const both = comps.filter((c) => a[c] !== undefined && n[c] !== undefined);
    const same = (x, y) => JSON.stringify(Object.entries(x || {}).sort()) === JSON.stringify(Object.entries(y || {}).sort());
    const shifted = (c) => a[c] === n[c] && (accCauses[leg] || {})[c] && (nowCauses[leg] || {})[c] && !same(accCauses[leg][c], nowCauses[leg][c]);
    const moved = comps.filter((c) => a[c] !== n[c] || shifted(c)).map((c) => ({ c, was: a[c], is: n[c], d: (n[c] ?? 0) - (a[c] ?? 0) })).sort((x, y) => Math.abs(y.d) - Math.abs(x.d) || byCodePoint(x.c, y.c));
    const fell = moved.filter((x) => x.was !== undefined && x.is !== undefined && x.d < 0).length, rose = moved.filter((x) => x.was !== undefined && x.is !== undefined && x.d > 0).length;
    const sum = (o) => both.reduce((s, c) => s + o[c], 0);
    const newly = comps.filter((c) => a[c] === undefined).length, gone = comps.filter((c) => n[c] === undefined).length;
    const d = sum(n) - sum(a);
    out.push(`${leg}: ${sum(a)} → ${sum(n)} (${d > 0 ? '+' : ''}${d}) over the ${both.length} measured both times; ${fell} fell, ${rose} rose${newly ? `; ${newly} newly measured` : ''}${gone ? `; ${gone} not measured now` : ''}`);
    for (const x of moved) {
      out.push(x.was === undefined ? `  ${x.c}: newly measured at ${x.is}` : x.is === undefined ? `  ${x.c}: accepted at ${x.was}, not measured now` : !x.d ? `  ${x.c}: ${x.was} → ${x.is}, its causes changed` : `  ${x.c}: ${x.was} → ${x.is} (${x.d > 0 ? '+' : ''}${x.d})`);
      const ac = (accCauses[leg] || {})[x.c], nc = (nowCauses[leg] || {})[x.c];
      if (!ac || !nc) continue;
      for (const [k, dk] of [...new Set([...Object.keys(ac), ...Object.keys(nc)])].map((k) => [k, (nc[k] || 0) - (ac[k] || 0)]).filter(([, dk]) => dk).sort((p, q) => Math.abs(q[1]) - Math.abs(p[1]) || byCodePoint(p[0], q[0]))) out.push(`    ${dk > 0 ? '+' : ''}${dk}  ${k}`);
    }
  }
  return out;
}

/* The accessibility leg, said beside the headline and never in it (the round trip's counts are the contract's): each
   reading from code, the browser leg's and the self leg's, its combinations' accessibility trees and Tab stops (from-code's
   `a11y`, parity/ax.mjs a11yRead) judged against the specs (axe-core, Tab, the combination's states) and the knowledge base's kind of the component's
   name (ax.mjs judge). A component no kind is named for is judged by the specs alone and its kind counted unmeasured;
   one read before the leg is unmeasured (§D 15). `readings` { leg: dir },
   `folders` the scope. `waiversOf(folder)` gives its parity mapping's waivers, a variant's own under its name. Returns { leg: { met, judged, rows: { rule: n }, noKind, noFact: { kind: n }, unread, elsewhere, look, waived, failing: [folder] } }. Tested by
   test-eval.mjs. */
export async function accessibilityOf(readings, folders, contractOf = () => null, waiversOf = () => null) {
  const AX = await import('../parity/ax.mjs'), { a11yWaiver } = await import('../parity/waivers.mjs'), blocks = AX.blocks(), out = {};
  for (const [leg, dir] of Object.entries(readings)) {
    const o = out[leg] = { met: 0, judged: 0, rows: {}, noKind: 0, unread: 0, failing: [], noFact: {}, elsewhere: 0, look: 0, waived: 0 };
    for (const f of folders) {
      let r; try { r = JSON.parse(fs.readFileSync(path.join(dir, `${f}.json`), 'utf8')); } catch { continue; }
      const kind = AX.kindOf((contractOf(f) || {}).component || f, blocks) || AX.kindOf(f, blocks);
      // (its tree is recorded all the same; with no KB fact to hold it to, unmeasured, listed by the kind its name names)
      if (!Array.isArray(r.a11y)) { o.unread++; continue; }
      // (the spec's rules run on every reading; the kind's only where a knowledge-base page names it, else counted unmeasured)
      if (!kind) { o.noKind++; const k = AX.slugOf((contractOf(f) || {}).component || f); o.noFact[k] = (o.noFact[k] || 0) + 1; }
      // (what ax.mjs judges elsewhere, an item whose context is its container's, a kind that takes no node, is counted beside)
      const aside = [];
      // (a row the mapping's a11y: waiver excuses at its combination is waived, as the run waives it: waivers.mjs a11yWaiver)
      const declared = waiversOf(f), rows = r.a11y.flatMap((x) => (x.unread ? [{ rule: 'unread' }] : AX.judge(x, kind ? blocks[kind] : null, x.when, aside)
        .filter((row) => !(declared && row.rule !== 'unmeasured' && a11yWaiver(declared, x.when, row.rule) && ++o.waived))));
      o.elsewhere += aside.length;
      o.judged++;
      // (what axe could not decide is counted apart, needing a look, and never makes a component failing: AX.splitRows)
      const { blocking, look } = AX.splitRows(rows);
      o.look += look.length;
      if (!blocking.length) { o.met++; continue; }
      o.failing.push(f);
      for (const x of blocking) o.rows[x.rule] = (o.rows[x.rule] || 0) + 1;
    }
  }
  return out;
}
export const accessibilityLine = (label, leg, o) => `${label} ${leg} accessibility: ${o.met} of ${o.judged} judged break no rule at any combination read${Object.keys(o.rows).length ? `; rows ${Object.entries(o.rows).sort((p, q) => q[1] - p[1] || byCodePoint(p[0], q[0])).map(([k, n]) => `${n} ${k}`).join(', ')} (${o.failing.slice(0, 5).join(', ')}${o.failing.length > 5 ? ', …' : ''})` : ''}${o.noKind ? `; kind unmeasured for ${o.noKind}, no KB fact for ${Object.entries(o.noFact).map(([k, n]) => (n > 1 ? `${k} ×${n}` : k)).join(', ')}` : ''}${o.unread ? `; unmeasured ${o.unread} read before the accessibility leg` : ''}${o.waived ? `; ${o.waived} waived (the mapping's a11y: waivers)` : ''}${o.look ? `; ${o.look} need a look (axe could not decide)` : ''}${o.elsewhere ? `; ${o.elsewhere} judged elsewhere (an item whose context is its container's, a kind that takes no node)` : ''}`;

export function report(label, { legs }, fields, byCause) {
  for (const [leg, cs] of Object.entries(legs)) {
    const m = Object.entries(cs).filter(([, x]) => x.rows), skipped = Object.entries(cs).filter(([, x]) => x.skipped);
    // (the causes, rows and rows left to code the headline counts are the readings not stale: a stale one is not measured)
    const fresh = m.filter(([, x]) => !x.stale), rows = fresh.flatMap(([, x]) => x.rows);
    const all = Object.keys(cs).length, old = m.filter(([, x]) => x.stale), nc = fresh.reduce((a, [, x]) => a + Object.keys(causes(x.rows, x.combinations)).length, 0);
    // strict beside assisted: the components the same only with a field taken from the design, by the rule that took it
    // (a component under two rules is said under each), and those read before the tags, never known strictly
    const assisted = {};
    for (const [, x] of m.filter(([, y]) => isSame(y) && y.assisted)) for (const rule of Object.keys(x.assisted || {})) assisted[rule] = (assisted[rule] || 0) + 1;
    const byRule = Object.entries(assisted).sort((p, q) => q[1] - p[1] || byCodePoint(p[0], q[0])).map(([r, k]) => `${k} assisted by ${r}`);
    const untagged = m.filter(([, x]) => x.untagged).length;
    // (beside it, the fields not scored: the complement's and the input echoes, as counts over every reading measured)
    const fieldsIn = (k) => m.reduce((a, [, x]) => a + Object.values(x[k] || {}).reduce((b, l) => b + l.length, 0), 0);
    const [nc0, ni] = [fieldsIn('complement'), fieldsIn('input')];
    // (and the rows a placed component's own reading counts, counted there: ownedRows)
    const no = m.reduce((a, [, x]) => a + (x.owned || []).length, 0);
    const unscored = [nc0 && `${nc0} complement field${nc0 === 1 ? '' : 's'}`, ni && `${ni} input echo${ni === 1 ? '' : 'es'}`, no && `${no} row${no === 1 ? '' : 's'} a placed component's own reading counts`].filter(Boolean);
    const gaps = {};
    for (const [, x] of fresh) for (const r of x.left || []) gaps[r.gap] = (gaps[r.gap] || 0) + 1;
    // (rows left to code, and apart from them the rows only the library's stored file holds, Figma's: each said by its gap)
    // (and the rows on a field the Figma leg's drawing does not draw, geometry.mjs UNDRAWN)
    const tally = (keep, said) => { const e = Object.entries(gaps).filter(([g]) => keep(g)); return e.length ? `${e.reduce((a, [, k]) => a + k, 0)} rows ${said} (${e.sort((p, q) => q[1] - p[1] || byCodePoint(p[0], q[0])).map(([g, k]) => `${g} ${k}`).join(', ')})` : null; };
    const isStored = (g) => g in STORED_GAPS, isUndrawn = (g) => g in UNDRAWN;
    const byGap = [tally((g) => !isStored(g) && !isUndrawn(g), 'left to code'), tally(isStored, 'the library\'s stored file holds'), tally(isUndrawn, 'not drawn by the Figma leg')].filter(Boolean).join('; ');
    // (and the instances of components the library does not hold: those drawn open are compared, those left closed are
    // what inside-foreign and foreign-own excuse, so a library's skew towards one shows)
    // (with no library to hold them to, none is counted: said so)
    const fo = m.filter(([, x]) => x.foreign), foreign = fo.some(([, x]) => x.foreign.none) ? '; another library\'s instances not counted (no library)' : fo.length ? `; another library's instances ${fo.reduce((a, [, x]) => a + x.foreign.open, 0)} drawn open, ${fo.reduce((a, [, x]) => a + x.foreign.closed, 0)} left closed` : '';
    console.log(`${label} ${leg}: ${m.length && untagged === m.length ? `not known strictly; ${m.filter(([, x]) => isSame(x)).length} of ${all} the same counting guesses` : `strictly ${m.filter(([, x]) => isStrict(x)).length} of ${all} the same; ${m.filter(([, x]) => isSame(x)).length} counting guesses`}${byRule.length ? ` (${byRule.join(', ')})` : ''}${unscored.length ? `; not scored: ${unscored.join(', ')}` : ''}${identifiedNote(m)}${unsaidNote(m)}${untagged ? `; ${untagged} untagged, not known strictly (read before assist tags, or the Figma leg, whose drawer is not tagged)` : ''}; ${m.filter(([, x]) => isSameApartFromForeign(x)).length} the same apart from another library's insides; ${m.filter(([, x]) => isSameApartFromLibrary(x)).length} the same apart from what the library holds back; measured ${m.length - old.length} of ${all}; ${nc} causes, ${rows.length} differing rows${byGap ? `; ${byGap}` : ''}${foreign}${m.some(([, x]) => typeof x.predicted === 'number' && x.predicted) ? `; ${m.reduce((a, [, x]) => a + (typeof x.predicted === 'number' ? x.predicted : 0), 0)} combinations predicted, not read (in ${m.filter(([, x]) => typeof x.predicted === 'number' && x.predicted).length})` : ''}${m.some(([, x]) => x.predicted === 'unknown') ? `; ${m.filter(([, x]) => x.predicted === 'unknown').length} not saying what was predicted (read before it was said, or a self-check that failed)` : ''}${old.length ? `; stale ${old.length}, not measured (${[...new Set(old.map(([, x]) => x.stale))].join('; ')})` : ''}${skipped.length ? `; ${skipped.length} not measured (${[...new Set(skipped.map(([, x]) => x.skipped))].join('; ')})` : ''}`);
    for (const e of notStrictOf(m)) console.log(`  not strict: ${e.name} · ${notStrictWhy(e)}`);
    for (const [c, x] of m) if (x.cut) console.log(`  ${c}: ${x.cut} combination(s) past the first ${x.combinations} not compared`);
    // (under a push, the readings held to the toolkit they were read on: counted, each pin and what moved said, never a
    // refusal; read again on today's toolkit (--refresh, run unpinned) to move the pin)
    const pinnedNow = m.filter(([, x]) => x.pinned);
    if (pinnedNow.length) console.log(`  ${pinnedNow.length} pinned, the project's own inputs unchanged (info: --refresh on today's toolkit moves the pin): ${pinnedNow.slice(0, 3).map(([c, x]) => `${c} (${x.pinned})`).join('; ')}${pinnedNow.length > 3 ? '; …' : ''}`);
    // (and each field the compare left out by what one side does not state, roundTrip's `notCompared`: said, never a
    // skip no one reads)
    for (const [c, x] of m) for (const n of x.notCompared || []) console.log(`  ${c}: not compared: ${n}`);
    // (and each parent whose parts were compared by their share of it: its own size on each side, hugging on both, is no row)
    for (const [c, x] of m) for (const n of x.restated || []) console.log(`  ${c}: restated: ${n}`);
    // (the code leg's combinations its mapping did not render, never rows; the design axes no code prop was joined to)
    const sk = m.filter(([, x]) => x.skippedCombinations), un = m.filter(([, x]) => x.unmatched);
    if (sk.length) console.log(`  ${m.filter(([, x]) => isSameApartFromSkipped(x)).length} the same apart from ${sk.reduce((a, [, x]) => a + x.skippedCombinations, 0)} combination(s) the mapping skips with why (${sk.length} component(s) skip some)`);
    for (const [c, x] of un) console.log(`  ${c}: no code prop joined to ${x.unmatched.join(', ')}`);
    // (the design values the code was not driven to, by why, each a row counted above)
    const why = {};
    for (const r of rows) if (r.unoffered) why[r.cause] = (why[r.cause] || 0) + 1;
    if (Object.keys(why).length) console.log(`  ${Object.values(why).reduce((a, n) => a + n, 0)} design value(s) the code was not driven to: ${Object.entries(why).sort((a, b) => b[1] - a[1] || byCodePoint(a[0], b[0])).map(([c, n]) => `${c} ${n}`).join(', ')}`);
    if (byCause) for (const [c, k, n] of m.flatMap(([c, x]) => Object.entries(causes(x.rows, x.combinations)).map(([k, n]) => [c, k, n])).sort((a, b) => b[2] - a[2])) console.log(`  ${String(n).padStart(4)}  ${c}: ${k}`);
    if (!fields) continue;
    const by = {};
    for (const r of rows) by[fieldOf(r.at)] = (by[fieldOf(r.at)] || 0) + 1;
    for (const [f, n] of Object.entries(by).sort((a, b) => b[1] - a[1])) console.log(`  ${String(n).padStart(4)}  ${f}`);
  }
}

/* to-figma.mjs with these arguments: { out, ok }. */
/* The screens leg (S2c): a project's screens remade in Figma from its stored screens, each from clean library instances
   (to-figma.mjs --screen, screenContract), read back by id (the snapshot plugin's SCREENS = [ids]) and compared, part
   by part, with the stored screen it was drawn from. It draws into a copy of the screens file only: a file the project
   registers (its library or screens file) is production, refused unless the screens skill passes its in-place ask
   (--in-place, the user's ruling, 2026-12-11). The reference is the stored screens as committed now, or at a git
   revision (--reference <rev>: a snapshot taken after a library swap can hold slot fills fallen back to their default). */
export function screensAt(where, rev = null) {
  const { readScreens } = req('../snapshot/store.cjs');
  if (!rev) return readScreens(where.paths.screens);
  if (!where.repo) throw new Error('--reference reads the stored screens at a git revision, and this project names no repo');
  // (./: the path from where.repo, a project folder inside a larger repo too)
  const rel = `./${path.relative(where.repo, where.paths.screens)}`;
  const git = (args) => execFileSync('git', ['-C', where.repo, ...args], { encoding: 'utf8', maxBuffer: 1 << 28 });
  return git(['ls-tree', '-d', '--name-only', `${rev}:${rel}`]).split('\n').filter(Boolean).flatMap((id) => {
    let j; try { j = JSON.parse(git(['show', `${rev}:${rel}/${id}/figma.json`])); } catch { return []; }
    return [{ id, name: j.name, page: j.page, figmaId: j.id, devStatus: j.devStatus, tree: j.tree }];
  });
}
/* One screen read back against the one it was drawn from, by the one comparer (to-figma roundTrip, as the Figma leg
   compares a component): both trees read as contracts the same way (screenContract), each row a place where the drawing
   differs from the stored screen. */
export async function compareScreen(stored, read, { handWords = [] } = {}) {
  const { screenContract, roundTrip } = await import('./to-figma.mjs');
  // (the read back held to where the stored read stopped: a layer the store marked `cut` (its children past the walk's cap,
  // snapshot 0.133.0) keeps none of its read-back layers; a reference older than the mark is cut at its plugin's cap, 12)
  const cap = (stored.tree && stored.tree.cap) || 12;
  const cut = (st, rd, d = 0) => { if (!rd) return rd; if ((st && st.cut) || (d >= cap && !(st && (st.children || []).length))) { const { children, ...own } = rd; return own; } if (!rd.children) return rd; const seen = {}; return { ...rd, children: rd.children.map((c) => { const k = seen[c.name] = (seen[c.name] ?? -1) + 1; const sc = st && (st.children || []).filter((x) => x.name === c.name)[k]; return cut(sc, c, d + 1); }) }; };
  // (both sides whole, keepAll: what the drawing left to the library inside an instance is compared too, so a change the
  // original made there by hand comes back as a row, listed below as its hand override, never lost)
  const back = screenContract({ ...stored, tree: cut(stored.tree, read) }, { keepAll: true });
  const r = roundTrip(screenContract(stored, { keepAll: true }), back);
  const handMade = screenContract(stored).handMade || {};
  // a library layer the drawing shows and the stored screen lacks, inside an instance (no slot between): the original hid
  // it by hand, with no property of the component's to say so, a custom override the clean drawing does not carry. Its
  // row is listed apart (`overrides`), for a person to rule on, never counted as the drawing's difference
  const an = back.anatomy || {};
  // (never under an instance whose props differ: a boolean drawn otherwise shows or hides its layers, the drawing's row)
  const propsDiffer = new Set(r.rows.filter((x) => /\.with\./.test(x.at)).map((x) => x.at.slice(0, x.at.indexOf('.with.'))));
  const byHand = (at) => { for (let x = an[at] && an[at].parent; x && an[x]; x = an[x].parent) { if (an[x].kind === 'slot') return false; if (an[x].kind === 'instance') return !propsDiffer.has(x); } return false; };
  const overrides = r.rows.filter((x) => x.library == null && x.drawn && typeof x.drawn === 'object' && x.drawn.kind && byHand(x.at));
  // (a field of a layer in a library instance the drawing left to the library (screenContract's handMade): where the
  // original differs, its change made by hand, not drawn, listed, never blocking)
  const visual = r.rows.filter((x) => !overrides.includes(x) && (() => { const i = x.at.indexOf('.'); if (i < 0) return false; const id = x.at.slice(0, i), f = x.at.slice(i + 1).split('.')[0]; return (handMade[id] || []).includes(f); })());
  // (words the drawing refused, `handWords`: set by hand on a text no text prop of its component drives, the drawn
  // layer's reference read live; listed, never a row (the user's ruling, 2026-12-12))
  const hand = new Set(handWords || []);
  const words = r.rows.filter((x) => !overrides.includes(x) && !visual.includes(x) && /\.content$/.test(x.at) && hand.has(x.at.slice(0, -'.content'.length)));
  return { rows: r.rows.filter((x) => !overrides.includes(x) && !visual.includes(x) && !words.includes(x)), overrides: [...overrides.map((x) => ({ at: x.at, override: 'a library layer hidden by hand: no property of its component hides it' })), ...visual.map((x) => ({ at: x.at, override: 'a visual change by hand on a library instance: no property of its component sets it, not drawn', original: x.library, library: x.drawn })), ...words.map((x) => ({ at: x.at, override: 'words set by hand on a library text no text property of its component drives, not drawn', original: x.library, library: x.drawn }))], combinations: r.combinations };
}
// (why a drawing did not happen: its refusal or failure line, never the cloud's cost line after it)
const whyNot = (out) => { const ls = out.trim().split('\n'); return ls.find((l) => /^(refused|failed|Error)\b|^\S*Error:/.test(l)) || ls.filter((l) => !/^cloud: \d+ call/.test(l)).pop() || ls.pop(); };
/* Two readings of one template's instance laid together: every layer either holds, matched by name and which of its
   same-named siblings it is, a layer only the second holds placed before the next layer both hold, else last. The first's own
   values stand where both hold a layer. */
export function unionTree(a, b) {
  if (!b) return a;
  const ac = a.children || [], bc = b.children || [];
  if (!bc.length) return a;
  const key = (list) => { const seen = {}; return list.map((c) => `${c.name}\0${seen[c.name] = (seen[c.name] ?? -1) + 1}`); };
  const ak = key(ac), bk = key(bc), out = ac.map((c, i) => { const j = bk.indexOf(ak[i]); return j >= 0 ? unionTree(c, bc[j]) : c; }), outK = [...ak];
  bk.forEach((k, j) => { if (outK.includes(k)) return; const next = bk.slice(j + 1).find((x) => ak.includes(x)); const at = next ? outK.indexOf(next) : out.length; out.splice(at, 0, bc[j]); outK.splice(at, 0, k); });
  return { ...a, children: out };
}
/* How many drawn screens one read back asks for. */
export const READ_BATCH = 2;
export async function drawScreens(where, label, into, { reference = null, inPlace = false, redrawTemplates = false, pictures = null, exists = null, named = null, templateProps = null, library = null, only = [], run = toFigma, readBack = null, saveVersion = null, log = console.log } = {}) {
  if (redrawTemplates && inPlace) return { refused: '--redraw-templates rebuilds a template with content, which drops its instances\' overrides: in a copy only, never with --in-place' };
  const { screenTargetRefusal } = await import('./to-figma.mjs');
  { const no = screenTargetRefusal(where, label, into, { inPlace }); if (no) return { refused: no }; }
  const all = screensAt(where, reference).filter((s) => s.tree && (!only.length || only.includes(s.id)));
  if (!all.length) return { refused: `no stored screen with a tree to draw${only.length ? ` among ${only.join(', ')}` : ''}${reference ? ` at ${reference}` : ''}` };
  const { screenContract } = await import('./to-figma.mjs');
  // in place (the skill's ask): a version saved first, the way back if the person rejects the outcome
  // (drawn in place only once a version is saved: to-figma's own --in-place refuses unless this run says it saved one)
  if (inPlace && !saveVersion) return { refused: 'a screen is drawn in place only once a version of the file is saved, and this run cannot save one' };
  if (inPlace) { const v = await saveVersion(`Before the screens leg, ${new Date().toISOString().slice(0, 16)}`); log(`saved a version of ${into} first: ${v}`); process.env.TOOLKIT_SCREEN_VERSION_SAVED = '1'; }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'screens-'));
  const drawn = [], failed = [];
  // templates first: a screen built as an instance of the screens file's own component (its template, its main
  // `_`-named or the library's no name) is drawn from every layer its screens' instances show (unionTree), into the
  // main's own id where the file holds it empty (to-figma refuses one with content), else as a new component. Each
  // screen then shows its own layers on its instance and hides the rest
  const { hiddenFromPublishing } = await import('./layers.mjs');
  const templates = new Map();
  for (const s of all) for (const n of s.tree.children || []) if (n.type === 'INSTANCE' && n.instanceOfId && hiddenFromPublishing(String(n.instanceOf || n.name)) && !templates.has(n.instanceOfId)) templates.set(n.instanceOfId, { name: String(n.instanceOf).split(' / ')[0], node: n, from: s.id, uses: [] });
  for (const s of all) for (const n of s.tree.children || []) if (n.type === 'INSTANCE' && templates.has(n.instanceOfId)) templates.get(n.instanceOfId).uses.push({ s, n });
  // (a file that does not hold the screens' frames or templates yet, an empty one: each drawn new, a template as a new
  // component, and the screens' instances of it placed from that new main)
  const missingIds = new Set(exists ? await exists([...templates.keys(), ...all.map((s) => s.figmaId).filter(Boolean)]).then((found) => [...templates.keys(), ...all.map((s) => s.figmaId)].filter((x) => x && !found.includes(x))) : []);
  const newMains = new Map();
  // (what drawing each template said: a binding Figma refused there is its screens' too)
  const templateNotes = [];
  // (a template a run before drew new in this file, found by its name: placed from there, drawn into again only with
  // --redraw-templates, never drawn new a second time)
  const drawnBefore = named ? await named([...templates].filter(([id]) => missingIds.has(id)).map(([, t]) => t.node.name)) : {};
  for (const [id, t] of templates) if (missingIds.has(id) && drawnBefore[t.node.name]) { newMains.set(id, drawnBefore[t.node.name]); missingIds.delete(id); }
  try {
    for (const [id, t] of templates) {
      const file = path.join(tmp, `template-${id.replace(/\W/g, '_')}.json`);
      // the template's layers as its screens built on it: every layer any of its screens' instances shows, each case
      // (a list and its empty state) side by side, as the original template held them; each screen then shows its own
      // and hides the rest by hand (to-figma keeps a template's instance whole)
      const { instanceOf, instanceOfId, instanceOfKey, props, overrides, exposed, ...own } = t.uses.reduce((u, x) => unionTree(u, x.n), t.node);
      let tree = { ...own, type: 'FRAME' };
      if (t.uses.length > 1) log(`template ${t.name}: drawn from the ${t.uses.length} screens built on it, every layer one of them shows`);
      // (its pictures: each of its screens', under its instance, rebased onto the template; one place taken once)
      const pics = [], seenAt = new Set();
      if (pictures) for (const { s: sc, n } of t.uses) {
        const kids = sc.tree.children || [], i = kids.indexOf(n), k = kids.slice(0, i).filter((c) => c.name === n.name).length;
        if (i < 0 || !sc.figmaId) continue;
        for (const p of (await pictures(sc.figmaId)).filter((p) => p.at[0][0] === n.name && p.at[0][1] === k)) { const at = p.at.slice(1), key = JSON.stringify(at); if (!seenAt.has(key)) { seenAt.add(key); pics.push({ ...p, at }); } }
      }
      fs.writeFileSync(file, JSON.stringify({ ...screenContract({ name: t.name.split('/').pop(), page: '', figmaId: id, tree: { ...tree, name: t.node.name, type: 'FRAME' } }), ...(pics.length && { pictures: pics }), ...(t.name.includes('/') && { screenPage: t.name.slice(0, t.name.lastIndexOf('/')) }), templateProps: await (async () => {
        // (the template's own properties, read from the screens file; none read, none guessed from a screen's values: its
        // screens' booleans are then said unset, never given a default the template never had)
        const got = templateProps && await templateProps(id);
        if (got) return got;
        const asked = [...new Set(t.uses.flatMap(({ n }) => Object.entries(n.props || {})).filter(([, v]) => typeof v === 'boolean').map(([k]) => k))];
        if (asked.length) console.log(`templates: ${t.name}'s properties were not read, so its screens' booleans (${asked.join(', ')}) are not set`);
        return {};
      })() }));
      if (newMains.has(id) && !redrawTemplates) { log(`template ${t.name}: placed from the one drawn before in this file (${newMains.get(id)})`); continue; }
      const r = run([file, '--run', '--project', label, '--into', into, ...(library ? ['--library', library] : []), ...(missingIds.has(id) ? ['--screen', 'new', '--template'] : ['--screen', newMains.get(id) || id, ...(redrawTemplates ? ['--redraw-template'] : [])])]);
      const made = (/drawn screen (\S+)/.exec(r.out) || [])[1];
      if (r.ok && made && missingIds.has(id)) newMains.set(id, made);
      let tm = []; try { tm = JSON.parse((/screen missing: (.*)/.exec(r.out) || [])[1] || '[]'); } catch { /* said in out */ }
      templateNotes.push(...tm);
      if (r.ok && /drawn screen/.test(r.out)) log(`template ${t.name}: drawn from ${t.from}${tm.length ? `; not drawn from the library: ${tm.slice(0, 6).join(', ')}${tm.length > 6 ? ` (and ${tm.length - 6} more)` : ''}` : ''}`);
      else log(`template ${t.name}: left as it is: ${whyNot(r.out)}`);
    }
    for (const s of all) {
      const file = path.join(tmp, `${s.id}.json`);
      const pics = pictures && s.figmaId ? await pictures(s.figmaId) : [];
      const sc = screenContract(s);
      if (newMains.size && sc.localMains) sc.localMains = Object.fromEntries(Object.entries(sc.localMains).map(([k, v]) => [k, newMains.get(v) || v]));
      fs.writeFileSync(file, JSON.stringify({ ...sc, ...(pics.length && { pictures: pics }), ...(s.page && { screenPage: s.page }) }));
      const t = Date.now();
      const r = run([file, '--run', '--project', label, '--into', into, ...(library ? ['--library', library] : []), '--screen', s.figmaId && !missingIds.has(s.figmaId) ? s.figmaId : 'new', ...(inPlace ? ['--in-place'] : [])]);
      const id = (/drawn screen (\S+)/.exec(r.out) || [])[1];
      let missing = []; try { missing = JSON.parse((/screen missing: (.*)/.exec(r.out) || [])[1] || '[]'); } catch { /* said in out */ }
      let handWords = []; try { handWords = JSON.parse((/screen hand words: (.*)/.exec(r.out) || [])[1] || '[]'); } catch { /* said in out */ }
      if (r.ok && id) { drawn.push({ screen: s, id, missing, handWords, ms: Date.now() - t }); log(`${s.id}: drawn in ${((Date.now() - t) / 1000).toFixed(1)}s${missing.length ? `, ${missing.length} not drawn from the library` : ''}`); }
      else { failed.push({ screen: s.id, why: whyNot(r.out) }); log(`${s.id}: not drawn: ${whyNot(r.out)}`); }
    }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  // read back, all at once by id, and compared
  const results = [];
  if (drawn.length && readBack) {
    // (in batches: a whole file's screens read in one call ran past Figma's execution deadline in its cloud, 54 screens,
    // 2026-12-11, every drawing done and none compared)
    const payload = { screens: [], _meta: { notFound: [] } }, unreadWhy = new Map();
    for (let i = 0; i < drawn.length; i += READ_BATCH) {
      // (a batch Figma does not answer in time: its screens unread, said, the rest read on; six of a project's larger
      // screens outran the bridge's ten minutes and the run was lost, 2026-12-11)
      const ids = drawn.slice(i, i + READ_BATCH).map((d) => d.id);
      let part = null; try { part = await readBack(ids); } catch (e) { for (const id of ids) unreadWhy.set(id, String(e && e.message || e).split('\n')[0].slice(0, 160)); continue; }
      payload.screens.push(...((part && part.screens) || [])); payload._meta.notFound.push(...((part && part._meta && part._meta.notFound) || []));
    }
    const notFound = (payload && payload._meta && payload._meta.notFound) || [];
    for (const d of drawn) {
      const back = ((payload && payload.screens) || []).find((x) => x.id === d.id);
      if (!back || !back.tree) { results.push({ screen: d.screen.id, frame: d.id, unread: unreadWhy.get(d.id) || (notFound.includes(d.id) ? 'not found at a page\'s top' : 'no tree read back'), missing: d.missing }); continue; }
      const c = await compareScreen(d.screen, back.tree, { handWords: d.handWords });
      // (a binding Figma will not take on that layer, its value drawn in its place and said by the drawing: listed apart
      // as Figma's, never as the drawing's difference (a text's maxWidth))
      const refusedHere = (w) => typeof w.library === 'string' && typeof w.drawn === 'number' && [...d.missing, ...templateNotes].some((m) => m.startsWith(`${w.library} on `) && m.includes(`'s ${w.at.split('.').pop()} (`) && m.includes(`its value ${w.drawn} drawn unbound`));
      const figmaRefused = c.rows.filter(refusedHere);
      results.push({ screen: d.screen.id, frame: d.id, ...c, rows: c.rows.filter((w) => !figmaRefused.includes(w)), ...(figmaRefused.length && { figmaRefused }), missing: d.missing });
    }
  }
  return { into, reference, drawn: drawn.length, failed, results };
}

/* Why a to-figma run failed: its output's last line, past the cloud's cost lines (lend.mjs COST_LINE). The run's stderr
   follows its stdout in `out`, so a lend's cost line, said on stderr, came after a refusal said on stdout, and the
   refusal was dropped: "not drawn — cloud: 1 call(s), …" with no why (report 59780263; figma-standard rule 63). */
export const whyOf = (out) => { const ls = String(out || '').trim().split('\n'), why = ls.filter((l) => !COST_LINE.test(l)).pop(); return why === undefined ? ls.pop() : why; };
const toFigma = (args) => { try { return { out: execFileSync('node', [path.join(HERE, 'to-figma.mjs'), ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }), ok: true }; } catch (e) { return { out: `${e.stdout || ''}${e.stderr || ''}`, ok: false }; } };

/* contract → to-figma → the scratch file → the snapshot's walk and derive → contract, per component: to-figma's own
   --verify reads it back and writes <component>.roundtrip.json beside the contract it was given. The library file's keys
   are looked up once for the run (to-figma --lookup); each step's time is logged and noted (timesFile: the machine's, apart from taken.json and the project's folder). With
   `keepUnchanged`, a component whose contract, inputs (figmaInputs) and file drawn into are its last drawing's keeps
   that reading, unless it is stale, lacks geometry, or places (at any depth) a component drawn again in this run. Opt-in:
   the library file itself is not keyed (the plugin API gives no version of it), so a change made there since is seen
   only by drawing again. `run` is to-figma (a fake in the tests). `drawnNow` (a Set) gets each drawn and read back this
   round, `undrawn` (a Map) why each tried and not was not, its retry's answer the last (roundFlips says it).
   `fallBack` (cloudFallBack's answer, given where the probe passed the bridge with a warning): on the first pass, a
   drawing one of whose imports went unanswered on its retry too stops the run on the bridge and returns 'cloud' where
   the cloud can reach the file ({ cloud: true }), as chooseRoute sent such a bridge to the cloud before the probe passed
   it; where it cannot ({ why }), the run goes on on the bridge and says "cloud not tried: <why>", once. */
export function draw(where, label, into, only, { retry = true, keepUnchanged = false, run = toFigma, looked = null, settings = drawSettings(libraryOf(label)), runLookup = null, drawnNow = null, undrawn = null, fallBack = null } = {}) {
  const dir = path.join(where.projectDir, 'round-trip');
  fs.mkdirSync(dir, { recursive: true });
  let fails = 0;
  // a drawing an import went unanswered in measures the library's silence, not the translation: its last reading stays,
  // and it is drawn once more after the rest
  const unanswered = [];
  // (and refusals where Figma answered neither the read nor the read after it, to-figma's NOT_ANSWERING, counted apart:
  // three in a row stop the run, the retry pass stops at the first; a frozen Figma cost some 140 s a component, unstopped)
  let deaf = 0;
  // a page that holds what this tool did not record (to-figma's PAGE_HOLDS refusal) is that page's state, not the draw's
  // failing: said, exit 1, never one of the three in a row; counted and named once at the end
  const holds = [];
  const pageHolds = (out) => whyOf(out).startsWith('refused: the ') && whyOf(out).includes(` ${PAGE_HOLDS}: `);
  const undrawnAs = (folder, why) => { if (undrawn) undrawn.set(folder, why); };
  const failed = (folder, what, out) => { deaf = 0; undrawnAs(folder, `${what}: ${whyOf(out)}`); console.log(`${folder}: ${what} — ${whyOf(out)}`); process.exitCode = 1;
    if (accountSpent(whyOf(out))) { console.log(`${ACCOUNT_SPENT}: stopped (run again after its reset)`); process.exitCode = ACCOUNT_RC; return true; }
    if (++fails < 3) return false; console.log('three failures in a row: stopped'); process.exitCode = 1; return true; };
  // a component Figma never publishes (`_`, `.`) is placed from its own page in the scratch file, so it is drawn before
  // the components that place it: a modal drawn first placed its dialog as it was before this run
  const unpublished = (c) => hiddenFromPublishing(c.component);
  const all = contracts(where);
  const lib = contractLibrary(all.filter((x) => x.contract).map(({ folder, contract }) => [folder, contract]));
  // (and a hidden one before each hidden one that places it: each is placed from the drawing before it, a _Pip in a _Dot)
  const depth = new Map(), deep = (f, seen = new Set()) => { if (depth.has(f)) return depth.get(f); if (seen.has(f)) return 0; seen.add(f); const d = Math.max(0, ...[...closureOf(lib, [f])].filter((g) => g !== f).map((g) => 1 + deep(g, seen))); depth.set(f, d); return d; };
  const order = [...all].sort((a, b) => unpublished(b.contract) - unpublished(a.contract) || (unpublished(a.contract) && unpublished(b.contract) ? deep(a.folder) - deep(b.folder) : 0));
  // (a run of some components, --panel or --held-out, draws first the hidden ones they place, transitively: no other file
  // can import one, https://help.figma.com/hc/en-us/articles/360039238193, so it is placed from its own drawing here, and a
  // panel run that drew none placed a 24 px frame where a library's _Label stood, 2026-12-11)
  // (on the first pass only: the retry of what went unanswered draws its own, the hidden ones drawn already. Never kept
  // unchanged: a drawing of one made in the library's own file sits on another page, Round trip · _Label, which no
  // drawing in another file finds)
  // (reached through an asked or a hidden one alone: a published one between, a Button holding a _Label, is placed from the
  // library with its insides, and its hidden part is never placed from here)
  const isHidden = (f) => all.some((x) => x.folder === f && x.contract && unpublished(x.contract));
  // (the closure over the asked and hidden ones alone, so it never passes through a published one; site.mjs's closureOf is
  // the browser read's own code, left as it is)
  const passable = Object.fromEntries(Object.entries(lib).filter(([, c]) => only.includes(c.folder) || isHidden(c.folder)));
  const placedHidden = new Set(only.length && retry ? [...closureOf(passable, only)].filter((f) => !only.includes(f) && isHidden(f)) : []);
  if (placedHidden.size) { only = [...only, ...placedHidden]; console.log(`added to the run, drawn first: ${[...placedHidden].join(', ')}, the private part(s) the components asked for place (no other file can import one, so each is placed from its drawing here, stamped with its key)`); }
  // the private parts a component places (through private ones alone, as placedHidden's): one whose own drawing went
  // unanswered this pass is drawn again after the rest, so a component placing it is drawn after it too, never before it
  // from a drawing of it that may hold no stamp (a stand-in frame where the part stood: report a8508840's first redraw)
  const partsOf = (f) => [...closureOf(Object.fromEntries(Object.entries(lib).filter(([, c]) => c.folder === f || isHidden(c.folder))), [f])].filter((g) => g !== f && isHidden(g));
  // what each drawing is drawn from, taken as the run starts: a reading taken from other ones reads stale (measure)
  const from = figmaInputs(where, only, settings, undefined, { into });
  const taken = readTaken(where.projectDir).figma || {}, drawnAt = readTimes(where.projectDir).figma || {};
  const reading = (folder) => path.join(dir, `${folder}.roundtrip.json`);
  const asked = order.filter(({ folder }) => !only.length || only.includes(folder));
  // which are kept, decided for all before any is drawn: one whose own drawing is unchanged, until a component it places
  // is drawn again, whichever comes first in the order (to a fixed point)
  const kept = new Set(!keepUnchanged ? [] : asked.filter(({ folder, contract }) => {
    if (placedHidden.has(folder)) return false;
    const t = taken[folder];
    let back = null; try { back = JSON.parse(fs.readFileSync(reading(folder), 'utf8')); } catch { /* none */ }
    // (one that kept its walked drawing by what it would draw and the walk alone: the rest is measured at each report)
    return t && !t.kept && t.hash === hashOf(contract) && t.into === into && t.drawnFrom && back && (back.walked ? !drawingMoved(t.drawnFrom, from[folder]) : !drawnMoved(t.drawnFrom, from[folder]) && back.geometry);
  }).map(({ folder }) => folder));
  const drawn = (f) => asked.some((x) => x.folder === f) && !kept.has(f);
  for (let moved = true; moved;) { moved = false; for (const f of [...kept]) if ([...closureOf(lib, [f])].some((g) => g !== f && drawn(g))) { kept.delete(f); moved = true; } }
  // (a *.tmp a killed write left in the round-trip folder, swept: writeKept's temp files, <file>.<pid>.tmp)
  try { for (const f of fs.readdirSync(dir)) if (/\.tmp$/.test(f)) fs.rmSync(path.join(dir, f), { force: true }); } catch { /* none */ }
  const todo = [];
  for (const { folder, contract } of asked) {
    // (a kept one's reading is today's, so it counts as drawn this round: drawnNow, which roundFlips reads)
    if (kept.has(folder)) { if (drawnNow) drawnNow.add(folder); console.log(`${folder}: unchanged since ${(drawnAt[folder] || taken[folder]).at || 'its last drawing'}`); continue; }
    todo.push({ folder, contract, file: path.join(dir, `${folder}.json`) });
  }
  for (const { contract, file } of todo) fs.writeFileSync(file, JSON.stringify(contract, null, 2) + '\n');
  // the library file's keys every drawing wants, looked up in one walk of it (each drawing looked them up on its own)
  let lookedHere = null;
  if (!looked && todo.length) {
    const file = path.join(dir, `.looked-${process.pid}.json`), l = run([...todo.map((x) => x.file), '--lookup', file, '--project', label, '--into', into]);
    const said = whyOf(l.out);
    if (l.ok && fs.existsSync(file)) { looked = lookedHere = file; console.log(said); runLookup = +((said.match(/ in ([\d.]+)s$/) || [])[1]) || null; } else console.log(`keys not looked up once for the run${said ? ` (${said})` : ''}: each drawing looks up its own`);
  }
  let inFlight = null;
  try {
    for (const { folder, contract, file } of todo) {
      inFlight = null;
      // the last run's reading, kept until this run has drawn the component: one that draws nothing (to-figma crashing
      // before it draws, a page refused) removes no recorded drawing; it stays, with taken.json still describing it
      // (report d4c0f1e1: a "drawRoute is not defined" crash, three in a row, deleted three components' readings)
      const last = fs.existsSync(reading(folder)) ? fs.readFileSync(reading(folder)) : null;
      // (a private part it places went unanswered this pass: drawn after it, on the retry pass; on that pass, the part
      // unanswered again, not drawn, its last reading kept: placed now, the part would be a stand-in)
      { const waiting = partsOf(folder).filter((g) => unanswered.includes(g));
        if (waiting.length) {
          fs.unlinkSync(file);
          if (last) noteTaken(where.projectDir, 'figma', folder, contract, true);
          if (retry) { unanswered.push(folder); undrawnAs(folder, `its part ${waiting.join(', ')} went unanswered`); console.log(`${folder}: drawn after the rest, after ${waiting.join(', ')}, which it places and whose drawing went unanswered${last ? '; its last reading kept until then' : ''}`); continue; }
          undrawnAs(folder, `not drawn: its part ${waiting.join(', ')} went unanswered again`); process.exitCode = 1;
          console.log(`${folder}: not drawn: ${waiting.join(', ')}, which it places, went unanswered again, and placed now it would be a stand-in; ${last ? 'its last reading kept' : 'no reading yet'}`); continue;
        } }
      inFlight = { folder, last };
      const step = (args) => run([file, ...args, '--project', label, '--into', into, '--library', file, '--folder', folder]);
      // a drawing still holding the file (one that failed lets go within a minute; the service's `held:`), or a connection that dropped, is waited
      // out: 15 s, eight times (a failed one lets go within two minutes), then it counts as a failure
      const drawIt = () => step(['--run', ...(looked ? ['--looked', looked] : [])]);
      let d = drawIt();
      for (let i = 0; i < 8 && !d.ok && /still running in this file|held: the file is busy|Unable to establish connection/.test(d.out); i++) { execFileSync('sleep', ['15']); d = drawIt(); }
      // a scratch file another project claims refuses every drawing alike: a setup error, not a reading, so the last
      // reading goes back and the run stops at once
      if (!d.ok && /refused: \S+ is \S+'s scratch file/.test(d.out)) { fs.unlinkSync(file); if (last) writeKept(reading(folder), last); console.log(`${folder}: ${whyOf(d.out)}`); process.exitCode = 1; return; }
      // a library import (a component, icon, style, variable or image) unanswered, which fails the drawing (to-figma's
      // or a read of the file's own Figma, busy, left unanswered: the runner's `unanswered:` line, unansweredFrom; a font
      // that never loads is the machine's, and stays a row of the reading)
      // (and so too a read of --verify's left unanswered: the drawing's read back, its set found, its walk; busyRead)
      // → false (none unanswered), true (refused, drawn again after the rest) or 'stop' (Figma not answering, as above).
      // A refusal is no failure of the component's, so it ends a run of failures (fails); `verify`, refused reading back
      const silenced = (out, verify = false) => {
        const silent = unansweredFrom(out);
        if (!silent.length) return false;
        fails = 0;
        if (last) { writeKept(reading(folder), last); noteTaken(where.projectDir, 'figma', folder, contract, true); }
        unanswered.push(folder);
        // (what went unanswered said: a run that keeps failing names the import to look at; a read of the file's own,
        // Figma busy, said as that, with the step the drawing was refused at)
        const busy = silent.every((x) => /\(no answer: Figma busy\)/.test(x)), at = (out.match(/Figma busy: refused at ([^\n]*)/) || [])[1];
        const own = silent.every((x) => /Figma's own error/.test(x));
        undrawnAs(folder, `${busy ? 'Figma busy' : own ? "Figma's own error" : 'an import went unanswered'}${verify ? ', reading it back' : ''}: ${silent.join(', ')}`);
        console.log(`${folder}: ${busy ? "Figma busy (a read of the file's own went unanswered)" : own ? "Figma's own error (\"An unexpected error occurred\")" : 'an import went unanswered'}, ${last ? 'its last reading kept' : 'no reading yet'}${retry ? '; drawn again after the rest' : ''}: ${silent.join(', ')}`);
        if (at) console.log(`${folder}: refused at ${at}`);
        // (refused reading back: the new drawing is on its page, unread, and the reading measured is the last one, stale)
        if (verify) console.log(`${folder}: the new drawing stays on its page, unread; ${last ? 'its last reading kept, marked stale' : 'no reading yet'}`);
        // (an import unanswered on its retry too, after the probe passed the bridge with a warning: the run falls to the
        // cloud where it can reach the file, or says why the cloud was not tried, once)
        if (fallBack && retry && !busy && !own) {
          if (fallBack.cloud) { console.log(`${folder}: an import went unanswered on its retry too, after the probe's warning: the bridge's library imports hang, so the run is drawn through Figma's cloud, the backup`); return 'cloud'; }
          if (fallBack.why && !fallBack.told) { fallBack.told = true; console.log(`${folder}: an import went unanswered on its retry too, after the probe's warning: cloud not tried: ${fallBack.why}; drawn on the bridge, what goes unanswered named`); }
        }
        if (!retry) process.exitCode = 1;
        if (!new RegExp(NOT_ANSWERING).test(out)) { deaf = 0; return true; }
        if (!retry) { console.log(`${NOT_ANSWERING}: the retry pass stopped`); return 'stop'; }
        if (++deaf < 3) return true;
        console.log(`${NOT_ANSWERING} three times in a row: stopped`); process.exitCode = 1; return 'stop';
      };
      { const s = silenced(d.out); if (s) { fs.unlinkSync(file); if (s === 'stop') return; if (s === 'cloud') return 'cloud'; continue; } }
      // one that cannot be measured where it was drawn (a font Figma's cloud lacks): its reason kept as its reading, no rows
      { const why = (d.out.match(new RegExp(`^${UNMEASURED}(.*)$`, 'm')) || [])[1];
        if (why) { fs.unlinkSync(file); undrawnAs(folder, `not measured: ${why}`); writeKept(reading(folder), JSON.stringify({ component: contract.component, unmeasured: why }, null, 2) + '\n'); console.log(`${folder}: not measured: ${why}`); fails = 0; continue; } }
      // (not drawn: its last reading stays, marked kept as an unanswered one's is, so --keep-unchanged draws it again)
      if (!d.ok && last) noteTaken(where.projectDir, 'figma', folder, contract, true);
      if (!d.ok && pageHolds(d.out)) { fs.unlinkSync(file); holds.push(folder); undrawnAs(folder, whyOf(d.out)); console.log(`${folder}: not drawn — ${whyOf(d.out)}`); process.exitCode = 1; continue; }
      if (!d.ok) { fs.unlinkSync(file); if (failed(folder, 'not drawn', d.out)) return; continue; }
      // (drawn: the last reading goes now, so a read back that fails is never counted by the last drawing's rows)
      fs.rmSync(reading(folder), { force: true });
      // to-figma's own line, with its lookup and drawing times
      const drew = d.out.split('\n').find((l) => /keys looked up: /.test(l));
      if (drew) console.log(drew);
      // (the set the draw made, for --verify to wait for in Figma's saved copy: to-figma's `drawn set` line)
      const drewId = (d.out.match(/^drawn set (\S+)$/m) || [])[1];
      const v = step(['--verify', ...(drewId ? ['--drew', drewId] : [])]);
      fs.unlinkSync(file);
      fs.rmSync(path.join(dir, `${folder}.drawn.json`), { force: true });
      const line = v.out.split('\n').find((l) => /against the library's own/.test(l));
      if (!line) { const s = silenced(v.out, true); if (s === 'stop') return; if (s === 'cloud') return 'cloud'; if (s) continue; if (failed(folder, 'not read back', v.out)) return; continue; }
      fails = 0; deaf = 0;
      const dt = (drew || '').match(/ in ([\d.]+)s(?: \([^)]*\))?; drawn in ([\d.]+)s/), vt = v.out.match(/timed: readback ([\d.]+)s, geometry ([\d.]+)s/);
      const times = { ...(dt && { lookup: +dt[1], draw: +dt[2] }), ...(vt && { readback: +vt[1], geometry: +vt[2] }) };
      console.log(line);
      console.log(`${folder}: ${Object.entries(times).map(([k, x]) => `${k} ${x}s`).join(', ') || 'no times said'}`);
      // (and the run's one lookup, shared by every drawing in it)
      // (a lookup in the library file that went unanswered is what it was drawn from, so the reading is stale by it;
      // what the lookup did not find is kept beside it: to-figma's own lines)
      const said = (k) => ((d.out.match(new RegExp(`^lookup ${k}: (.*)$`, 'm')) || [])[1]);
      noteTaken(where.projectDir, 'figma', folder, contract, false, { drawnFrom: { ...from[folder], ...(said('unanswered') && { lookup: said('unanswered') }) }, into, unfound: said('unfound'), toolkit: toolkitCommit() });
      noteTimes(where.projectDir, 'figma', folder, { at: new Date().toISOString(), times: { ...times, ...(runLookup != null && { runLookup }) } });
      if (drawnNow) drawnNow.add(folder);
      if (undrawn) undrawn.delete(folder);
    }
    inFlight = null;
    if (retry && unanswered.length) draw(where, label, into, unanswered, { retry: false, run, looked, settings, runLookup, drawnNow, undrawn });
  } catch (e) {
    // (a drawing cut off by a throw leaves its last reading whole, as a refused one does; taken.json still describes it)
    if (inFlight && inFlight.last && !fs.existsSync(reading(inFlight.folder))) writeKept(reading(inFlight.folder), inFlight.last);
    throw e;
  } finally {
    if (holds.length) console.log(`${holds.length} of ${todo.length} pages hold drawings this tool did not record here: run eval.mjs --adopt-legacy through the Bridge`);
    for (const { file } of todo) fs.rmSync(file, { force: true });
    if (lookedHere) fs.rmSync(lookedHere, { force: true });
  }
}


/* What each Figma reading is drawn from, per component: its stored figma.json (the geometry rows' side, and the
   arrangement to-figma draws to), the whole stored snapshot (`store`), the snapshot walk's VERSION (the reading's reader) and the drawing's code (to-figma.mjs
   and geometry.mjs, with what they import), and what a drawing of it would be today (`drawing`, to-figma's drawingKey:
   its contract, the drawing's own code, what the store gives it, the draw settings). A reading that kept its walked
   drawing is stale only by `drawing` and `walk` (drawingMoved), the rest being measured again at report time; one that
   did not, by all of them (drawnMoved). { folder: { spec, store, walk, code, settings, drawing | drawingUnchecked } },
   each a hash or the version. */
/* The Figma leg's inputs as a report reads them today: each reading's drawing keyed into the file it was drawn into, as
   taken.json says. Every measure of the leg reads them so: the draw's own ledger line, keyed without the file, read every
   reading stale (0 of 30 the same, 30 stale, on every draw of 2026-12-01, the report after it 23). */
export const figmaToday = (where, label, only = []) => { const into = readTaken(where.projectDir).figma || {}; return figmaInputs(where, only, drawSettings(libraryOf(label)), undefined, { into: (f) => (into[f] || {}).into || null }); };
export function figmaInputs(where, only = [], settings = drawSettings(), deriveOf = req('../snapshot/projects.cjs').deriveOptionsFor(where.paths.components), { into = null } = {}) {
  const sha = (x) => createHash('sha1').update(x).digest('hex');
  const tools = path.join(HERE, '..'), h = createHash('sha1');
  for (const f of importClosure([path.join(HERE, 'to-figma.mjs'), path.join(HERE, 'geometry.mjs')])) h.update(path.relative(tools, f)).update('\0').update(fs.readFileSync(f)).update('\0');
  const code = h.digest('hex');
  const walk = walkVersion() || 'none';
  const spec = (folder) => { try { return sha(fs.readFileSync(path.join(where.paths.components, folder, 'figma.json'))); } catch { return 'none'; } };
  const listed = contracts(where), folders = listed.map(({ folder }) => folder);
  // (and the whole store the drawing and its geometry read: the tokens (knownOf, styles, variables), the index, and every
  // component's figma.json (knownOf's fields, the keys a placed instance is drawn from); no fingerprint of its own)
  const s = createHash('sha1'), add = (name, f) => { s.update(name).update('\0'); try { s.update(fs.readFileSync(f)); } catch { s.update('none'); } s.update('\0'); };
  add('tokens', where.paths.tokens || ''); add('index', where.paths.index || '');
  let all = []; try { all = fs.readdirSync(where.paths.components).sort(); } catch { /* no store */ }
  for (const f of all) add(f, path.join(where.paths.components, f, 'figma.json'));
  const store = s.digest('hex');
  // (and the project's settings the drawing takes, to-figma's drawSettings, with the state axis and pointer states its
  // read-back is derived under, its own library's (deriveOptionsFor, as to-figma --verify derives it); its mode axes
  // come from the tokens, in the store's hash; and the names the token build writes per collection, which decide what a
  // placed instance's binding from another collection keeps: a build that changes them moves the read-back)
  const set = (f) => { const o = deriveOf(f) || {}; return sha(JSON.stringify([settings, o.stateAxis ?? null, o.pointerStates ?? null, ...(o.prefixedTokens ? [o.prefixedTokens] : [])])); };
  // (and what a drawing would be today, to-figma's drawingKey: all a reading that kept its walked drawing is stale by,
  // with the walk; into the file `into` names, a folder's own where a function. One that cannot be computed is said)
  const mains = req('./derive.cjs').byComponentName(listed.map(({ contract }) => contract));
  let tokenFile = null, index = {}, unread = null;
  try { tokenFile = JSON.parse(fs.readFileSync(where.paths.tokens, 'utf8')); } catch (e) { unread = `no stored tokens to draw from (${String(e.message).split('\n')[0]})`; }
  try { index = JSON.parse(fs.readFileSync(where.paths.index, 'utf8')).components || {}; } catch { /* no index */ }
  // (the store's specs, read once for every component's placed keys, and the library's derive settings)
  let specs = null; const specsOf = () => (specs ||= req('../snapshot/store.cjs').readSpecs(where.paths.components, { compact: true }));
  const deriveOptions = req('../snapshot/projects.cjs').deriveOptionsFor(where.paths.components);
  const drawing = (f) => { if (unread) return { drawingUnchecked: unread }; try { return { drawing: drawingKey(listed.find((x) => x.folder === f).contract, where, { settings, into: typeof into === 'function' ? into(f) : into, folder: f, mains, tokenFile, index, specsOf, deriveOptions }) }; } catch (e) { return { drawingUnchecked: String(e.message).split('\n')[0] }; } };
  // (and every contract, `contracts`: a drawing places the others' (mains), so under a push one moved is the project's own)
  const all_ = sha(JSON.stringify(listed.map(({ folder, contract }) => [folder, contract])));
  // (and the route it is drawn by, drawRoute: one drawn on another is stale, routeMoved)
  const route = drawRoute();
  return Object.fromEntries(folders.filter((f) => !only.length || only.includes(f)).map((f) => [f, { spec: spec(f), store, walk, code, settings: set(f), contracts: all_, route, ...drawing(f) }]));
}

/* The reader's own code: every file a self reading runs through (from-code.mjs and what it imports), but to-markup's and
   to-code's, whose output selfInputs hashes instead (each component's markup, sheet, mapping, parts and props, and what every
   page shares: the base sheet, the DOM helper, the pointer states), so a change to either moves only the components
   whose markup or sheet it changes, and a change to a tool the reading never runs (the editor, a test) moves none. */
const readerCode = () => fromCodeReader(['to-markup.mjs', 'to-code.mjs']);

/* What a reading takes of one component's drawing. */
export const drawingInputs = ({ markup, sheet, mapping, parts }) => [markup, sheet, JSON.stringify(mapping), JSON.stringify(parts)];

/* What each component's self reading is read from, as one hash per component: it and every component it places,
   transitively (each one's contract, spec, markup, sheet, parity mapping, parts' selectors and props as stories give
   them), the base sheet,
   the tokens and their values, the project's parity settings, and the reader's own code. Two readings from the same
   inputs are the same reading (--twice holds the leg to that), so --changed reads only the components whose hash moved. */
export const selfInputs = async (label, where, only = []) => (await selfKeys(label, where, only)).inputs;
/* selfInputs, and beside it each component's `own` key: the same closure over the project's own inputs alone (its
   contracts, specs, tokens, faces, stylesheet tokens, parity settings, the Chrome major and the system), none of the
   toolkit's (the reader's code, the house settings, the markup and sheets the toolkit generates). A push judges a
   reading by it (measure's `pinned`): the toolkit moving since leaves it as it was, the project's own change moves it. */
export async function selfKeys(label, where, only = []) {
  const { loadParity } = await import('../parity/project.mjs');
  const project = await loadParity(label, { self: true });
  const { propsOf, DOM } = await import('./to-markup.mjs');
  const { BASE, pseudoClasses, entryOf } = await import('./to-code.mjs');
  const { drawnAll } = await import('./site.mjs');
  const store = req('../snapshot/store.cjs');
  // (with the project's own icons, as the self leg draws them: from-code selfSource)
  // (each text at Auto line height at the px its served face draws it at, as from-code's self source draws it: line-box.mjs)
  const library = autoLinedLibrary(withProjectIcons(contractLibrary(contracts(where).map(({ folder, contract }) => [folder, contract])), where, { framework: 'web-components' }), facesOf(where));
  const byFolder = Object.fromEntries(Object.values(library).map((c) => [c.folder, c]));
  // (only a file that is not there is empty: any other failed read would move the key unsaid, report c3b2290a)
  const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return ''; throw new Error(`${f} could not be read: ${e.message}`); } };
  const hash = (xs) => createHash('sha1').update(xs.join('\0')).digest('hex');
  const own = {}, mine = {}, unscoped = [], mains = req('./derive.cjs').byComponentName(Object.values(library)), settingsOf = req('../snapshot/projects.cjs').librarySettingsFor(project.paths.components), libraries = req('../snapshot/projects.cjs').storeLibraries(project.paths.components);
  // only what the components asked for place, transitively (every sheet is still made: one unscoped reaches them all)
  const need = only.length ? closureOf(library, only) : new Set(Object.keys(byFolder));
  const drawn = drawnAll(library, { settingsOf });
  for (const c of Object.values(library)) {
    const { sheet } = drawn[c.folder];
    // every sheet is on the one page: one whose rules reach past its own element reaches every reading
    if (!scopedTo(sheet, `ds-${c.folder}`)) unscoped.push(sheet);
    if (!need.has(c.folder)) continue;
    // (null where the store holds none; one that cannot be read throws, naming its file)
    const spec = JSON.stringify(store.readSpec(project.paths.components, c.folder, { compact: true }));
    own[c.folder] = hash([JSON.stringify(c), spec, ...drawingInputs(drawn[c.folder]), JSON.stringify(propsOf(c, library, undefined, settingsOf(c.folder))), JSON.stringify(entryOf(c) || null)]);
    // (with its library's settings and which library holds it: a context document's per-library settings are the project's)
    // (and the project's own icon files it draws in place, ownIconFiles: the project's, as its contract is)
    mine[c.folder] = hash([JSON.stringify(c), spec, JSON.stringify(settingsOf(c.folder)), String(libraries ? libraries.fileOf(c.folder) : ''), ...ownIconFiles(c, library).map(({ file, svg }) => `${file}\0${svg}`)]);
  }
  // what every reading shares: the reader's code and the house settings it reads (standards/audit-settings.json: the
  // pointer states, the pseudo-classes), the base sheet, an unscoped sheet, the tokens and the project's settings, every
  // contract (a token field offers the groups the whole library's contracts use, from-code offerFor), the
  // project's faces (each served by its content's hash, so their rules say their bytes), and the Chrome major and
  // system the page is measured in
  const chrome = installedChrome();
  if (chrome == null) throw new Error('the installed Chrome\'s version could not be read');
  const fonts = facesOf(where).css, env = JSON.stringify((await import('../parity/session.mjs')).envOf(project));
  const project_ = [fonts, env, where.paths.styles ? read(path.join(where.paths.styles, '_tokens.scss')) : '', JSON.stringify(project.parity), JSON.stringify(tokensRead(project.snapshot, namesIn(Object.values(library)))), JSON.stringify(project.lib || null), JSON.stringify(Object.values(library)), chrome, `${process.platform} ${(await import('node:os')).release()}`];
  const shared = hash([readerCode(), read(path.join(HERE, '..', '..', 'standards', 'audit-settings.json')), read(path.join(HERE, '..', '..', 'standards', 'naming-preferences.json')), BASE, DOM, JSON.stringify(pseudoClasses()), ...project_.slice(0, 2), ...unscoped, ...project_.slice(2)]);
  return { inputs: closureHashes(library, own, shared, only), own: closureHashes(library, mine, hash(project_), only) };
}

/* What a reading takes of the stored tokens file (paths.tokens), for its key: the file less what only says when and
   from which release it was taken (`_meta`'s dates, release ids, hash, pages and component list, each source's the same),
   and each icon's entries kept only for an icon the library's contracts name (`named`, namesIn): a snapshot that adds
   an icon no component places, or that only moves its dates, moves no reading (2026-12-03: one adding two icons staled
   every self and second reading). The order of the tokens is kept: a reader takes the first that holds a value. Tested
   by test-eval.mjs. */
const SNAPSHOT_WHEN = ['snapshotAt', 'fileId', 'version', 'hash', 'pages', 'components', 'collectionCounts'], SOURCE_WHEN = ['at', 'seq', 'version', 'atOrAfter', 'pages'];
const ICON_LISTS = ['icons', 'unboundIcons'], ICON_MAPS = ['iconSizes', 'iconColours', 'iconGroups', 'iconDescriptions'];
export function tokensRead(snapshot, named) {
  if (!snapshot || typeof snapshot !== 'object' || !snapshot._meta) return snapshot ?? null;
  const placed = (x) => named.has(String(typeof x === 'string' ? x : (x && x.name) || '').toLowerCase());
  const icons = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, ICON_LISTS.includes(k) && Array.isArray(v) ? v.filter(placed)
    : ICON_MAPS.includes(k) && v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([i]) => placed(i))) : v]));
  const less = (o, keys) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));
  const m = icons(less(snapshot._meta, SNAPSHOT_WHEN));
  if (m.sources && typeof m.sources === 'object') m.sources = Object.fromEntries(Object.entries(m.sources).map(([k, s]) => [k, !s || typeof s !== 'object' ? s : { ...less(s, SOURCE_WHEN), ...(s.owns && typeof s.owns === 'object' && { owns: icons(s.owns) }) }]));
  return { ...snapshot, _meta: m };
}
/* Every name the contracts could place an icon by, lower case: each word (letters, digits and hyphens) of every string
   they hold, and each whole segment between its slashes (an instance's `Icon/arrow-left / Size=16`, a swap's value
   `arrow-left`, an icon named `Arrow Left`), but their prose (`description`)
   and a layer's constraints (`scale` is a constraint, and an icon), which place none. */
export function namesIn(contracts) {
  const out = new Set();
  const walk = (v) => {
    // (each word, and each whole segment between slashes: an icon named `chevron_down` or `Arrow Left` is kept by it)
    if (typeof v === 'string') { const t = v.toLowerCase(); for (const w of [...t.split(/[^a-z0-9-]+/), ...t.split('/').map((x) => x.trim())]) if (w) out.add(w); return; }
    if (Array.isArray(v)) { v.forEach(walk); return; }
    if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (k === 'description' || k === 'constraints') continue; walk(k); walk(x); }
  };
  walk(contracts);
  return out;
}

/* A second reading's inputs: the first's, and the first reading it goes round from. */
const secondKey = (inputs, first) => createHash('sha1').update(`${inputs}\0${first || ''}`).digest('hex');

/* What a reading is read from today, for measure: the installed Chrome's major, read on its own so the browser leg is
   checked by it even where the self leg's inputs cannot be computed (said, then left out). */
/* `f` run with the generators' `guess:` lines left unsaid (projects.cjs saidOnce, to console.warn): hashing what a
   reading is drawn from draws every component, and its guesses are the reading's to say, not the report's. */
export const quietGuesses = async (f) => { const warn = console.warn; console.warn = (...a) => { if (!/^guess: /.test(String(a[0]))) warn(...a); }; try { return await f(); } finally { console.warn = warn; } };
/* `figma` false leaves the Figma leg's inputs out (figmaNow, every component's drawing hashed): a run that judges only
   the legs read from code (staleToday on self and second) never reads them, and they were half its time (2026-12-17). */
export const todayOf = (label, where, only = [], log = console.log, { figma = true } = {}) => quietGuesses(() => todayOfAll(label, where, only, log, figma));
/* todayOf with the build a compared library's code is read from, pinned on disk (a reading of another is stale). */
export async function todayBuilt(label, where, only = [], log = console.log) {
  const today = await todayOf(label, where, only, log);
  const host = ((libraryOf(label).lib || {}).code || {}).parity?.host;
  if (host && host.dir) { const { tag, index } = (await import('../parity/project.mjs')).pinnedBuild(host, where.doc); today.built = { tag, index }; }
  return today;
}
/* What a Figma reading is held to today (figmaStale's `now`): whether the library is walked behind today's plugin
   (libraryBehind, libraryBehindAt) and each component's drawing inputs (figmaToday), or why those could not be checked
   (`figmaUnchecked`). */
export function figmaNow(where, label, only = [], log = console.log) {
  const today = {};
  try { const tokens = JSON.parse(fs.readFileSync(where.paths.tokens, 'utf8')); today.libraryBehind = libraryBehind(tokens, walkVersion()); today.libraryBehindAt = (plugin) => libraryBehind(tokens, plugin); } catch { /* no stored tokens: the Figma leg says so itself */ }
  // (each reading's drawing keyed into the file it was drawn into, as taken.json says)
  try { today.figma = figmaToday(where, label, only); } catch (e) { today.figmaUnchecked = String(e.message).split('\n')[0]; log(`warning: the Figma leg's inputs not checked (${today.figmaUnchecked}): a reading drawn from other ones is not said stale`); }
  return today;
}
/* Each ledger set's Figma readings stale today, as a report or --check calls them (figmaStale over figmaNow): the sets
   the library's own files make (ledgerSets over every component), each { set, names, stale: { folder: why } }, and
   `unchecked` (why today's inputs could not be computed, every set then unjudged) or null. A component never drawn back
   is not counted here: the ledger line says what it measured. What status.mjs --meets reads (eval.mjs --figma-stale). */
export async function figmaStaleToday(where, label) {
  const all = contracts(where), folders = all.map(({ folder }) => folder);
  const sets = ledgerSets(folders, librarySets(where.projectDir, folders));
  const now = await quietGuesses(async () => figmaNow(where, label, folders, () => {}));
  if (now.figmaUnchecked) return { sets: sets.map(({ set, names }) => ({ set, names, stale: {} })), unchecked: now.figmaUnchecked };
  const taken = readTaken(where.projectDir).figma || {}, byFolder = new Map(all.map(({ folder, contract }) => [folder, contract]));
  const read = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  return { unchecked: null, sets: sets.map(({ set, names }) => {
    const stale = {};
    for (const folder of names) {
      const back = read(path.join(where.projectDir, 'round-trip', `${folder}.roundtrip.json`));
      if (!back || back.unmeasured) continue;
      const why = figmaStale(taken[folder], folder, byFolder.get(folder), back, now);
      if (why) stale[folder] = why;
    }
    return { set, names, stale };
  }) };
}
/* Each ledger set's readings of `legs` (figma, self, second) as today's inputs judge them: what status.mjs --meets holds a
   stage's sets to (eval.mjs --stale-today). The Figma leg by figmaStaleToday; the self and second legs by measure over
   today's inputs (todayOf, less the Figma leg's, which figmaStaleToday reads), with `older` so a reading by other reader
   code is counted stale with why, never left out of the count: the rule a report reads them by, one owner. Per set { set, names, stale, unread, unrepeated }: `stale` and
   `unread` (a component of the set with no reading on the leg, why) keyed `<leg> <folder>`, as a ledger line's `of`
   counts only what was read, so a set read in part never reads as whole; `unrepeated` the set's self readings that are
   not the one eval.mjs --self --twice marked read the same both times (taken.json `repeated`, its readingKey); `readings`
   each reading's own key, `<leg> <folder>`, which --meets holds a round line's `read` to.
   `unchecked` a line of why today's inputs could not be computed, each leg named, or null. */
export async function staleToday(where, label, legs, { today = (names) => todayOf(label, where, names, () => {}, { figma: false }), figma = () => figmaStaleToday(where, label) } = {}) {
  const folders = contracts(where).map(({ folder }) => folder);
  const out = ledgerSets(folders, librarySets(where.projectDir, folders)).map(({ set, names }) => ({ set, names, stale: {}, unread: {}, unrepeated: [], readings: {} }));
  const of = (set) => out.find((s) => s.set === set), unchecked = [];
  if (legs.includes('figma')) {
    const f = await figma();
    if (f.unchecked) unchecked.push(`figma: ${f.unchecked}`);
    for (const s of f.sets) for (const [c, why] of Object.entries(s.stale)) if (of(s.set)) of(s.set).stale[`figma ${c}`] = why;
  }
  const code = legs.filter((l) => l === 'self' || l === 'second');
  // (only the sets' components, and what they place, keyed and measured: a component no set names is reported by none,
  // and keying and measuring every one was most of the run, 2026-12-18; no set naming one, nothing is, as an empty
  // `only` reads as every component to todayOf and measure)
  const named = [...new Set(out.flatMap((s) => s.names))];
  if (code.length && named.length) {
    const now = await today(named);
    if (now.selfUnchecked) unchecked.push(`${code.join(', ')}: ${now.selfUnchecked}`);
    const before = readingKeysNow(where.projectDir), m = withReadings(where.projectDir, measure(where, named, now, { legs: code, older: true }), before), taken = readTaken(where.projectDir).self || {};
    for (const s of out) for (const c of s.names) {
      for (const leg of code) { const x = m.legs[leg][c]; if (!x) continue; if (!x.rows) s.unread[`${leg} ${c}`] = x.skipped || 'not read'; else { s.readings[`${leg} ${c}`] = x.reading || null; if (x.stale) s.stale[`${leg} ${c}`] = x.stale; } }
      const own = m.legs.self && m.legs.self[c];
      if (code.includes('self') && own && own.rows && (!(taken[c] || {}).repeated || taken[c].repeated !== own.reading)) s.unrepeated.push(c);
    }
  }
  return { unchecked: unchecked.length ? unchecked.join('; ') : null, sets: out };
}
/* A run's answer as one JSON line, awaited before process.exit: a pipe takes 64 KB at a time, and an exit straight after
   the print cuts the rest (2026-12-22: a library's standing reached bin/train ready cut, as no JSON). */
export const answer = (x) => new Promise((done) => process.stdout.write(`${JSON.stringify(x)}\n`, done));
/* The flags --standing takes beside it, what bin/train ready asks main's eval.mjs for before it asks main's side
   (a capability read from the module, never its source text). */
export const STANDING_FLAGS = ['--reader-only'];
/* Each component of the library on the self and second legs as it stands today (eval.mjs --standing, what bin/train
   ready judges a front by): per leg, per component read, { rows (its rows and rows left to code), rowKeys (where each is, `at`, sorted, one per row), assisted (the rules it
   guessed from the design, rule:at, sorted), unsaid (what the generated code left unwritten, at:kind, sorted), predicted
   (combinations predicted, not read: a count, 'unknown' or 0), cut, notCompared (sorted), tiers (the tiers it holds,
   staleness aside: strict, gaps, same, foreign, library), stale (why, or null), offSet (true for one in no ledger set of a
   library that has them: no measure keeps it current), nothingCompared (true for one that compared no combination, so
   its 0 rows say nothing) }; a component of a ledger set not read,
   { unread: why }. Beside the legs, `given`, what the project hands both sides and no toolkit code writes: { tokens
   (its snapshot's tokens, less when they were taken), specs: { folder: its figma.json }, places: { folder: itself and what it places,
   transitively } }, hashed: never the reading's own inputs key, which holds the reader's code and the contracts, so it
   differs on every front that changes either. Every component read, not only the ledger sets', so a
   library with no panel is judged whole. The readings measured as staleToday measures them (todayOf, then measure with
   `older`), so a reading by other reader code is stale with why, never read again here. Read only. */
export async function standing(where, label, legs = ['self', 'second'], { today = (names) => todayOf(label, where, names, () => {}, { figma: false }), readerOnly = false } = {}) {
  const folders = contracts(where).map(({ folder }) => folder);
  const named = new Set(ledgerSets(folders, librarySets(where.projectDir, folders)).flatMap((s) => s.names));
  const out = Object.fromEntries(legs.map((l) => [l, {}]));
  if (!folders.length) return { unchecked: null, given: null, legs: out };
  // (readerOnly, main's side: stale by its reader code alone, today's inputs never made, most of the time a ready took)
  const now = readerOnly ? { reader: readerCode() } : await today(folders), m = measure(where, folders, now, { legs, older: true });
  const at = (x) => (typeof x === 'string' ? x : JSON.stringify(x));
  const tierOf = { strict: isStrict, gaps: isSameApartFromGaps, same: isSame, foreign: isSameApartFromForeign, library: isSameApartFromLibrary };
  for (const leg of legs) for (const c of folders) {
    const x = m.legs[leg][c]; if (!x) continue;
    if (!x.rows) { if (named.has(c)) out[leg][c] = { unread: x.skipped || 'not read' }; continue; }
    // (the tiers judged as if current: a stale reading's are what it read, held to as main's, never counted)
    const y = { ...x, stale: null, kinds: x.rows.length ? rowKinds(where, c, x.rows, x.unsaid || [], leg) : [] };
    // (each guess as rule:at, so a rule spreading to another field is a gain; a reading with no tags said untagged)
    out[leg][c] = { rows: x.rows.length + (x.left || []).length, rowKeys: [...x.rows, ...(x.left || [])].map((v) => (v && v.at) || at(v)).sort(byCodePoint), ...(x.untagged ? { untagged: true } : { assisted: Object.entries(x.assisted || {}).flatMap(([k, l]) => (l || []).map((v) => `${k}:${at(v)}`)).sort(byCodePoint) }),
      unsaid: (x.unsaid || []).map((u) => `${u.at}:${u.kind}`).sort(byCodePoint), predicted: x.predicted || 0, cut: x.cut || 0, notCompared: [...(x.notCompared || [])].map(at).sort(byCodePoint),
      tiers: Object.keys(tierOf).filter((t) => tierOf[t](y)), stale: x.stale || null, ...(x.combinations === 0 && { nothingCompared: true }), ...(named.size && !named.has(c) && { offSet: true }) };
  }
  return { unchecked: now.selfUnchecked || null, given: givenOf(where), legs: out };
}
function givenOf(where) {
  const sha = (x) => createHash('sha1').update(x).digest('hex'), read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
  const pairs = contracts(where).map(({ folder, contract }) => [folder, contract]), placed = closuresOf(contractLibrary(pairs));
  const tokens = where.paths.tokens ? read(where.paths.tokens) : '';
  return { tokens: tokens && sha(JSON.stringify(tokensRead(JSON.parse(tokens), { has: () => true }))),
    specs: Object.fromEntries(pairs.map(([f]) => [f, sha(read(path.join(where.paths.components, f, 'figma.json')))])),
    places: Object.fromEntries(pairs.map(([f]) => [f, [...new Set([f, ...placed([f])])]])) };
}
/* A front's standing held to main's (standing's, each side read by its own code), over every component either side
   names: { worse: [{ leg, component, was, now, gained, more?, unreadByMain?, mainStale? }] (more rows, an assisted rule:at main's
   reading lacks, and in `more`: a row where main's has none, an unsaid at:kind or a field not compared main's lacks,
   more combinations predicted or cut, none compared at all, a tier main's holds lost), stale: [{ leg, component, why, unread }] (the front's
   reading not current, untagged, unread, or missing where main's was read), unheld: [{ leg, component, why, by }]
   (main's reading no base for it, so nothing compared: `by` 'main', stale under main's code (one `offSet` is based instead); 'copy', the two sides'
   `given` differs in its own figma.json, that of one it places, or the tokens, or one side lacks it), based: [{ leg, component, why }] (said: main's reading
   untagged, its guesses not compared, unread, there or on both sides, or of no combination where the front's compared some, not compared, or stale and offSet, compared as it stands) }. A front's strict reading with no row is worse than no
   reading there could be, so it is never unheld. A component main has no reading of at all is held to nothing: 0 rows,
   no guess, nothing unsaid. `base` null, main not held to: the front's staleness alone. Pure; tested by test-eval.mjs. */
export function regressedOf(base, front) {
  const worse = [], stale = [], based = [], unheld = [], legOf = (x, leg) => ((x && x.legs && x.legs[leg]) || {});
  const none = { rows: 0, assisted: [], unsaid: [], predicted: 0, cut: 0, notCompared: [], tiers: [] };
  const count = (v) => (typeof v === 'number' ? v : v ? Infinity : 0), none0 = (x) => !!x.nothingCompared;
  // (a key can stand twice in a list: each of a's past those b holds)
  const past = (a, b) => { const left = [...(b || [])]; return (a || []).filter((k) => { const i = left.indexOf(k); if (i < 0) return true; left.splice(i, 1); return false; }); };
  const A = (base && base.given) || null, B = (front && front.given) || null;
  const apart = (c) => { if (!A || !B) return null; if (A.tokens !== B.tokens) return 'the tokens'; const x = [...new Set([...(A.places[c] || [c]), ...(B.places[c] || [c])])].filter((f) => A.specs[f] !== B.specs[f]).sort(byCodePoint); return x.length ? `the figma.json of ${x.join(', ')}` : null; };
  const legs = [...new Set([...Object.keys((base && base.legs) || {}), ...Object.keys((front && front.legs) || {})])];
  for (const leg of legs) for (const c of [...new Set([...Object.keys(legOf(base, leg)), ...Object.keys(legOf(front, leg))])].sort(byCodePoint)) {
    const b = legOf(base, leg)[c], f = legOf(front, leg)[c];
    // (read by neither side: main's gap, not the front's, said; one main's root has and the copy does not: copied again)
    if (b && b.unread && (!f || f.unread)) { based.push({ leg, component: c, why: `unread on both sides (${b.unread})` }); continue; }
    if (!f && b && B && !(c in B.specs)) { unheld.push({ leg, component: c, why: 'not in the front\'s copy', by: 'copy' }); continue; }
    if (!f || f.unread) { if (f || (b && !b.unread)) stale.push({ leg, component: c, why: f ? `unread (${f.unread})` : 'not read by the front', unread: true }); continue; }
    if (f.stale) { stale.push({ leg, component: c, why: f.stale }); continue; }
    if (f.untagged) { stale.push({ leg, component: c, why: 'its reading carries no assisted tags (taken before them)', unread: true }); continue; }
    // (main not held to at all, null: the front's staleness alone, said by the caller)
    if (!base) continue;
    // (main's reading there but unread: no count to hold to, said; only one main never read at all is held to none)
    if (b && b.unread) { based.push({ leg, component: c, why: `unread (${b.unread})` }); continue; }
    const read = !!b, was = read ? b : none;
    if (!read && (base.given === null || (A && !(c in A.specs))) && (f.rows || !(f.tiers || []).includes('strict'))) { unheld.push({ leg, component: c, why: 'not in main\'s root', by: 'copy' }); continue; }
    if (read && (f.rows || !(f.tiers || []).includes('strict'))) {
      const other = apart(c);
      const owed = b.stale && !b.offSet;
      if (owed || other) { unheld.push({ leg, component: c, why: owed ? b.stale : `${other} not the same on both sides`, by: owed ? 'main' : 'copy' }); continue; }
      // (one in no ledger set: no measure reads it again after a land, so held to as it stands, and said)
      if (b.stale) based.push({ leg, component: c, why: `${b.stale}, held to as it stands` });
    }
    // (main's compared no combination and the front's did: main's few rows are no count to hold it to; where neither did, held as any)
    if (none0(was)) { based.push({ leg, component: c, why: 'main\'s compared no combination' }); if (!none0(f)) continue; }
    if (read && b.untagged) based.push({ leg, component: c, why: 'untagged' });
    // (main's reading untagged carries no guesses to hold the front's to: its assisted rules not compared)
    const gained = read && b.untagged ? [] : past(f.assisted, was.assisted);
    const more = [...past(f.rowKeys, was.rowKeys).map((k) => `a row at ${k}`), ...past(f.unsaid, was.unsaid).map((k) => `unsaid ${k}`), ...past(f.notCompared, was.notCompared).map((k) => `not compared ${k}`),
      ...(count(f.predicted) > count(was.predicted) ? [`predicted ${was.predicted || 0} → ${f.predicted}`] : []), ...(count(f.cut) > count(was.cut) ? [`cut ${was.cut || 0} → ${f.cut}`] : []),
      ...(none0(f) && !none0(was) ? ['no combination compared'] : []), ...past(was.tiers, f.tiers).map((t) => `loses the ${t} tier`)];
    if (f.rows > was.rows || gained.length || more.length) worse.push({ leg, component: c, was: was.rows, now: f.rows, gained, ...(more.length && { more }), ...(!read && { unreadByMain: true }), ...(was.stale && { mainStale: true }) });
  }
  return { worse, stale, based, unheld };
}
async function todayOfAll(label, where, only, log, figma = true) {
  const today = { chrome: installedChrome() };
  try { today.browserReader = fromCodeReader(); } catch (e) { today.browserUnchecked = String(e.message).split('\n')[0]; log(`warning: the browser leg's reader not checked (${today.browserUnchecked}): every reading from code is said stale`); }
  if (figma) Object.assign(today, figmaNow(where, label, only, log));
  try { const k = await selfKeys(label, where, only); Object.assign(today, { inputs: k.inputs, own: k.own, reader: readerCode() }); } catch (e) { today.selfUnchecked = String(e.message).split('\n')[0]; log(`warning: the self leg's inputs not checked (${today.selfUnchecked}): every self and second reading is said stale`); }
  return today;
}

/* Whether every rule of a sheet names its element (`ds-x`), so it styles nothing outside it: its selectors, at-rules aside. */
export function scopedTo(css, root) {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, '');
  // (each run between braces and semicolons that a brace opens, split once: matching `([^{};]+)\{` tried every start of
  // a run that ends in `;` or `}` again, quadratic in a sheet's declarations, a quarter of --stale-today's time, 2026-12-18)
  const runs = bare.split(/([{};])/), named = new RegExp(`(^|[^\\w-])${root}(?![\\w-])`);
  for (let r = 0; r < runs.length - 1; r += 2) {
    if (runs[r + 1] !== '{' || !runs[r]) continue;
    const sel = runs[r].trim();
    // a name every sheet shares (an animation's, a registered property's, a font's) is no element's: unscoped
    if (/^@(keyframes|property|font-face|counter-style)\b/.test(sel)) return false;
    if (!sel || sel.startsWith('@') || /^(from|to|\d+%)(\s*,\s*(from|to|\d+%))*$/.test(sel)) continue;
    // (each selector of the list: commas inside :is(), :where() and :has() are theirs)
    const list = []; let depth = 0, at = 0;
    for (let i = 0; i < sel.length; i++) { const ch = sel[i]; if (ch === '(') depth++; else if (ch === ')') depth--; else if (ch === ',' && !depth) { list.push(sel.slice(at, i)); at = i + 1; } }
    list.push(sel.slice(at));
    if (list.some((x) => !named.test(x))) return false;
  }
  return true;
}

/* Each component's hash with every component it places, transitively (a component a contract names anywhere, placed or
   swapped to, that the library holds; `library` by component name, each with its folder), over each one's own hash and
   what all share: so a change to one moves it and what places it, nothing else. */
export function closureHashes(library, own, shared, only = []) {
  const byFolder = Object.fromEntries(Object.values(library).map((c) => [c.folder, c]));
  const hash = (xs) => createHash('sha1').update(xs.join('\0')).digest('hex'), closure = closuresOf(library);
  return Object.fromEntries(Object.keys(byFolder).filter((f) => !only.length || only.includes(f)).map((f) => [f, hash([shared, ...[...closure([f])].sort().map((g) => `${g}:${own[g]}`)])]));
}

/* The read cache's line for a run, summed from each reading's output (from-code's `read cache: …` line): answers kept
   (hits), combinations asked of the page (misses), answers newly kept and readings that launched Chrome, over the
   readings that said one (from-code cacheStatsOf, the one reader of its cacheSaid); null where none did (the cache off,
   nothing read). Tested by test-eval.mjs. */
export function cacheLine(outputs, what) {
  const t = { n: 0, hits: 0, misses: 0, kept: 0, launched: 0 };
  for (const o of outputs) {
    const s = cacheStatsOf(o);
    if (!s) continue;
    t.n++; t.hits += s.hits; t.misses += s.misses; t.kept += s.kept; if (s.launched) t.launched++;
  }
  return t.n ? `${what} read cache: ${t.hits} hits, ${t.misses} misses (combinations asked of the page), ${t.kept} answers newly kept; Chrome launched by ${t.launched} of ${t.n} readings` : null;
}

/* The refusals of the browser leg that need no browser: a mapping with an exception saying no why (external.mjs unsaidWhy,
   the words from-code says it in). { component: { kind, message } } over `only` (every mapped component where empty). A
   refusal that needs the build's stories (a story not found) is not here: only a read says it. */
export async function precheckRefusals(label, only = []) {
  const { loadParity } = await import('../parity/project.mjs'), { unsaidWhy } = await import('../parity/external.mjs');
  let project; try { project = await loadParity(label); } catch { return {}; }
  // (only a compared library is opened by external.mjs openLibrary, whose entryOf says it; a governed one is read by run.mjs)
  if (project.mode !== 'compared') return {};
  const out = {};
  for (const t of project.targets || []) {
    if (only.length && !only.includes(t.folder)) continue;
    const message = t.mapping && unsaidWhy(t.folder, t.mapping);
    if (message) out[t.folder] = { kind: 'unsaid-why', message };
  }
  return out;
}

/* A contract's combinations of its enum and boolean props (each prop's values multiplied, the invalid ones included). */
export const combinationCount = (contract) => Object.values((contract && contract.props) || {}).filter((p) => p && (p.type === 'enum' || p.type === 'boolean')).reduce((n, p) => n * (p.type === 'boolean' ? 2 : Math.max(1, (p.values || []).length)), 1);
/* The seconds a component's last reading took (from-code's report `seconds`), or null where none is kept. */
const lastSeconds = (file) => { try { const s = JSON.parse(fs.readFileSync(file, 'utf8')).seconds; return typeof s === 'number' ? s : null; } catch { return null; } };
/* A leg's queue, in place, longest first: with `jobs` lanes, the component that takes longest never starts last and then
   runs alone (2026-12-17: one of a library's took its legs 25 and 60 minutes past every other, started last as listed).
   How long by its last reading's own `seconds`; one never read goes before every one that was (its time unknown);
   ties by its combination count (combinationCount), then as listed. The count alone ranks poorly (a date picker of 40
   combinations took 303s, a tag of 640 took 103s), so the reading's time leads. Which lane reads a component changes no
   result: each is its own from-code process. Tested by test-eval.mjs. */
export function queueLongestFirst(todo) {
  const time = (x) => (typeof x.seconds === 'number' ? x.seconds : Infinity);
  const at = new Map(todo.map((x, i) => [x, i]));
  return todo.sort((a, b) => (time(b) === time(a) ? 0 : time(b) > time(a) ? 1 : -1) || combinationCount(b.contract) - combinationCount(a.contract) || at.get(a) - at.get(b));
}
/* A leg's queue as readSelf takes it: each { folder, contract, file } with its last reading's seconds, longest first. The
   order had been written and tested and no leg used it (2026-12-22, report 08cc3b82). `took`: { folder: seconds } where the
   last reading's file is gone (readTwice clears each before it reads). Tested by test-eval.mjs. */
export const legQueue = (todo, took = {}) => queueLongestFirst(todo.map((x) => ({ ...x, seconds: lastSeconds(x.file) ?? took[x.folder] ?? null })));

/* contract → to-markup and to-code → Chrome → from-code's walk → contract, per component (from-code --self), `jobs` at a
   time (each its own browser), stopping after three failures in a row. Each reading is noted with the hash of what it
   was read from (selfInputs); `changed` reads only the components whose hash moved since their last reading (the second
   trip: since the first reading it goes round from, too). */
export async function readSelf(where, label, only, second = false, { changed = false, jobs = 1, browser = false, outcomes = null, took = {} } = {}) {
  // the browser leg: the project's own code as its host renders it (from-code with no flag, written to parity/from-code),
  // with no inputs of the toolkit's own to key it by: fingerprinted by its contract and Chrome in the reading itself
  const { inputs, own } = browser ? { inputs: {}, own: {} } : await selfKeys(label, where, only);
  const firstOf = (folder) => read1(path.join(where.projectDir, 'round-trip', 'self', 'from-code', `${folder}.json`));
  const read1 = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };
  const keyOf = (folder) => (second ? secondKey(inputs[folder], firstOf(folder)) : inputs[folder]);
  const reader = readerCode(), chrome = installedChrome();
  // (with the project's own inputs alone, `own`, and the toolkit commit it was read on, `toolkit`: what a push holds it to)
  const ownOf = (folder) => (own[folder] && (second ? secondKey(own[folder], firstOf(folder)) : own[folder]));
  const toolkit = toolkitCommit();
  const seen = (folder) => ({ inputs: keyOf(folder), own: ownOf(folder), reader, chrome, toolkit });
  const leg = browser ? 'browser' : second ? 'second' : 'self';
  const taken = readTaken(where.projectDir)[leg] || {};
  const todo = [];
  for (const { folder, contract } of contracts(where)) {
    if (only.length && !only.includes(folder)) continue;
    const file = browser ? path.join(where.projectDir, 'parity', 'from-code', `${folder}.json`) : path.join(where.projectDir, 'round-trip', second ? 'self2' : 'self', 'from-code', `${folder}.json`);
    if (changed && !browser && taken[folder] && taken[folder].inputs === keyOf(folder) && fs.existsSync(file)) { console.log(`${folder}: unchanged since its last reading`); continue; }
    todo.push({ folder, contract, file });
  }
  // (each component's refusal by its kind, from-code's `[refused: kind]`, or null where it was read or broke the run)
  let fails = 0, stopped = false;
  const kinds = [], cached = [], refusals = {};
  const one = ({ folder, contract }) => new Promise((done) => {
    execFile('node', [path.join(HERE, 'from-code.mjs'), '--project', label, folder, ...(browser ? [] : [second ? '--second' : '--self'])], { encoding: 'utf8', maxBuffer: 64 << 20 }, (e, stdout, stderr) => {
      const ok = !e, out = ok ? stdout : `${stdout || ''}${stderr || ''}`;
      cached.push(stdout || '');
      // its own summary line, else the last line that is not a stack frame (what went wrong)
      const lines = outputLines(out);
      // (a refusal's kind from whichever line says it, the last first, and that line is the one shown: it need not be the
      // output's last)
      const said = !ok && e.code === 3 ? lines.find((l) => /\[refused: [^\]]+\]\s*$/.test(l)) : null;
      const kind = !ok && e.code === 3 ? (said ? said.match(/\[refused: ([^\]]+)\]\s*$/)[1] : 'no kind said') : null;
      const last = said || failureLine(lines, folder);
      console.log(`${folder}: ${ok ? last.split(' — ')[0] : `not read — ${last}`}`);
      kinds.push(kind);
      if (kind) refusals[folder] = { kind, message: last };
      if (ok) {
        fails = 0;
        if (browser) noteTaken(where.projectDir, 'browser', folder, contract, false, { chrome, toolkit });
        else if (!second) noteTaken(where.projectDir, 'self', folder, contract, false, seen(folder));
        // the second trip is fingerprinted with the first reading it went round from
        else { const f = firstOf(folder); if (f) noteTaken(where.projectDir, 'second', folder, JSON.parse(f).asFigma, false, seen(folder)); }
      } else {
        process.exitCode = 1;
        // (said in taken, so measure reports it rather than an older reading's file as current; a refusal's kind as its own
        // field, `refused`, since a long message is cut before the kind it ends in: from-code's noFirstReading reads it)
        noteTaken(where.projectDir, leg, folder, second ? ((() => { try { return JSON.parse(firstOf(folder)).asFigma; } catch { return null; } })() || contract) : contract, false, { failed: last.slice(0, 300) || 'no output', refused: kind });
        // (on the browser leg a component its code cannot be read for as mapped, from-code's refusal, exit 3, is a finding
        // said beside it, never a broken run: no story named for it, a story that draws none of it)
        // (on any leg: the self leg's text in faces the project does not serve is one too)
        // (and it breaks a row of failures: three in a row means three broken runs one after another)
        if (kind) fails = 0;
        else if (++fails >= 3 && !stopped) { stopped = true; console.log('three failures in a row: stopped'); }
        // (one that cannot open the project, its host or its build, exit 2, counts: that is the run broken)
        // (refusals never stop the run, however many share a reason: each is a finding about its component, fonts
        // included, which are per component; a build that is not the library's is said by from-code as exit 2)
      }
      done();
    });
  });
  // between components, with none running, the measuring lock goes to whoever waits for it and comes back (lock.mjs
  // yieldIfWanted): a run never keeps a slot for hours while a land or another measure queues
  const lock = await import('../shared/lock.mjs');
  const queue = legQueue(todo, took);
  let running = 0, pausing = null;
  const pause = () => pausing || (pausing = (async () => {
    while (running) await new Promise((r) => setTimeout(r, 500));
    await lock.yieldIfWanted(`eval.mjs ${process.argv.slice(2).join(' ')}`, { say: (l) => console.log(l) });
    pausing = null;
  })());
  await Promise.all(Array.from({ length: Math.max(1, Math.min(jobs, queue.length)) }, async () => {
    while (queue.length && !stopped) {
      if (pausing || lock.wanted()) { await pause(); continue; }
      // (a component read is a piece of work: until one is, a slot just taken is not given up, lock.mjs worked)
      running++; try { await one(queue.shift()); } finally { running--; lock.worked(); }
    }
  }));
  // what the read cache answered over the run, one line (each reading says its own on a stdout no one sees)
  { const l = cacheLine(cached, `${label} ${leg}`); if (l) console.log(l); }
  // the run's refusals, its own line: findings about components, never counted as the run broken
  // (--outcomes <file>: each component's refusal, its kind and message, as JSON, for the land's gate; the one format of them)
  if (outcomes) fs.writeFileSync(outcomes, JSON.stringify(refusals));
  const refused = kinds.filter(Boolean);
  if (refused.length) { const by = {}; for (const k of refused) by[k] = (by[k] || 0) + 1; console.log(`${refused.length} of ${kinds.length} refused as findings (exit 3): ${Object.entries(by).sort((a, b) => b[1] - a[1] || byCodePoint(a[0], b[0])).map(([k, n]) => `${k} ${n}`).join(', ')}`); }
  // (whether three failures in a row stopped it: --refresh reads no leg after one that stopped)
  return { stopped };
}

/* --refresh: every stale reading on the self, second and browser legs read again, the leg's components at once, and
   each said by what came back: the same rows (the reading current again, stamped with today's inputs and reader), other
   rows (a change for --check and --accept to weigh), or still not current (with why). A reading is stale by its
   fingerprint (the reader's code, its inputs, its contract, Chrome, the build), which says what might have moved, not
   that its rows did: after a toolkit landing that touched the reader, every reading is stale and nearly all read back
   the same. The self and second legs read through the read cache (read-cache.mjs), so a change to how the page's
   answers are interpreted re-reads with no Chrome; the browser leg reads through Chrome. A reading read by an older
   reader's code (olderCode) is taken as stale here, so its rows are held to the new ones. The Figma leg is the draw's
   (--draw), never refreshed here. Returns { measure, still (readings still not current), stopped }; the command exits 1
   where any is still not current or a leg stopped. */
// (the components on a leg whose reading is stale, as measured with { older: true })
export const dueOf = (cs) => Object.entries(cs || {}).filter(([, x]) => x.rows && x.stale).map(([c]) => c);
/* Each read-again component by what came back: { same, changed, still }, `was` and `now` a leg's measure before and
   after; the same only where every field the counts and verdicts read is (COUNTED). Tested by test-eval.mjs. */
const COUNTED = ['rows', 'left', 'lacks', 'predicted', 'cut', 'assisted', 'skippedCombinations'];
export function refreshed(was, now, due) {
  const out = { same: [], changed: [], still: [] };
  for (const c of due) {
    const a = (was || {})[c] || {}, b = (now || {})[c] || {};
    if (b.stale || !b.rows) out.still.push(`${c} (${b.stale || b.skipped || 'not measured'})`);
    else if (a.rows && COUNTED.every((k) => JSON.stringify(a[k]) === JSON.stringify(b[k]))) out.same.push(c);
    else out.changed.push(`${c} (${a.rows ? a.rows.length : 'no'} → ${b.rows.length} rows)`);
  }
  return out;
}
export const REFRESH_LEGS = ['self', 'second', 'browser'];
export async function refresh(where, label, only = [], { legs = REFRESH_LEGS, jobs = 4, read = readSelf, today = todayBuilt, say = console.log } = {}) {
  const now = async () => measure(where, only, await today(label, where, only, () => {}), { legs: REFRESH_LEGS, older: true });
  let m = await now(), still = 0;
  // (in this order: a second reading goes round from the first, so one the self leg reads again is due after it)
  for (const leg of REFRESH_LEGS.filter((l) => legs.includes(l))) {
    const due = dueOf(m.legs[leg]);
    if (!due.length) { say(`${label} ${leg}: nothing stale`); continue; }
    const t0 = Date.now(), was = m.legs[leg];
    const ran = await read(where, label, due, leg === 'second', { jobs, browser: leg === 'browser' });
    m = await now();
    const r = refreshed(was, m.legs[leg], due), s = Math.round((Date.now() - t0) / 1000);
    still += r.still.length;
    say(`${label} ${leg}: ${due.length} stale read again in ${Math.floor(s / 60)}m${String(s % 60).padStart(2, '0')}s: ${r.same.length} the same rows, current again; ${r.changed.length} other rows${r.changed.length ? ` (${r.changed.join(', ')})` : ''}; ${r.still.length} still not current${r.still.length ? ` (${r.still.join('; ')})` : ''}`);
    // (a leg stopped by three failures in a row is the run broken: the legs after it are not read on top of it)
    if (ran && ran.stopped) { say(`${label} ${leg}: stopped after three failures in a row; the legs after it not read`); return { measure: m, still, stopped: true }; }
  }
  return { measure: m, still, stopped: false };
}

/* The self leg read twice: a reading that is not the same both times is a measure that cannot be trusted. Returns the
   exit code: 1 where any differs or was not read. */
async function readTwice(where, label, only, opts) {
  const dir = path.join(where.projectDir, 'round-trip', 'self', 'from-code');
  // a reading less what every run changes (its date, its seconds; shared/output.mjs writeReport's volatile fields)
  const snap = () => Object.fromEntries(contracts(where).filter(({ folder }) => !only.length || only.includes(folder)).map(({ folder }) => { try { const { at, seconds, ...r } = JSON.parse(fs.readFileSync(path.join(dir, `${folder}.json`), 'utf8')); return [folder, JSON.stringify(r)]; } catch { return [folder, null]; } }));
  // each pass starts with no readings, so one that fails is missing, never the last pass's file compared with itself
  const clear = () => { for (const f of Object.keys(snap())) fs.rmSync(path.join(dir, `${f}.json`), { force: true }); };
  // both passes read through Chrome (no read cache, read-cache.mjs): it is Chrome's readings this holds to each other
  const was = process.env.TOOLKIT_READ_CACHE; process.env.TOOLKIT_READ_CACHE = 'off';
  // (each component's last seconds, taken before the first clear: they order both passes)
  const took = Object.fromEntries(Object.keys(snap()).map((f) => [f, lastSeconds(path.join(dir, `${f}.json`))]));
  let first, second;
  try {
    clear(); await readSelf(where, label, only, false, { ...opts, took }); first = snap();
    clear(); await readSelf(where, label, only, false, { ...opts, took }); second = snap();
  } finally { if (was === undefined) delete process.env.TOOLKIT_READ_CACHE; else process.env.TOOLKIT_READ_CACHE = was; }
  const differ = Object.keys(first).filter((f) => first[f] === null || second[f] === null || first[f] !== second[f]);
  for (const f of differ) console.log(`  ${f}: ${first[f] === null || second[f] === null ? 'not read' : 'read differently the second time'}`);
  // (each reading read the same both times is marked so on its taken.json entry, the one place that already says what a
  // reading was taken from, by its own key: a reading that is not the one marked is not trusted (staleToday), whatever
  // read it since; status.mjs --meets S2 reads it)
  markRepeated(where.projectDir, Object.keys(first).filter((f) => !differ.includes(f)), dir);
  console.log(`${label} self, read twice: ${Object.keys(first).length - differ.length} of ${Object.keys(first).length} the same both times`);
  return differ.length || process.exitCode ? 1 : 0;
}

/* The rounds ledger: each --projects run appends, per library, one line per leg it measured to the projects root's
   <home>/round-trip/rounds.jsonl, beside accepted.json and committed with it, the trend of the Aim across rounds. A line: { commit (the toolkit's), date, library, leg, same, strictly (null where no
   reading is tagged), apartFromGaps and gapsByKind (S2's tier, isSameApartFromGaps, and its gaps by kind; null and none
   where strictly is), measured (not stale), stale, of (components on the leg), definition (the strict rule's version),
   mechanisms (the top five by roundMechanisms: key, strict, same, components), sameSet and setAsideSet (the components
   counted in same and setAside, by folder), strictSet (those counted in strictly) and staleSet (those stale, so not known either way; neither where no reading is tagged) }. Pure: lines from a measure. */
export const roundsFile = (projectDir) => path.join(projectDir, 'round-trip', 'rounds.jsonl');
/* The legs today's inputs could not be checked for, with why: { leg: why }. A line for such a leg says so (`unchecked`). */
export const uncheckedLegs = (today = {}) => ({ ...(today.selfUnchecked && { self: today.selfUnchecked, second: today.selfUnchecked }), ...(today.browserUnchecked && { browser: today.browserUnchecked }), ...(today.figmaUnchecked && { figma: today.figmaUnchecked }) });
export function roundLines(label, { legs }, { commit, date, top = 5, unchecked = {} }) {
  return Object.entries(legs).flatMap(([leg, cs]) => {
    const m = Object.values(cs).filter((x) => x.rows);
    if (!m.length) return [];
    const fresh = m.filter((x) => !x.stale), tagged = m.some((x) => !x.untagged);
    const by = Object.fromEntries(Object.entries(cs).filter(([, x]) => x.rows && !x.stale).map(([c, x]) => [c, mechanismEntries(x)]).filter(([, e]) => e.length));
    // (and the components the same once what the library itself holds back is set aside, the library tier, with those
    // rows counted by the fact or gap that sets each aside: the strict count stands beside it, never replaced; all three
    // over the same readings, a stale one in none, as isSame and isSameApartFromLibrary count it)
    const aside = {};
    for (const x of fresh) for (const r of x.left || []) if (LIBRARY.has(r.gap)) aside[r.gap] = (aside[r.gap] || 0) + 1;
    // (and which components those are, by folder, so a later round names the one that flipped: roundFlips)
    const named = (test) => Object.entries(cs).filter(([, x]) => x.rows && test(x)).map(([c]) => c).sort(byCodePoint);
    // (and, beside strictly, the components the same apart from named gaps, S2's tier, with those gaps counted by kind
    // over the components it counts: null where strictly is)
    const gaps = {};
    for (const x of m.filter((y) => isSameApartFromGaps(y))) {
      for (const u of x.unsaid || []) gaps[u.kind] = (gaps[u.kind] || 0) + 1;
      // (and the rows of a kind the list sets aside itself, text-width-rounded)
      for (const k of x.kinds || []) if (k && k !== 'generator-unsaid' && Object.hasOwn(NAMED_GAPS, k)) gaps[k] = (gaps[k] || 0) + 1;
    }
    return [{ commit, date, library: label, leg, same: m.filter(isSame).length, strictly: tagged ? m.filter(isStrict).length : null, apartFromGaps: tagged ? m.filter((y) => isSameApartFromGaps(y)).length : null, ...(tagged && { gapsByKind: gaps }), setAside: m.filter(isSameApartFromLibrary).length, setAsideRows: aside, sameSet: named(isSame), setAsideSet: named(isSameApartFromLibrary), measured: fresh.length, stale: m.length - fresh.length, of: Object.keys(cs).length, definition: DEFINITION_VERSION,
      mechanisms: mechanisms(by).slice(0, top).map((g) => ({ key: g.key, strict: g.finishes, same: g.finishesSame, components: g.components })), ...(unchecked[leg] && { unchecked: [unchecked[leg]] }),
      // (a self or second line names each reading it counted by its own key: --meets holds the readings judged today to them)
      // (and those counted strictly, by folder as sameSet is, and those stale, on a held-out line too: measure.mjs holds each unit
      // to the last line that knew it, one stale or not read told from one fallen; and each short of it, by name and why: notStrictOf)
      ...(tagged && { strictSet: named(isStrict), staleSet: named((x) => x.stale), notStrict: notStrictOf(Object.entries(cs)) }),
      ...((leg === 'self' || leg === 'second') && { read: Object.fromEntries(Object.entries(cs).filter(([, x]) => x.rows).map(([c, x]) => [c, x.reading || null]).sort(([a], [b]) => byCodePoint(a, b))) }) }];
  });
}
/* A report's round lines (--diff --round): one per leg (roundLines), or, given the ledger sets of a run with --held-out
   (ledgerSets), each set its own lines as a draw's are (setLines: `partial` where the set was not measured whole), the
   held-out set's marked `set` and without a Figma line, the held-out Figma reading being the draw's alone. Pure. */
export const reportRoundLines = (label, m, at, sets = null) => (!sets ? roundLines(label, m, at)
  : setLines(sets, (names, set) => roundLines(label, { legs: Object.fromEntries(Object.entries(m.legs).filter(([leg]) => !set || leg !== 'figma').map(([leg, cs]) => [leg, Object.fromEntries(Object.entries(cs).filter(([c]) => names.includes(c)))])) }, at).map(({ notStrict, ...l }) => (set ? { ...l, set } : { ...l, ...(notStrict && { notStrict }) }))));
/* The round a report appends (--diff --round): reportRoundLines over the sets the library's files put the scope in
   (ledgerSets, librarySets) where the run took --held-out (`held`), else one line per leg as before. */
export const reportRound = (where, label, m, at, scope, held, before = null) => reportRoundLines(label, withKinds(where, withReadings(where.projectDir, m, before)), at, held ? ledgerSets(scope, librarySets(where.projectDir, contracts(where).map(({ folder }) => folder), held)) : null);
/* Whether --held-out is refused: it goes beside --panel, and only on a draw, a self or second read, or a round
   (--diff --round); a plain report, a diff with no round, --browser or --refresh would fold the held-out set into the
   panel's headline. Pure. */
export const heldOutRefused = ({ heldOut, panel, into, self, second, showDiff, round }) => !!heldOut && !(panel && (into || self || second || (showDiff && round)));
/* The toolkit's commit a round was measured on, or null outside a checkout. */
const toolkitCommit = () => { try { return execFileSync('git', ['-C', HERE, 'rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; } };

/* A measuring leg's step and a project's round step, as eval.mjs takes them: the one spelling --projects and
   measure.mjs both run. `how`: --changed (a component whose inputs are its last reading's keeps it) or --twice (the self
   leg read twice, held to repeat). */
export const legArgs = (p, leg, jobs, how) => ['--project', p, `--${leg}`, '--panel', '--held-out', ...(how ? [how] : []), '--jobs', String(jobs)];
export const roundArgs = (p) => ['--project', p, '--panel', '--held-out', '--diff', '--round'];
/* Every project's panel measured in turn (--projects): per project each leg (--self, then --second, each --changed) and then --diff, each
   its own eval.mjs process, so each measuring leg takes the lock and lets it go, and a queued bin/land gets in between. Each
   step is logged `== HH:MM <args>` before and `== rc N` after; three failures in a row (rc 2 or more) stop the run.
   run(args) → its exit code; say(line) logs. Returns 1 when any step returned 2 or more (stopped or not), else 0. */
/* Whether an eval.mjs or write.cjs run failed: at 2 or more (an error, a crash included: the process handlers below); its 1
   is findings (eval) or a component or more not derived (write.cjs), never a failure. runAll, drawAll and measure.mjs read it. */
export const stepFailed = (rc) => rc >= 2;
export async function runAll(projects, legs, { run, say, jobs = 4, now = () => new Date() }) {
  const hhmm = () => now().toTimeString().slice(0, 5);
  let fails = 0, failed = false;
  for (const p of projects) {
    // (each leg --changed: a component whose inputs, the reader's code among them, are its last reading's keeps that
    // reading, the same one --twice holds a second read to)
    // (the held-out set read and lined beside the panel, each its own line: a stage's exit holds both; a library with none
    // reads its panel alone, said)
    for (const args of [...legs.map((l) => legArgs(p, l, jobs, '--changed')), roundArgs(p)]) {
      say(`== ${hhmm()} ${args.join(' ')}`);
      const rc = await run(args);
      say(`== rc ${rc}`);
      if (!stepFailed(rc)) { fails = 0; continue; }
      failed = true;
      if (++fails >= 3) { say('== three failures in a row: stopped'); return 1; }
    }
  }
  say(`== done ${hhmm()}`);
  return failed ? 1 : 0;
}

/* Every project's panel drawn into its draw.scratch (--projects … --draw), through one service started for the run: the
   Desktop Bridge plugin in each open file dials every service in 9223–9232, a running one within 10 s of it appearing
   (its /health discovery), and /exec routes a call by its file, so one service on one free port serves every library,
   with no service swapped and no plugin rerun between them. Each draw is its own eval.mjs (--project <p> --draw <scratch>
   --panel), told the service by TOOLKIT_BRIDGE_PORT, holding its file's lock, its probe refusing a file that is not fit;
   up to `jobs` at once through the bridge (each file is its own plugin, its own socket and its own renderer in Figma),
   one at a time in the cloud. The service is stopped at the end, whatever happened, unless borrowed (serviceForDraw),
   which is left running. targets [{ label, scratch }]; start() → { port, stop, borrowed? } or throws; files(port) → the
   file keys connected there; run(args, env, apart) → exit code; apart(label) → a file for a draw's output while others
   run (asyncStepRunner); say(line) logs. 0 when every draw ended 0, 1 otherwise; three failures in a row (rc 2 or more,
   in the order they end) stop the run: no draw is started after, those running end on their own. */
/* drawAll's service: a running one every scratch file is already connected to, borrowed and left running (the plugin
   never dials one started after it), else one started for the run (startService). → { port, stop, borrowed } */
export async function serviceForDraw(keys, { connected, start }) {
  const near = await connected(keys);
  // (a dashboard started on demand, kept alive while the run lives by connectedService, let go at its end)
  if (near) return { port: near.port, stop: async () => { if (near.onDemand) (await import('../figma-audit/services.mjs')).letGo(near); }, borrowed: true };
  return start();
}

/* Every target's file waited for until it is connected to the service or the wait is out, said: → { want, missing }. */
async function connectedFiles(svc, targets, { files, say, wait, poll, sleep }) {
  const want = targets.map((t) => t.scratch);
  let have = svc.cloud ? want : [];
  for (const t0 = Date.now(); !svc.cloud; await sleep(poll)) {
    try { have = await files(svc.port); } catch { have = []; }
    if (want.every((k) => have.includes(k)) || Date.now() - t0 >= wait) break;
  }
  const missing = targets.filter((t) => !have.includes(t.scratch));
  say(missing.length ? `== not connected after ${wait / 1000} s: ${missing.map((t) => `${t.label}'s ${t.scratch}`).join(', ')}: open it in Figma and run the Desktop Bridge plugin in it` : `== every file connected: ${want.join(', ')}`);
  return { want, missing };
}

/* --adopt-legacy: what this tool recorded in the Desktop Bridge plugin's private plugin data copied to shared, in each
   target's scratch file (to-figma's ADOPT), through the same service a draw uses, which is stopped at the end. The
   copy runs through the bridge only: Figma's cloud cannot read private plugin data. targets [{ label, scratch }];
   start() → { port, stop, borrowed? }; files(port); exec(svc, fileKey, code) → ADOPT's answer. 0 when every file was
   adopted, 1 where one was not connected or refused. */
export async function adoptAll(targets, { start, files, exec, say, wait = 60000, poll = 1000, sleep = (ms) => new Promise((ok) => setTimeout(ok, ms)) }) {
  let svc;
  try { svc = await start(); } catch (e) { say(`no service for the run: ${e.message}`); return 1; }
  let failed = false;
  try {
    const { missing } = await connectedFiles(svc, targets, { files, say, wait, poll, sleep });
    for (const t of targets) {
      if (missing.includes(t)) { failed = true; continue; }
      try {
        const r = await exec(svc, t.scratch, ADOPT);
        say(`${t.label}: ${t.scratch}: ${r.pages} page record(s), ${r.nodes} node mark(s)${r.owner ? ' and the owner claim' : ''} copied to shared plugin data${r.pages + r.nodes + r.owner ? '' : ' (nothing left to copy)'}`);
      } catch (e) { failed = true; say(`${t.label}: ${t.scratch}: not adopted: ${e.message}`); }
    }
  } finally { await svc.stop(); }
  return failed ? 1 : 0;
}

export async function drawAll(targets, { start, files, run, say, extra = [], jobs = 3, apart = null, wait = 60000, poll = 1000, now = () => new Date(), sleep = (ms) => new Promise((ok) => setTimeout(ok, ms)) }) {
  const hhmm = () => now().toTimeString().slice(0, 5);
  let svc;
  try { svc = await start(); } catch (e) { say(`== no service for the run: ${e.message}`); return 1; }
  let failed = false, stopped = null;
  try {
    say(svc.cloud ? `== ${hhmm()} drawing through Figma's cloud: no service, no Figma app` : svc.borrowed ? `== ${hhmm()} the service on port ${svc.port}, every file already connected to it, borrowed (left running)` : `== ${hhmm()} a service for the run on port ${svc.port}`);
    // every file waited for until it is connected or the wait is out; one still missing then is its draw's probe's to refuse
    // (in the cloud, none is waited for: each draw asks the cloud's sign-in itself)
    await connectedFiles(svc, targets, { files, say, wait, poll, sleep });
    // up to `jobs` libraries drawn at once through the bridge, each into its own file (drawTargets refuses two on one, and
    // each draw holds its file's lock besides): the service routes each call by its file and each file's plugin answers
    // its own; each draw's output goes to a log of its own (apart(label)) while it runs, whole into the run's when it ends.
    // In the cloud, one at a time: each draw is its own session there, never run side by side
    const width = svc.cloud ? 1 : Math.max(1, Math.min(jobs, targets.length)), queue = [...targets];
    let fails = 0;
    const lane = async () => {
      for (let t; !stopped && (t = queue.shift());) {
        const args = ['--project', t.label, '--draw', t.scratch, '--panel', '--held-out', ...extra];
        const own = width > 1 && apart ? apart(t.label) : null;
        say(`== ${hhmm()} ${args.join(' ')}${own ? ` (its output in ${own} until it ends)` : ''}`);
        const rc = await run(args, svc.cloud ? {} : { TOOLKIT_BRIDGE_PORT: String(svc.port) }, own);
        say(`== rc ${rc}${width > 1 ? ` (${t.label})` : ''}`);
        if (rc !== 0) failed = true;
        // (a stop lets the draws running end on their own: one killed mid-drawing would leave its file held)
        if (rc === ACCOUNT_RC) { if (!stopped) say(`== ${ACCOUNT_SPENT}: stopped`); stopped = true; continue; }
        if (!stepFailed(rc)) { fails = 0; continue; }
        if (++fails >= 3 && !stopped) { stopped = true; say('== three failures in a row: stopped'); }
      }
    };
    await Promise.all(Array.from({ length: width }, lane));
  } finally {
    await svc.stop();
    if (!svc.borrowed && !svc.cloud) say(`== service on port ${svc.port} stopped`);
  }
  if (stopped) return 1;
  say(`== done ${hhmm()}`);
  return failed ? 1 : 0;
}

/* A service started for a run (drawAll's start): this checkout's server.mjs, --transient (the bridge only: no site, no
   filing, nothing watched, every route but the drawing's refused), serving a scratch folder of its own (an empty
   `audit` in the system temp folder, removed when it stops), never a project's records, since a draw needs only the
   bridge; on a port of `ports` (the bridge's range) that no registered project
   claims (`claimed`: one mid-restart has nothing listening for a few seconds) and that is free on every interface. It is
   started over an IPC channel, so it exits when this process does, however it ends (server.mjs's parent-disconnect
   exit), and its output goes to `log`. A port lost in a race is let go and the next tried, as onFreePort does: the
   service exiting before it answers (a console MCP bound it first: EADDRINUSE), or answering with [::1] held by
   another (`loopback6Clash`, where the plugin's `localhost` would reach that one). At most `tries` ports. Resolves with
   { port, stop, data } once it answers /status for its folder; stop() ends it and removes the folder. `free`, `spawn`,
   `status` and `sweepList` (the running services, for the sweep) are the tests'. */
export async function startService({ sweepList = null, log = null, ports = Array.from({ length: 10 }, (_, i) => 9223 + i), claimed = new Set(), free = null, spawn = spawnChild, status = null, tries = 3, timeout = 30000, poll = 250, settle = 500, sleep = (ms) => new Promise((ok) => setTimeout(ok, ms)) } = {}) {
  const isFree = free || (await import('../shared/free-port.mjs')).isFree;
  const { statusOf } = await import('../figma-audit/services.mjs'), { samePath } = await import('../shared/real-path.mjs');
  const ask = status || ((port) => statusOf({ port }));
  const tmp = (await import('node:os')).tmpdir();
  // (scratch folders an earlier run left, killed before its service could remove its own, swept first: any no running
  // service serves from)
  sweepScratch(tmp, sweepList || (await import('../figma-audit/services.mjs')).running);
  const scratch = fs.mkdtempSync(path.join(tmp, 'eval-draw-bridge-')), auditDir = path.join(scratch, 'audit');
  fs.mkdirSync(auditDir);
  // (whose run it is: a sweep by another run leaves it while this one lives)
  fs.writeFileSync(path.join(scratch, 'run.pid'), String(process.pid));
  const tidy = () => fs.rmSync(scratch, { recursive: true, force: true });
  process.on('exit', tidy);
  const done = () => { process.off('exit', tidy); tidy(); };
  const lost = [];
  for (const port of ports.filter((p) => !claimed.has(Number(p)))) {
    if (lost.length >= tries) break;
    if (!(await isFree(port))) continue;
    const out = log ? fs.openSync(log, 'a') : 'ignore';
    const child = spawn(process.execPath, [path.join(HERE, '..', 'figma-audit', 'server.mjs'), '--data', auditDir, '--port', String(port), '--transient'], { stdio: ['ignore', out, out, 'ipc'], env: process.env });
    let exited = null;
    child.on('exit', (code, signal) => { exited = code ?? signal ?? 'gone'; });
    const kill = () => { try { child.kill('SIGTERM'); } catch { /* gone */ } };
    process.on('exit', kill);
    const stop = async () => {
      process.off('exit', kill);
      if (exited == null) { kill(); for (let i = 0; i < 40 && exited == null; i++) await sleep(125); if (exited == null) try { child.kill('SIGKILL'); } catch { /* gone */ } }
      if (typeof out === 'number') try { fs.closeSync(out); } catch { /* closed */ }
    };
    let why = null;
    for (const t0 = Date.now(); ; await sleep(poll)) {
      if (exited != null) { why = `the service on ${port} exited (${exited}) before it answered`; break; }
      let st = null; try { st = await ask(port); } catch { /* not up yet */ }
      if (st && st.data && samePath(st.data, auditDir)) {
        // [::1] is bound just after 127.0.0.1: asked again once that has settled
        await sleep(settle);
        try { st = await ask(port); } catch { /* said below */ }
        if (exited != null) { why = `the service on ${port} exited (${exited})`; break; }
        if (st && st.loopback6Clash) { why = `[::1]:${port} is another's (${st.loopback6Clash})`; break; }
        // (the IPC channel left referenced would keep this process alive after its work: the child ends with it anyway)
        if (child.channel && child.channel.unref) child.channel.unref();
        if (child.unref) child.unref();
        return { port, data: auditDir, stop: async () => { await stop(); done(); } };
      }
      if (Date.now() - t0 >= timeout) { await stop(); done(); throw new Error(`the service on port ${port} did not answer in ${timeout / 1000} s${log ? `: see ${log}` : ''}`); }
    }
    await stop();
    lost.push(why);
  }
  done();
  throw new Error(`${lost.length ? `${lost.join('; ')}; ` : ''}no other port of ${ports[0]}–${ports.at(-1)} is free and unclaimed (a console MCP per Claude session, a service per project): close a session that holds one${log ? ` (the service's log: ${log})` : ''}`);
}

/* The run's scratch folders (`<temp>/eval-draw-bridge-*`) an earlier run left, removed as the next starts. Only what is
   plainly such a folder and plainly left: a real directory (never a symlink, whose target a removal would reach), owned
   by this user, older than `minAge` (one made a moment ago may not be in the process list yet), whose run's pid marker
   (`run.pid`) names no live process, and that no running service serves from. The name in `tmp` is removed, never a
   resolved path, and a removal that fails is passed over: a sweep never fails a run. list() → the running services
   ({ data }); `now`, `alive` and `rm` are the tests'. */
export function sweepScratch(tmp, list, { minAge = 60000, now = Date.now(), alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } }, rm = fs.rmSync } = {}) {
  let names = [];
  try { names = fs.readdirSync(tmp).filter((n) => /^eval-draw-bridge-/.test(n)); } catch { return; }
  if (!names.length) return;
  let used = [];
  try { used = list().map((x) => { try { return fs.realpathSync(x.data); } catch { return x.data; } }); } catch { return; }
  const uid = typeof process.getuid === 'function' ? process.getuid() : null;
  for (const n of names) {
    const at = path.join(tmp, n);
    let st; try { st = fs.lstatSync(at); } catch { continue; }
    if (!st.isDirectory() || st.isSymbolicLink() || (uid != null && st.uid !== uid) || now - st.mtimeMs < minAge) continue;
    let pid = null; try { pid = Number(fs.readFileSync(path.join(at, 'run.pid'), 'utf8').trim()) || null; } catch { /* no marker */ }
    if (pid && alive(pid)) continue;
    let real = at; try { real = fs.realpathSync(at); } catch { /* as named */ }
    if (used.some((d) => d === real || d.startsWith(real + path.sep))) continue;
    try { rm(at, { recursive: true, force: true }); } catch { /* left for the next sweep */ }
  }
}

/* A step of --projects … --draw, run without blocking (drawAll awaits it), so the signal handlers stay live while a
   draw runs, and several run at once. Each step leads a process group of its own (detached), and kill() signals every
   running step's group: a step's own children (to-figma, run by execFileSync) are stopped with it, never left drawing
   with the lock let go. `apart`: a file of the step's own, its output written there as it runs (steps side by side never
   interleave), then appended whole to the run's log (fd, else the terminal) and removed when it ends. */
export const asyncStepRunner = (fd, spawn = spawnChild) => {
  const running = new Set();
  const r = (args, env = null, apart = null) => new Promise((ok) => {
    const own = apart ? fs.openSync(apart, 'a') : null, out = own ?? fd ?? 'inherit';
    const c = spawn(process.execPath, [fileURLToPath(import.meta.url), ...args], { cwd: path.resolve(HERE, '../..'), stdio: ['ignore', out, out], detached: true, ...(env && { env: { ...process.env, ...env } }) });
    running.add(c);
    let ended = false;
    const end = (code) => {
      if (ended) return; ended = true; running.delete(c);
      if (own != null) {
        fs.closeSync(own);
        try { const text = fs.readFileSync(apart); if (fd == null) process.stdout.write(text); else fs.writeSync(fd, text); fs.rmSync(apart, { force: true }); } catch { /* left where it is, named in the run's log */ }
      }
      ok(code);
    };
    c.on('exit', (code) => end(code ?? 2));
    c.on('error', () => end(2));
  });
  r.kill = (sig = 'SIGTERM') => { for (const c of running) { try { process.kill(-c.pid, sig); } catch { try { c.kill(sig); } catch { /* gone */ } } } };
  return r;
};

/* SIGINT, SIGTERM and SIGHUP end the run through process.exit, so its exit handlers stop the service and remove its
   folder (without a handler a signal ends node with no 'exit'), every step running stopped first. */
export function exitOnSignals(run = null, proc = process) {
  for (const [sig, n] of [['SIGINT', 2], ['SIGTERM', 15], ['SIGHUP', 1]]) proc.on(sig, () => { try { if (run && run.kill) run.kill('SIGTERM'); } catch { /* gone */ } proc.exit(128 + n); });
}

/* The ports a run's service must not take: every running service's but a test's, and every always-on project's (one
   whose block says `publish`), under this run's projects root and the default one (the login item serves the default
   root's): an always-on service restarting has nothing listening for a few seconds, and a run that took its port then
   would leave it failing to bind until the run ends. Any other project's dashboard runs on demand (dashboards.mjs), so
   its port is free while it is stopped; opened during the run, it says its port is held. `projects` and `list` are
   the tests'. */
export function claimedPorts(projects = req('../snapshot/projects.cjs'), list = null) {
  const out = new Set();
  const read = () => { for (const h of projects.homes()) { const w = projects.layout(null, h.name); if (w && !w.error && w.port && w.publish) out.add(Number(w.port)); } };
  read();
  const was = process.env.TOOLKIT_PROJECTS_ROOT;
  if (was !== undefined) { delete process.env.TOOLKIT_PROJECTS_ROOT; try { read(); } finally { process.env.TOOLKIT_PROJECTS_ROOT = was; } }
  try { for (const x of (list || (() => []))()) if (x.port && !x.test) out.add(Number(x.port)); } catch { /* no listing: the projects' ports still held */ }
  return out;
}

/* --projects … --draw's libraries: each project's draw.scratch and panel, or why one cannot be drawn. targetOf(label) →
   { scratch, panel } or { error }. { targets: [{ label, scratch }] } or { error }. */
export function drawTargets(labels, targetOf) {
  const bad = [], targets = [];
  for (const label of labels) {
    const t = targetOf(label);
    if (t.error) { bad.push(t.error); continue; }
    if (!t.scratch) { bad.push(`${label}: no draw.scratch in its library settings: name the file it draws into there`); continue; }
    if (!t.panel) { bad.push(`${label}: no panel to draw: make one with eval.mjs --project ${label} --make-panel 30`); continue; }
    targets.push({ label, scratch: t.scratch });
  }
  const dup = targets.find((t, i) => targets.findIndex((u) => u.scratch === t.scratch) !== i);
  if (dup) bad.push(`${dup.label}: its draw.scratch ${dup.scratch} is another library's in this run too`);
  return bad.length || !labels.length ? { error: bad.join('\n') || PROJECTS_USAGE } : { targets };
}

/* Whether a run takes a measuring slot: every long leg does, but a draw through Figma's cloud alone, which waits on
   Figma and spends next to no CPU here (2.3 CPU-seconds over 44 minutes, 2026-12-06), takes none: it held one of the
   machine's slots for hours while two other draws queued. Its file is guarded in Figma itself (one drawing at a time). */
/* What a draw does once its route is chosen (to-figma.mjs chooseRoute): { say, exit, route, release, queue }. A refusal
   says its line and exits 1, nothing drawn. A fallback to the cloud says its line first and sets the route in `env` for
   the rest of the run and its children, so drawRoute agrees; lets go the measuring slot this process took for the bridge
   (TOOLKIT_LOCK_HELD names this pid; a parent's stays its own) where no leg of the run needs it (`legs`, holdsLock with
   the cloud route); and queues behind any other fallback (`queue`): a --projects draw on the bridge runs its lanes side by
   side, and the cloud draws one at a time (drawAll). */
export const routeTaken = (chosen, { env = process.env, pid = process.pid, legs = false } = {}) => {
  if (chosen.refuse) return { say: chosen.said, exit: 1 };
  if (chosen.route !== 'cloud') return { route: 'bridge' };
  env.TOOLKIT_DRAW_ROUTE = 'cloud';
  return { say: chosen.said, route: 'cloud', release: env.TOOLKIT_LOCK_HELD === String(pid) && !legs, queue: true };
};
/* Whether a component draw on the bridge, the probe having passed it with a warning (an import that never answered),
   can fall to the cloud if a drawing's import goes unanswered on its retry too: { cloud: true } or { why }. The route's
   rule is chooseRoute's, asked of a library check failed for the bridge's own cause (as the probe said it before it
   passed it, report 5977a55f); the cloud reaching the file is its first call answering (`trial`), as a cloud run's is.
   `token`: this machine's Figma token, which the cloud's answers are read over. */
export async function cloudFallBack({ env = process.env, token, trial }) {
  const chosen = chooseRoute(env, [{ check: 'library', ok: false, cause: 'plugin', said: 'an import unanswered on its retry too' }]);
  if (chosen.route !== 'cloud') return { why: 'the bridge is asked for by name (TOOLKIT_DRAW_ROUTE=bridge)' };
  if (!token) return { why: 'this machine has no Figma token, which the cloud reads its answers over (bin/set-key figma)' };
  try { await trial(); return { cloud: true }; } catch (e) { return { why: `the cloud's first call in the file failed (${String(e && e.message || e).split('\n')[0]})` }; }
}
export const holdsLock = ({ into, self, second, browser, refreshing, route }) => !!(self || second || browser || refreshing || (into && route !== 'cloud'));
/* A short read, the self or second leg of one component and nothing else: it takes the lock's short slot, or a measuring
   slot free sooner (lock.mjs hold short), so it starts within seconds beside a land's check and panel reads. */
export const shortRead = ({ self, second, into, browser, refreshing, panel, heldOut, mutate, names = [] }) => !!(self || second) && !into && !browser && !refreshing && !panel && !heldOut && !mutate && names.length === 1;
export const PROJECTS_USAGE = 'usage: eval.mjs --projects <label,label…> [--legs self,second] [--jobs N] [--log <file>]\n       eval.mjs --projects <label,label…> --draw [--keep-unchanged] [--jobs N] [--log <file>]   each library\'s panel drawn into its draw.scratch, through one service started for the run, N at once (3 unless said, 4 at most)\n       eval.mjs --projects <label,label…> --adopt-legacy   what the Desktop Bridge kept privately copied to shared, in each draw.scratch\n       eval.mjs --projects <label,label…> --offline-figma [--check]   the Figma leg\'s drawing run in Node; --check, the land\'s gate against the base\'s\n       (--log is read from the folder run in; the steps run from the toolkit\'s root, under a lock holder\'s lock if run under one)\n       exits 2 on a usage error, an unknown label or a --log it cannot write, 1 where a step ended with rc 2 or more';
/* --projects' options checked before any step runs: every label a project (labelError(p) → why not, or nothing), the
   legs known, jobs a whole number, the log made absolute against cwd. { error } or { projects, legs, jobs, log }. */
export function projectsOptions({ projects, legs, jobs, log, rest = [] }, { cwd, labelError }) {
  const ps = (projects || '').split(',').filter(Boolean), ls = (legs || 'self,second').split(',').filter(Boolean);
  if (rest.length || !ps.length || !ls.length || ls.some((l) => !['self', 'second'].includes(l)) || (jobs != null && !/^[1-9]\d*$/.test(jobs))) return { error: (rest.length ? `${rest[0]} is not an option here\n` : '') + PROJECTS_USAGE };
  const bad = ps.map((p) => labelError(p)).filter(Boolean);
  if (bad.length) return { error: bad.join('\n') };
  return { projects: ps, legs: ls, jobs: +(jobs || 4), log: log ? path.resolve(cwd, log) : null };
}
/* A step's run(args) → its exit code: this eval.mjs from the toolkit's root, its output to the log (fd) or the terminal,
   and the caller's environment unchanged, TOOLKIT_LOCK_HELD included: under a holder the steps stay under its lock
   (stripped, the first step would wait on it for ever); a plain run has none, so each measuring leg takes the lock and
   lets it go. `env`: what a step adds to it (drawAll's TOOLKIT_BRIDGE_PORT). spawn is spawnSync but in the tests. */
export const stepRunner = (fd, spawn = spawnSync) => (args, env = null) => spawn(process.execPath, [fileURLToPath(import.meta.url), ...args], { cwd: path.resolve(HERE, '../..'), stdio: ['ignore', fd ?? 'inherit', fd ?? 'inherit'], ...(env && { env: { ...process.env, ...env } }) }).status ?? 2;
/* The log opened to append, or why not: { fd } | { error }. */
/* One project's readings for --mechanisms, measured as the report measures them: against today's inputs (todayBuilt,
   which hashes every drawing: minutes, the price of a ranking that never ranks a reading of other inputs), so a reading
   whose inputs moved since is stale, left out of the ranking and never counted the same. `today` is the tests'. */
export async function rankReadings(label, where, panel, legs, today = todayBuilt) {
  const m = measure(where, panel, await today(label, where, panel, () => {}), { legs });
  const out = { asked: 0, by: {}, stale: [], same: [], strict: [], apart: [], held: [], self: legs.includes('self') ? { by: {}, stale: [] } : null };
  // (every component asked, a reading skipped among them: one whose last read failed is not measured, and said so)
  for (const l of legs) out.asked += Object.keys(m.legs[l] || {}).length;
  for (const l of legs) for (const [c, x] of Object.entries(m.legs[l] || {})) {
    const id = `${label}:${c}`;
    if (x.rows && x.stale) { out.stale.push(id); if (l === 'self') out.self.stale.push(id); continue; }
    if (!x.rows) continue;
    out.by[`${id}${legs.length > 1 ? ` (${l})` : ''}`] = mechanismEntries(x);
    if (l === 'self') out.self.by[id] = out.by[`${id}${legs.length > 1 ? ` (${l})` : ''}`];
    if (isSame(x)) out.same.push(id);
    if (isStrict(x)) out.strict.push(id);
    if (isSameApartFromForeign(x)) out.apart.push(id);
    if (isSameApartFromLibrary(x)) out.held.push(id);
  }
  return out;
}
/* What the mutation run's exit says (mutate.mjs): 0 passed; 1 under --check the floor failed; anything else, 1 without
   --check, 2 (a crash) or no status at all, an error that stops the run. */
export const mutateVerdict = (rc, check) => (rc === 0 ? null : rc === 1 && check ? 'floor' : 'error');
export const openLog = (file) => { try { return { fd: fs.openSync(file, 'a') }; } catch (e) { return { error: `cannot write the log ${file}: ${e.code || e.message}` }; } };

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  const argv = process.argv.slice(2);
  const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv.splice(i, 2)[1] : null; };
  const flag = (k) => { const i = argv.indexOf(k); if (i >= 0) argv.splice(i, 1); return i >= 0; };
  // a crash is an error (2), never findings (1): measure.mjs and runAll tell the two apart by it
  for (const ev of ['uncaughtException', 'unhandledRejection']) process.on(ev, (e) => { console.error(`eval.mjs: ${e && e.stack || e}`); process.exit(2); });
  const all = opt('--projects');
  if (all && flag('--mechanisms')) {
    // read only: each project's panel, its stored readings measured as the report measures them, grouped across all
    const legs = (opt('--legs') || 'self').split(','), by = {}, stale = [], same = [], strict = [], apart = [], held = [], byProject = {}, results = {};
    let asked = 0;
    for (const p of all.split(',')) {
      const w = req('../snapshot/projects.cjs').layout(null, p);
      if (w.error) { console.error(w.error); process.exit(2); }
      const panel = readPanel(w.projectDir);
      if (!panel) { console.error(`no panel at ${panelFile(w.projectDir)}: make one with --make-panel 30`); process.exit(2); }
      // an official contract derive would write otherwise is said
      const old = staleContracts(w.paths.components, panel);
      if (old.length) console.log(`warning: ${p}: ${old.length} official contract(s) are not what their specs derive now: run ${rewriteHint(w.paths.components)}`);
      const r = await rankReadings(p, w, panel, legs);
      byProject[p] = r.by; results[p] = r;
      asked += r.asked; Object.assign(by, r.by); stale.push(...r.stale); same.push(...r.same); strict.push(...r.strict); apart.push(...r.apart); held.push(...r.held);
    }
    console.log('(readings ranked against today\'s inputs, as the report measures them: one whose inputs moved since is stale, left out)');
    if (stale.length) console.log(`warning: ${stale.length} stale reading(s) left out of the ranking (${stale.slice(0, 3).join(', ')}${stale.length > 3 ? ', …' : ''}): read them again to rank them`);
    const all2 = Object.values(by);
    const n = (k) => all2.reduce((a, r) => a + r.filter(k).length, 0);
    console.log(`${all2.length} of ${asked} measured, ${same.length} the same, ${strict.length} strictly, ${apart.length} the same apart from another library's insides, ${held.length} the same apart from what the library holds back; ${n((r) => !r.mechanism)} rows, ${n((r) => r.mechanism && !r.assist && !(r.gap in STORED_GAPS) && !(r.gap in UNDRAWN))} left to code, ${n((r) => r.gap in STORED_GAPS)} the library's stored file holds, ${n((r) => r.gap in UNDRAWN)} not drawn by the Figma leg, ${n((r) => r.assist)} fields guessed`);
    console.log('  strict    same components  rows  mechanism (strict: components whose every entry is this one; same: every entry but the guesses)');
    const top = +(opt('--top') || 25);
    for (const g of mechanisms(by).slice(0, top)) console.log(`${String(g.finishes).padStart(8)} ${String(g.finishesSame).padStart(7)} ${String(g.components).padStart(10)} ${String(g.rows).padStart(5)}  ${g.key}\n            ${g.examples.join('\n            ')}`);
    // most components carry several mechanisms, so a single one finishes few: the components nearest the same, by how
    // many mechanisms they have left, are what an agent is briefed to finish whole
    const sum = (gs) => gs.reduce((s, g) => s + g.rows, 0);
    const near = nearest(by);
    console.log('\nnearest strictly the same (mechanisms left, entries: rows, rows left to code, fields guessed):');
    for (const [c, gs] of near.slice(0, +(opt('--near') || 15))) console.log(`  ${c}: ${gs.length}, ${sum(gs)} — ${gs.map((g) => g.key).join('; ')}`);
    // the stage's phase per project and its causes, by toolkit-standard §D 28
    const sc = stageCauses(byProject);
    console.log(`\nphase per project, on the self leg (toolkit-standard §D 28: detail when its biggest cause covers ${PHASE_DETAIL_MAX} of its units or fewer, none spans projects and lands stop moving units they did not touch; mechanics otherwise):`);
    for (const l of phaseLines(results)) console.log(l);
    console.log('\ncauses ranked by units completed, strictly (a mechanism: one shape failing in two units or two projects; a detail otherwise):\n  completes  units  rows  kind       projects  shape');
    for (const c of sc.slice(0, top)) console.log(`${String(c.completes).padStart(11)} ${String(c.units).padStart(6)} ${String(c.rows).padStart(5)}  ${c.kind.padEnd(9)}  ${c.projects.join(',')}  ${c.key}`);
    process.exit(0);
  }
  if (all && flag('--offline-figma')) {
    // the Figma leg's drawing run in Node against a stand-in for Figma (offline-figma.mjs): no bridge, no lock, seconds a
    // library; --check is the land's gate, each library drawn under this change's base code and under HEAD's
    const check = flag('--check'), accept = flag('--accept');
    if (argv.length || accept) { console.error(`${accept ? '--accept: no copy is kept; a change that moves a shape names it in its commit, Figma-shape: <library>/<component>: <why>' : `${argv[0]} is not taken with --offline-figma`}\nusage: eval.mjs --projects <label,label…> --offline-figma [--check]`); process.exit(2); }
    if (!check) guardLabels(all.split(',').filter(Boolean));
    const { offlineRun } = await import('./offline-figma.mjs');
    process.exit(await offlineRun(all.split(',').filter(Boolean), { check }));
  }

  if (argv.includes('--adopt-legacy')) {
    // what the bridge's private plugin data holds of this tool's records, copied to shared (adoptAll): one library's file
    // (--project <label> <fileKey>) or each library's draw.scratch (--projects a,b), through a service started for it
    flag('--adopt-legacy');
    const usage = 'usage: eval.mjs --project <label> --adopt-legacy <scratch fileKey>\n       eval.mjs --projects <label,label…> --adopt-legacy   each library\'s draw.scratch';
    const projects = req('../snapshot/projects.cjs'), one = opt('--project');
    let targets;
    if (all && !one && !argv.length) {
      const t = drawTargets(all.split(',').filter(Boolean), (label) => { const w = projects.layout(null, label); return w.error ? { error: w.error } : { scratch: ((libraryOf(label).lib || {}).draw || {}).scratch, panel: true }; });
      if (t.error) { console.error(t.error); process.exit(2); }
      targets = t.targets;
    } else if (one && !all && argv.length === 1 && !argv[0].startsWith('-')) {
      const w = projects.layout(null, one);
      if (w.error) { console.error(w.error); process.exit(2); }
      targets = [{ label: one, scratch: argv[0] }];
    } else { console.error(usage); process.exit(2); }
    guardLabels(targets.map((t) => t.label));
    const { statusOf, running, connectedService, figmaExec } = await import('../figma-audit/services.mjs');
    const serviceLog = path.join((await import('node:os')).tmpdir(), `eval-adopt-service-${process.pid}.log`);
    const say = (l) => console.log(l);
    process.exit(await adoptAll(targets, { start: () => serviceForDraw(targets.map((x) => x.scratch), { connected: connectedService, start: () => { say(`the service's log: ${serviceLog}`); return startService({ log: serviceLog, claimed: claimedPorts(projects, running), sweepList: running }); } }), files: async (port) => ((await statusOf({ port }, { timeout: 3000 })).files || []).map((f) => f.fileKey), exec: (svc, key, code) => figmaExec(svc, key, code, 120000), say }));
  }
  if (all && argv.includes('--draw')) {
    // each library's panel into its draw.scratch, through one service started here and stopped at the end (drawAll), up
    // to --jobs (3 unless said, 4 at most) at once, each its own eval.mjs holding its file's lock
    flag('--draw');
    const keep = flag('--keep-unchanged'), log = opt('--log'), jobsAt = argv.indexOf('--jobs'), jobs = jobsAt < 0 ? 3 : Number(opt('--jobs'));
    if (!Number.isInteger(jobs) || jobs < 1 || jobs > 4) { console.error(`--jobs takes the number of libraries drawn at once, 1 to 4 (they share one measuring slot, four cores)\n${PROJECTS_USAGE}`); process.exit(2); }
    if (argv.length) { console.error(`${argv[0].startsWith('-') ? `${argv[0]} is not taken with --projects … --draw` : `--draw under --projects takes no file key: each library draws into its own draw.scratch (${argv[0]})`}\n${PROJECTS_USAGE}`); process.exit(2); }
    const projects = req('../snapshot/projects.cjs');
    const t = drawTargets(all.split(',').filter(Boolean), (label) => {
      const w = projects.layout(null, label);
      if (w.error) return { error: w.error };
      let panel; try { panel = readPanel(w.projectDir); } catch (e) { return { error: `${label}: ${e.message}` }; }
      return { scratch: ((libraryOf(label).lib || {}).draw || {}).scratch, panel };
    });
    if (t.error) { console.error(t.error); process.exit(2); }
    guardLabels(all.split(',').filter(Boolean));
    const opened = log ? openLog(path.resolve(process.cwd(), log)) : { fd: null };
    if (opened.error) { console.error(opened.error); process.exit(2); }
    const { fd } = opened;
    const say = (l) => (fd == null ? console.log(l) : fs.writeSync(fd, l + '\n'));
    const { statusOf } = await import('../figma-audit/services.mjs');
    // the service's own output, kept apart from any project's folder: what it said when a draw went wrong
    const serviceLog = path.join((await import('node:os')).tmpdir(), `eval-draw-service-${process.pid}.log`);
    const { running } = await import('../figma-audit/services.mjs');
    const step = asyncStepRunner(fd);
    exitOnSignals(step);
    // (each draw's own output while it runs beside others: beside the run's log, else in the temp folder)
    const tmp = (await import('node:os')).tmpdir();
    const apart = (label) => (log ? path.resolve(process.cwd(), log).replace(/(\.log)?$/, `.${label}.part.log`) : path.join(tmp, `eval-draw-${process.pid}-${label}.log`));
    // a running service every scratch file is already connected to is used as it is (connectedService): the plugin never
    // dials one started after it
    const { connectedService } = await import('../figma-audit/services.mjs');
    // (the bridge's service only on the bridge route, the default: the cloud, TOOLKIT_DRAW_ROUTE=cloud, needs none)
    const cloudRoute = (() => { try { return drawRoute() === 'cloud'; } catch (e) { console.error(e.message); process.exit(2); } })();
    // the run's draws through the bridge share one measuring slot, held here for the run, each draw under it taking none:
    // a draw spends about one core, nearly all of it in Figma's renderer for its file, so up to four side by side are
    // one measure's load (lock.mjs: four cores a slot). Measured 2026-12-09, three libraries' panels drawn one at a time
    // (1154 s): Node 321 CPU-s, the three files' renderers 441, 174 and 137 CPU-s while each drew, 0.93 cores in all
    if (!cloudRoute) await (await import('../shared/lock.mjs')).hold(`eval.mjs ${process.argv.slice(2).join(' ')}`, { say });
    process.exit(await drawAll(t.targets, { start: cloudRoute ? async () => ({ cloud: true, stop: async () => {} }) : () => serviceForDraw(t.targets.map((x) => x.scratch), { connected: connectedService, start: () => { say(`== the service's log: ${serviceLog}`); return startService({ log: serviceLog, claimed: claimedPorts(projects, running), sweepList: running }); } }), files: async (port) => ((await statusOf({ port }, { timeout: 3000 })).files || []).map((f) => f.fileKey), run: step, say, jobs, apart, extra: keep ? ['--keep-unchanged'] : [] }));
  }
  if (all) {
    // no lock here: each measuring leg is its own eval.mjs, which takes it, so it is let go between steps
    const o = projectsOptions({ projects: all, legs: opt('--legs'), jobs: opt('--jobs'), log: opt('--log'), rest: argv }, { cwd: process.cwd(), labelError: (p) => req('../snapshot/projects.cjs').layout(null, p).error });
    if (o.error) { console.error(o.error); process.exit(2); }
    guardLabels(o.projects);
    const { legs, log, jobs } = o;
    const opened = log ? openLog(log) : { fd: null };
    if (opened.error) { console.error(opened.error); process.exit(2); }
    const { fd } = opened;
    const say = (l) => (fd == null ? console.log(l) : fs.writeSync(fd, l + '\n'));
    process.exit(await runAll(o.projects, legs, { run: stepRunner(fd), say, jobs }));
  }
  const figmaStaleAsked = flag('--figma-stale'), staleTodayAsked = flag('--stale-today');
  const outcomesFile = opt('--outcomes'), refusalsOnly = flag('--refusals'), label = opt('--project'), into = opt('--draw'), self = flag('--self'), keepUnchanged = flag('--keep-unchanged');
  // (the screens leg's source library, where it is not the project's registered one: --library <fileKey>)
  const sourceLibrary = opt('--library');
  const screensAsked = flag('--screens'), reference = opt('--reference'), inPlace = flag('--in-place'), redrawTemplates = flag('--redraw-templates'), templatesAt = opt('--pictures-at');
  const browser = flag('--browser'), refreshing = flag('--refresh'), legsAsked = opt('--legs');
  const pinned = flag('--pinned'), acceptStale = flag('--accept-stale'), round = flag('--round'), fields = flag('--fields'), check = flag('--check'), accept = flag('--accept'), showDiff = flag('--diff'), panel = flag('--panel'), byCause = flag('--causes'), twice = flag('--twice'), second = flag('--second');
  const makeAt = argv.indexOf('--make-panel'), makePanel = makeAt >= 0 ? argv.splice(makeAt, 2)[1] : null;
  if (makeAt >= 0 && !/^[1-9]\d*$/.test(makePanel || '')) { console.error('--make-panel takes the panel\'s size, a whole number (30)'); process.exit(2); }
  // a held-out set beside the panel (panel.mjs readHeldOut): made once by a seeded draw, then drawn with the panel by
  // --held-out, its own ledger line, never accepted or checked
  const heldAt = argv.indexOf('--make-held-out'), makeHeld = heldAt >= 0 ? argv.splice(heldAt, 2)[1] : null;
  if (heldAt >= 0 && !/^[1-9]\d*$/.test(makeHeld || '')) { console.error('--make-held-out takes the set\'s size, a whole number (10)'); process.exit(2); }
  const heldSeed = heldAt >= 0 ? (opt('--seed') || '1') : null, heldOut = flag('--held-out');
  const jobsGiven = argv.includes('--jobs'), opts = { outcomes: outcomesFile, changed: flag('--changed'), jobs: Math.max(1, +(opt('--jobs') || 1)) };
  // the components an accept gives up as the same, each named (lostOf): --lose a,b or --lose a --lose b
  const lose = []; for (let x; (x = opt('--lose')) != null;) lose.push(...x.split(',').map((c) => c.trim()).filter(Boolean));
  // the comparer proven beside the headline (mutate.mjs): a sample's known changes, each leg's share caught
  if (pinned && !check) { console.error('--pinned is the push gate\'s, beside --check: a report or an accept is measured on today\'s toolkit'); process.exit(2); }
  if (heldOut && (accept || check)) { console.error('the held-out set is reported, never accepted or checked: run --accept or --check without --held-out'); process.exit(2); }
  // (a draw's, and the self and second legs' reads and their round: each set on its own ledger line, never accepted or checked)
  if (heldOutRefused({ heldOut, panel, into, self, second, showDiff, round })) { console.error('--held-out goes beside --panel (--draw <scratch> --panel --held-out, --self/--second --panel --held-out, --panel --diff --round --held-out): its readings are reported on their own line, never in an accept'); process.exit(2); }
  const mutate = flag('--mutate') && { sample: +(opt('--sample') || 10), seed: +(opt('--seed') || 1) };
  if (mutate && !(mutate.sample > 0 && Number.isInteger(mutate.seed))) { console.error('--mutate takes --sample N (a whole number) and --seed S (an integer)'); process.exit(2); }
  if (round && !showDiff) { console.error('--round is the diff step\'s (eval.mjs --projects passes it): give it with --diff'); process.exit(2); }
  if (!label) { console.error('usage: eval.mjs --project <label> [--panel] [--fields] [--causes] [--diff [--round]] [--check [--pinned] | --accept [--accept-stale] [--lose <component,…>]] [--mutate [--sample N] [--seed S]]\n       eval.mjs --project <label> --make-panel <n>\n       eval.mjs --project <label> --make-held-out <n> [--seed S]\n       eval.mjs --project <label> --draw <scratch fileKey> [--keep-unchanged] [--panel [--held-out]] [components…]\n       eval.mjs --project <label> --self [--twice] [--changed] [--jobs N] [components…]\n       eval.mjs --project <label> --browser [--jobs N] [--outcomes <file>] [components…]\n       eval.mjs --project <label> --refusals [--outcomes <file>] [components…]\n       eval.mjs --project <label> --screens --draw <copy fileKey> [--reference <git rev>] [--library <fileKey>] [--in-place | --redraw-templates] [--pictures-at <version id>] [screen ids…]\n       eval.mjs --project <label> --figma-stale\n       eval.mjs --project <label> --stale-today [--legs figma,self,second]\n       eval.mjs --project <label> --standing [--reader-only]\n       eval.mjs --project <label> --second [--changed] [--jobs N] [components…]\n       eval.mjs --project <label> --refresh [--legs self,second,browser] [--jobs N] [components…]\n       eval.mjs --projects <label,label…> [--legs self,second] [--jobs N] [--log <file>]\n       eval.mjs --projects <label,label…> --mechanisms [--legs self] [--top N] [--near N]\n       eval.mjs --projects <label,label…> --draw [--keep-unchanged] [--log <file>]\n       eval.mjs --projects <label,label…> --offline-figma [--check | --accept]'); process.exit(2); }
  const where = req('../snapshot/projects.cjs').layout(null, label);
  if (where.error) { console.error(where.error); process.exit(2); }
  // (read only: each ledger set's Figma readings stale today, one JSON line last, for status.mjs --meets: figmaStaleToday)
  if (figmaStaleAsked) { await answer(await figmaStaleToday(where, label)); process.exit(0); }
  // (read only: each ledger set's self and second readings as they stand today, one JSON line last, for bin/train ready: standing)
  if (flag('--standing')) { await answer(await standing(where, label, ['self', 'second'], { readerOnly: flag('--reader-only') })); process.exit(0); }
  // (read only: each ledger set's readings of the legs asked, stale, unread or unrepeated today, one JSON line last: staleToday)
  if (staleTodayAsked) {
    const legs = (legsAsked || 'figma,self,second').split(',');
    if (!legs.length || legs.some((l) => !['figma', 'self', 'second'].includes(l))) { console.error('--stale-today judges the figma, self and second legs: --legs names some of them'); process.exit(2); }
    await answer(await staleToday(where, label, legs)); process.exit(0);
  }
  // the screens leg: each stored screen drawn into a copy of the screens file, read back and compared (drawScreens)
  if (screensAsked) {
    if (!into) { console.error('usage: eval.mjs --project <label> --screens --draw <fileKey of a copy of the screens file, or an empty file> [--reference <git rev>] [--library <fileKey>] [--in-place | --redraw-templates] [--pictures-at <version id>] [screen ids…]'); process.exit(2); }
    req('../shared/trial.cjs').refuseProjectWrite(where);
    // (a production target refused before anything is read from or written to it: the probe, the lock, the lookups below)
    { const { screenTargetRefusal } = await import('./to-figma.mjs'); const no = screenTargetRefusal(where, label, into, { inPlace }); if (no) { console.error(`refused: ${no}`); process.exit(2); } }
    if (sourceLibrary && sourceLibrary === into) { console.error('refused: --library names the file the screens would be drawn into: the source library is never drawn in'); process.exit(2); }
    const contract = req('../snapshot/projects.cjs');
    const project = contract.projects().list.find((p) => p.name === label);
    const screensKey = (contract.entries(project.files.screens)[0] || {}).key;
    const settings = contract.fileSettings([project], [screensKey]);
    const { figmaExec, statusOf, running, call } = await import('../figma-audit/services.mjs');
    const { screensCode } = await import('../snapshot/mcp.mjs');
    // a service of this checkout's code the file is connected to, if one is running; a service of another checkout is
    // never borrowed: it would answer with that checkout's code (services.mjs vouch). None: the cloud, the backup
    const ours = async () => { for (const svc of running()) { try { await call(svc, '/status'); if (((await statusOf(svc, { timeout: 3000 })).files || []).some((f) => f.fileKey === into)) return svc; } catch { /* another checkout's, or gone */ } } return null; };
    // (in Figma's cloud no Figma app or service: the drawing, the readback and the saved version each through the file's
    // one cloud runner, lend.mjs cloudRunner, as to-figma's own calls are)
    // (the bridge by default; the cloud where TOOLKIT_DRAW_ROUTE=cloud asks, or as the backup where no bridge is connected
    // to the file: the user, 2026-12-11, "cloud is backup when bridge unavailable", as for components)
    let cloud = (() => { try { return drawRoute() === 'cloud'; } catch (e) { console.error(e.message); process.exit(2); } })();
    let svc = cloud ? { cloud: true } : await ours();
    // (no bridge of this checkout connected: a bridge unfit for a cause of its own, so the route is the one owner's, chooseRoute:
    // the cloud as the backup, or refused where TOOLKIT_DRAW_ROUTE=bridge asks for the bridge alone, never a request to run
    // the plugin again (2026-12-07); report 4067e459 R3)
    if (!svc) {
      const r = chooseRoute(process.env, [{ ok: false, check: 'connected', cause: 'plugin', said: `no Desktop Bridge of this checkout is connected to ${into}` }]);
      if (r.refuse || r.route !== 'cloud') { console.error(`refused: ${r.said || `no Desktop Bridge of this checkout is connected to ${into}, and the route chosen is ${r.route}`}`); process.exit(2); }
      cloud = true; svc = { cloud: true }; process.env.TOOLKIT_DRAW_ROUTE = 'cloud'; console.log(r.said);
    }
    // (a bridge connected is probed as --draw probes it, and the route chosen by to-figma chooseRoute, the one owner: one
    // unfit for a cause of its own (imports that do not answer, 2026-12-11) falls back to the cloud, said first)
    // (the measuring slot taken before the bridge is probed: the probe imports through the app the slot guards; let go
    // again where the probe sends the run to the cloud, which waits on Figma's cloud, not this machine)
    const L = await import('../shared/lock.mjs');
    let slot = !cloud && holdsLock({ into, route: 'bridge' }) ? (await L.hold(`eval.mjs ${process.argv.slice(2).join(' ')}`), true) : false;
    if (!cloud) {
      process.env.TOOLKIT_BRIDGE_PORT = String(svc.port);
      const { probe, world } = await import('../figma-audit/probe.mjs');
      const { libraryOf } = await import('../parity/project.mjs');
      // (a source library named (--library): the store's keys are another library's, never the probe's test of this one)
      const health = await probe(label, into, { ...world(where, libraryOf(label).libKey === into, null), ...(sourceLibrary && { keys: [] }),
        lend: async (f, list, ex) => { const L = await import('./lend.mjs'); return L.lend(list, { at: L.lentFile(f), exec: ex, cloud: await L.cloudRunner(where.repo, f, { libKey: libraryOf(label).libKey, into: f }) }); } });
      const taken = chooseRoute(process.env, health);
      if (taken.said) console.log(taken.said);
      // (refused after the probe's lend kept its parts in a project's own file: cleared first, §D 29)
      if (taken.refuse) {
        const { productionFile } = await import('./cloud-draw.mjs');
        if (productionFile(into)) { const { FORGET } = await import('../snapshot/mcp.mjs'); await (await (await import('./lend.mjs')).cloudRunner(where.repo, into, { into, keep: false }))(FORGET, 60000).catch((e) => console.error(`what the probe kept in ${into} was not cleared (${String(e && e.message || e).split('\n')[0]})`)); }
        process.exit(1);
      }
      if (taken.route === 'cloud') { cloud = true; svc = { cloud: true }; process.env.TOOLKIT_DRAW_ROUTE = 'cloud'; }
      else for (const l of warnings(health)) console.log(l);
    }
    // (a measuring slot as --draw takes one: every bridge drawing does, a cloud one, which waits on Figma's cloud, not)
    if (slot && cloud) { L.release(); slot = false; }
    if (!slot && holdsLock({ into, route: cloud ? 'cloud' : 'bridge' })) await L.hold(`eval.mjs ${process.argv.slice(2).join(' ')}`);
    let exec;
    if (cloud) {
      const { libraryOf } = await import('../parity/project.mjs');
      const runner = await (await import('./lend.mjs')).cloudRunner(where.repo, into, { libKey: libraryOf(label).libKey, into }).catch((e) => { console.error(e.message); process.exit(2); });
      exec = (code, ms) => runner(code, ms);
      console.log(`drawing through Figma's cloud: no Figma app needed`);
    } else {
      process.env.TOOLKIT_BRIDGE_PORT = String(svc.port);
      exec = (code, ms, long) => figmaExec(svc, into, code, ms, { long });
    }
    // (the readback of the drawn screens is one call, as the snapshot's screens read is: allowed long, LONG_MS)
    const readBack = (ids) => exec(screensCode(settings, ids), 600000, 'the drawn screens read back in one call, as the screens snapshot reads them (mcp.mjs screensRun)');
    const saveVersion = async (title) => { const v = await exec(`const v = await figma.saveVersionHistoryAsync(${JSON.stringify(title)}); return v && v.id;`, 60000); return v || title; };
    // the version the pictures are read at: the screens file as it stood when the reference was taken (the store's
    // snapshotAt for that file, at the reference's revision), the newest saved version at or before it (--pictures-at names one)
    let at = templatesAt;
    if (!at) {
      try {
        const rel = path.relative(where.repo, where.paths.index);
        const index = JSON.parse(reference ? execFileSync('git', ['-C', where.repo, 'show', `${reference}:./${rel}`], { encoding: 'utf8', maxBuffer: 1 << 28 }) : fs.readFileSync(where.paths.index, 'utf8'));
        const when = Date.parse(((index.screens || {})[screensKey] || {}).snapshotAt || '');
        const { tokenFor } = req('../snapshot/version.cjs');
        const res = await fetch(`https://api.figma.com/v1/files/${screensKey}/versions?page_size=100`, { headers: { 'X-Figma-Token': tokenFor(where.repo, {}) } });
        const v = res.ok && when ? ((await res.json()).versions || []).filter((x) => Date.parse(x.created_at) <= when).sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0] : null;
        if (v) { at = v.id; console.log(`pictures read as the screens file stood when the reference was taken: version ${v.id} (${v.created_at})`); }
        else console.log('no saved version of the screens file at the reference\'s time: pictures read as it stands');
      } catch (e) { console.log(`templates: the reference's version not found (${e.message.split('\n')[0]})`); }
    }
    // each screen's pictures, read over REST from the screens file as it stood at the reference's time (never from the
    // copy, whose frames an earlier run may have drawn over without them)
    const picturesAt = async (id) => {
      try {
        const { tokenFor } = req('../snapshot/version.cjs');
        const res = await fetch(`https://api.figma.com/v1/files/${screensKey}/nodes?ids=${encodeURIComponent(id)}${at ? `&version=${encodeURIComponent(at)}` : ''}`, { headers: { 'X-Figma-Token': tokenFor(where.repo, {}) } });
        if (!res.ok) { console.log(`pictures of ${id}: Figma answered ${res.status}; drawn without them, each a row`); return []; }
        const d = Object.values((await res.json()).nodes || {})[0];
        return (await import('./rest-walk.mjs')).picturesOf(d && d.document);
      } catch (e) { console.log(`pictures of ${id}: ${e.message.split('\n')[0]}; drawn without them, each a row`); return []; }
    };
    // (each page loaded by itself: Figma's cloud refuses loadAllPagesAsync, and the lookup found nothing there, a template
    // drawn a second time)
    const named = async (names) => { const got = await exec(`const out = {}; for (const p of figma.root.children) { await p.loadAsync(); for (const n of p.children) if (n.type === 'COMPONENT' && ${JSON.stringify(names)}.includes(n.name) && !out[n.name]) out[n.name] = n.id; } return out;`, 60000).catch((e) => { throw new Error(`the screens file's own templates could not be looked up (${String(e && e.message || e).split('\n')[0]}): refused, so none is drawn twice`); }); if (!got || typeof got !== 'object' || Array.isArray(got)) throw new Error(`the screens file's own templates could not be looked up (${JSON.stringify(got).slice(0, 120)}): refused, so none is drawn twice`); return got; };
    // a template's own boolean properties and the layer each shows, as the screens file held them at the reference's
    // time (REST: its componentPropertyDefinitions, and each of its own layers' componentPropertyReferences, never one
    // inside a library instance it holds), each layer by name and same-named sibling
    const templatePropsAt = async (id) => {
      try {
        const { tokenFor } = req('../snapshot/version.cjs');
        const res = await fetch(`https://api.figma.com/v1/files/${screensKey}/nodes?ids=${encodeURIComponent(id)}${at ? `&version=${encodeURIComponent(at)}` : ''}`, { headers: { 'X-Figma-Token': tokenFor(where.repo, {}) } });
        if (!res.ok) { console.log(`templates: ${id}'s properties not read (REST ${res.status}): its booleans left unbound`); return null; }
        const d = Object.values((await res.json()).nodes || {})[0], doc = d && d.document;
        if (!doc || !doc.componentPropertyDefinitions) { console.log(`templates: ${id} has no properties in the screens file${at ? ` at ${at}` : ''}: its booleans left unbound`); return null; }
        const out = {}, bare = (k) => k.replace(/#[^#]*$/, '');
        for (const [k, def] of Object.entries(doc.componentPropertyDefinitions)) if (def.type === 'BOOLEAN') out[bare(k)] = { type: 'BOOLEAN', default: def.defaultValue, layers: [] };
        const walk = (n, at) => { const seen = {}; for (const c of n.children || []) { const kk = seen[c.name] = (seen[c.name] ?? -1) + 1, here = [...at, [c.name, kk]]; const v = c.componentPropertyReferences && c.componentPropertyReferences.visible; if (v && out[bare(v)]) out[bare(v)].layers.push(here); if (c.type !== 'INSTANCE') walk(c, here); } };
        walk(doc, []);
        return Object.keys(out).length ? out : null;
      } catch (e) { console.log(`templates: ${id}'s properties not read (${String(e && e.message || e).split('\n')[0]}): its booleans left unbound`); return null; }
    };
    const exists = async (ids) => { const got = await exec(`const out = []; for (const id of ${JSON.stringify(ids)}) { try { if (await figma.getNodeByIdAsync(id)) out.push(id); } catch (e) { /* none */ } } return out;`, 60000); if (!Array.isArray(got)) throw new Error(`which screens the file still holds could not be read (${JSON.stringify(got).slice(0, 120)}): refused, never taken as all there`); return got; };
    // (drawn into a project's own file, in place, on either route (the bridge route's lends keep through the cloud too):
    // what the runs kept there is cleared when this run ends, success or failure, §D 29)
    const clearKept = async () => { const { productionFile } = await import('./cloud-draw.mjs'); if (!productionFile(into)) return; const { FORGET } = await import('../snapshot/mcp.mjs'); await exec(FORGET, 60000).catch((e) => console.error(`what the runs kept in ${into} was not cleared (${String(e && e.message || e).split('\n')[0]})`)); };
    // (this run clears what its screens' drawings keep in a project's file, clearKept: they may keep there, §D 29)
    process.env.TOOLKIT_CLEARS_KEPT = 'eval';
    let r;
    try { r = await drawScreens(where, label, into, { reference, inPlace, redrawTemplates, pictures: picturesAt, exists, named, templateProps: templatePropsAt, library: sourceLibrary, only: argv.filter((a) => !a.startsWith('--')), readBack, saveVersion }); } finally { await clearKept(); }
    if (r.refused) { console.error(`refused: ${r.refused}`); process.exit(2); }
    const out = path.join(where.projectDir, 'round-trip', 'screens.json');
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, JSON.stringify({ at: new Date().toISOString(), ...r }, null, 1) + '\n');
    for (const x of r.results) console.log(x.unread ? `${x.screen}: unread (${x.unread})` : `${x.screen}: ${x.rows.length ? `${x.rows.length} row(s) where the drawing differs from the stored screen` : 'as stored'}${(x.overrides || []).length ? `; ${x.overrides.length} of the original's custom overrides not carried (a library layer hidden by hand)` : ''}${(x.figmaRefused || []).length ? `; ${x.figmaRefused.length} binding(s) Figma refuses, drawn as their value` : ''}${x.missing.length ? `; not drawn from the library: ${x.missing.slice(0, 4).join(', ')}${x.missing.length > 4 ? ' …' : ''}` : ''}`);
    const same = r.results.filter((x) => !x.unread && !x.rows.length).length;
    console.log(`screens: ${r.drawn} drawn into ${into}${r.failed.length ? `, ${r.failed.length} not drawn` : ''}; ${same} of ${r.results.length} read back as stored; the rows in ${path.relative(where.repo, out)}`);
    process.exit(r.failed.length || same < r.results.length ? 1 : 0);
  }
  if (makePanel || makeHeld || into || self || second || browser || refreshing || accept || round) req('../shared/trial.cjs').refuseProjectWrite(where);
  if (makePanel) {
    // fixed once made: a panel that moved would make the trend it exists for compare other components
    if (readPanel(where.projectDir)) { console.error(`${panelFile(where.projectDir)} exists: a panel is fixed once made`); process.exit(2); }
    let index = {}; try { index = JSON.parse(fs.readFileSync(where.paths.index, 'utf8')).components || {}; } catch { /* no index: no pages */ }
    const selfDir = path.join(where.projectDir, 'round-trip', 'self', 'from-code');
    const read = (() => { try { return fs.readdirSync(selfDir).map((f) => f.replace(/\.json$/, '')); } catch { return []; } })();
    const components = pickPanel(contracts(where).map(({ folder, contract }) => ({ folder, page: (index[folder] || {}).page, hidden: hiddenFromPublishing(contract.component) })), read, Math.max(1, +makePanel || 30));
    if (!components.length) { console.error(`${label}: no components to pick from (snapshot the library first)`); process.exit(2); }
    fs.mkdirSync(path.dirname(panelFile(where.projectDir)), { recursive: true });
    fs.writeFileSync(panelFile(where.projectDir), JSON.stringify({ made: new Date().toISOString().slice(0, 10), how: 'eval.mjs --make-panel: components already read, then one per page in a fixed hash order', components }, null, 2) + '\n');
    console.log(`${label}: a panel of ${components.length} written to ${panelFile(where.projectDir)}`);
    process.exit(0);
  }
  if (makeHeld) {
    const p = readPanel(where.projectDir);
    if (!p) { console.error(`no panel at ${panelFile(where.projectDir)}: a held-out set is drawn from beside one; make it first with --make-panel 30`); process.exit(2); }
    if (fs.existsSync(heldOutFile(where.projectDir))) { console.error(`${heldOutFile(where.projectDir)} exists: a held-out set is fixed once made`); process.exit(2); }
    let index = {}; try { index = JSON.parse(fs.readFileSync(where.paths.index, 'utf8')).components || {}; } catch { /* no index: no pages */ }
    // (none of the panel's preference for components already read: those are the ones worked on, which a guard must not favour)
    const components = pickPanel(contracts(where).filter(({ folder }) => !p.includes(folder)).map(({ folder, contract }) => ({ folder, page: (index[folder] || {}).page, hidden: hiddenFromPublishing(contract.component) })), [], +makeHeld, heldSeed);
    if (!components.length) { console.error(`${label}: no component off the panel to pick from`); process.exit(2); }
    fs.writeFileSync(heldOutFile(where.projectDir), JSON.stringify({ made: new Date().toISOString().slice(0, 10), how: 'eval.mjs --make-held-out: components off the panel, one per page in a hash order salted by the seed', seed: heldSeed, components }, null, 2) + '\n');
    console.log(`${label}: a held-out set of ${components.length} written to ${heldOutFile(where.projectDir)}`);
    process.exit(0);
  }
  let p = null;
  if (panel) {
    p = readPanel(where.projectDir);
    if (!p) { console.error(`no panel at ${panelFile(where.projectDir)}: make one with --make-panel 30`); process.exit(2); }
  }
  // (a library with no held-out set draws its panel alone, and says so: drawAll passes --held-out to every library)
  // (one that does not read is said and the panel drawn alone: a held-out file never stops the panel's draw)
  let held = null;
  if (heldOut) { try { held = readHeldOut(where.projectDir); } catch (e) { console.log(`${label}: held-out set refused (${e.message}): the panel alone`); } }
  if (heldOut && !held && fs.existsSync(heldOutFile(where.projectDir)) === false) console.log(`${label}: no held-out set (${heldOutFile(where.projectDir)}): the panel alone; make one with --make-held-out 10`);
  // (names typed beside --panel narrow it to them: panelNames)
  // (a round line is the whole panel's trend, so a narrowed panel refuses --round; a held-out set beside names is left
  // out, said)
  if (panel && argv.length && round) { console.error('--round measures the whole panel: give no component names beside --panel --round'); process.exit(2); }
  if (panel && argv.length && held) console.log(`${label}: the held-out set left out: the panel narrowed to ${argv.length} named component(s)`);
  if (panel) argv.splice(0, argv.length, ...panelNames(argv, p, held));
  else if (held) argv.push(...held.filter((c) => !argv.includes(c)));
  // a panel shrinks only out loud; a name typed that the library has not refuses, since a run that matched nothing
  // drew and measured nothing and still ended 0 (2026-11-23: thirty names passed as one word)
  { const { said, refused } = unknownNames(argv, contracts(where).map(({ folder }) => folder), panel ? readPanel(where.projectDir) : [], held || []);
    for (const line of said) console.log(line);
    if (refused.length) { console.error(`no such component: ${refused.join(', ')} (one folder name per argument)`); process.exit(2); } }
  // a trial copy's reading stands for its original only where both hold the same stored specs, those of the components it
  // places included: said before any is read (figma.json alone: a contract kept apart from its spec
  // is not compared, and a placed component with no contract.json is not found)
  if ((self || second || refreshing) && where.paths.components && fs.existsSync(where.paths.components)) {
    const x = req('../shared/trial.cjs').specsApart(where.paths.components, argv.length ? withPlaced(where.paths.components, argv) : contracts(where).map(({ folder }) => folder));
    if (x && x.apart.length) console.log(`warning: ${x.apart.length} stored figma.json, among those asked for and what they place, differ(s) from the original's (${x.from}), so a reading of one, or of what places it, says nothing of the one there: ${x.apart.join(', ')}`); }
  // the official contracts as today's derive.cjs writes them: one written by an older derive (a change to it since, the
  // store not rewritten) holds the design side to yesterday's rules while the reading takes today's, so the long legs
  // refuse, and the short ones say so
  { const old = staleContracts(where.paths.components, argv.length ? argv : null);
    if (old.length) { const say = `${old.length} official contract(s) are not what their specs derive now (${old.slice(0, 3).join(', ')}${old.length > 3 ? ', …' : ''}): derive.cjs changed since the store was written; run ${rewriteHint(where.paths.components)}`;
      if (into || self || second || browser || refreshing) { console.error(say); process.exit(2); } console.log(`warning: ${say}`); } }
  // the tokens the code is read with, as the snapshot builds them today: refused as a stale store is, for the same reason
  { const t = await staleTokens(where.repo);
    if (t) { if (t.refuse && (into || self || second || browser || refreshing)) { console.error(t.said); process.exit(2); } console.log(`warning: ${t.said}`); } }
  // a library walked behind today's plugin (libraryBehind): its Figma leg is no measure, so a draw is refused before it
  // starts, as the report would call every reading of it stale; seen: two libraries drawn 30 of 30, then stale at the push
  { const b = behindRefusal(where.paths.tokens, walkVersion(), !!into);
    if (b) { if (b.refuse) { console.error(`${label}: ${b.said}`); process.exit(2); } console.log(`warning: ${b.said}`); } }
  // a draw holds its file's lock first (shared/lock.mjs holdKey, by the file key): a second draw into the same file waits
  // for it, saying for whom, while draws into other files go on side by side; it is let go with the process
  if (into) await (await import('../shared/lock.mjs')).holdKey('draw', into, `eval.mjs ${process.argv.slice(2).join(' ')}`, { say: (l) => console.log(l) });
  // the long legs hold the one measuring lock, niced (tools/shared/lock.mjs); from-code, run under it, does not wait
  if (holdsLock({ into, self, second, browser, refreshing, route: into ? (() => { try { return drawRoute(); } catch { return null; } })() : null })) await (await import('../shared/lock.mjs')).hold(`eval.mjs ${process.argv.slice(2).join(' ')}`, { short: shortRead({ self, second, into, browser, refreshing, panel, heldOut, mutate, names: argv }) });
  let broker = null;
  // (this run clears what its drawings keep in a project's own file when it ends, so the drawings may keep there, §D 29)
  if (into) process.env.TOOLKIT_CLEARS_KEPT = 'eval';
  // (a component is drawn into the library, a scratch or a copy, never into a project's screens or docs file: the
  // library is any file the project registers as one, as well as its source library's key; a registered library drawn
  // in place was refused when only the source key was asked, 2026-12-12)
  if (into && !screensAsked) { const { productionFile } = await import('./cloud-draw.mjs'); const { libraryOf } = await import('../parity/project.mjs'); const P = createRequire(import.meta.url)('../snapshot/projects.cjs'); const own = P.projects().list.find((p) => p.name === label); const libraries = new Set([libraryOf(label).libKey, ...(own ? P.entries((own.files || {}).library || []).map((e) => e && e.key) : [])]); if (productionFile(into) && !libraries.has(into)) { console.error(`refused: ${into} is a project's own registered file and not ${label}'s library: components are drawn into the library, a scratch or a copy`); process.exit(2); } }
  let fallBack = null, fallBroker = null;
  if (into) {
    let route = (() => { try { return drawRoute(); } catch (e) { console.error(e.message); process.exit(2); } })();
    const { libraryOf } = await import('../parity/project.mjs');
    if (route === 'bridge') {
      // the bridge, the default route, proved fit once the file's lock is held (figma-audit/probe.mjs), so no
      // other draw is using the file and a draw that would fail an hour in is refused in seconds; what it could not check is said
      const { probe, world } = await import('../figma-audit/probe.mjs');
      // the project's dashboard started if it is stopped (on demand, dashboards.mjs), and the file waited for until it has
      // dialled it; never with a run's port named. One that cannot start is the probe's to say.
      // (or, none serving it, a running service the file is already connected to, borrowed for the run's drawing as a run's
      // own port is, TOOLKIT_BRIDGE_PORT: one started beside it, the open plugin would not dial, services.mjs ensureServiceFor)
      if (!process.env.TOOLKIT_BRIDGE_PORT && where.port) { const { ensureServiceFor } = await import('../figma-audit/services.mjs'); const s = await ensureServiceFor(where.audit, { fileKey: into, borrow: true }).catch(() => null); if (s && s.borrowed) process.env.TOOLKIT_BRIDGE_PORT = String(s.port); }
      // the library's own file draws its components from itself, so no import is asked of the bridge there
      // (a project that states no port has no service of its own: the one fix is the run that starts one for its draw)
      // (in another file, the library's keys it checks imported through the cloud first, as the drawing's are: lendable)
      const health = await probe(label, into, { ...world(where, libraryOf(label).libKey === into, where.port ? null : `draw through node tools/component-contract/eval.mjs --projects ${label} --draw, which starts a service for the run and stops it after`),
        lend: async (f, list, exec) => { const L = await import('./lend.mjs'); return L.lend(list, { at: L.lentFile(f), exec, cloud: await L.cloudRunner(where.repo, f, { libKey: libraryOf(label).libKey, into: f }) }); } });
      // (the route chosen from it, to-figma.mjs chooseRoute: a bridge unfit for a cause of its own falls back to the cloud,
      // said first, the measuring slot this process took for the bridge let go where no leg of the run needs it (a cloud
      // draw alone takes none, holdsLock; one held by a parent run stays its own), and the route set
      // for the rest of the run and its children; a cause the cloud shares refuses: its one line, nothing drawn or written)
      const taken = routeTaken(chooseRoute(process.env, health), { legs: holdsLock({ into, self, second, browser, refreshing, route: 'cloud' }) });
      if (taken.say) console.log(taken.say);
      if (taken.exit) process.exit(taken.exit);
      route = taken.route;
      if (taken.release) (await import('../shared/lock.mjs')).release();
      if (taken.queue) await (await import('../shared/lock.mjs')).holdKey('draw', 'cloud-backup', `eval.mjs ${process.argv.slice(2).join(' ')}`, { say: (l) => console.log(l) });
      if (route === 'bridge') for (const h of health.filter((x) => x.skipped)) console.log(`the bridge's ${h.check} check had nothing to check: ${h.said}`);
      if (route === 'bridge') for (const l of warnings(health)) console.log(l);
      // (passed with a warning, an import that never answered: whether the cloud could take the run if a drawing's import
      // goes unanswered on its retry too, asked now, before any drawing (cloudFallBack); its session kept for the switch)
      if (route === 'bridge' && warnings(health).length) {
        const cd = await import('./cloud-draw.mjs'), token = req('../snapshot/version.cjs').tokenFor(where.repo, {});
        let b = null;
        fallBack = await cloudFallBack({ token, trial: async () => { b = await cd.startBroker(); await cd.cloudExec(into, token, { run: cd.brokered(b.port), keep: false })('return 1;', 60000); } });
        if (fallBack.cloud) fallBroker = b; else if (b) b.stop();
      }
    }
    if (route === 'cloud') {
      // Figma's cloud, asked for or the bridge's backup: one session for the run's drawings (the broker), its sign-in asked once before any
      // is drawn, so a lapsed one stops the run with its reason, nothing drawn
      const cd = await import('./cloud-draw.mjs');
      broker = await cd.startBroker();
      process.env.TOOLKIT_CLOUD_BROKER = String(broker.port);
      const token = req('../snapshot/version.cjs').tokenFor(where.repo, {});
      if (!token) { console.log('refused: the cloud route reads its answers over REST, and this machine has no Figma token: bin/set-key figma'); process.exit(1); }
      try { await cd.cloudExec(into, token, { run: cd.brokered(broker.port), keep: cd.keepsIn(into, { libKey: libraryOf(label).libKey, into }) })('return 1;', 60000); } catch (e) { console.log(`not drawn through Figma's cloud: ${e.message}`); process.exit(1); }
      console.log(`drawing through Figma's cloud (one session for the run, port ${broker.port})`);
    }
  }
  if (into) {
    const t0 = Date.now(), drawnNow = new Set(), undrawn = new Map();
    // (a draw that throws still clears what it kept and stops its session, below, before the error goes on)
    let thrown = null; const codeBefore = process.exitCode;
    try {
      // (an import unanswered on its retry too, the cloud able to reach the file: the run drawn again through the cloud,
      // whole, as chooseRoute sent it before the probe passed such a bridge; each reading on one route, routeMoved)
      if (draw(where, label, into, argv, { keepUnchanged, drawnNow, undrawn, fallBack }) === 'cloud') {
        const taken = routeTaken({ route: 'cloud', said: "drawn through Figma's cloud instead, the backup (a reading the bridge drew is stale on this route, routeMoved, so it is drawn again)" }, { legs: holdsLock({ into, self, second, browser, refreshing, route: 'cloud' }) });
        console.log(taken.say);
        if (taken.release) (await import('../shared/lock.mjs')).release();
        if (taken.queue) await (await import('../shared/lock.mjs')).holdKey('draw', 'cloud-backup', `eval.mjs ${process.argv.slice(2).join(' ')}`, { say: (l) => console.log(l) });
        broker = fallBroker; fallBroker = null; process.env.TOOLKIT_CLOUD_BROKER = String(broker.port);
        console.log(`drawing through Figma's cloud (one session for the run, port ${broker.port})`);
        drawnNow.clear(); undrawn.clear(); process.exitCode = codeBefore; // (the bridge pass's failures are drawn again here, so only this pass's own count)
        draw(where, label, into, argv, { keepUnchanged, drawnNow, undrawn });
      }
    } catch (e) { thrown = e; }
    if (fallBroker) { fallBroker.stop(); fallBroker = null; }
    // (what the cloud's turns cost, for the run: its line, per component drawn)
    if (broker) {
      const x = await broker.spent();
      if (x) console.log(`cloud: ${x.turns} turn(s) in ${Math.round((Date.now() - t0) / 1000)} s, $${x.cost.toFixed(4)}${drawnNow.size ? `, $${(x.cost / drawnNow.size).toFixed(4)} and ${Math.round((Date.now() - t0) / 1000 / drawnNow.size)} s a component` : ''}`);
      // (drawn into a project's own registered file, its library drawn in itself: what the run's drawings kept there, their
      // code's parts and large answers, cleared before the session ends, §D 29; a scratch or a copy keeps them for the next)
      const cd = await import('./cloud-draw.mjs');
      if (cd.productionFile(into)) {
        const { FORGET } = await import('../snapshot/mcp.mjs');
        try { await cd.cloudExec(into, req('../snapshot/version.cjs').tokenFor(where.repo, {}), { run: cd.brokered(broker.port), keep: false })(FORGET, 60000); console.log(`cleared what the drawings kept in ${into}`); } catch (e) { console.log(`what the drawings kept in ${into} was not cleared (${String(e && e.message || e).split('\n')[0]})`); }
      }
      broker.stop();
    }
    if (thrown) throw thrown;
    // the leg's count as the run leaves it, a ledger line with the toolkit's commit (figmaRoundLines), so a fall between two
    // draws is bisected by commit; measured on the Figma leg's own inputs alone, as the report reads them (figmaToday)
    // (the held-out set measured apart: its own line, `set: held-out`, its counts alone, no component named in it; each
    // component to the set the library's own files put it in, whatever the flags: ledgerSets, drawLedger)
    const file = roundsFile(where.projectDir), figmaOf = {};
    try {
      const folders = contracts(where).map(({ folder }) => folder);
      const sets = ledgerSets(argv.length ? argv : folders, librarySets(where.projectDir, folders, held));
      const lineOf = (names, set) => { const fm = measure(where, names, { figma: figmaToday(where, label, names) }); Object.assign(figmaOf, (fm.legs || {}).figma || {}); return figmaRoundLines(label, fm, { commit: toolkitCommit(), date: new Date().toISOString(), at: 'draw', set, route: drawRoute() }); };
      // (each line held to the last round of its set from origin/main, read before this one is appended: roundFlips)
      let before = [];
      try { before = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }); } catch { /* none yet */ }
      // a component that was the same at the last round from origin/main and is not now fails the draw, by name, unless a
      // Figma-shape trailer since that round names it (offline-figma.mjs shapeExcuses, a private library by its alias)
      const onMain = (c) => spawnSync('git', ['-C', HERE, 'merge-base', '--is-ancestor', c, 'origin/main'], { stdio: 'ignore' }).status === 0;
      const excusedOf = async (l, base) => {
        if (!base || !Array.isArray(base.sameSet)) return new Map();
        const O = await import('./offline-figma.mjs'), open = O.publicRoot(req('../snapshot/projects.cjs').root());
        return O.shapeExcuses(O.TOOLKIT, base.commit, () => held || [], (lib) => (!open && lib === req('../shared/privacy.cjs').aliasOf(label) ? label : lib), (lib) => !open && lib === label).excused;
      };
      const r = await drawLedger(sets, { lineOf, baseOf: (set) => figmaBase(before, set, onMain), excusedOf, drawn: drawnNow, undrawn, rowsOf: (c) => figmaOf[c], append: (lines) => { fs.appendFileSync(file, lines.map((l) => JSON.stringify(l) + '\n').join('')); for (const l of lines) console.log(roundSaid(l, file)); } });
      for (const x of r.said) console.log(x);
      if (r.flipped) process.exitCode = 1;
    } catch (e) {
      const why = String(e.message).split('\n')[0];
      if (e.ledger) { for (const x of e.ledger.said) console.log(x); console.log(`round: the flip check stopped (${why}): its line(s) appended, marked unjudged, never a base`); process.exitCode = 1; }
      else console.log(`round: no ledger line for the Figma leg (${why})`);
    }
    process.exit();
  }
  if ([self, second, browser, refreshing].filter(Boolean).length > 1) { console.error('--self, --second, --browser and --refresh are each a run of their own'); process.exit(2); }
  // the refusals a mapping earns with no browser opened (a finding about its component, from-code's exit 3), as the gate and
  // bin/check read them: { component: { kind, message } }
  if (refusalsOnly) { const r = await precheckRefusals(label, argv); if (outcomesFile) fs.writeFileSync(outcomesFile, JSON.stringify(r)); else console.log(JSON.stringify(r)); process.exit(); }
  if (refreshing) {
    const legs = legsAsked ? legsAsked.split(',') : REFRESH_LEGS;
    if (!legs.length || legs.some((l) => !REFRESH_LEGS.includes(l))) { console.error(`--refresh reads again the ${REFRESH_LEGS.join(', ')} legs: --legs names some of them`); process.exit(2); }
    const r = await refresh(where, label, argv, { legs, jobs: jobsGiven ? opts.jobs : 4 });
    process.exit(r.still || r.stopped ? 1 : 0);
  }
  if (browser && (twice || opts.changed)) { console.error('--browser reads the project\'s code each time: --twice and --changed are the self leg\'s'); process.exit(2); }
  if (browser) { await readSelf(where, label, argv, false, { ...opts, browser: true }); process.exit(); }
  if (self && twice) { process.exit(await readTwice(where, label, argv, { jobs: opts.jobs })); }
  if (self) { await readSelf(where, label, argv, false, opts); process.exit(); }
  if (second) { await readSelf(where, label, argv, true, opts); process.exit(); }
  // what a self reading is read from today, so one read from other inputs or under another Chrome is said stale
  // (a report or accept of the whole library leaves its held-out set out, said: those readings are watched on the draw's
  // line of their own, never accepted nor gated on)
  // (one that exists and does not read refuses an accept or a check, which would take its readings in: never silently)
  let heldAll = []; try { heldAll = readHeldOut(where.projectDir) || []; } catch (e) {
    if (accept || check) { console.error(`${label}: held-out set unreadable (${e.message}): fix or remove ${heldOutFile(where.projectDir)} before --accept or --check`); process.exit(2); }
    console.log(`${label}: held-out set unreadable (${e.message}): none left out`); }
  const scopeAll = reportScope(panel ? argv : null, contracts(where).map(({ folder }) => folder), heldAll);
  // (what was accepted is read over the same scope, so a check, a diff and an accept see the components measured)
  const onlyAll = panel ? argv : heldAll.length ? scopeAll : null;
  if (!panel && heldAll.length && !scopeAll.length) { console.error(`${label}: the held-out set holds every component: nothing left to report`); process.exit(2); }
  if (!panel && heldAll.length) console.log(`${label}: the held-out set's ${heldAll.length} left out of this report`);
  const today = await todayBuilt(label, where, scopeAll);
  // (the readings' keys just before the measure, so the round binds only readings this measure read: withReadings)
  const before = readingKeysNow(where.projectDir), mAll = measure(where, scopeAll, today, { pinned });
  // (with --held-out, the panel alone is reported and diffed; the held-out set is the round's own lines: reportView)
  const { m, scope, only, said } = reportView(mAll, scopeAll, onlyAll, held);
  report(label, m, fields, byCause);
  for (const l of said) console.log(`${label} ${l}`);
  { const byFolder = new Map(contracts(where).map(({ folder, contract }) => [folder, contract]));
    // (the parity mappings' a11y: waivers, a variant's own keyed under its variant's name, so they scope as the run scopes them)
    let waivers = new Map();
    try { const { loadParity } = await import('../parity/project.mjs'); waivers = new Map(((await loadParity(label)).targets || []).filter((t) => t.folder && t.mapping)
      .map((t) => [t.folder, { ...t.mapping.waivers, ...Object.fromEntries([...(t.variants || new Map())].flatMap(([v, x]) => Object.entries((x && x.own) || {}).map(([k, w]) => [k.includes(' :: ') ? k : `${v} :: ${k}`, w]))) }])); } catch { /* no parity mappings: nothing waived */ }
    const ax = await accessibilityOf({ browser: path.join(where.projectDir, 'parity', 'from-code'), self: path.join(where.projectDir, 'round-trip', 'self', 'from-code') }, scope, (f) => byFolder.get(f), (f) => waivers.get(f));
    for (const [leg, o] of Object.entries(ax)) if (o.judged || o.noKind || o.unread) console.log(accessibilityLine(label, leg, o)); }
  // (a round of --projects: one ledger line per leg, measured as the report above measures it)
  if (round) { const at = { commit: toolkitCommit(), date: new Date().toISOString(), unchecked: uncheckedLegs(today) };
    const lines = reportRound(where, label, mAll, at, scopeAll, held, before); fs.appendFileSync(roundsFile(where.projectDir), lines.map((l) => JSON.stringify(l) + '\n').join('')); console.log(`round: ${lines.length} line(s) appended to ${roundsFile(where.projectDir)}`); }
  // (its own process: mutate.mjs imports this module, which is still running here). Under --check a kind caught under
  // mutate.mjs's floor fails the check (rc 1); a run that died, or ended with no status, fails it as an error (rc 2)
  const mutated = mutate && mutateVerdict(spawnSync(process.execPath, [path.join(HERE, 'mutate.mjs'), '--project', label, '--sample', String(mutate.sample), '--seed', String(mutate.seed), ...(check ? ['--check'] : [])], { stdio: 'inherit' }).status, check);
  if (mutated === 'error') { console.error('the mutation run failed (see above): nothing diffed, accepted or checked'); process.exit(2); }
  const file = path.join(m.home, 'round-trip', 'accepted.json');
  const now = counts(m.legs);
  const causesFile = path.join(m.home, 'round-trip', 'accepted-causes.json');
  const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  if (showDiff) {
    const was = readJson(file), why = readJson(causesFile);
    if (!was && !accept) { console.log(`no accepted counts at ${file}: run with --accept once`); process.exit(1); }
    if (!was) console.log('no accepted counts yet: this accept is the first');
    else {
      if (!why) console.log(`no accepted causes at ${causesFile} (accepted before they were kept): counts only`);
      for (const l of diff(now, only ? scoped(was, only) : was, causesOf(m.legs), only ? scoped(why, only) : why || {})) console.log(l);
    }
  }
  const stale = staleOf(m.legs), nStale = Object.values(stale).reduce((a, l) => a + l.length, 0);
  if (accept) {
    // a stale reading is not measured: accepted, its count would drop out of accepted.json unseen. Refused, unless asked
    // for or named given up (--lose); a component accepted as the same that is not now is given up only by name; a
    // panel's accept replaces its own components' counts and keeps every other's; one gone from the library leaves
    // (acceptOutcome)
    const was = readJson(file);
    const out = acceptOutcome(was, readJson(causesFile), now, causesOf(m.legs), m.legs, { only, lose, acceptStale, store: contracts(where).map(({ folder }) => folder), held: heldAll });
    if (out.refused) { console.error(`refused: ${out.refused}`); process.exit(2); }
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(out.counts, null, 2) + '\n');
    fs.writeFileSync(causesFile, JSON.stringify(out.causes, null, 2) + '\n');
    console.log(`accepted: ${path.relative(process.cwd(), file)}`);
    for (const l of out.given) console.log(`  given up as the same: ${l.leg} ${l.component} (${l.why})`);
    for (const l of out.dropped) console.log(`  dropped by --lose: ${l.leg} ${l.component} (accepted at ${l.was}, not read now)`);
    // (and the Figma leg's count as accepted, a ledger line of its own: the round's line, where this run wrote one, already is)
    // (split into the library's sets as a draw's lines are, ledgerSets: a panel accept is the panel's line, an accept of
    // the whole library is the panel's, whole, where it has none; a set measured in part is `partial`)
    if (!round) { const folders = contracts(where).map(({ folder }) => folder), legF = (m.legs || {}).figma || {};
      const lines = setLines(ledgerSets(Object.keys(legF), librarySets(where.projectDir, folders, heldAll)), (names, set) => figmaRoundLines(label, { legs: { figma: Object.fromEntries(names.map((c) => [c, legF[c]])) } }, { commit: toolkitCommit(), date: new Date().toISOString(), at: 'accept', set })); if (lines.length) { fs.appendFileSync(roundsFile(where.projectDir), lines.map((l) => JSON.stringify(l) + '\n').join('')); console.log(`round: the Figma leg as accepted, appended to ${roundsFile(where.projectDir)}`); } }
    if (Object.keys(out.kept).length) console.log(`kept ${Object.values(out.kept).reduce((a, n) => a + n, 0)} accepted count(s) not measured now (${Object.entries(out.kept).map(([l, n]) => `${l} ${n}`).join(', ')}): read them to replace them`);
  } else if (check) {
    if (!fs.existsSync(file)) { console.log(`no accepted counts at ${file}: run with --accept once`); process.exit(1); }
    // a check that measured nothing has not passed: the project reads its components first, or rules the gate out
    if (!Object.values(now).some((cs) => Object.keys(cs).length)) { console.log(nStale ? `nothing measured: every reading is stale (${nStale}): read them again` : 'nothing measured: no component has a reading from code or from Figma'); process.exit(1); }
    if (nStale) console.log(`  ${nStale} stale reading(s) not measured: each is a reading gone against its accept until it is read again (node tools/component-contract/eval.mjs --project ${label} --refresh)`);
    const was = only ? scoped(JSON.parse(fs.readFileSync(file, 'utf8')), only) : JSON.parse(fs.readFileSync(file, 'utf8'));
    const { lines, fail } = checkOutcome(was, now, m.legs);
    for (const l of lines) console.log(l);
    if (fail) process.exit(1);
    if (mutated) process.exit(1);
  }
}
