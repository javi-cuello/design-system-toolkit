#!/usr/bin/env node
/*
 * The names the web platform keeps, each read from a published source and held here once: HTML's elements, the
 * attributes each takes, the ones every element takes and the yes-or-no ones (ui-check/vendor/html-names.json),
 * WAI-ARIA's attributes (aria-roles.json beside it), CSS's words every property takes (component-contract's
 * css-properties.json), and what each framework keeps besides (framework-names.json). Any tool that asks "is this name
 * HTML's?" asks here; toolkit-check/test-outside-lists.mjs refuses a second copy.
 *
 *   clashOf('type', 'button')          → { name: 'type', of: 'HTML', on: 'button' }
 *   clashOf('type', 'div')             → null
 *   clashOf('page', 'div', 'kirby')    → { name: 'page', of: 'Kirby', on: 'div' }
 *   attributesOf('input'), takes('div', 'disabled'), isBoolean('checked')
 *
 * Made again, by hand, at the versions ui-check/vendor/package.json pins, from their unpacked npm packages:
 *   node tools/shared/web-names.mjs --from <html-element-attributes> <html-tag-names> <property-information>
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HTML_FILE = new URL('../ui-check/vendor/html-names.json', import.meta.url);
const read = (u) => JSON.parse(fs.readFileSync(new URL(u, import.meta.url), 'utf8'));
let html = null, aria = null;
export const htmlNames = () => html || (html = read(HTML_FILE));
const ariaNames = () => aria || (aria = new Set(Object.values(read('../ui-check/vendor/aria-roles.json').roles).flatMap((r) => r.props)));
export const FRAMEWORK_NAMES = read('./framework-names.json');
// (`role`: WAI-ARIA's own attribute, on every element, https://www.w3.org/TR/wai-aria-1.2/#host_general_role; the
// packages list HTML's attributes and ARIA's states and properties, and it is neither)
const ROLE = 'role';

/* CSS's words every property takes (https://www.w3.org/TR/css-cascade-5/#defaulting-keywords), read from mdn-data's
   syntax of `all`, which takes them alone; `cssWide(...more)` a test that a written value is one, or one of `more`. */
export const CSS_WIDE = Object.freeze(read('../component-contract/css-properties.json').wide);
export const cssWide = (more = [], less = []) => { const all = new Set([...CSS_WIDE.filter((k) => !less.includes(k)), ...more]); return (v) => all.has(String(v ?? '').trim().toLowerCase()); };

const low = (s) => String(s).toLowerCase();
// a custom element, whose name holds a hyphen (https://html.spec.whatwg.org/multipage/custom-elements.html#valid-custom-element-name)
const custom = (el) => /^[a-z][^A-Z]*-/.test(el);
let every = null;
const everyAttribute = () => every || (every = new Set([...htmlNames().global, ...Object.values(htmlNames().elements).flat()]));
export const isElement = (n) => htmlNames().names.includes(n);
export const isAttribute = (n) => everyAttribute().has(n) || n === ROLE || ariaNames().has(n);
export const attributesOf = (el) => (htmlNames().elements[el] || []);
export const takes = (el, attr) => htmlNames().global.includes(attr) || attributesOf(el).includes(attr);
// (`hidden` is yes-or-no with one more word, until-found: `overloaded`, off where it is absent as the others are)
export const isBoolean = (attr) => htmlNames().boolean.includes(attr) || htmlNames().overloaded.includes(attr);
export const booleans = () => [...htmlNames().boolean, ...htmlNames().overloaded];

/* The name a prop would take from the element it is drawn on, or from the framework it is written for; null where none.
   As the framework spells it (className) and in any case (tabIndex is tabindex, acceptCharset accept-charset). On a
   custom element any attribute HTML has anywhere, as an attribute of one picks a name the platform has never used
   (code-standard rule 10). `content`: the prop is the component's content. */
export function clashOf(name, el, framework = null, { content = false } = {}) {
  const fw = framework ? FRAMEWORK_NAMES[framework] : null;
  if (framework && !fw) throw new Error(`web-names: no entry for ${framework} in framework-names.json`);
  if (!custom(el) && !isElement(el)) throw new Error(`web-names: <${el}> is no HTML element`);
  if (fw && fw.reserved.includes(name) && !(content && fw.content.includes(name))) return { name, of: fw.label, on: el };
  const a = low((fw && fw.spelt[name]) || name), hit = a === ROLE || ariaNames().has(a) ? a
    : (custom(el) ? [...everyAttribute()] : [...htmlNames().global, ...attributesOf(el)]).find((x) => x === a || x.replace(/-/g, '') === a);
  return hit ? { name: hit, of: hit === ROLE || hit.startsWith('aria-') ? 'ARIA' : 'HTML', on: el } : null;
}

/* The table, from the packages' own data. */
export function htmlFrom({ attributes, names, info }) {
  const { '*': global, ...elements } = attributes, sorted = (x) => [...new Set(x)].sort();
  const flags = (k) => sorted(Object.values(info).filter((p) => p[k]).map((p) => low(p.attribute)));
  const known = new Set([...global, ...Object.values(elements).flat()]);
  return { global: sorted(global), elements: Object.fromEntries(Object.keys(elements).sort().map((e) => [e, sorted(elements[e])])), boolean: flags('boolean').filter((a) => known.has(a)), overloaded: flags('overloadedBoolean').filter((a) => known.has(a)), names: sorted(names) };
}

const isMain = (() => { try { return fs.realpathSync(process.argv[1] || '') === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
if (isMain) (async () => {
  const dirs = process.argv.slice(3).map((d) => path.resolve(d));
  if (process.argv[2] !== '--from' || dirs.length !== 3) { console.error('--from <html-element-attributes> <html-tag-names> <property-information> (package folders)'); process.exit(2); }
  const [a, n, i] = await Promise.all(dirs.map((d) => import(pathToFileURL(path.join(d, 'index.js')).href)));
  const packages = Object.fromEntries(dirs.map((d) => { const p = JSON.parse(fs.readFileSync(path.join(d, 'package.json'), 'utf8')); return [p.name, p.version]; }));
  const infoOf = Object.fromEntries(Object.entries(i.html.property).map(([k, p]) => [k, { attribute: p.attribute, boolean: p.boolean, overloadedBoolean: p.overloadedBoolean }]));
  const out = { source: 'Made by tools/shared/web-names.mjs --from, never edited by hand: html-element-attributes (which attribute is on which element, and on every one: the WHATWG HTML standard\'s index, with the obsolete ones browsers keep), html-tag-names (the elements) and property-information (the yes-or-no ones)', date: new Date().toISOString().slice(0, 10), packages, ...htmlFrom({ attributes: a.htmlElementAttributes, names: n.htmlTagNames, info: infoOf }) };
  fs.writeFileSync(HTML_FILE, JSON.stringify(out, null, 1) + '\n');
  console.log(`html-names.json: ${out.names.length} elements, ${out.global.length} attributes on every one, ${out.boolean.length} yes-or-no`);
})();
