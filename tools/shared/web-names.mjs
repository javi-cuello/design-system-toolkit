#!/usr/bin/env node
/*
 * The names the web platform keeps, each read from a published source and held here once: HTML's elements, the
 * attributes each takes, the ones every element takes, the yes-or-no ones and the event handlers every element takes in
 * React (ui-check/vendor/html-names.json),
 * WAI-ARIA's attributes (aria-roles.json beside it), CSS's words every property takes (component-contract's
 * css-properties.json), and what each framework keeps besides (framework-names.json). Any tool that asks "is this name
 * HTML's?" asks here; toolkit-check/test-outside-lists.mjs refuses a second copy.
 *
 *   clashOf('type', 'button')          → { name: 'type', of: 'HTML', on: 'button' }
 *   clashOf('type', 'div')             → null
 *   clashOf('page', 'div', 'kirby')    → { name: 'page', of: 'Kirby', on: 'div' }
 *   attributesOf('input'), takes('div', 'disabled'), isBoolean('checked')
 *
 * Made again, by hand, at the versions ui-check/vendor/package.json pins, from their unpacked npm packages, whose files are
 * read as text and never run; what is read of them is kept in ui-check/vendor/html-names/, where test-web-names.mjs makes
 * the table again:
 *   node tools/shared/web-names.mjs --from <html-element-attributes> <html-tag-names> <property-information> <@types/react>
 */
// (JSON modules, so a page imports this file as Node does: the contract editor's warning asks the same clashOf)
import html from '../ui-check/vendor/html-names.json' with { type: 'json' };
import aria from '../ui-check/vendor/aria-roles.json' with { type: 'json' };
import css from '../component-contract/css-properties.json' with { type: 'json' };
import FRAMEWORK_NAMES from './framework-names.json' with { type: 'json' };

export { FRAMEWORK_NAMES };
export const htmlNames = () => html;
const ARIA = new Set(Object.values(aria.roles).flatMap((r) => r.props));
export const ariaNames = () => ARIA;
// (`role`: WAI-ARIA's own attribute, on every element, https://www.w3.org/TR/wai-aria-1.2/#host_general_role; the
// packages list HTML's attributes and ARIA's states and properties, and it is neither)
const ROLE = 'role';

/* CSS's words every property takes (https://www.w3.org/TR/css-cascade-5/#defaulting-keywords), read from mdn-data's
   syntax of `all`, which takes them alone; `cssWide(...more)` a test that a written value is one, or one of `more`. */
export const CSS_WIDE = Object.freeze(css.wide);
/* The initial value of a CSS longhand, as mdn-data states it: what a property says where nothing sets it. */
export const cssInitial = (p) => css.initial[p];
export const cssWide = (more = [], less = []) => { const all = new Set([...CSS_WIDE.filter((k) => !less.includes(k)), ...more]); return (v) => all.has(String(v ?? '').trim().toLowerCase()); };

/* The elements that have no content (https://html.spec.whatwg.org/multipage/syntax.html#void-elements: no published
   table marks them, so this is the standard's own sentence, held here once). */
export const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);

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
// (React's name for each, onPaste and its onPasteCapture: one a single element takes, a dialog's onClose, is not here)
export const handlers = () => htmlNames().handlers;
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

/* The name a prop that clashes takes in code: `<name>Option` (code-standard rule 9), numbered where another of `names`
   (a Set or a list) is that already. The converters and the contract editor's warning both ask here. */
export function optionName(name, names = []) {
  const has = new Set(names), to = `${name}Option`;
  if (!has.has(to)) return to;
  let i = 2; while (has.has(to + i)) i++;
  return to + i;
}

/* A clash in words, the element and whose name it is: "HTML's type on <button>". */
export const clashSaid = (x) => `${x.of}'s ${x.name} on <${x.on}>`;

const domAttributes = (types) => /^([ \t]*)interface DOMAttributes<T> \{\n([\s\S]*?)^\1\}/m.exec(types);
/* What is read of each package: its file, the name it is kept under, and the part of it kept. */
export const HTML_SOURCES = {
  'html-element-attributes': { file: 'index.js', as: 'html-element-attributes.js' }, 'html-tag-names': { file: 'index.js', as: 'html-tag-names.js' },
  'property-information': { file: 'lib/html.js', as: 'property-information.js' }, '@types/react': { file: 'index.d.ts', as: 'types-react.d.ts', part: (text) => `${domAttributes(text)[0]}\n` },
};
/* A data file's one list or map, read as text. Anything but quoted words, lists and maps is refused by the JSON reader. */
function literalOf(text, name) {
  const at = new RegExp(`^export const ${name} = ([[{][\\s\\S]*?^[\\]}])`, 'm').exec(text);
  if (!at) throw new Error(`web-names: no ${name} in this file`);
  return JSON.parse(at[1].replace(/'/g, '"').replace(/^(\s*)(\w+):/gm, '$1"$2":'));
}
/* A block with no comment in it, of either kind, whichever opens first. */
const bare = (block) => block.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '');
/* The lines of a bare block of `file`, each as `shape` reads it whole: any but an empty one that it does not is refused. */
const linesOf = (block, shape, file) => block.split('\n').map((l) => l.trimEnd()).filter(Boolean).map((l) => {
  const m = shape.exec(l);
  if (!m) throw new Error(`web-names: ${file}'s line is not one this reads: ${l.trim()}`);
  return m;
});
/* property-information's HTML properties: each one's attribute, its name in lower case where the file gives no other, and its kinds. */
function infoFrom(text) {
  const block = (k) => (new RegExp(`^  ${k}: \\{\\n([\\s\\S]*?)^  \\}`, 'm').exec(text) || [])[1], spelt = block('attributes'), props = block('properties');
  if (!spelt || !props || !/^  transform: caseInsensitiveTransform$/m.test(text)) throw new Error('web-names: property-information\'s lib/html.js is not the file this reads');
  const to = Object.fromEntries(linesOf(bare(spelt), /^ {4}(\w+): '([^']+)',?$/, 'property-information').map((m) => [m[1], m[2]]));
  return linesOf(bare(props), /^ {4}(\w+): (\w+(?: \| \w+)*),?$/, 'property-information').map((m) => {
    const kinds = m[2].split(' | ');
    return { attribute: to[low(m[1])] || low(m[1]), boolean: kinds.includes('boolean'), overloadedBoolean: kinds.includes('overloadedBoolean') };
  });
}

/* html-names.json's text, from the packages' files (`texts`, by package) and the release and day of each (sources.json). */
export function htmlNamesJson(texts, { date, packages }) {
  const table = htmlFrom({ attributes: literalOf(texts['html-element-attributes'], 'htmlElementAttributes'), names: literalOf(texts['html-tag-names'], 'htmlTagNames'), info: infoFrom(texts['property-information']), types: texts['@types/react'] });
  return `${JSON.stringify({ source: 'Made by tools/shared/web-names.mjs --from, never edited by hand: html-element-attributes (which attribute is on which element, and on every one: the WHATWG HTML standard\'s index, with the obsolete ones browsers keep), html-tag-names (the elements), property-information (the yes-or-no ones) and @types/react (the handlers every element takes, its DOMAttributes)',
    heldBy: 'tools/shared/test-web-names.mjs "html-names.json is what the published files say"', date, packages, ...table }, null, 1)}\n`;
}
function htmlFrom({ attributes, names, info, types }) {
  const { '*': global, ...elements } = attributes, sorted = (x) => [...new Set(x)].sort();
  const flags = (k) => sorted(info.filter((p) => p[k]).map((p) => p.attribute));
  // (a yes-or-no one no element has in the index is not HTML's: scoped, seamless and three more, 2026-12-25)
  const known = new Set([...global, ...Object.values(elements).flat()]);
  return { global: sorted(global), elements: Object.fromEntries(Object.keys(elements).sort().map((e) => [e, sorted(elements[e])])), boolean: flags('boolean').filter((a) => known.has(a)), overloaded: flags('overloadedBoolean').filter((a) => known.has(a)), handlers: handlersFrom(types), names: sorted(names) };
}
/* The handlers React types on every element: the `on` members of its `DOMAttributes`, which every element's props extend.
   A file without that interface, or with none in it, or a member in a shape this does not read, is refused, never read as no
   handler. A member that is an object ({ … }) is one member. */
export function handlersFrom(types) {
  const at = domAttributes(types), out = at ? linesOf(bare(at[2]).replace(/\{[^{}]*\}/g, 'object'), /^\s*(\w+)\??: [^;]+;$/, '@types/react').map((m) => m[1]).filter((k) => /^on[A-Z]/.test(k)) : [];
  if (!out.length) throw new Error('web-names: no DOMAttributes with handlers in @types/react\'s index.d.ts');
  return [...new Set(out)].sort();
}

// the table made again, in Node alone
if (typeof process !== 'undefined' && process.argv[2] === '--from') (async () => {
  const fs = (await import('node:fs')).default, path = (await import('node:path')).default, { fileURLToPath } = await import('node:url');
  if (!(() => { try { return fs.realpathSync(process.argv[1] || '') === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })()) return;
  const dirs = process.argv.slice(3).map((d) => path.resolve(d));
  if (dirs.length !== 4) { console.error('--from <html-element-attributes> <html-tag-names> <property-information> <@types/react> (package folders)'); process.exit(2); }
  const names = Object.keys(HTML_SOURCES), read = (d, f) => fs.readFileSync(path.join(d, f), 'utf8'), made = dirs.map((d) => JSON.parse(read(d, 'package.json')));
  if (made.some((p, i) => p.name !== names[i])) { console.error(`--from takes ${names.join(', ')}, in that order; given ${made.map((p) => p.name).join(', ')}`); process.exit(2); }
  const said = { date: new Date().toISOString().slice(0, 10), packages: Object.fromEntries(made.map((p) => [p.name, p.version])) };
  const texts = Object.fromEntries(names.map((k, i) => { const { file, part = (t) => t } = HTML_SOURCES[k]; return [k, part(read(dirs[i], file))]; })), json = htmlNamesJson(texts, said), out = JSON.parse(json);
  const kept = new URL('../ui-check/vendor/html-names/', import.meta.url);
  for (const k of names) fs.writeFileSync(new URL(HTML_SOURCES[k].as, kept), texts[k]);
  fs.writeFileSync(new URL('sources.json', kept), `${JSON.stringify(said, null, 2)}\n`);
  fs.writeFileSync(new URL('../ui-check/vendor/html-names.json', import.meta.url), json);
  console.log(`html-names.json: ${out.names.length} elements, ${out.global.length} attributes on every one, ${out.boolean.length} yes-or-no, ${out.handlers.length} handlers`);
})();
