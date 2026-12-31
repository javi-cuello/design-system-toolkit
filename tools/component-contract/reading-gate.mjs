#!/usr/bin/env node
/*
 * tools/component-contract/reading-gate.mjs — the land's gate on the self, second and browser legs: a toolkit change cannot move a
 * project's accepted self, second or browser reading unsaid. 2026-12-02: a land moved two projects' accepted readings and
 * nothing at land time said so; the offline Figma gate (offline-figma.mjs) covers the Figma leg's drawing, this one
 * the legs that read the code back (eval.mjs --self, --second, and --browser, the project's own code as Chrome renders
 * it: S0 F6). The browser leg needs Chrome and has no read cache (about 90 s for 32 components), so it has a trigger of
 * its own, BROWSER_READER (from-code.mjs's closure, parity and shared/cdp among it, without eval.mjs): it is read
 * only where that code moved, and on every such land where a project accepted browser readings. A browser leg it
 * could not judge then (no Chrome, a component the base gave no count that this change counts, a reading stopped for its
 * time) is red, not a skip: land takes a skip as green, and a moved reading would pass unsaid. A component neither side
 * counts, refused by neither, is unmoved: said `stale:` (PS3b, round-trip's ruling). A component the base REFUSED as a finding
 * (from-code's exit 3, read at once, recorded by eval.mjs --outcomes as kind and message) that this change refuses the same
 * way, kind and message, is unmoved: said once per project as `stale:` (re-accept it or fix what refuses), never a skip, and
 * kept in the counts' cache beside them; another kind or message, or a count now, is judged as any gap. A project the
 * base's own code cannot read at all (its reading broke on the project's data, as a contract its derive no longer makes) is
 * the project's own red, the same on main: warned with its fix (`warn:`), never a skip that refuses the land (2026-12-11). `--stale-registered`
 * (bin/check's s_stale_accepted) warns of such acceptances on every run, with no land to move the browser code. Only a time stop or a broken run stays a skip. Where only eval.mjs and the rest of READER
 * moved, the browser leg is not read.
 *
 * For each project with accepted self, second or browser readings under a private root (projects.cjs privateRoots: the
 * projects people own; a public root's libraries are held to their rounds ledger after them, judgeOutside): where
 * the self legs' code (READER: eval.mjs's and from-code.mjs's import closure and the house settings they read, by git
 * blob id) is its base's, nothing can move and nothing runs; the browser leg is left out of the legs read unless its own
 * code (BROWSER_READER) moved. Otherwise the project is copied into the temp folder
 * (trial.cjs copy: a land writes nothing into a project's tree; as a land judges it, judgedAt: a repo a session left off
 * its default branch taken at that branch's tip, and what it accepted read there, said in a line), its accepted components read on the legs it accepted and
 * measured by the working tree's eval.mjs, and the same done by the base's own eval.mjs (its tools and standards taken
 * out once with git archive, on a copy of its own). Each side's counts are cached leg by leg, by its reader code, what
 * the project gives it (every file of the copy but its readings, and what it accepted) and the Chrome major (countsParts,
 * kept beside them), so lands over one base read it once, a landed change's reading is the next land's base whichever
 * legs either reads, a land again reads neither, and a base leg read again says which part of its key moved (missSaid). The read cache (read-cache.mjs, the self and second legs') is shared by both sides, so only what the change moves reaches Chrome there. One
 * reading runs at a time (PARALLEL), a project's base before its change, and a side that could not be read leaves
 * the other unread (the project is a skip either way). The gate says each project's time and the whole.
 *
 * Red (1) where an accepted count falls by eval.mjs's own rule (worseRows, which worse() says: the rows, left,
 * predicted and strict counts, the base's in the place of the accepted ones), and no commit since the base names it in a trailer `Reading: <library>/<component>[, …]: <why>` (offline-figma
 * shapeExcuses, one grammar with Figma-shape; one worse on accessibility only where the why names each rule: `<rule>[, …]: <why>`, rulesMeant), naming the project by its alias (privacy.cjs aliasOf), never its
 * label. A held-out component (panel.mjs readHeldOut) is never named, here or in a trailer: its fall passes by mechanism,
 * where every row it moved by is of a kind (eval.mjs rowKinds) a `Reading-cause: <kind>[, …]: <why>` trailer names, said as
 * counts per kind (judgeHeld; round-trip's ruling, 2026-12-15). Red (2) where it takes a library's share, its known
 * components' or its held-out set's, under the bar a stage's exit holds it to (shareBar), excused by none: trailers for
 * each fall once left four libraries at 37 to 55% of a bar of 95 and the gate green (2026-12-23). Each known share is
 * printed beside the base's, met or not.
 * The project hears it at its next session's start (claude-hooks/reports.mjs readingsMoved). 77 where anything
 * could not be judged, a project or an accepted component, each skip said by name: a partial green is no green.
 *
 *   node tools/component-contract/reading-gate.mjs --check-registered
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { TOOLKIT, codeFiles, codeKey, keyAt, baseOf, closureAt, blobTexts, sameKey, sentence, writeWhole, shapeExcuses, PLACEHOLDER } from './offline-figma.mjs';
import { acceptedFile, readHeldOut } from './panel.mjs';
import { worseRows, ROW_KINDS, roundsFile, noFigmaField, statedSo } from './eval.mjs';
import { same } from './official.mjs';
import { libraryOf, pinnedBuild } from '../parity/project.mjs';
import { sizeLines, typescriptOf } from './static-gates.mjs';
import { waiversByFolder } from '../parity/waivers.mjs';
import { CHROME_FAULTS, installedChrome } from '../shared/cdp.mjs';
import { limiter, lockDir, slots } from '../shared/lock.mjs';
import { stepLeftMs } from '../toolkit-check/ceiling.mjs';
import { MEASURES, legShare } from '../shared/status.mjs';
import { COMPONENTS as PAGES, blockIn } from '../shared/kb-facts.mjs';
import { judgeOwed, noteOwed, owedOf } from '../shared/owed.mjs';

const req = createRequire(import.meta.url);
const { aliasOf, maskHeld } = req('../shared/privacy.cjs');
const HERE = path.dirname(fileURLToPath(import.meta.url));
// (which roots are private: projects.cjs owns the rule)
const { privateRoots, archivedHome, registeredRoots, publicRoot } = req('../snapshot/projects.cjs');

/* The self legs' code: what eval.mjs (its measure) and from-code.mjs (the reading) run through, and the house settings
   selfInputs reads by path, not import, with the two lists ships.mjs reads by path (HTML's content rules and CSS's
   properties), which its parts are judged by. Left out: offline-figma.mjs and this gate, and the Figma bridge
   (figma-audit's services and probe), which eval.mjs reaches only for its draw. The token build and trial.cjs stay: the
   self legs run both (staleTokens refuses a reading on stale tokens, the write guard refuses a write). */
const HOUSE = ['../../standards/audit-settings.json', '../../standards/naming-preferences.json'];
export const READER = { entries: ['eval.mjs', 'from-code.mjs'], skip: ['offline-figma.mjs', 'reading-gate.mjs', '../shared/status.mjs', '../figma-audit/services.mjs', '../figma-audit/probe.mjs'], also: [...HOUSE, 'html-content.json', 'css-properties.json'] };
export const LEGS = ['self', 'second', 'browser'];
/* The files under `dirs` that `keep` takes, path → blob id: at `rev`, or in the working tree with none given (its new files
   too, less the ignored). Throws where git cannot say. */
function idsAt(repo, rev, dirs, keep = () => true) {
  const git = (args, input) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', input, maxBuffer: 1 << 26 }).split('\n').filter(Boolean);
  if (rev) return Object.fromEntries(git(['ls-tree', '-r', rev, '--', ...dirs]).map((l) => l.split('\t')).filter(([, f]) => keep(f)).map(([meta, f]) => [f, meta.split(' ')[2]]));
  const here = [...new Set(git(['ls-files', '-co', '--exclude-standard', '--', ...dirs]))].filter((f) => keep(f) && fs.existsSync(path.join(repo, f))).sort();
  const ids = here.length ? git(['hash-object', '--stdin-paths'], here.join('\n')) : [];
  return Object.fromEntries(here.map((f, i) => [f, ids[i]]));
}
/* The knowledge base's component pages, which the self legs' accessibility is judged by (ax.mjs blocks) and no import names:
   part of READER's code, of GATE's and of dataKeys, each side its own, so a page added or taken away moves it as one
   changed does (report 002818f4). The judgement takes a page's facts block and nothing else of it, so a page is keyed by
   its block, parsed as the judgement parses it (kb-facts.mjs blockIn), and one with none is left out: its prose moves no
   reading. A block that does not parse breaks the judgement: its key is its side's own, so it always counts as moved. The
   browser read (BROWSER_READER) opens no page: from-code.mjs records what the page said, eval.mjs judges it.
   → { path: key }, at `rev`, or in the working tree with none given. Throws where git cannot say. */
function pagesAt(repo, rev = null) {
  const sha1 = (x) => createHash('sha1').update(x).digest('hex'), out = {};
  for (const [f, text] of pageTexts(repo, rev)) {
    let block; try { block = blockIn(text); } catch { out[f] = `does not parse, ${rev || 'here'}: ${sha1(text)}`; continue; }
    if (block) out[f] = sha1(JSON.stringify(block));
  }
  return out;
}
/* The component pages' texts, [path, text], as the judgement lists them (kb-facts.mjs): every .md of the one folder. At a
   commit, their blobs in one git call. */
function pageTexts(repo, rev) {
  const page = (f) => path.posix.dirname(f) === PAGES && f.endsWith('.md');
  if (!rev) { const dir = path.join(repo, PAGES); return fs.existsSync(dir) ? fs.readdirSync(dir).sort().map((f) => `${PAGES}/${f}`).filter(page).map((f) => [f, fs.readFileSync(path.join(repo, f), 'utf8')]) : []; }
  return blobTexts(repo, Object.entries(idsAt(repo, rev, [PAGES], page)));
}
/* The self legs' code at a commit, READER's closure and the pages, path → key; null where it holds no self legs. */
export function readerAt(repo, rev) { const code = closureAt(repo, rev, READER); return code && { ...code, ...pagesAt(repo, rev) }; }
/* A change's self legs' code and what its base holds of the same files: `head` at `rev`, or in the working tree with none
   given, `was` those files and the base's pages at `base`; `moved` where a reading can move. null where `rev` holds no
   self legs. The gate's trigger, and its replay's (reading-gate-replay.mjs). */
export function readerSides(repo, base, rev = null) {
  const code = rev ? closureAt(repo, rev, READER) : codeKey(repo, codeFiles(HERE, READER));
  if (!code) return null;
  const head = { ...code, ...pagesAt(repo, rev) }, was = { ...keyAt(repo, base, Object.keys(code)), ...pagesAt(repo, base) };
  return { head, was, moved: !sameKey(head, was) };
}
/* The browser read's own code: from-code.mjs's closure (parity, shared/cdp and what they import) and the house settings, but
   not eval.mjs, which READER holds for the self legs. A browser reading is read only where this moved. */
export const BROWSER_READER = { entries: ['from-code.mjs'], skip: [...READER.skip, 'eval.mjs'], also: HOUSE };
/* The toolkit code this gate runs, by path: the self legs' code (READER, BROWSER_READER within it), the gate's own
   (this file's closure: the runner, offline-figma's helpers, eval.mjs's worseRows) and the head copy's re-derive
   (check-specs.cjs --against, write.cjs), by import, with the house settings and the files that code reads by path
   (ax.mjs's aria exceptions, axe.mjs's vendored axe, eval.mjs's walk version from the plugin's code.js), and the
   component pages whose facts moved (pagesAt). A branch that
   touches none of these moves no reading; the rest of what moves one is no branch's file (a project's data, a
   `Reading:` trailer, which excuses, never reddens). land.mjs blames a red s_reading_gate only on a branch that touches
   one (`--reads`), never on its folder's neighbours, and never halves a batch for a culprit outside
   tools/component-contract/ (report cc0e6ef0). */
export const GATE = { entries: ['reading-gate.mjs', 'eval.mjs', 'from-code.mjs', '../snapshot/check-specs.cjs', 'write.cjs'], skip: ['../shared/status.mjs'], also: [...READER.also, '../parity/aria-exceptions.json', '../ui-check/vendor/axe.min.js', '../ui-check/vendor/aria-roles.json', '../../plugins/design-system-snapshot/code.js', 'opened-files.cjs'] };
/* GATE's files at each rev, as paths from the repo's top, the union sorted; null where a rev holds no gate. A component
   page is among them where its facts are not the same at every rev given (at one rev, where it has any), so a branch that
   moved a page's prose alone is not blamed. */
export function readsAt(repo, revs) {
  const all = new Set(), pages = [];
  for (const rev of revs) { const k = closureAt(repo, rev, GATE); if (!k) return null; for (const f of Object.keys(k)) all.add(f); pages.push(pagesAt(repo, rev)); }
  for (const f of new Set(pages.flatMap((p) => Object.keys(p)))) if (pages.length === 1 || pages.some((p) => p[f] !== pages[0][f])) all.add(f);
  return [...all].sort();
}
// (the legs said as a sentence: self and second, self, second and browser)
const said = (legs) => (legs.length > 1 ? `${legs.slice(0, -1).join(', ')} and ${legs[legs.length - 1]}` : legs[0]);
// (a leg's counts, its base and each derived one: `self`, `self left`, `self predicted`, `self strict`)
const legOf = (key) => LEGS.find((l) => key === l || key.startsWith(`${l} `));

/* What a project accepted on the self, second and browser legs: every count of theirs accepted.json holds (eval.mjs counts()'s
   keys), the legs with rows, their components, and the file's hash; null where it holds none on either. */
export function acceptedOf(home, { inPlace = false } = {}) {
  // (as a land judges the project, trial.cjs judgedRead: its default branch's where a session left it on another;
  // inPlace, the checkout's own, for a warning read against the checkout)
  let raw, a; try { raw = inPlace ? fs.readFileSync(acceptedFile(home)) : req('../shared/trial.cjs').judgedRead(acceptedFile(home)); a = raw && JSON.parse(raw); } catch { return null; }
  if (!a || typeof a !== 'object') return null;
  // (a leg is accepted by any count of its own, a component by any count it is held to: one under `self predicted`
  // alone is read too)
  const accepted = Object.fromEntries(Object.entries(a).filter(([k, cs]) => legOf(k) && cs && typeof cs === 'object' && Object.keys(cs).length));
  const legs = LEGS.filter((l) => Object.keys(accepted).some((k) => legOf(k) === l));
  if (!legs.length) return null;
  return { accepted, legs, components: [...new Set(Object.values(accepted).flatMap((cs) => Object.keys(cs)))].sort(), hash: createHash('sha1').update(raw).digest('hex') };
}

/* What a project gives a reading, hashed: every file of its copy, by path and bytes, but its readings and what an
   accept writes (round-trip/ and parity/from-code/, which the legs rewrite). The folder the copy was made into is
   read as one name wherever a file says it (the context document's routing points at the copy), so two copies of
   one project hash alike. `whole`: those folders too, but .git, whose index and commit differ copy to copy (an outside
   library's kept reading, copyOf). */
export function inputsOf(dir, into = dir, { whole = false } = {}) {
  const h = createHash('sha1'), at = Buffer.from(into);
  const bytes = (f) => { const b = fs.readFileSync(f); return b.includes(at) ? Buffer.from(b.toString('latin1').split(into).join('<copy>'), 'latin1') : b; };
  const walk = (d, rel) => {
    let es = []; try { es = fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)); } catch { return; }
    for (const e of es) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) { if (whole ? e.name !== '.git' : (e.name !== 'round-trip' && !/(^|\/)parity\/from-code$/.test(r))) walk(path.join(d, e.name), r); continue; }
      if (e.isFile()) h.update(r).update('\0').update(bytes(path.join(d, e.name))).update('\0');
    }
  };
  walk(dir, '');
  return h.digest('hex');
}

/* An accepted set without its browser counts, or null where it held nothing else. */
export function withoutBrowser(acc) {
  const accepted = Object.fromEntries(Object.entries(acc.accepted).filter(([k]) => legOf(k) !== 'browser'));
  const legs = acc.legs.filter((l) => l !== 'browser');
  return legs.length ? { ...acc, accepted, legs, components: [...new Set(Object.values(accepted).flatMap((cs) => Object.keys(cs)))].sort() } : null;
}
/* A side's counts cut to what the project accepted: each accepted count key, its accepted components. */
const heldTo = (counts, accepted) => Object.fromEntries(Object.keys(accepted).map((k) => [k, Object.fromEntries(Object.keys(accepted[k]).filter((c) => (counts[k] || {})[c] !== undefined).map((c) => [c, counts[k][c]]))]));
/* The accepted components a side gave no count on a leg it accepted them on (not read, or read stale): { key: the leg,
   component }. */
export const gapText = (g) => `${g.key} ${g.component}`;
const gapsOf = (list) => list.sort((a, b) => (gapText(a) < gapText(b) ? -1 : 1));
export const unmeasured = (counts, accepted) => gapsOf(Object.keys(accepted).filter((k) => LEGS.includes(k)).flatMap((k) => Object.keys(accepted[k]).filter((c) => (counts[k] || {})[c] === undefined).map((c) => ({ key: k, component: c }))));
/* What cannot be judged, { key, component }: a component the base gave no count on a leg's rows, or one accepted under a
   derived count (left, predicted, strict) that neither side gave (worseRows sees neither, so it would pass unsaid). */
export const notJudged = (base, now, accepted) => gapsOf([...unmeasured(base, accepted), ...Object.keys(accepted).filter((k) => !LEGS.includes(k))
  .flatMap((k) => Object.keys(accepted[k]).filter((c) => (base[k] || {})[c] === undefined && (now[k] || {})[c] === undefined).map((c) => ({ key: k, component: c })))]);
/* A gap neither side gives a count for is unmoved. Of the gaps (`notJudged`), those with no count from this change either,
   refused at both sides by the same kind and the same message (the refused mapping's own words) or refused by neither,
   are stale: the acceptance cannot be read at the base nor now. The refusals are given, never looked up: { [leg]: { [component]:
   { kind, message } } }. { stale, open } (open: judged as any gap, a skip). */
export const NOT_READ = 'not read', NO_READING = 'no reading';
export function staleOf(gaps, baseRefusals, headRefusals, headCounts) {
  const refused = (r, g) => ((r || {})[legOf(g.key)] || {})[g.component];
  // (a side whose refusals on the leg are unknown (null: none recorded or none readable) leaves every gap there open)
  const known = (r, g) => !!r && !!r[legOf(g.key)];
  const stale = [], open = [];
  for (const g of gaps) {
    const b = refused(baseRefusals, g), h = refused(headRefusals, g);
    if (!known(baseRefusals, g) || !known(headRefusals, g)) { open.push(g); continue; }
    // (neither side counts it: refused the same way, kind and message, or absent at both with nothing said ("no reading"):
    // unmoved, so stale. A count now, a reason at one side only or in other words, a failed read, or a derived count with no
    // entry: a gap. PS3b, round-trip's ruling)
    const none = (headCounts[g.key] || {})[g.component] === undefined;
    // (a not-read reason is the machine's where eval gave one (its read failed, not run): never unmoved; only "no reading",
    // the component absent at both sides with nothing said, is, as round-trip ruled, the third review)
    const said = b && h && b.kind === h.kind && b.message === h.message && (b.kind !== NOT_READ || b.message === NO_READING);
    (none && said ? stale : open).push(g);
  }
  return { stale, open };
}
/* A held-out component (panel.mjs readHeldOut) is never named in a line the gate prints, a skip's or a stale one's too:
   gaps said by leg and component, the held-out ones counted; and any free text (a reader's error, a folder re-derived)
   with each held-out name, whole, put as `a held-out component` (privacy.cjs maskHeld). */
export const gapsSaid = (gaps, held = []) => {
  const h = new Set(held), n = gaps.filter((g) => h.has(g.component)).length;
  return [...gaps.filter((g) => !h.has(g.component)).map(gapText), ...(n ? [`${n} held-out reading(s)`] : [])].join(', ');
};
/* The one line a project's stale gaps are said in, by leg, kind and components (the held-out ones counted). */
export function staleLine(name, stale, baseRefusals, held = []) {
  const legs = [...new Set(stale.map((g) => legOf(g.key)))].sort(), by = {}, h = new Set(held);
  for (const g of stale) (by[(((baseRefusals || {})[legOf(g.key)] || {})[g.component] || { kind: NOT_READ }).kind] ||= new Set()).add(g.component);
  const names = (cs) => { const n = [...cs].filter((c) => h.has(c)).length; return [...[...cs].filter((c) => !h.has(c)).sort(), ...(n ? [`${n} held-out`] : [])].join(', '); };
  const refuses = Object.keys(by).some((k) => k !== NOT_READ);
  return `stale: ${name}: accepted ${legs.join('/')} readings the base cannot read (${Object.entries(by).sort().map(([k, cs]) => `${k}: ${names(cs)}`).join('; ')}): ${refuses ? 're-accept them or fix what refuses' : 'find why neither side reads them'}`;
}

/* Where a fall is: eval.mjs's own worse() rule (worseRows), with the base's counts in the place of the accepted ones,
   over every count key the project accepted on the two legs (the rows, left, predicted, strict) and its accepted
   components alone. [{ leg, component, was, now }] (now null: not measured; was null: newly measured). */
export function fallsOf(base, now, accepted) {
  return worseRows(heldTo(now, accepted), heldTo(base, accepted)).sort((a, b) => (a.leg + a.component < b.leg + b.component ? -1 : 1));
}

/* The measure a side's code makes of the readings in its copy: a module run by node from the side's own tools, so the
   base's counts are the base's eval.mjs's. */
const RUNNER = `import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
const [evalFile, label, only, legs, out, heldArg = '', ownArg = '{}'] = process.argv.slice(2);
${waiversByFolder.toString()}
const E = await import(pathToFileURL(evalFile).href);
const where = createRequire(evalFile)('../snapshot/projects.cjs').layout(null, label);
if (where.error) throw new Error(where.error);
const names = only.split(',');
const today = await E.todayOf(label, where, names, () => {});
const m = E.measure(where, names, today, { legs: legs.split(',') });
const c = E.counts(m.legs);
// (and each held-out component's entries on each leg read: its rows, its rows left to code, its fields guessed and what
// the generated code left unwritten (\`unsaid\`, the file's gap list), each tagged with its kind where this side's eval.mjs
// tags one (rowKinds, given that gap list): what a held-out move is judged by, never its name)
const entries = (x) => (!x || typeof x !== 'object' || !Array.isArray(x.rows) ? null : [...x.rows.map((r) => ({ at: r.at, library: r.library, drawn: r.drawn })), ...(x.left || []).map((r) => ({ at: r.at, library: r.library, drawn: r.drawn, gap: r.gap })), ...Object.entries(x.assisted || {}).flatMap(([rule, l]) => l.map((at) => ({ at, assisted: rule }))), ...(x.unsaid || []).map((u) => ({ at: u.at, unsaid: u.kind }))]);
const held = {};
for (const leg of legs.split(',')) for (const h of heldArg.split(',').filter(Boolean)) {
  const x = (m.legs[leg] || {})[h], e = entries(x);
  if (!e) continue;
  const kinds = E.rowKinds ? E.rowKinds(where, h, e, x.unsaid || [], leg, x.stated) : [];
  // (a whole part's row with the declarations of its fields, which judgedByField asks: entryKey reads neither)
  const partsStated = {};
  for (const [k, l] of Object.entries(x.stated || {})) { const i = k.lastIndexOf('.'); (partsStated[k.slice(0, i)] ||= {})[k.slice(i + 1)] = l; }
  (held[leg] ||= {})[h] = e.map((r, i) => (kinds[i] ? { ...r, kind: kinds[i] } : !r.gap && !r.assisted && !r.unsaid && Object.hasOwn(partsStated, r.at) ? { ...r, stated: partsStated[r.at] } : r));
}
// (and the round line of those components, and of the known ones, on each leg, as the ledger's is counted: the shares a
// stage's bar is held to, shareBar; each leg over its own list alone, one with no entry counted as not read, so the legs
// read beside it change no share)
const bars = {};
if (E.roundLines && E.withKinds) {
  const heldNames = new Set(heldArg.split(',').filter(Boolean)), own = JSON.parse(ownArg);
  for (const set of ['known', 'held-out']) {
    const only = Object.fromEntries(legs.split(',').map((leg) => [leg, Object.fromEntries((own[leg] || []).filter((h) => heldNames.has(h) === (set === 'held-out')).map((h) => [h, (m.legs[leg] || {})[h] || { skipped: '${NO_READING}' }]))]));
    for (const { leg, apartFromGaps, strictly, same, setAside, measured, stale, of, definition } of E.roundLines(label, E.withKinds(where, { ...m, legs: only }), {})) (bars[leg] ||= {})[set] = { apartFromGaps, strictly, same, setAside, measured, stale, of, definition };
  }
}
// (every count of the legs read: the rows and the derived ones, left, predicted, strict)
// (each component a leg did not read, and why (eval's stale or skipped): a gap it explains is never unmoved, PS3b's review)
const notRead = {};
for (const leg of legs.split(',')) for (const name of names) {
  if ((c[leg] || {})[name] !== undefined) continue;
  const x = (m.legs[leg] || {})[name];
  // (no count, whatever the shape: an entry with a reason, one with none, or the name left out; the reason, else "no reading")
  (notRead[leg] ||= {})[name] = String((x && (x.stale || x.skipped)) || '${NO_READING}');
}
// (and the self leg's accessibility findings by component and rule, as eval.mjs judges them, the parity mappings' waivers
// taken as it takes them; of the components this leg counted alone, a stale reading's findings being no reading of this
// side's; null where this side's eval.mjs keeps none by component)
// (and the static gates and the parts of ships.mjs a land holds, read in Chrome (staticOfProject), where this side's tools have them: their findings in with accessibility's, and
// \`gates\`, the rules they ran and those not run on a component, so a rule one side never ran is held to nothing; and
// \`sizes\`, what they sized and what that was made from, said and judged by nothing)
let quality = null, gates = null, sizes = null;
if (legs.split(',').includes('self') && E.accessibilityOf) {
  const beside = (rel) => import(new URL(rel, pathToFileURL(evalFile)).href), byFolder = new Map((await beside('./official.mjs')).contracts(where).map(({ folder, contract }) => [folder, contract]));
  let waivers = new Map();
  try { waivers = waiversByFolder((await (await beside('../parity/project.mjs')).loadParity(label)).targets); } catch { /* no parity mappings: nothing waived */ }
  const counted = names.filter((n) => (c.self || {})[n] !== undefined);
  let ax = await E.accessibilityOf({ self: path.join(where.projectDir, 'round-trip', 'self', 'from-code') }, counted, (f) => byFolder.get(f), (f) => waivers.get(f));
  quality = ax.self.quality || null;
  if (quality && Object.keys(quality).length && fs.existsSync(new URL('./static-gates.mjs', pathToFileURL(evalFile)))) {
    const S = await beside('./static-gates.mjs');
    // (a side from before the rules were named on a line says none ran: held to accessibility alone)
    if (S.STATIC_RULES) { const st = await S.staticOfProject(where, Object.keys(quality)); quality = Object.fromEntries(Object.entries(quality).map(([n, q]) => [n, { ...q, ...st.quality[n] }])); gates = { rules: S.STATIC_RULES, notRun: { ...st.notRun, ...Object.fromEntries(Object.keys(st.notJudged).map((n) => [n, S.STATIC_RULES])) }, again: st.again || {} }; sizes = { bytes: st.bytes, contracts: st.contracts, inputs: st.inputs, generator: st.generator }; }
  }
}
fs.writeFileSync(out, JSON.stringify({ quality, gates, sizes, counts: Object.fromEntries(Object.entries(c).filter(([k]) => legs.split(',').some((l) => k === l || k.startsWith(l + ' ')))), held, bars, notRead }));
`;
export const TIMEOUT = () => Number(process.env.TOOLKIT_READING_GATE_TIMEOUT_S) || 900;
/* The copy's re-derive (check-specs --against, then write.cjs) has a limit of its own, never the reading's: two steps
   sharing one budget made which of them ran over a matter of load (2026-12-03). */
export const REDERIVE_TIMEOUT = () => Number(process.env.TOOLKIT_READING_GATE_REDERIVE_TIMEOUT_S) || 900;
export const JOBS = () => Number(process.env.TOOLKIT_READING_GATE_JOBS) || 4;

/* One side's counts: its eval.mjs reads the components on each leg into the copy under `root`, then measures them.
   { counts } | { error }. `tools`: the side's tools folder. The lock dir and the read cache are the working tree's, so
   a base taken out into the temp folder shares both. */
/* A node run, stopped with every process it started (its own group) once past `timeout`, killed GRACE_MS after if
   still there: a reading stopped alone left its from-code children writing into a copy after the gate had removed it. */
export const GRACE_MS = () => Number(process.env.TOOLKIT_READING_GATE_GRACE_MS) || 5000;
// (each run's group while it lives: a stopped --warm ends them all, warmOutside)
const live = new Set();
const run = (args, { env, timeout }) => new Promise((done) => {
  const c = spawn(process.execPath, args, { env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  live.add(c.pid);
  // (`before`: what it had said when it was stopped, so nothing the stop itself broke is read as its own)
  let out = '', err = '', over = false, before = null;
  // (what it answers is parsed, so kept whole; what it complains of is only said, so its end is enough)
  c.stdout.setEncoding('utf8').on('data', (d) => { out += d; });
  c.stderr.on('data', (d) => { err += d; if (err.length > 1 << 20) err = err.slice(-(1 << 19)); });
  const stop = (sig) => { try { process.kill(-c.pid, sig); } catch { try { c.kill(sig); } catch { /* gone */ } } };
  let kill = null;
  const t = setTimeout(() => { over = true; before = out; stop('SIGTERM'); kill = setTimeout(() => stop('SIGKILL'), GRACE_MS()); }, timeout);
  // (the group, not the child: a child that left on SIGTERM can leave its own children ignoring it)
  c.on('close', (status) => { live.delete(c.pid); clearTimeout(t); if (over) { clearTimeout(kill); stop('SIGKILL'); } done({ status, over, before, stdout: out, stderr: err }); });
});
/* The code of a fault that may be the machine's, or null: the system's own (too many files or processes open, no memory,
   room or time, an i/o fault, a file busy) or Chrome's two (cdp.mjs), read from the error that ended the process alone,
   never from a warning before it or what a child of it said. A folder where a file should be, or one closed to its
   reader (EISDIR, EACCES, ELOOP), is the project's own. A code never settles whose the fault is: notOwn does. */
const MACHINE = new RegExp(`(?:^|: )(?:(?:spawn|spawnSync|connect|read|write)\\b.* )?(${['EMFILE', 'ENFILE', 'EIO', 'EAGAIN', 'EBUSY', 'ENOMEM', 'ENOSPC', 'ETIMEDOUT', ...Object.values(CHROME_FAULTS)].join('|')})(?=:|$| \\S+:\\d+$)`);
function endedBy(said) {
  const lines = String(said || '').split('\n').filter((l) => l.trim() && !/^(?:\}|Node\.js v|\(node:|\(Use `node)/.test(l)), at = lines.findLastIndex((l) => !/^\s/.test(l));
  // (a stack under it: the error's own first line, which a message of several lines stands under)
  const head = lines.slice(at).some((l) => /^\s+at /.test(l)) ? lines.findLastIndex((l, i) => i <= at && /^(?:[\w./-]+: )*\w*Error\b/.test(l)) : at;
  return lines[head < 0 ? at : head] || '';
}
export const unopened = (said) => MACHINE.exec(endedBy(said))?.[1] || null;
/* The one reader of the fault that may be the machine's, in how a run ended (`run`) or in an error thrown (trial.cjs
   copy's carries its spawn's `status`): its code, 'killed' where a signal ended it, or null. */
export const faultIn = (r) => (r instanceof Error ? faultIn({ stderr: r.message, status: 'status' in r ? r.status : 1 }) : unopened(r.stderr) || (r.status == null ? 'killed' : null));
/* Whose a lost component is, the one rule wherever the two sides are compared: null where it is this change's own, else
   why it is not judged. Own only where this change's side lost that same component on every try, two at least, and the
   base's side read it in this run. `head`, `base`: each side's tries in this run, as readSide or readOutside gave them,
   counts kept from another run never among them; a try a fault ended lost every component of the leg it ended on (the
   second goes round from the self one), or of every leg where it ended on none. Such a try says nothing of one component,
   so it counts only where every try of its side ended that same way. Pure. */
export const BASE_UNREAD = 'the base did not read it in this run';
const lostBy = (side, leg, c) => (side.error ? !!side.again && side.again !== 'edited' && (!side.leg || side.leg === leg || (side.leg === 'self' && leg === 'second')) : Object.hasOwn(side.lost?.[leg] || {}, c));
const readBy = (side, leg, c) => !side.error && !lostBy(side, leg, c) && (side.now ? Object.values(side.now).some((l) => (l.read ? Object.hasOwn(l.read, c) : (l.sameSet || []).includes(c))) : Object.entries(side.counts || {}).some(([k, cs]) => legOf(k) === leg && cs[c] != null));
export function notOwn(head, base, leg, c) {
  if (head.length < 2) return 'read once, no time for a second';
  if (!head.every((side) => lostBy(side, leg, c))) return 'lost on one try alone';
  if (head.some((side) => side.error) && head.some((side) => !side.error || side.again !== head[0].again)) return 'its two tries ended in two ways';
  if (base.some((side) => readBy(side, leg, c))) return null;
  const lost = base.filter((side) => lostBy(side, leg, c));
  return !lost.length ? BASE_UNREAD : lost.every((side) => side.error) ? "the base's reading ended before it was read" : "the base's reading lost it too";
}
/* The components a leg's output says it could not read, each with why (eval.mjs readSelf's "<folder>: not read — <why>"):
   those lost to a coded fault (`lost`, { component: why }) apart from those that broke by themselves (`broke`). Pure. */
export function notReadIn(said) {
  const lost = {}, broke = new Set();
  for (const l of String(said || '').split('\n')) { const m = /^(.+?): not read — (.*)$/.exec(l); if (m) { if (unopened(m[2])) lost[m[1]] = m[2]; else broke.add(m[1]); } }
  return { lost, broke: [...broke] };
}
/* Whether a leg's output says it stopped itself (eval.mjs readSelf), as measure.mjs reads it. Pure. */
const stoppedItself = (said) => /^three failures in a row: stopped/m.test(String(said || ''));
/* The time a run's page reading may take (ships.mjs onLand, eval.mjs --round and RUNNER), four fifths of the run's own: what
   it has not read by then is not run, said, and the run still ends with its lines. */
const pageUntil = (left) => Date.now() + left * 0.8;
export async function readSide(tools, root, label, components, { work, legs = LEGS, held = [], own = null, until = Infinity }) {
  // (`components`: one list for every leg, or { leg: [component] }, each leg read with its own; `own`: { leg: [component] },
  // a leg's accepted ones where it reads others too, runOf)
  const compsOf = (leg) => (Array.isArray(components) ? components : components[leg] || []);
  const all = [...new Set(legs.flatMap(compsOf))].sort();
  const evalFile = path.join(tools, 'component-contract', 'eval.mjs');
  const env = { ...process.env, TOOLKIT_PROJECTS_ROOT: root, TOOLKIT_LOCK_DIR: lockDir() }; // not-shared: the same lock and read cache as the working tree's, named for a base taken out of git, never moved
  // (the reading, every leg of it, has one limit and the measure after it another, each TIMEOUT: a reading that took most of
  // a shared one had its measure stopped, called a hang of this change's. until: when a side read again ends whatever its
  // limit, the step's own time; `whole`: stopped with all of its limit used, none of it cut by the step)
  const limitNow = () => Math.max(1, Math.min(TIMEOUT() * 1000, until - Date.now())), over = (what, ms) => ({ error: `${what} took over ${Math.ceil(ms / 1000)} s and was stopped`, again: 'slow', whole: ms >= TIMEOUT() * 1000 });
  const t0 = Date.now(), budget = limitNow(), left = () => Math.max(1, budget - (Date.now() - t0));
  const times = {}, refusals = {}, lost = {};
  // (a side whose eval.mjs is from before --outcomes is read without it: its refusals are unknown (null), so none is stale)
  const records = fs.readFileSync(evalFile, 'utf8').includes("'--outcomes'");
  for (const leg of legs) {
    const tl = Date.now();
    // (--outcomes: eval's own record of each component it refused, kind and message, JSON, never its console text)
    const outcomes = path.join(work, `outcomes-${leg}-${process.hrtime.bigint()}.json`);
    const r = await run([evalFile, '--project', label, `--${leg}`, '--jobs', String(JOBS()), ...(records ? ['--outcomes', outcomes] : []), ...compsOf(leg)], { env, timeout: left() });
    times[leg] = (Date.now() - tl) / 1000;
    if (r.over) return { ...over(`its ${leg} reading`, budget), leg };
    // (1: a component not read, a finding its count says; 2 or more: the run broke. 2 is eval's own refusal of what the
    // project gives it, as a contract its derive no longer makes: `broke`, the project's own at the base. One killed, or
    // ended by a coded fault (unopened), says nothing yet of the project nor of this change: read again once, notOwn)
    if (r.status == null || r.status >= 2) { const again = faultIn(r); return { error: `its ${leg} reading broke: ${sentence(r.stderr || r.stdout)}`, broke: r.status === 2 && !again, again, leg }; }
    // (none recorded, or none readable: unknown, so no gap of this leg is unmoved)
    try { refusals[leg] = records ? JSON.parse(fs.readFileSync(outcomes, 'utf8')) : null; } catch { refusals[leg] = null; }
    // (what the machine lost on this leg; a second reading goes round from the self one, so one lost there is lost here
    // too; and a leg that stopped itself where nothing but the machine failed never reached the rest because of it)
    const said = notReadIn(r.stdout), whys = Object.values(said.lost), stopped = stoppedItself(r.stdout);
    lost[leg] = { ...(leg === 'second' && lost.self), ...(stopped && whys.length && said.broke.every((c) => (refusals[leg] || {})[c]) && Object.fromEntries(compsOf(leg).map((c) => [c, whys[0]]))), ...said.lost };
    // (eval stopped after three failures in a row: what it left unread says nothing, so this leg's refusals are unknown)
    if (stopped) refusals[leg] = null;
  }
  const runner = path.join(work, 'measure.mjs'), out = path.join(work, `counts-${process.hrtime.bigint()}.json`);
  if (!fs.existsSync(runner)) fs.writeFileSync(runner, RUNNER); // not-shared: the gate's own temp folder
  const measuring = limitNow(), r = await run([runner, evalFile, label, all.join(','), legs.join(','), out, held.filter((h) => all.includes(h)).join(','), JSON.stringify(Object.fromEntries(legs.map((leg) => [leg, own ? own[leg] || [] : compsOf(leg)])))], { env: { ...env, TOOLKIT_PAGE_UNTIL: String(pageUntil(measuring)) }, timeout: measuring });
  if (r.over) return over('its measure', measuring);
  try {
    const o = JSON.parse(fs.readFileSync(out, 'utf8'));
    // (a component not read, and why, kept beside the refusals as kind NOT_READ: never unmoved)
    for (const [leg, cs] of Object.entries(o.notRead || {})) if (refusals[leg]) for (const [c, why] of Object.entries(cs)) refusals[leg][c] ||= { kind: NOT_READ, message: why };
    return { counts: o.counts, held: o.held || {}, bars: o.bars || {}, refusals, lost, times, quality: o.quality, gates: o.gates || null, sizes: o.sizes || null };
  } catch { return { error: `it could not be measured: ${sentence(r.stderr || r.stdout)}`, again: faultIn(r) }; }
}

/* The head copy as the land leaves the project: bin/land re-derives each store after its push
   (shared/land-projects.mjs rederive), from the folders check-specs.cjs --against lists (`rederive`: contracts the base's derive made that this
   change's rewrites), so this change's reading is of those contracts rewritten by its own write.cjs, on the copy. The
   base side reads its copy as stored. { folders } | { error }; a store not there is none to re-derive. A contract
   neither derive made stays, and the reading refuses it, as bin/check's specs step does. */
export async function rederiveCopy(root, label, base, { repo = TOOLKIT, timeout = (() => { const t0 = Date.now(); return () => REDERIVE_TIMEOUT() * 1000 - (Date.now() - t0); })() } = {}) {
  const where = underRoot(root, () => req('../snapshot/projects.cjs').layout(null, label));
  if (where.error) return { error: where.error };
  const comps = where.paths && where.paths.components;
  if (!comps || !fs.existsSync(comps)) return { folders: [] };
  const env = { ...process.env, TOOLKIT_PROJECTS_ROOT: root }, tool = (rel) => path.join(repo, 'tools', ...rel.split('/'));
  // (within its own limit, REDERIVE_TIMEOUT or what its caller has left: one past it is a skip said as slow, as a reading is)
  const limit = Math.max(1, timeout()), slow = (what) => ({ error: `${what} took over ${Math.ceil(limit / 1000)} s and was stopped`, again: 'slow' }), broke = (error, r) => ({ error: `${error} (${sentence(r.stderr || r.stdout)})`, again: faultIn(r) });
  const c = await run([tool('snapshot/check-specs.cjs'), comps, '--against', base, '--contracts', '--json'], { env, timeout: limit });
  if (c.over) return slow('its contracts\' check against the base');
  let all; try { all = JSON.parse(c.stdout); } catch { return broke('its contracts could not be checked against the base', c); }
  const r = all[path.resolve(comps)] || all[(() => { try { return fs.realpathSync(comps); } catch { return comps; } })()];
  // (the base's derive gave no answer: contracts it may have made stay as they are, and a reading of them says nothing)
  if (r && r.none) return { error: `its contracts could not be checked against the base: ${r.none}`, again: 'slow', none: true };
  const folders = (r && r.rederive) || [];
  if (!folders.length) return { folders };
  const w = await run([tool('component-contract/write.cjs'), comps, '--only', ...folders], { env, timeout: Math.max(1, timeout()) });
  if (w.over) return { ...slow(`write.cjs re-deriving ${folders.join(', ')}`), folders };
  return w.status === 0 ? { folders } : broke(`write.cjs did not re-derive ${folders.join(', ')}`, w);
}

/* The same for a library judged from an older base (`older`: this change's own, asBaseMade; null for any other): its
   stored contracts are of this change's base where the land that owed it re-derived them, of the older one where it could not. */
async function rederiveOwed(root, label, base, older, more) {
  const now = older ? await rederiveCopy(root, label, older, more) : { folders: [] };
  if (now.error) return now;
  const was = await rederiveCopy(root, label, base, more);
  return was.error ? was : { folders: [...now.folders, ...was.folders] };
}
/* A copy at `root` re-derived by the base's own write.cjs (`tools`: the base's), the folders given or every one: the run. */
const baseRederive = (tools, root, label, folders, timeout) => run([path.join(tools, 'component-contract', 'write.cjs'), underRoot(root, () => req('../snapshot/projects.cjs').layout(null, label)).paths.components, ...(folders?.length ? ['--only', ...folders] : [])], { env: { ...process.env, TOOLKIT_PROJECTS_ROOT: root }, timeout: Math.max(1, timeout) });
/* The copy at `root` as an older base left it, for a library judged from the base it is owed from: the land that owed it
   may have re-derived its contracts since, and that base's reader refuses any its own derive does not make. Null, or why
   not, as readSide says it. */
async function asBaseMade(tools, root, label, timeout) {
  const comps = underRoot(root, () => req('../snapshot/projects.cjs').layout(null, label)).paths?.components;
  if (!comps || !fs.existsSync(comps)) return null;
  const w = await baseRederive(tools, root, label, null, timeout);
  if (w.over) return { error: `its own re-derive took over ${Math.ceil(timeout / 1000)} s and was stopped`, again: 'slow' };
  // (1: a spec no contract is made of, which its reading says by name)
  if (w.status === 0 || w.status === 1) return null;
  const again = faultIn(w);
  // (its own code broke on today's data, and would at every land: `broke`, as its reader refusing that data is)
  return { error: `its own write.cjs did not re-derive its copy (${sentence(w.stderr || w.stdout)})`, again, broke: !again };
}
/* An outside library's base copy its own write.cjs did not re-derive (`w`), as readBase says it: owed where the machine stopped it. Pure. */
export const baseUnmade = (w) => ({ error: `the base's write.cjs did not re-derive its copy (${w.over ? 'stopped for its time' : sentence(w.stderr || w.stdout || faultIn(w))})`, slow: !!w.over || !!faultIn(w) });
const NOT_COMPARED = "not compared with the base's own re-derive";

/* Each side's counts cached by content. TOOLKIT_READING_GATE_CACHE moves it (a test's). */
export const cacheDir = () => process.env.TOOLKIT_READING_GATE_CACHE || path.join(os.homedir(), '.toolkit', 'reading-gate');
const sha = (x) => createHash('sha1').update(x).digest('hex');
/* What a project accepted on one leg: its count keys of that leg, and their components. */
export const legAccepted = (acc, leg) => Object.fromEntries(Object.entries(acc.accepted).filter(([k]) => legOf(k) === leg));
const legComponents = (acc, leg) => [...new Set(Object.values(legAccepted(acc, leg)).flatMap((cs) => Object.keys(cs)))].sort();
/* What one leg's counts are kept by, each leg apart (a land that reads the browser leg and one that does not share the
   self and second legs' counts: 2026-12-08 to 12-15, 30 of the 36 base reads that missed followed a land reading the
   other set of legs): the reader code that read them (path → blob id), the project and what it gives a reading
   (inputsOf), the Chrome major, the self leg's TypeScript (typesAt), the leg and the components it accepted there, accepted.json's hash (it lives in
   round-trip/, which inputsOf leaves out), the runner that measured them (the gate's own code, which the reader's
   closure leaves out), and the held-out set, whose entries a side keeps (round-trip/ too). The base's and this change's
   alike: counts are what that code reads of those inputs, whichever land read them. The browser leg's also by `readings`
   (placedReadings), the stored readings it does not read, which its measure takes placed components' rows from, and by
   `build`, the pinned build a compared library's code is read from (project.mjs pinnedBuild), by every file of it: one
   rebuilt under its tag can move its code or styles alone, the stories' index the same. Kept
   beside the counts, so a miss says which part moved (missSaid). */
export const countsParts = (code, label, inputs, acc, leg, held = [], chrome = installedChrome(), readings = null, build = null, types = null) => ({ code: Object.fromEntries(Object.entries(code).sort()), label, inputs, chrome, leg, components: legComponents(acc, leg), accepted: acc.hash, runner: sha(RUNNER), held: [...held].sort(), ...(leg === 'self' && { types }), ...(leg === 'browser' && { readings, ...(build && { build }) }) });
/* The TypeScript a project's React files are checked by, in the copies under `root` (static-gates.mjs typescriptOf): its version. */
const typesAt = (root, label) => underRoot(root, () => { const w = req('../snapshot/projects.cjs').layout(null, label); return (typescriptOf(w && w.repo) || {}).version || null; });
/* A kept leg's file: its project and leg hashed as a prefix (missSaid reads only those), then its whole key. */
const prefixOf = (label, leg) => sha(`${label}\0${leg}`).slice(0, 12);
const KEPT_NAME = /^[0-9a-f]{12}-[0-9a-f]{40}\.json$/;
export const countsKey = (parts) => path.join(cacheDir(), `${prefixOf(parts.label, parts.leg)}-${sha(JSON.stringify(parts))}.json`);
const some = (o) => !!o && Object.keys(o).length > 0;
/* What reads an outside library whichever side's code it runs: this gate's own two files. A change's gate reads the base too,
   so a base reading is kept by them as they stand here, never by the base's: a change to how one is taken or recorded finds
   none kept, and leaves none for a gate without it. */
let ownRunner = null;
const outsideRunner = () => (ownRunner ||= sha(['reading-gate.mjs', 'opened-files.cjs'].map((f) => fs.readFileSync(path.join(HERE, f), 'utf8')).join('\0')));
/* An outside library's reading kept (report 48ec009a: under the lock, atlassian 1475 s, carbon 941 s, material3 760 s):
   one side's new self lines ({ now }), kept by every input of that reading, byte for byte, and never by which side it was
   read for, so a change's own reading is the base's of the next land once it landed (report da90e666): the side's toolkit code
   (GATE's closure, path → blob id: the reader, the gate's own and the re-derive's, derive.cjs within it) and data
   (dataKeys), the copy as
   re-derived by that side's own write.cjs, every file of it, round-trip/ too (copyOf), the ledger's base lines it is
   held to, the held-out set, the runner, the Chrome major, the TypeScript (typesAt) and the system (the self leg reads through Chrome), node's version and the
   environment the read takes (JOBS, TOOLKIT_READ_CACHE). `reading-gate.mjs --warm` fills it before the lock; under the lock a hit is
   reused, a miss read in full. Only a whole reading is kept: every eval exit 0, every component read (readOutside's
   `whole`) and none called stale by the round just after it (its key moved as it was read, so it says nothing, and kept
   it was handed to every later land of that code), as keepLegs keeps whole legs alone. A hit is touched, so pruneKept
   ages out only what no land used. */
export const outsideParts = ({ label, code, copy, last, held = [], runner = outsideRunner(), chrome = installedChrome(), types = null, node = process.version, system = `${process.platform} ${os.release()}`, env = { jobs: JOBS(), readCache: process.env.TOOLKIT_READ_CACHE || '' } }) => ({ outside: OUTSIDE_LEG, label, code: Object.fromEntries(Object.entries(code || {}).sort()), copy, last, held: [...held].sort(), runner, chrome, types, node, system, env });
export const outsideKey = (parts) => path.join(cacheDir(), `${prefixOf(parts.label, `outside ${parts.outside}`)}-${sha(JSON.stringify(parts))}.json`);
export const copyOf = (dir, into) => inputsOf(dir, into, { whole: true });
export function keptOutside(parts) {
  const file = outsideKey(parts);
  try { const k = JSON.parse(fs.readFileSync(file, 'utf8')); if (!(JSON.stringify(k.parts) === JSON.stringify(parts) && k.now)) return null; try { const t = new Date(); fs.utimesSync(file, t, t); } catch { /* read-only: kept as it is */ } return { now: k.now }; } catch { return null; }
}
export function keepOutside(parts, r) { if (r && r.now && r.whole && !r.error && !Object.values(r.now).some((l) => l && (l.stale || some((l.a11y || {}).again)))) try { writeWhole(outsideKey(parts), JSON.stringify({ parts, now: r.now })); } catch { /* a cache that cannot be written is a miss next time */ } }
/* One side's reading, kept or read: `read` runs only on a miss, and is kept only where `still` says its inputs are the
   ones the key names (a file edited while it was read would be kept under the old key; one it opened and the key leaves
   out, unkeyed). */
export async function readKept(parts, read, still = () => true) {
  const k = keptOutside(parts);
  if (k) return { ...k, kept: true };
  const r = await read();
  if (still(r)) keepOutside(parts, r);
  return r;
}
/* The stored browser readings a browser read of `acc` does not rewrite (parity/from-code/, whose files inputsOf leaves out,
   and their round-trip/taken.json entries), hashed: eval.mjs ownRowsOf takes a placed component's rows from its reading
   there, so a placing component's count moves with it. `into`: the copy's folder, read as one name, as inputsOf reads it. */
export function placedReadings(home, acc, into = home) {
  const read = new Set(legComponents(acc, 'browser')), dir = path.join(home, 'parity', 'from-code'), h = createHash('sha1');
  let files = []; try { files = fs.readdirSync(dir).filter((f) => f.endsWith('.json') && !read.has(f.slice(0, -5))).sort(); } catch { /* none stored */ }
  for (const f of files) h.update(f).update('\0').update(fs.readFileSync(path.join(dir, f), 'latin1').split(into).join('<copy>')).update('\0');
  let taken = {}; try { taken = JSON.parse(fs.readFileSync(path.join(home, 'round-trip', 'taken.json'), 'utf8')).browser || {}; } catch { /* none taken */ }
  h.update(JSON.stringify(Object.keys(taken).filter((c) => !read.has(c)).sort().map((c) => [c, taken[c]])).split(into).join('<copy>'));
  return h.digest('hex');
}
/* A leg as kept: { counts, refusals, held, quality, sizes }, or null; `quality` the self leg's accessibility findings and `sizes` its sheets' sizes, null on another. */
// (a leg read from the cache is touched, so pruneKept ages out only what no land has used for KEEP_DAYS, and a file's
// time is its last use, read or written)
const keptAt = (file) => { try { const k = JSON.parse(fs.readFileSync(file, 'utf8')); if (!(k.parts && k.counts)) return null; try { const t = new Date(); fs.utimesSync(file, t, t); } catch { /* read-only: kept as it is */ } return { counts: k.counts, refusals: k.refusals || {}, held: k.held || {}, bars: k.bars || {}, quality: k.quality || null, gates: k.gates || null, sizes: k.sizes || null }; } catch { return null; } };
/* The cache is pruned as it is written: an entry no land has read or written for KEEP_DAYS, and one named in a format
   before its project and leg prefixed it (KEPT_NAME: no key names it again, the whole-side and unprefixed leg files of
   before), removed, by name and time alone. Unpruned it grew 9 MB in a week (2026-12-16). */
export const KEEP_DAYS = 30;
export function pruneKept(dir = cacheDir(), now = Date.now()) {
  let files = []; try { files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')); } catch { return 0; }
  let n = 0;
  for (const f of files) {
    const p = path.join(dir, f);
    try {
      if (!KEPT_NAME.test(f) || now - fs.statSync(p).mtimeMs > KEEP_DAYS * 86400000) { fs.rmSync(p, { force: true }); n++; }
    } catch { /* another land's, mid-write or gone */ }
  }
  return n;
}
/* Whole legs only are kept: one missing an accepted component it did not refuse would pass its fall on every land after.
   A refusal is read at once and is the same every time, so it is kept beside the counts, and a leg whose only gaps are
   refusals is whole: a stale project is not read cold at each land. */
// (a leg kept only when each gap is a refusal: one not read (NOT_READ) may be passing, so it is read again, never kept)
const wholeSide = (side, accepted) => unmeasured(side.counts, accepted).every((g) => { const r = ((side.refusals || {})[g.key] || {})[g.component]; return r && r.kind !== NOT_READ; });
/* One leg of a side, cut to what the project accepted there: its count keys, its components. */
function legOfSide(side, acc, leg) {
  const cs = new Set(legComponents(acc, leg)), cut = (o) => (o ? Object.fromEntries(Object.entries(o).filter(([c]) => cs.has(c))) : o);
  const counts = Object.fromEntries(Object.entries(side.counts || {}).filter(([k]) => legOf(k) === leg).map(([k, v]) => [k, cut(v)]));
  return { counts, refusals: leg in (side.refusals || {}) ? { [leg]: cut(side.refusals[leg]) } : {}, held: (side.held || {})[leg] ? { [leg]: cut(side.held[leg]) } : {}, bars: (side.bars || {})[leg] ? { [leg]: side.bars[leg] } : {}, quality: leg === 'self' ? cut(side.quality) || null : null, gates: leg === 'self' ? side.gates || null : null, sizes: leg === 'self' ? side.sizes || null : null };
}
/* Each leg read, kept apart where it is whole and each gate not run on a component would not run in another run either
   (`gates.again`), its key's parts beside it. `keys`: leg → { parts, file }. */
/** What a run reads for the legs asked. Each leg is read with its own components alone: eval.mjs ownRowsOf takes a placed
 * component's browser rows from the copy, so a browser leg read beside the self leg's components (read on it too) counted
 * otherwise than one read alone, under one key (review 2026-12-16). The self leg also reads the second's, which goes round
 * from them, and `own` keeps them out of its share; a self leg not accepted is read for the second alone, and neither kept
 * nor judged. */
export function runOf(acc, read) {
  const legs = read.includes('second') && !read.includes('self') ? ['self', ...read] : read, own = Object.fromEntries(legs.map((leg) => [leg, legComponents(acc, leg)]));
  return { legs, own, components: { ...own, ...(read.includes('second') ? { self: [...new Set([...own.self, ...own.second])].sort() } : {}) } };
}
const keepLegs = (keys, side, acc, legs) => { for (const leg of legs) { const l = legOfSide(side, acc, leg); if (!some((l.gates || {}).again) && wholeSide(l, legAccepted(acc, leg))) writeWhole(keys[leg].file, JSON.stringify({ parts: keys[leg].parts, ...l })); } pruneKept(); };
/* Legs kept, merged into one side. */
const mergeLegs = (sides) => sides.reduce((a, s) => ({ counts: { ...a.counts, ...s.counts }, refusals: { ...a.refusals, ...s.refusals }, held: { ...a.held, ...s.held }, bars: { ...a.bars, ...s.bars }, quality: s.quality || a.quality, gates: s.gates || a.gates, sizes: s.sizes || a.sizes }), { counts: {}, refusals: {}, held: {}, bars: {}, quality: null, gates: null, sizes: null });
/* Why a leg's counts were not kept for these parts: the part(s) the nearest kept entry of this project and leg differs in
   (the fewest, the most recently used of those), or that none is kept. Parts named, never their values: a label or a
   held-out name is never said; the code by how many files moved, the first three named. Nearest: the fewest parts, then
   the fewest code files, then the most recently used (keptAt touches an entry it reads, so a file's time is its last use,
   read or written). Only the files named for this project and leg are read (prefixOf). */
const movedFiles = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((f) => (a[f] ?? null) !== (b[f] ?? null)).sort();
export function missSaid(parts, dir = cacheDir()) {
  let best = null;
  const prefix = `${prefixOf(parts.label, parts.leg)}-`;
  let files = []; try { files = fs.readdirSync(dir).filter((f) => f.startsWith(prefix) && KEPT_NAME.test(f)); } catch { /* none kept */ }
  for (const f of files) {
    let k; try { k = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).parts; } catch { continue; }
    if (!k || k.label !== parts.label || k.leg !== parts.leg) continue;
    const differs = Object.keys(parts).filter((p) => JSON.stringify(k[p]) !== JSON.stringify(parts[p]));
    let t = 0; try { t = fs.statSync(path.join(dir, f)).mtimeMs; } catch { /* gone */ }
    const moved = movedFiles(parts.code, k.code || {});
    if (!best || differs.length < best.differs.length || (differs.length === best.differs.length && (moved.length < best.moved.length || (moved.length === best.moved.length && t > best.t)))) best = { differs, t, moved };
  }
  if (!best) return 'none kept for it';
  const { moved } = best;
  const name = (p) => (p === 'code' ? `code (${moved.length} file(s): ${moved.slice(0, 3).join(', ')}${moved.length > 3 ? ', …' : ''})` : p === 'held' ? 'held-out set' : p);
  return `the nearest kept differs in ${best.differs.map(name).join(', ') || 'nothing (kept since)'}`;
}
/* The stale lines of a project, and the gaps left to judge: what both sides refuse the same way is unmoved (staleOf).
   Each side is { counts, refusals }. */
function staleSplit(name, gaps, base, head, held) {
  const { stale, open } = staleOf(gaps, base.refusals, head.refusals, head.counts);
  return { open, lines: stale.length ? [staleLine(name, stale, base.refusals, held)] : [] };
}

/* `f` with TOOLKIT_PROJECTS_ROOT at `root` (null: the default), put back after: synchronous only, so a task running
   beside it never sees another's root. */
const underRoot = (root, f) => {
  const was = process.env.TOOLKIT_PROJECTS_ROOT;
  if (root) process.env.TOOLKIT_PROJECTS_ROOT = root; else delete process.env.TOOLKIT_PROJECTS_ROOT;
  try { return f(); } finally { if (was === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = was; }
};

/* A side's reading that ended for want of time, by a signal, on a coded fault or on a project edited under it, none of them
   the change's: nothing judged the library, so it is owed, by name (shared/owed.mjs). One that broke by itself is no
   machine's: the next land would meet it again. */
const unfinished = (side) => !!side.again && side.again !== 'broke';
/* An outside reading that ended and judged nothing is owed too where the base was not read beside it: whose it is was never
   told (`gone`: lostSides'). Pure. */
export const owes = (side, gone) => !!side.slow || unfinished(side) || gone.some(([, , because]) => because === BASE_UNREAD);
/* One project judged: copied twice into the run's temp folder (trial.cjs copy), the base's counts from the cache or its own read,
   this change's read, and the falls. Its lines, kept to be said together: { lines, judged, failed, skipped } (skipped:
   it, or one of its components, could not be judged, so the gate is a skip at best). */
async function judgeProject({ root, label, name, acc, excused, browserMoved, held = [], causes = new Map(), unread: layoutError }, { base, baseCode, headCode, baseTools, work, limit, heldExcused = new Map(), until = Infinity, seen = { head: [], base: [] }, alone = false, older = null }) {
  // (`seen`: each side's tries in this run, added to here, notOwn; `alone`: with no other reading beside it)
  // (its layout does not read under this change: the project's own data where its base cannot read it either, whatever
  // words each gives (a change that rewords projects.cjs's errors is no red on it), a skip that never refuses the land, the
  // rest still judged; this change's where the base reads it, or where the base's read itself broke: its tooling, never
  // the project's data, so no skip (PS2 re-review). As the offline Figma step judges a library it cannot draw.
  // Report 37cce45b: one project's routing that did not parse refused every land that moved the browser read)
  if (layoutError) {
    const baseSaid = baseLayoutError(await baseTools(), root, label), at = baseSaid && baseSaid.error;
    // (the label as a word alone, never inside one: a short label turned "routing" into nonsense)
    const word = new RegExp(`(?<![\\w-])${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-])`, 'g');
    // (a path under the home directory, its repo outside the root included (projects.cjs, repo-config.cjs name one), is never printed)
    const homes = [...new Set([os.homedir(), (() => { try { return fs.realpathSync(os.homedir()); } catch { return null; } })()].filter((h) => h && h !== '/'))].sort((a, b) => b.length - a.length);
    const hide = (e) => e && homes.reduce((t, h) => t.replace(new RegExp(`${h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-])[^\\s'"),;]*`, 'g'), '<path>'), e.split(root).join('<root>')).replace(word, name);
    if (at) return { lines: [`skip: ${name}: its own data, which its base cannot read either (${sentence(hide(layoutError))}${at === layoutError ? '' : `; the base: ${sentence(hide(at))}`}): not judged`], skipped: true };
    return { lines: [`${name}: this change cannot read its layout (${sentence(hide(layoutError))}); ${baseSaid && baseSaid.broke ? hide(baseSaid.broke) : 'its base reads it'}`], failed: true, layoutRed: true };
  }
  const lines = [], t = Date.now(), dir = path.join(work, sha(`${root}\0${label}`).slice(0, 12)), headRoot = path.join(dir, 'head'), baseRoot = path.join(dir, 'base');
  // (each copy as a land judges the project, trial.cjs judgedAt: a repo a session left off its default branch is taken at
  // that branch's tip, said once)
  const T = req('../shared/trial.cjs');
  const copyInto = (into) => { try { const c = underRoot(root, () => T.copy(label, { into, judged: true })); if (into === headRoot) for (const j of c.judged) lines.push(`${name}: ${T.judgedNote(j)}`); return null; } catch (e) { return { error: `it cannot be copied to read (${sentence(e.message)})`, again: faultIn(e) }; } };
  // (its copies gone once judged: a library's previews run to hundreds of megabytes)
  // (every line it says, whatever its source, names no held-out component: maskHeld)
  try { const r = await judgeCopied(); return { ...r, lines: r.lines.map((l) => maskHeld(l, held)) }; } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  async function judgeCopied() {
    // (the browser leg reads through Chrome: without one it cannot be judged, and what is not judged is a skip, never a pass)
    if (acc.legs.includes('browser') && !installedChrome()) return { lines: [`skip: ${name}: its accepted browser readings cannot be judged, no Chrome here gave its version (none installed, or none answered in time; CHROME names one)`], skipped: true, browserSkip: true };
    // (nor is it copied and read where nothing of the step is left: each start then runs into the minute kept to clean up)
    if (until <= Date.now()) return { lines: [`skip: ${name}: not read: none of the step's time is left`], skipped: true, slow: true, browserSkip: acc.legs.includes('browser') };
    const no = copyInto(headRoot);
    if (no) return { lines: [`skip: ${name}: ${no.error}`], slow: unfinished(no), browserSkip: acc.legs.includes('browser') };
    // (the inputs, which key the base's counts, are the project as stored, taken before the re-derive below)
    // (each leg's counts kept apart: a land reading another set of legs finds the ones it shares. The base's legs not kept
    // are read alone, each miss said with the part of its key that moved, so a cold base is read from the line)
    const chrome = installedChrome();
    // (the browser leg's placed components' readings as stored, which neither side's browser read rewrites)
    const browserParts = (at) => underRoot(at, () => { const w = req('../snapshot/projects.cjs').layout(null, label), host = w?.doc && libraryOf(label).lib?.code?.parity?.host, b = host?.dir ? pinnedBuild(host, w.doc) : null; return [w?.projectDir ? placedReadings(w.projectDir, acc, at) : null, b && { tag: b.tag, stamp: b.stamp, files: copyOf(b.dir, b.dir) }]; });
    // (every part of a key from the one copy `at`, the copy that side reads)
    const keysOf = (code, at) => { const inputs = inputsOf(at, at), own = acc.legs.includes('browser') ? browserParts(at) : [null, null], types = typesAt(at, label); return Object.fromEntries(acc.legs.map((leg) => { const parts = countsParts(code, label, inputs, acc, leg, held, chrome, ...own, types); return [leg, { parts, file: countsKey(parts) }]; })); };
    const keptOf = (keys) => Object.fromEntries(acc.legs.map((leg) => [leg, keptAt(keys[leg].file)]).filter(([, k]) => k));
    // (the legs not kept; and the self leg with the second, kept or not: eval --second goes round from the copy's self
    // reading, which only a self read of this side's code makes. Review 2026-12-16: a second leg read alone found the
    // copy's stored self reading, stale or absent, and every second component went unread on every land)
    const toRead = (kept) => { const l = acc.legs.filter((leg) => !kept[leg]); return l.includes('second') && acc.legs.includes('self') ? LEGS.filter((x) => x === 'self' || l.includes(x)) : l; };
    const baseKeys = keysOf(baseCode, headRoot), baseKept = keptOf(baseKeys), baseRead = toRead(baseKept);
    for (const leg of acc.legs.filter((l) => !baseKept[l])) lines.push(`${name}: the base's ${leg} counts not kept: ${missSaid(baseKeys[leg].parts)}`);
    let baseSide = baseRead.length ? null : mergeLegs(Object.values(baseKept)), headRead = acc.legs;
    // (the base and this change read side by side: one slot each, the read cache shared. The base is queued first, and
    // a side that could not be read leaves the other unstarted: the project is a skip whatever it would read.
    // 2026-12-03: a land spent 2703 s here judging nothing, three readings stopped at 900 s, one of them this change's
    // read after its project's base had been stopped)
    let lost = false, readKeys = baseKeys;
    const unread = { error: 'not read: its other side could not be', unread: true };
    const side = async (f) => { if (lost) return unread; const r = await f(); if (r.error) lost = true; return r; };
    const [b, now] = await Promise.all([
      baseSide ? null : (() => {
        // (a copy of its own: the copy's routing names the folder it was copied into)
        const n = copyInto(baseRoot);
        if (n) { lost = true; return n; }
        // (kept by the copy it reads, made after the one hashed above: the project may have been edited between)
        readKeys = keysOf(baseCode, baseRoot);
        // (the two copies made on either side of an edit are two projects: judged again, as one stopped for its time)
        if (acc.legs.some((leg) => readKeys[leg].file !== baseKeys[leg].file)) { lost = true; return { error: 'the project was edited between its two copies', again: 'edited' }; }
        return limit(() => side(async () => { const no = older && await asBaseMade(await baseTools(), baseRoot, label, Math.min(REDERIVE_TIMEOUT() * 1000, until - Date.now())); if (no) return no; const run = runOf(acc, baseRead); return readSide(await baseTools(), baseRoot, label, run.components, { work, legs: run.legs, own: run.own, held, until }); }));
      })(),
      // (the re-derive and the reading one task in one slot, each under its own limit: REDERIVE_TIMEOUT, then TIMEOUT)
      limit(() => side(async () => {
        const td = Date.now(), whole = until - td >= REDERIVE_TIMEOUT() * 1000, d = await rederiveOwed(headRoot, label, base, older, { timeout: () => Math.min(REDERIVE_TIMEOUT() * 1000 - (Date.now() - td), until - Date.now()) });
        if (d.error) return { error: `its copy could not be re-derived as the land will: ${d.error}`, again: d.again, whole, rederive: d };
        if (d.folders.length) { const hs = new Set(held), n = d.folders.filter((f) => hs.has(f)).length; lines.push(`${name}: re-derived on its copy, as the land will: ${[...d.folders.filter((f) => !hs.has(f)), ...(n ? [`${n} held-out`] : [])].join(', ')}`); }
        // (this change's counts kept where the next land's base looks them up: its reader code, the project as this land
        // leaves it, re-derived, taken before the reading writes into the copy. Once it lands, the base's reading is the
        // one read here; and a land of the same tree again reads neither side. 2026-12-03: every land over a base whose
        // reader had just moved read that base afresh, a cold read past 900 s)
        const hk = keysOf(headCode, headRoot), kept = keptOf(hk);
        headRead = toRead(kept);
        if (!headRead.length) return mergeLegs(Object.values(kept));
        const run = runOf(acc, headRead), r = await readSide(path.join(TOOLKIT, 'tools'), headRoot, label, run.components, { work, legs: run.legs, own: run.own, held, until });
        if (!r.counts) return r;
        // (whole legs only, as the base's)
        keepLegs(hk, r, acc, headRead);
        return { ...mergeLegs([...Object.values(kept), ...headRead.map((leg) => legOfSide(r, acc, leg))]), times: r.times, lost: r.lost };
      })),
    ]);
    // (a side's fault is read again until that side has had two tries: one its other side stopped was never read)
    if (b && !b.unread) seen.base.push(b);
    if (!now.unread) seen.head.push(now);
    const untried = (side) => seen[side].length < 2;
    // (the base's own code broke on the project's data, as a contract its derive no longer makes: the project's own red,
    // the same on main, never this change's. Warned with its fix, never a skip that refuses a land moving the browser read,
    // as a project step red on main too is (project-red.mjs). The project's own check keeps it in front of its session.
    // 2026-12-11: one project's stale contract refused every land that moved the browser read)
    if (b && b.error && b.broke) return { lines: [...lines, `warn: ${name}: the base (${base.slice(0, 9)}) cannot read it, the project's own and the same on main, not this change's: ${b.error.replace(/\.$/, '')}: fix it in the project, from its own session (a stale contract: node tools/component-contract/write.cjs), then its readings are judged again`], baseBroke: true };
    if (b && b.error && !b.unread) return { lines: [...lines, `skip: ${name}: the base (${base.slice(0, 9)}): ${b.error}`], skipped: true, slow: unfinished(b), again: untried('base') && b.again, browserSkip: acc.legs.includes('browser') };
    if (b && b.counts) { keepLegs(readKeys, b, acc, baseRead); baseSide = mergeLegs([...Object.values(baseKept), ...baseRead.map((leg) => legOfSide(b, acc, leg))]); }
    const was = baseSide && baseSide.counts;
    // (where the time went, each side's legs: what a slow land is read from)
    const spent = (side, r) => (r && r.times ? [`${side} ${Object.entries(r.times).map(([l, s]) => `${l} ${s.toFixed(1)}s`).join(', ')}`] : []);
    // (what this change's side lost, apart by whose it is, notOwn: the base's side reads now what it was not read for in
    // this run, those components alone. A hang counts only with its whole limit
    // used and no other reading beside it; a fault of the re-derive, which no reading runs, is held to the base's own)
    const whose = async (gaps) => {
      const because = (g) => notOwn(seen.head, seen.base, g.key, g.component), ask = gaps.filter((g) => because(g) === BASE_UNREAD && !seen.base.some((s) => s.lost && g.key in s.lost)), at = path.join(dir, 'base-again');
      if (ask.length && !copyInto(at)) {
        const asked = Object.fromEntries(Object.entries(acc.accepted).map(([k, cs]) => [k, Object.fromEntries(Object.entries(cs).filter(([c]) => ask.some((g) => g.key === legOf(k) && g.component === c)))])), run = runOf({ accepted: asked }, LEGS.filter((leg) => ask.some((g) => g.key === leg)));
        seen.base.push(await limit(async () => readSide(await baseTools(), at, label, run.components, { work, legs: run.legs, own: run.own, held, until })));
      }
      return gaps.map((g) => ({ ...g, because: because(g) }));
    };
    const slow = now.again === 'slow';
    const baseRederives = async () => { const at = path.join(dir, 'rederive'); if (copyInto(at)) return false; const r = await baseRederive(await baseTools(), at, label, now.rederive.folders, Math.min(REDERIVE_TIMEOUT() * 1000, until - Date.now())); return !r.over && r.status === 0; };
    if (now.again) {
      const all = untried('head') ? [] : await whose(unmeasured({}, acc.accepted).filter((g) => lostBy(now, g.key, g.component))), own = all.some((g) => !g.because), fair = own && !now.rederive?.none && (!slow || (now.whole && alone)), alike = fair && !!now.rederive && !(await baseRederives());
      if (fair && !alike) return { lines: [...lines, `${name}: this change's reading: ${now.error}, read again${alone ? ' alone' : ''}, while the base's ${slow ? 'ended within its limit: a hang of this change\'s' : 'did not fail so: this change\'s'}`], failed: true };
      const because = alike ? "the base's own re-derive was stopped or failed too" : now.rederive ? NOT_COMPARED : own ? 'not stopped alone with its whole limit used' : all[0]?.because;
      return { lines: [...lines, `skip: ${name}: this change's reading: ${now.error}${because ? ` (${because})` : ''}`], skipped: true, slow: unfinished(now), again: untried('head') && now.again, browserSkip: acc.legs.includes('browser') };
    }
    if (now.error) return { lines: [...lines, `${name}: this change's reading failed: ${now.error}`], failed: true };
    // (an accepted component lost to a coded fault on either side, a browser gone half-way: the project read again once,
    // then one that is this change's own falls, not measured; any other is not judged, said, as the base's lost is)
    const lostOf = (side) => (side && side.lost ? unmeasured(side.counts, acc.accepted).filter((g) => Object.hasOwn(side.lost[g.key] || {}, g.component)) : []), whyLost = (side, gs) => `${gapsSaid(gs, held)} (${sentence(side.lost[gs[0].key][gs[0].component])})`;
    const lostAll = lostOf(now), lostBase = lostOf(b);
    if ((lostAll.length && untried('head')) || (lostBase.length && untried('base'))) return { lines: [...lines, `skip: ${name}: the machine lost ${[lostBase.length && `at the base ${whyLost(b, lostBase)}`, lostAll.length && `in this change's reading ${whyLost(now, lostAll)}`].filter(Boolean).join('; ')}`], skipped: true, slow: true, again: 'lost', browserSkip: acc.legs.includes('browser') };
    const lostSaid = await whose(lostAll), lostOwn = lostSaid.filter((g) => !g.because), lostNow = lostSaid.filter((g) => g.because);
    // (judged, less what the machine lost on either side: owed for those, never settled by the rest)
    const machineLost = lostNow.length + lostBase.length > 0;
    // (an accepted component the base gave no count is not judged, each named: a fall nothing can see)
    // (one neither side counts, refused the same way or by neither, is unmoved, said as stale; any other gap is judged as any gap)
    const everyGap = notJudged(was, now.counts, acc.accepted), { open: openGaps, lines: staleLines } = staleSplit(name, everyGap, baseSide, { counts: now.counts, refusals: now.refusals || {} }, held), skipped = openGaps.length + lostNow.length > 0;
    lines.push(...staleLines);
    if (openGaps.length) lines.push(`skip: ${name}: not judged, the base (${base.slice(0, 9)}) gave no count: ${gapsSaid(openGaps, held)}`);
    for (const [because, gs] of Map.groupBy(lostNow, (g) => g.because)) lines.push(`skip: ${name}: not judged, lost in this change's reading, ${because}: ${whyLost(now, gs)}`);
    if (lostOwn.length) lines.push(`${name}: lost in both this change's readings and not in the base's, so this change's: ${whyLost(now, lostOwn)}`);
    const one = LEGS.filter((l) => !acc.legs.includes(l));
    if (one.length) lines.push(`${name}: accepted its ${said(acc.legs)} leg${acc.legs.length > 1 ? 's' : ''} only, its ${said(one)} not judged`);
    // (a component the base gave no rows on a leg is judged on none of that leg's counts)
    const gone = new Set([...unmeasured(was, acc.accepted), ...lostNow].map(gapText));
    const falls = fallsOf(was, now.counts, acc.accepted).filter((f) => !gone.has(`${legOf(f.leg)} ${f.component}`));
    const componentsOf = (gs) => new Set(gs.map((g) => g.component)).size, unreadComponents = componentsOf([...everyGap, ...lostNow]), unjudgedComponents = componentsOf([...openGaps, ...lostNow]), browserSkip = [...openGaps, ...lostNow].some((g) => g.key.startsWith('browser'));
    const legTimes = [...spent('base', b), ...spent('this change', now)];
    if (legTimes.length) lines.push(`${name}: read times: ${legTimes.join('; ')}`);
    const reused = (read) => (!read.length ? 'counts reused' : read.length === acc.legs.length ? 'read' : `${said(acc.legs.filter((l) => !read.includes(l)))} counts reused, ${said(read)} read`);
    const took = `${((Date.now() - t) / 1000).toFixed(1)}s, the base's ${reused(baseRead)}${headRead.length ? (headRead.length < acc.legs.length ? `, this change's ${reused(headRead)}` : '') : ', this change\'s counts reused'}`;
    const q = judgeQuality(name, (baseSide || {}).quality, now.quality, { counted: new Set(Object.keys(now.counts.self || {}).filter((c) => now.counts.self[c] != null)), held, excusedFor: (c) => excused.get(`${label}/${c}`), heldExcuse: heldExcused.get(name), gates: { base: (baseSide || {}).gates, now: now.gates } });
    lines.push(...q.lines, ...privateSizes(name, (baseSide || {}).sizes, now.sizes, held));
    const barOf = (side, leg, set) => (((side || {}).bars || {})[leg] || {})[set];
    // (a leg with a component lost holds its share of what was read alone, so it is held to no bar)
    const bars = acc.legs.filter((leg) => !lostNow.some((g) => g.key === leg)).flatMap((leg) => ['known', 'held-out'].map((set) => shareBar(name, set, leg, barOf(now, leg, set), [barOf(baseSide, leg, set)]))), under = bars.some((x) => x.failed);
    lines.push(...bars.flatMap((x) => x.lines));
    if (!falls.length) return { judged: true, failed: q.failed || under, skipped: skipped || q.unjudged > 0, slow: machineLost || q.owed, browserSkip, lines: [...lines, `${name}: every accepted ${said(acc.legs)} reading as at the base (${acc.components.length - unreadComponents} of ${acc.components.length}, ${took})`], unjudgedComponents: unjudgedComponents + q.unjudged };
    // (a held-out component's fall is judged by the kinds of the rows it moved by, never named: judgeHeld)
    const heldSet = new Set(held), named = falls.filter((f) => !heldSet.has(f.component));
    const h = judgeHeld(name, falls.filter((f) => heldSet.has(f.component)), (baseSide || {}).held, now.held, causes, named.length ? '' : took);
    const unsaid = named.filter((f) => !rowMeant(excused.get(`${label}/${f.component}`)));
    if (named.length) lines.push(`${name}: this change moves ${named.length} accepted reading(s), ${unsaid.length} not named in a Reading trailer (${took}):`);
    // (a reading not measured says why, where eval's own record of this change's refusal holds it: a read lost under load
    // and a mapping refused read alike as "not measured" otherwise, 2026-12-06)
    const refusedNow = (f) => (((now.refusals || {})[legOf(f.leg)] || {})[f.component] || {}).message;
    for (const f of named) { const why = rowMeant(excused.get(`${label}/${f.component}`)), lost = f.now == null && refusedNow(f); lines.push(`  ${f.leg} ${f.component}: ${f.fresh ? 'not counted' : f.was} → ${f.now ?? 'not measured'}${lost ? ` (${sentence(lost)})` : ''}${why ? `, as the change says: ${why}` : ''}`); }
    for (const c of new Set(unsaid.map((f) => f.component))) if (excused.has(`${label}/${c}`)) lines.push(`  the Reading trailer of ${name}/${c} ${RULES_ALONE}`);
    if (unsaid.length) lines.push(`  the trailer, where each is meant: Reading: ${[...new Set(unsaid.map((f) => `${name}/${f.component}`))].join(', ')}: <why>`);
    lines.push(...h.lines);
    return { judged: true, failed: unsaid.length > 0 || h.unexcused > 0 || q.failed || under, skipped: skipped || q.unjudged > 0, slow: machineLost || q.owed, browserSkip, unjudgedComponents: unjudgedComponents + q.unjudged, lines };
  }
}

/* The base's own word on a project's layout under `root`: its projects.cjs (from the base's tools) asked in a node of its
   own. { error } the error it gives (the project's data), { broke } a read that broke, said in its own words (its whole
   stderr to sentence(), which takes the error line, never node's version footer), null where it reads the layout. */
export function baseLayoutError(tools, root, label) {
  const code = `const w = require(${JSON.stringify(path.join(tools, 'snapshot', 'projects.cjs'))}).layout(null, ${JSON.stringify(label)}); process.stdout.write(JSON.stringify(w && w.error ? String(w.error) : null));`;
  try { const error = JSON.parse(execFileSync(process.execPath, ['-e', code], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: root }, stdio: ['ignore', 'pipe', 'pipe'] })); return error ? { error } : null; } catch (e) { return { broke: `its base's layout read broke (${sentence(String(e.stderr || '').trim() || String(e.message))})` }; }
}
/* The entries `now` holds beyond `base` (a reading's rows, rows left to code, fields guessed and its gap list's entries, as
   the runner keeps them), each as many times as it is there beyond the base's: what a held-out reading moved by. */
const entryKey = (e) => JSON.stringify([e.at, e.library ?? null, e.drawn ?? null, e.gap ?? null, e.assisted ?? null, e.unsaid ?? null]);
export function movedEntries(base = [], now = []) {
  const left = new Map();
  for (const e of base) left.set(entryKey(e), (left.get(entryKey(e)) || 0) + 1);
  return now.filter((e) => { const k = entryKey(e), n = left.get(k) || 0; if (n) { left.set(k, n - 1); return false; } return true; });
}
/* A row that holds a whole side (the props, a part one side lacks) and moved is judged by the fields it moved in, against
   the base's row at the same place, which holds the same on the other side: `null` where each now says what the other
   side says (nothing got worse), the kind 'no-figma-field' where each of the rest is a field Figma has none for and the reading keeps its declaration (`stated`, by field), else the
   entry as it stands. `base` the component's entries at the base that are not in the reading now; `moved` its entries now
   that are not at the base: of two at one place, neither can be told to be the one before it, and each stands. */
const whole = (v) => { if (typeof v === 'string' && /^[{[]/.test(v)) try { v = JSON.parse(v); } catch { return null; } return v && typeof v === 'object' && !Array.isArray(v) ? v : null; };
export function judgedByField(e, base, leg = null, moved = [e]) {
  if (e.kind || e.gap || e.assisted || e.unsaid || !(whole(e.drawn) || whole(e.library))) return e;
  const rowsAt = (list) => list.filter((b) => b.at === e.at && !b.gap && !b.assisted && !b.unsaid), at = rowsAt(base);
  if (rowsAt(moved).length > 1) return e;
  for (const [mine, other] of [['drawn', 'library'], ['library', 'drawn']]) {
    const now = whole(e[mine]), was = at.length === 1 && same(at[0][other], e[other]) ? whole(at[0][mine]) : null;
    if (!now || !was) continue;
    const theirs = whole(e[other]) || {}, fields = [...new Set([...Object.keys(was), ...Object.keys(now)])].filter((k) => !same(was[k], now[k]) && !(whole(e[other]) && same(now[k], theirs[k])));
    if (!fields.length) return null;
    // (the project's own code alone, as the kind says)
    return leg === 'browser' && mine === 'drawn' && e.at !== 'props' && fields.every((k) => was[k] === undefined && noFigmaField(k) && statedSo(e.stated, k, now[k])) ? { ...e, kind: 'no-figma-field' } : e;
  }
  return e;
}
const isUnproven = (kind) => !!ROW_KINDS[kind]?.unproven;
/* A project's held-out falls, judged by mechanism, never by name (round-trip's ruling, 2026-12-15): a fall is excused only
   where its leg's reading moved by at least one entry and every entry it moved by is of a kind (eval.mjs rowKinds) a
   `Reading-cause:` trailer names; one with no entry moved (a prediction, a reading lost) or any entry of no kind or another
   kind is refused. Said as counts, per kind, never a component's name, so the held-out set stays unseen and untuned.
   `baseHeld`, `nowHeld`: { leg: { component: [entry] } }; `causes`: Map(kind → why); `took`: the project's time, said
   where no named fall's line says it. { unexcused, lines } */
export function judgeHeld(name, falls, baseHeld = {}, nowHeld = {}, causes = new Map(), took = '') {
  if (!falls.length) return { unexcused: 0, lines: [] };
  const moved = new Map(), byKind = {};
  for (const f of falls) {
    const k = `${legOf(f.leg)}\0${f.component}`;
    if (moved.has(k)) continue;
    const b = ((baseHeld || {})[legOf(f.leg)] || {})[f.component], n = ((nowHeld || {})[legOf(f.leg)] || {})[f.component];
    const gone = b && n ? movedEntries(n, b) : [], came = b && n ? movedEntries(b, n) : null, m = came && came.map((e) => judgedByField(e, gone, legOf(f.leg), came)).filter(Boolean);
    moved.set(k, m);
    for (const e of m || []) byKind[e.kind || 'no kind'] = (byKind[e.kind || 'no kind'] || 0) + 1;
  }
  const excusedFall = (f) => { const m = moved.get(`${legOf(f.leg)}\0${f.component}`); return f.now != null && !!m && m.length > 0 && m.every((e) => e.kind && causes.has(e.kind)); };
  const unexcused = falls.filter((f) => !excusedFall(f)).length, bare = falls.filter((f) => !(moved.get(`${legOf(f.leg)}\0${f.component}`) || []).length).length;
  const kinds = Object.entries(byKind).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  const lines = [`${name}: held-out: this change moves ${falls.length} accepted reading(s) of held-out components, ${unexcused} not by a cause a Reading-cause trailer names${took ? ` (${took})` : ''}: the rows they moved by, by kind: ${kinds.length ? kinds.map(([k, n]) => `${k} ${n}${causes.has(k) ? ', as the change says' : ''}`).join('; ') : 'none'}${bare ? `; ${bare} moved by no row (a count, a prediction or a reading lost), which no cause excuses` : ''}`];
  const unnamed = kinds.map(([k]) => k).filter((k) => k !== 'no kind' && !causes.has(k) && !isUnproven(k)), unproven = kinds.filter(([k]) => isUnproven(k));
  if (unexcused && unnamed.length) lines.push(`  the trailer, where each is meant: Reading-cause: ${unnamed.join(', ')}: <why>`);
  for (const [k, n] of unproven) lines.push(`  ${n} row(s) of ${k}, which names a possibility, no cause: no trailer excuses them`);
  if (byKind['no kind']) lines.push(`  ${byKind['no kind']} row(s) of no kind (eval.mjs ROW_KINDS): a held-out component is measured, never fixed by name, so no trailer excuses them`);
  for (const [k, why] of causes) if (byKind[k]) lines.push(`  ${k}: ${why}`);
  return { unexcused, lines };
}
/* One library's share on one leg, its known components' or its held-out set's (`set`), held at every land to the bar its
   stage's exit holds it to (status.mjs MEASURES, legShare): a share this change takes under it is refused when it lands,
   not at the exit. Red only where this change took it there: under the bar and lower than at the base, which no trailer
   excuses. One already under it at the base is said with its number and is not this change's. A change of what a reading
   counts (`definition`) leaves the held-out set no base to hold it against, which is said; the known components are held
   all the same, and with no base at all: they are what the earlier stages covered, whatever counts them now (the person,
   2026-12-23). A known line cut short, with stale readings or in part unchecked has no share, and a share not known is refused (2026-12-23: one
   library could have landed unread); one its time cut (`late`) is owed (`owed`): the next land judges the library from this base, so none lands unread (report 40b19e85: two lands of an hour each refused for time alone); one with nothing read is refused where the base had a share, its own line stale or cut short
   included, and said where it had none. A held-out line with no share is said where the base had one, never refused; a leg
   no stage has a bar for says nothing here (their falls and gaps are judged elsewhere). `now` and each of `bases` are round lines (eval.mjs roundLines); of two bases the
   lower is main's. The known share is said met or not; counted, never named. { failed, lines }. Pure. */
export function shareBar(name, set, leg, now, bases) {
  const id = Object.keys(MEASURES).find((k) => MEASURES[k].target && MEASURES[k].legs.includes(leg)), known = set === 'known';
  const shareOf = (l) => (id && l && !l.cut && !(l.stale > 0) ? legShare(id, l) : null), s = shareOf(now);
  if (!s && known && id && now?.late) return { failed: false, owed: true, lines: [`${name}: known ${leg}: cut short by its time, so its share is not known: owed, judged from this base by the next land that has the time`] };
  if (!s && known && id && (now?.cut || now?.stale > 0 || now?.unchecked?.length)) return { failed: true, lines: [`${name}: known ${leg}: ${now.cut ? 'cut short' : now.stale > 0 ? `${now.stale} reading(s) stale` : `in part unchecked (${now.unchecked.join(', ')})`}, so its share is not known: refused, read it whole`] };
  if (!s && id) {
    // (a base whose own reading is stale, cut or in part unchecked was read once: it had a share, and none here is a loss of it)
    const had = bases.map(shareOf).filter(Boolean)[0], once = bases.some((b) => b && (b.cut || b.stale > 0 || (b.unchecked || []).length > 0));
    const base = had ? `${had.n} of ${had.of} at the base` : 'read at the base, stale, cut short or in part unchecked there', lost = !!had || once;
    if (!known) return { failed: false, lines: lost ? [`${name}: held-out ${leg}: ${now?.cut ? 'cut short' : now?.stale > 0 ? `${now.stale} reading(s) stale` : 'nothing read'}, so its share is not known; ${base}`] : [] };
    return { failed: lost, lines: [`${name}: known ${leg}: nothing read, so its share is not known${lost ? `; ${base}: refused, read it` : ', here or at the base'}`] };
  }
  if (!s || (s.pass && !known)) return { failed: false, lines: [] };
  const was = bases.filter((b) => b && (known || b.definition === now.definition)).map(shareOf).filter(Boolean).sort((a, b) => a.n * b.of - b.n * a.of)[0];
  const share = `${name}: ${set} ${leg}: ${s.n} of ${s.of} (${s.pct}%)`, at = was ? `${was.n} of ${was.of} at the base` : 'no share at the base to hold it against';
  if (s.pass) return { failed: false, lines: [`${share}, ${at}`] };
  const said = `${share}, under the ${MEASURES[id].target}% ${known ? 'every land keeps' : 'its known components are held to'}; ${at}`;
  if (!was && !known) return { failed: false, lines: [`${said}: not refused`] };
  if (was && s.n * was.of >= was.n * s.of) return { failed: false, lines: [`${said}: not this change's`] };
  return { failed: true, lines: [`${said}: refused, and no trailer excuses it`] };
}
/* What a change says moves its held-out readings, by mechanism: each `Reading-cause: <kind>[, …]: <why>` trailer of a
   commit since the base, read as git reads trailers. { named: Map(kind → why), refused: [line] }: a kind eval.mjs does not
   tag (ROW_KINDS), one that names no cause (its `unproven`), none named, or a why that is empty or a placeholder, excuses nothing and is said. */
export function causeExcuses(repo, base) {
  const named = new Map(), refused = [];
  let out = '';
  try { out = execFileSync('git', ['-C', repo, 'log', '--format=%(trailers:key=Reading-cause,valueonly,unfold)%x00', `${base}..HEAD`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { /* none */ }
  for (const v of out.split(/[\0\n]/).map((x) => x.trim()).filter(Boolean)) {
    const m = /^([^:]+):(.*)$/.exec(v), kinds = m ? m[1].split(',').map((x) => x.trim()).filter(Boolean) : [], why = m ? m[2].trim() : '';
    const unknown = kinds.filter((k) => !Object.hasOwn(ROW_KINDS, k));
    if (!kinds.length || unknown.length) { refused.push(`Reading-cause: ${v} (${kinds.length ? `${unknown.join(', ')}: no kind eval.mjs tags` : 'name each kind'}; the kinds: ${Object.keys(ROW_KINDS).join(', ')})`); continue; }
    const unproven = kinds.filter(isUnproven);
    if (unproven.length) { refused.push(`Reading-cause: ${v} (${unproven.join(', ')} names a possibility, no cause: measure what moved the rows)`); continue; }
    if (!why || why.length < 4 || PLACEHOLDER.test(why)) { refused.push(`Reading-cause: ${v} (no why: say why it moves)`); continue; }
    for (const k of kinds) named.set(k, why);
  }
  return { named, refused };
}

/* The outside libraries (a public registered root's: projects.cjs publicRoot), held to their own rounds ledger (report
   181bb66f: 9050dad8 landed green and lost a trailing icon on material3's self leg). Round-trip's rulings, 2026-12-18: the
   self leg alone ("second leg not read at land"); the base line is the copy's newest self line per set (the panel's, no
   `set`; the held-out set's) read on the base, as eval.mjs figmaBase picks a Figma round's, and a component in its
   sameSet that the change's own line leaves out fell. A panel fall is excused by `Reading: <library>/<component>: <why>`
   (shapeExcuses, the library by its label: it is public); a held-out one is never named, so it is said as a count and
   excused only by `Reading-held-out: <library>: <n>: <why>` whose n is the count that fell. */
export const OUTSIDE_LEG = 'self';
/* Their reading is paused (the person, 2026-12-29: the old round trip is paused while the new one is built, and 5 of 12
   red lands in four days were red on this step alone): no land and no --warm reads them, each run says so once, and what
   a land before owed them stays owed. null turns it on again: each is then held to its ledger's last line, so what
   fell in the pause shows. */
export const OUTSIDE_PAUSED = '2026-12-29';
/* The outside libraries' names: the homes of every public registered root. */
const outsideNames = () => new Set(registeredRoots().filter((r) => fs.existsSync(r) && publicRoot(r)).flatMap((r) => { try { return underRoot(r, () => req('../snapshot/projects.cjs').homes()).map((h) => h.name); } catch { return []; } }));
/* One outside library's whole budget, the copy's re-derive and both its eval runs: TOOLKIT_READING_GATE_OUTSIDE_TIMEOUT_S,
   and never past what is left of the step's own ceiling (stepLeftMs): the deadline judgeOutside sets. */
export const OUTSIDE_TIMEOUT = () => Number(process.env.TOOLKIT_READING_GATE_OUTSIDE_TIMEOUT_S) || 1800;
// 2026-12-26: the time kept back from an outside leg for the round that judges it (readOutside), its page reading with it (pageUntil), at
// most a third of what is left
const ROUND_RESERVE_MS = 600000;
/* The newest line of `leg` per set in a ledger's text: { panel, 'held-out' }, each a line or absent. With `onBase`
   (commit → bool), only a line a whole, judged round wrote on the base, as eval.mjs figmaBase takes a Figma round's: a
   branch's or a trial's line, a part of the set (`partial`), one whose flips went unjudged, or one holding stale readings
   with no `at`, is never the base. A set's self line carries its accessibility line, by the same rules, as `a11y`: one
   object per set, so what keeps, cuts or reads a side again carries both. Pure but for onBase. */
export function lastBySet(text, { leg = OUTSIDE_LEG, onBase = null } = {}) {
  const last = {};
  for (const l of String(text || '').split('\n')) {
    let o; try { o = JSON.parse(l); } catch { continue; }
    if (!o || o.leg !== leg || !Array.isArray(o.sameSet)) continue;
    if (onBase && (o.partial || o.unjudged || (o.stale > 0 && !o.at) || !o.commit || !onBase(o.commit))) continue;
    last[o.set || 'panel'] = o;
  }
  if (leg === OUTSIDE_LEG) for (const [set, l] of Object.entries(lastBySet(text, { leg: 'a11y', onBase }))) if (last[set] && l.quality) last[set] = { ...last[set], a11y: { commit: l.commit, quality: l.quality, rules: l.rules, notRun: l.notRun, again: l.again, bytes: l.bytes, contracts: l.contracts, inputs: l.inputs, generator: l.generator } };
  return last;
}
/* What a change says of the held-out falls it means: each `Reading-held-out: <library>: <n>: <why>` trailer since the
   base, the newest per library (git log lists newest first). { named: Map(library → { n, why }), refused: [line] }. */
export function heldCountExcuses(repo, base) {
  const named = new Map(), refused = [];
  let out = '';
  try { out = execFileSync('git', ['-C', repo, 'log', '--format=%(trailers:key=Reading-held-out,valueonly,unfold)%x00', `${base}..HEAD`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { /* none */ }
  for (const v of out.split(/[\0\n]/).map((x) => x.trim()).filter(Boolean)) {
    const m = /^([^:\s]+):\s*(\d+):(.*)$/.exec(v), why = m ? m[3].trim() : '';
    if (!m) { refused.push(`Reading-held-out: ${v} (write <library>: <count>: <why>)`); continue; }
    if (!why || why.length < 4 || PLACEHOLDER.test(why)) { refused.push(`Reading-held-out: ${v} (no why: say why they move)`); continue; }
    if (!named.has(m[1])) named.set(m[1], { n: Number(m[2]), why });
  }
  return { named, refused };
}
/* Whether the base held a component to a rule, from what each side says its static gates ran (`{ rules: [rule], notRun:
   { component: [rule] } }`, static-gates.mjs; none where it ran none): true for a gate's rule this change ran and the base
   did not, there or at all, which says nothing of what main holds. An accessibility rule is in no `rules`: always held. Pure. */
const ranOn = (side, c, r) => ((side || {}).rules || []).includes(r) && !(((side || {}).notRun || {})[c] || []).includes(r);
const unheldRule = (base, now) => (c, r) => ((now || {}).rules || []).includes(r) && !ranOn(base, c, r);
/* The components `cs` a gate ran on at the base and not by this change, those the other way, and those either side could
   not run on for a reason of that one run (`again`, ships.mjs onLand), where the base would else hold them to it: [lost, fresh, open:
   this change's, dark: the base's, neither: run on neither side], each { rule: n }. A finding gone because its gate stopped running is no fix, and one new where the base's page broke is not
   known to be new. What is `open` is owed: the next land judges it, from this base. So is what is `dark` where that land reads the base anew;
   a base read from a ledger's line (`kept`) stays as it is until that line is read again. Pure. */
const gateMoves = (base, now, cs) => {
  const [lost, fresh, open, dark, neither] = [{}, {}, {}, {}, {}], add = (by, r) => { by[r] = (by[r] || 0) + 1; }, broke = (side, c, r) => (((side || {}).again || {})[c] || []).includes(r);
  for (const c of cs) for (const r of new Set([...((base || {}).rules || []), ...((now || {}).rules || [])])) {
    const was = ranOn(base, c, r), is = ranOn(now, c, r);
    if (was && is) continue;
    if (!is && broke(now, c, r) && ((base || {}).rules || []).includes(r)) add(open, r); else if (!was && broke(base, c, r)) add(dark, r); else if (was) add(lost, r); else if (is) add(fresh, r); else add(neither, r);
  }
  return [lost, fresh, open, dark, neither];
};
const gateLines = (at, base, now, cs, kept = false) => { const [lost, fresh, open, dark, neither] = gateMoves(base, now, cs), said = (by) => Object.entries(by).map(([r, n]) => `${r} on ${n}`).join(', ');
  return { unjudged: some(lost) || some(open) || some(dark), owed: some(open) || (!kept && some(dark)), lines: [...(some(lost) ? [`skip: ${at}: gate(s) that ran at the base and not on this change, so not judged: ${said(lost)}`] : []), ...(some(open) ? [`skip: ${at}: gate(s) a reading could not run that once (its time, or a page that broke), so not judged, and owed: ${said(open)}`] : []), ...(some(dark) ? [`skip: ${at}: gate(s) the base's reading could not run that once (its time, or a page that broke), so not judged, ${kept ? "main's, re-read owed (eval.mjs --refresh, then --diff --round)" : 'and owed'}: ${said(dark)}`] : []), ...(some(fresh) ? [`${at}: gate(s) the base did not run: nothing to hold them to: ${said(fresh)}`] : []), ...(some(neither) ? [`${at}: gate(s) run on neither side, so not judged: ${said(neither)}`] : [])] }; };
/* What an accessibility line's `quality` ({ component: { rule: count } }, eval-report.mjs qualityLines) reads worse than
   the base's: a rule the base has none of, or more of one. A component only one side read is told apart, neither better nor
   worse. `unheld(component, rule)` leaves out a rule the base never ran there (unheldRule). → { worse: { component: { rule: [was, now] } }, onlyBase: [component], onlyNow: [component] }. Pure. */
export function qualityWorse(base, now, unheld = () => false) {
  const worse = {};
  for (const [c, rules] of Object.entries(now)) {
    if (!Object.hasOwn(base, c)) continue;
    const more = Object.entries(rules).filter(([r, n]) => n > (base[c][r] || 0) && !unheld(c, r)).map(([r, n]) => [r, [base[c][r] || 0, n]]);
    if (more.length) worse[c] = Object.fromEntries(more);
  }
  return { worse, onlyBase: Object.keys(base).filter((c) => !Object.hasOwn(now, c)), onlyNow: Object.keys(now).filter((c) => !Object.hasOwn(base, c)) };
}
/* The why of a `Reading:` or `Reading-held-out:` trailer (`said`) that means every one of the accessibility `rules`, or null:
   each named exactly, `<rule>[, <rule>]: <why>`, a why of its own after it. One written for a row that moved names no
   rule and excuses no finding. Several trailers' whys come one to a line, which no trailer's value holds (shapeExcuses). */
const RULES_WHY = /^([^\s,]+(?:,\s*[^\s,]+)*):\s+(\S.*)$/;
function rulesMeant(said, rules) {
  const why = new Map();
  for (const part of String(said || '').split('\n')) {
    const m = RULES_WHY.exec(part.trim());
    if (m && m[2].length >= 4 && !PLACEHOLDER.test(m[2])) for (const r of m[1].split(',')) if (!why.has(r.trim())) why.set(r.trim(), m[2]);
  }
  return rules.length && rules.every((r) => why.has(r)) ? [...new Set(rules.map((r) => why.get(r)))].join('; ') : null;
}
/* The why of such a trailer that means a reading that moved, or null: each trailer's that is not written as one naming
   accessibility rules (rulesMeant), its why said or not, which says nothing of a row. Its mirror: each why excuses one
   kind, and one that opens as a rule list and is not whole excuses neither. */
const rowMeant = (said) => String(said || '').split('\n').map((x) => x.trim()).filter((x) => x && !/^[^\s,]+(?:,\s*[^\s,]+)*\s*(?::|$)/.test(x)).join('; ') || null;
const RULES_ALONE = 'names accessibility rules alone (<rule>[, …]: <why>), which excuses no reading that moved: write a why that is of the reading, in words, with no "<word>: " before it';
const rulesOf = (worse, cs) => [...new Set(cs.flatMap((c) => Object.keys(worse[c])))].sort();
/* A private project's sizes, this change beside its base (static-gates.mjs sizeLines): the components it was tuned on by
   name, then the held-out ones with none. Where this change read no size at all, that is said. Pure; no part of what fails. */
export function privateSizes(name, base, now, held = []) {
  if (!now) return [`${name}: self: size: no size was read on this change, so none is shown`];
  const out = new Set(held), cut = (o, on) => o && Object.fromEntries(Object.entries(o).filter(([c]) => out.has(c) === on)), side = (x, on) => x && { ...x, bytes: cut(x.bytes, on) }; // (the contracts whole: one of the other set may be the cause)
  return [false, ...(held.length ? [true] : [])].flatMap((on) => sizeLines(`${name}: self${on ? ': held-out' : ''}`, side(base, on), side(now, on), { named: !on }));
}
/* A private project's accessibility on its self leg, held to its base's by component and rule (qualityWorse), as an
   outside library's is: the counts say nothing of it. `base`, `now`: { component: { rule: n } }, none where that side judged
   none. A base that judged none holds this change to nothing, said. `counted`: the components this change's self leg
   counted; one it did not is the counts' own to judge (a fall, a gap, stale), never said twice; one it did and neither side judged is said. `excusedFor(component)`:
   its Reading trailer's why, which excuses it only where it names each rule worse (rulesMeant). A held-out one is counted,
   never named, and excused where the project's Reading-held-out trailer (`heldExcuse`, { n, why }) states that count and
   names the rules. { failed, unjudged, owed: whether a gate could not run that once, lines }. Pure. Tested by test-reading-gate.mjs. */
export function judgeQuality(name, base, now, { counted, held = [], excusedFor = () => undefined, heldExcuse, gates = {} } = {}) {
  const lines = [], hs = new Set(held);
  const saidOf = (cs) => [...cs.filter((c) => !hs.has(c)), ...(cs.some((c) => hs.has(c)) ? [`${cs.filter((c) => hs.has(c)).length} held-out`] : [])].join(', ');
  // (counted on this change and judged on neither side, as a reading with no accessibility part: said, never a pass)
  const neither = [...(counted || [])].filter((c) => !Object.hasOwn(base || {}, c) && !Object.hasOwn(now || {}, c)).sort();
  if (neither.length) lines.push(`${name}: self: ${neither.length} component(s) not judged on accessibility on either side: ${saidOf(neither)}`);
  if (!some(base)) { if (some(now)) lines.push(`${name}: self: accessibility judged on this change alone, the base judged none: nothing to hold it to`); return { failed: false, unjudged: 0, owed: false, lines }; }
  const { worse, onlyBase, onlyNow } = qualityWorse(base, now || {}, unheldRule(gates.base, gates.now)), moved = gateLines(`${name}: self`, gates.base, gates.now, Object.keys(now || {}).filter((c) => Object.hasOwn(base, c))), lost = onlyBase.filter((c) => !counted || counted.has(c));
  lines.push(...moved.lines);
  if (lost.length) lines.push(`skip: ${name}: self: ${lost.length} component(s) judged on accessibility at the base and not judged on accessibility by this change: ${saidOf(lost)}`);
  if (onlyNow.length) lines.push(`${name}: self: ${onlyNow.length} component(s) judged on accessibility by this change alone: nothing to hold them to: ${saidOf(onlyNow)}`);
  const all = Object.keys(worse), named = all.filter((c) => !hs.has(c)), hidden = all.length - named.length, meant = (c) => rulesMeant(excusedFor(c), Object.keys(worse[c])), unsaid = named.filter((c) => !meant(c));
  for (const c of named) lines.push(`${name}: self ${c}: worse on accessibility (${Object.entries(worse[c]).map(([r, [a, b]]) => `${r} ${a} → ${b}`).join(', ')})${meant(c) ? `, as the change says: ${meant(c)}` : excusedFor(c) ? ', which its Reading trailer does not name' : ''}`);
  for (const c of unsaid) lines.push(`  the trailer, where it is meant: Reading: ${name}/${c}: ${Object.keys(worse[c]).join(', ')}: <why>`);
  const rules = rulesOf(worse, all.filter((c) => hs.has(c))), hiddenMeant = hidden > 0 && heldExcuse?.n === hidden ? rulesMeant(heldExcuse.why, rules) : null;
  if (hidden) lines.push(`${name}: self: ${hidden} held-out component(s) worse on accessibility${hiddenMeant ? `, as the change says: ${hiddenMeant}` : `; the trailer, where it is meant: Reading-held-out: ${name}: ${hidden}: ${rules.join(', ')}: <why>`}`);
  const both = Object.keys(base).length - onlyBase.length;
  if (!all.length && both) lines.push(`${name}: self: no component worse on accessibility than at the base (${both} held to it)`);
  return { failed: unsaid.length > 0 || (hidden > 0 && !hiddenMeant), unjudged: lost.length + (moved.unjudged ? 1 : 0), owed: moved.owed, lines };
}
/* A set's accessibility, held to its base line's and, where the base was read again (`again`), to the higher of the two
   counts, so a finding main already holds is main's. A component the change's side could not read is left out (`broke`),
   as a stale one is from its line. A component read on the change's side and judged on neither is said, never a pass.
   → { worse: { component: "rule was → now, …" }, rules: { component: { rule: [was, now] } }, told: whether the base read again
   ran a rule that component is worse on, lines, skipped, owed }. Pure. */
function qualityFalls(name, set, was, now, again) {
  const out = { worse: {}, rules: {}, told: () => false, lines: [], skipped: false, owed: false }, base = was.a11y?.quality, mine = now.a11y?.quality;
  const names = (cs) => (set === 'panel' ? `: ${cs.join(', ')}` : '');
  if (!base && !mine) { out.lines.push(`outside: ${name}: ${set}: not judged on accessibility: no accessibility line on the base nor on the copy`); return out; }
  // (each large change of size with its cause: said, and no part of what fails or skips)
  if (mine) out.lines.push(...sizeLines(`outside: ${name}: ${set}`, was.a11y, now.a11y, { named: set === 'panel' }));
  if (!base) { out.lines.push(`outside: ${name}: ${set}: an accessibility line on the change's side alone, none on the base: nothing to hold it to`); return out; }
  if (!mine) { out.skipped = true; out.lines.push(`skip: outside: ${name}: its ${set} set's accessibility line was not written on the copy: not judged`); return out; }
  const read = Object.fromEntries(Object.entries(mine).filter(([c]) => !(now.broke || []).includes(c))), first = qualityWorse(base, read, unheldRule(was.a11y, now.a11y)), more = again?.a11y?.quality;
  const since = String(was.a11y.commit || '').slice(0, 9) || 'no commit';
  const both = (c) => !!more && Object.hasOwn(more, c);
  if (again && !more && Object.keys(first.worse).length) out.lines.push(`outside: ${name}: ${set}: no accessibility line on the base read again: held to the ledger's, ${since}, alone`);
  const high = (c) => (both(c) ? Object.fromEntries([...new Set([...Object.keys(base[c]), ...Object.keys(more[c])])].map((r) => [r, Math.max(base[c][r] || 0, more[c][r] || 0)])) : base[c]);
  const { worse } = qualityWorse(Object.fromEntries(Object.keys(base).map((c) => [c, high(c)])), read, unheldRule(was.a11y, now.a11y));
  const moved = gateLines(`outside: ${name}: ${set}`, was.a11y, now.a11y, Object.keys(read).filter((c) => Object.hasOwn(base, c)), true);
  out.lines.push(...moved.lines); if (moved.unjudged) out.skipped = true; out.owed = moved.owed;
  const mains = Object.keys(first.worse).filter((c) => !worse[c]);
  if (mains.length) out.lines.push(`outside: ${name}: ${mains.length} ${set} component(s) already worse on main on accessibility since ${since}: main's, re-read owed (eval.mjs --refresh, then --diff --round)${names(mains)}`);
  if (first.onlyBase.length) { out.skipped = true; out.lines.push(`skip: outside: ${name}: ${first.onlyBase.length} ${set} component(s) read for accessibility at ${since} and not on the copy: not judged${names(first.onlyBase)}`); }
  if (first.onlyNow.length) out.lines.push(`outside: ${name}: ${first.onlyNow.length} ${set} component(s) read for accessibility on the copy and not at ${since}: nothing to hold them to${names(first.onlyNow)}`);
  const neither = [...new Set([...(now.sameSet || []), ...Object.keys(now.read || {})])].filter((c) => !Object.hasOwn(base, c) && !Object.hasOwn(mine, c)).sort(), compared = Object.keys(read).filter((c) => Object.hasOwn(base, c)).length;
  if (neither.length) out.lines.push(`outside: ${name}: ${neither.length} ${set} component(s) not judged on accessibility on either side${names(neither)}`);
  out.rules = worse;
  // (a rule the base read again did not run is not told by it, whatever else it ran)
  out.told = (c) => both(c) && Object.keys(worse[c] || {}).some((r) => !unheldRule(again.a11y, now.a11y)(c, r));
  for (const [c, rules] of Object.entries(worse)) out.worse[c] = Object.entries(rules).map(([r, [a, b]]) => `${r} ${a} → ${b}`).join(', ');
  if (!Object.keys(worse).length && compared) out.lines.push(`outside: ${name}: ${set}: no component worse on accessibility than at ${since} (${compared} held to it)`);
  out.at = `the ledger's last accessibility line on the base, ${since}${more ? ', and the base read again' : ''}`;
  return out;
}
/* One outside library judged: its base lines (`last`, lastBySet) against the change's (`now`), the panel's falls
   named and the held-out set's counted. `excused`: Map(`<library>/<component>` → why); `heldExcused`: Map(library →
   { n, why }). A component worse on accessibility (qualityFalls) is refused as a fall is, one in the count for both, and
   excused only by a trailer that names each rule worse (rulesMeant). `onBase`: the lines the base's own eval.mjs wrote reading the same copy (judgeLibrary reads it only where
   the change fell against the ledger): a component the ledger's line holds the same and the base's own reading does not
   already moved on main, whatever moved it (a reader commit since that line, the library's data retaken), said as
   main's and never the change's; one the base could not read (its line's `broke`) tells nothing, a timeout there as
   likely as a break: said, and held to the ledger's line, never excused; the change is held to what is the same in both (report 71729e4e: carbon's four falls
   halved two batches, the move main's own). `onBase` is taken only as baseUsable passes it. { lines, failed, skipped, owed: whether a gate could not run on the change's side that once,
   open: the falls no trailer excuses, said, broken: whether one of them could not be read at all, or was left by a leg that stopped itself,
   whole: whether a fall there is told, not left open by a leg cut for its time,
   falls: how many fell, excused or not, so a held-out trailer's count is held to the count that fell against the base
   read again, never the ledger's }. Pure. */
export function outsideFalls(name, last, now, excused = new Map(), heldExcused = new Map(), onBase = null) {
  const lines = [];
  let failed = false, skipped = false, owed = false, falls = 0, broken = false, whole = false;
  const open = [];
  for (const set of ['panel', 'held-out']) {
    if (!last[set]) { if (now[set]?.late) skipped = true; if (now[set]) lines.push(`outside: ${name}: ${set}: not judged: ${now[set].sameSet?.length || 0} the same on the copy, no ${OUTSIDE_LEG} line on the base: nothing to hold it to`); continue; }
    if (!now[set]) { lines.push(`skip: outside: ${name}: its ${set} set's ${OUTSIDE_LEG} line was not written on the copy: not judged`); skipped = true; continue; }
    const since = String(last[set].commit || '').slice(0, 9) || 'no commit';
    const b = onBase && onBase[set] ? new Set([...onBase[set].sameSet, ...(onBase[set].broke || [])]) : null, ref = b ? last[set].sameSet.filter((c) => b.has(c)) : last[set].sameSet;
    if (b) { const mains = last[set].sameSet.filter((c) => !b.has(c)); if (mains.length) lines.push(`outside: ${name}: ${mains.length} ${set} component(s) already moved on main since ${since}: main's, re-read owed (eval.mjs --refresh, then --diff --round)${set === 'panel' ? `: ${mains.join(', ')}` : ''}`); }
    const dark = b ? last[set].sameSet.filter((c) => (onBase[set].broke || []).includes(c)) : [];
    if (dark.length) lines.push(`outside: ${name}: ${dark.length} ${set} component(s) not read on the base${set === 'panel' ? `: ${dark.join(', ')}` : ''}`);
    // (a reading stopped for its time, `cut`: a component it did not get to, its reading an older one's or none, is
    // neither the same nor fallen; said, a skip, the panel's named; one it tried and could not read, `broke`, fell)
    const has = new Set(now[set].sameSet), old = new Set(now[set].staleSet || []), unread = now[set].cut ? ref.filter((c) => !(now[set].broke || []).includes(c) && (old.has(c) || !Object.hasOwn(now[set].read || {}, c))) : [];
    // (a leg that stopped itself, `stopped`, is broken: what it left unread is refused, never a skip)
    if (unread.length && now[set].stopped) { failed = broken = skipped = true; lines.push(`outside: ${name}: ${unread.length} ${set} component(s) not read in its ${now[set].cut}: refused, not judged${set === 'panel' ? `: ${unread.join(', ')}` : ''}`); }
    else if (unread.length) { skipped = true; lines.push(`skip: outside: ${name}: ${unread.length} ${set} component(s) not read in its ${now[set].cut}: not judged${set === 'panel' ? `: ${unread.join(', ')}` : ''}`); }
    const fell = ref.filter((c) => (!has.has(c) || (now[set].broke || []).includes(c)) && !unread.includes(c));
    const q = qualityFalls(name, set, last[set], now[set], onBase && onBase[set]), worse = Object.keys(q.worse), lost = [...new Set([...fell, ...worse])];
    lines.push(...q.lines); if (q.skipped) skipped = true; if (q.owed) owed = true;
    falls += lost.length;
    // (a fall no trailer excuses: said for judgeFalls, the panel's named; `broken` where one could not be read at all, `whole` where
    // the set it fell in was read whole, by a leg that stopped itself, or where the base read one of them)
    const unsaid = (cs, said, told = (c) => b && !dark.includes(c)) => { failed = true; if (!now[set].cut || now[set].stopped || cs.some(told)) whole = true; open.push(said); if (cs.some((c) => (now[set].broke || []).includes(c))) broken = true; };
    const at = b ? `the ledger's last ${OUTSIDE_LEG} line on the base, ${since}, and on the base read again${dark.length ? ' where it could be read' : ''}` : `the ledger's last ${OUTSIDE_LEG} line on the base, ${since}`;
    if (set === 'panel') {
      const row = (c) => rowMeant(excused.get(`${name}/${c}`)), bare = fell.filter((c) => !row(c));
      for (const c of fell.filter(row)) lines.push(`outside: ${name}/${c}: no longer the same, as the change says: ${row(c)}`);
      for (const c of bare) if (excused.has(`${name}/${c}`)) lines.push(`  the Reading trailer of ${name}/${c} ${RULES_ALONE}`);
      if (bare.length) { unsaid(bare, bare.join(', ')); lines.push(`outside: ${name}: ${bare.length} panel component(s) the same at ${at}, no longer the same: ${bare.join(', ')}`); }
      const said = (c) => `${c} (${q.worse[c]})`, meant = (c) => rulesMeant(excused.get(`${name}/${c}`), Object.keys(q.rules[c])), open = worse.filter((c) => !meant(c));
      for (const c of worse.filter(meant)) lines.push(`outside: ${name}/${c}: worse on accessibility (${q.worse[c]}), as the change says: ${meant(c)}`);
      if (open.length) { unsaid(open, `worse on accessibility: ${open.map(said).join(', ')}`, q.told); lines.push(`outside: ${name}: ${open.length} panel component(s) worse on accessibility than ${q.at}: ${open.map(said).join(', ')}`); for (const c of open) lines.push(`  the trailer, where it is meant: Reading: ${name}/${c}: ${Object.keys(q.rules[c]).join(', ')}: <why>`); }
    } else if (lost.length) {
      const e = heldExcused.get(name), rules = rulesOf(q.rules, worse), named = !!e && !!(worse.length ? rulesMeant(e.why, rules) : rowMeant(e.why));
      // (one trailer counts them all: where some are worse it names their rules, and its count holds those that moved too)
      // (of a reading cut short, the count that fell is at least this and at most this and those not read)
      const what = !worse.length ? 'no longer the same' : fell.length ? 'no longer the same or worse on accessibility' : 'worse on accessibility';
      if (e && named && e.n >= lost.length && e.n <= lost.length + unread.length) lines.push(`outside: ${name}: ${lost.length} held-out component(s) ${what}, as the change says${e.n === lost.length ? '' : ` (its trailer says ${e.n}, the rest not read)`}: ${e.why}`);
      else {
        const says = e ? ` (its Reading-held-out trailer says ${e.n}${worse.length ? `, ${lost.length} fell or are worse` : ''})` : '';
        if (fell.length) { unsaid(fell, `${fell.length} held-out`); lines.push(`outside: ${name}: ${fell.length} held-out component(s) the same at ${at}, no longer the same${says}`); if (e && !worse.length && !named) lines.push(`  the Reading-held-out trailer of ${name} ${RULES_ALONE}`); }
        if (worse.length) { unsaid(worse, `${worse.length} held-out worse on accessibility`, q.told); lines.push(`outside: ${name}: ${worse.length} held-out component(s) worse on accessibility than ${q.at}${says}`, `  the trailer, where it is meant: Reading-held-out: ${name}: ${lost.length}: ${rules.join(', ')}: <why>`); }
      }
    }
    // (a set with a component not judged for a fault holds its share of what was read alone, so it is held to no bar)
    const kept = set === 'held-out' ? set : 'known', under = now[set].lost ? { lines: [] } : shareBar(`outside: ${name}`, kept, OUTSIDE_LEG, now[set], [last[set], onBase && onBase[set]]);
    lines.push(...under.lines);
    if (under.owed) skipped = true;
    if (under.failed) { failed = whole = true; open.push(`its ${kept} share, under the bar`); }
    if (!fell.length) lines.push(`outside: ${name}: ${set}: ${ref.length - unread.length} the same, as at ${at}`);
  }
  return { lines, failed, skipped, owed, falls, open, broken, whole };
}
/* Why a base reading's lines (`b`, the base's own eval.mjs on a copy) cannot excuse a fall against the ledger's lines
   (`last`), or null: each set the ledger holds must have a line that is whole and judged, as lastBySet takes a base line
   (no `partial`, no `unjudged`, no stale readings without `at`), holding something the same where the ledger's did and
   reading no fewer components than it (`of`). A base reading that is not such stays out: an empty or short line would
   excuse every head fall (review of 905f4b0ca). Pure. */
export function baseUsable(last, b) {
  for (const set of ['panel', 'held-out']) {
    const l = last[set], o = b && b[set];
    if (!l) continue;
    if (!o) return `its ${set} set's line was not written`;
    if (o.partial) return `its ${set} line is a part of the set`;
    if (o.unjudged) return `its ${set} line's flips went unjudged`;
    if (o.stale > 0 && !o.at) return `its ${set} line holds ${o.stale} stale reading(s)`;
    if (!o.sameSet.length && l.sameSet.length) return `its ${set} line holds nothing the same`;
    if (Number.isFinite(l.of) && !(o.of >= l.of)) return `its ${set} line reads ${Number.isFinite(o.of) ? o.of : 'no'} component(s), the ledger's ${l.of}`;
  }
  return null;
}
/* One outside library's falls judged: against the ledger's lines (outsideFalls), and where any fell, excused or not,
   against the base read again too (`readBase`: async () => { now } | { error }), so main's own move is never the change's
   and a trailer's count is held to what fell against both. A base reading that fails or that baseUsable refuses leaves
   the change held to the ledger's lines alone, said with why. A run where nothing fell or was refused reads no base. */
export async function judgeFalls(name, last, now, { excused = new Map(), heldExcused = new Map(), readBase = null } = {}) {
  const r = outsideFalls(name, last, now, excused, heldExcused);
  if (!(r.falls || r.failed) || !readBase) return r;
  let b;
  try { b = await readBase(); } catch (e) { b = { error: sentence(e.message) }; }
  const why = b.error || baseUsable(last, b.now);
  // (a reading cut short leaves the base little time: what fell cannot be told from main's own move, so it is a skip, never a
  // red the change may not own; the skip line says what fell, the one line bin/check prints of a skip. One that could not be
  // read at all stays red, said as held to the ledger alone;
  // so does a fall in a set read whole beside one that was not)
  const untold = (f, no) => ({ ...f, failed: false, skipped: true, slow: b.slow, lines: [`skip: outside: ${name}: not read whole, and not on the base (${no}): not told from main's own moves, no longer the same: ${f.open.join(', ')}`, ...f.lines] });
  if (why && r.failed && !r.broken && !r.whole) return untold(r, why);
  if (why) return { ...r, lines: [`outside: ${name}: not read on the base too (${why}): held to the ledger's line alone`, ...r.lines] };
  const f = outsideFalls(name, last, now, excused, heldExcused, b.now);
  return f.failed && !f.broken && !f.whole ? untold(f, 'it could not read them') : f;
}
/* Every outside library with a ledger, copied as the land judges it, re-derived as the private copies are, and read under
   this change's eval.mjs, all at once (round-trip's ruling, 2026-12-18: the land's wall time is the slowest library's,
   beside the private readings, never after them); its base lines are the copy's own ledger's, so the live checkout's
   state never enters. Each line masked (maskHeld), a failure of any step a skip; lines said library by library.
   `takes`: whether a library, by its name, is this pass's. { lines, failed, skipped (count), judged, words: each
   library read (`read`) or out of time (`slow`) } */
/* The base's tools, standards and knowledge (where the base has it) taken out of `repo` at `base` into `to` → the tools
   folder. Git's own parallel checkout writes them: at times a file made waits 5 ms on the disk with no work done, and 1400
   one after another were then 5 to 8 s of a run that read a base (2026-12-28). A reader reads the knowledge pages (knowledge/ui/components): without them an outside
   library's base read broke on ENOENT and fell back to its ledger line, a fall already on the base refused as the
   change's (2026-12-21). Tested by test-reading-gate.mjs. */
export function takeBase(repo, base, to) {
  const has = (d) => { try { execFileSync('git', ['-C', repo, 'cat-file', '-e', `${base}:${d}`], { stdio: 'ignore' }); return true; } catch { return false; } };
  // (an index of its own beside the copy, never the repo's)
  const git = (...a) => execFileSync('git', ['-C', repo, ...a], { stdio: 'ignore', env: { ...process.env, GIT_INDEX_FILE: `${path.resolve(to)}.index` } }); // not-shared: into `to`, the caller's temp folder
  for (const d of ['tools', 'standards', ...['knowledge'].filter(has)]) git('read-tree', `--prefix=${d}/`, `${base}:${d}`);
  git('-c', 'checkout.workers=16', '-c', 'checkout.thresholdForParallelism=1', 'checkout-index', '--all', `--prefix=${path.resolve(to)}/`);
  // (TypeScript is installed there, in no commit: with none the base's types would never be checked, and nothing held to them)
  const packages = path.join(repo, 'tools', 'tokens', 'node_modules'), at = path.join(to, 'tools', 'tokens');
  if (fs.existsSync(packages) && fs.existsSync(at)) fs.symlinkSync(fs.realpathSync(packages), path.join(at, 'node_modules')); // not-shared: the caller's temp folder
  return path.join(to, 'tools');
}
/* The data files a reading can open by path, which no import names: under every tool folder `code` runs from and the
   standards, all but code and prose, whose name, or a folder's of theirs under the tool's, that code says; and the facts of
   every component page of the knowledge base (pagesAt). Found by folder and by name, never listed by hand: a listed set
   missed the pages, then aria-roles.json (2026-12-21). One no code names moved the key all the
   same, though no reading opens it: a suite's recorded time threw three whole readings away (2026-12-25, report da90e666). What a
   name does not tell, one put together in the code say, the reading itself does (unkeyed). `code`: one side's, path → blob id, at `rev`
   or in the working tree with none given. → path → blob id (a page's, its facts' key). Throws where git cannot say.
   Tested by test-reading-gate.mjs. */
const NOT_DATA = /\.(mjs|cjs|js|md|sh)$/;
export function dataKeys(repo, rev, code) {
  const dirs = [...new Set(Object.keys(code).map((f) => /^tools\/[^/]+(?=\/)/.exec(f)?.[0]).filter(Boolean)), 'standards'];
  const files = Object.entries(code).filter(([f]) => /\.[cm]?js$/.test(f));
  const says = (rev ? blobTexts(repo, files).map(([, t]) => t) : files.map(([f]) => fs.readFileSync(path.join(repo, f), 'utf8'))).join('\n');
  // (each name is looked for once: the code is megabytes, and one folder's name is asked by every file in it)
  const found = new Map(), said = (n) => { if (!found.has(n)) found.set(n, says.includes(n)); return found.get(n); };
  const named = (f) => [path.posix.basename(f), ...path.posix.dirname(f).split('/').slice(f.startsWith('tools/') ? 2 : 1)].some(said);
  return { ...idsAt(repo, rev, dirs, (f) => !NOT_DATA.test(f) && named(f)), ...pagesAt(repo, rev) };
}
/* What keeps each side's reading: its code (GATE's closure) and its data files (dataKeys), each side by its own alone, so
   what a change is keyed by is what the base is once it landed. A side whose code or data cannot be read is null: read in
   full, never kept. */
export function sideCodes(repo, base, codeOf = { head: () => codeKey(repo, codeFiles(HERE, GATE)), base: () => closureAt(repo, base, GATE) }) {
  const side = (rev, of) => { try { const code = of(); return code ? { ...code, ...dataKeys(repo, rev, code) } : null; } catch { return null; } };
  return { head: side(null, codeOf.head), base: side(base, codeOf.base) };
}
/* What of the toolkit a reading opened (`opened`, opened-files.cjs's lines) that its key (`code`) leaves out. Kept, that
   reading would be handed to a land after such a file moved, so it is not (judgeLibrary). A folder it listed is one:
   a file new in it may move no key. The component pages' own is none, nor is a page: every page's facts are in the key
   (pagesAt), and each reading lists them. `.git` is none. null where
   the record is not whole: it never said it ran, or was removed. */
export function unkeyed(opened, code) {
  if (!opened || !opened.includes('started')) return null;
  return opened.filter((o) => o !== 'started' && !/^\.git(?:$|\/)/.test(o) && !(o in code) && o !== `${PAGES}/` && !(path.posix.dirname(o) === PAGES && o.endsWith('.md'))).sort();
}
export async function judgeOutside({ repo = TOOLKIT, base, work, excusedOf = () => new Map(), heldExcused = new Map(), baseTools = null, takes = () => true, older = null, paused = OUTSIDE_PAUSED } = {}) {
  if (paused) return { lines: older ? [] : [`outside: the public libraries are not read since ${paused}: paused (OUTSIDE_PAUSED in reading-gate.mjs turns it on again)`], failed: false, skipped: 0, judged: 0, words: [] };
  const { head: headCode, base: baseCode } = sideCodes(repo, base);
  const headStill = () => sameKey(sideCodes(repo, base).head, headCode);
  const projects = req('../snapshot/projects.cjs');
  const onBaseOf = new Map(), onBase = (c) => (onBaseOf.has(c) ? onBaseOf.get(c) : onBaseOf.set(c, spawnSync('git', ['-C', repo, 'merge-base', '--is-ancestor', c, base], { stdio: 'ignore' }).status === 0).get(c));
  const lines = [`outside: the ${OUTSIDE_LEG} leg alone (second leg not read at land), every library at once`];
  const jobs = [], until = Date.now() + Math.min(OUTSIDE_TIMEOUT() * 1000, stepLeftMs());
  for (const root of registeredRoots().filter((r) => fs.existsSync(r) && publicRoot(r))) {
    let homes;
    try { homes = underRoot(root, () => projects.homes()).filter((h) => takes(h.name) && fs.existsSync(roundsFile(h.home))); } catch (e) { jobs.push(Promise.resolve({ lines: [`skip: outside: ${path.basename(root)}: its libraries could not be listed (${sentence(e.message)})`], skipped: 1 })); continue; }
    for (const h of homes) jobs.push(judgeLibrary({ root, h, base, work, onBase, excusedOf, heldExcused, until, baseTools, headCode, headStill, baseCode, older }));
  }
  let failed = false, skipped = 0, judged = 0;
  const words = [];
  for (const r of await Promise.all(jobs)) { if (r.library && (r.slow || r.read)) words.push({ library: r.library, slow: !!r.slow }); lines.push(...r.lines); if (r.failed) failed = true; skipped += r.skipped || 0; judged += r.judged || 0; }
  return { lines, failed, skipped, judged, words };
}
/* A cut reading's lines, each set's: `cut` (its budget, `late`, or that it stopped itself, `stopped`) and `broke` on it, and a set the round wrote no line for one that
   holds nothing read, so a component that broke is still said and red, the rest not judged (outsideFalls). Pure. */
export const cutLines = (now, cut, broke, { stopped = false, late = false } = {}) => Object.fromEntries(['panel', 'held-out'].map((set) => [set, { sameSet: [], ...now[set], cut, broke, ...(stopped && { stopped }), ...(late && { late }) }]));
/* A base's own reading taken only with a minute of the step's ceiling (`until`) left; a kept one never asks (readKept). */
export const inTime = (until, read) => async () => (until - Date.now() < 60000 ? { error: 'too little of the step\'s ceiling is left', slow: true } : read());
/* Waits for `p`, `ms` at the most. */
export const waited = (p, ms) => { let t; return Promise.race([p, new Promise((r) => { t = setTimeout(r, Math.max(0, ms)); })]).finally(() => clearTimeout(t)); };
/* One copy of an outside library read by `evalFile` (this change's, or the base's): its new self lines per set
   ({ now }), or { error } to say, `slow` where its time ran out. `whole`: the base's reading, never cut: one that died, was stopped or stopped itself
   is an error, since a component missing from its line would excuse the change's fall. A component it says it could not
   read is `broke` on its lines, held to the ledger, and the rest is judged against it (report ef3d2f06). `lost`: those of
   them lost to a coded fault, each with why; `again`: the kind of fault to read once more for (readAgain), a code or
   'broke' or 'killed' where a step died with none. `opened`: the toolkit's files it opened (opened-files.cjs), what
   unkeyed holds its key to, or null. */
export async function readOutside(evalFile, root, label, ledger, { left, budget, whole = false }) {
  const text = fs.readFileSync(ledger, 'utf8'), log = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'reading-opened-')), 'opened');
  fs.writeFileSync(log, '');
  const env = { ...process.env, TOOLKIT_PROJECTS_ROOT: root, TOOLKIT_LOCK_DIR: lockDir(), // not-shared: the working tree's lock and read cache
    TOOLKIT_OPENED: log, TOOLKIT_OPENED_UNDER: path.resolve(path.dirname(evalFile), '..', '..'), NODE_OPTIONS: `${process.env.NODE_OPTIONS || ''} --require ${JSON.stringify(path.join(HERE, 'opened-files.cjs'))}`.trim() };
  try { return { ...await readOutsideAs(env, text, evalFile, label, ledger, { left, budget, whole }), opened: fs.existsSync(log) ? [...new Set(fs.readFileSync(log, 'utf8').split('\n').filter(Boolean))] : null }; } finally { fs.rmSync(path.dirname(log), { recursive: true, force: true }); }
}
async function readOutsideAs(env, text, evalFile, label, ledger, { left, budget, whole }) {
  // (`read`: every step exited 0, every component read; only such a reading is kept, keepOutside)
  // (the leg stopped for its time: the round is still taken, in the time kept for it, over what was read, eval noting each
  // reading as it is taken; its lines are `cut`, so outsideFalls judges the components read and says the rest. The base's
  // reading is whole or none. Report 08cc3b82: 29 minutes' reading thrown away for one component)
  let read = true, cut = false, broke = [], lost = {}, stopped = false, again = null, slow = false;
  const leg = [`--${OUTSIDE_LEG}`, '--panel', '--held-out', '--jobs', String(JOBS())];
  for (const args of [leg, ['--panel', '--held-out', '--diff', '--round']]) {
    const r = await run([evalFile, '--project', label, ...args], { env: { ...env, TOOLKIT_PAGE_UNTIL: String(pageUntil(left())) }, timeout: args === leg && !whole ? Math.max(1, left() - Math.min(ROUND_RESERVE_MS, left() / 3)) : left() });
    slow ||= r.over;
    if (args === leg) { const said = r.over ? r.before : r.stdout; const n = notReadIn(said); lost = n.lost; broke = [...n.broke, ...Object.keys(lost)]; again = unopened(Object.values(lost)[0]); stopped = stoppedItself(said); if (stopped) cut = 'reading, which stopped itself after three failures in a row'; }
    if (r.over && args === leg && !whole) { read = false; cut ||= budget; continue; }
    // (why a step died: one stopped or killed says it by its name, since the last line it printed is not the reason)
    const step = args === leg ? 'its leg' : 'its round', why = r.over ? `${step} was stopped at its ${budget}` : r.status == null ? `${step} was killed${r.stderr.trim() ? `: ${sentence(r.stderr)}` : ''}` : sentence(r.stderr || r.stdout);
    // (the leg or its round dying, however the leg ended: what broke on the leg is said, never dropped with it)
    if (!whole && broke.length && (r.over || r.status == null || r.status >= 2)) { read = false; cut = `${cut || 'reading'}, which broke: ${why}`; break; }
    if (r.over) return { error: `its reading took over its ${budget} (its own ${OUTSIDE_TIMEOUT()} s, or what the step's ceiling left) and was stopped`, slow };
    if (r.status == null || r.status >= 2) return { error: `eval ${args.join(' ')} broke: ${why}`, again: faultIn(r) || 'broke', slow };
    if (whole && r.status !== 0 && !(args === leg && broke.length && !stopped)) return { error: `eval ${args.join(' ')} exited ${r.status}: ${sentence(r.stderr || r.stdout)}`, again };
    if (r.status !== 0) read = false;
  }
  const now = lastBySet(fs.readFileSync(ledger, 'utf8').slice(text.length));
  if (whole) return { now: Object.fromEntries(Object.entries(now).map(([set, l]) => [set, { ...l, broke }])), whole: read, lost: { [OUTSIDE_LEG]: lost }, again };
  // (a round that lived and wrote a set no line, nothing in it read: what broke is said there too, never a bare skip)
  const said = cut || !broke.length ? null : cutLines({}, 'reading, which broke', broke);
  return { now: cut ? cutLines(now, cut, broke, { stopped, late: slow && !stopped }) : { ...said, ...now }, whole: read, stopped, broke, lost: { [OUTSIDE_LEG]: lost }, again, slow };
}
/* An outside library's reading, taken once more where a fault to read again for ended it or lost it a component, if the
   step has the time (`before`: the first, notOwn); the first stands where there was none for a second. */
export const readAgain = async (until, read) => { const r = await read(); if (!r.again) return r; const twice = await inTime(until, read)(); return twice.now || twice.again ? { ...twice, ...(!twice.now && { slow: r.slow || twice.slow }), before: r } : { ...r, slow: r.slow || twice.slow }; };
/* What this change's reading of an outside library lost, or, where it died, every one of `components`, held to the base's
   reading of the same run (`b`): [component, why, because], those not judged (`gone`, because: notOwn) and those this
   change's own (`mine`). Pure. */
export function lostSides(head, b, components = []) {
  const tries = (side) => (side && !side.kept ? [side.before, side].filter(Boolean) : []);
  const lost = (head.error ? components.map((c) => [c, head.error]) : Object.values(head.lost || {}).flatMap(Object.entries)).map(([c, why]) => [c, why, notOwn(tries(head), tries(b), OUTSIDE_LEG, c)]);
  return { gone: lost.filter(([, , because]) => because), mine: lost.filter(([, , because]) => !because) };
}
/* One outside library: copied, re-derived, read, its new self lines held to its base lines (judgeOutside); where they
   fell, a second copy, as stored, read by the base's own eval.mjs (`baseTools`), so a fall already on main is main's
   (outsideFalls `onBase`). */
async function judgeLibrary({ root, h, base, work, onBase, excusedOf, heldExcused, until, baseTools, headCode, headStill, baseCode, older = null }) {
  const T = req('../shared/trial.cjs'), evalFile = path.join(HERE, 'eval.mjs');
  // (the copies are made one after another, synchronously: yield first, so the private readings start before them)
  await null;
  const t = Date.now(), into = path.join(work, 'outside', sha(`${root}\0${h.name}`).slice(0, 12)), lines = [], out = { library: h.name, lines, failed: false, skipped: 0, judged: 0 };
  // (every line masked by the held-out set, the live one's and the copy's, which may be the default branch's tip: one
  // that cannot be read is a skip, said with no name)
  let held;
  try { held = underRoot(root, () => readHeldOut(h.home)) || []; } catch { lines.push(`skip: outside: ${h.name}: its held-out set cannot be read: not judged`); out.skipped = 1; return out; }
  const say = (l) => lines.push(maskHeld(l, held));
  const skip = (why, slow = false) => { say(`skip: outside: ${h.name}: ${why}`); out.skipped = 1; out.slow = slow; return out; };
  try {
    const c = underRoot(root, () => T.copy(h.name, { into, judged: true }));
    try { held = [...new Set([...held, ...(underRoot(c.root, () => readHeldOut(c.at(h.home))) || [])])]; } catch { return skip('its copy\'s held-out set cannot be read: not judged'); }
    const ledger = roundsFile(c.at(h.home));
    if (!fs.existsSync(ledger)) return skip('its copy holds no rounds ledger: not judged');
    const text = fs.readFileSync(ledger, 'utf8'), last = lastBySet(text, { onBase });
    if (!last.panel && !last['held-out']) { say(`outside: ${h.name}: no whole ${OUTSIDE_LEG} round on the base in its ledger: nothing to hold it to`); out.read = true; return out; }
    const left = () => Math.max(1, until - Date.now()), budget = `${Math.round((until - t) / 1000)} s`;
    if (until - Date.now() < 60000) return skip(`too little of the step's ceiling is left to read it (${budget}): not judged`, true);
    const d = await rederiveOwed(c.root, h.name, base, older, { timeout: left });
    if (d.error) return skip(`its copy could not be re-derived as the land will: ${d.error}${d.again === 'slow' ? ` (${NOT_COMPARED})` : ''}`, unfinished(d));
    if (d.folders.length) { const hs = new Set(held), n = d.folders.filter((f) => hs.has(f)).length; say(`outside: ${h.name}: re-derived on its copy: ${[...d.folders.filter((f) => !hs.has(f)), ...(n ? [`${n} held-out`] : [])].join(', ')}`); }
    // (kept by every input, byte for byte: outsideParts; a miss reads in full)
    const types = typesAt(c.root, h.name), keyOf = (code, copy) => outsideParts({ label: h.name, code, copy, last, held, types });
    // (a reading that opened a file its key leaves out is not kept, and says so: that key would hide the file's next move)
    const covered = (side, code) => (r) => {
      const more = r.whole && !r.error ? unkeyed(r.opened, code) : [];
      if (!more || more.length) say(`outside: ${h.name}: the ${side}'s reading is not kept: ${more ? `it opened ${more.length} file(s) or folder(s) its key leaves out: ${more.slice(0, 5).join(', ')}${more.length > 5 ? ', …' : ''}` : 'nothing recorded what it opened'}`);
      return !!more && !more.length;
    };
    const readHead = () => readAgain(until, () => readOutside(evalFile, c.root, h.name, ledger, { left, budget }));
    const head = headCode ? await readKept(keyOf(headCode, copyOf(c.root, into)), readHead, (r) => covered('change', headCode)(r) && headStill()) : await readHead();
    // (a fall against the ledger's line is held to the base read again, on a second copy: the line may be older than
    // main's reader commits or the library's retaken data, and a move already on main is never the change's. The base
    // copy goes through the same steps as the head's: re-derived, the same folders by the base's own write.cjs (so each
    // side reads the contracts its own derive makes), then read by the base's eval.mjs, which refuses a store its derive
    // calls stale, so a stale contract never drops a component on the base; judgeFalls keeps the red where it cannot)
    const readBase = baseTools && (async (fresh) => {
      const intoBase = `${into}-base`;
      try {
        const tools = await baseTools(), cb = underRoot(root, () => T.copy(h.name, { into: intoBase, judged: true }));
        const no = older && await asBaseMade(tools, cb.root, h.name, left());
        if (no) return { ...no, slow: unfinished(no) };
        if (!older && d.folders.length) {
          const w = await baseRederive(tools, cb.root, h.name, d.folders, left());
          if (w.over || w.status !== 0) return baseUnmade(w);
        }
        // (a kept reading asks no time of its own; its key is the copy re-derived above, which takes what is left)
        const read = () => readAgain(until, inTime(until, () => readOutside(path.join(tools, 'component-contract', 'eval.mjs'), cb.root, h.name, roundsFile(cb.at(h.home)), { left, budget, whole: true })));
        const key = baseCode && keyOf(baseCode, copyOf(cb.root, intoBase));
        if (!fresh) return key ? await readKept(key, read, covered('base', baseCode)) : await read();
        const r = await read(), kept = r.error && key && keptOutside(key);
        return kept ? { ...kept, kept: true } : r;
      } finally { fs.rmSync(intoBase, { recursive: true, force: true }); }
    });
    // (what this change's reading lost twice is held to a reading of the base in this run, `fresh`, never a kept one; the
    // base is read once, for it and for the falls)
    let once = null; const base_ = readBase && ((fresh) => (once ||= readBase(fresh === true).catch((e) => ({ error: sentence(e.message), slow: !!faultIn(e) }))));
    const comps = [last.panel, last['held-out']].flatMap((l) => (l ? l.sameSet : [])), unheld = lostSides(head, null, comps);
    const { gone, mine } = base_ && unheld.gone.some(([, , because]) => because === BASE_UNREAD) ? lostSides(head, await base_(true), comps) : unheld;
    if (head.error && !mine.length) return skip(`${head.error}${head.again && gone.length ? ` (${gone[0][2]})` : ''}`, owes(head, gone));
    if (head.error) { say(`outside: ${h.name}: this change's reading died, and what it lost on both its tries the base's read, so this change's: ${head.error}`); out.failed = true; return out; }
    const names = (cs) => cs.map(([c]) => c).join(', '), lostOf = new Set(gone.map(([c]) => c));
    const said = [...Map.groupBy(gone, ([, , because]) => because)].map(([because, cs]) => `not judged, lost in this change's reading, ${because}: ${names(cs)} (${sentence(cs[0][1])})`);
    if (gone.length && head.stopped && head.broke.every((c) => lostOf.has(c))) return skip(`${said.join('; ')}; it stopped itself there, the rest not read`, true);
    for (const s of said) skip(s);
    if (mine.length) say(`outside: ${h.name}: lost in both this change's readings and not in the base's, so this change's: ${names(mine)} (${sentence(mine[0][1])})`);
    const without = (sets, more) => (gone.length ? Object.fromEntries(Object.entries(sets).map(([set, l]) => [set, l && more(l)])) : sets);
    const r = await judgeFalls(h.name, without(last, (l) => ({ ...l, sameSet: l.sameSet.filter((c) => !lostOf.has(c)) })), without(head.now, (l) => ({ ...l, lost: true })), { excused: excusedOf(root), heldExcused, readBase: base_ });
    for (const l of r.lines) say(l);
    say(`outside: ${h.name}: read in ${((Date.now() - t) / 1000).toFixed(0)}s`);
    out.failed = r.failed; out.read = true; out.slow = gone.length > 0 || r.owed || !!(r.skipped && (head.slow || r.slow));
    if (r.skipped || gone.length) out.skipped = 1; else out.judged = 1;
    return out;
  } catch (e) { return skip(`it could not be copied or read (${sentence(e.message)})`, !!faultIn(e)); } finally { fs.rmSync(into, { recursive: true, force: true }); }
}

/* The whole gate: 0 every project and component judged and nothing moved unsaid, 1 something did, 77 anything not
   judged (each skip said: a partial green is no green). Every project of every root judged, its
   two sides (the base's, this change's) each one reading, one reading at a time: a reading runs JOBS components at
   once, a lock slot's four cores, and two side by side were slower than one after the other (2026-12-03, base cached,
   read cache warm, load ~10: 200 s and 186 s against 161 s and 149 s). TOOLKIT_READING_GATE_PARALLEL sets it, at most
   the lock's slots (lock.mjs slots()). A library a land before had no time to judge is judged from the base it is owed
   from first, while the step's time is whole; then every one from this change's (shared/owed.mjs judgeOwed). */
const READING = 'the reading gate';
export const PARALLEL = () => Math.min(slots(), Number(process.env.TOOLKIT_READING_GATE_PARALLEL) || 1);
export async function checkRegistered({ repo = TOOLKIT, mains = undefined, say = console.log } = {}) {
  let base; try { base = baseOf(repo, mains); } catch (e) { say(e.message); return 1; }
  if (!base) { say('skip: no base to measure this change from (no origin/main or main)'); return 77; }
  const outside = OUTSIDE_PAUSED ? outsideNames() : null;
  // (their one word to the land, whatever moved: what is owed them holds no green tag back, owed.mjs)
  for (const n of outside || []) noteOwed(READING, n, base, false, true);
  const codes = await judgeOwed(repo, READING, base, async (from, takes, older) => {
    const heard = new Set(), word = (library, slow) => { heard.add(library); if (!outside?.has(library)) noteOwed(READING, library, from, slow); };
    const code = await judgeFrom(from, { repo, say, takes, older, word });
    // (each owed library this pass had no word on, its accepted readings gone or not parsed, say: it stays owed, and is named)
    for (const o of owedOf(repo)) if (o.check === READING && o.base === from && takes(o.library) && !heard.has(o.library)) say(`owed: ${o.library}: not judged from ${from.slice(0, 9)}: still owed`);
    return code;
  }, { say, ours: OUTSIDE_PAUSED ? (n) => !outside.has(n) : null });
  return codes.includes(1) ? 1 : codes.includes(77) ? 77 : 0;
}
/* The gate from one base over the libraries it `takes`, by the name each is said by; its exit code. `older`: set where
   `base` is one some library is owed from (asBaseMade), to this change's own base, whose derive the stored contracts are of.
   `word`: told each library judged, or left by the machine. */
async function judgeFrom(base, { repo, say, takes, word, older = null }) {
  const projects = req('../snapshot/projects.cjs');
  const { head, moved: readerMoved } = readerSides(repo, base);
  // (a change to the gate's own code (its closure, less the Figma bridge READER also leaves out) runs it once though no reading can move: 80ce81c6 landed an outside read that had
  // never run inside a land, and its first real run killed the next land's step at the ceiling, round-trip 2026-12-18)
  const own = codeKey(repo, codeFiles(HERE, { entries: ['reading-gate.mjs'], skip: ['../shared/status.mjs', '../figma-audit/services.mjs', '../figma-audit/probe.mjs'], also: [...READER.also, 'opened-files.cjs'] })), ownMoved = !sameKey(own, keyAt(repo, base, Object.keys(own)));
  if (!ownMoved && !readerMoved) { say(`the self legs' code is its base's (${base.slice(0, 9)}): no reading can move`); for (const o of owedOf(repo).filter((x) => x.check === READING && takes(x.library))) word(o.library, false); return 0; }
  if (!readerMoved) say(`the gate's own code moved since its base (${base.slice(0, 9)}): run once, though no reading can move`);
  // (the browser leg only where its own code moved)
  const browserHead = codeKey(repo, codeFiles(HERE, BROWSER_READER)), browserMoved = !sameKey(browserHead, keyAt(repo, base, Object.keys(browserHead)));
  const baseCode = readerAt(repo, base);
  if (!baseCode) { say(`skip: the base (${base.slice(0, 9)}) has no self legs to read`); return 77; }
  const t0 = Date.now(), tasks = [];
  // (the causes a change names for its held-out moves, once: judgeHeld)
  const causes = causeExcuses(repo, base);
  for (const r of causes.refused) say(`refused: ${r}`);
  let skippedAny = false, skippedProjects = 0, unjudgedComponents = 0;
  const browserUnjudged = [];
  // (the private roots here: the projects people own, by what they accepted. A public root's libraries are held to their
  // rounds ledger after them, the self leg alone: judgeOutside)
  for (const root of privateRoots()) {
    if (!fs.existsSync(root)) { say(`skip: ${root} (registered in round-trip-roots) is not there`); skippedAny = true; skippedProjects++; continue; }
    underRoot(root, () => {
      // (an archived project, snapshot-standard 18, is no longer designed or built: what it accepted is owed nothing, said)
      const all = projects.homes(), shelved = all.filter((h) => acceptedOf(h.home) && takes(aliasOf(h.name)) && archivedHome(h.home));
      for (const h of shelved) say(`archived: ${aliasOf(h.name)}: its accepted readings are not judged`);
      const labels = all.filter((h) => acceptedOf(h.home) && takes(aliasOf(h.name)) && !shelved.includes(h)).map((h) => h.name);
      if (!labels.length) return;
      // (every project under a private root is named by its alias, readings accepted or not)
      const privateLabels = new Set(all.map((h) => h.name));
      // (a private project is named by its alias, never its label)
      const aliases = new Map(labels.map((l) => [aliasOf(l), l])), named = (l) => aliasOf(l);
      const { excused, refused } = shapeExcuses(repo, base, (lib) => { const w = projects.layout(null, lib); if (!w.error) return readHeldOut(w.projectDir); try { return (w.projectDir && readHeldOut(w.projectDir)) || []; } catch { return []; } }, (lib) => aliases.get(lib) || lib, (lib) => privateLabels.has(lib), 'Reading', '\n');
      // (a refused trailer is said without the held-out names it gave: maskHeld, every project's set under this root)
      const heldHere = labels.flatMap((l) => { try { return readHeldOut(projects.layout(null, l).projectDir) || []; } catch { return []; } });
      for (const r of refused) say(maskHeld(`refused: ${r}`, heldHere));
      for (const label of labels) {
        // (a project whose layout does not read cannot be copied to read: judged by its base's code, never left to refuse
        // every land on its own data, report 37cce45b)
        const w = projects.layout(null, label);
        // (its error said with the alias for the label and the root for its folder: a private label is never printed; a
        // project that accepted browser readings alone is read only where the browser read's code moved, as below)
        if (w.error) {
          const a = acceptedOf(all.find((h) => h.name === label).home);
          if (!browserMoved && a && !withoutBrowser(a)) continue;
          tasks.push({ root, label, name: named(label), unread: String(w.error), browserMoved }); continue;
        }
        const acc = acceptedOf(w.projectDir);
        // (a project that accepted browser readings alone has no leg left to read: it is not judged, and nothing is said of it as skipped)
        const kept = browserMoved || !acc.legs.includes('browser') ? acc : withoutBrowser(acc);
        // (its held-out set, judged by mechanism; one that cannot be read holds none, as its Reading trailers are refused)
        let held = []; try { held = readHeldOut(projects.layout(null, label).projectDir) || []; } catch { /* refused above, by shapeExcuses */ }
        if (kept) tasks.push({ root, label, name: named(label), acc: kept, excused, browserMoved, held, causes: causes.named });
      }
    });
  }
  // (by its real path: the store a copy registers is matched by it, and macOS's temp folder is a link)
  const work = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'reading-gate-')));
  // (the base's tools, standards and knowledge taken out once, when a project first needs them: takeBase)
  let taken = null;
  const baseTools = () => (taken ||= (async () => takeBase(repo, base, path.join(work, 'base-code')))());
  let judged = 0, failed = false, layoutRed = false, warned = 0, outsideJudged = 0, outsideSkipped = 0;
  // (the outside reading, awaited before `work` goes, so no eval is left reading a folder removed under it)
  let outside = Promise.resolve(null);
  // (the projects this change moves and the run judged whole, nothing moved unsaid: those owing a re-pin)
  const moved = [];
  try {
    // (the outside libraries read beside the projects, never after them: report 181bb66f, round-trip's ruling 2026-12-18)
    const held = heldCountExcuses(repo, base);
    for (const r of held.refused) say(`refused: ${r}`);
    // (a Reading trailer naming an outside library it refuses is said, as the private roots' are; one naming another
    // library is that library's own root's to say)
    const excusedRoots = new Map();
    const excusedOf = (root) => excusedRoots.get(root) || excusedRoots.set(root, underRoot(root, () => {
      const hs = projects.homes(), heldAll = hs.flatMap((h) => { try { return readHeldOut(h.home) || []; } catch { return []; } });
      const e = shapeExcuses(repo, base, (lib) => readHeldOut(projects.layout(null, lib).projectDir) || [], (lib) => lib, () => false, 'Reading', '\n');
      for (const r of e.refused) if (hs.some((h) => r.includes(` ${h.name}/`))) say(maskHeld(`refused: ${r}`, heldAll));
      return e.excused;
    })).get(root);
    outside = judgeOutside({ repo, base, work, excusedOf, heldExcused: held.named, baseTools, takes, older }).catch((e) => ({ lines: [`skip: outside: not judged (${sentence(e.message)})`], failed: false, skipped: 1, judged: 0, words: [] }));
    const limit = limiter(PARALLEL());
    const judge = (task, more) => judgeProject(task, { base, baseCode, headCode: head, baseTools, work, limit, heldExcused: held.named, older, ...more });
    const settle = (task, r) => {
      for (const l of r.lines) say(l);
      if (r.judged) judged++;
      if (r.judged || r.slow) word(task.name, !!r.slow);
      if (r.judged && !r.failed && !r.skipped) moved.push(task.name);
      if (r.failed) { if (r.layoutRed) layoutRed = true; else failed = true; }
      // (a project the base cannot read is warned: the project's own; the run then ends as a skip, below)
      if (r.baseBroke) { warned++; return; }
      if (r.skipped || !r.judged) skippedAny = true;
      if (r.browserSkip && task.browserMoved) browserUnjudged.push(task.name);
      if (!r.judged) skippedProjects++;
      unjudgedComponents += r.unjudgedComponents || 0;
    };
    const unsettled = [];
    // (its first try too keeps to what the step has left: what other lands left owed is read before it and may have taken all but seconds, and the step was killed, report 7f856f5d)
    await Promise.all(tasks.map(async (task) => { const seen = { head: [], base: [] }, r = await judge(task, { seen, until: Date.now() + stepLeftMs() }); if (r.again) unsettled.push({ task, r, seen }); else settle(task, r); }));
    // (one stopped for its time, refused by the machine or edited as it was copied says nothing of the change: judged once
    // more, and again where its other side is yet to have its second try, every other reading over,
    // in what the step has left (report 851858ef). The outside libraries, still read, are waited for only while the step keeps a reading's whole limit for each: they may take all of it)
    let alone = false; const over = outside.then(() => { alone = true; });
    if (unsettled.length) await waited(over, stepLeftMs() - unsettled.length * TIMEOUT() * 1000);
    for (const { task, r: first, seen } of unsettled) {
      let r = first;
      while (r.again) {
        const until = Date.now() + stepLeftMs(), last = r.lines.at(-1);
        if (until <= Date.now()) { r = { ...r, again: null, lines: [...r.lines.slice(0, -1), `${last}; not read again: none of the step's time is left`] }; break; }
        say(`${last.replace(/^skip: /, '')}: read again, once, ${alone ? 'alone' : 'beside the outside libraries'}, ${Math.floor((until - Date.now()) / 1000)} s of the step left`);
        r = await judge(task, { until, seen, alone });
      }
      settle(task, r);
    }
    const o = await outside;
    for (const w of o.words) word(w.library, w.slow);
    if (OUTSIDE_PAUSED || o.lines.length > 1 || o.skipped) for (const l of o.lines) say(l);
    if (o.failed) failed = true;
    if (o.skipped) skippedAny = true;
    outsideJudged = o.judged; outsideSkipped = o.skipped;
  } finally { await outside; fs.rmSync(work, { recursive: true, force: true }); }
  say(`self, second and browser legs: ${((Date.now() - t0) / 1000).toFixed(1)}s for ${judged} of ${tasks.length} project(s), ${PARALLEL()} reading(s) at a time`);
  // (a project's push holds its readings to the toolkit commit they were read on (eval.mjs --check --pinned), so this
  // change leaves them current there and moves none unsaid: each project it moves is named, by its alias, as owing the
  // re-pin, its readings read again on the landed commit (eval.mjs --refresh). Each project with accepted self, second or browser
  // readings judged here: one not judged is said as a skip above, never as owing)
  // (none where only the gate's own code moved: the readings' code is the base's, so their pins hold)
  if (readerMoved) for (const name of moved.sort()) say(`re-pin owed: ${name}: its readings stay pinned to the toolkit they were read on until read again on this change once landed (eval.mjs --refresh)`);
  // (a skip is green to the land, so a browser leg this change's code could move and nothing judged is refused outright)
  if (browserUnjudged.length) { for (const n of browserUnjudged.sort()) say(`refused: ${n}: its browser readings were not judged (each skip said above) and this change moves the browser read's code: judge them (Chrome installed, every accepted component read at the base), then land`); return 1; }
  if (layoutRed) say('a layout this change cannot read: no Reading: trailer excuses it; fix what this change did to the layout read (projects.cjs, repo-config.cjs), or the project\'s routing it names');
  if (failed || layoutRed) { if (failed) say('a reading moved: for each change above that is meant, the commit that makes it says so in a trailer line "Reading: <library>/<component>[, …]: <why>", a private library named by its alias (p-…), an outside one by its label; an outside library\'s held-out falls by their count, "Reading-held-out: <library>: <n>: <why>"'); return 1; }
  // (what is owed is not among what is read here: still owed (checkRegistered says it), and this change is judged in the next pass)
  if (older && !tasks.length && !outsideJudged && !skippedAny) return 0;
  if (!judged && !outsideJudged) { say(`skip: no project with accepted self, second or browser readings could be judged here${warned ? ` (${warned} warned above: the base cannot read it)` : ''}`); return 77; }
  // (never a pass over a project nobody read: a skip is green to the land, and the run's last line says it, report f8ab5f0c)
  if (warned && !skippedAny) { say(`skip: ${warned} project(s) not judged, warned above: the base cannot read ${warned === 1 ? 'it' : 'them'}; the rest as at the base${process.env.TOOLKIT_JUDGED_ROOT ? '' : '. These are the live folders: a land judges frozen copies, re-derived (node tools/shared/trial.cjs freeze, then bin/check --step s_reading_gate <its folder>)'}`); return 77; }
  if (skippedAny) { say(`skip: not judged, each said above: ${[skippedProjects && `${skippedProjects} project(s) or root(s)`, unjudgedComponents && `${unjudgedComponents} component(s)`, outsideSkipped && `${outsideSkipped} outside librar${outsideSkipped === 1 ? 'y' : 'ies'}`].filter(Boolean).join(' and ')}; the rest as at the base`); return 77; }
  return 0;
}

/* The accepted browser readings that cannot be read today, said before any land moves the browser read's code: for each
   project of a private root with accepted browser counts, eval's own refusals that need no browser (eval.mjs --refusals,
   --outcomes: a mapping's exceptions saying no why), a warning per project naming its alias, the kind, the components and
   the commands that re-accept them. A warning only: 0 always, nothing is read in Chrome. */
export function staleAccepted({ say = console.log } = {}) {
  const projects = req('../snapshot/projects.cjs');
  let n = 0;
  for (const root of privateRoots()) {
    if (!fs.existsSync(root)) continue;
    underRoot(root, () => {
      for (const h of projects.homes()) {
        // (an archived project, snapshot-standard 18, owes no re-accept: checkRegistered says it once)
        if (archivedHome(h.home)) continue;
        const acc = acceptedOf(h.home, { inPlace: true });
        const comps = acc && acc.legs.includes('browser') ? Object.keys(acc.accepted.browser || {}).sort() : [];
        if (!comps.length) continue;
        // (an eval that fails or writes nothing is said, never passed over silently, and its temp folder goes either way:
        // S28's review found both)
        const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'stale-accepted-')), out = path.join(tmp, 'outcomes.json');
        let r;
        try {
          execFileSync(process.execPath, [path.join(TOOLKIT, 'tools', 'component-contract', 'eval.mjs'), '--project', h.name, '--refusals', '--outcomes', out, ...comps], { stdio: 'ignore', timeout: 120000 });
          r = JSON.parse(fs.readFileSync(out, 'utf8'));
        } catch (e) {
          say(`not checked: ${aliasOf(h.name)}'s accepted browser readings: ${e.signal ? `eval stopped (${e.signal})` : e.status != null ? `eval exited ${e.status}` : 'eval wrote no outcomes'}; run node tools/component-contract/eval.mjs --project <its label> --refusals to see why`);
          continue;
        } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
        const stale = comps.filter((c) => r[c]).map((c) => ({ key: 'browser', component: c }));
        if (!stale.length) continue;
        n++;
        // (its held-out components counted, never named, in the line and the command: the command reads them all then)
        let held = []; try { held = readHeldOut(h.home) || []; } catch { /* unreadable: said by the gate's own refusal */ }
        const eval_ = `node tools/component-contract/eval.mjs --project ${h.name}`, anyHeld = stale.some((g) => held.includes(g.component));
        say(maskHeld(`${staleLine(aliasOf(h.name), stale, { browser: r }, held).replace(' readings the base cannot read', ' readings that cannot be read now').replace(/: re-accept them or fix what refuses$/, '')}: fix what refuses, read them again, then accept: ${eval_} --browser${anyHeld ? '' : ` ${stale.map((g) => g.component).join(' ')}`}; ${eval_} --accept`, held));
      }
    });
  }
  return n;
}

/* The outside libraries read before the lock (`--warm`, land.mjs, report 48ec009a): the readings judgeOutside makes,
   kept (readKept), the judgement thrown away. It never refuses: under the lock the gate runs unchanged, reusing what
   this kept only where every input is the same. */
export async function warmOutside({ repo = TOOLKIT, mains = undefined } = {}) {
  let base; try { base = baseOf(repo, mains); } catch (e) { return { lines: [`warm: ${e.message}`] }; }
  if (!base) return { lines: ['warm: no base'] };
  const work = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'reading-gate-warm-')));
  // (stopped (land.mjs: at the lock, or on a red quick check), every reading's group ended and the temp folder removed
  // before it exits: no eval left writing into a tree removed under it; a library it finished stays kept, one cut short
  // leaves no entry, since keepOutside writes only after a reading returns whole)
  const end = (sig) => { for (const pid of live) { try { process.kill(-pid, 'SIGKILL'); } catch { /* gone */ } } fs.rmSync(work, { recursive: true, force: true }); process.exit(sig === 'SIGINT' ? 130 : 143); };
  process.on('SIGTERM', () => end('SIGTERM')); process.on('SIGINT', () => end('SIGINT'));
  let taken = null;
  const baseTools = () => (taken ||= (async () => takeBase(repo, base, path.join(work, 'base-code')))());
  try { return await judgeOutside({ repo, base, work, baseTools }); } catch (e) { return { lines: [`warm: ${sentence(e.message)}`] }; } finally { fs.rmSync(work, { recursive: true, force: true }); }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  // (--reads <rev>…: GATE's files at those revs, one a line, for land.mjs's blame; 1 where a rev holds no gate)
  if (process.argv[2] === '--reads' && process.argv.length > 3) { const r = readsAt(TOOLKIT, process.argv.slice(3)); if (!r) process.exit(1); console.log(r.join('\n')); process.exit(0); }
  if (process.argv[2] === '--warm' && process.argv.length === 3) { try { const r = await warmOutside(); for (const l of r.lines || []) console.log(l); } catch (e) { console.log(`warm: ${e.message}`); } process.exit(0); }
  if (!['--check-registered', '--stale-registered'].includes(process.argv[2]) || process.argv.length > 3) { console.error('usage: reading-gate.mjs --check-registered | --stale-registered | --warm | --reads <rev>…'); process.exit(2); }
  if (process.argv[2] === '--stale-registered') { staleAccepted(); process.exit(0); }
  process.exit(await checkRegistered());
}
