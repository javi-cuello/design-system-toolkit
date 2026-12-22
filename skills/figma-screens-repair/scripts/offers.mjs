#!/usr/bin/env node
// figma-screens-repair — scripts/offers.mjs (step 3: the near matches of what the relinks offered, ranked)
// Reads a relink run's result (session.mjs --relink) and the library's stored tokens, and puts every offered row in a
// group with its alternatives, nearest first. It reads two files and writes none; nothing here changes Figma.
//
//   node skills/figma-screens-repair/scripts/offers.mjs <relink result.json> --relink <tokens.json>
//
// → { offered, groups: [{ id, rule, what, why: [text], layers: [{ screen, id, layer, field? }], by, alternatives }] }, the
//   largest group first. Rows are one group when one answer fits them all: the same value for the same kind of field, the
//   same type look, the same part. `by` says the measure, `alternatives` are [{ rank, name, key?, collection?, off }]:
//   `off` what taking it would change, equal ones sharing a rank. None near is an empty list, said in `none`.
// The measures are the components audit's own (audit.js): a number by its distance to the step, a colour by OKLab
// distance, none past NEAR_COLOUR or at another alpha. A text style by how many of its five type properties differ, then by the size.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { oklabDistance } from '../../../tools/shared/colour.js';
import { variablesOf } from './session.mjs';

// (whether a variable's scopes allow a field, and a colour as four channels: the value relink's own)
const { fits, channelsOf } = new Function(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'relink.js'), 'utf8'))();
const { shown } = new Function(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'relink-book.js'), 'utf8'))();
export const NEAR_COLOUR = 0.03, MOST = 3;
const round = (n, to = 1000) => Math.round(n * to) / to;
const byName = (a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
// (the nearest MOST, and any tied with the last of them; a tie is left a tie, so the first is never read as better)
function ranked(list, order) {
  const all = list.sort((a, b) => order(a, b) || byName(a, b)), out = [];
  for (const x of all) {
    const last = out[out.length - 1], tied = last && !order(last, x);
    if (out.length >= MOST && !tied) break;
    out.push({ ...x, rank: tied ? last.rank : out.length + 1 });
  }
  return out.map(({ rank, name, key, collection, off }) => ({ rank, name, ...(key && { key }), ...(collection && { collection }), off }));
}

function variablesNear(row, variables) {
  const pool = variables.filter((c) => c.type === row.type && fits(c, row.scope));
  // (a variable made for this kind of field before one open to every field, at the same distance)
  const open = (c) => ((c.scopes || []).includes('ALL_SCOPES') ? 1 : 0), order = (a, b) => a.d - b.d || a.open - b.open;
  if (row.type === 'FLOAT') return ranked(pool.map((c) => ({ ...c, d: round(Math.abs(c.value - row.value)), open: open(c), off: c.value === row.value ? 'the same value' : `${row.value} → ${c.value}` })), order);
  const rgb = ([r, g, b]) => ({ r, g, b }), was = row.value.split(',').map((x) => +x / 255);
  return ranked(pool.flatMap((c) => {
    const is = channelsOf(c.value); if (!is || Math.abs(is[3] - was[3]) > 0.01) return [];
    const d = round(oklabDistance(rgb(was), rgb(is)), 10000);
    return d <= NEAR_COLOUR ? [{ ...c, d, open: open(c), off: d ? `${c.value}, ${d} away` : 'the same colour' }] : [];
  }), order);
}

// (a line height in px and a letter spacing in em, whatever unit each side was written in; "auto" for Figma's own)
const lineOf = (v, size) => (!v ? null : v.unit === 'AUTO' ? 'auto' : round(v.unit === 'PERCENT' ? (v.value / 100) * size : v.value, 100));
const spaceOf = (v, size) => (!v ? null : round(v.unit === 'PERCENT' ? v.value / 100 : v.value / size));
const styleLook = (s) => { const a = s.authored || {}; return { family: s.family, weight: s.weight, size: s.size,
  line: a.lineHeight ? lineOf(a.lineHeight, s.size) : typeof s.lineHeight === 'number' ? round(s.lineHeight * s.size, 100) : null,
  space: a.letterSpacing ? spaceOf(a.letterSpacing, s.size) : typeof s.letterSpacing === 'number' ? round(s.letterSpacing) : null }; };
const PROPS = [['family', 'family'], ['weight', 'weight'], ['size', 'size'], ['line', 'line height'], ['space', 'letter spacing']];
const textLook = (l) => ({ family: l.family, weight: l.weight, size: l.size === null ? null : round(l.size, 100), line: lineOf(l.lineHeight, l.size), space: spaceOf(l.letterSpacing, l.size) });
// (what a side does not say counts as differing, named "not known", so an old snapshot never reads as nearer)
function stylesNear(row, styles) {
  const is = textLook(row.look), said = (v) => (v === null || v === undefined ? 'not known' : v);
  return ranked(styles.map((s) => {
    const to = styleLook(s), off = PROPS.filter(([p]) => is[p] === null || is[p] === undefined || is[p] !== to[p]);
    return { name: s.name, key: s.key, n: off.length, d: Math.abs(is.size - to.size), off: off.length ? off.map(([p, word]) => `${word} ${said(is[p])} → ${said(to[p])}`).join(', ') : 'the same type' };
  }), (a, b) => a.n - b.n || a.d - b.d);
}

const BY = {
  'screen-unbound': 'distance to the value, then a variable made for the field before one open to every field',
  'screen-text': 'how many of family, weight, size, line height and letter spacing differ, then the size',
  'screen-foreign': 'the component of the same name, with what would differ',
  'screen-detached': 'the component Figma says it was detached from, with what would differ',
};
const hexOf = (v) => '#' + v.split(',').map((x) => Math.round(+x).toString(16).padStart(2, '0')).join('').replace(/^(.{6})ff$/, '$1');
// (what makes rows one question, and how a reader is told it; null where the run could not read what to rank by)
function askOf(rule, r) {
  if (rule === 'screen-unbound') return r.type && r.scope ? { same: [r.scope, r.type, r.value], what: `${r.scope} ${r.type === 'COLOR' ? hexOf(r.value) : r.value}` } : null;
  if (rule === 'screen-text') { if (!r.look || !r.look.family || r.look.size === null) return null; const l = textLook(r.look); return { same: Object.values(l), what: `${l.family} ${l.weight} ${l.size}, line height ${l.line}, letter spacing ${l.space}` }; }
  const differs = (r.differs || []).map((d) => [d.layer.split(' / ').slice(2).join(' / '), d.field, d.from, d.to]);
  return r.to ? { same: [r.from, r.to, differs], what: `${r.from} → ${r.to}` } : null;
}
function alternativesOf(rule, r, given) {
  if (rule === 'screen-unbound') return variablesNear(r, given.variables);
  if (rule === 'screen-text') return stylesNear(r, given.styles);
  return [{ rank: 1, name: r.to, off: (r.differs || []).length ? r.differs.map((d) => `${d.layer.split(' / ').pop()} ${d.field} ${d.from} → ${d.to}`).join(', ') : 'not compared' }];
}

/* `run`: the relink's result, its batches or one; `given`: { variables (session.mjs variablesOf), styles } */
export function offersOf(run, given) {
  const groups = new Map(); let offered = 0;
  for (const s of [].concat(run).flatMap((b) => b.rows || [])) for (const r of s.offered || []) {
    offered++;
    const ask = askOf(s.rule, r), id = [s.rule, ...(ask ? ask.same.map((x) => (typeof x === 'object' ? JSON.stringify(x) : x)) : ['alone', r.id, r.field || ''])].join('|');
    if (!groups.has(id)) {
      const alternatives = ask ? alternativesOf(s.rule, r, given) : [];
      groups.set(id, { id, rule: s.rule, what: ask ? ask.what : r.layer, why: [], layers: [], by: BY[s.rule], alternatives, ...(!alternatives.length && { none: ask ? 'nothing in the library is near' : 'not ranked: the run could not read what to compare, or found no component' }) });
    }
    const g = groups.get(id);
    if (!g.why.includes(r.why)) g.why.push(r.why);
    g.layers.push({ screen: s.id, id: r.id, layer: r.layer, ...(r.field && { field: r.field }), shown: shown(r) });
  }
  return { offered, groups: [...groups.values()].sort((a, b) => b.layers.length - a.layers.length) };
}

/* The person's picks, one a layer: the offers with `pick` on each group answered, an alternative's name (or its key, where
   two share a name) or "keep". → { "rule|layer|field": { take: key | "keep", name, shown } }; a pick that is no alternative throws */
export function picksOf(offers) {
  const picks = {};
  for (const g of offers.groups || []) {
    if (g.pick === undefined || g.pick === null) continue;
    const named = g.alternatives.filter((a) => a.key === g.pick || a.name === g.pick);
    if (g.pick !== 'keep' && named.length !== 1) throw new Error(`${g.what}: ${named.length ? `${named.length} alternatives are named "${g.pick}": pick one by its key` : `"${g.pick}" is none of its alternatives`}`);
    if (g.pick !== 'keep' && !named[0].key) throw new Error(`${g.what}: a part or a detached frame that differs is replaced by hand; pick "keep", or leave it open`);
    for (const l of g.layers) picks[[g.rule, l.id, l.field || ''].join('|')] = { take: g.pick === 'keep' ? 'keep' : named[0].key, name: g.pick === 'keep' ? 'keep' : named[0].name, shown: l.shown };
  }
  return picks;
}

if (process.argv[1] && fs.realpathSync(fileURLToPath(import.meta.url)) === fs.realpathSync(path.resolve(process.argv[1]))) {
  const [run, flag, tokens, ...more] = process.argv.slice(2);
  if (!run || flag !== '--relink' || !tokens || more.length) { console.error('usage: offers.mjs <relink result.json> --relink <tokens.json>'); process.exit(2); }
  const t = JSON.parse(fs.readFileSync(tokens, 'utf8')), result = JSON.parse(fs.readFileSync(run, 'utf8'));
  if (![].concat(result).some((b) => Array.isArray(b && b.rows))) { console.error(`${run}: no relink result, it holds no rows`); process.exit(2); }
  process.stdout.write(JSON.stringify(offersOf(result, { variables: variablesOf(t), styles: t.textStyles || [] }), null, 1) + '\n');
}
