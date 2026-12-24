/* What eval.mjs accepts and prints: counts held to the accepted ones, the drawing ledger, --diff and the report.
   Reached through eval.mjs only. */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { readHeldOut, readPanel } from './panel.mjs';
import { byCodePoint } from '../shared/output.mjs';
import { STORED_GAPS } from './stored-state.mjs';
import { UNDRAWN } from './geometry.mjs';
import { mechanismEntries, causes, leftLabel, fieldOf } from './eval-causes.mjs';
import { derivedOnly, isSame, unaccepted, isStrict, identifiedNote, unsaidNote, isSameApartFromForeign, isSameApartFromLibrary, notStrictOf, notStrictWhy, isSameApartFromSkipped, measuredIn } from './eval-compare.mjs';
import { roundLines } from './eval-legs.mjs';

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
  const measured = measuredIn(cs), out = [[leg, Object.fromEntries(measured.map(([c, x]) => [c, causes(x.rows, x.combinations)]))]];
  const left = measured.filter(([, x]) => x.left);
  if (left.length) out.push([`${leg} left`, Object.fromEntries(left.map(([c, x]) => [c, causes(x.left, x.combinations)]))]);
  // the strict count's causes: the rows', each gap's rows left to code, each rule's fields assisted
  const tagged = measured.filter(([, x]) => x.assisted);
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
   `folders` the scope. `waiversOf(folder)` gives its parity mapping's waivers, a variant's own under its name. Returns { leg: { met, judged, rows: { rule: n }, noKind, noFact: { kind: n }, unread, elsewhere, look, waived, failing: [folder],
   quality: { folder: { rule: n } } } }: `quality` holds each component read at every combination, {} where it breaks nothing;
   one with a combination unread is left out, its count unknown. Tested by test-eval.mjs. */
export async function accessibilityOf(readings, folders, contractOf = () => null, waiversOf = () => null) {
  const AX = await import('../parity/ax.mjs'), { a11yWaiver } = await import('../parity/waivers.mjs'), blocks = AX.blocks(), out = {};
  for (const [leg, dir] of Object.entries(readings)) {
    const o = out[leg] = { met: 0, judged: 0, rows: {}, noKind: 0, unread: 0, failing: [], noFact: {}, elsewhere: 0, look: 0, waived: 0, quality: {} };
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
      if (!r.a11y.some((x) => x.unread)) { const by = o.quality[f] = {}; for (const x of blocking) by[x.rule] = (by[x.rule] || 0) + 1; }
      if (!blocking.length) { o.met++; continue; }
      o.failing.push(f);
      for (const x of blocking) o.rows[x.rule] = (o.rows[x.rule] || 0) + 1;
    }
  }
  return out;
}
/* A leg's accessibility as rounds-ledger lines, one per set (ledgerSets, setLines), in the self line's shape: `sameSet` the
   components breaking no rule, `quality` each read one's findings by rule, which the land holds to the base's
   (reading-gate.mjs qualityWorse). `o` is accessibilityOf's of that leg, over every name in `sets`; `stale` the components
   whose reading today's inputs call stale: counted, their findings left out. A set with nothing read has no line. Pure. */
export const qualityLines = (label, o, { commit, date }, sets, stale = []) => setLines(sets, (names, set) => {
  const staleSet = names.filter((c) => stale.includes(c)).sort(byCodePoint), read = names.filter((c) => Object.hasOwn(o.quality, c) && !stale.includes(c)).sort(byCodePoint);
  if (!read.length) return [];
  return [{ commit, date, library: label, leg: 'a11y', ...(set && { set }), sameSet: read.filter((c) => !Object.keys(o.quality[c]).length), quality: Object.fromEntries(read.map((c) => [c, o.quality[c]])), measured: read.length, stale: staleSet.length, of: names.length, staleSet }];
});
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
    // (and what the compare took by a guess on a leg whose readings carry no tags, withGuesses: elsewhere the assisted count's)
    for (const [c, x] of m) for (const [rule, l] of Object.entries(x.guessed || {})) console.log(`  ${c}: assisted by ${rule}: ${l.join(', ')}`);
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
