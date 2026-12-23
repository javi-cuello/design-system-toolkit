#!/usr/bin/env node
/*
 * node tools/component-contract/test-walk-keys.mjs — every key the snapshot's walk writes is declared to parity (adapt.mjs
 * SPEC_KEYS) and read by the Figma leg's drawing, or listed below as not drawn, with why.
 *
 * The store (store.cjs writeLibrary) keeps every one of those keys, so none is dropped between the walk and the
 * stored spec while its declaration lives on.
 *
 * A class fixed four times, each found late by a live redraw: the walk gained a key and a writer or the key list missed
 * it (exposed 0.93.0, strokesInLayout 0.104.0, a set's auto layout 0.102.0, nested instances 0.111.0). The walk's keys
 * are read from its code (spec-keys.mjs walkKeys), never from a project's stored snapshot, so a key is held here the day
 * it is written.
 *
 * "Read by the drawing" means a file to-figma.mjs runs, in this folder, names the key (`.key` or `'key'`): derive.cjs
 * turns a spec into a contract, to-figma.mjs draws it, geometry.mjs holds the drawing to the spec. A name is a weak
 * proof: a key named for another reason (a Figma field of the same name, `fontSize`) passes, and what the drawing then
 * does with it is test-to-figma's and offline-figma's to show. What it catches is the key no drawing code names at all.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { walkKeys } from '../parity/spec-keys.mjs';
import { SPEC_KEYS } from '../parity/adapt.mjs';
import { importClosure } from '../shared/import-closure.mjs';
import { codeFiles } from './offline-figma.mjs';
import { heldAside } from './geometry.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const store = createRequire(import.meta.url)('../snapshot/store.cjs');

/* Keys the walk writes that the Figma leg deliberately does not read, each with why. A key on this list the walk no
   longer writes, or the drawing now reads, fails: the list says what is true today. */
const NOT_DRAWN = {
  // the picture is copied whole from the library's own layer (to-figma.mjs imageOf), its own turn inside the frame with it
  fillRotation: 'an image fill\'s own turn, carried by the picture the drawing copies from the library',
  // Dev Mode annotations are notes to a builder, listed by the store (store.cjs) and the docs; the drawing writes none
  notes: 'a designer\'s Dev Mode annotations: behaviour to build, never drawn',
  // recorded since snapshot 0.135.0 for a translator, which reads a value or says it is missing
  exports: 'a layer\'s export settings: what an export of it makes, nothing the drawing draws',
  // recorded since snapshot 0.153.0 for a reader that types a property or counts another library's variants
  propTypes: 'each property\'s type: the component\'s own, which the drawing\'s instance has from its main',
  propValues: 'the values of two properties of one name: the drawing sets a property by its name, which holds the last',
  instanceOfVariants: 'how many variants another library\'s set has: that library\'s, never this drawing\'s',
};

/* Keys of NOT_DRAWN the drawing gives back all the same, so the comparison holds them, each with how. Every other key it
   lists is one geometry.mjs sets aside or never compares (heldAside): a key the drawing never draws and the comparison
   holds is a row on every redraw of a library that records it (2026-12-12: snapshot 0.135.0's scale factor, a set's
   bindings and the modes' ids, one library's redraw from 30 the same to 11). */
const CARRIED = {
  fillRotation: 'the picture the drawing copies from the library\'s own layer carries its turn, so the drawing reads back the same',
};

/* Keys the walk writes that derive.cjs (and the files it runs) never reads, so no contract carries them, each with why. A
   key on this list the walk no longer writes, or derive reads now, fails. */
const NOT_DERIVED = {
  cut: 'a layer whose children the walk did not read: read by the screens leg compare from the stored tree, a mark of the read, never of the design',
  fillRotation: 'an image fill\'s own turn: the drawing copies the picture whole from the library\'s layer, so no contract states it',
  outline: 'a digest of a vector\'s paths, kept to tell a changed shape from a same one; the contract holds the paths themselves',
  place: 'a variant\'s place in its set\'s arrangement, which is the library\'s: a drawing that invents a grid of its own is wrong (code.js, the set\'s own layout)',
  exports: 'a layer\'s export settings (0.135.0): what an export of it makes, no part of how a component looks or behaves',
  variables: 'a screen\'s table of the variables its layers name, by id and key (0.135.0): the contract names a binding by its token name',
  propTypes: 'each instance property\'s type (0.153.0): the contract states the values set, by the name they are held under',
  propValues: 'the values of two properties of one name (0.153.0): the contract states a property by its name, which holds the last',
  instanceOfVariants: 'how many variants another library\'s set has (0.153.0): that library\'s fact, for a count of its variants in use',
};

/* The drawing's code: offline-figma.mjs, to-figma.mjs and every file of this folder they run, comments taken out. */
function drawingSource() {
  // (the files the drawing's own code key holds, offline-figma.mjs codeFiles: eval.mjs left out, which lends the drawing
  // the panel's list only, so the code readers it reaches never read as drawing code)
  return codeFiles()
    .filter((f) => path.dirname(f) === HERE && /\.[cm]?js$/.test(f))
    .map((f) => fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|\s)\/\/.*$/gm, '$1'))
    .join('\n');
}

// a read of the key, never a write alone: `.k` not followed by an assignment, or `'k'` (an `in` test, a field list)
const names = (src, k) => new RegExp(`\\.${k}\\b(?!\\s*(?:=(?![=>])|\\|\\|=|\\?\\?=|&&=))|['"\`]${k}['"\`]`).test(src);

/* The code derive.cjs runs (the files of this folder and the snapshot and parity ones it requires), comments taken out:
   the contract is built from the stored spec by it alone, so a key it never names is dropped between the two. */
function deriveSource() {
  return importClosure([path.join(HERE, 'derive.cjs')])
    // (derive.cjs and the files of this folder that build the contract: to-code and css write code from it, official reads one)
    .filter((f) => path.dirname(f) === HERE && /\.[cm]?js$/.test(f) && !['to-code.mjs', 'css.mjs', 'official.mjs'].includes(path.basename(f)))
    .map((f) => fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|\s)\/\/.*$/gm, '$1'))
    .join('\n');
}

/* One line per key the walk writes that parity has no declaration for or the drawing never reads, per key inside a
   value it writes that parity has no declaration for (read through its parent by the drawing), and per stale entry
   of the not-drawn list. */
function walkGaps({ keys, nested }, declared, drawing, notDrawn = NOT_DRAWN, derived = null, notDerived = NOT_DERIVED, aside = heldAside, carried = CARRIED) {
  const out = [];
  for (const k of [...keys].sort()) {
    if (!(k in declared)) out.push(`${k}: the walk writes it and SPEC_KEYS (tools/parity/adapt-keys.mjs) does not declare it: add the rule that reads it, or the reason none can`);
    if (!names(drawing, k) && !(k in notDrawn)) out.push(`${k}: the walk writes it and the Figma leg never reads it: draw it (derive.cjs, to-figma.mjs), or list it in NOT_DRAWN (test-walk-keys.mjs) with why`);
  }
  if (derived != null) {
    for (const [k, why] of Object.entries(notDerived)) if (String(why).trim().length < 20) out.push(`${k}: listed as not derived with no reason (at least 20 characters): say why no contract carries it`);
    for (const k of [...keys].sort()) if (!names(derived, k) && !(k in notDerived)) out.push(`${k}: the walk writes it and derive.cjs never reads it, so no contract carries it: read it there, or list it in NOT_DERIVED (test-walk-keys.mjs) with why`);
    for (const k of Object.keys(notDerived).sort()) {
      if (!keys.has(k)) out.push(`${k}: listed as not derived, and the walk no longer writes it: take it off NOT_DERIVED`);
      else if (names(derived, k)) out.push(`${k}: listed as not derived, and derive reads it now: take it off NOT_DERIVED`);
    }
  }
  for (const k of [...nested].sort()) if (!(k in declared)) out.push(`${k}: the walk writes it inside a value and SPEC_KEYS (tools/parity/adapt-keys.mjs) does not declare it`);
  for (const k of Object.keys(notDrawn).sort()) {
    if (!keys.has(k)) out.push(`${k}: listed as not drawn, and the walk no longer writes it: take it off NOT_DRAWN`);
    // (geometry.mjs naming a key to set it aside is no read by the drawing)
    else if (names(drawing, k) && !aside(k)) out.push(`${k}: listed as not drawn, and the drawing reads it now: take it off NOT_DRAWN`);
    if (keys.has(k) && !aside(k) && !(k in carried)) out.push(`${k}: listed as not drawn, and geometry.mjs compares it, so a library that records it is a row on every redraw: set it aside there (UNDRAWN, heldAside), or list in CARRIED (test-walk-keys.mjs) how the drawing gives it back`);
  }
  for (const k of Object.keys(carried).sort()) if (!(k in notDrawn)) out.push(`${k}: listed as carried and not as not drawn: take it off CARRIED`);
  return out;
}

let n = 0;
const ok = (name, cond, why) => { n++; assert.ok(cond, why ? `${name}\n${why}` : name); console.log('ok', name); };
const throws = (f, re) => { try { f(); return false; } catch (e) { return re.test(e.message); } };

const code = fs.readFileSync(path.join(HERE, '../../plugins/design-system-snapshot/code.js'), 'utf8');
const walked = walkKeys(code);
const { keys } = walked;
const drawing = drawingSource();
const derived = deriveSource();
// a planted line right after walk's record is made, and one at the end of a helper's body
const inWalk = (line) => code.replace(/(async function walk\([^]*?const o = \{[^{}]*\};)/, `$1\n${line}\n`);
const atEnd = (fn, line) => code.replace(new RegExp(`(function ${fn}\\([^]*?\\n)\\}\\n`), `$1${line}\n}\n`);

// the four keys the class was fixed for, each written by a helper walk hands its record to (autoLayout, strokeOf) or
// in walk itself, and a key a caller sets on what walk returns (a variant's place in its set)
ok('the walk\'s keys are read from its code, its helpers\' and its callers\' included', ['exposed', 'strokesInLayout', 'layout', 'crossGap', 'firstOnTop', 'overrides', 'minWidth', 'place'].every((k) => keys.has(k)), [...keys].join(' '));
ok('keys inside a value are read from the literal, the local and the function that makes it', ['start', 'windingRule', 'blur', 'spread', 'blurType', 'bound'].every((k) => walked.nested.has(k)), [...walked.nested].join(' '));

// failing first: a key planted in the walk and one in a helper are found, and each is a gap on both sides
{
  const planted = inWalk("o.zzPlanted = 1; // o.zzComment = 1;\nconst said = 'o.zzString = 1';")
    .replace(/(function autoLayout\([^]*?return o;)/, (m) => m.replace(/return o;$/, 'o.zzHelper = 2; return o;'));
  const got = walkKeys(planted);
  ok('a key planted in the walk or a helper it hands its record to is written; one in a comment or a string is not', got.keys.has('zzPlanted') && got.keys.has('zzHelper') && !got.keys.has('zzComment') && !got.keys.has('zzString'));
  const gaps = walkGaps(got, SPEC_KEYS, drawing);
  ok('a planted key is a gap on both sides, by name', gaps.filter((l) => l.startsWith('zzPlanted:')).length === 2 && gaps.filter((l) => l.startsWith('zzHelper:')).length === 2, gaps.join('\n'));
  ok('declared and read, it is no gap', walkGaps(got, { ...SPEC_KEYS, zzPlanted: { rule: 'x' }, zzHelper: { rule: 'y' } }, drawing + 'c.zzPlanted; c.zzHelper').filter((l) => l.startsWith('zz')).length === 0);
  ok('a write alone is no read', walkGaps(got, { ...SPEC_KEYS, zzPlanted: { rule: 'x' } }, drawing + ' c.zzPlanted = 1;').some((l) => /^zzPlanted: .*never reads/.test(l)));
}
// a helper handed the record at any place, under any name, and the helpers it hands it on to
{
  const planted = inWalk('zzOne(c, o); zzTwo(n, o, 3);') + '\nfunction zzOne(c, rec) { rec.zzFirst = 1; zzThree(rec); }\nfunction zzTwo(n, r, x) { r.zzSecond = x; }\nfunction zzThree(deep) { deep.zzDeep = 1; }\n';
  const got = walkKeys(planted).keys;
  ok('a helper handed the record at any place is followed, and its own helpers', ['zzFirst', 'zzSecond', 'zzDeep'].every((k) => got.has(k)));
}
ok('a key inside a value a helper returns is a nested key, and a gap until declared', (() => {
  const got = walkKeys(atEnd('effectLayer', '  return { type: x.type, zzInner: 1 };'));
  return got.nested.has('zzInner') && walkGaps(got, SPEC_KEYS, drawing).some((l) => /^zzInner: .*inside a value/.test(l));
})());
ok('a key set on a value after it is made is one the walk writes', walkKeys(code.replace('more.source = source;', 'more.zzSource = source;')).nested.has('zzSource'));
ok('a write the reading cannot follow throws: a computed key, a literal merged in', throws(() => walkKeys(inWalk("o[k] = 1;")), /cannot read/) && throws(() => walkKeys(inWalk('Object.assign(o, { zz: 1 });')), /cannot read/));
ok('a slash after return is a regular expression, so a quote inside it hides no write after it', walkKeys(inWalk("const t = (y) => { return /'/.test(y); }; o.zzAfter = 1;")).keys.has('zzAfter'));
// failing first: a key the drawing names and parity declares, which derive never reads, is a gap
{
  const got = walkKeys(inWalk('o.zzUnderived = 1;'));
  const gaps = walkGaps(got, { ...SPEC_KEYS, zzUnderived: { rule: 'x' } }, drawing + ' c.zzUnderived', NOT_DRAWN, derived);
  ok('a planted key declared and drawn but never read by derive is a gap, by name', gaps.filter((l) => l.startsWith('zzUnderived:') && /derive\.cjs never reads/.test(l)).length === 1, gaps.join('\n'));
  ok('read by derive, or listed with why, it is no gap', walkGaps(got, { ...SPEC_KEYS, zzUnderived: { rule: 'x' } }, drawing + ' c.zzUnderived', NOT_DRAWN, derived + ' n.zzUnderived').every((l) => !l.startsWith('zzUnderived:'))
    && walkGaps(got, { ...SPEC_KEYS, zzUnderived: { rule: 'x' } }, drawing + ' c.zzUnderived', NOT_DRAWN, derived, { ...NOT_DERIVED, zzUnderived: 'a planted key the test lists' }).every((l) => !l.startsWith('zzUnderived:')));
  const stale = walkGaps(walked, SPEC_KEYS, drawing, NOT_DRAWN, derived + ' n.place', { ...NOT_DERIVED, zzGone: 'retired' });
  ok('a not-derived entry with no reason, or a one-word one, is a gap', ['', '  ', 'later'].every((why) => walkGaps(walked, SPEC_KEYS, drawing, NOT_DRAWN, derived, { ...NOT_DERIVED, place: why }).some((l) => /^place: .*no reason/.test(l))));
ok('a not-derived entry the walk no longer writes, or derive reads now, is stale', stale.some((l) => /^zzGone: .*no longer writes/.test(l)) && stale.some((l) => /^place: .*derive reads it now/.test(l)), stale.join('\n'));
}
ok('a not-drawn entry the walk no longer writes, or the drawing reads now, is stale', (() => {
  const gaps = walkGaps(walked, SPEC_KEYS, drawing + ' e.fillRotation', { ...NOT_DRAWN, zzGone: 'retired' });
  return gaps.some((l) => /^zzGone: .*no longer writes/.test(l)) && gaps.some((l) => /^fillRotation: .*reads it now/.test(l));
})());
// failing first: a key listed as not drawn that the comparison still holds is a row on every redraw (snapshot 0.135.0)
ok('a not-drawn key geometry compares is a gap, unless it sets it aside or the drawing carries it', (() => {
  const none = () => null;
  const held = walkGaps(walked, SPEC_KEYS, drawing, NOT_DRAWN, null, NOT_DERIVED, none);
  // (modeIds and scaleFactor left the list once the drawing drew them by id, S2 NG-d: derive's records hand them to it)
  return ['exports', 'notes'].every((k) => held.some((l) => l.startsWith(`${k}: `) && /geometry\.mjs compares it/.test(l)))
    && !held.some((l) => l.startsWith('fillRotation: '))
    && walkGaps(walked, SPEC_KEYS, drawing, NOT_DRAWN, null, NOT_DERIVED, heldAside, {}).some((l) => /^fillRotation: .*geometry\.mjs compares it/.test(l))
    && walkGaps(walked, SPEC_KEYS, drawing, NOT_DRAWN, null, NOT_DERIVED, heldAside, { ...CARRIED, zzCarried: 'x' }).some((l) => /^zzCarried: .*take it off CARRIED/.test(l));
})());

/* A variant carrying every key the walk writes, written by the store as a snapshot is (writeLibrary) and read back as
   every reader reads it (readSpecs): a key the store dropped would leave its declaration standing over a key no stored
   spec can carry. */
function stored(node) {
  const P = store.paths(fs.mkdtempSync(path.join(os.tmpdir(), 'walk-keys-')));
  const tokens = { _meta: { file: 'UI', fileId: 'F', snapshot: '2026-12-04' }, collections: {}, textStyles: [], paintStyles: [], effects: [] };
  try {
    store.writeLibrary({ tokens, components: [{ name: 'Chip', id: '1:1', page: 'Chip', props: {}, variants: [node] }], icons: [], iconSets: [] }, P, { ids: ['F'], files: [['F']] });
    return store.readSpecs(P.components)[0].spec.variants[0];
  } finally { fs.rmSync(path.dirname(P.components), { recursive: true, force: true }); }
}
const everyKey = () => Object.fromEntries([...keys].map((k) => [k, k === 'children' ? [{ name: 'Leaf', type: 'FRAME', w: 1, h: 1 }] : k === 'name' ? 'Default' : k === 'type' ? 'COMPONENT' : 1]));
const dropped = (read) => [...keys].filter((k) => !(k in read(everyKey())));
ok('a key the store drops between the walk and the stored spec is named', dropped((n) => { const v = stored(n); delete v.exposed; return v; }).join() === 'exposed');

// today's tree
ok(`the store keeps every one of the walk's ${keys.size} keys`, dropped(stored).length === 0, dropped(stored).join(' '));
const gaps = walkGaps(walked, SPEC_KEYS, drawing, NOT_DRAWN, derived);
ok(`every one of the walk's ${keys.size} keys is declared to parity, read by derive (not: ${Object.keys(NOT_DERIVED).length}) and by the Figma leg, or listed as not drawn (${Object.keys(NOT_DRAWN).length}), and its ${walked.nested.size} keys inside values are declared`, gaps.length === 0, gaps.join('\n'));
console.log(`${n}/${n} passed`);
