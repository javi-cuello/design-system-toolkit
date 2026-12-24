/* What eval.mjs says of a difference: the readings kept and taken, rows folded to causes and mechanisms, and the gaps
   told rather than counted (gapOf). Reached through eval.mjs only. */
import fs from 'node:fs';
import path from 'node:path';
import { isColourFunction } from '../shared/colour.js';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { hashOf } from './official.mjs';
import { ACCOUNT_SPENT } from './cloud-draw.mjs';
import { restKey, restatedBy } from './to-figma.mjs';
import { parseColour } from '../parity/values.mjs';
import { partsOf, unexposed, pointerWords, swapKeysOf } from './to-markup.mjs';
import { placedOf, foreignOpened, variantDefaults, expand } from './layers.mjs';
import { tokenNames, ownPointerOf, placedPseudo, pointerWithOf, pointerModesOf, pointerNamesOf, settingFor } from './to-code.mjs';
import { byCodePoint } from '../shared/output.mjs';
import { lockDir } from '../shared/lock.mjs';
import { UNKEYED_RING, BROWSER_RING } from './from-code.mjs';
import { toDtcgSnapshot } from '../tokens/from-snapshot.mjs';
import { STORED_GAPS } from './stored-state.mjs';
import { UNDRAWN } from './geometry.mjs';
import { rowKinds } from './eval-compare.mjs';
const req = createRequire(import.meta.url);

/* The modes that write into a project refuse a real one from a toolkit branch not on its upstream (shared/trial.cjs);
   the reports, --check, --diff and --mechanisms only read, and run anywhere. */
export const guardLabels = (labels) => { const { refuseLabelWrite } = req('../shared/trial.cjs'); for (const l of labels) refuseLabelWrite(l); };

/* A row's field, with the element said as * (a field that differs in many elements is one cause). */
export const fieldOf = (at) => (at.includes('.') ? `*.${at.split('.').slice(1).join('.')}` : at).replace(/\.\d+(?=\.|$)/g, '.N');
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
/* A JSON file written whole and renamed into place, so a reader never meets half a file (two runs at once can still lose
   one entry, which then reads stale: the safe side). */
const writeWhole = (file, value) => { const tmp = `${file}.${process.pid}`; fs.writeFileSync(tmp, JSON.stringify(value, null, 2) + '\n'); fs.renameSync(tmp, file); };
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
/* Of a leg's readings, how many hold a part compared by its share of a parent of another size (roundTrip's `restated`),
   and the largest difference between the two sizes: counted beside the share on the round line, in --meets and in a
   report, never a row, since no source states how far the words that size the parent may move it. → { units, px } */
export const restatedIn = (xs) => { const on = xs.filter((x) => x && (x.restated || []).length); return { units: on.length, px: Math.max(0, ...on.map((x) => restatedBy(x.restated))) }; };
/* What a report shows and diffs with --held-out given: the panel alone (the held-out set is the round's lines only, never
   the headline, a diff or the accessibility line; its units restated said by count and the largest difference, `said`). → { m, scope, only, said } */
export const reportView = (m, scope, only, held) => (!held || !held.length ? { m, scope, only, said: [] }
  : { m: { ...m, legs: Object.fromEntries(Object.entries(m.legs).map(([leg, cs]) => [leg, Object.fromEntries(Object.entries(cs).filter(([c]) => !held.includes(c)))])) },
    scope: scope.filter((c) => !held.includes(c)), only: only && only.filter((c) => !held.includes(c)),
    said: Object.entries(m.legs).flatMap(([leg, cs]) => { const { units: k, px } = restatedIn(held.map((c) => cs[c])); return k ? [`${leg} held-out: ${k} unit${k > 1 ? 's' : ''} restated at the library's size of a parent, by up to ${px}px (a held-out unit is never named)`] : []; }) });
export const readTaken = (home) => { try { return JSON.parse(fs.readFileSync(takenFile(home), 'utf8')); } catch { return {}; } };
export function noteTaken(home, leg, folder, contract, kept = false, seen = {}) {
  const t = readTaken(home);
  const known = Object.fromEntries(Object.entries(seen).filter(([, v]) => v != null));
  t[leg] = { ...(t[leg] || {}), [folder]: kept && t[leg] && t[leg][folder] ? { ...t[leg][folder], kept: true } : { hash: hashOf(contract), ...(kept && { kept: true }), ...known } };
  fs.mkdirSync(path.dirname(takenFile(home)), { recursive: true });
  writeWhole(takenFile(home), t);
}
/* Each self reading named marked `repeated` on its taken.json entry (readTwice), the mark its own key (readingKey of
   the file in `dir` now): read the same twice, and only that reading, so one read again by any route (from-code by hand
   too) no longer matches and is not trusted (staleToday). An entry or a file not there is left unmarked. */
export function markRepeated(home, folders, dir) {
  if (!folders.length) return;
  const t = readTaken(home);
  for (const f of folders) { let r = null; try { r = JSON.parse(fs.readFileSync(path.join(dir, `${f}.json`), 'utf8')); } catch { /* none */ }
    if (t.self && t.self[f] && r) t.self[f] = { ...t.self[f], repeated: readingKey(r) }; }
  writeWhole(takenFile(home), t);
}
/* A project home's own name in the machine's measuring state: <project>-<hash of its path>. */
const homeKey = (home) => { const abs = path.resolve(home); return `${path.basename(path.dirname(abs))}-${createHash('sha1').update(abs).digest('hex').slice(0, 8)}`; };
/* When each drawing was made and how long each step took: { figma: { <component>: { at, times } } }, kept apart from
   taken.json, which says what a reading was taken from and changes only when that does, and out of the project's folder,
   which a project commits: a clock read every run would move both every run. It lives with the machine's measuring
   state (shared/lock.mjs lockDir, beside the read cache), one file per project home: round-trip-times/<project>-<hash>.json. */
const timesFile = (home) => path.join(lockDir(), 'round-trip-times', `${homeKey(home)}.json`);
/* Where the Figma leg's compare of a walked drawing is kept between reports (measure): the machine's measuring state, as
   timesFile, one folder per project home, one file per component holding its last compare under its key. */
export const figmaCacheDir = (home) => path.join(lockDir(), 'round-trip-figma', homeKey(home));
export const readTimes = (home) => { try { return JSON.parse(fs.readFileSync(timesFile(home), 'utf8')); } catch { return {}; } };
export function noteTimes(home, leg, folder, when) {
  const t = readTimes(home);
  t[leg] = { ...(t[leg] || {}), [folder]: when };
  fs.mkdirSync(path.dirname(timesFile(home)), { recursive: true });
  writeWhole(timesFile(home), t);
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
/* What a row moved aside is: left to code, the library's stored file (Figma's, stored-state.mjs), or a field the Figma
   leg's drawing does not draw or its drawn side cannot state (geometry.mjs UNDRAWN). */
export const leftLabel = (gap) => (gap in STORED_GAPS ? 'the library\'s stored file' : gap in UNDRAWN ? 'not drawn by the Figma leg' : 'left to code');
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
  // (a boolean variable that shows or hides a layer, which no sheet of ours sets, by the reason the token build gives for
  // leaving it out: tokens/modes.cjs booleansLeftOut, each `visibility-<reason>`)
  'visibility-page-switch': 'a layer a boolean variable shows or hides, whose axis a page-wide switch moves (a colour scheme, a breakpoint): the token build alone writes that axis\'s base and media queries, and it writes no boolean',
  'visibility-two-collections': 'a layer a boolean variable shows or hides, whose name two collections hold at other values: no one mode attribute sets it',
  'visibility-another-axis': 'a layer a boolean variable shows or hides, which points into another collection whose modes move it, or whose value the snapshot does not settle: the modes of its own collection do not say it',
  'visibility-mode-without-value': 'a layer a boolean variable shows or hides, for which a mode of its collection holds no boolean: the snapshot does not say what that mode shows',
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
export const notComparedOf = (r, reading) => { const xs = [...(r.notCompared || []), ...((reading && reading.notes) || []).filter((x) => typeof x === 'string' && (x.includes(UNKEYED_RING) || x.includes(BROWSER_RING))), ...((reading && reading.untold) || [])]; return { ...(xs.length && { notCompared: xs }), ...(r.restated && { restated: r.restated }) }; };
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
  // (why the token build leaves a boolean out of what the sheet declares per mode, settings `booleansLeftOut`, as its gap:
  // any other is one the sheet can write, so a reading with none is a difference, on a placed part too)
  const visibilityGap = (n) => { const out = (settings && settings.booleansLeftOut) || {}, gap = Object.hasOwn(out, n) ? `visibility-${out[n]}` : null; return gap && Object.hasOwn(GAPS, gap) && isBoolean(n) ? gap : null; };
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
    : typeof row.library === 'string' && row.drawn == null && /\.visible$/.test(at) && visibilityGap(row.library) ? visibilityGap(row.library)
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
export const splitLeft = (rows, gap) => { const out = { rows: [], left: [] }; for (const r of rows) { const g = gap(r.at, r); if (g) out.left.push({ ...r, gap: g }); else out.rows.push(r); } return out; };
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
export const fluidRoots = (design) => { const d = Array.isArray(design) ? design[design.length - 1] : design; return !!d && typeof d === 'object' && settingFor(d, 'rootWidth') === 'fill'; };
