#!/usr/bin/env node
/* Writes losses.json: every entry of Figma's, the browser's and the markup's published lists that table.json does not hold,
   each with its reason (stage-0-m2-button.md step 4; the tests' REFERENCE.md, losses.json). Generated (toolkit-standard §D 23): the
   lists are read from their versioned sources, never typed here: Figma's from figma-nodes.json (made from @figma/plugin-typings)
   and the typings' own doc comments for @deprecated; the browser's from the property names Chrome computes on a blank page's
   root; the markup's (every role and every element's attributes) from the vendored aria-query (aria-roles.json) and html-names.json. A reason comes from a rule over a source
   (a Figma field named by its own doc comment in the typings, a longhand of a held shorthand in mdn-data, the physical twin of a held logical property in
   css-logical, not in mdn-data's standard set), or from the few groups named below, each a choice among those names with the
   page that settles it (§D 15); what no rule settles is a loss, said as one. The same input gives the same bytes.
   Run: node tools/round-trip/losses.mjs [--check] */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, newPage, attach, navigate, call, chromeVersion } from '../shared/cdp.mjs';
import { ariaRoles } from '../shared/kb-facts.mjs';
import { attributesOf, htmlNames } from '../shared/web-names.mjs';
import { readJson as read } from './contract.mjs';
import { tripOf, loadTrips, TRIP_LOST } from './trips.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TOOLS = path.resolve(HERE, '..');
const ROOT = path.resolve(TOOLS, '..');
const OUT = path.join(HERE, 'losses.json');
const CC = path.join(TOOLS, 'component-contract');

/* A choice among figma-nodes.json's types (the plugin typings' NodeType, https://www.figma.com/plugin-docs/api/nodes/): the
   ones the drawer draws a component with, a set of components, each a frame, its instances and its text. */
const NODE_TYPES = ['FRAME', 'COMPONENT', 'COMPONENT_SET', 'INSTANCE', 'TEXT'];

/* ---- the lists ---- */

function figmaList() {
  const sets = read(CC, 'figma-nodes.json');
  const names = [...new Set(NODE_TYPES.flatMap((t) => sets.types[t].props))].sort();
  const readonly = new Set(NODE_TYPES.flatMap((t) => sets.types[t].readonly || []));
  /* A field is deprecated when every declaration of it in the typings carries @deprecated in its doc comment. */
  const seen = new Map();
  let comment = '';
  for (const line of fs.readFileSync(findTypings(sets.typings), 'utf8').split('\n')) {
    if (/^\s*\/\*\*/.test(line)) comment = '';
    if (/^\s*(\/\*\*|\*)/.test(line)) { comment += line; continue; }
    const m = /^\s*(?:readonly\s+)?(\w+)\??\s*:/.exec(line);
    if (m) { const d = seen.get(m[1]) || []; d.push(/@deprecated/.test(comment)); seen.set(m[1], d); }
    comment = '';
  }
  const deprecated = new Set([...seen].filter(([, d]) => d.length && d.every(Boolean)).map(([n]) => n));
  return { names, readonly, deprecated, version: `figma-nodes.json, @figma/plugin-typings ${sets.typings}` };
}

/* The installed plugin typings of figma-nodes.json's version. */
function findTypings(version) {
  const f = path.join(ROOT, 'plugins', 'design-system-snapshot', 'node_modules', '.pnpm', `@figma+plugin-typings@${version}`, 'node_modules', '@figma', 'plugin-typings', 'plugin-api.d.ts');
  if (!fs.existsSync(f)) throw new Error(`no @figma/plugin-typings ${version} at ${path.relative(ROOT, f)}`);
  return f;
}

async function cssList() {
  const browser = await launch();
  try {
    const tab = await attach(await newPage(browser.endpoint));
    await navigate(tab, 'http://round-trip.test/blank.html', { html: '<!doctype html><html><body></body></html>' });
    const names = await call(tab, () => [...getComputedStyle(document.documentElement)]);
    return { names: [...new Set(names)].sort(), version: chromeVersion().trim() };
  } finally { await browser.close(); }
}

/* The markup's list, for any component (the tests still file it under button): every role aria-query holds and every
   state and property any role takes, and every attribute html-names.json gives any element, its global ones included. */
function markupList() {
  const roles = ariaRoles().roles;
  const aria = [...new Set([...Object.keys(roles), ...Object.values(roles).flatMap((r) => [...(r.requiredProps || []), ...(r.props || [])])])].sort();
  const html = htmlNames();
  const attrs = [...new Set([...(html.global || []), ...Object.keys(html.elements || {}).flatMap((e) => attributesOf(e))])].filter((a) => !aria.includes(a)).sort();
  const ariaVersion = read(TOOLS, 'ui-check', 'vendor', 'package.json').devDependencies['aria-query'];
  return { names: [...aria, ...attrs], aria: new Set(aria), version: `aria-query ${ariaVersion}, html-names.json of ${html.date}` };
}

/* ---- the rules ---- */

/* Choices among Figma's fields, each group by what the plugin typings' doc comment of each field says it is
   (https://www.figma.com/plugin-docs/api/node-properties/). */
const FIGMA_GROUPS = [
  // https://www.figma.com/plugin-docs/api/node-properties/
  ['placement', 'where the node sits on its canvas or in its parent, not what the component is', ['x', 'y', 'rotation', 'relativeTransform', 'absoluteTransform', 'absoluteBoundingBox', 'absoluteRenderBounds', 'constraints', 'parent']],
  // https://www.figma.com/plugin-docs/api/node-properties/
  ['editor', 'the editor\'s own state or handoff notes, not the design', ['locked', 'expanded', 'guides', 'exportSettings', 'devStatus', 'annotations', 'autoRename', 'isAsset', 'attachedConnectors', 'stuckNodes']],
];
/* Choices among Figma's readonly fields, each named by what its own doc comment in plugin-api.d.ts of @figma/plugin-typings
   1.142.0 (figma-nodes.json's version) says it is, the line cited. A readonly field none of these names is a loss said as
   unnamed, never called computed unread. [list, why]: `out` takes the five kinds of the tests' REFERENCE.md and `assigned`. */
const TYPINGS = 'plugin-api.d.ts';
const STAGE0 = 'stage-0.md:20';
const FIGMA_NAMED = {
  id: ['out', `assigned: Figma's own bookkeeping, the id it gives a node when it is made (${TYPINGS}:6374), not a design fact`],
  key: ['out', `assigned: Figma's own bookkeeping, the key it gives a published node (${TYPINGS}:9408), not a design fact`],
  remote: ['out', `assigned: Figma's own bookkeeping, whether the node comes from a library (${TYPINGS}:9404), not a design fact`],
  removed: ['out', `assigned: Figma's own bookkeeping, whether the node has been removed (${TYPINGS}:6407), not a design fact`],
  detachedInfo: ['out', `assigned: Figma's own bookkeeping, the component a node was detached from (${TYPINGS}:9454), not a design fact`],
  defaultVariant: ['out', `computed: "the top-left-most variant, spatially" (${TYPINGS}:11187), derived from where the variants are placed; the contract's default is written by placing its variant top left`],
  exposedInstances: ['out', `computed: the nested instances exposed to this instance's level (${TYPINGS}:11295), derived from each nested instance's isExposedInstance`],
  fillGeometry: ['out', `computed: the paths of the node's fills relative to the node (${TYPINGS}:8966), derived from its size, corners and fills`],
  strokeGeometry: ['out', `computed: the paths of the node's strokes relative to the node (${TYPINGS}:8766), derived from its size, corners and strokes`],
  inferredVariables: ['out', `computed: the variables whose value matches a field's raw value (${TYPINGS}:6755), derived from the fields and the file's variables`],
  overrides: ['out', `computed: the fields directly overridden on an instance (${TYPINGS}:11303), derived from its fields against its main component's`],
  gridColumnAnchorIndex: ['out', `placement: the column a child starts in within its parent grid (${TYPINGS}:8645)`],
  gridRowAnchorIndex: ['out', `placement: the row a child starts in within its parent grid (${TYPINGS}:8636)`],
  hasMissingFont: ['out', `editor: whether the text uses a font the document does not have now (${TYPINGS}:9771)`],
  overlayBackground: ['losses', `unsupported: how a frame opened as an overlay obscures what is under it (${TYPINGS}:9164), a dialog's or a popover's; no row of the table carries it yet`],
  overlayBackgroundInteraction: ['losses', `unsupported: how the content under a frame opened as an overlay can be used (${TYPINGS}:9168), a dialog's or a popover's; no row of the table carries it yet`],
  overlayPositionType: ['losses', `unsupported: where a frame opened as an overlay is placed (${TYPINGS}:9160), a dialog's or a popover's; no row of the table carries it yet`],
  /* Motion is left out of stage 0, and the stage says so (stage-0.md:20): each Motion field is a loss of kind motion. */
  animationStyles: ['losses', `motion: the Motion animation styles applied to the node (${TYPINGS}:6830); motion is left out of stage 0 (${STAGE0})`],
  manualKeyframeTracks: ['losses', `motion: the manual Motion keyframe tracks bound to the node (${TYPINGS}:6856); motion is left out of stage 0 (${STAGE0})`],
  animations: ['losses', `motion: all Motion keyframes on the node, its animation styles' and manual tracks' included (${TYPINGS}:6843); motion is left out of stage 0 (${STAGE0})`],
  timelines: ['losses', `motion: the Motion timeline of the top-level frame that holds the node (${TYPINGS}:6870); motion is left out of stage 0 (${STAGE0})`],
  openTypeFeatures: ['losses', `unsupported: the OpenType features explicitly turned on or off (${TYPINGS}:9832); no row of the table carries them`],
  targetAspectRatio: ['losses', `unsupported: the proportions the node keeps when resized (${TYPINGS}:7584); no row of the table carries them`],
  boundVariables: ['losses', `tie: the variables bound to the node's fields (${TYPINGS}:6702); each tokened look carries its own tie through its row, and no one row holds the field itself`],
  componentPropertyReferences: ['losses', `unmapped: which component property each of a layer's fields follows (${TYPINGS}:6689); the contract says it per part (a text's option, a look's condition), and no row maps it yet`],
  componentProperties: ['losses', `unmapped: the property values an instance picks (${TYPINGS}:11278); no row maps it yet`],
};

/* Each name of a row the round trip measured not to hold (trips.mjs TRIP_LOST, trips.json) is a loss, its why tripOf's
   measured reason, never typed here. Each name of a lost row, with its measured why: Map name → why, for the list ('figma' or 'css'). */
export function tripLost(field) {
  const trips = loadTrips(), by = new Map();
  for (const r of TRIP_LOST) {
    const why = tripOf(r, trips);
    if (!why) throw new Error(`the row ${r.word} now round-trips (trips.json): put it back in table.json and take it out of trips.mjs TRIP_LOST`);
    for (const n of [r[field]].flat()) by.set(n, `trip: the row ${r.word} (${[r.css].flat().join(', ')} with ${[r.figma].flat().join(', ')}) does not round-trip through Figma, measured (trips.json): ${why}`);
  }
  return by;
}

/* Each field a kept row names that its round trip never writes (table-sources.mjs generate(), table-sources.json's
   `narrowed`) is a loss with that recorded why: Map field → why. A dropped row's names are tripLost's. */
function narrowedLost(narrowed) {
  const by = new Map();
  for (const [word, fields] of Object.entries(narrowed)) for (const [f, why] of Object.entries(fields)) by.set(f, `narrowed: the row ${word} keeps the fields its round trip writes, and this one ${why}`);
  return by;
}

export function figmaEntries(list, held, narrowed = read(HERE, 'table-sources.json').narrowed ?? {}) {
  const losses = [], out = [], trip = tripLost('figma'), cut = narrowedLost(narrowed);
  const group = new Map(FIGMA_GROUPS.flatMap(([kind, why, names]) => names.map((n) => [n, `${kind}: ${why}`])));
  for (const n of list.names) {
    if (held.has(n)) continue;
    if (trip.has(n)) losses.push({ list: 'figma', name: n, why: trip.get(n) });
    else if (cut.has(n)) losses.push({ list: 'figma', name: n, why: cut.get(n) });
    else if (list.deprecated.has(n)) out.push({ list: 'figma', name: n, why: 'deprecated: every declaration of it in the plugin typings carries @deprecated' });
    else if (group.has(n)) out.push({ list: 'figma', name: n, why: group.get(n) });
    else if (FIGMA_NAMED[n]) (FIGMA_NAMED[n][0] === 'out' ? out : losses).push({ list: 'figma', name: n, why: FIGMA_NAMED[n][1] });
    else if (list.readonly.has(n)) losses.push({ list: 'figma', name: n, why: 'unnamed: readonly in the plugin typings, and no line of losses.mjs yet says what it is' });
    else losses.push({ list: 'figma', name: n, why: 'unsupported: no row of the table carries it, so no contract can say it and the round trip drops it' });
  }
  return { losses, out };
}

/* css-logical's mapping under horizontal-tb, left to right, the only direction of stage 0 (stage-0.md), each logical part of a
   name with its physical twin (https://www.w3.org/TR/css-logical-1/#box). */
const LOGICAL = [['inline-start', 'left'], ['inline-end', 'right'], ['block-start', 'top'], ['block-end', 'bottom'], ['start-start', 'top-left'], ['start-end', 'top-right'], ['end-start', 'bottom-left'], ['end-end', 'bottom-right'], ['inline-size', 'width'], ['block-size', 'height']];
function twin(n) {
  for (const [l, p] of LOGICAL) {
    if (n.includes(l)) return n.replace(l, p);
    const re = new RegExp(`(^|-)${p}(-|$)`);
    if (re.test(n)) return n.replace(re, `$1${l}$2`);
  }
  return null;
}
/* CSS names the table's rows set, with the row's word: each held name, and through mdn-data each longhand of a held shorthand. */
function cssCovered(table, mdn) {
  const by = new Map();
  const held = table.rows.flatMap((r) => [r.css].flat().filter(Boolean).map((n) => [n, r.word]));
  for (const [n, word] of held) if (!by.has(n)) by.set(n, { word, via: null });
  const add = (n, word, via) => {
    const c = mdn[n]?.computed;
    if (Array.isArray(c)) for (const l of c) if (l !== n && !by.has(l)) { by.set(l, { word, via }); add(l, word, via); }
  };
  for (const [n, word] of held) add(n, word, n);
  return by;
}
/* A choice among CSS's properties: those that place a box among its page's boxes (https://www.w3.org/TR/css-position-3/,
   https://www.w3.org/TR/CSS2/visuren.html#floats). */
const CSS_PLACEMENT = ['position', 'top', 'right', 'bottom', 'left', 'inset-block-start', 'inset-block-end', 'inset-inline-start', 'inset-inline-end', 'z-index', 'float', 'clear'];

function cssEntries(list, table) {
  const mdn = read(CC, 'vendor', 'mdn-data', 'css', 'properties.json');
  const standard = new Set(read(CC, 'css-properties.json').properties);
  const covered = cssCovered(table, mdn);
  const losses = [], out = [], trip = tripLost('css');
  for (const n of list.names) {
    const c = covered.get(n);
    if (c && !c.via) continue;
    const t = twin(n);
    const tc = t && covered.get(t);
    if (trip.has(n) && !c) losses.push({ list: 'css', name: n, why: trip.get(n) });
    else if (c) out.push({ list: 'css', name: n, why: `computed: mdn-data gives it as a longhand of ${c.via}, which the table's row ${c.word} holds` });
    else if (CSS_PLACEMENT.includes(n)) out.push({ list: 'css', name: n, why: 'placement: it places the box among its page\'s boxes, not the component itself' });
    else if (tc) out.push({ list: 'css', name: n, why: `computed: under left-to-right horizontal writing, stage 0's only direction, css-logical maps it onto ${t}, which the row ${tc.word} sets` });
    else if (!standard.has(n)) losses.push({ list: 'css', name: n, why: 'nonstandard: not among mdn-data\'s standard unprefixed properties, so no contract word names it' });
    else losses.push({ list: 'css', name: n, why: 'unsupported: no row of the table carries it, so no contract can say it and the round trip drops it' });
  }
  return { losses, out };
}

function markupEntries(list, held) {
  const losses = [];
  for (const n of list.names) {
    if (held.has(n)) continue;
    losses.push({ list: 'button', name: n, why: list.aria.has(n)
      ? 'unsupported: the table has no html row for this role or state yet, so it reaches neither Figma nor CSS'
      : 'unsupported: the table has no html row for this attribute yet, so it reaches neither Figma nor CSS' });
  }
  return { losses };
}

/* ---- the file ---- */

async function build() {
  const table = read(HERE, 'table.json');
  const heldIn = (field) => new Set(table.rows.flatMap((r) => [r[field]].flat().filter(Boolean)));
  const figma = figmaList();
  const css = await cssList();
  const markup = markupList();
  const f = figmaEntries(figma, heldIn('figma'));
  const c = cssEntries(css, table);
  const b = markupEntries(markup, heldIn('html'));
  return {
    about: 'Generated by losses.mjs, never edited by hand: every entry of Figma\'s, the browser\'s and the markup\'s lists that table.json does not hold, each with its reason, from the sources named in `read`.',
    read: { figma: figma.version, css: css.version, button: markup.version, mdn: `mdn-data ${read(CC, 'vendor', 'package.json').devDependencies['mdn-data']}` },
    losses: [...f.losses, ...c.losses, ...b.losses],
    out: [...f.out, ...c.out],
  };
}

if (process.argv[1] && (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url)) {
  const text = `${JSON.stringify(await build(), null, 1)}\n`;
  if (process.argv.includes('--check')) {
    const same = fs.existsSync(OUT) && fs.readFileSync(OUT, 'utf8') === text;
    console.log(same ? 'losses.json is what its sources give' : 'losses.json differs from what its sources give: run node tools/round-trip/losses.mjs');
    process.exit(same ? 0 : 1);
  }
  fs.writeFileSync(OUT, text);
  console.log('losses.json written');
}
