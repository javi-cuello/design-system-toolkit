#!/usr/bin/env node
// from-code-run.mjs's parts that need no browser: what one render asks of the page, counted on a stand-in tab.
// Run: node tools/component-contract/test-from-code-run.mjs
import { tokenReader } from './from-code-run.mjs';
import { tokenTable } from './from-code-looks.mjs';
import { call } from '../shared/cdp.mjs';

let n = 0, failed = 0;
const ok = (what, cond, more = '') => { n++; if (!cond) failed++; console.log(`${cond ? 'ok' : 'FAIL'} ${what}${!cond && more ? ` — ${more}` : ''}`); };

// Report: d701cae8 — an element's direction was asked again at each value read of it, 440 commands for 12 answers
{ const asked = [], given = [];
  // (the page: #row runs right to left, #root left to right)
  const tab = { evaluate: async (expr) => { asked.push(expr); return expr.includes('"#row"'); } };
  const read = () => tokenReader({ tab, call, styles: new Map(), styledAt: (id) => `#${id}`, table: tokenTable({ _meta: {} }, null), prefixed: new Set(), tokenNames: { kept: new Set(), slugs: null }, drawnHere: () => ({}), heldAt: [],
    authoredVars: async () => [], authoredLayerVars: async () => [], authoredStrokeVars: async () => [], authoredValue: async () => null,
    authoredSideVars: async (_tab, at, p, rtl) => { given.push([at, p, rtl]); return []; } });
  const SIDES = ['padding-top', 'padding-right', 'padding-bottom', 'padding-left'];
  const render = async () => { const tok = read(), out = [];
    for (const id of ['root', 'row']) out.push(...await Promise.all(SIDES.map((p, i) => tok('space', i, `${id}.padding`, [p]))), await tok('radius', 8, `${id}.radius`, ['border-top-left-radius']));
    return out.join(); };
  const first = await render();
  ok('a render asks an element\'s direction once, however many of its sides are read, at once or in turn', asked.length === 2, `${asked.length} commands`);
  ok('every side is still read by its own element\'s direction, each value as it was', given.length === 10 && given.every(([at, , rtl]) => rtl === (at === '#row')) && first === '0,1,2,3,8,0,1,2,3,8', JSON.stringify([given, first]));
  const before = asked.length; await render();
  ok('the next render asks again: no direction is carried from one combination to the next', asked.length === before + 2, `${asked.length - before} commands`);
}

console.log(failed ? `${failed} of ${n} failed` : `${n}/${n} passed`);
process.exit(failed ? 1 : 0);
