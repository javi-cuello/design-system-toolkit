#!/usr/bin/env node
// figma-screens-repair — scripts/offers.mjs (step 3: the near matches of what the relinks offered, ranked)
// Reads a relink run's result (session.mjs --relink) and the library's stored tokens, and puts every offered row in a
// group with its alternatives, nearest first. It reads two files and writes none; nothing here changes Figma.
//
//   node skills/figma-screens-repair/scripts/offers.mjs <relink result.json> --relink <tokens.json>
//
// → { to?, offered, answered?, groups: [{ id, rule, what, note?, why: [text], layers: [{ screen, id, layer, field? }], by, pick?, filled?, alternatives }], notJudged? }, the
//   largest group first. Rows are one group when one answer fits them all: the same value for the same kind of field, the
//   same type look, the same part. `by` says the measure, `alternatives` are [{ rank, name, key?, collection?, off }]:
//   `off` what taking it would change, equal ones sharing a rank. None near is an empty list, said in `none`.
//   A group already answered carries its `pick` (a key, or "keep"): change it, or take it out to ask again. `answered`, the
//   answers given before on no open row, handed on for the next run as they are.
//   A run that moves the screens to another library (`to`, session.mjs --to-library) has each part, variable and text style
//   with one official one of its name already picked, `filled`: the person reads what each changes, and edits it.
//   `note`, what the ranking could not see or left out; `notJudged`, each step of a screen that failed whole: { screen, rule, why }.
// The measures are the components audit's own (audit.js): a number by its distance to the step, a colour by OKLab
// distance, none past NEAR_COLOUR or at another alpha. A text style by how many of its five type properties differ, then by
// the size. A part from another library or a detached frame was judged on a clone by the relink itself, variants by how
// much is unlike; it has a `key` only where taking it loses nothing the screen set, else `off` names the loss.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { oklabDistance } from '../../../tools/shared/colour.js';

// (required, never imported: tools/tokens/names.mjs says why)
const { atRest, valueAt } = createRequire(import.meta.url)('../../../tools/snapshot/tokens.cjs');
// (whether a variable's scopes allow a field, and a colour as four channels: the value relink's own)
const { fits, channelsOf } = new Function(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'relink.js'), 'utf8'))();
const { shown } = new Function(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'relink-book.js'), 'utf8'))();
/* Step 2, exact relinks (relink.js): the library's variables as its stored snapshot holds them (tokens.json, the
   collections' resolved values in each default mode, keys and scopes), every number and colour, save those the library
   hides from publishing (a collection's `hidden` list): no consumer may bind one, nor import it by key. → [candidate] */
export function variablesOf(tokens) {
  const out = [], rest = atRest(tokens);
  for (const [collection, c] of Object.entries((tokens && tokens.collections) || {})) {
    const mode = rest[collection], hidden = new Set(c.hidden || []);
    for (const name of Object.keys((c.values || {})[mode] || {})) {
      if (hidden.has(name)) continue;
      // (one that points into another collection has that one's default value; one not known is no candidate, and unreadValues says it)
      const { value } = valueAt(tokens, collection, mode, name, rest);
      const type = typeof value === 'number' ? 'FLOAT' : typeof value === 'string' && /^(#[0-9a-f]{6}([0-9a-f]{2})?|rgba?\(.*\))$/i.test(value.trim()) ? 'COLOR' : null;
      const key = (c.keys || {})[name];
      if (type && key) out.push({ name, key, collection, type, value, scopes: (c.scopes || {})[name] || [] });
    }
  }
  return out;
}
/* The variables with a key whose default value the stored tokens do not settle, so none is offered: [{ kind, why }] */
export const unreadValues = (tokens) => Object.entries((tokens && tokens.collections) || {}).flatMap(([collection, c]) => { const rest = atRest(tokens), mode = rest[collection];
  return Object.keys((c.values || {})[mode] || {}).filter((name) => (c.keys || {})[name] && !(c.hidden || []).includes(name)).map((name) => valueAt(tokens, collection, mode, name, rest)).filter((r) => r.unread || r.unsaid).map((r) => ({ kind: 'variable value', why: r.unread ? `not offered: ${r.unread}` : `offered at the value stored: ${r.unsaid}` })); });
/* The stored tokens a library owns: a collection or text style it takes from another library (`remote`) left out, so a
   move neither binds to one nor counts it as the library's. */
export const ownTokens = (t) => ({ ...t, collections: Object.fromEntries(Object.entries((t && t.collections) || {}).filter(([, c]) => !c.remote)), textStyles: ((t && t.textStyles) || []).filter((s) => !s.remote) });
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
  // (none of a collection the layer shows in another mode: its stored value is not the one it would show, and none is bound there)
  const pool = variables.filter((c) => c.type === row.type && fits(c, row.scope) && !(row.modes || []).includes(c.collection));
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
    return { name: s.name, key: s.key, n: off.length, d: Math.abs(is.size - to.size), off: off.length ? off.map(([p, word]) => `${word} ${said(is[p])} → ${said(to[p])}`).join(', ') : 'the same ' + PROPS.map(([, word]) => word).join(', ') };
  }), (a, b) => a.n - b.n || a.d - b.d);
}

const BY = {
  'screen-unbound': 'distance to the value, then a variable made for the field before one open to every field',
  'screen-text': 'how many of family, weight, size, line height and letter spacing differ, then the size',
  'screen-foreign': 'the component of the same name, else the nearest in its set by the variant properties that differ, each with what would differ',
  variable: 'the variable of the same name, then distance to the value',
  'text style': 'the text style of the same name, then how many of family, weight, size, line height and letter spacing differ',
  'screen-detached': 'the component Figma says it was detached from, or the variants of its set with the fewest differences, each with what would differ',
};
const hexOf = (v) => '#' + v.split(',').map((x) => Math.round(+x).toString(16).padStart(2, '0')).join('').replace(/^(.{6})ff$/, '$1');
// (one difference in words, `at` the layer's place inside the part, or its whole path outside it)
const SIZES = ['width', 'height', 'x', 'y'];
const placeOf = (d) => (typeof d.at === 'string' ? d.at : d.layer);
const saidOf = (d) => {
  const at = placeOf(d) || 'the layer itself', clip = (v) => (typeof v === 'string' && v.length > 60 ? v.slice(0, 60) + '…' : v);
  if (d.field === 'layer') return d.to === null ? `${at} is not in the component` : d.from === null ? `${at} is only in the component` : `${at}: ${d.from} → ${d.to}`;
  return `${placeOf(d) ? at + ' ' : ''}${d.field} ${clip(d.from)} → ${clip(d.to)}`;
};
const words = (o) => Object.entries(o || {}).map(([p, v]) => `${p.replace(/[A-Z]/g, (c) => ' ' + c.toLowerCase())} ${v}`).join(', ');
// (what makes rows one question, and how a reader is told it; null where the run could not read what to rank by)
function askOf(rule, r) {
  if (r.what === 'variable') return !r.type ? null : { same: [r.what, r.from, r.scope, r.type, r.value, r.modes || [], (r.candidates || []).map((c) => [c.key, c.mark || null])], what: `variable ${r.from} (${r.type === 'COLOR' ? hexOf(r.value) : r.value})` };
  if (r.what === 'text style') return !r.look || !r.look.family ? null : { same: [r.what, r.from, r.look, (r.candidates || []).map((c) => [c.key, c.mark || null, c.lost || []])], what: `text style ${r.from}` };
  if (rule === 'screen-unbound') {
    if (!r.type || !r.scope) return null;
    const modes = r.modes || [];
    return { same: [r.scope, r.type, r.value, modes], what: `${r.scope} ${r.type === 'COLOR' ? hexOf(r.value) : r.value}`, ...(modes.length && { note: `shown in another mode of ${modes.join(', ')}, so no variable of it is offered` }) };
  }
  if (rule === 'screen-text') {
    if (!r.look || !r.look.family || r.look.size === null) return null;
    const l = textLook(r.look), more = words(r.look.more), bound = Object.keys(r.look.bound || {}).join(', ');
    const note = [more && `not compared, the stored tokens do not say it of a style: ${more}`, bound && `bound to a variable (${bound}): only a style bound to the same one can be applied`].filter(Boolean).join('; ');
    return { same: [...Object.values(l), r.look.more || {}, r.look.bound || {}], what: `${l.family} ${l.weight} ${l.size}, line height ${l.line}, letter spacing ${l.space}`, ...(note && { note }) };
  }
  const to = r.to || ((r.candidates || []).length && r.candidates[0].name);
  if (!to) return null;
  // (a difference is the same one in two places by where it is inside the part, never by the part's own name there)
  // (a size or a place by how much it moves: two labels of one button are as wide as their words)
  const moved = (d) => (SIZES.includes(d.field) && typeof d.from === 'number' && typeof d.to === 'number' ? [round(d.to - d.from)] : [d.from, d.to]);
  const change = (d) => [placeOf(d), d.field, ...(d.field === 'layer' ? [d.from !== null, d.to !== null] : moved(d))];
  // (past the eighth only the mark tells two apart)
  const lookOf = (x) => [(x.differs || []).map(change), x.more ? x.mark || x.more : 0, x.lost || []];
  // (a detached frame's own name is the person's, a part's is its component's)
  return { same: [rule === 'screen-foreign' ? r.from : null, to, (r.candidates || []).map((c) => [c.key || c.name, lookOf(c)]), lookOf(r), r.differs || r.candidates ? null : r.why], what: `${r.from} → ${to}` };
}
// (one official part, judged on a clone: its key only where a pick can take it, so never where the screen would lose what it set)
function partOf(c, rank) {
  const differs = (c.differs || []).map(saidOf).join(', ') + (c.more ? `, and ${c.more} more` : ''), lost = c.lost || [];
  const off = [c.off, lost.length && `would lose what the screen set: ${lost.join(', ')}`, differs || (c.why ? c.why : c.key ? !lost.length && 'looks the same' : 'not compared')].filter(Boolean).join('; ');
  return { rank, name: c.name, ...(c.key && !c.why && !lost.length && { key: c.key }), off };
}
function alternativesOf(rule, r, given) {
  // (a variable or text style from another library: the official ones of its name, then what is near in value or look)
  if (r.what) {
    const named = (r.candidates || []).map((c) => ({ ...partOf(c, 1), ...(c.collection && { collection: c.collection }) })), keys = new Set((r.candidates || []).map((c) => c.key));
    const near = r.what === 'variable' ? variablesNear(r, given.variables.filter((c) => !keys.has(c.key))) : stylesNear(r, given.styles.filter((s) => !keys.has(s.key)));
    return [...named, ...near.map((a) => ({ ...a, rank: a.rank + (named.length ? 1 : 0) }))];
  }
  if (rule === 'screen-unbound') return variablesNear(r, given.variables);
  if (rule === 'screen-text') return stylesNear(r, given.styles);
  return ((r.candidates || []).length ? r.candidates : [{ ...r, name: r.to, key: r.take, why: r.take ? null : r.why, off: null }]).map((c, _, all) => partOf(c, 1 + all.filter((x) => (x.unlike || 0) < (c.unlike || 0)).length));
}

// (a move's own answer: the one official part, variable or style of the row's name, where it can be picked. None where the
// run refused an answer before, or several share the name)
function sameNamed(rule, r, alternatives) {
  if (rule !== 'screen-foreign' || r.refused) return null;
  const named = (r.candidates || []).length || r.what ? (r.candidates || []).filter((c) => !c.unlike) : r.take ? [{ key: r.take }] : [];
  return named.length === 1 && alternatives.some((a) => a.key === named[0].key) ? named[0].key : null;
}
/* `run`: the relink's result, its batches or one; `given`: { variables (session.mjs variablesOf), styles } */
export function offersOf(run, given) {
  const groups = new Map(), notJudged = [], batches = [].concat(run), to = (batches.find((b) => b.to) || {}).to; let offered = 0;
  // (every answer given so far, less those a write settled: one on an open row goes to its group, the rest are handed on)
  const answered = Object.assign({}, ...batches.map((b) => b.answers)), keyOf = (rule, r) => [rule, r.id, r.field || ''].join('|');
  for (const b of batches) if (b.write) for (const s of b.rows || []) for (const list of Object.keys(s)) if (list !== 'offered' && Array.isArray(s[list])) for (const r of s[list]) if (r && r.id) delete answered[keyOf(s.rule, r)];
  for (const s of batches.flatMap((b) => b.rows || [])) {
    const failed = s.error || (s.left && (s.left.why || s.left));
    // (`short`: layers the finder named that came back with no row)
    const lost = failed && !(s.offered || []).length ? failed : s.short;
    if (lost) notJudged.push({ screen: s.id, ...(s.rule && { rule: s.rule }), why: String(lost) });
    for (const r of s.offered || []) {
      offered++;
      const ask = askOf(s.rule, r), was = answered[keyOf(s.rule, r)];
      // (a row that read nothing asks nothing: its answer stands. One that shows something else is asked again)
      const read = !!ask && !!was; if (read) delete answered[keyOf(s.rule, r)];
      const alternatives = ask ? alternativesOf(s.rule, r, given) : [], stands = read && was.take !== 'keep' && was.shown === shown(r);
      const answer = r.pick === 'keep' ? 'keep' : stands && alternatives.some((a) => a.key === was.take) ? was.take : null;
      const filled = to && !was && !answer ? sameNamed(s.rule, r, alternatives) : null, pick = answer || filled;
      const lapsed = stands && !pick ? `picked before, no longer near: ${was.name}` : null, note = [ask && ask.note, lapsed].filter(Boolean).join('; ');
      const id = [s.rule, ...(ask ? ask.same.map((x) => (x && typeof x === 'object' ? JSON.stringify(x) : x)) : ['alone', r.id, r.field || '']), ...(pick === 'keep' ? ['kept'] : filled ? ['filled', pick] : pick ? ['picked', pick] : lapsed ? [lapsed] : [])].join('|');
      if (!groups.has(id)) {
        groups.set(id, { id, rule: s.rule, what: ask ? ask.what : r.layer, ...(note && { note }), why: [], layers: [], by: BY[r.what || s.rule], ...(pick && { pick }), ...(filled && { filled: true }), alternatives, ...(!alternatives.length && { none: ask ? 'nothing in the library is near' : 'not ranked: ' + r.why }) });
      }
      const g = groups.get(id);
      if (!g.why.includes(r.why)) g.why.push(r.why);
      g.layers.push({ screen: s.id, id: r.id, layer: r.layer, ...(r.field && { field: r.field }), shown: shown(r) });
    }
  }
  return { ...(to && { to }), offered, ...(Object.keys(answered).length && { answered }), groups: [...groups.values()].sort((a, b) => b.layers.length - a.layers.length), ...(notJudged.length && { notJudged }) };
}

/* The person's picks, one a layer: the offers with `pick` on each group answered, an alternative's name (or its key, where
   two share a name) or "keep". → { "rule|layer|field": { take: key | "keep", name, shown, screen } }; a pick that is no alternative throws */
export function picksOf(offers) {
  const picks = { ...(offers.answered || {}) };
  for (const g of offers.groups || []) {
    if (g.pick === undefined || g.pick === null) continue;
    const named = g.alternatives.filter((a) => (a.key && a.key === g.pick) || a.name === g.pick);
    if (g.pick !== 'keep' && named.length !== 1) throw new Error(`${g.what}: ${named.length ? `${named.length} alternatives are named "${g.pick}": pick one by its key` : `"${g.pick}" is none of its alternatives`}`);
    if (g.pick !== 'keep' && !named[0].key) throw new Error(`${g.what}: "${named[0].name}" is replaced by hand${named[0].off ? ` (${named[0].off})` : ''}; pick "keep", or leave it open`);
    for (const l of g.layers) picks[[g.rule, l.id, l.field || ''].join('|')] = { take: g.pick === 'keep' ? 'keep' : named[0].key, name: g.pick === 'keep' ? 'keep' : named[0].name, shown: l.shown, screen: l.screen };
  }
  return picks;
}

// a run's or the library's JSON file; one that is not JSON says which, and what leaves one empty
export const jsonFile = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { throw new Error(`${f} is not a JSON file this can read (${e.message}); a run that failed leaves an empty one`, { cause: e }); } };

if (process.argv[1] && fs.realpathSync(fileURLToPath(import.meta.url)) === fs.realpathSync(path.resolve(process.argv[1]))) {
  const [run, flag, tokens, ...more] = process.argv.slice(2);
  if (!run || flag !== '--relink' || !tokens || more.length) { console.error('usage: offers.mjs <relink result.json> --relink <tokens.json>'); process.exit(2); }
  let result, stored;
  try { [result, stored] = [run, tokens].map(jsonFile); } catch (e) { console.error(e.message); process.exit(2); }
  const t = [].concat(result).some((b) => b && b.to) ? ownTokens(stored) : stored;
  if (![].concat(result).some((b) => Array.isArray(b && b.rows))) { console.error(`${run}: no relink result, it holds no rows`); process.exit(2); }
  process.stdout.write(JSON.stringify(offersOf(result, { variables: variablesOf(t), styles: t.textStyles || [] }), null, 1) + '\n');
}
