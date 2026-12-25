/*
 * tools/parity/pair.mjs — which rendered element each contract element lands
 * on, found by rule instead of written into the parity mappings by hand.
 *
 * Every element under the story's root is measured once (collect, run in the
 * page). A contract element is paired with the element the markup itself names
 * as it: `data-figma-id`, its id, or `data-part`, the toolkit's own markup's
 * name for each part, read with every part above it (part-chains.mjs chainsOf).
 * What the markup does not name is paired by its drawing alone, exactly: the one
 * element showing every value it defines itself (its fill, radius, border,
 * padding and gap if it is a box, its colour and type if it is text, its
 * colour if it is a graphic). Kinds must agree (text with an element that has
 * text of its own, a graphic with an svg). Several contract elements may land
 * on one rendered element where one holds the other: a design's nested frames
 * are often one element in code (Button's main container and its content are
 * MUI's root). One that nothing names or shows, and one two elements could be,
 * is left unpaired and told by kind, never placed by its order or by what is left.
 *
 *   fieldsFor(element) → the fields the element itself defines
 *   pairElements(anatomy, nodes, want, judge) → { pairs: { [contract id]: { node, fields, score, by } }, unpaired: { [id]: { kind, candidates } } }
 *   selectorFor(node, nodes) → a selector that finds that node alone
 *
 * Written 2026-10-06 (test-pair.mjs; the code audit's --auto-pair). Its
 * selectors are the component classes such libraries write (Block-element, a
 * framework's slot class). A library without such classes gets path selectors:
 * it still pairs, less readably.
 */

/* What a contract element itself defines, as the code audit's fields. */
export function fieldsFor(e, value = (v) => v) {
  if (!e) return [];
  if (e.kind === 'text') return ['color', 'typography'];
  // a graphic by its fill, or its stroke where it is a line (a divider)
  if (e.kind === 'graphic') return e.background ? ['color'] : e.border ? ['border'] : [];
  // an instance is its component's, but the values set on it here are this one's (a FAB's shadow, an item's radius)
  const f = [];
  if (e.background) f.push('background');
  if (e.radius != null) f.push('radius');
  if (e.border) f.push('border');
  const pad = e.layout && e.layout.padding;
  // a padding of nothing, whatever the library calls its zero, is no padding
  if (pad && Object.values(pad).some((v) => v != null && +value(v, (e.collections || {})[v], e.modesIn) !== 0)) f.push('padding');
  if (e.minWidth != null || e.minHeight != null) f.push('size');
  if (e.shadow) f.push('shadow');
  return f;
}

/* The rendered element each contract element is (the header's rule). `want(id,
   fields)` gives the expected values as the audit's expected() does;
   `judge(want, got, under)` is the audit's own comparison; `hookOf(id)` the
   chain of data-part names down to a part, or null.

   Where several elements show every value of one, two facts the design states
   can leave one of them: its words, where they are literal, and that a box holds
   what its children were paired with (so the deepest are paired first). What they
   do not settle is `tied`. Two parts of which neither holds the other cannot be
   one element: where one element is drawn as both, it is neither's, `shared`. */
/* A component's root class (audit-defaults frameworks `instance`, `{Name}`
   its name for the component; a governed repo's parity.instance, `{slug}`)
   as a pattern's source: the rest is literal, the name any name, captured. */
export function rootPattern(instance) {
  const lit = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = instance.match(/\{(Name|slug)\}/);
  if (!m) return `^${lit(instance)}$`;
  return `^${lit(instance.slice(0, m.index))}(${'[A-Za-z0-9-]+'})${lit(instance.slice(m.index + m[0].length))}$`;
}

/* The element a key names: a key may name half of one (`root@space`: its spacing, placed apart from its paint). */
export const elementOfKey = (key) => key.split('@')[0];

export function pairElements(anatomy, nodes, want, judge, keyOf = null, { value = (v) => v, hookOf = () => null } = {}) {
  const fieldsOf = (e) => fieldsFor(e, value);
  const out = {}, unpaired = {};
  // (the root holds every part, whose ids do not carry it: it comes last, and what they were paired with is its own)
  const depth = (id) => (id === 'root' ? 0 : id.split('/').length);
  const ids = Object.keys(anatomy).sort((a, b) => depth(b) - depth(a));
  const within = (n, anc) => n.index === anc.index || n.ancestors.includes(anc.index);
  const kids = (id) => Object.keys(out).filter((x) => (id === 'root' || x.startsWith(`${id}/`)) && !x.includes('@')).map((x) => out[x].node);
  const literal = (e) => e.kind === 'text' && typeof e.content === 'string' && e.content && !/\{/.test(e.content) ? e.content.trim() : null;
  // a shape: an svg, or a box with no words of its own that paints (a switch's handle is a span)
  const shape = (n) => n.svg || (!n.text && !n.inSvg && n.m.paints && n.descendants <= 2);
  const fits = (e, n, id) => (e.kind === 'text' ? !!n.text : e.kind === 'graphic' ? (inInstance(id) ? n.svg : shape(n)) : !n.svg && !n.inSvg);
  const got = (e, n, k) => (e.kind === 'graphic' && k === 'color' && !n.svg ? n.m.background : n.m[k]);
  const same = (exp, g0, k, n) => {
    if (g0 === undefined) return false;
    // a measurement in the form the expected value is in (a shadow's css as its key)
    const g = keyOf ? keyOf(k, g0) : g0;
    // fully rounded is any radius at least half the box, however code writes it (999px, 50%, 9999px)
    if (k === 'radius' && typeof exp.want === 'number' && exp.want >= 999) return g >= Math.min(n.m.w, n.m.h) / 2;
    // a computed border is floored to whole pixels (1.5px reads 1px); for finding an element, that is a match
    if (k === 'border-width' && typeof exp.want === 'number' && typeof g === 'number' && Math.floor(exp.want) === g && g > 0) return true;
    const under = k === 'background' ? n.m.under : n.m.background && !/,\s*0\)$/.test(n.m.background) ? n.m.background : n.m.under;
    return judge(exp.want, g, under) !== 'differs';
  };
  // a box's paint (fill, radius, border) and its spacing (padding) are placed apart: in code they are often on
  // two elements (a switch's track paints, the element beside it holds the handle's inset), and where they
  // land on one element the two halves are joined again
  const jobs = [];
  for (const id of ids) {
    const all = fieldsOf(anatomy[id]);
    const paint = all.filter((f) => f !== 'padding' && f !== 'size'), space = all.filter((f) => f === 'padding' || f === 'size');
    if (anatomy[id].kind !== 'container' || !paint.length || !space.length) { if (all.length) jobs.push([id, id, all]); continue; }
    jobs.push([id, id, paint], [`${id}@space`, id, space]);
  }
  // an icon: a graphic inside an instance (an icon container, an icon set's component), drawn as an svg; a shape
  // drawn on its own (a switch's handle, a dot) is code's to draw as a box
  const inInstance = (id) => id.split('/').slice(0, -1).some((_, i, a) => (anatomy[a.slice(0, i + 1).join('/')] || {}).kind === 'instance');
  // a shape code draws as a box is measured by its fill, as the audit reads a box
  const as = (e, fields, n) => (e.kind === 'graphic' && !n.svg ? fields.map((f) => (f === 'color' ? 'background' : f)) : fields);
  const nested = (a, b) => a === b || a === 'root' || b === 'root' || a.startsWith(`${b}/`) || b.startsWith(`${a}/`);
  // what the markup names first, whatever it draws there: a part drawn otherwise is the difference to report
  const at = new Map(nodes.map((n) => [n.index, n]));
  const chain = (n) => [...[...n.ancestors].reverse().map((i) => at.get(i)), n].filter((x) => x && x.part != null).map((x) => x.part).join('/');
  const settled = new Set();
  for (const id of ids) {
    const e = anatomy[id], fields = fieldsOf(e), hook = hookOf(id);
    if (!fields.length) continue;
    const byId = nodes.filter((n) => n.figmaId === id), named = byId.length || !hook || !hook.length ? byId : nodes.filter((n) => n.part != null && chain(n) === hook.join('/'));
    if (named.length) settled.add(id);
    if (named.length > 1) unpaired[id] = { kind: 'tied', candidates: named };
    if (named.length !== 1) continue;
    const n = named[0], exp = want(id, fields), keys = Object.keys(exp);
    out[id] = { node: n, fields: as(e, fields, n), score: +(keys.filter((k) => same(exp[k], got(e, n, k), k, n)).length / (keys.length || 1)).toFixed(2), by: 'markup' };
  }
  const marked = Object.entries(out).map(([id, x]) => [id, x.node]);
  for (const [key, id, fields] of jobs) {
    if (settled.has(id)) continue;
    const e = anatomy[id], exp = want(id, fields), keys = Object.keys(exp);
    if (!keys.length) continue;
    // a box must show something it spaces or paints besides "no fill", which every transparent element shows
    const shows = (n) => fits(e, n, id) && keys.every((k) => same(exp[k], got(e, n, k), k, n)) && (e.kind !== 'container' || n.m.paints || keys.some((k) => k !== 'background'));
    let left = nodes.filter((n) => shows(n) && !marked.some(([other, m]) => m === n && !nested(other, id)));
    const mine = kids(id);
    for (const test of [(n) => literal(e) && n.text === literal(e), (n) => mine.length && mine.every((k) => within(k, n))]) { const kept = left.filter(test); if (kept.length) left = kept; }
    if (left.length === 1) out[key] = { node: left[0], fields: as(e, fields, left[0]), score: 1 };
    else unpaired[id] = { kind: left.length ? 'tied' : 'no-match', candidates: left };
  }
  const shared = Object.entries(out).filter(([k, x]) => x.by !== 'markup' && Object.entries(out).some(([o, y]) => y.node === x.node && !nested(elementOfKey(o), elementOfKey(k))));
  for (const [k, x] of shared) { delete out[k]; unpaired[elementOfKey(k)] = { kind: 'shared', candidates: [x.node] }; }
  // the two halves on one element are one entry again
  for (const k of Object.keys(out)) {
    if (!k.endsWith('@space')) continue;
    const id = k.slice(0, -6);
    if (out[id] && out[id].node.index === out[k].node.index) { out[id] = { ...out[id], fields: [...out[id].fields, ...out[k].fields] }; delete out[k]; }
  }
  return { pairs: out, unpaired };
}

/* A selector that finds this node alone under the story root: its library's
   own class names first (MuiChip-label, ArcButton-label), then the tag, then
   a path of > steps from the nearest ancestor that has one. */
export function selectorFor(n, nodes, root = '#storybook-root') {
  const unique = (sel) => nodes.filter((x) => x.matches.includes(sel)).length === 1;
  const own = n.classes.filter((c) => /^[A-Z][A-Za-z]+-[a-z][A-Za-z]*$/.test(c) && !/-(size|color|variant)[A-Z]|-(filled|outlined|standard|contained|text)$/.test(c));
  for (const c of own) if (unique(`.${c}`)) return `${root} .${c}`;
  for (let i = 0; i < own.length; i++) for (let j = i + 1; j < own.length; j++) if (unique(`.${own[i]}.${own[j]}`)) return `${root} .${own[i]}.${own[j]}`;
  // no class of its own: a child step from the nearest ancestor that has one
  return `${root} ${n.path}`;
}

/* In the page: every element under the root, measured as the audit measures
   one, with what pairElements() and selectorFor() need. Passed to cdp's call(). */
export function collect(rootSel) {
  const root = document.querySelector(rootSel);
  if (!root) return null;
  const px = (v) => +(+parseFloat(v)).toFixed(2);
  // from the page's body, the story's own parts and what it draws in a portal beside them (an open dialog),
  // never Storybook's own chrome
  // which child of the body an element is under: Storybook gives the body itself an sb- class, so it is the
  // body's children that say chrome (sb- wrappers, its docs, highlights, scripts) or story (its root, a portal)
  const top = (el) => { let x = el; while (x.parentElement && x.parentElement !== document.body) x = x.parentElement; return x; };
  const chrome = (el) => { if (el === document.body) return false; const t = top(el); if (t.id === 'storybook-root') return false; return /^(sb-|storybook-)/.test(t.id || '') || [...t.classList].some((c) => /^sb-/.test(c)) || /^(SCRIPT|STYLE|NOSCRIPT|svg)$/i.test(t.tagName); };
  // the body is where the page is, never a part of the component
  const all = [root, ...root.querySelectorAll('*')].filter((el) => el !== document.body && !chrome(el));
  const own = (el) => [...el.classList].filter((c) => /^[A-Z][A-Za-z]+-[a-z][A-Za-z]*$/.test(c));
  // a path from the nearest ancestor with a class of its own, in > and :nth-of-type steps
  const pathOf = (el) => {
    const steps = [];
    let x = el;
    while (x && x !== root) {
      const c = own(x).find((k) => document.querySelectorAll(`.${k}`).length === 1);
      if (c && x !== el) { steps.unshift(`.${c}`); break; }
      const same = [...x.parentElement.children].filter((s) => s.tagName === x.tagName);
      steps.unshift(same.length > 1 ? `${x.tagName.toLowerCase()}:nth-of-type(${same.indexOf(x) + 1})` : x.tagName.toLowerCase());
      x = x.parentElement;
    }
    return steps.join(' > ');
  };
  const out = [];
  const indexOf = new Map(all.map((el, i) => [el, i]));
  // (words drawn one block per paragraph, to-markup's data-paragraph: the text's own, never elements of their own)
  const block = (x) => x.nodeType === 1 && x.hasAttribute('data-paragraph');
  for (const el of all) {
    if (block(el)) continue;
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden') continue;
    const box = el.getBoundingClientRect();
    if (!box.width || !box.height) continue;
    const tag = el.tagName.toLowerCase();
    const inSvg = !!el.closest('svg') && tag !== 'svg';
    const text = [...el.childNodes].flatMap((x) => (block(x) ? [...x.childNodes] : [x])).filter((x) => x.nodeType === 3 && x.textContent.trim()).map((x) => x.textContent.trim()).join(' ');
    let border = { 'border-width': 0, 'border-color': s.borderTopColor };
    // the side that draws it: all four for a box, one for a line (a divider's bottom border)
    const side = ['Top', 'Right', 'Bottom', 'Left'].find((x) => s[`border${x}Style`] !== 'none' && px(s[`border${x}Width`]) > 0);
    if (side) border = { 'border-width': px(s[`border${side}Width`]), 'border-color': s[`border${side}Color`] };
    else for (const part of String(s.boxShadow).split(/,(?![^(]*\))/)) {
      if (!/\binset\b/.test(part)) continue;
      const colour = (part.match(/(?:rgba?|oklab|color)\([^)]*\)|#[0-9a-f]{3,8}/i) || [''])[0];
      const len = part.replace(colour, '').match(/-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?px/g) || [];
      if (len.length >= 4 && len.slice(0, 3).every((v) => parseFloat(v) === 0) && parseFloat(len[3]) > 0) { border = { 'border-width': px(len[3]), 'border-color': colour }; break; }
    }
    let a = el.parentElement, under = null;
    while (a && !under) { const bg = getComputedStyle(a).backgroundColor; if (!/rgba\(.*,\s*0\)$|transparent/.test(bg)) under = bg; a = a.parentElement; }
    let transparent = /rgba\(.*,\s*0\)$|transparent/.test(s.backgroundColor);
    // a shape CSS draws with a pseudo-element (a tooltip's arrow is its ::before): measured by that paint
    const before = getComputedStyle(el, '::before');
    const pseudoFill = transparent && before.content !== 'none' && !/rgba\(.*,\s*0\)$|transparent/.test(before.backgroundColor) ? before.backgroundColor : null;
    if (pseudoFill) transparent = false;
    const m = {
      background: pseudoFill || s.backgroundColor, color: s.color,
      // one radius where the four corners agree, else the four, clockwise from top left (as expected() gives them)
      radius: (() => { const c = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].map((k) => px(s[`border${k}Radius`])); return c.every((x) => x === c[0]) ? c[0] : c; })(),
      'padding-top': px(s.paddingTop), 'padding-end': px(s.paddingRight), 'padding-bottom': px(s.paddingBottom), 'padding-start': px(s.paddingLeft),
      ...border,
      'font-size': px(s.fontSize), 'font-weight': +s.fontWeight, 'line-height': s.lineHeight === 'normal' ? 'normal' : px(s.lineHeight),
      'letter-spacing': s.letterSpacing === 'normal' ? 0 : px(s.letterSpacing), under,
      paints: !transparent || border['border-width'] > 0, w: px(box.width), h: px(box.height), shadow: String(s.boxShadow) === 'none' ? '' : s.boxShadow,
    };
    const ancestors = []; for (let x = el.parentElement; x && indexOf.has(x); x = x.parentElement) ancestors.push(indexOf.get(x));
    const classes = [...el.classList];
    out.push({ index: indexOf.get(el), ancestors, tag, classes, text, svg: tag === 'svg', inSvg, part: el.getAttribute('data-part'), figmaId: el.getAttribute('data-figma-id'), descendants: el.querySelectorAll('*').length, path: pathOf(el), m,
      // the selectors that match it, for uniqueness: each own class, and each pair of them
      matches: [...own(el).map((c) => `.${c}`), ...own(el).flatMap((c, i, xs) => xs.slice(i + 1).map((d) => `.${c}.${d}`))] });
  }
  return out;
}
