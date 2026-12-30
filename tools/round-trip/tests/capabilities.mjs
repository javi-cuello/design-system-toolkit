/* What is covered is never told by one library (the round trip's plan): every entry of the lists of what Figma, the browser
   and the button can do is held by the tool's table, named in its list of losses, or left out by name with a reason. Figma's
   list is the toolkit's figma-nodes.json, the browser's is read from Chrome each run; the button's is read from aria-query's roles and
   from Chrome's HTMLButtonElement. Written by the
   test's hand; the builder never edits it. */
import fs from 'node:fs';
import path from 'node:path';
import { TOOL_DIR, ROOT, readJson, many, NAMES } from './case.mjs';
import { FIGMA_NODES, VENDOR_PACKAGE } from './outside.mjs';
import { launch, newPage, attach, navigate, call, chromeVersion } from '../../shared/cdp.mjs';
import { ariaRoles } from '../../shared/kb-facts.mjs';

/* Each list, and the field of a table row that holds its entries. */
const LISTS = { figma: 'figma', css: 'css', button: 'html' };

/* Figma's node types as the toolkit holds them: figma-nodes.json, made from @figma/plugin-typings by offline-figma.mjs --node-sets
   and held to the installed typings by test-offline-figma.mjs. Each type's props already hold its mixins'. */
const NODE_SETS = FIGMA_NODES;
const NODES = NAMES.figmaNodes.names;

/* The button's role and its states and properties, required and supported, inherited ones included (aria-query flattens
   them into each role's), as the toolkit vendors them: tools/ui-check/vendor/aria-roles.json, read through kb-facts.mjs, with
   aria-query's version in vendor/package.json. aria-query 5.3.2 gives the button no aria-errormessage or aria-invalid, which
   WAI-ARIA 1.2 lists as global; the list follows the source. */
function ariaList() {
  const role = ariaRoles().roles?.button;
  if (!role) return { why: 'aria-roles.json holds no button role' };
  const version = readJson(VENDOR_PACKAGE).devDependencies?.['aria-query'];
  return { names: ['button', ...new Set([...(role.requiredProps || []), ...(role.props || [])])], version: `aria-query ${version || 'of unread version'}` };
}

/* The button element's own content attributes, the global ones left out: HTMLButtonElement.prototype's own accessors in the
   page's browser, each named by lowercasing and stripping a trailing "element" (popoverTargetElement: popovertarget). An
   accessor is kept only when setting that attribute on a button in the page moves it, so the ones with no content attribute
   (willValidate, validity, validationMessage, labels) fall out by observation, never by a list kept here. Runs in the page. */
function buttonAttributes() {
  const shape = (v) => (v === null || v === undefined ? null : v instanceof Element ? `#${v.id}` : typeof v === 'object' ? 'object' : v);
  const own = Object.entries(Object.getOwnPropertyDescriptors(HTMLButtonElement.prototype)).filter(([, d]) => d.get).map(([k]) => k);
  const tries = ['x', 'reset', 'post', 'text/plain', 'hide', '--x'];
  const out = [];
  for (const prop of own) {
    const attr = prop.toLowerCase().replace(/element$/, '');
    const fresh = document.createElement('button');
    document.body.append(fresh);
    const before = shape(fresh[prop]);
    fresh.remove();
    const moves = tries.some((v) => {
      const b = document.createElement('button');
      document.body.append(b);
      b.setAttribute(attr, v);
      const after = shape(b[prop]);
      b.remove();
      return after !== before;
    });
    if (moves) out.push(attr);
  }
  return out;
}

/* Every property (methods aside) of FrameNode, ComponentNode, ComponentSetNode, InstanceNode and TextNode, mixins included:
   { names, version } or { why }. */
function figmaList(file = NODE_SETS) {
  if (!fs.existsSync(file)) return { why: `no ${path.relative(ROOT, file)}` };
  const sets = readJson(file);
  const missing = NODES.filter((t) => !Array.isArray(sets.types?.[t]?.props));
  if (missing.length) return { why: `${path.basename(file)} holds no props for ${missing.join(', ')}` };
  return { names: [...new Set(NODES.flatMap((t) => sets.types[t].props))].sort(), version: sets.typings };
}

/* The property names Chrome computes on a blank page's root, and the button element's content attributes (buttonAttributes):
   { names, button, version } or { why }. The page holds a form that is also a popover, id "x", for the attributes that name one. */
async function browserLists() {
  const browser = await launch().catch((e) => e);
  if (browser instanceof Error) return { why: `Chrome did not start: ${browser.message}` };
  try {
    const tab = await attach(await newPage(browser.endpoint));
    await navigate(tab, 'http://round-trip.test/blank.html', { html: '<!doctype html><html><body><form id="x" popover></form></body></html>' });
    const names = await call(tab, () => [...getComputedStyle(document.documentElement)]);
    if (!Array.isArray(names) || !names.length) return { why: 'Chrome computed no property on a blank page' };
    const button = await call(tab, buttonAttributes);
    if (!Array.isArray(button) || !button.length) return { why: 'Chrome gave the button element no content attribute' };
    return { names: [...new Set(names)].sort(), button, version: chromeVersion().trim() || 'Chrome of unread version' };
  } catch (e) { return { why: `Chrome could not be read: ${e.message}` }; } finally { await browser.close(); }
}

/* The three lists: { figma, css, button, versions }, or { why } where Figma's or the browser's could not be read. */
export async function loadLists() {
  const figma = figmaList();
  if (figma.why) return { why: figma.why };
  const aria = ariaList();
  if (aria.why) return { why: aria.why };
  const css = await browserLists();
  if (css.why) return { why: css.why };
  return { figma: figma.names, css: css.names, button: [...aria.names, ...css.button], versions: { figma: `figma-nodes.json, @figma/plugin-typings ${figma.version}`, css: css.version, button: `${aria.version}, ${css.version}` } };
}

/* A reason given for an entry: "<kind>: <words>" (REFERENCE.md, losses.json). An entry left out names one of these kinds; a
   loss may name any. The words are at least three and no placeholder. */
const OUT_KINDS = ['computed', 'editor', 'placement', 'deprecated', 'another kind'];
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
   table: { rows: [{ word, css, figma, html }] }; losses: { losses: [{ list, name, why }], out: [{ list, name, why }] }. */
export function uncovered(lists, table, losses) {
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
    const held = new Set(many(table?.rows).flatMap((r) => many(r?.[field])));
    for (const n of lists[list] || []) if (!held.has(n) && !named[list]?.has(n)) faults.push(`${list}: ${n}`);
  }
  return faults;
}

/* The line milestone 2 prints beside its marks: "holds: …", "fails: <why>" or "not checked: <why>", with the counts and versions read. */
export async function capabilitiesLine(few) {
  const lists = await loadLists();
  if (lists.why) return `not checked: ${lists.why}`;
  const size = `figma ${lists.figma.length} (${lists.versions.figma}), css ${lists.css.length} (${lists.versions.css}), button ${lists.button.length} (${lists.versions.button})`;
  const want = [['table', path.join(TOOL_DIR, 'table.json')], ['list of losses', path.join(TOOL_DIR, 'losses.json')]];
  const absent = want.filter(([, f]) => !fs.existsSync(f)).map(([what, f]) => `no ${what} at ${path.relative(ROOT, f)}`);
  if (absent.length) return `fails: ${absent.join('; ')}, so none of the lists (${size}) is held`;
  let table, losses;
  try { table = readJson(want[0][1]); losses = readJson(want[1][1]); } catch (e) { return `fails: ${e.message}`; }
  const gaps = uncovered(lists, table, losses);
  return gaps.length ? `fails: ${gaps.length} entries neither held nor named (${size}): ${few(gaps)}` : `holds: every entry (${size}) is held, named as a loss or left out`;
}
