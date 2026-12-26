/* The project's own icons as its store holds them: the name each has in code, its files, and a file's SVG as the markup's
   tree. Reached through to-markup.mjs only; it imports nothing of it. */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

// (where a library holds them: to-markup-props projectIcons)
export const ICONS = Symbol('the project\'s own icons');
/* A stored icon's SVG as the markup's tree ({ tag, attrs: [[name, { lit }]], children }), each element one dom.js
   makes in SVG's namespace (SVG_TAGS) and each attribute a plain value: the file the snapshot exports, drawn as it is.
   Anything else in it (text, a style or on* attribute, an attribute named twice or by a name no markup takes, an href
   that points outside the file or a url() that does, an element not among those, markup that does not close), null:
   never drawn in part, the file being the store's, never trusted. Tested by test-to-markup.mjs. */
export const SVG_TAGS = ['svg', 'g', 'path', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'rect', 'defs', 'clipPath', 'mask', 'use', 'linearGradient', 'radialGradient', 'stop'];
export function svgTree(text) {
  const src = String(text).replace(/<\?xml[^>]*\?>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<!DOCTYPE[^>]*>/gi, '');
  const tag = /<(\/?)([A-Za-z][\w:-]*)((?:\s+[\w:-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g, stack = [{ children: [] }];
  let at = 0, m;
  const unescape = (v) => v.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  while ((m = tag.exec(src))) {
    if (src.slice(at, m.index).trim()) return null;
    at = tag.lastIndex;
    const [, close, name, rest, self] = m;
    if (close) { const top = stack.pop(); if (!top.tag || top.tag !== name || rest.trim()) return null; continue; }
    if (!SVG_TAGS.includes(name)) return null;
    const attrs = [...rest.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map((a) => [a[1], { lit: unescape(a[2] ?? a[3]) }]);
    // (a link only within the file: an href to a fragment, every url() one, so a stored file reaches nothing outside it)
    const outside = ([k, { lit }]) => (/(^|:)href$/i.test(k) && !lit.startsWith('#')) || [...lit.matchAll(/url\(\s*['"]?([^'")]*)/gi)].some((u) => !u[1].startsWith('#'));
    if (attrs.some(([k]) => k === 'style' || /^on/i.test(k) || !/^[A-Za-z_][\w.:-]*$/.test(k)) || new Set(attrs.map(([k]) => k)).size !== attrs.length || attrs.some(outside)) return null;
    const el = { tag: name, attrs, children: [] };
    stack[stack.length - 1].children.push(el);
    if (!self) stack.push(el);
  }
  if (src.slice(at).trim() || stack.length !== 1) return null;
  const [root] = stack[0].children;
  return stack[0].children.length === 1 && root.tag === 'svg' ? root : null;
}
/* A stored icon's tree (svgTree) as the markup draws it, one for both languages, React's attribute names camelCased as JSX
   spells them, the glyph hidden from assistive tech as a vector's is. Its size is the mark's, the placed layer's box the
   sheet gives it as every placed instance's: the file's own width and height (its export's, 24 where the design places it
   at 18, 20, 32 or 40) give way to the whole mark, a block so no line box moves it, over the file's viewBox (its width
   and height where it states none), so the glyph scales to the box; marked data-own-icon, which a reading takes as one
   mark drawn whole (from-code ownIconsRead, eval.mjs inPlaceOf). */
const jsxName = (k) => (/^(data|aria)-/.test(k) ? k : k === 'class' ? 'className' : k.replace(/[-:]([a-z])/g, (_, x) => x.toUpperCase()));
export function svgNode(t, jsx, root = true) {
  const own = new Map(t.attrs.map(([k, v]) => [k, v.lit])), box = !own.has('viewBox') && [own.get('width'), own.get('height')].every((x) => /^\d+(\.\d+)?$/.test(x || '')) ? [['viewBox', { lit: `0 0 ${own.get('width')} ${own.get('height')}` }]] : [];
  const attrs = root ? [...t.attrs.filter(([k]) => k !== 'width' && k !== 'height' && k !== 'display' && k !== 'aria-hidden' && k !== 'data-own-icon'), ...box, ['width', { lit: '100%' }], ['height', { lit: '100%' }], ['display', { lit: 'block' }], ['aria-hidden', { lit: 'true' }], ['data-own-icon', { lit: true }]] : t.attrs;
  return { tag: t.tag, attrs: attrs.map(([k, v]) => [jsx ? jsxName(k) : k, v]), children: t.children.map((x) => svgNode(x, jsx, false)) };
}
/* The one spelling of the project's own icons in code: the name of its set ("house"), as Figma gives a swap's value, and
   never its component's ("Icon/house"), two sets of one name told apart by `key`, each by its file's stem. A name of no
   icon of the project's is itself. */
export const iconNamed = (library, name, key = null) => {
  const I = library && library[ICONS], filed = I && I.keyed && I.keyed.get(key);
  return filed ? filed.stem : (I && I.named.get(name)) ?? name;
};
/* Every icon of the project's a prop may name: its name (iconNamed) → { size: file }, by name, each file one svgTree reads
   where it is drawn in place; the project's icon component draws any it is called for by its file's stem. A name two components share, one file holding one of them (ownIconOf's `twice`), is none: sharedIcons has it. */
const STORED = new WeakMap();
const isShared = (I, set) => { const xs = I.sizes.get(set) || []; return new Set(xs).size !== xs.length; };
/* The names two of the project's icons share where the store holds one file by the name: which of the two it draws nothing
   says, so an icon given by one keeps its name, said, and none is drawn in place for it (drawingNamed's `unsure`). */
const SHARED = new WeakMap();
export function sharedIcons(library) {
  const I = library && library[ICONS];
  if (!I || !I.call) return new Set();
  if (!SHARED.has(I)) SHARED.set(I, new Set([...I.named.values()].filter((set) => isShared(I, set))));
  return SHARED.get(I);
}
export function storedIcons(library) {
  const I = library && library[ICONS], out = new Map();
  if (!I || !I.call) return out;
  if (STORED.has(I)) return STORED.get(I);
  const { slug } = require('../snapshot/spec.cjs'), byStem = new Map();
  for (const f of I.files) { const m = /^(.+)-(\d+)\.svg$/.exec(f); if (m) byStem.set(m[1], { ...byStem.get(m[1]), [m[2]]: f }); }
  const all = [...[...new Set(I.named.values())].filter((set) => !isShared(I, set)).map((set) => [set, byStem.get(slug(set))]), ...[...I.keyed.values()].map((k) => [k.stem, k.files])];
  for (const [name, files] of all.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    const held = Object.entries(files || {}).filter(([, f]) => !I.call.inline || I.svg(f));
    if (held.length) out.set(name, Object.fromEntries(held));
  }
  STORED.set(I, out);
  return out;
}
