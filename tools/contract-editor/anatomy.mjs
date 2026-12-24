/*
 * The anatomy half of a component contract, as the editor builds it: the
 * parts a component is made of, each inside another, and what each prop does
 * to them. Pure, so the page and its test share one copy.
 *
 * A part in the editor is { uid, name, kind, parent, ...its look }. `parent`
 * is the uid of the part it sits in; the root, always first, has none. The
 * order of the list is the order of siblings. The contract's ids are what
 * derive.cjs gives a stored spec's layers: the camel-case names below the
 * root, joined with `/`, a repeated name numbered from its second.
 */
import { camel } from './props.mjs';
import { partName, propKey } from '../component-contract/layers.mjs';
import { declarations, holds, borderBox } from '../component-contract/css.mjs';
import { fillCss, rawColour, belowZero, CENTRE_SHIFT } from '../component-contract/rules.mjs';
import { figmaWeight, parseColour } from '../parity/values.mjs';
import { isColourFunction } from '../shared/colour.js';

export const KINDS = [
  ['container', 'Container'],
  ['text', 'Text'],
  ['instance', 'Instance'],
  ['slot', 'Slot'],
  // a shape drawn in place (a rectangle or an ellipse), or an icon's glyph: a fill, a border, corners and a size,
  // nothing laid out inside it
  ['graphic', 'Shape'],
];

let next = 0;
export const part = (fields) => ({ name: '', kind: 'container', parent: 'root', ...fields, uid: fields && fields.uid === 'root' ? 'root' : 'a' + (++next) });
const SIDES = ['top', 'end', 'bottom', 'start'];
// the kinds that hold parts, as the contract's CSS translation says them
export { holds };
export const root = () => ({ uid: 'root', name: 'root', kind: 'container', parent: null, layout: { direction: 'row' } });

/* The parts in tree order: each followed by its children, siblings in list order. */
export function tree(parts) {
  const out = [];
  const walk = (uid, depth) => {
    for (const p of parts.filter((x) => x.parent === uid)) { out.push({ part: p, depth }); walk(p.uid, depth + 1); }
  };
  const r = parts.find((p) => p.uid === 'root');
  if (r) { out.push({ part: r, depth: 0 }); walk('root', 1); }
  return out;
}

/* The containers a part may sit in: any but itself and what sits inside it. */
export function homes(parts, uid) {
  const inside = new Set([uid]);
  for (let grew = true; grew;) {
    grew = false;
    for (const p of parts) if (inside.has(p.parent) && !inside.has(p.uid)) { inside.add(p.uid); grew = true; }
  }
  return parts.filter((p) => holds(p.kind) && !inside.has(p.uid));
}

/* Each part's contract id, from its own path only, so adding a part elsewhere renames nothing. */
export function ids(parts) {
  const out = { root: 'root' };
  // a part read from a contract keeps its id there (item1, content/00) while its name is the one read with it
  const kept = (p) => (p.seg && p.name === words(p.seg) ? p.seg : null);
  const under = new Map();
  // one container's parts at a time: the ids kept first, one part each (one never moved before one moved in),
  // then every other part numbered past them, never onto one
  const name = (parent) => {
    const path = (seg) => (parent === 'root' ? seg : `${out[parent]}/${seg}`);
    const sibs = parts.filter((x) => x.parent === parent);
    const taken = new Set();
    const own = new Map();
    const stayed = (x) => x.at === path(kept(x));
    for (const x of [...sibs.filter(stayed), ...sibs.filter((x) => !stayed(x))]) {
      const k = kept(x);
      if (k && !taken.has(k)) { taken.add(k); own.set(x.uid, k); }
    }
    for (const x of sibs) if (!own.has(x.uid)) {
      const base = camel(x.name);
      for (let n = 1; ; n++) { const id = base + (n > 1 ? `_${n}` : ''); if (!taken.has(id)) { taken.add(id); own.set(x.uid, id); break; } }
    }
    return own;
  };
  for (const { part: p } of tree(parts)) {
    if (p.uid === 'root') continue;
    if (!under.has(p.parent)) under.set(p.parent, name(p.parent));
    const own = under.get(p.parent).get(p.uid);
    out[p.uid] = p.parent === 'root' ? own : `${out[p.parent]}/${own}`;
  }
  return out;
}

/*
 * The contract's anatomy, and what the props do to it: a part shown by an
 * on/off prop is in that prop's `shows`, a text part filled by a text prop in
 * its `sets`, a part swapped by a swap prop in its `swaps`. `drafts` are the
 * props, so a link follows a prop through a rename.
 */
export function toAnatomy(parts, drafts) {
  const id = ids(parts);
  const keyOf = (uid) => { const d = drafts.find((x) => x.uid === uid); return d ? propKey(drafts, d) : null; };
  const anatomy = {};
  const links = {};
  const link = (uid, field, target) => {
    const k = keyOf(uid);
    if (!k) return;
    links[k] = links[k] || {};
    (links[k][field] = links[k][field] || []).push(target);
  };
  const order = {};
  // where a prop's stored link stands as it came: an instance's own layers, which no part names, and a part whose link
  // field the editor has not touched (two props may swap one part; a part holds one)
  const inner = { shows: new Set(), sets: new Set(), swaps: new Set() };
  for (const { part: p } of tree(parts)) {
    // what the part was read with and the editor does not set (alignment, sizes, a shadow) rides along unchanged
    const raw = p.raw && p.raw.kind === p.kind ? p.raw : null;
    const { kind: rawKind, parent: _p, order: _o, ...kept } = raw ? structuredClone(raw) : {};
    const e = { kind: raw ? rawKind : p.kind };
    if (p.parent) { e.parent = id[p.parent]; e.order = order[p.parent] = (order[p.parent] ?? -1) + 1; }
    Object.assign(e, kept);
    // the layer's name as Figma spells it, where its id cannot say it back (a repeat, a boolean's link)
    if (p.uid !== 'root' && p.name !== partName(id[p.uid])) e.name = p.name; else delete e.name;
    // a field the editor shows is written from the editor once changed there; unchanged, the contract's own value stands,
    // whatever its form (a gradient, a radius per corner, a padding per side, no auto layout at all)
    const changed = (k) => !raw || !p.read || JSON.stringify(p[k] ?? null) !== JSON.stringify(p.read[k] ?? null);
    const set = (o, k, v) => { if (v == null || v === '') delete o[k]; else o[k] = v; };
    const put = (k, field = k) => { if (changed(field)) set(e, k, p[field]); };
    put('width');
    put('height');
    put('minWidth');
    put('minHeight');
    put('position');
    put('absolute');
    put('constraints');
    put('opacity');
    if (holds(p.kind)) {
      if (changed('layout')) {
        const l = p.layout || {};
        const was = (raw && raw.layout) || {};
        e.layout = { ...was, direction: l.direction || 'row' };
        set(e.layout, 'gap', l.gap);
        // each side its own, as Figma pads: the sides left unset are none
        const pad = Object.fromEntries(SIDES.filter((k) => l.padding && l.padding[k]).map((k) => [k, l.padding[k]]));
        set(e.layout, 'padding', Object.keys(pad).length ? pad : null);
        set(e.layout, 'align', l.align);
        set(e.layout, 'crossAlign', l.crossAlign);
      }
      put('shadow');
    }
    // a box's paint: a container's, and a shape's, which is a box drawn in place
    if (holds(p.kind) || p.kind === 'graphic') {
      put('background');
      // (a colour edited lets go of the colour style it was painted with: to-figma would draw the style's colour)
      if (raw && changed('background')) delete e.fillStyle;
      // an ellipse has no corners: kept on the part, so Rectangle again brings them back, never written
      if (p.shape === 'ellipse') set(e, 'radius', null); else put('radius');
      const border = { ...(e.border || {}) };
      if (changed('stroke')) set(border, 'color', p.stroke);
      if (changed('strokeWidth')) set(border, 'width', p.strokeWidth);
      // (one with neither goes once its colour or width is what changed; one read so stays as it was)
      set(e, 'border', border.color || border.width || (Object.keys(border).length && !changed('stroke') && !changed('strokeWidth')) ? border : null);
    }
    if (p.kind === 'text') {
      put('typography');
      put('textAlign');
      put('color');
      if (raw && changed('color')) delete e.fillStyle;
      // words from a prop are always its current key, so a rename follows; fixed words follow the editor once changed
      const k = p.textProp && keyOf(p.textProp);
      if (k) { e.content = `{${k}}`; link(p.textProp, 'sets', id[p.uid]); } else if (changed('text') || changed('textProp')) set(e, 'content', p.text);
    }
    if (p.kind === 'instance') {
      put('component');
      // (the key it was read with names the component it placed then: another chosen, that key is no longer its own)
      if (raw && changed('component')) delete e.key;
      const glyph = glyphOf(p.inner);
      if (changed('color')) { if (glyph) { const { fillStyle: _, ...g } = p.inner[glyph]; p.inner[glyph] = { ...g, background: p.color || undefined }; } else set(e, 'color', p.color); }
      if (changed('with')) set(e, 'with', p.with && Object.keys(p.with).length ? { ...p.with } : null);
      if (p.swapProp && keyOf(p.swapProp)) link(p.swapProp, 'swaps', id[p.uid]);
    }
    if (p.kind === 'graphic') put('shape');
    if (p.kind === 'slot') { if (p.slotProp && keyOf(p.slotProp)) e.content = `{${keyOf(p.slotProp)}}`; else if (changed('slotProp')) delete e.content; }
    if (p.shownBy && keyOf(p.shownBy)) link(p.shownBy, 'shows', id[p.uid]);
    anatomy[id[p.uid]] = e;
    for (const [f, k] of [['shows', 'shownBy'], ['sets', 'textProp'], ['swaps', 'swapProp']]) if (raw && !changed(k)) inner[f].add(id[p.uid]);
    // an instance's own layers, as the contract was read with them: the other component's, never parts of this one
    for (const [rel, x] of Object.entries(p.inner || {})) { anatomy[`${id[p.uid]}/${rel}`] = { ...structuredClone(x), parent: x.parent ? `${id[p.uid]}/${x.parent}` : id[p.uid] }; for (const f of Object.values(inner)) f.add(`${id[p.uid]}/${rel}`); }
  }
  // every id the anatomy was read with, removed parts' included, which the outer box keeps
  const r = parts.find((p) => p.uid === 'root');
  const read = new Set([...((r && r.readIds) || []), ...parts.map((p) => p.at).filter(Boolean)]);
  // where a read part's id went: the part itself, and the layers of an instance under it
  const moves = parts.filter((p) => p.at && p.at !== id[p.uid]).map((p) => [p.at, id[p.uid]]);
  // the part itself where it moved, else the nearest moved part it sits in: a part renamed inside a renamed one is its own
  const renamed = (t) => {
    const hit = moves.find(([from]) => t === from) || moves.filter(([from]) => t.startsWith(from + '/')).sort((a, b) => b[0].length - a[0].length)[0];
    return hit ? hit[1] + t.slice(hit[0].length) : t;
  };
  return { anatomy, links, inner, read, renamed };
}

/*
 * What the variants add to the parts on the page, and where a part is drawn
 * only under some props' values: the contract's `when` where it says, or
 * else the props of the first variant that adds it. Parts inside a placed
 * component are that component's, and are left out.
 */
export function variantParts(parts, contract = {}) {
  const id = ids(parts);
  const uidOf = new Map(Object.entries(id).map(([uid, at]) => [at, uid]));
  const when = contract.when || {};
  const added = new Map();
  for (const v of contract.variants || []) for (const [at, e] of Object.entries(v.add || {})) {
    if (added.has(at) || uidOf.has(at) || !uidOf.has(e.parent || 'root')) continue;
    added.set(at, { at, kind: e.kind, name: typeof e.name === 'string' ? e.name : words(at.split('/').pop()), parent: uidOf.get(e.parent || 'root'), when: when[at] || v.when, exact: !!when[at], entry: e });
  }
  const byParent = new Map();
  for (const a of added.values()) byParent.set(a.parent, [...(byParent.get(a.parent) || []), a]);
  const condOf = new Map(Object.entries(when).filter(([at]) => uidOf.has(at)).map(([at, c]) => [uidOf.get(at), c]));
  // the values each part is taken out at, a layer each that removes it
  const removedOf = new Map();
  for (const v of contract.variants || []) for (const at of v.remove || []) if (uidOf.has(at)) removedOf.set(uidOf.get(at), [...(removedOf.get(uidOf.get(at)) || []), v.when || {}]);
  return { byParent, condOf, removedOf };
}

/* What stops the anatomy being written as it stands, each tied to the part and field to fix. */
export function partProblems(parts) {
  const out = [];
  for (const p of parts) {
    if (p.uid === 'root') continue;
    if (!p.name.trim()) out.push({ uid: p.uid, field: 'name', message: 'A part needs a name.' });
    if (p.kind === 'text' && !p.textProp && !(p.text || '').trim()) out.push({ uid: p.uid, field: 'content', message: `${p.name || 'This text'} needs its words: a Text prop, or fixed text.` });
  }
  return out;
}

/*
 * The tokens a part may take, read from a project's token snapshot
 * (`collections`, each with its modes' values): a value that is a colour is
 * a colour, a number is a length; grouped by collection and by the name's
 * first segment, so a long list reads in the library's own groups. Each is at rest, every collection in its default
 * mode (`atRest`, tokens.cjs). `readToken`:
 * the snapshot's one reader (tools/snapshot/tokens.cjs), handed in, since the
 * page imports this file and cannot import CommonJS. A token it does not settle
 * is in `unread`, with why, never offered at another mode's value. `percent`:
 * whether a number counts to 100 where an opacity is bound to it, a fact of the
 * token in every mode (tokens.cjs opacityDivisor), and `modesNamed`, a collection's modes a name asks for, both handed in, as
 * `atRest` is, for the same reason.
 */
export function tokenLists(snapshot = {}, { readToken, modesNamed, atRest, percent = null } = {}) {
  const rest = atRest ? atRest(snapshot) : {};
  const colours = [];
  const lengths = [], unread = new Set(), unsaid = new Set(), hasDark = Object.values(snapshot.collections || {}).some((c) => modesNamed(c, 'dark').length > 0);
  for (const [collection, c] of Object.entries(snapshot.collections || {})) {
    const base = rest[collection];
    // the fields Figma offers it in, where the snapshot recorded them
    // a variable hidden from publishing is the library's own: another file cannot import it, so a drawing outside
    // the library would hold its raw value; kept for drawing what uses it, marked so no field offers it
    const hidden = new Set(c.hidden || []);
    const scoped = (t, name) => ({ ...(c.scopes && c.scopes[name] ? { ...t, scopes: c.scopes[name] } : t), ...(hidden.has(name) ? { private: true } : {}) });
    for (const name of Object.keys((c.values || {})[base] || {})) {
      // (one that leads to a collection this snapshot does not hold is not known at rest, and is listed so; and the mode called Dark, which a token of one mode takes from the collection it aliases)
      const { value: v, unread: why, unsaid: old } = readToken(snapshot, name, rest, collection), dark = hasDark ? readToken(snapshot, name, 'dark', collection) : {};
      for (const x of [why, dark.unread && `${dark.unread}: a preview on dark shows its light value`]) if (x) unread.add(x);
      for (const x of [old, dark.unsaid]) if (x) unsaid.add(x);
      if (typeof v === 'string' && /^#|^rgba?\(/.test(v)) colours.push(scoped({ group: collection, name, value: v, ...(typeof dark.value === 'string' && dark.value !== v ? { dark: dark.value } : {}) }, name));
      else if (typeof v === 'number') lengths.push(scoped({ group: name.split('/')[0], name, value: v, ...(percent && percent(name) && { percent: true }) }, name));
    }
  }
  // effect styles as the CSS a preview draws: each drop or inner shadow layer, reversed from Figma's order, because
  // Figma paints its effects array's last layer on top and CSS its first shadow (as tools/parity/adapt.mjs states it)
  const shadows = (snapshot.effects || []).map((e) => ({ group: e.name.split('/')[0], name: e.name,
    value: (e.layers || []).filter((l) => l.type === 'DROP_SHADOW' || l.type === 'INNER_SHADOW').reverse()
      .map((l) => `${l.type === 'INNER_SHADOW' ? 'inset ' : ''}${l.x || 0}px ${l.y || 0}px ${l.blur || 0}px ${l.spread || 0}px ${l.color}`).join(', ') }));
  const textStyleOf = Object.fromEntries((snapshot.textStyles || []).map((t) => [t.name, { family: t.family, weight: t.weight, size: t.size, lineHeight: t.lineHeight, letterSpacing: t.letterSpacing }]));
  // a family together, as a tree: at each level of the name, in the order its first member comes. Figma lists
  // variables as they were made, so a shade added later (Neutral/soft) would stand apart from its family, and
  // Control/Feedback made after Level would stand apart from Control/Neutral
  const first = new Map();
  const path = (t) => [t.group, ...t.name.split('/').slice(0, -1)];
  colours.forEach((t, i) => { const p = path(t); for (let n = 1; n <= p.length; n++) { const k = p.slice(0, n).join('|'); if (!first.has(k)) first.set(k, i); } });
  for (const t of colours) { const p = path(t); t.at = p.map((_, n) => first.get(p.slice(0, n + 1).join('|'))); }
  colours.sort((x, y) => { for (let n = 0; n < Math.min(x.at.length, y.at.length); n++) if (x.at[n] !== y.at[n]) return x.at[n] - y.at[n]; return x.at.length - y.at.length; });
  for (const t of colours) delete t.at;
  // each icon's own colour by icon name, { name, group }: the variable its glyph is painted with (owns.iconColours, snapshot
  // plugin 0.63.0) and the collection holding it, by the key and collection recorded beside it (owns.iconVariables, 0.154.0).
  // An older snapshot's has its name alone. One only a namesake answers for is left out: that is another variable
  const holding = (name, v) => {
    const cols = Object.entries(snapshot.collections || {}), its = (l) => l.find(([, c]) => c.id === v.collectionId) || l[0];
    const own = v.key ? its(cols.filter(([, c]) => Object.values(c.keys || {}).includes(v.key))) : null;
    if (own) return { name: Object.keys(own[1].keys).find((n) => own[1].keys[n] === v.key), group: own[0] };
    const unsaid = its(cols.filter(([, c]) => !(c.keys || {})[name] && Object.values(c.values || {}).some((m) => m[name] !== undefined)));
    return unsaid ? { name, group: unsaid[0] } : null;
  };
  const iconColours = {};
  for (const { owns = {} } of Object.values((snapshot._meta && snapshot._meta.sources) || {})) for (const [icon, name] of Object.entries(owns.iconColours || {})) {
    // (two it binds of that name, or two icons of one name that do: which it is drawn in is not recorded)
    const vs = ((owns.iconVariables || {})[icon] || []).filter((x) => x.name === name), own = vs.length > 1 ? null : vs.length ? holding(name, vs[0]) : { name };
    if (own) iconColours[icon] = own; else delete iconColours[icon];
  }
  return { colours, lengths, shadows, ...(unread.size ? { unread: [...unread] } : {}), ...(unsaid.size ? { unsaid: [...unsaid] } : {}), ...(Object.keys(iconColours).length ? { iconColours } : {}), textStyles: (snapshot.textStyles || []).map((s) => s.name), textStyleOf };
}

/* The colour an icon is drawn in until it is given one, { name, group } (tokenLists iconColours), by its component's name. */
export const iconColour = (tokens, component) => (component && (tokens.iconColours || {})[component.split('/').pop()]) || null;

/*
 * Which token groups a library uses for each kind of value, read from its
 * stored contracts' anatomy: a gap, a padding, a radius, a fill, a text
 * colour. A menu then offers what the library already reaches for (its
 * spacing for a gap, its semantic colours for a fill) instead of every
 * variable it has; a field the library never sets offers everything.
 */
const family = (name) => { const s = name.split('/'); return s.slice(0, s.length > 2 ? 2 : 1).join('/'); };
export function usedGroups(contracts = []) {
  const out = { gap: new Set(), padding: new Set(), radius: new Set(), background: new Set(), color: new Set(), fill: new Set(), stroke: new Set(), strokeWidth: new Set() };
  // a token's family is its first two segments (Colour/Text), or its first where it has no more
  const note = (field, v) => { if (typeof v === 'string' && v.includes('/') && !isColourFunction(v)) out[field].add(family(v)); };
  for (const c of contracts) for (const e of Object.values((c && c.anatomy) || {})) {
    if (e.layout) { note('gap', e.layout.gap); for (const v of Object.values(e.layout.padding || {})) note('padding', v); }
    note('radius', e.radius);
    // a vector's fill is a shape's, a frame's a frame's
    note(e.kind === 'graphic' ? 'fill' : 'background', e.background);
    note('color', e.color);
    // a border's width may be one value or one per side
    if (e.border) { note('stroke', e.border.color); for (const w of [].concat(e.border.width)) note('strokeWidth', w); }
  }
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, [...v]]));
}

/*
 * The tokens a field offers. Figma's own answer first: a variable scoped to
 * the field, or shown in all of them. Only from a snapshot taken before
 * scopes were recorded does the guess from the library's own use stand in.
 */
// a frame's fill, a text's colour, and a shape's fill (a vector, an icon's glyph) are three scopes in Figma
const SCOPES = { gap: ['GAP'], padding: ['GAP'], radius: ['CORNER_RADIUS'], background: ['FRAME_FILL', 'ALL_FILLS'],
  color: ['TEXT_FILL', 'ALL_FILLS'], fill: ['SHAPE_FILL', 'ALL_FILLS'], stroke: ['STROKE_COLOR'], strokeWidth: ['STROKE_FLOAT'], fontSize: ['FONT_SIZE'], opacity: ['OPACITY'] };
export function forField(all, groups, field) {
  const list = all.filter((t) => !t.private);
  if (field && SCOPES[field] && list.some((t) => t.scopes)) return list.filter((t) => !t.scopes || t.scopes.includes('ALL_SCOPES') || t.scopes.some((x) => SCOPES[field].includes(x)));
  // a guess that matches nothing (a library that names its tokens otherwise) offers everything rather than nothing
  const guessed = groups && groups.length ? list.filter((t) => groups.includes(family(t.name))) : [];
  return guessed.length ? guessed : list;
}

/*
 * The anatomy as the preview draws it: each part with the CSS its tokens
 * resolve to (the first mode's values), its words, and what sits in it. A
 * part shown by an on/off prop that is off by default is drawn, marked `off`
 * with that prop's name. A value with no token stays unset, so
 * the preview shows what the contract says and nothing it does not.
 */
export function preview(parts, drafts, tokens = {}, { dark = false, nested = () => null, iconOf = () => null, imageOf = () => null, sizeAxis = null, name: drawn = null, key: drawnKey = null, depth = 0 } = {}) {
  // a colour in the page's scheme: its dark mode's value where the page is dark and the token has one
  // (`group`, where the token's collection is known: another may hold its name)
  const value = (list, name, group = null) => { const t = (tokens[list] || []).find((x) => x.name === name && (!group || x.group === group)); return t ? (dark && t.dark) || t.value : undefined; };
  const px = (name) => { const v = value('lengths', name); return v == null ? undefined : `${v}px`; };
  const prop = (uid) => drafts.find((d) => d.uid === uid);
  // drawn from the anatomy the contract writes, so what it does not say is not drawn
  const { anatomy } = toAnatomy(parts, drafts);
  const id = ids(parts);
  // the sketch's values: a token by its first mode's value (its dark one on a dark page), a number in px, a text style
  // by its fields resolved; the translation itself is the contract's one (component-contract/css.mjs), as to-code's is
  const names = {
    // (and the lengths below 0 in either scheme, rules.mjs belowZero: a gap bound to one is no CSS gap, by its value)
    belowZero: (tokens.lengths || []).filter((t) => t.value < 0 || t.dark < 0).map((t) => t.name),
    // (and each colour's least alpha in either scheme: whether a fill bound to it hides what is behind it)
    tokenAlpha: Object.fromEntries((tokens.colours || []).map((t) => [t.name, [t.value, t.dark ?? t.value].map(parseColour)]).filter(([, cs]) => cs.every(Boolean)).map(([name, cs]) => [name, Math.min(...cs.map((c) => c[3]))])),
    token: (name) => value('colours', name) ?? value('shadows', name) ?? px(name),
    number: (n) => `${+n.toFixed(4)}px`,
    textStyle: (name) => {
      const t = (tokens.textStyleOf || {})[name];
      return t ? [['font-family', `"${t.family}", system-ui, sans-serif`], ['font-weight', figmaWeight(String(t.weight)) || 400], ['font-size', `${t.size}px`],
        // (an Auto line height the snapshot could not measure, null: none set, the font's own stands)
        ...(t.lineHeight == null ? [] : [['line-height', String(t.lineHeight)]]), ...(t.letterSpacing ? [['letter-spacing', `${t.letterSpacing}px`]] : [])] : [];
    },
  };
  // the page's style object: physical sides, as the drawing reads its width and places its layers
  const PHYSICAL = { 'inline-size': 'width', 'block-size': 'height', 'min-inline-size': 'minWidth', 'min-block-size': 'minHeight', 'max-inline-size': 'maxWidth',
    'max-block-size': 'maxHeight', 'inset-inline-start': 'left', 'inset-inline-end': 'right', 'inset-block-start': 'top', 'inset-block-end': 'bottom' };
  // (a centred part's inline shift is by the direction's sign, rules.mjs CENTRE_SHIFT; on the physical left it is -50% as it is)
  const styleOf = (e, at) => { const d = declarations(e, at, names); return Object.defineProperty(Object.fromEntries(d.decls.map(([p, v]) => [PHYSICAL[p] || p.replace(/-([a-z])/g, (_, c) => c.toUpperCase()), p === 'translate' ? v.replace(CENTRE_SHIFT, '-50%') : v])), 'unsaid', { value: d.unread }); };
  // a colour as css.mjs says it: one with no variable as itself, a name its token's value
  const paint = (f) => (rawColour(f) ? f : names.token(f));
  const node = (p, row, pull = null) => {
    const shownBy = prop(p.shownBy);
    const e = anatomy[p.uid === 'root' ? 'root' : id[p.uid]] || {};
    const kids = parts.filter((x) => x.parent === p.uid);
    // the contract's own translation (sizes, layout, fills and gradients as to-code writes them, strokes, type, a layer
    // placed out of the flow pinned as its constraints say); the sketch adds what a drawing needs and code does not
    // (the parent's size where it is a number, as to-code passes it: what a centred part keeps its offset from; and the
    // border its stroke draws, which every inset is measured inside: css.mjs borderBox)
    const up = p.uid === 'root' ? null : anatomy[p.parent === 'root' ? 'root' : id[p.parent]] || null;
    const box = up ? { width: typeof up.width === 'number' ? up.width : null, height: typeof up.height === 'number' ? up.height : null, border: borderBox(up, names) } : null;
    const style = styleOf(e, { root: p.uid === 'root', holds: holds(p.kind), row, grid: !!(up && up.layout && up.layout.direction === 'grid'), anchors: true, box, pull });
    let near;
    // a fill code cannot say exactly before the box is drawn (a diagonal on a hugging box) is sketched with each side it has
    // no size for taken as 100, through the same translation, and said to be near
    if (style.unsaid.some((u) => /diagonal gradient on a box/.test(u))) { const side = (v) => (typeof v === 'number' ? v : typeof value('lengths', v) === 'number' ? value('lengths', v) : 100); const f = fillCss(e.background, { w: side(e.width), h: side(e.height) }, paint); if (f.value && f.value !== style.background) { style.background = f.value; near = 'its fill drawn with each side it has no size for taken as 100: the code says it once the box has a size'; } }
    const out = { uid: p.uid, kind: p.kind, name: p.uid === 'root' ? 'Outer box' : p.name, style, children: [], ...(near && { near }) };
    // (a default the contract does not record hides nothing: it is not known to be off)
    // a part its on/off prop hides by default is marked with that prop: drawn as any part, its title saying so (figma-handoff: the preview)
    if (shownBy && shownBy.type === 'boolean' && shownBy.default === false) { out.off = shownBy.name; out.offKey = propKey(drafts, shownBy); }
    // the outer box laid out as the sketch's own block, over the parts it lays out
    if (p.uid === 'root' && style.display === 'inline-flex') style.display = 'flex';
    if (p.uid === 'root' && style.display === 'inline-block') style.display = 'block';
    if (style.position === 'absolute') style.zIndex = 1;
    else if (!holds(p.kind)) delete style.position;
    // a part a variant hides by its opacity keeps its room, unseen; a token (a disabled state's) by its value, a
    // share of 100 where the token says so (`percent`), never by how large this one value is
    const bound = typeof e.opacity === 'string' ? (tokens.lengths || []).find((x) => x.name === e.opacity) : null, opacity = bound ? bound.value / (bound.percent ? 100 : 1) : e.opacity;
    if (typeof opacity === 'number') style.opacity = String(opacity); else delete style.opacity;
    if (holds(p.kind)) {
      // (a grid's layers stretch in their cells as to-code's do, CSS's normal: no alignment put on them)
      if (!style.alignItems && !/grid/.test(style.display || '')) style.alignItems = 'flex-start';
      // (a gap below 0, which no CSS gap says, as to-code draws it: each child in the flow after the first pulls back by it)
      const L = e.layout || {}, pulls = L.gap != null && L.align !== 'space-between' && belowZero(L.gap, names.belowZero);
      const outOf = (x) => { const a = anatomy[id[x.uid]] || {}; return a.position === 'absolute' || !!a.absolute; };
      // (the first the component draws at its defaults: one its on/off prop hides by default is drawn here marked, but
      // to-code draws it only where shown, after another, so it pulls back too)
      const off = (x) => { const d = prop(x.shownBy); return !!d && d.type === 'boolean' && d.default === false; };
      const first = kids.find((x) => !outOf(x) && !off(x)) || kids.find((x) => !outOf(x));
      out.children = kids.map((x) => node(x, L.direction !== 'column', !pulls || outOf(x) ? null : x === first ? 0 : L.gap)).filter(Boolean);
    }
    if (p.kind === 'text') {
      const d = prop(p.textProp);
      out.text = d ? (d.default || d.name) : (p.text || p.name || 'Text');
    }
    if (p.kind === 'instance') {
      const d = prop(p.swapProp);
      // a swap's default names a sibling of the component it swaps (folder for Icon/house), or a component outright
      const swapped = d && d.default && (String(d.default).includes('/') || !p.component ? d.default : `${p.component.split('/').slice(0, -1).join('/')}/${d.default}`);
      const name = swapped || p.component;
      out.text = name || p.name;
      // the colour its own layers are drawn in, where the contract says, for an icon
      const glyph = Object.values(p.inner || {}).find((x) => x.kind === 'graphic' && x.background);
      if (!style.color && glyph && value('colours', glyph.background)) style.color = value('colours', glyph.background);
      // given none, an icon is drawn in its own colour, as Figma places it
      const own = iconColour(tokens, name), ownColour = own && value('colours', own.name, own.group);
      if (!style.color && !glyph && ownColour) style.color = ownColour;
      const size = sizeAxis && e.with && e.with[sizeAxis] ? Number(e.with[sizeAxis]) : typeof e.width === 'number' ? e.width : null;
      out.icon = name ? iconOf(name, size) : null;
      // drawn from the layers the contract recorded for this very instance (its own values resolved, a swapped icon swapped),
      // or else from its component's contract at this instance's values, a few levels down; the rest is a box saying what it is
      const inside = !out.icon && depth < 3 && Object.keys(p.inner || {}).length && !swapped
        ? { parts: fromAnatomy({ root: { ...e, kind: 'container', parent: undefined, order: undefined, layout: e.layout || { direction: 'row' } },
          ...Object.fromEntries(Object.entries(p.inner).map(([k, x]) => [k, { ...x, parent: x.parent || 'root' }])) }, [], {}), drafts: [] } : null;
      // the component it places by the key its contract records (two of one name are two components), never a swap's
      const placed = swapped ? null : e.key || null;
      const inner = inside || (!out.icon && depth < 3 && name ? nested(name, e.with || {}, placed) : null);
      if (inner) out.inner = preview(inner.parts, inner.drafts, tokens, { dark, nested, iconOf, imageOf, sizeAxis, name, key: placed, depth: depth + 1 });
      out.component = name;
      if (placed) out.key = placed;
    }
    if (p.kind === 'graphic') {
      // part of a ring (a spinner's), as Figma's arc: its angles clockwise from 3 o'clock, CSS's from 12; cut by a mask, so
      // any fill is kept, the outer edge too (round corners under a mask left a faint full circle)
      if (e.shape === 'ellipse' && e.arc) {
        const from = ((e.arc.start ?? 0) + 90) % 360, sweep = ((((e.arc.end ?? 360) - (e.arc.start ?? 0)) % 360) + 360) % 360 || 360;
        const inner = (e.arc.inner || 0) * 100;
        style.mask = `conic-gradient(from ${from}deg, #000 ${sweep}deg, transparent 0), radial-gradient(closest-side, transparent ${inner}%, #000 calc(${inner}% + 0.5px) calc(100% - 0.5px), transparent)`;
        style.maskComposite = 'intersect';
        delete style.borderRadius;
      }
      // a vector with no size of its own is drawn at an icon's; one pinned to both edges takes its size from them
      if (!style.width && !style.flex && !(style.left && style.right)) style.width = '16px';
      if (!style.height && style.alignSelf !== 'stretch' && !(style.top && style.bottom)) style.height = '16px';
    }
    // an image fill: the contract keeps no image, so an instance's, or the outer box's of the component drawn, is the
    // snapshot's preview of that component where it has one (FIT inside the box, FILL and CROP over it); else a placeholder
    if (typeof e.background === 'string' && e.background.startsWith('IMAGE')) {
      const url = imageOf(p.kind === 'instance' ? out.component : p.uid === 'root' ? drawn : null, dark, p.kind === 'instance' ? out.key || null : p.uid === 'root' ? drawnKey : null);
      if (url) out.picture = { url, fit: /FIT|TILE/.test(e.background) ? 'contain' : 'cover' }; else out.image = true;
    }
    if (p.kind === 'slot') { const d = prop(p.slotProp); out.text = d ? d.name : (p.name || 'Slot'); }
    for (const k of Object.keys(style)) if (style[k] === undefined) delete style[k];
    return out;
  };
  const r = parts.find((p) => p.uid === 'root');
  return r ? node(r, true) : null;
}

/*
 * Back from a contract's anatomy to the editor's parts, for JSON edited by
 * hand: each id's last segment its name, its parent its place, its tokens
 * its look; `{key}` content and each prop's shows, sets and swaps become the
 * links again, to the drafts whose names make those keys.
 */
// a part's id said as its name: content/showIconIcon → Show icon icon
export { partName };
const words = (seg) => partName(seg);
// the one vector inside an instance, where it has one: an icon's glyph
const glyphOf = (inner) => { const g = Object.entries(inner || {}).filter(([, x]) => x.kind === 'graphic'); return g.length === 1 ? g[0][0] : null; };
const READ = ['width', 'height', 'minWidth', 'minHeight', 'position', 'absolute', 'constraints', 'layout', 'background', 'radius', 'shadow', 'stroke', 'strokeWidth', 'typography', 'textAlign', 'color', 'component', 'with', 'text', 'textProp', 'slotProp', 'shownBy', 'swapProp', 'opacity'];
export function fromAnatomy(anatomy = {}, drafts = [], props = {}) {
  const byKey = new Map(drafts.map((d) => [propKey(drafts, d), d.uid]));
  const linked = (field, id) => { for (const [k, p] of Object.entries(props)) if ((p[field] || []).includes(id)) return byKey.get(k) || null; return null; };
  const uid = { root: 'root' };
  const out = [];
  const look = (e, p) => {
    const l = e.layout || {};
    if (holds(e.kind)) p.layout = { direction: l.direction === 'column' ? 'column' : 'row', ...(l.gap ? { gap: l.gap } : {}), ...(l.padding && SIDES.some((k) => typeof l.padding[k] === 'string') ? { padding: Object.fromEntries(SIDES.filter((k) => typeof l.padding[k] === 'string').map((k) => [k, l.padding[k]])) } : {}), ...(l.align ? { align: l.align } : {}), ...(l.crossAlign ? { crossAlign: l.crossAlign } : {}) };
    for (const k of ['background', 'radius', 'shadow', 'typography', 'textAlign', 'color', 'component', 'shape']) if (typeof e[k] === 'string') p[k] = e[k];
    // a radius per corner, as Figma keeps four
    if (Array.isArray(e.radius)) p.radius = [...e.radius];
    for (const k of ['width', 'height']) if (e[k] === 'hug' || e[k] === 'fill' || typeof e[k] === 'number') p[k] = e[k];
    for (const k of ['minWidth', 'minHeight']) if (typeof e[k] === 'number') p[k] = e[k];
    // where it sits out of the flow, and the edges it is pinned to
    if (e.position === 'absolute') p.position = 'absolute';
    for (const k of ['absolute', 'constraints']) if (e[k] && typeof e[k] === 'object') p[k] = { ...e[k] };
    if (e.with && typeof e.with === 'object') p.with = { ...e.with };
    if (e.border && typeof e.border.color === 'string') p.stroke = e.border.color;
    if (e.border && typeof e.border.width === 'string') p.strokeWidth = e.border.width;
    const ref = typeof e.content === 'string' && /^\{(.+)\}$/.exec(e.content);
    if (e.kind === 'text') { if (ref) p.textProp = byKey.get(ref[1]) || null; else if (typeof e.content === 'string') p.text = e.content; }
    if (e.kind === 'slot' && ref) p.slotProp = byKey.get(ref[1]) || null;
    return p;
  };
  // what the editor showed when it read the part, its links included, so toAnatomy can tell an edit from the contract's own form
  const remember = (p) => { p.read = structuredClone(Object.fromEntries(READ.map((k) => [k, p[k] ?? null]))); return p; };
  const r = remember(look(anatomy.root || { kind: 'container' }, { ...root(), ...(anatomy.root ? { raw: anatomy.root } : {}), readIds: Object.keys(anatomy) }));
  out.push(r);
  // everything below an instance, its ids and parents made relative to it
  const innerOf = (base) => Object.fromEntries(Object.entries(anatomy).filter(([k]) => k.startsWith(base + '/'))
    .map(([k, x]) => [k.slice(base.length + 1), { ...x, parent: x.parent === base ? '' : x.parent.slice(base.length + 1) }]));
  const walk = (parentId) => {
    const kids = Object.entries(anatomy).filter(([, e]) => e.parent === parentId).sort((a, b) => (a[1].order ?? 0) - (b[1].order ?? 0));
    for (const [id, e] of kids) {
      const p = look(e, part({ name: typeof e.name === 'string' ? e.name : words(id.split('/').pop()), seg: id.split('/').pop(), at: id, kind: KINDS.some(([k]) => k === e.kind) ? e.kind : 'container', parent: uid[parentId], raw: e }));
      const shown = linked('shows', id); if (shown) p.shownBy = shown;
      const swap = linked('swaps', id); if (swap) p.swapProp = swap;
      remember(p);
      uid[id] = p.uid;
      out.push(p);
      if (e.kind === 'instance') {
        p.inner = innerOf(id);
        // an icon's colour is its glyph's fill, inside the instance: the instance's Colour shows and sets it
        const glyph = glyphOf(p.inner);
        if (!p.color && glyph && typeof p.inner[glyph].background === 'string') p.color = p.inner[glyph].background;
      } else walk(id);
    }
  };
  walk('root');
  return out;
}

/*
 * A part moved by a drag: before or after another part (becoming its
 * sibling), or inside a container (its last child). Refused, returning the
 * parts unchanged, where the move would put a part inside itself or what
 * sits in it, or anything beside the outer box.
 */
export function place(parts, uid, target, where) {
  const moving = parts.find((p) => p.uid === uid);
  const at = parts.find((p) => p.uid === target);
  if (!moving || !at || uid === 'root' || uid === target) return parts;
  if (where === 'inside' && !holds(at.kind)) return parts;
  if (where !== 'inside' && target === 'root') return parts;
  // nothing may go inside itself: the target, and the target's containers, must not be the moving part or below it
  for (let p = at; p; p = parts.find((x) => x.uid === p.parent)) if (p.uid === uid) return parts;
  const rest = parts.filter((p) => p.uid !== uid);
  const moved = { ...moving, parent: where === 'inside' ? target : at.parent };
  const k = rest.findIndex((p) => p.uid === target);
  if (where === 'inside') return [...rest, moved];
  rest.splice(where === 'before' ? k : k + 1, 0, moved);
  return rest;
}
