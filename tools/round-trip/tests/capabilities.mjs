/* What is covered is never told by one library (the round trip's plan): every entry of the lists of what Figma, the browser
   and the button can do is held by the tool's table, named in its list of losses, or left out by name with a reason. Figma's
   list is the toolkit's figma-nodes.json, the browser's is read from Chrome each run; the button's is read from aria-query's roles and
   from html-names.json's button. Written by the
   test's hand; the builder never edits it. */
import fs from 'node:fs';
import path from 'node:path';
import { TOOL_DIR, ROOT, readJson, many, NAMES } from './case.mjs';
import { FIGMA_NODES, VENDOR_PACKAGE } from './outside.mjs';
import { launch, newPage, attach, navigate, call, chromeVersion } from '../../shared/cdp.mjs';
import { ariaRoles } from '../../shared/kb-facts.mjs';
import { attributesOf, htmlNames } from '../../shared/web-names.mjs';

/* Each list, and the field of a table row that holds its entries. */
const LISTS = { figma: 'figma', css: 'css', button: 'html' };

/* Figma's node types as the toolkit holds them: figma-nodes.json, made from @figma/plugin-typings by offline-figma.mjs --node-sets
   and held to the installed typings by test-offline-figma.mjs. Each type's props already hold its mixins'. */
const NODE_SETS = FIGMA_NODES;
const NODES = NAMES.figmaNodes.names;

/* The button's role and its states and properties, required and supported, inherited ones included (aria-query flattens
   them into each role's), as the toolkit vendors them: tools/ui-check/vendor/aria-roles.json, read through kb-facts.mjs, with
   aria-query's version in vendor/package.json. The vendored aria-query gives the button no aria-errormessage or aria-invalid, which
   WAI-ARIA 1.2 lists as global; the list follows the source. */
function ariaList() {
  const role = ariaRoles().roles?.button;
  if (!role) return { why: 'aria-roles.json holds no button role' };
  const version = readJson(VENDOR_PACKAGE).devDependencies?.['aria-query'];
  return { names: ['button', ...new Set([...(role.requiredProps || []), ...(role.props || [])])], version: `aria-query ${version || 'of unread version'}` };
}

/* The button element's own content attributes, the global ones left out, as the toolkit vendors them:
   tools/ui-check/vendor/html-names.json's elements.button (the WHATWG HTML standard's index through html-element-attributes),
   read through web-names.mjs, with the table's date. */
function htmlList() {
  const names = attributesOf('button');
  if (!names.length) return { why: 'html-names.json holds no attribute for the button' };
  return { names, version: `html-names.json of ${htmlNames().date || 'unread date'}` };
}

/* Every property (methods aside) of FrameNode, ComponentNode, ComponentSetNode, InstanceNode and TextNode, mixins included,
   and every node field of any type figma-nodes.json holds (`fields`, what an unused row may name, uncovered):
   { names, fields, version } or { why }. */
function figmaList(file = NODE_SETS) {
  if (!fs.existsSync(file)) return { why: `no ${path.relative(ROOT, file)}` };
  const sets = readJson(file);
  const missing = NODES.filter((t) => !Array.isArray(sets.types?.[t]?.props));
  if (missing.length) return { why: `${path.basename(file)} holds no props for ${missing.join(', ')}` };
  return { names: [...new Set(NODES.flatMap((t) => sets.types[t].props))].sort(), fields: Object.values(sets.types).flatMap((t) => t.props ?? []), version: sets.typings };
}

/* The property names Chrome computes on a blank page's root: { names, version } or { why }. */
async function browserLists() {
  const browser = await launch().catch((e) => e);
  if (browser instanceof Error) return { why: `Chrome did not start: ${browser.message}` };
  try {
    const tab = await attach(await newPage(browser.endpoint));
    await navigate(tab, 'http://round-trip.test/blank.html', { html: '<!doctype html><html><body></body></html>' });
    const names = await call(tab, () => [...getComputedStyle(document.documentElement)]);
    if (!Array.isArray(names) || !names.length) return { why: 'Chrome computed no property on a blank page' };
    return { names: [...new Set(names)].sort(), version: chromeVersion().trim() || 'Chrome of unread version' };
  } catch (e) { return { why: `Chrome could not be read: ${e.message}` }; } finally { await browser.close(); }
}

/* The three lists: { figma, css, button, versions }, or { why } where Figma's or the browser's could not be read. */
export async function loadLists() {
  const figma = figmaList();
  if (figma.why) return { why: figma.why };
  const aria = ariaList();
  if (aria.why) return { why: aria.why };
  const html = htmlList();
  if (html.why) return { why: html.why };
  const css = await browserLists();
  if (css.why) return { why: css.why };
  return { figma: figma.names, figmaFields: figma.fields, css: css.names, button: [...aria.names, ...html.names], versions: { figma: `figma-nodes.json, @figma/plugin-typings ${figma.version}`, css: css.version, button: `${aria.version}, ${html.version}` } };
}

/* A reason given for an entry: "<kind>: <words>" (REFERENCE.md, losses.json). An entry left out names one of these kinds; a
   loss may name any. The words are at least three and no placeholder. */
const OUT_KINDS = ['computed', 'editor', 'placement', 'deprecated', 'another kind', 'assigned'];
const PLACEHOLDER = /^(?:todo|tbd|fixme|n\/?a|none|why|reason|placeholder|later|x+|[?.\-]+)$/i;
function reasonFault(why, out) {
  if (typeof why !== 'string' || !why.trim()) return 'with no reason';
  const m = /^([^:]+):\s*(.*)$/.exec(why.trim());
  if (!m) return `with "${why}", not "<kind>: <words>"`;
  if (out && !OUT_KINDS.includes(m[1].trim())) return `with the kind "${m[1].trim()}", not one of ${OUT_KINDS.join(', ')}`;
  const words = m[2].trim().split(/\s+/).filter(Boolean);
  if (PLACEHOLDER.test(m[2].trim()) || words.length < 3) return `with "${m[2].trim()}", under three words or a placeholder`;
  return null;
}

/* Every entry neither held nor named, as "<list>: <name>", and each loss or leaving-out with no reason.
   table: { rows: [{ word, css, figma, html }] }; losses: { losses: [{ list, name, why }], out: [{ list, name, why }] };
   used: the words the contract's looks use. A row no look uses is measured by no round trip (2d judges only used words,
   2b never reads the table), so it holds its names only when they are real: every Figma field it names a node field of
   figma-nodes.json (lists.figmaFields, any node type) and every CSS property in the browser's list; else it holds none. */
export function uncovered(lists, table, losses, used = new Set()) {
  const faults = [];
  const named = {};
  for (const kind of ['losses', 'out']) {
    for (const e of many(losses?.[kind])) {
      if (!e || !(e.list in LISTS) || typeof e.name !== 'string') { faults.push(`${kind}: an entry names no list and name: ${JSON.stringify(e)}`); continue; }
      const bad = reasonFault(e.why, kind === 'out');
      if (bad) faults.push(`${e.list}: ${e.name}: ${kind === 'out' ? 'left out' : 'named as a loss'} ${bad}`);
      (named[e.list] ||= new Set()).add(e.name);
    }
  }
  for (const [list, field] of Object.entries(LISTS)) {
    const real = (r) => used.has(r?.word) || (many(r?.figma).every((x) => (lists.figmaFields ?? lists.figma)?.includes(x)) && many(r?.css).every((x) => lists.css?.includes(x)));
    const held = new Set(many(table?.rows).filter(real).flatMap((r) => many(r?.[field])));
    for (const n of lists[list] || []) if (!held.has(n) && !named[list]?.has(n)) faults.push(`${list}: ${n}`);
  }
  return faults;
}

/* `used`: the words the contract's looks use (uncovered). The line milestone 2 prints beside its marks: "holds: …", "fails: <why>" or "not checked: <why>", with the counts and versions read. */
export async function capabilitiesLine(few, used = new Set()) {
  const lists = await loadLists();
  if (lists.why) return `not checked: ${lists.why}`;
  const size = `figma ${lists.figma.length} (${lists.versions.figma}), css ${lists.css.length} (${lists.versions.css}), button ${lists.button.length} (${lists.versions.button})`;
  const want = [['table', path.join(TOOL_DIR, 'table.json')], ['list of losses', path.join(TOOL_DIR, 'losses.json')]];
  const absent = want.filter(([, f]) => !fs.existsSync(f)).map(([what, f]) => `no ${what} at ${path.relative(ROOT, f)}`);
  if (absent.length) return `fails: ${absent.join('; ')}, so none of the lists (${size}) is held`;
  let table, losses;
  try { table = readJson(want[0][1]); losses = readJson(want[1][1]); } catch (e) { return `fails: ${e.message}`; }
  const gaps = uncovered(lists, table, losses, used);
  return gaps.length ? `fails: ${gaps.length} entries neither held nor named (${size}): ${few(gaps)}` : `holds: every entry (${size}) is held, named as a loss or left out`;
}
