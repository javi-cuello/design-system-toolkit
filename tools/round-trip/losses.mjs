#!/usr/bin/env node
/* Writes losses.json: every entry of Figma's, the browser's and the button's published lists that table.json does not hold,
   each with its reason (stage-0-m2-button.md step 4; the tests' REFERENCE.md, losses.json). Generated (toolkit-standard §D 23): the
   lists are read from their versioned sources, never typed here: Figma's from figma-nodes.json (made from @figma/plugin-typings)
   and the typings' own doc comments for @deprecated; the browser's from the property names Chrome computes on a blank page's
   root; the button's from the vendored aria-query (aria-roles.json) and html-names.json. A reason comes from a rule over a source
   (readonly in the typings, a longhand of a held shorthand in mdn-data, the physical twin of a held logical property in
   css-logical, not in mdn-data's standard set), or from the few groups named below, each a choice among those names with the
   page that settles it (§D 15); what no rule settles is a loss, said as one. The same input gives the same bytes.
   Run: node tools/round-trip/losses.mjs [--check] */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, newPage, attach, navigate, call, chromeVersion } from '../shared/cdp.mjs';
import { ariaRoles } from '../shared/kb-facts.mjs';
import { attributesOf, htmlNames } from '../shared/web-names.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TOOLS = path.resolve(HERE, '..');
const ROOT = path.resolve(TOOLS, '..');
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const OUT = path.join(HERE, 'losses.json');
const CC = path.join(TOOLS, 'component-contract');

/* A choice among figma-nodes.json's types (the plugin typings' NodeType, https://www.figma.com/plugin-docs/api/nodes/): the
   ones the drawer draws a component with, a set of components, each a frame, its instances and its text. */
const NODE_TYPES = ['FRAME', 'COMPONENT', 'COMPONENT_SET', 'INSTANCE', 'TEXT'];

/* ---- the lists ---- */

function figmaList() {
  const sets = read(path.join(CC, 'figma-nodes.json'));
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

function buttonList() {
  const role = ariaRoles().roles.button;
  const aria = ['button', ...new Set([...(role.requiredProps || []), ...(role.props || [])])];
  const ariaVersion = read(path.join(TOOLS, 'ui-check', 'vendor', 'package.json')).devDependencies['aria-query'];
  return { names: [...aria, ...attributesOf('button')], aria: new Set(aria), version: `aria-query ${ariaVersion}, html-names.json of ${htmlNames().date}` };
}

/* ---- the rules ---- */

/* Choices among Figma's fields, each group by what the plugin typings' doc comment of each field says it is
   (https://www.figma.com/plugin-docs/api/node-properties/). */
const FIGMA_GROUPS = [
  ['placement', 'where the node sits on its canvas or in its parent, not what the component is', ['x', 'y', 'rotation', 'relativeTransform', 'absoluteTransform', 'absoluteBoundingBox', 'absoluteRenderBounds', 'constraints', 'parent']],
  ['editor', 'the editor\'s own state or handoff notes, not the design', ['locked', 'expanded', 'guides', 'exportSettings', 'devStatus', 'annotations', 'autoRename', 'isAsset', 'attachedConnectors', 'stuckNodes']],
];
/* A choice among Figma's fields (same page): the ones Figma assigns a node when it is made or published, its identity and
   not derived from any other entry, so `computed` does not name them; none of the five kinds of `out` (the tests'
   REFERENCE.md) says "assigned", so each is a loss of that kind. */
const ASSIGNED = ['id', 'type', 'key', 'remote', 'removed'];
/* A choice among Figma's fields (same page): the ones the contract's parts and options carry through the drawer's structure,
   not through a row of the table. */
const STRUCTURE = ['children', 'name', 'characters', 'componentPropertyDefinitions', 'componentPropertyReferences', 'componentProperties', 'variantProperties', 'variantGroupProperties', 'defaultVariant', 'mainComponent', 'description'];

function figmaEntries(list, held) {
  const losses = [], out = [];
  const group = new Map(FIGMA_GROUPS.flatMap(([kind, why, names]) => names.map((n) => [n, `${kind}: ${why}`])));
  for (const n of list.names) {
    if (held.has(n)) continue;
    if (list.deprecated.has(n)) out.push({ list: 'figma', name: n, why: 'deprecated: every declaration of it in the plugin typings carries @deprecated' });
    else if (group.has(n)) out.push({ list: 'figma', name: n, why: group.get(n) });
    else if (ASSIGNED.includes(n)) losses.push({ list: 'figma', name: n, why: 'assigned: Figma gives it to the node when it is made or published, so no contract states it' });
    else if (STRUCTURE.includes(n)) losses.push({ list: 'figma', name: n, why: 'structure: the contract\'s parts and options carry it through the drawer, but no row of the table holds it' });
    else if (list.readonly.has(n)) out.push({ list: 'figma', name: n, why: 'computed: readonly in the plugin typings, so Figma sets it itself and a plugin never writes it' });
    else losses.push({ list: 'figma', name: n, why: 'unsupported: no row of the table carries it, so the button\'s contract cannot say it and the round trip drops it' });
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
  const mdn = read(path.join(CC, 'vendor', 'mdn-data', 'css', 'properties.json'));
  const standard = new Set(read(path.join(CC, 'css-properties.json')).properties);
  const covered = cssCovered(table, mdn);
  const losses = [], out = [];
  for (const n of list.names) {
    const c = covered.get(n);
    if (c && !c.via) continue;
    const t = twin(n);
    const tc = t && covered.get(t);
    if (c) out.push({ list: 'css', name: n, why: `computed: mdn-data gives it as a longhand of ${c.via}, which the table's row ${c.word} holds` });
    else if (CSS_PLACEMENT.includes(n)) out.push({ list: 'css', name: n, why: 'placement: it places the box among its page\'s boxes, not the component itself' });
    else if (tc) out.push({ list: 'css', name: n, why: `computed: under left-to-right horizontal writing, stage 0's only direction, css-logical maps it onto ${t}, which the row ${tc.word} sets` });
    else if (!standard.has(n)) losses.push({ list: 'css', name: n, why: 'nonstandard: not among mdn-data\'s standard unprefixed properties, so no contract word names it' });
    else losses.push({ list: 'css', name: n, why: 'unsupported: no row of the table carries it, so the button\'s contract cannot say it and the round trip drops it' });
  }
  return { losses, out };
}

function buttonEntries(list, held) {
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

export async function build() {
  const table = read(path.join(HERE, 'table.json'));
  const heldIn = (field) => new Set(table.rows.flatMap((r) => [r[field]].flat().filter(Boolean)));
  const figma = figmaList();
  const css = await cssList();
  const button = buttonList();
  const f = figmaEntries(figma, heldIn('figma'));
  const c = cssEntries(css, table);
  const b = buttonEntries(button, heldIn('html'));
  return {
    about: 'Generated by losses.mjs, never edited by hand: every entry of Figma\'s, the browser\'s and the button\'s lists that table.json does not hold, each with its reason, from the sources named in `read`.',
    read: { figma: figma.version, css: css.version, button: button.version, mdn: `mdn-data ${read(path.join(CC, 'vendor', 'package.json')).devDependencies['mdn-data']}` },
    losses: [...f.losses, ...c.losses, ...b.losses],
    out: [...f.out, ...c.out],
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const text = `${JSON.stringify(await build(), null, 1)}\n`;
  if (process.argv.includes('--check')) {
    const same = fs.existsSync(OUT) && fs.readFileSync(OUT, 'utf8') === text;
    console.log(same ? 'losses.json is what its sources give' : 'losses.json differs from what its sources give: run node tools/round-trip/losses.mjs');
    process.exit(same ? 0 : 1);
  }
  fs.writeFileSync(OUT, text);
  console.log('losses.json written');
}
