/* eval.mjs's --draw: a component or a screen drawn in Figma, walked back and compared. Reached through eval.mjs only. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { contracts, hashOf } from './official.mjs';
import { ACCOUNT_SPENT } from '../shared/cloud-draw.mjs';
import { COST_LINE } from './lend.mjs';
import { NOTICE_LINE } from '../shared/draw-target.mjs';
import { drawSettings, PAGE_HOLDS, writeKept, unansweredFrom, NOT_ANSWERING, UNMEASURED } from './to-figma.mjs';
import { takenCount, takenSaid } from './gap-list.mjs';
import { libraryOf } from '../parity/project.mjs';
import { hiddenFromPublishing, contractLibrary } from './layers.mjs';
import { closureOf } from './site.mjs';
import { accountSpent, ACCOUNT_RC, readTaken, readTimes, noteTaken, noteTimes } from './eval-causes.mjs';
import { drawingMoved } from './eval-compare.mjs';
import { figmaInputs, publishedMoved, scratchNow, unseenSince, drawnSetOf } from './eval-today.mjs';
import { toolkitCommit } from './eval-legs.mjs';
const req = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));

/* The list a screen's run printed on its line `screen <what>:` (missing, taken by less than its own name, hand words), none where it
   printed no such line; a line that does not read is logged, never taken for none. */
export const printedIn = (out, what, log) => { const at = new RegExp(`screen ${what}: (.*)`).exec(out); if (!at) return []; try { return JSON.parse(at[1]); } catch (e) { log(`the run's "screen ${what}:" line does not read (${e.message}): what it lists is not known`); return []; } };

/* to-figma.mjs with these arguments: { out, ok }. */
/* The screens leg (S2c): a project's screens remade in Figma from its stored screens, each from clean library instances
   (to-figma.mjs --screen, screenContract), read back by id (the snapshot plugin's SCREENS = [ids]) and compared, part
   by part, with the stored screen it was drawn from. It draws into a copy of the screens file only: a file the project
   registers (its library or screens file) is production, refused unless the screens skill passes its in-place ask
   (--in-place, the user's ruling, 2026-12-11). The reference is the stored screens as committed now, or at a git
   revision (--reference <rev>: a snapshot taken after a library swap can hold slot fills fallen back to their default).
   Each with the plugin release that walked it (`walk`, null where none is recorded), from the index beside them. */
export function screensAt(where, rev = null) {
  const { readScreens, screenWalks } = req('../snapshot/store.cjs');
  const walked = (screens, index) => { let walks = {}; try { walks = screenWalks(JSON.parse(index())); } catch { /* no index: no walk is recorded */ } return screens.map((s) => ({ ...s, walk: walks[s.id] || null })); };
  if (!rev) return walked(readScreens(where.paths.screens), () => fs.readFileSync(where.paths.index, 'utf8'));
  if (!where.repo) throw new Error('--reference reads the stored screens at a git revision, and this project names no repo');
  // (./: the path from where.repo, a project folder inside a larger repo too)
  const at = (p) => `./${path.relative(where.repo, p)}`, rel = at(where.paths.screens);
  const git = (args) => execFileSync('git', ['-C', where.repo, ...args], { encoding: 'utf8', maxBuffer: 1 << 28 });
  return walked(git(['ls-tree', '-d', '--name-only', `${rev}:${rel}`]).split('\n').filter(Boolean).flatMap((id) => {
    let j; try { j = JSON.parse(git(['show', `${rev}:${rel}/${id}/figma.json`])); } catch { return []; }
    return [{ id, name: j.name, page: j.page, figmaId: j.id, devStatus: j.devStatus, tree: j.tree }];
  }), () => git(['show', `${rev}:${at(where.paths.index)}`]));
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
  // (held to what the walk that stored it recorded, as a component is to its library's release)
  const r = roundTrip(screenContract(stored, { keepAll: true }), back, { libraryRelease: stored.walk });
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
/* The drawn screens read back and each compared with its stored one; templateNotes: what drawing their templates said. */
async function comparedBack(drawn, readBack, templateNotes) {
  const results = [];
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
    if (!back || !back.tree) { results.push({ screen: d.screen.id, frame: d.id, unread: unreadWhy.get(d.id) || (notFound.includes(d.id) ? 'not found at a page\'s top' : 'no tree read back'), missing: d.missing, taken: d.taken }); continue; }
    const c = await compareScreen(d.screen, back.tree, { handWords: d.handWords });
    // (a binding Figma will not take on that layer, its value drawn in its place and said by the drawing: listed apart
    // as Figma's, never as the drawing's difference (a text's maxWidth))
    const refusedHere = (w) => typeof w.library === 'string' && typeof w.drawn === 'number' && [...d.missing, ...templateNotes].some((m) => m.startsWith(`${w.library} on `) && m.includes(`'s ${w.at.split('.').pop()} (`) && m.includes(`its value ${w.drawn} drawn unbound`));
    const figmaRefused = c.rows.filter(refusedHere);
    results.push({ screen: d.screen.id, frame: d.id, ...c, rows: c.rows.filter((w) => !figmaRefused.includes(w)), ...(figmaRefused.length && { figmaRefused }), missing: d.missing, taken: d.taken });
  }
  return results;
}
export async function drawScreens(where, label, into, { reference = null, inPlace = false, redrawTemplates = false, pictures = null, exists = null, named = null, templateProps = null, library = null, only = [], run = toFigma, readBack = null, log = console.log } = {}) {
  if (redrawTemplates && inPlace) return { refused: '--redraw-templates rebuilds a template with content, which drops its instances\' overrides: in a copy only, never with --in-place' };
  const { screenTargetRefusal } = await import('./to-figma.mjs');
  { const no = screenTargetRefusal(where, label, into, { inPlace }); if (no) return { refused: no }; }
  const all = screensAt(where, reference).filter((s) => s.tree && (!only.length || only.includes(s.id)));
  if (!all.length) return { refused: `no stored screen with a tree to draw${only.length ? ` among ${only.join(', ')}` : ''}${reference ? ` at ${reference}` : ''}` };
  const { screenContract } = await import('./to-figma.mjs');
  // (in place, the skill's ask: to-figma saves the version of the file itself before it writes, one for all this run's
  // screens, and says so; its words are said here once)
  const saved = new Set(), sayVersion = (out) => { for (const [l] of out.matchAll(/^a version of .*$/gm)) if (!saved.has(l)) { saved.add(l); log(l); } };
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
      // (its pictures: each of its screens', under its instance, rebased onto the template; one place taken once, two that differ there said)
      const pics = [], seenAt = new Map();
      if (pictures) for (const { s: sc, n } of t.uses) {
        const kids = sc.tree.children || [], i = kids.indexOf(n), k = kids.slice(0, i).filter((c) => c.name === n.name).length;
        if (i < 0 || !sc.figmaId) continue;
        for (const p of (await pictures(sc.figmaId)).filter((p) => p.at[0][0] === n.name && p.at[0][1] === k)) { const at = p.at.slice(1), key = JSON.stringify(at.map(([name, k]) => [name, k])); /* (never its sibling count, which two screens differ in) */ const fills = JSON.stringify(p.fills || p.unread); if (!seenAt.has(key)) { seenAt.set(key, fills); pics.push({ ...p, at }); } else if (seenAt.get(key) !== fills) log(`template ${t.name}: ${at.map(([name]) => name).join(' › ')}: its screens hold different pictures there, the first one's drawn (${sc.name}'s is not)`); }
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
      const tm = printedIn(r.out, 'missing', log);
      templateNotes.push(...tm);
      if (r.ok && /drawn screen/.test(r.out)) log(`template ${t.name}: drawn from ${t.from}${tm.length ? `; not drawn from the library: ${tm.slice(0, 6).join(', ')}${tm.length > 6 ? ` (and ${tm.length - 6} more)` : ''}` : ''}${takenSaid(printedIn(r.out, 'taken', log))}`);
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
      sayVersion(r.out);
      const id = (/drawn screen (\S+)/.exec(r.out) || [])[1];
      const missing = printedIn(r.out, 'missing', log), handWords = printedIn(r.out, 'hand words', log);
      if (r.ok && id) { const taken = printedIn(r.out, 'taken', log); drawn.push({ screen: s, id, missing, taken, handWords, ms: Date.now() - t }); log(`${s.id}: drawn in ${((Date.now() - t) / 1000).toFixed(1)}s${missing.length ? `, ${missing.length} row(s) not drawn from the library` : ''}${taken.length ? `, ${takenCount(taken)} taken by less than its own name` : ''}`); }
      else { failed.push({ screen: s.id, why: whyNot(r.out) }); log(`${s.id}: not drawn: ${whyNot(r.out)}`); }
    }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  // read back, all at once by id, and compared
  const results = drawn.length && readBack ? await comparedBack(drawn, readBack, templateNotes) : [];
  return { into, reference, drawn: drawn.length, failed, results };
}

/* Why a to-figma run failed: its output's last line, past the cloud's cost lines (lend.mjs COST_LINE) and the door's own (draw-target.mjs NOTICE_LINE). The run's stderr
   follows its stdout in `out`, so a lend's cost line, said on stderr, came after a refusal said on stdout, and the
   refusal was dropped: "not drawn — cloud: 1 call(s), …" with no why (report 59780263; figma-standard rule 63). */
export const whyOf = (out) => { const ls = String(out || '').trim().split('\n'), why = ls.filter((l) => !COST_LINE.test(l) && !NOTICE_LINE.test(l)).pop(); return why === undefined ? ls.pop() : why; };
const toFigma = (args) => { try { return { out: execFileSync(process.execPath, [path.join(HERE, 'to-figma.mjs'), ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }), ok: true }; } catch (e) { return { out: `${e.stdout || ''}${e.stderr || ''}`, ok: false }; } };

/* What a library's published version does not show, said wherever a drawing is kept by it. */
const UNSEEN = 'not seen by it: a publish of a library whose file the store does not name';
const NONE_YET = 'no drawing of it recorded'; // why a first drawing is drawn

/* The components Figma never publishes that those asked for place, in this file alone (draw, below), and not asked for
   themselves: what a run of some components adds to itself, and asks the file about beside them (scratchFor). None where all
   are asked for (`only` empty). The closure is over the asked and hidden ones, so it never passes through a published one. */
export function placedParts(where, only, all = contracts(where)) {
  const held = all.filter((x) => x.contract && (only.includes(x.folder) || hiddenFromPublishing(x.contract.component)));
  return [...closureOf(contractLibrary(held.map(({ folder, contract }) => [folder, contract])), only)].filter((f) => !only.includes(f) && held.some((x) => x.folder === f));
}
/* Whether what a run of `only` would keep still stands in the file it draws into (scratchNow), the private parts it adds
   to itself (placedParts) asked about with the rest: one not asked about is never kept (draw). */
export const scratchFor = (where, into, only, how) => scratchNow(where, into, [...only, ...placedParts(where, only)], how);
/* contract → to-figma → the scratch file → the snapshot's walk and derive → contract, per component: to-figma's own
   --verify reads it back and writes <component>.roundtrip.json beside the contract it was given. The library file's keys
   are looked up once for the run (to-figma --lookup); each step's time is logged and noted (timesFile: the machine's, apart from taken.json and the project's folder). A
   component whose contract, inputs (figmaInputs) and file drawn into are its last drawing's keeps that reading, unless it is stale, kept no walked drawing, places (at any depth) a component drawn again in this run or a private part drawn again since it was,
   its set no longer stands in the file drawn into (`scratch`, scratchNow's answer), or a library was published since it was
   drawn, or that is unknown (`published`, publishedNow's answer); the caller reads both once, and each drawing records
   its publishes. A file that could not be read stops the run before anything is drawn, returning 'unread': keeping
   would be on trust, and drawing a whole library again for one failed request costs an hour. `redraw`
   (--redraw) keeps none: a change a publish does not show (UNSEEN), or a hand edit, is seen only so. `run` is to-figma (a fake in the tests). `drawnNow` (a
   Set) gets each drawn and read back this round (a kept one too), `redrawn` (a Set) only those drawn in it, `undrawn`
   (a Map) why each tried and not was not, its retry's answer the last (roundFlips says it).
   `fallBack` (cloudFallBack's answer, given where the probe passed the bridge with a warning): on the first pass, a
   drawing one of whose imports went unanswered on its retry too stops the run on the bridge and returns 'cloud' where
   the cloud can reach the file ({ cloud: true }), as chooseRoute sent such a bridge to the cloud before the probe passed
   it; where it cannot ({ why }), the run goes on on the bridge and says "cloud not tried: <why>", once. */
export function draw(where, label, into, only, { retry = true, redraw = false, run = toFigma, looked = null, settings = drawSettings(libraryOf(label)), runLookup = null, drawnNow = null, redrawn = null, undrawn = null, fallBack = null, published = null, scratch = null } = {}) {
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
  // (on the first pass only: the retry of what went unanswered draws its own, the hidden ones settled already. Each is held
  // to the same rules as one asked for: one that stands unchanged in this file is placed as it stands, and one last drawn
  // in the library's own file, on another page, Round trip · _Label, is drawn here, by the file it was drawn into)
  // (reached through an asked or a hidden one alone: a published one between, a Button holding a _Label, is placed from the
  // library with its insides, and its hidden part is never placed from here)
  const placedHidden = retry ? placedParts(where, only, all) : [];
  if (placedHidden.length) { only = [...only, ...placedHidden]; console.log(`added to the run, before what places them: ${placedHidden.join(', ')}, the private part(s) the components asked for place (no other file can import one, so each is placed from its drawing here, stamped with its key)`); }
  // the private parts a component places: one whose own drawing went
  // unanswered this pass is drawn again after the rest, so a component placing it is drawn after it too, never before it
  // from a drawing of it that may hold no stamp (a stand-in frame where the part stood: report a8508840's first redraw)
  const partsOf = (f) => placedParts(where, [f], all);
  // what each drawing is drawn from, taken as the run starts: a reading taken from other ones reads stale (measure)
  const from = figmaInputs(where, only, settings, undefined, { into });
  const taken = readTaken(where.projectDir).figma || {}, drawnAt = readTimes(where.projectDir).figma || {};
  const reading = (folder) => path.join(dir, `${folder}.roundtrip.json`);
  const walkedSet = (folder) => { try { return drawnSetOf(JSON.parse(fs.readFileSync(reading(folder), 'utf8'))); } catch { return null; } };
  // (which drawing of each private part a component was placed with, by its set's id: a part drawn again is another set, and
  // what places it keeps the old one until it is drawn too, in this run or, that one cut short or not asking for it, the next)
  const placedWith = (folder) => Object.fromEntries(partsOf(folder).map((g) => [g, (walkedSet(g) || {}).id || null]));
  const asked = order.filter(({ folder }) => !only.length || only.includes(folder));
  // which are kept, decided for all before any is drawn: one whose own drawing is unchanged, until a component it places
  // is drawn again, whichever comes first in the order (to a fixed point)
  const again = new Map(); // folder → why it is drawn
  const whyDrawn = ({ folder, contract }) => {
    const t = taken[folder];
    if (redraw) return '--redraw';
    if (!t) return NONE_YET;
    // (by what it would draw and the walk alone: the rest is measured at each report. A reading that kept no walked
    // drawing names no set to look for in the file, so it is never kept. Kept only where the read answered that its set
    // stands: one it was not asked about is drawn again, unless this run's own first pass drew it, after the read)
    const set = walkedSet(folder);
    if (t.kept) return 'its last drawing was not finished or not read back';
    if (t.into !== into) return `last drawn into ${t.into ? `another file (${t.into})` : 'a file not recorded'}`;
    if (t.hash !== hashOf(contract)) return 'its contract changed since';
    const moved = drawingMoved(t.drawnFrom, from[folder]);
    if (moved) return moved;
    if (!set) return 'its reading kept no walked drawing';
    const other = Object.entries(placedWith(folder)).find(([g, id]) => (t.parts || {})[g] !== id);
    if (other) return `it places ${other[0]}, ${(t.parts || {})[other[0]] ? 'drawn again since' : 'and which drawing of it was not recorded'}`;
    return publishedMoved(t.published, published, { saves: t.saves, into }) || (ownDraw(folder) || (scratch && scratch.why) ? null : !scratch ? 'the file drawn into was not read in this run' : scratch.stands[set.id] === true ? null : scratch.stands[set.id] || `whether it is still in ${into} was not checked`);
  };
  const ownDraw = (f) => !!redrawn && redrawn.has(f), kept = new Set();
  for (const x of asked) { const why = whyDrawn(x); if (why) again.set(x.folder, why); else kept.add(x.folder); }
  const drawn = (f) => asked.some((x) => x.folder === f) && !kept.has(f);
  for (let moved = true; moved;) { moved = false; for (const f of [...kept]) { const g = [...closureOf(lib, [f])].find((g) => g !== f && drawn(g)); if (g) { kept.delete(f); again.set(f, `it places ${g}, drawn in this run`); moved = true; } } }
  const unasked = scratch && scratch.why ? [...kept].filter((f) => !ownDraw(f)) : [];
  if (unasked.length) { console.log(`stopped, nothing ${redrawn && redrawn.size ? 'more ' : ''}drawn: ${unasked.length} drawing(s) would be kept, and whether they are still in ${into} could not be read (${scratch.why}): run again, or with --redraw to draw every one`); process.exitCode = 1; return 'unread'; }
  for (const why of retry ? new Set(again.values()) : []) { const of = [...again].filter(([, w]) => w === why).map(([f]) => f); console.log(`${of.length} drawn${why === NONE_YET ? '' : ' again'}, ${why}: ${of.join(', ')}`); }
  if (kept.size) console.log(`${kept.size} kept: no library published since each was drawn; ${UNSEEN}${published[into] ? '; nor a change not published in the library\'s own file, which this run draws into' : ''}`);
  for (const l of new Set([...kept].flatMap((f) => unseenSince(taken[f].saves, published, into)))) console.log(l);
  // (the whole file's version: what moved it is not known, a drawing of ours saved late or a hand edit)
  { const was = ((readTimes(where.projectDir).files || {})[into] || {}).version;
    if (kept.size && was && scratch && scratch.version && scratch.version !== was) console.log(`${into} was changed since its version was last noted after a draw (${was}, now ${scratch.version}): hand edits to the kept drawings are not checked`); }
  // (a *.tmp a killed write left in the round-trip folder, swept: writeKept's temp files, <file>.<pid>.tmp)
  try { for (const f of fs.readdirSync(dir)) if (/\.tmp$/.test(f)) fs.rmSync(path.join(dir, f), { force: true }); } catch { /* none */ }
  // (what each drawing records: the versions read, one not read left out, so the next run takes it as unknown)
  const publishedAt = Object.fromEntries(Object.entries(published || {}).filter(([, v]) => v.id).map(([f, v]) => [f, v.id]));
  const savesAt = Object.fromEntries(Object.entries(published || {}).filter(([, v]) => v.id && v.saves && !v.saves.why).map(([f, v]) => [f, v.saves]));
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
      // (not drawn: its last reading stays, marked kept as an unanswered one's is, so the next run draws it again)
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
      noteTaken(where.projectDir, 'figma', folder, contract, false, { drawnFrom: { ...from[folder], ...(said('unanswered') && { lookup: said('unanswered') }) }, into, published: Object.keys(publishedAt).length ? publishedAt : null, saves: Object.keys(savesAt).length ? savesAt : null, unfound: said('unfound'), toolkit: toolkitCommit(), parts: partsOf(folder).length ? placedWith(folder) : null });
      noteTimes(where.projectDir, 'figma', folder, { at: new Date().toISOString(), times: { ...times, ...(runLookup != null && { runLookup }) } });
      if (drawnNow) drawnNow.add(folder);
      if (redrawn) redrawn.add(folder);
      if (undrawn) undrawn.delete(folder);
    }
    inFlight = null;
    if (retry && unanswered.length) draw(where, label, into, unanswered, { retry: false, redraw: true, run, looked, settings, runLookup, drawnNow, redrawn, undrawn, published });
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
