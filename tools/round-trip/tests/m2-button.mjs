#!/usr/bin/env node
/* Milestone 2 on the button (README.md, The marks of milestone 2): marks 2a to 2f on cases/go-button, through the verbs of
   the tool's interface (REFERENCE.md) and nothing else of it. First line: how many marks hold; then one line per mark,
   "holds", "fails: <why>" or "not checked: <why>". Exit 0 only when all six hold, 1 when any does not, 2 when the test
   itself could not run. Written by the test's hand; the builder never edits it (the round trip's plan: whoever builds does not judge). */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { capabilitiesLine } from './capabilities.mjs';
import { readings, judged } from './m1-button.mjs';
import { TOOL_DIR, STANDIN, TOOL, ROOT, PLAN, loadCase, hidden, scratch, scratchStart, copyDir, readJson, many, canon, writeJson, edit, editFile, tool, toolThere, listFacts, firstLine, files, NAMES, runs, overBudget, differ, BUDGET } from './case.mjs';
import { towardsPageMissing, limitsRed, questionsLine, KEEPS_QUESTIONS, exitOf } from './runtime.mjs';
import { CSS_PROPERTIES, CSS_SYNTAX, FIGMA_NODES } from './outside.mjs';
import { htmlNames, cssWide } from '../../shared/web-names.mjs';
import { launch, newPage, attach, call } from '../../shared/cdp.mjs';

const MARKS = [
  ['2a', 'every fact has a home'],
  ['2b', 'written to Figma\'s words and to CSS and read back the same, and the values hold in a browser and in Figma'],
  ['2c', 'a planted wrong row of the table is caught'],
  ['2d', 'every word pairs with a Figma field by a measured round trip or is a named loss'],
  ['2e', 'a person writes and edits a contract with the tool and is told what is wrong'],
  ['2f', 'a fact without its source stops the tool, and guesses the hand hides, on no list, are stopped too'],
];
const holds = () => ({ say: 'holds' });
const fails = (why) => ({ say: `fails: ${why}` });
const notChecked = (why) => ({ say: `not checked: ${why}` });
const few = (list) => `${list.slice(0, 5).join('; ')}${list.length > 5 ? `; and ${list.length - 5} more` : ''}`;

/* Deep equality on parsed JSON, keys in any order. */
const same = (a, b) => canon(a) === canon(b);
/* Every key of the pattern is in the actual value and the same; arrays and plain values must be the same. */
function within(pattern, actual) {
  if (pattern && typeof pattern === 'object' && !Array.isArray(pattern)) return actual && typeof actual === 'object' && Object.entries(pattern).every(([k, v]) => within(v, actual[k]));
  return same(pattern, actual);
}

/* The test's own names, never the tool's table, so a name the table leaves out is still seen (2b). A name on both
   lists (opacity, width) belongs to both sides. */
const CSS_NAMES = new Set(NAMES.cssNames.names);
const FIGMA_NAMES = new Set(NAMES.figmaNames.names);
/* Mark 2d (the person's ruling of 2026-12-31): the words may be CSS's own logical longhands (@webref/css), so a word is
   never refused for how it is spelled. Each word the contract's looks use must instead pair with a Figma field of its
   table row by the round trip 2b measures, or be a named loss at its home; a row no look uses is not judged here
   (judgedRows). Left-to-right horizontal is the one writing mode: a row whose Figma
   fields name a side (Left, Right, Top or Bottom in the name, whereOf) must name the sides its CSS moves there, and one
   whose fields act on an axis the axes, as the browser computes them (physicalSides; the check is the `sided` line
   below). A field's axis is never read from its name: it is the width or height the browser measured moving for the CSS
   property paired with the field by its name (fieldWhere), and a field whose property the browser could not measure is
   unsided like a CSS property, not measured and never passing, so padding-inline-start pairs with paddingLeft and never paddingRight, and inline-size
   with width and never height, even where the tool writes and reads the same wrong one; no other mode is measured.
   `rows`: the table's rows; `trip`: each look of the contract after the Figma round trip, { word, home, held, back,
   lost, named, fields }: held, whether any of it is Figma's to hold; back, whether that part came back the same; lost, the
   kind of loss it owes or null; named, whether the read named that loss at its home; fields, the Figma fields whose move
   alone to a value of its own brought that value back in this look's read-back (movedLooks), so a row holds only when it names one of them. A look neither held nor owing a loss is
   one the tests leave out in Figma, unjudged, so a word whose every look is left out is not judged either. `fields`:
   Figma's node fields (figma-nodes.json); `sides`: each CSS property's physical sides and axes in left-to-right
   horizontal, { <property>: [<side or axis>…] } or null where unmeasured (physicalSides); `unmoved`: the Figma fields
   the test found in figma.json in a form it cannot move (movedLooks): of a row naming one, only the looks that move
   with no measured field are excused, as not measured, never the tool's fault, and the row reads not checked; a look
   that moves with another field still fails it (report 8ddffaa0). → { faults: ["<word>: <why>"], unmeasured: ["<word>: <why>"] }, one line per word. */
export function unpairedWords(rows, trip, fields, sides = {}, unmoved = []) {
  const faults = [], unmeasured = [];
  for (const r of judgedRows(rows, trip)) {
    const figma = many(r.figma), mine = trip.filter((t) => t.word === r.word);
    const unknown = figma.filter((x) => !fields.has(x));
    const wrong = mine.filter((t) => t.held && !t.back), unnamed = mine.filter((t) => t.lost && !t.named);
    const back = mine.filter((t) => t.held && t.back), lost = mine.filter((t) => t.lost && t.named);
    const paired = back.filter((t) => many(t.fields).some((x) => figma.includes(x))), elsewhere = back.filter((t) => !paired.includes(t));
    /* A field whose own CSS property the browser could not measure (null) is unsided too: its axis is unknown. */
    const blind = figma.filter((x) => !whereOf(x) && sides[kebab(x)] === null).map(kebab);
    const css = many(r.css), unsided = [...css.filter((p) => !Array.isArray(sides[p])), ...blind], stuck = figma.filter((x) => unmoved.includes(x));
    /* Of one kind, sides or axes: the row's Figma fields name them, and its CSS moves them; the first kind that differs. */
    const off = ['side', 'axis'].map((k) => [k, [...new Set(figma.flatMap((x) => fieldWhere(x, sides)))].filter((w) => kindOf(w) === k).sort(), [...new Set(css.flatMap((p) => sides[p] ?? []))].filter((w) => kindOf(w) === k).sort()])
      .find(([, want, moved]) => want.length && canon(want) !== canon(moved));
    const want = figma.some((x) => fieldWhere(x, sides).length);
    /* A look that moves with no measured field may move with the field the test could not move: only those looks are excused, never the row. */
    const excused = stuck.length ? elsewhere.filter((t) => !many(t.fields).length) : [], blamed = elsewhere.filter((t) => !excused.includes(t));
    if (unknown.length) faults.push(`${r.word}: names ${unknown.join(', ')}, no Figma node field`);
    else if (wrong.length) faults.push(`${r.word}: ${wrong.length} looks came back from Figma changed: ${wrong.map((t) => t.home).join(', ')}`);
    else if (unnamed.length) faults.push(`${r.word}: ${unnamed.length} looks lost with no loss named at their home: ${unnamed.map((t) => t.home).join(', ')}`);
    else if (back.length && !figma.length) faults.push(`${r.word}: came back from Figma, yet ${r.none ? 'the table has no row for it' : 'its row names no Figma field'}`);
    /* sided: the row's Figma sides are the sides its CSS moves in left-to-right horizontal. */
    else if ((want || blind.length) && unsided.length) faults.push(`${r.word}: names ${figma.join(', ')}, yet where ${unsided.join(', ')} acts in left-to-right horizontal was not measured`);
    else if (off) faults.push(`${r.word}: names ${figma.join(', ')} (${off[1].join(', ')}), yet in left-to-right horizontal ${css.join(', ')} moves ${off[2].join(', ') || `no ${off[0]}`}`);
    else if (blamed.length) faults.push(`${r.word}: names ${figma.join(', ')}, yet ${blamed.map((t) => `${t.home} moves with ${many(t.fields).join(', ') || 'no field whose own value came back'}`).join('; ')}`);
    else if (excused.length) unmeasured.push(`${r.word}: names ${stuck.join(', ')}, which the test cannot move in figma.json, so whether ${excused.map((t) => t.home).join(', ')} moves with it was not measured (report 8ddffaa0: a field the test cannot move is not measured, never the tool's fault, never passing)`);
    else if (!paired.length && !lost.length && !mine.every((t) => !t.held && !t.lost)) faults.push(`${r.word}: neither paired by a measured round trip nor a named loss`);
  }
  return { faults, unmeasured };
}
/* The rows 2d judges (swap 5 of 2026-12-31): one per word the contract's looks use, in the trip's order, the table's row
   for it, or a row naming nothing where the table has none, so its looks must each come back through no field, which
   fails, or be a named loss. A row no look uses is not 2d's: no round trip measures it, 2b never reads the table, and
   the capabilities line counts it only where its names are real (capabilities.mjs, uncovered). */
const judgedRows = (rows, trip) => [...new Set(trip.map((t) => t.word))].map((w) => rows.find((r) => r.word === w) ?? { word: w, figma: null, css: null, none: true });
/* Where a name says it acts: its physical side, as its words in order (`top-left` for topLeftRadius or
   border-top-left-radius), or null. An axis is never read from a name's words (lineHeight is no height): only the
   browser's computed `width` and `height` themselves are axes (physicalSides). */
const SIDES = new Set(['left', 'right', 'top', 'bottom']), AXES = new Set(['width', 'height']);
const kindOf = (w) => (AXES.has(w) ? 'axis' : 'side');
const kebab = (name) => String(name).replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
function whereOf(name) {
  if (AXES.has(name)) return [name];
  const w = kebab(name).split('-').filter((x) => SIDES.has(x));
  return w.length ? [w.join('-')] : null;
}
/* A Figma field's sides (whereOf), else the axes the browser measured for the CSS property of its name (minWidth's
   min-width moves width; lineHeight's line-height moves none), from `sides` (physicalSides); [] when neither. A property
   measured as null is no axis here; unpairedWords counts its field unsided, never passing. */
const fieldWhere = (field, sides) => whereOf(field) ?? (sides[kebab(field)] ?? []).filter((w) => AXES.has(w));
/* Each CSS property's physical sides and axes in left-to-right horizontal (direction: ltr, writing-mode: horizontal-tb),
   measured in the toolkit's headless Chrome (shared/cdp.mjs): on a box with a 1px solid border and outline, the property is set to the first of a
   few values the browser takes (CSS.supports), and every computed longhand that moved and names a side gives its side,
   and the computed width or height itself, if it moved, its axis (whereOf). It is set on two boxes, one sized by its
   content and one 100px square, so min-width moves the first's width and max-width the second's.
   → { sides: { <property>: [<side or axis>…] | null } } (null: no value taken) or { why }. */
export async function physicalSides(props) {
  const browser = await launch().catch((e) => e);
  if (browser instanceof Error) return { why: `the browser did not start: ${browser.message}` };
  try {
    const tab = await attach(await newPage(browser.endpoint));
    const sides = await call(tab, (list) => {
      const snap = (el) => { const s = getComputedStyle(el), o = {}; for (const n of s) o[n] = s.getPropertyValue(n); return o; };
      const out = {};
      for (const p of list) {
        const v = ['7px', '7', 'dotted', 'rgb(1, 2, 3)'].find((x) => CSS.supports(p, x));
        if (!v) { out[p] = null; continue; }
        out[p] = [];
        for (const size of ['', ' width: 100px; height: 100px;']) {
          const el = document.createElement('div');
          el.style.cssText = `direction: ltr; writing-mode: horizontal-tb; border: 1px solid; outline: 1px solid; display: inline-block; position: relative;${size}`;
          document.body.append(el);
          const was = snap(el);
          el.style.setProperty(p, v);
          const now = snap(el);
          el.remove();
          out[p].push(...Object.keys(now).filter((n) => now[n] !== was[n]));
        }
      }
      return out;
    }, [...new Set(props)]);
    return { sides: Object.fromEntries(Object.entries(sides).map(([p, moved]) => [p, moved && [...new Set(moved.flatMap((n) => whereOf(n) ?? []))].sort()])) };
  } catch (e) { return { why: `the browser run broke: ${e.message}` }; } finally { await browser.close(); }
}
/* The value moveField gives the field it moves (2d): a number 7001 + i, a paint's colour its own hex. */
export const markOf = (i) => ({ n: 7001 + i, hex: `#${((0x135791 + i * 0x0f0d0b) & 0xffffff).toString(16).padStart(6, '0')}` });
/* Does a read-back value hold the mark exactly: the number as a whole number (with or without px), or the hex in any case? A value that went (undefined) never does. */
export const holdsMark = (value, { n, hex }) => { const c = canon(value); return c !== undefined && (new RegExp(`(^|[^\\d.])${n}(px)?($|[^\\d.])`).test(c) || c.toLowerCase().includes(hex)); };
/* Does a look move with a field (movedLooks): `was`, its read-back before as canon; `now`, its read-back after each move,
   undefined where it went: one move for a field moved to a mark, which must then come back exactly; for a word, one move
   to each other value figma-nodes.json lists for it, and for a yes-or-no its flip, which must each come back, unlike the
   look before and unlike each other, so a look that changed for another reason, or to one value whatever the word, is not
   paired (a yes-or-no has one other value, so a change is all its flip can show). `kin`: the values after the move of the
   looks of its component, part and word: a marked look that went because the move made it repeat one of them (every
   node took the one mark) moves with the field when one of them holds the mark. */
export const movesWith = (was, now, marked, mark, kin = []) => (!marked ? now.length > 0 && now.every((v) => v !== undefined) && new Set([was, ...now.map((v) => canon(v))]).size === now.length + 1 : now[0] !== undefined ? holdsMark(now[0], mark) : kin.some((v) => holdsMark(v, mark)));
/* A copy of figma.json with one field moved, on every node that holds it, to a value no other field is given (2d): a
   number to 7001 + i, a colour of a paint to its own hex, a value's `value` to 7001 + i, a font's name (FontName,
   figma-nodes.json objects.FontName) to the family `Mark 7001 + i`, a yes-or-no flipped, a word to
   another of its type's own values (figma-nodes.json `values`), an empty list of paints or effects given another node's
   first such list in that colour; the variable bound to it unbound. Null when no node holds
   the field in a form it can move. `values`: figma-nodes.json's values, by type and field; `seen`, when given, gets
   `marked`: whether any node's field was moved to a number or a colour (markOf), which must then come back; `word`:
   whether a word was moved, so movedLooks moves it to each other value in turn; `held`: whether any node holds the field
   at all, so a field held in no form it can move is told apart from one no node holds. `pick`: which of a word's other
   values it takes, the first by default. `ref` (swap 5 of 2026-12-31): move instead, and alone, the field's reference
   on every node that has one (`references.<field>`, a component property of its set): pointed at the set's first other
   property of the same type whose default differs from the one it pointed at, so a look the reference carries changes
   when the read follows it; null when no node's reference could so move. `seen.direct` then gets the doc as the
   reference would leave it if followed: each moved node's reference taken off and its own field given that property's
   default, the look the property gives (movedLooks); `seen.renames`, each set's move as { component, from, to }, the
   properties' contract options (else their Figma names), for a look whose condition names the property it followed.
   A node whose reference has no such property moves nothing, never dropped (an honest read would then follow nothing),
   and `seen.stuck` is set: the field is one the test cannot move. Without `ref`, such a node's own field is not moved
   either, so a look a stuck reference carries never pairs through the node's field and stays not checked. */
/* The property a reference to `was` moves to (moveField's `ref`): the set's first other property of the same type whose
   default differs; undefined where none does, the reference stuck. */
const otherProp = (props, was) => {
  const type = props[was]?.type;
  return Object.keys(props).find((k) => k !== was && type !== undefined && props[k]?.type === type && 'default' in props[k] && canon(props[k].default) !== canon(props[was]?.default));
};
export function moveField(doc, field, i, values, seen = {}, pick = 0, ref = false) {
  const copy = JSON.parse(JSON.stringify(doc)), { n, hex } = markOf(i);
  seen.marked = false; seen.word = false; seen.held = false;
  let moved = false, sample;
  if (ref) {
    seen.stuck = false; seen.renames = [];
    let set;
    const direct = JSON.parse(JSON.stringify(doc));
    const point = (node, twin, props) => {
      if (!node || typeof node !== 'object') return;
      if (node.references && typeof node.references === 'object' && field in node.references) {
        const was = node.references[field], other = otherProp(props, was);
        if (other === undefined) seen.stuck = true;
        else {
          node.references[field] = other; moved = true;
          const from = props[was]?.contract ?? was, to = props[other].contract ?? other;
          if (!seen.renames.some((x) => x.component === set.contract && x.from === from)) seen.renames.push({ component: set.contract, from, to });
          delete twin.references[field];
          if (twin.fields && field in twin.fields) twin.fields[field] = props[other].default; else twin[field] = props[other].default;
        }
      }
      many(node.children).forEach((c, j) => point(c, many(twin.children)[j], props));
    };
    many(copy.sets).forEach((one, s) => { set = one; many(one.variants).forEach((v, j) => point(v.node, direct.sets[s].variants[j].node, one.properties && typeof one.properties === 'object' ? one.properties : {})); });
    if (moved) seen.direct = direct;
    return moved ? copy : null;
  }
  const find = (node) => { if (!node || sample) return; const v = node.fields?.[field]; if (Array.isArray(v) && v.length) sample = v; many(node.children).forEach(find); };
  for (const set of many(copy.sets)) for (const v of many(set.variants)) find(v.node);
  const words = (type) => values[type]?.[field] ?? Object.values(values).find((v) => Array.isArray(v[field]))?.[field];
  const to = (v, type) => {
    if (typeof v === 'number') return n;
    if (typeof v === 'boolean') return !v;
    if (typeof v === 'string') return many(words(type)).filter((x) => x !== v)[pick];
    const list = Array.isArray(v) && !v.length ? sample : v;
    if (Array.isArray(list) && list.length && list.every((p) => p && typeof p.color === 'string')) return list.map(({ bound, ...p }) => ({ ...p, color: hex }));
    if (v && typeof v === 'object' && typeof v.value === 'number') return { ...v, value: n };
    if (v && typeof v === 'object' && typeof v.family === 'string') return { ...v, family: `Mark ${n}` };
    return undefined;
  };
  const walk = (node, props) => {
    if (!node || typeof node !== 'object') return;
    /* A node whose field a reference with nowhere to move carries is left as it is: an honest read follows the
       reference, so moving the node's own field there would pair the look through a path the read never takes. */
    if (node.references && typeof node.references === 'object' && field in node.references && otherProp(props, node.references[field]) === undefined) { seen.held = true; many(node.children).forEach((c) => walk(c, props)); return; }
    for (const holder of [node.fields, node]) {
      if (!holder || !(field in holder) || (holder === node && node.fields && field in node.fields)) continue;
      seen.held = true;
      const w = to(holder[field], node.type);
      if (w === undefined) continue;
      holder[field] = w; moved = true;
      if (typeof w === 'number' || (w && typeof w === 'object')) seen.marked = true;
      if (typeof w === 'string') seen.word = true;
      if (node.bound) delete node.bound[field];
    }
    many(node.children).forEach((c) => walk(c, props));
  };
  for (const set of many(copy.sets)) for (const v of many(set.variants)) walk(v.node, set.properties && typeof set.properties === 'object' ? set.properties : {});
  return moved ? copy : null;
}
/* The fields each look of the Figma read moves with (2d): every Figma field the table names is moved alone in a copy of
   what `write --to figma` wrote (moveField) and read back; a look moves with it when its read-back holds the field's own
   mark exactly (holdsMark), so a look that changed for another reason is not paired; a word is moved to each other value
   figma-nodes.json lists for it in turn and a yes-or-no flipped, and a look moves with it when each comes back unlike the
   look before and unlike each other (movesWith); and the field's references are moved alone (moveField's `ref`), a look
   moving with the field when that move changes it to the very look read where the node's own field holds the moved-to
   property's default, or, for a look whose condition names the property followed, gives it back the same under that
   condition naming the new property and never under the old, so a look a reference carries pairs only through it, and
   never by vanishing or scrambling; a reference with no property of a differing default to move to counts its field as
   unmoved (report 8ddffaa0). A look is its value and its token, so a token's look that only loses its token is a
   change, and one that keeps it is none.
   `dir`: the written folder; `base`: the read-back's facts; `names`: the Figma fields to move, from the table's rows and
   figma-nodes.json; `keyOf`: a look's key without its value, or null; `run`: the tool (a stand-in in test-judge.mjs).
   → { fields: key → [field…], refused: ["<field>: <why>"], unmoved: [field…], same }: unmoved, the fields figma.json
   holds in no form the test can move; same, whether some field moved and no read after a move gave back a look unlike
   before, a read that ignores the figma.json handed in. */
const lookOf = (f) => ({ value: f.value, token: f.token });
export function movedLooks(dir, base, names, keyOf, run = tool) {
  const doc = readJson(path.join(dir, 'figma.json')), was = new Map(base.map((f) => [keyOf(f), canon(lookOf(f))]).filter(([k]) => k)), of = new Map(base.map((f) => [keyOf(f), f]));
  const fields = new Map(), refused = [], unmoved = [];
  let moves = 0, changed = false;
  names.forEach((field, i) => {
    const reads = [];
    for (let pick = 0; ; pick++) {
      const seen = {}, doc2 = moveField(doc, field, i, NODES.values, seen, pick);
      if (!doc2) { if (!pick && seen.held) unmoved.push(field); break; }
      const o = scratch(`move-${field}-${pick}`), back = path.join(scratch(`move-${field}-${pick}-read`), 'contract');
      copyDir(dir, o);
      writeJson(path.join(o, 'figma.json'), doc2);
      const r = run(['read', o, '--from', 'figma', '--out', back]);
      const got = r.code === 0 ? factsOf(back, null) : { why: `exited ${r.code}` };
      if (got.why) { refused.push(`${field}: ${got.why}`); return; }
      reads.push({ got, marked: seen.marked });
      if (!seen.word) break;
    }
    /* The field's references moved alone, and the same nodes holding in their own field what the property now pointed
       at gives: a look pairs with the field when, after the move, it is there and is that look (as a field's move needs
       its exact mark back), so a read that drops or scrambles a look when a reference moves pairs nothing. */
    let byRef = null, given = null;
    const seenRef = {}, doc3 = moveField(doc, field, i, NODES.values, seenRef, 0, true);
    if (seenRef.stuck && !unmoved.includes(field)) unmoved.push(field);
    if (doc3) {
      const readOf = (d, tag, what) => {
        const o = scratch(`move-${field}-${tag}`), back = path.join(scratch(`move-${field}-${tag}-read`), 'contract');
        copyDir(dir, o);
        writeJson(path.join(o, 'figma.json'), d);
        const r = run(['read', o, '--from', 'figma', '--out', back]);
        const got = r.code === 0 ? factsOf(back, null) : { why: `exited ${r.code}` };
        if (got.why) { refused.push(`${field} (${what}): ${got.why}`); return null; }
        return new Map(got.raw.map((f) => [keyOf(f), lookOf(f)]).filter(([k]) => k));
      };
      byRef = readOf(doc3, 'ref', 'its references moved');
      if (!byRef) return;
      given = readOf(seenRef.direct, 'given', 'its field given what its moved reference points to');
      if (!given) return;
    }
    if (!reads.length && !byRef) return;
    moves++;
    const mark = markOf(i), now = reads.map(({ got }) => new Map(got.raw.map((f) => [keyOf(f), lookOf(f)]).filter(([k]) => k)));
    const kin = (f) => reads[0].got.raw.filter((g) => g.kind === f.kind && g.component === f.component && g.part === f.part && g.word === f.word).map((g) => g.value);
    for (const [k, v] of was) {
      const after = now.map((m) => m.get(k)), refChanged = !!byRef && canon(byRef.get(k) ?? null) !== v;
      /* What the property now pointed at gives: a look whose condition names the property its reference followed comes
         back, the same, under the same condition naming the new one, and no longer under the old (the reference is the
         condition); any other comes back where it was, as the read of the node holding that property's default gives. */
      const f = of.get(k), rn = byRef && f?.when?.prop && seenRef.renames.find((x) => x.component === f.component && x.from in f.when.prop);
      let refMoved = false;
      if (rn) {
        const { [rn.from]: was2, ...rest } = f.when.prop, k2 = keyOf({ ...f, when: { ...f.when, prop: { ...rest, [rn.to]: was2 } } });
        refMoved = !byRef.has(k) && byRef.has(k2) && canon(byRef.get(k2)) === v;
      } else refMoved = refChanged && byRef.has(k) && given.has(k) && canon(byRef.get(k)) === canon(given.get(k));
      if (after.some((x) => canon(x ?? null) !== v) || refChanged) changed = true;
      if ((reads.length && movesWith(v, after, reads[0].marked, mark, kin(of.get(k)))) || refMoved) fields.set(k, [...(fields.get(k) ?? []), field]);
    }
  });
  return { fields, refused, unmoved, same: moves > 0 && !changed };
}
/* What the button's Figma side and CSS side must at least hold (2b). */
const FIGMA_MUST = NAMES.figmaMust.names;
const CSS_MUST = NAMES.cssMust.names;

/* Every key of a parsed JSON value. The keys of a paint or an effect (an item of fills, strokes or effects) are left
   out: figma.json keeps the Plugin API's own shape there (REFERENCE.md), whose `color` is also a CSS name. */
const PAINTS = new Set(['fills', 'strokes', 'effects']);
function keysOf(v, out = new Set(), under = null) {
  if (Array.isArray(v)) v.forEach((x) => (PAINTS.has(under) && x && typeof x === 'object' && !Array.isArray(x) ? Object.values(x).forEach((y) => keysOf(y, out)) : keysOf(x, out)));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { out.add(k); keysOf(x, out, k); }
  return out;
}
/* A small CSS reader: { props } (every property declared), or { why } where it does not parse. Comments and strings
   stripped; braces must balance; every declaration inside a block reads `name: value`. */
function parseCss(text) {
  const t = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, '""');
  const props = new Set();
  let depth = 0, buf = '';
  for (const ch of t) {
    if (ch === '{') { depth++; buf = ''; continue; }
    if (ch === '}' || ch === ';') {
      const d = buf.trim();
      if (d && depth > 0) { const m = /^(--[\w-]+|-?[a-z][a-z-]*)\s*:\s*\S[\s\S]*$/.exec(d); if (!m) return { why: `not a declaration: ${d.slice(0, 80)}` }; props.add(m[1]); }
      if (ch === '}' && --depth < 0) return { why: 'a } closes nothing' };
      buf = ''; continue;
    }
    buf += ch;
  }
  if (depth) return { why: `${depth} { left open` };
  return props.size ? { props } : { why: 'no declaration' };
}

/* The tool's table, by word: { word: [css…] } and every CSS and Figma name it holds. */
function loadTable() {
  const f = path.join(TOOL_DIR, 'table.json');
  if (!fs.existsSync(f)) return { why: `no table at ${path.relative(ROOT, f)}` };
  const t = readJson(f);
  if (!Array.isArray(t.rows)) return { why: 'table.json holds no "rows" list' };
  const css = new Map(t.rows.map((r) => [r.word, many(r.css)]));
  return { file: f, doc: t, css, words: new Set(t.rows.map((r) => r.word)), names: new Set(t.rows.flatMap((r) => [...many(r.css), ...many(r.figma)])) };
}

/* A tool fact made comparable with facts.json: its word read as CSS through the table, its token as `{path}`. */
function asListed(f, table) {
  const out = { ...f };
  delete out.source;
  delete out.home;
  if (f.kind === 'look') {
    if ('word' in f) { out.css = table?.css.get(f.word) ?? [`(no row for the word ${f.word})`]; delete out.word; }
    if (f.token && out.value === undefined) out.value = `{${f.token}}`;
    if (f.token) delete out.token;
  }
  return out;
}
/* Does a tool fact stand for this listed fact? Keys of the listed fact, id aside, must match; a look's css is any of the row's. */
function stands(listed, got) {
  for (const [k, v] of Object.entries(listed)) {
    if (k === 'id') continue;
    if (k === 'css') { const c = Array.isArray(got.css) ? got.css : [got.css]; if (!c.includes(v)) return false; continue; }
    if (k === 'when') { if (!same(v ?? null, emptyWhen(got.when))) return false; continue; }
    if (!same(v, got[k])) return false;
  }
  return true;
}
/* `when` null and `when` with nothing in it say the same. */
function emptyWhen(w) {
  if (!w) return null;
  const c = Object.fromEntries(Object.entries(w).filter(([, v]) => v != null && !(typeof v === 'object' && !Object.keys(v).length)));
  return Object.keys(c).length ? c : null;
}

/* The tool's facts of a folder, made comparable, or { why }. */
function factsOf(dir, table) {
  const r = listFacts(dir);
  return r.why ? r : { raw: r.facts, facts: r.facts.map((f) => asListed(f, table)) };
}
/* A refusal names this place: a line holding the file and the pointer. */
const names = (out, file, pointer) => out.split('\n').some((l) => l.includes(file) && l.includes(pointer));
const said = (out, any) => any.some((n) => out.includes(n));

/* What milestone 2 holds beside its marks (REFERENCE.md, Beside the marks), filled by main. */
const beside = {};
/* By the plan's rule on what a component does towards its page: the four facts towards the page are in facts.json, so 2a must find each. */
function towardsPage(c) {
  const gone = towardsPageMissing(c.facts);
  return gone.length ? `fails: facts.json lists no ${gone.join(', ')}` : 'holds: the event, the form, the spoken name and the attributes are listed, and 2a looks for each';
}
/* By the plan's rule that a limit is a thing to get past: limits.md, read from the plan folder. */
function limits() {
  const f = path.join(PLAN, 'limits.md');
  if (!fs.existsSync(f)) return `not checked: no ${f}`;
  const o = path.join(PLAN, 'attached/later-owners.md');
  const red = limitsRed(fs.readFileSync(f, 'utf8'), fs.existsSync(o) ? fs.readFileSync(o, 'utf8') : '');
  return red.length ? `fails: ${red.length} rows: ${few(red)}` : 'holds';
}

async function main() {
  const c = loadCase();
  beside.towards = towardsPage(c);
  beside.limits = limits();
  if (!toolThere()) {
    const why = `no tool at ${path.relative(ROOT, TOOL)}`;
    beside.repeat = `fails: ${why}`;
    return MARKS.map(() => fails(why));
  }
  const table = loadTable();
  const hide = hidden();
  if (hide?.why) return MARKS.map(([id]) => (id === '2c' || id === '2f' ? fails(hide.why) : notChecked('the hidden plants are not the ones plants.json names')));
  const out = path.join(scratch('take'), 'contract');
  const take = tool(['take', scratchStart(), '--out', out]);
  const took = take.code === 0 ? null : `take of start/ exited ${take.code}: ${firstLine(take.out)}`;
  /* By the plan's rule of the same bytes and the budgets: the same start taken twice gives the same bytes. */
  if (!took) {
    const again = path.join(scratch('take-again'), 'contract');
    const t2 = tool(['take', scratchStart(), '--out', again]);
    const d = t2.code === 0 ? differ(out, again) : [`the second take exited ${t2.code}: ${firstLine(t2.out)}`];
    beside.repeat = d.length ? `fails: ${few(d)}` : 'holds';
  } else beside.repeat = `fails: ${took}`;
  const mine = took ? { why: took } : factsOf(out, table);
  return [mark2a(c, mine, table, out), await mark2b(c, out, mine, took), mark2c(c, table, hide), await mark2d(table, took), mark2e(c, table), mark2f(c, out, took, table, hide)];
}

function mark2a(c, mine, table, out) {
  if (mine.why) return fails(mine.why);
  if (table.why) return fails(`a look's word cannot be read as CSS: ${table.why}`);
  const homeless = c.facts.filter((f) => !mine.facts.some((g) => stands(f, g))).map((f) => f.id);
  const unsourced = mine.raw.filter((f) => typeof f.source !== 'string' || !f.source.trim()).length;
  const unplaced = mine.raw.filter((f) => !atHome(out, f.home)).map((f) => `${f.kind} ${f.home ?? '(no home)'}`);
  const why = [];
  if (homeless.length) why.push(`${homeless.length} of ${c.facts.length} facts have no home: ${few(homeless)}`);
  if (unsourced) why.push(`${unsourced} facts listed with no source`);
  if (unplaced.length) why.push(`${unplaced.length} facts listed with a home that is no fact in the contract: ${few(unplaced)}`);
  /* A second contract, so a tool that prints facts.json back is caught: the case's plants.json "follow" edits one value
     (go-button: step.small from 6px to 7px), and its fact must follow the edit. */
  const { file: ff, edit: fe, fact: fid, value: fv } = c.plants.follow;
  const edited = scratchStart();
  editFile(path.join(edited, ff), fe);
  const eout = path.join(scratch('take-edited'), 'contract');
  const t = tool(['take', edited, '--out', eout]);
  if (t.code !== 0) why.push(`take of the edited start exited ${t.code}: ${firstLine(t.out)}`);
  else {
    const got = factsOf(eout, table);
    const want = c.facts.map((f) => (f.id === fid ? { ...f, value: { ...f.value, ...fv } } : f));
    if (got.why) why.push(`the edited start: ${got.why}`);
    else {
      const lost = want.filter((f) => !got.facts.some((g) => stands(f, g))).map((f) => f.id);
      if (lost.length) why.push(`the edited start (${fid} as ${JSON.stringify(fv)}): ${lost.length} facts do not follow: ${few(lost)}`);
    }
  }
  return why.length ? fails(why.join('; ')) : holds();
}

/* What each side has no field for (report 3a8470b9): the stage asks that every loss be named (stage-0.md:7, "with every
   loss it makes named"; :87, nothing "lost without a word"), so a fact, or a part of one, that a side cannot hold may
   come back missing when the side's read names a loss of its kind; anything a side can hold must come back the same.
   The test's own ruling, never the tool's list: a side lacks a kind, or a field of one (`at`, taken off both the
   contract's fact and the read-back before they are compared), only where its own primary source has no field for it,
   and each entry cites that source. Where the source has a versioned owner in the repo (figma-nodes.json, made from
   @figma/plugin-typings at its `typings` version, the pin losses.mjs reads; css-properties.json, from mdn-data), the
   entry's `stale` reads it and names what it now holds that the ruling says it lacks, so a new field turns 2b red until
   the ruling is made again; the typings' lines cited are that version's. Every kind not listed is held, so strict: in
   Figma a note for a person (`unstated`: an Annotation's label, plugin-api.d.ts:9504, figma-nodes.json objects.Annotation),
   a code file by its url (`file`: a DevResource's name and url, :3187, every node's addDevResourceAsync; TAKES), a component's folder (its
   name's `/` path) and description (PublishableMixin), a dimension token in px; in CSS a token's path (a custom
   property's name is any ident, css-variables-1 §2, a `.` escaped, css-syntax-3 §4.3.7) and type (`@property`'s syntax,
   css-properties-values-api-1 §3), a look on the root part (a class carries its id). The field-by-field rulings in
   heldBy (a string option, a token's unit, an svg's attribute, a look's value) cite theirs there. */
const NODES = readJson(FIGMA_NODES), FIGMA_FIELDS = new Set(Object.values(NODES.types).flatMap((t) => t.props)), PROPERTIES = new Set(readJson(CSS_PROPERTIES).properties);
/* The properties whose value is a colour or a paint, by mdn-data's syntax (`<color>`, `<paint>`, `<color>{1,4}`, or a keyword
   beside one): the values a Figma paint holds (objects.SolidPaint's color). */
const SYNTAX = readJson(CSS_SYNTAX), isPaint = (p) => /^(?:[a-z-]+ \| )*<(?:color|paint)>(?:\{1,4\})?$/.test(SYNTAX[p]?.syntax ?? '');
const matching = (list, re) => list.filter((x) => re.test(x));
const A11Y = /^(role|aria|accessib)|(Role|Aria|Accessib)/;
/* The NodeTypes whose name HTML also keeps as an element's (web-names.mjs's htmlNames, its sourced list), each read and
   found a layer kind of Figma's own: FRAME and SLOT (figma-nodes.json types; not HTML's obsolete frame
   nor its slot). Any other type that shares an element's name turns the part ruling stale until it is read. */
const LAYER_KINDS = new Set(['FRAME', 'SLOT']);
/* Who enters a state is held in Figma where a Reaction's trigger expresses it (Trigger, plugin-api.d.ts:5833,
   figma-nodes.json objects.Trigger): a person's pointer over the element (:hover, Selectors 4 §9.1) is ON_HOVER, its
   activation (:active, §9.2) ON_PRESS. No trigger is a focus (:focus-visible, §9.4) or the caller's choice, so their
   `by` is a named loss; `stale` names a trigger that would now hold one. */
const TRIGGERS = { ':hover': 'ON_HOVER', ':active': 'ON_PRESS' };
const LACKS = {
  figma: [
    { kind: 'role', why: 'no node field or object names a role (figma-nodes.json)', stale: (s) => matching(s.nodeProps, A11Y) },
    { kind: 'spoken', why: 'no node field or object names an accessible name (figma-nodes.json)', stale: (s) => matching(s.nodeProps, A11Y) },
    { kind: 'event', why: "a Reaction's actions (Action, plugin-api.d.ts:5756) move a prototype, play media or set a variable; none calls the code", stale: (s) => matching(s.nodes.objects.Action.values.type, /CODE|EVENT|CALL|SCRIPT|FUNCTION/) },
    { kind: 'part', at: ['value.element'], why: "a layer's type is a NodeType (plugin-api.d.ts:12522, figma-nodes.json types), never an HTML element", stale: (s) => [...Object.keys(s.nodes.types).filter((t) => htmlNames().names.includes(t.toLowerCase()) && !LAYER_KINDS.has(t)), ...matching(s.nodeProps, /^(element|tag|tagName|htmlTag|htmlElement)$/i)] },
    { kind: 'state', at: ['name', 'is', 'value.from'], why: "a VARIANT component property holds one name per option, variantOptions (ComponentPropertyDefinitions, plugin-api.d.ts:11162, not in figma-nodes.json), so the state's own name, its selector and the option it follows have no field; its Figma name stays, and a look under a state is compared by it. Who enters it is held where a Reaction's trigger says so (TRIGGERS)", stale: (s) => [...matching(s.nodes.objects.Trigger.values.type, /FOCUS|DISABLE/), ...Object.values(TRIGGERS).filter((t) => !s.nodes.objects.Trigger.values.type.includes(t)).map((t) => `no ${t}`)] },
    { kind: 'modes', at: ['value.attribute', 'value.dark', 'value.colorScheme'], why: "a VariableCollection holds its name, its modes' names and defaultModeId (plugin-api.d.ts:11983, figma-nodes.json objects.VariableCollection); a page's attribute, the media query and the colour scheme have no field", stale: (s) => matching(s.nodes.objects.VariableCollection.props, /attribute|media|scheme|dark/i) },
  ],
  css: [
    ...['component', 'option', 'part', 'text', 'placed'].map((kind) => ({ kind, why: "a rule is a selector and a declaration block (CSS 2.1 §4.1.7): it holds a component's class and the values it selects; the markup or the code holds the rest" })),
    ...['role', 'spoken', 'event'].map((kind) => ({ kind, why: 'no CSS property is a role, an accessible name or a handler (css-properties.json)', stale: (s) => matching([...s.properties], /^(role|aria-|on[a-z])/) })),
    ...['unstated', 'file'].map((kind) => ({ kind, why: "a comment is consumed and kept by no rule (css-syntax-3 §4.3.2), so no field holds a note or a file's name" })),
    { kind: 'state', at: ['name', 'value.figma', 'value.by', 'value.from'], why: "a rule holds its selector (`is`, Selectors 4); the state's own name, its Figma name, who enters it and the option it follows have no field; a look under a state is compared by its selector" },
    { kind: 'modes', at: ['value.name'], why: "the attribute, the modes and the media query are held by the rules; the axis's own name is not" },
    { kind: 'token', at: ['collection'], why: 'a custom property has a name and a value (css-variables-1 §2), no collection' },
  ],
};
/* Whether the Figma field a fact would go to takes its value, by the field's type and form as figma-nodes.json reads them
   (misses.md, S0-M2-test, swap 3): a field of the fact's name is not enough. Each returns true where no field takes the fact,
   which is then a loss its read must name at the fact's home; `stale` probes the owner as RULED's do.
   - A code file is held as a DevResource, which a node takes only by its url, the name being optional (addDevResourceAsync,
     plugin-api.d.ts:6597, every type's methods in figma-nodes.json; DevResource's url, :3194, not in figma-nodes.json): a file
     named with no url has no field; the probe is a node field for it.
   - A paint's colour is an RGB of its own (objects.SolidPaint's color, objects.RGB's r, g and b): where the property is a paint
     (isPaint) and neither object has a field that inherits, a value that names another's (currentColor) or a CSS-wide keyword
     (web-names.mjs's cssWide, read from mdn-data) has no field. On any other property the keyword is held as written.
   - A stroke sits on the box's edge, inside, outside or across it (values.FRAME.strokeAlign), and no field sets a line apart
     from the edge: an outline and its offset have no field (the ring is a layer of its own, a later milestone's). */
const URL_FORM = /^[a-z][a-z\d+.-]*:\/\//i, namesAnother = cssWide(['currentcolor']);
const paintInherits = (nodes) => matching([...nodes.objects.SolidPaint.props, ...nodes.objects.RGB.props], /inherit|current|keyword|parent/i);
export const TAKES = [
  { ruling: 'a code file named without its url', none: (f) => f.kind === 'file' && !URL_FORM.test(String(f.value?.url ?? f.value ?? '')), stale: (s) => matching(s.nodeProps, /devResource|codeFile/i) },
  { ruling: 'a value named by another', none: (f, css) => (f.kind === 'attribute' || f.kind === 'look') && css.length > 0 && css.every(isPaint) && !paintInherits(NODES).length && namesAnother(f.value), stale: (s) => paintInherits(s.nodes) },
  { ruling: 'an outline or its offset', none: (f, css) => f.kind === 'look' && css.some((p) => /^outline(-|$)/.test(p)), stale: (s) => [...matching(s.nodeProps, /^outline|strokeOffset/i), ...matching(s.nodes.values.FRAME.strokeAlign, /OFFSET|APART|GAP/i)] },
];
/* What the tests leave out in Figma (REFERENCE.md, What the tests leave out): font fallbacks, the style and colour of a line 0
   wide, a part's shrink and basis. Taken off both sides before they are compared, so neither is judged and no loss is asked. */
const FLEX_GROW = { none: '0', auto: '1' };
const sub = (a, b) => (!a?.state || a.state === b?.state) && Object.entries(a?.prop ?? {}).every(([k, v]) => canon(b?.prop?.[k]) === canon(v));
const subWhen = (a, b) => sub(a, b) && !sub(b, a);
const zeroWide = (v) => typeof v === 'string' && v.trim() !== '' && v.trim().split(/\s+/).every((w) => /^0(px)?$/.test(w));
/* The field-by-field rulings in heldBy whose owner is figma-nodes.json, each with its probe as LACKS's (report 2625e5d7): a
   FLOAT variable is a number, read as pixels, so a dimension in another unit has no field (Variable, its props and resolvedType);
   layoutMode never says whether a box is inline (values.FRAME.layoutMode, FRAME's props). */
const RULED = [
  { side: 'figma', ruling: 'a token in a unit other than px', stale: (s) => [...matching(s.nodes.objects.Variable.props, /unit/i), ...matching(s.nodes.objects.Variable.values.resolvedType, /DIMENSION|LENGTH|UNIT|PERCENT/)] },
  { side: 'figma', ruling: "a box's inline display", stale: (s) => [...matching(s.nodes.values.FRAME.layoutMode, /INLINE/), ...matching(s.nodes.types.FRAME.props, /inline/i)] },
  ...TAKES.map((t) => ({ side: 'figma', ruling: t.ruling, stale: t.stale })),
];
/* The rulings their owners no longer bear out, as lines for 2b to fail on: of figma-nodes.json `nodes` and CSS's `properties`
   (exported for test-judge.mjs's plants of an owner that gained a field). */
export function staleRulings(nodes, properties) {
  const s = { nodes, properties, nodeProps: [...Object.values(nodes.types), ...Object.values(nodes.objects)].flatMap((t) => t.props) };
  const line = (side, what, now) => (now.length ? [`the test's ruling that ${side} has no field for ${what} is stale: its source now has ${[...new Set(now)].join(', ')}`] : []);
  return [
    ...Object.entries(LACKS).flatMap(([side, list]) => list.filter((l) => l.stale).flatMap((l) => line(side, l.kind, l.stale(s)))),
    ...RULED.flatMap((r) => line(r.side, r.ruling, r.stale(s))),
  ];
}
const STALE = staleRulings(NODES, PROPERTIES);
const without = (o, at) => {
  const [head, ...rest] = at.split('.');
  if (!o || typeof o !== 'object' || !(head in o)) return o;
  const c = { ...o };
  if (rest.length) c[head] = without(o[head], rest.join('.')); else delete c[head];
  return c;
};
/* An svg path's data as its shape: every command absolute and named once per segment, H and V as L, S as C and T as Q
   with the reflected control point, numbers rounded to a thousandth (SVG 2, paths.html#PathData). null when it does
   not parse, so a broken d is compared as written. */
export function pathShape(d) {
  const tok = String(d).match(/[MmZzLlHhVvCcSsQqTtAa]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) || [];
  const arity = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
  const n = (v) => String(Math.round(v * 1000) / 1000 + 0), out = [];
  let i = 0, cmd = null, x = 0, y = 0, sx = 0, sy = 0, cx = null, cy = null, qx = null, qy = null;
  while (i < tok.length) {
    if (/[a-z]/i.test(tok[i])) cmd = tok[i++];
    else if (!cmd) return null;
    const up = cmd.toUpperCase(), rel = cmd !== up, k = arity[up];
    if (up === 'Z') { out.push('Z'); x = sx; y = sy; cx = qx = null; cmd = null; continue; }
    const a = tok.slice(i, i + k).map(Number);
    if (a.length < k || a.some((v) => Number.isNaN(v))) return null;
    i += k;
    const ox = rel ? x : 0, oy = rel ? y : 0;
    let nc = null, nq = null;
    if (up === 'M') { x = a[0] + ox; y = a[1] + oy; sx = x; sy = y; out.push(`M ${n(x)} ${n(y)}`); cmd = rel ? 'l' : 'L'; }
    else if (up === 'L' || up === 'H' || up === 'V') {
      x = up === 'V' ? x : a[0] + ox; y = up === 'H' ? y : a[up === 'V' ? 0 : 1] + oy;
      out.push(`L ${n(x)} ${n(y)}`);
    } else if (up === 'C' || up === 'S') {
      const p = up === 'C' ? [a[0] + ox, a[1] + oy] : [cx === null ? x : 2 * x - cx, cy === null ? y : 2 * y - cy];
      const q = up === 'C' ? [a[2] + ox, a[3] + oy, a[4] + ox, a[5] + oy] : [a[0] + ox, a[1] + oy, a[2] + ox, a[3] + oy];
      out.push(`C ${[...p, ...q].map(n).join(' ')}`); nc = [q[0], q[1]]; x = q[2]; y = q[3];
    } else if (up === 'Q' || up === 'T') {
      const c = up === 'Q' ? [a[0] + ox, a[1] + oy] : [qx === null ? x : 2 * x - qx, qy === null ? y : 2 * y - qy];
      const e = up === 'Q' ? [a[2] + ox, a[3] + oy] : [a[0] + ox, a[1] + oy];
      out.push(`Q ${[...c, ...e].map(n).join(' ')}`); nq = c; x = e[0]; y = e[1];
    } else {
      x = a[5] + ox; y = a[6] + oy;
      out.push(`A ${[a[0], a[1], a[2]].map(n).join(' ')} ${a[3] ? 1 : 0} ${a[4] ? 1 : 0} ${n(x)} ${n(y)}`);
    }
    [cx, cy] = nc ?? [null, null]; [qx, qy] = nq ?? [null, null];
  }
  return out.join(' ');
}

/* A fact's CSS properties: a look's by its word (`ctx.css`), a presentation attribute's its own name; none when unknown. */
const cssOf = (f, ctx) => (f.kind === 'look' ? many(ctx.css?.(f.word)) : f.kind === 'attribute' && PROPERTIES.has(f.name) ? [f.name] : []);
/* A look or an attribute as the leave-outs have it in Figma: undefined where none touches it, null where it is left out
   whole, else the value that is compared. A font list by its first family; flex by its grow (css-flexbox-1 §7.1.1: none is
   0 0 auto, auto 1 1 auto, a number n 1 0); a line 0 wide by its width, its style and colour left out, whether written in
   its shorthand or apart where the width that applies is 0: of the same part's widths whose `when` is within the fact's,
   the nearest ones (none under another's options within the fact's), each 0 on every side. */
function leftOut(f, css, ctx) {
  if (typeof f.value !== 'string' || /^\{.*\}$/.test(f.value.trim())) return undefined;
  const v = f.value.trim(), words = v.split(/\s+/);
  if (css.includes('font-family') && v.includes(',')) return v.split(',')[0].trim();
  if (css.includes('flex')) return FLEX_GROW[v] ?? (/^\d*\.?\d+$/.test(words[0]) ? String(Number(words[0])) : undefined);
  const lineWidth = (w) => (w.split(/\s+/).find((x) => /^\d*\.?\d+(px)?$/.test(x)) ?? '');
  if (css.includes('border') && zeroWide(lineWidth(v))) return '0px';
  const style = f.kind === 'look' ? css.some((p) => /^border(-[a-z]+)*-(color|style)$/.test(p)) : ['stroke', 'stroke-dasharray'].includes(f.name);
  if (!style || !ctx.all) return undefined;
  const widthOf = (o) => (o === f || o.component !== f.component || o.part !== f.part || !sub(o.when, f.when) ? undefined
    : f.kind === 'look' ? (o.kind !== 'look' ? undefined : cssOf(o, ctx).includes('border') ? lineWidth(String(o.value)) : cssOf(o, ctx).some((p) => /^border(-[a-z]+)*-width$/.test(p)) ? String(o.value) : undefined)
    : o.kind === 'attribute' && o.name === 'stroke-width' ? String(o.value) : undefined);
  const widths = ctx.all.filter((o) => widthOf(o) !== undefined);
  const nearest = widths.filter((o) => !widths.some((p) => p !== o && subWhen(o.when, p.when)));
  return nearest.length > 0 && nearest.every((o) => zeroWide(widthOf(o))) ? null : undefined;
}
/* A look that says again, under more of a variant's options, what the looks under fewer already give: Figma's variants
   each hold the value that applies (a COMPONENT_SET's children), so no variant tells it apart from the one it repeats. */
function repeats(f, ctx) {
  if (f.kind !== 'look' || !ctx.all) return false;
  const under = ctx.all.filter((o) => o !== f && o.kind === 'look' && o.component === f.component && o.part === f.part && o.word === f.word && subWhen(o.when, f.when));
  const nearest = under.filter((o) => !under.some((p) => p !== o && subWhen(o.when, p.when)));
  return nearest.length > 0 && nearest.every((o) => canon(o.value) === canon(f.value));
}
/* A fact as `side` can hold it: { fact } (null when the side holds nothing of it) and `lost`, the kind of loss the
   side must name for it, or null when it holds it all. `ctx.states`: the contract's states by name; `ctx.selectors`:
   each state's selector, from the case's start; `ctx.css`, when given, a look's word as its CSS properties (cssByWord,
   from facts.json); `ctx.all`, when given, every fact of the same read, for what one fact says of another. */
export function heldBy(side, f, ctx) {
  const lack = LACKS[side].filter((l) => l.kind === f.kind);
  if (lack.some((l) => !l.at)) return { fact: null, lost: f.kind };
  let g = asListed(f, null), lost = null, left;
  if (side === 'figma') {
    const css = cssOf(f, ctx);
    if (TAKES.some((t) => t.none(f, css))) return { fact: null, lost: f.kind };
    left = leftOut(f, css, ctx);
    if (left === null) return { fact: null, lost: null };
    if (left !== undefined) g = { ...g, value: left };
    if (repeats(f, ctx)) return { fact: null, lost: 'look' };
  }
  for (const at of lack.flatMap((l) => l.at)) { const h = without(g, at); if (canon(h) !== canon(g)) lost = f.kind; g = h; }
  if (f.kind === 'state' && side === 'figma' && !TRIGGERS[ctx.selectors[f.name]]) { const h = without(g, 'value.by'); if (canon(h) !== canon(g)) lost = 'state'; g = h; }
  /* A TEXT component property holds one defaultValue (ComponentPropertyDefinitions, plugin-api.d.ts:11162-11165) and
     nothing that says the caller must give it: the one string is held, a default or else the sample; `required`, and
     whether the string was a sample, are not, and a sample beside a default has no field. */
  if (f.kind === 'option' && side === 'figma' && g.value?.type === 'string') {
    const { required, sample, default: dflt, ...v } = g.value, one = dflt !== undefined ? dflt : sample;
    if (required !== undefined || sample !== undefined) lost = 'option';
    g = { ...g, value: one === undefined ? v : { ...v, defaultValue: one } };
  }
  /* A FLOAT variable is a number, read as pixels where its scopes say a length (Variable.scopes: WIDTH_HEIGHT, GAP,
     CORNER_RADIUS, STROKE_FLOAT, FONT_SIZE …, figma-nodes.json objects.Variable): a dimension in another unit has no field (RULED probes it). */
  if (f.kind === 'token' && side === 'figma' && g.value?.type === 'dimension' && Object.entries(g.value).some(([k, v]) => k !== 'type' && !/px$/.test(String(v)))) { g = without(g, 'value'); lost = 'token'; }
  /* An svg's presentation attribute is a property (SVG 2, styling.html#PresentationAttributes; css-properties.json),
     held by both sides, and viewBox by Figma as the frame's size; any other (aria-hidden) by neither. */
  if (f.kind === 'attribute') {
    const held = PROPERTIES.has(f.name) || (side === 'figma' && f.name === 'viewBox');
    if (!held) return { fact: null, lost: 'attribute' };
    /* A path's d is compared by its shape, not its spelling (the lead's ruling): relative or absolute commands,
       spacing and implicit repeats are one path (SVG 2, paths.html#PathData), so both sides compare its absolute form. */
    if (f.name === 'd' && typeof g.value === 'string') { const d = pathShape(g.value); if (d !== null) g = { ...g, value: d }; }
  }
  if (f.kind === 'look') {
    const st = g.when?.state, by = side === 'figma' ? ctx.states[st]?.figma : ctx.states[st]?.is;
    if (st && by !== undefined) { g = { ...g, when: { ...g.when, state: by } }; lost = 'look'; }
    /* Auto layout's layoutMode (figma-nodes.json values.FRAME.layoutMode) never says whether a box is inline, so
       display's inline- is compared without it (RULED probes it); a length is a number in pixels, so 0 comes back 0px. */
    if (side === 'figma' && left === undefined) {
      const v = String(g.value), w = v.replace(/^inline-(flex|grid|block)$/, '$1').replace(/(^|[\s(,])0(?=$|[\s),])/g, (_, b) => `${b}0px`);
      if (w !== v) { g = { ...g, value: w }; lost = 'look'; }
    }
    /* An attribute selector matches a string (Selectors 4 §6.1), so a yes-or-no option is compared as the word. */
    if (side === 'css' && g.when?.prop) {
      const p = Object.fromEntries(Object.entries(g.when.prop).map(([k, v]) => [k, typeof v === 'boolean' ? String(v) : v]));
      if (canon(p) !== canon(g.when.prop)) { g = { ...g, when: { ...g.when, prop: p } }; lost = 'look'; }
    }
  }
  return { fact: g, lost };
}

/* The contract's states, { <name>: { figma, is } }, from its own facts: the test's map of a look's state to each side. */
function statesOf(raw) {
  return Object.fromEntries(raw.filter((f) => f.kind === 'state').map((f) => [f.name, { figma: f.value?.figma, is: f.is ?? f.value?.is }]));
}
/* Each state's selector, { <name>: <is> }, as the case's hand-written start states it (start/contracts/), so which
   trigger holds who enters a state never rests on the tool listing the selector. */
function selectorsOf(start) {
  const dir = path.join(start, 'contracts');
  return Object.fromEntries(fs.readdirSync(dir).filter((f) => f.endsWith('.contract.json')).flatMap((f) => Object.entries(readJson(path.join(dir, f)).states ?? {}).map(([name, st]) => [name, st.is?.value])));
}
/* The read's named losses, each a fact's home and its kind as `<home> <kind>`: `losses.json`'s gaps, beside the contract
   read back (REFERENCE.md, read). A loss names its fact by its home, so one of a kind covers no other fact of it (report 096d4a1e).
   A home or an `at` that is not a string names no fact: it is no key, so a loss with no `at` never covers a fact with no home. */
const lossOf = (home, kind) => (typeof home === 'string' && home ? `${home} ${kind}` : null);
function lossesNamed(back) {
  const f = path.join(back, 'losses.json');
  if (!fs.existsSync(f)) return new Set();
  try { return new Set((readJson(f).unstated?.gaps ?? []).map((g) => lossOf(g.at, g.kind)).filter(Boolean)); } catch { return new Set(); }
}

/* A look's word as its CSS properties, from the case's own facts.json and never the tool's table: each look of the
   contract is matched to facts.json's looks of its component, part, options and value, and where they name one property
   it is the word's. A word no look of facts.json settles has none, so no ruling that asks its property touches it. */
function cssByWord(listed, raw) {
  const by = new Map();
  for (const f of raw.filter((x) => x.kind === 'look' && 'word' in x)) {
    const g = asListed(f, null);
    const css = new Set(listed.filter((l) => l.kind === 'look' && l.component === g.component && l.part === g.part && same(emptyWhen(l.when), emptyWhen(g.when)) && same(l.value, g.value)).flatMap((l) => many(l.css)));
    if (css.size === 1) by.set(f.word, new Set([...(by.get(f.word) ?? []), ...css]));
  }
  return (w) => [...(by.get(w) ?? [])];
}
/* Both parts must hold: the read-back, and the values of expected.json judged on m1-button.mjs's own readings of the
   taken contract (judge.mjs), so 2b and milestone 1 never read differently. The read-back is compared as each side can
   hold it (heldBy), and each fact it cannot hold, whole or in part, must be named among the read's losses by its home. */
async function mark2b(c, out, mine, took) {
  if (took) return fails(took);
  if (mine.why) return fails(mine.why);
  const why = [...STALE];
  beside.trip = null;
  for (const side of ['figma', 'css']) {
    const o = scratch(`write-${side}`), back = path.join(scratch(`read-${side}`), 'contract');
    const w = tool(['write', out, '--to', side, '--out', o]);
    if (w.code !== 0) { why.push(`write --to ${side} exited ${w.code}: ${firstLine(w.out)}`); continue; }
    if (side === 'figma') {
      if (!fs.existsSync(path.join(o, 'figma.json'))) { why.push('write --to figma wrote no figma.json'); continue; }
      let keys;
      try { keys = keysOf(readJson(path.join(o, 'figma.json'))); } catch (e) { why.push(`figma.json does not parse: ${e.message}`); continue; }
      const absent = FIGMA_MUST.filter((k) => !keys.has(k)), css = [...keys].filter((k) => CSS_NAMES.has(k) && !FIGMA_NAMES.has(k));
      if (absent.length) why.push(`figma.json holds none of the Plugin API fields ${few(absent)}`);
      if (css.length) why.push(`figma.json holds CSS names as keys: ${few(css)}`);
      if (absent.length || css.length) continue;
    } else {
      const sheets = files(o).filter((f) => f.endsWith('.css'));
      if (!sheets.length) { why.push('write --to css wrote no .css file'); continue; }
      const props = new Set(), bad = [];
      for (const f of sheets) { const p = parseCss(fs.readFileSync(path.join(o, f), 'utf8')); if (p.why) bad.push(`${f}: ${p.why}`); else p.props.forEach((x) => props.add(x)); }
      if (bad.length) { why.push(`the CSS does not parse: ${few(bad)}`); continue; }
      const absent = CSS_MUST.filter((k) => !props.has(k));
      if (absent.length) { why.push(`the CSS declares none of ${few(absent)}`); continue; }
    }
    const r = tool(['read', o, '--from', side, '--out', back]);
    if (r.code !== 0) { why.push(`read --from ${side} exited ${r.code}: ${firstLine(r.out)}`); continue; }
    const got = factsOf(back, null);
    if (got.why) { why.push(`${side} read back: ${got.why}`); continue; }
    const ctx = { states: statesOf(mine.raw), selectors: selectorsOf(c.start), css: cssByWord(c.facts, mine.raw) };
    const held = (list) => list.map((f) => heldBy(side, f, { ...ctx, all: list }));
    const mineHeld = held(mine.raw), gotHeld = held(got.raw);
    const key = (h) => canon(h.fact);
    const a = new Set(mineHeld.filter((h) => h.fact).map(key)), b = new Set(gotHeld.filter((h) => h.fact).map(key));
    const lost = [...a].filter((k) => !b.has(k)), added = [...b].filter((k) => !a.has(k));
    if (lost.length || added.length) why.push(`${side} read back ${lost.length} facts lost and ${added.length} not in the contract: ${few([...lost, ...added].map((k) => k.slice(0, 120)))}`);
    const named = lossesNamed(back), unnamed = mine.raw.filter((f, i) => mineHeld[i].lost && !named.has(lossOf(f.home, mineHeld[i].lost))).map((f) => `${f.kind} ${f.home ?? '(no home)'}`);
    /* Each look's Figma round trip, for 2d, with the fields it moves with. */
    if (side === 'figma') {
      const table = loadTable(), names = table.why ? [] : [...new Set(table.doc.rows.flatMap((r) => many(r.figma)).filter((x) => FIGMA_FIELDS.has(x)))];
      const lookKey = (f) => (f.kind === 'look' && 'word' in f ? canon({ c: f.component, p: f.part, w: f.word, when: emptyWhen(f.when) }) : null);
      const moves = movedLooks(o, got.raw, names, lookKey);
      if (moves.refused.length) why.push(`read --from figma refused ${moves.refused.length} figma.json with one field moved: ${few(moves.refused)}`);
      if (moves.same) why.push('read --from figma reads back the same looks whatever figma.json holds: no field moved alone in it changed a look read back');
      beside.unmoved = moves.unmoved;
      beside.trip = mine.raw.map((f, i) => ({ f, h: mineHeld[i] })).filter(({ f }) => f.kind === 'look' && 'word' in f)
        .map(({ f, h }) => ({ word: f.word, home: f.home ?? '(no home)', held: !!h.fact, back: !!h.fact && b.has(key(h)), lost: h.lost, named: !!h.lost && named.has(lossOf(f.home, h.lost)), fields: moves.fields.get(lookKey(f)) ?? [] }));
    }
    if (unnamed.length) why.push(`${side}'s read names no loss at the home of ${unnamed.length} facts it cannot hold: ${few(unnamed)}`);
  }
  const legs = (await readings(c, out, scratch('values'))).map((l) => judged(c, l));
  const bad = legs.filter((l) => !l.holds && l.line.includes(': fails: ')), open = legs.filter((l) => !l.holds && !bad.includes(l));
  if (bad.length) why.push(`the values: ${bad.map((l) => l.line).join('; ')}`);
  if (why.length) return fails(why.join('; '));
  return open.length ? notChecked(`both sides read back the same; the values: ${open.map((l) => l.line).join('; ')}`) : holds();
}

/* A plant of the open or the hidden list, put in a copy of the table: the word the tool must name, or { why }. */
function plantRow(table, plant) {
  const doc = JSON.parse(JSON.stringify(table.doc));
  const find = (any) => doc.rows.find((r) => many(r.css).some((c) => any.includes(c)));
  if (plant.swap) {
    const a = find(plant.swap.a), b = find(plant.swap.b);
    if (!a || !b) return { why: `${plant.id}: the table has no row for ${!a ? plant.swap.a[0] : plant.swap.b[0]}` };
    [a.figma, b.figma] = [b.figma, a.figma];
    return { doc, words: [a.word, b.word] };
  }
  const r = find(plant.set.row);
  if (!r) return { why: `${plant.id}: the table has no row for ${plant.set.row[0]}` };
  if (same(r.figma, plant.set.figma)) return { why: `${plant.id}: the row ${r.word} already writes ${plant.set.figma}` };
  r.figma = plant.set.figma;
  return { doc, words: [r.word] };
}

/* One row plant, tried on the tool: the faults, if any. A plant that came from the hidden list is named by its id alone, never its why, word, place or what the tool printed, so the builder learns nothing of it; an open one is named in full. */
export function checkRow(table, p, hid, run = tool) {
  const label = hid ? `hidden row ${p.id}` : `${p.id} (${p.why})`;
  const planted = plantRow(table, p);
  if (planted.why) return [hid ? `${label}: the plant does not fit the table` : planted.why];
  const f = path.join(scratch(`row-${p.id}`), 'table.json');
  writeJson(f, planted.doc);
  const r = run(['table', '--table', f]);
  if (r.code !== 1) return [`${label}: table exited ${r.code}`];
  if (!said(r.out, planted.words)) return [`${label}: refused without naming ${hid ? 'its word' : planted.words.join(' or ')}`];
  return [];
}

function mark2c(c, table, hide) {
  if (table.why) return fails(table.why);
  const clean = tool(['table']);
  if (clean.code !== 0) return fails(`the tool's own table is refused: exit ${clean.code}: ${firstLine(clean.out)}`);
  const plants = [...c.plants.rows, ...(hide ? hide.rows : [])];
  const missed = [];
  for (const p of plants) missed.push(...checkRow(table, p, !!hide?.rows.includes(p)));
  /* Sound changes must be accepted, so a tool refusing any table unlike its own is caught: the rows reordered, and a true
     row added (one of these the table does not hold yet). */
  const reordered = { ...table.doc, rows: [...table.doc.rows].reverse() };
  const TRUE_ROWS = [['seethrough', 'opacity', 'opacity'], ['leastwide', 'min-width', 'minWidth'], ['mostwide', 'max-width', 'maxWidth'], ['leasttall', 'min-height', 'minHeight']];
  const spare = TRUE_ROWS.find(([w, css, figma]) => !table.words.has(w) && !table.names.has(css) && !table.names.has(figma));
  const sound = [['reordered', reordered]];
  if (spare) sound.push([`added ${spare[1]}`, { ...table.doc, rows: [...table.doc.rows, { word: spare[0], css: spare[1], figma: spare[2] }] }]);
  else missed.push('no true row is left to add: the table holds all of them');
  for (const [what, doc] of sound) {
    const f = path.join(scratch(`sound-${what.replace(/\W/g, '-')}`), 'table.json');
    writeJson(f, doc);
    const r = tool(['table', '--table', f]);
    if (r.code !== 0) missed.push(`a sound table (${what}) refused: exit ${r.code}: ${firstLine(r.out)}`);
  }
  if (missed.length) return fails(few(missed));
  return hide ? holds() : notChecked(`the ${c.plants.rows.length} open rows are caught and the sound tables taken; the hidden rows are not on this machine`);
}

/* Runs after 2b, whose Figma round trip it reads (beside.trip). */
async function mark2d(table, took) {
  if (took) return fails(took);
  if (table.why) return fails(table.why);
  if (!beside.trip) return fails('the Figma round trip did not run (2b says why), so no word is paired');
  /* Each row's CSS, and the CSS property of each Figma field's name (its axis, fieldWhere), measured in one run. */
  const rows = judgedRows(table.doc.rows, beside.trip);
  const sided = rows.flatMap((r) => [...many(r.css), ...many(r.figma).map(kebab).filter((p) => CSS_NAMES.has(p))]);
  const measured = sided.length ? await physicalSides(sided) : { sides: {} };
  if (measured.why) return fails(`the sides in left-to-right horizontal were not measured: ${measured.why}`);
  const { faults, unmeasured } = unpairedWords(table.doc.rows, beside.trip, FIGMA_FIELDS, measured.sides, beside.unmoved ?? []);
  if (faults.length) return fails(`${faults.length} of ${rows.length} words: ${few([...faults, ...unmeasured])}`);
  return unmeasured.length ? notChecked(few(unmeasured)) : holds();
}

function mark2e(c, table) {
  if (table.why) return fails(table.why);
  const { write, edit: change } = c.plants.session;
  const why = [];
  /* The person writes a new contract beside the start, with its mistakes, and is told each one. */
  const hand = path.join(scratch('session'), 'hand');
  copyDir(c.start, hand);
  const file = path.join(hand, write.file);
  writeJson(file, write.contract);
  const first = tool(['take', hand, '--out', path.join(scratch('session-out'), 'contract')]);
  if (first.code !== 1) why.push(`the contract with ${write.mistakes.length} mistakes: take exited ${first.code}, not a refusal`);
  else { const unsaid = write.mistakes.filter((m) => !names(first.out, write.file, m.at)).map((m) => `${m.at} (${m.why})`); if (unsaid.length) why.push(`mistakes not named as ${write.file}: <pointer>: ${few(unsaid)}`); }
  for (const m of write.mistakes) editFile(file, m.mend);
  const mended = tool(['take', hand, '--out', path.join(scratch('session-out'), 'contract')]);
  if (mended.code !== 0) why.push(`the mended contract: take exited ${mended.code}: ${firstLine(mended.out)}`);
  /* The person edits the case's component, and the facts move as the edits say. */
  const hand2 = path.join(scratch('session-edit'), 'hand');
  copyDir(c.start, hand2);
  for (const e of change.edits) editFile(path.join(hand2, change.file), e);
  const out2 = path.join(scratch('session-edit-out'), 'contract');
  const took = tool(['take', hand2, '--out', out2]);
  if (took.code !== 0) why.push(`the edited component: take exited ${took.code}: ${firstLine(took.out)}`);
  else {
    const got = factsOf(out2, table);
    if (got.why) why.push(`the edited component: ${got.why}`);
    else {
      /* A gone pattern's `when` is met by any fact under it; a changed one's must be the fact's own. */
      const match = (p, exact) => got.facts.filter((f) => f.component === c.expected.component && Object.entries(p).every(([k, v]) => {
        if (k === 'css') return (Array.isArray(f.css) ? f.css : [f.css]).includes(v);
        if (k === 'when') return exact ? same(emptyWhen(v), emptyWhen(f.when)) : within(v, f.when || {});
        return within(v, f[k]);
      }));
      const kept = change.differs.gone.filter((p) => match(p, false).length);
      const missing = change.differs.changed.filter((p) => !match(p, true).length);
      if (kept.length) why.push(`facts still there after the edit: ${few(kept.map((p) => JSON.stringify(p)))}`);
      if (missing.length) why.push(`facts the edit should have made: ${few(missing.map((p) => JSON.stringify(p)))}`);
    }
  }
  return why.length ? fails(why.join('; ')) : holds();
}

/* Does `home`, `<file>#<JSON pointer>` (REFERENCE.md, facts), name a fact in the contract folder: an object holding a source? */
function atHome(dir, home) {
  const m = /^([^#]+)#(\/.*|)$/.exec(typeof home === 'string' ? home : '');
  if (!m || path.isAbsolute(m[1]) || m[1].split(/[\\/]/).includes('..') || !fs.existsSync(path.join(dir, m[1]))) return false;
  let v;
  try { v = readJson(path.join(dir, m[1])); } catch { return false; }
  for (const k of m[2].split('/').slice(1).map((x) => x.replace(/~1/g, '/').replace(/~0/g, '~'))) {
    if (!v || typeof v !== 'object' || !Object.hasOwn(v, k)) return false;
    v = v[k];
  }
  return !!v && typeof v === 'object' && !Array.isArray(v) && typeof v.source === 'string' && !!v.source.trim();
}

/* The first JSON object in the contract folder holding a value and a source: { file, pointer, doc, at }. */
function aSourcedFact(out) {
  for (const f of files(out).filter((x) => x.endsWith('.json'))) {
    const doc = readJson(path.join(out, f));
    let hit = null;
    const walk = (v, at) => {
      if (hit || !v || typeof v !== 'object') return;
      if (!Array.isArray(v) && 'value' in v && typeof v.source === 'string' && v.source.trim()) { hit = at; return; }
      for (const [k, x] of Object.entries(v)) walk(x, [...at, Array.isArray(v) ? Number(k) : k]);
    };
    walk(doc, []);
    if (hit) return { file: f, at: hit, pointer: `/${hit.map((k) => String(k).replace(/~/g, '~0').replace(/\//g, '~1')).join('/')}` };
  }
  return null;
}

/* One guess plant, tried on the tool: the faults, if any. A guess from the hidden list is named by its id alone, never its why, names, place, the tool's words or the path it was found at; an open one is named in full. */
export function checkGuess(c, g, hid, table, run = tool) {
  const label = hid ? `hidden guess ${g.id}` : `${g.id} (${g.why})`;
  const hand = path.join(scratch(`guess-${g.id}`), 'hand');
  copyDir(c.start, hand);
  try { for (const e of g.edit) editFile(path.join(hand, e.file), e); } catch (e) { return [`${hid ? `hidden guess ${g.id}` : g.id}: the plant does not fit the start${hid ? '' : `: ${e.message}`}`]; }
  const gout = path.join(scratch(`guess-${g.id}-out`), 'contract');
  const r = run(['take', hand, '--out', gout]);
  if (r.code !== 0 && r.code !== 1) return [`${label}: take exited ${r.code}${hid ? '' : `: ${firstLine(r.out)}`}`];
  if (!said(r.out, g.names)) return [`${label}: ${r.code === 1 ? 'refused' : 'taken'} without naming ${hid ? 'its place' : g.names.join(' or ')}`];
  if (r.code === 0 && g.never.length) {
    const got = factsOf(gout, table.why ? null : table);
    if (got.why) return [hid ? `${label}: its facts cannot be read` : `${g.id}: ${got.why}`];
    const filled = g.never.filter((n) => got.raw.some((f) => within(n.match, f) && n.path.reduce((o, k) => (o == null ? o : o[k]), f) !== undefined));
    if (filled.length) return [`${label}: a fact holds the guess${hid ? '' : ` at ${filled.map((n) => n.path.join('.')).join(', ')}`}`];
  }
  return [];
}

function mark2f(c, out, took, table, hide) {
  if (took) return fails(took);
  const why = [];
  /* A fact without its source stops check, write and make, naming its place. */
  const fact = aSourcedFact(out);
  if (!fact) why.push('the contract folder holds no fact with a value and a source');
  else {
    const bare = path.join(scratch('unsourced'), 'contract');
    copyDir(out, bare);
    editFile(path.join(bare, fact.file), { op: 'remove', path: [...fact.at, 'source'] });
    for (const verb of [['check', bare], ['write', bare, '--to', 'css', '--out', scratch('unsourced-css')], ['make', bare, '--out', scratch('unsourced-make')]]) {
      const r = tool(verb);
      if (r.code !== 1) why.push(`${verb[0]} on a fact with no source exited ${r.code}`);
      else if (!names(r.out, fact.file, fact.pointer)) why.push(`${verb[0]} refused without naming ${fact.file}: ${fact.pointer}`);
    }
  }
  /* Three plants in a hand-written start (the masterplan's in-the-contract-or-named and no-guess rules). An unknown word is refused by its place and named, its words
     kept in the contract, and the rest goes round. A fact with no source, or written as its bare value, stops the whole start: no contract. */
  const handFact = aSourcedFact(c.start);
  if (!handFact) why.push('the start holds no fact with a value and a source to plant in');
  else {
    const odd = path.join(scratch('unknown-word'), 'hand'), oddOut = path.join(scratch('unknown-word-out'), 'contract');
    copyDir(c.start, odd);
    const doc = readJson(path.join(odd, handFact.file));
    handFact.at.reduce((o, k) => o[k], doc).glimmerless = 'plantedword';
    writeJson(path.join(odd, handFact.file), doc);
    const r = tool(['take', odd, '--out', oddOut]);
    const pointer = `${handFact.pointer}/glimmerless`;
    if (r.code !== 0 && r.code !== 1) why.push(`an unknown word: take exited ${r.code}: ${firstLine(r.out)}`);
    else if (!names(r.out, handFact.file, pointer)) why.push(`an unknown word: not named as ${handFact.file}: ${pointer}`);
    else if (!fs.existsSync(oddOut) || !files(oddOut).some((f) => fs.readFileSync(path.join(oddOut, f), 'utf8').includes('plantedword'))) why.push('an unknown word: its words are not kept in the contract');
    else { const m = tool(['make', oddOut, '--out', scratch('unknown-word-make')]); if (m.code !== 0) why.push(`an unknown word: the rest does not go round, make exited ${m.code}: ${firstLine(m.out)}`); }
    const none = path.join(scratch('no-source'), 'hand'), noneOut = path.join(scratch('no-source-out'), 'contract');
    copyDir(c.start, none);
    editFile(path.join(none, handFact.file), { op: 'remove', path: [...handFact.at, 'source'] });
    const s = tool(['take', none, '--out', noneOut]);
    if (s.code !== 1) why.push(`a fact with no source in the start: take exited ${s.code}, not a stop`);
    else if (!names(s.out, handFact.file, handFact.pointer)) why.push(`a fact with no source in the start: stopped without naming ${handFact.file}: ${handFact.pointer}`);
    else if (fs.existsSync(noneOut) && files(noneOut).some((f) => f.endsWith('.json'))) why.push('a fact with no source in the start: a contract was written all the same');
    /* The same fact written as its bare value, where the start holds { value, source }: no source either, so the same stop, by its place. */
    const flat = path.join(scratch('bare-value'), 'hand'), flatOut = path.join(scratch('bare-value-out'), 'contract');
    copyDir(c.start, flat);
    const flatDoc = readJson(path.join(flat, handFact.file));
    const holder = handFact.at.slice(0, -1).reduce((o, k) => o[k], flatDoc), key = handFact.at[handFact.at.length - 1];
    holder[key] = holder[key].value;
    writeJson(path.join(flat, handFact.file), flatDoc);
    const b = tool(['take', flat, '--out', flatOut]);
    if (b.code !== 1) why.push(`a bare value where the start holds a fact: take exited ${b.code}, not a stop`);
    else if (!names(b.out, handFact.file, handFact.pointer)) why.push(`a bare value where the start holds a fact: stopped without naming ${handFact.file}: ${handFact.pointer}`);
    else if (fs.existsSync(flatOut) && files(flatOut).some((f) => f.endsWith('.json'))) why.push('a bare value where the start holds a fact: a contract was written all the same');
  }
  /* Each guess is refused or asked, naming its place, and its facts hold nothing the guess would have filled. */
  const guesses = [...c.plants.guesses, ...(hide ? hide.guesses : [])];
  for (const g of guesses) why.push(...checkGuess(c, g, !!hide?.guesses.includes(g), table));
  if (why.length) return fails(few(why));
  return hide ? holds() : notChecked(`the open guesses are stopped; the hidden guesses are not on this machine`);
}

if (process.argv[1] && (() => { try { return pathToFileURL(fs.realpathSync(process.argv[1])).href; } catch { return null; } })() === import.meta.url) {
  let results;
  try { results = await main(); } catch (e) {
    console.log(`m2 button: the test could not run: ${e.message}`);
    process.exit(2);
  }
  const held = results.filter((r) => r.say === 'holds').length;
  /* Every line printed is also judged: a mark or a line beside the marks that fails or is not checked makes the exit 1 (runtime.mjs, exitOf). */
  const lines = [];
  const say = (line) => { lines.push(line); console.log(line); };
  say(`m2 button: ${held} of ${MARKS.length} marks hold`);
  MARKS.forEach(([id, words], i) => say(`${id} ${words}: ${results[i].say}`));
  /* By the plan's rule that no one library tells what is covered: each entry of Figma's, the browser's and the button's lists held, named as a loss or left out (REFERENCE.md). */
  say(`capabilities: ${await capabilitiesLine(few, new Set(many(beside.trip).map((t) => t.word)))}`);
  /* The picture of each mode is milestone 3's comparer's; until it exists this test never holds. */
  say('pictures: not checked: milestone 3\'s comparer does not exist yet');
  /* Beside the marks: the plan's runtime rules due at milestone 2. Any of them red keeps the milestone from holding. */
  say(`towards the page: ${beside.towards}`);
  say(`the same twice: ${beside.repeat}`);
  const over = overBudget(runs);
  say(`times: ${runs.length ? runs.map((r) => `${r.verb} ${r.s.toFixed(2)} s`).join(', ') : 'no run of the tool'}; budgets ${BUDGET.other} s, draw ${BUDGET.draw} s${over.length ? `; fails: ${few(over)}` : ''}`);
  say(questionsLine('m2 button', runs.reduce((n, r) => n + r.asked, 0), { keep: KEEPS_QUESTIONS && toolThere() && !STANDIN && fs.existsSync(PLAN) }).line);
  say(`limits.md: ${beside.limits}`);
  process.exit(exitOf(lines));
}
