#!/usr/bin/env node
/*
 * node tools/component-contract/test-walk-keys.mjs — every key the snapshot's walk writes is declared to parity (adapt.mjs
 * SPEC_KEYS) and read by the Figma leg's drawing, or listed below as not drawn, with why.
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
import { fileURLToPath } from 'node:url';
import { walkKeys } from '../parity/spec-keys.mjs';
import { SPEC_KEYS } from '../parity/adapt.mjs';
import { importClosure } from '../shared/import-closure.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));

/* Keys the walk writes that the Figma leg deliberately does not read, each with why. A key on this list the walk no
   longer writes, or the drawing now reads, fails: the list says what is true today. */
const NOT_DRAWN = {
  // the picture is copied whole from the library's own layer (to-figma.mjs imageOf), its own turn inside the frame with it
  fillRotation: 'an image fill\'s own turn, carried by the picture the drawing copies from the library',
  // Dev Mode annotations are notes to a builder, listed by the store (store.cjs) and the docs; the drawing writes none
  notes: 'a designer\'s Dev Mode annotations: behaviour to build, never drawn',
};

/* The drawing's code: to-figma.mjs and every file of this folder it runs, comments taken out. */
function drawingSource() {
  return importClosure([path.join(HERE, 'to-figma.mjs')])
    .filter((f) => path.dirname(f) === HERE && /\.[cm]?js$/.test(f))
    .map((f) => fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|\s)\/\/.*$/gm, '$1'))
    .join('\n');
}

const names = (src, k) => new RegExp(`\\.${k}\\b|['"\`]${k}['"\`]`).test(src);

/* One line per key the walk writes that parity has no declaration for or the drawing never names, and per stale entry
   of the not-drawn list. */
function walkGaps(keys, declared, drawing, notDrawn = NOT_DRAWN) {
  const out = [];
  for (const k of [...keys].sort()) {
    if (!(k in declared)) out.push(`${k}: the walk writes it and SPEC_KEYS (tools/parity/adapt.mjs) does not declare it: add the rule that reads it, or the reason none can`);
    if (!names(drawing, k) && !(k in notDrawn)) out.push(`${k}: the walk writes it and the Figma leg never reads it: draw it (derive.cjs, to-figma.mjs), or list it in NOT_DRAWN (test-walk-keys.mjs) with why`);
  }
  for (const k of Object.keys(notDrawn).sort()) {
    if (!keys.has(k)) out.push(`${k}: listed as not drawn, and the walk no longer writes it: take it off NOT_DRAWN`);
    else if (names(drawing, k)) out.push(`${k}: listed as not drawn, and the drawing reads it now: take it off NOT_DRAWN`);
  }
  return out;
}

let n = 0;
const ok = (name, cond, why) => { n++; assert.ok(cond, why ? `${name}\n${why}` : name); console.log('ok', name); };

const code = fs.readFileSync(path.join(HERE, '../../plugins/design-system-snapshot/code.js'), 'utf8');
const keys = walkKeys(code);
const drawing = drawingSource();

// the four keys the class was fixed for, each written by a helper walk hands its record to (autoLayout, strokeOf) or
// in walk itself: read here, the derivation follows the helpers
ok('the walk\'s keys are read from its code, its helpers\' included', ['exposed', 'strokesInLayout', 'layout', 'crossGap', 'firstOnTop', 'overrides', 'minWidth'].every((k) => keys.has(k)), [...keys].join(' '));

// failing first: a key planted in the walk and one in a helper are found, and each is a gap on both sides
{
  const planted = code
    .replace(/(async function walk\([^]*?const o = \{[^{}]*\};)/, '$1 o.zzPlanted = 1; // o.zzComment = 1;\n const said = \'o.zzString = 1\';')
    .replace(/(function autoLayout\([^]*?return o;)/, (m) => m.replace(/return o;$/, 'o.zzHelper = 2; return o;'));
  const got = walkKeys(planted);
  ok('a key planted in the walk or a helper it hands its record to is written; one in a comment or a string is not', got.has('zzPlanted') && got.has('zzHelper') && !got.has('zzComment') && !got.has('zzString'));
  const gaps = walkGaps(got, SPEC_KEYS, drawing);
  ok('a planted key is a gap on both sides, by name', gaps.filter((l) => l.startsWith('zzPlanted:')).length === 2 && gaps.filter((l) => l.startsWith('zzHelper:')).length === 2, gaps.join('\n'));
  ok('declared and read, it is no gap', walkGaps(got, { ...SPEC_KEYS, zzPlanted: { rule: 'x' }, zzHelper: { rule: 'y' } }, drawing + 'c.zzPlanted; c.zzHelper').filter((l) => l.startsWith('zz')).length === 0);
}
ok('a not-drawn entry the walk no longer writes, or the drawing reads now, is stale', (() => {
  const gaps = walkGaps(keys, SPEC_KEYS, drawing + ' e.notes', { ...NOT_DRAWN, zzGone: 'retired' });
  return gaps.some((l) => /^zzGone: .*no longer writes/.test(l)) && gaps.some((l) => /^notes: .*reads it now/.test(l));
})());

// today's tree
const gaps = walkGaps(keys, SPEC_KEYS, drawing);
ok(`every one of the walk's ${keys.size} keys is declared to parity and read by the Figma leg, or listed as not drawn (${Object.keys(NOT_DRAWN).length})`, gaps.length === 0, gaps.join('\n'));
console.log(`${n}/${n} passed`);
