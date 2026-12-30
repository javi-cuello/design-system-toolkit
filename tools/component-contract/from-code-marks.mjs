/* What from-code.mjs reads of a mark, the instance of a drawing the library holds: the one graphic inside it, the lengths,
   colour and modes the reading puts on that graphic, and which colour is the code's own. Reached through from-code.mjs only. */
import { perCollection, tokenProperty } from '../tokens/names.mjs';
import { drawLayers } from './layers.mjs';
import { isDrawing } from './to-code.mjs';
import { inheritsColour } from './from-code-boxes.mjs';
import { once } from './from-code-looks.mjs';
import { compatible } from './from-code-props.mjs';
import { sameWhen } from './from-code-parts.mjs';

/* The one graphic a placed drawing (a component of boxes and one graphic, no text, no placed part) is made of, whose
   fill the colour on its mark names: `key` it, `up` the boxes it sits in from the root down, `layers` them and it, each
   `[key, layer]` with its parent as the drawing's own. Null where it draws more than one graphic, any other kind, or a
   graphic with no token fill, so a colour on the mark names no one layer. `M` the drawing's anatomy at the instance's
   props. Tested by test-from-code.mjs. */
export function markGlyph(M) {
  const all = Object.entries(M || {}).filter(([k, g]) => k !== 'root' && g), gs = all.filter(([, g]) => g.kind === 'graphic');
  if (gs.length !== 1 || typeof gs[0][1].background !== 'string' || all.some(([, g]) => g.kind !== 'container' && g.kind !== 'graphic')) return null;
  const up = [];
  for (let p = gs[0][1].parent; p && p !== 'root'; p = (M[p] || {}).parent) { if (!M[p] || M[p].kind !== 'container') return null; up.unshift(p); }
  return { key: gs[0][0], up, layers: [...up.map((k) => [k, M[k]]), gs[0]] };
}

// a layer's sizes, each on its axis, by Figma's names for a frame's: https://developers.figma.com/docs/plugins/api/FrameNode/
const SIZES = [['width', 'x'], ['minWidth', 'x'], ['maxWidth', 'x'], ['height', 'y'], ['minHeight', 'y'], ['maxHeight', 'y']];
/* Each length of a drawing's layer `g` at a box `kx` and `ky` times the drawing's own (width, height): a length along one
   axis by that axis's share, a corner, a stroke of one width and its dash by the one share both axes have. `at` the fields
   that change, whole, as a variant's set replaces them; `unsaid` the ones no number says: a length a token names, a corner,
   a stroke or a dash of a box scaled unevenly (as to-figma's radiiScaled), and a shadow and a vector's own corners, whose
   lengths this scales at no size. Tested by test-from-code-layers.mjs. */
export function lengthsAt(g, kx, ky) {
  const at = {}, unsaid = [];
  if (kx === 1 && ky === 1) return { at, unsaid };
  const one = kx === ky ? kx : null;
  const by = (v, k, f) => {
    if (v === undefined || v === null || v === 0 || k === 1) return v;
    if (typeof v !== 'number' || k === null) { if (!unsaid.includes(f)) unsaid.push(f); return v; }
    return +(v * k).toFixed(4);
  };
  const sides = (v, f) => Object.fromEntries(Object.entries(v).map(([s, n]) => [s, by(n, s === 'start' || s === 'end' ? kx : s === 'top' || s === 'bottom' ? ky : one, f)]));
  const whole = (v, f) => (v && typeof v === 'object' && !Array.isArray(v) ? sides(v, f) : by(v, one, f));
  for (const [f, axis] of SIZES) if (typeof g[f] === 'number') at[f] = by(g[f], axis === 'x' ? kx : ky, f);
  if (g.layout && typeof g.layout === 'object') {
    const l = { ...g.layout }, down = l.direction === 'column';
    if (l.padding) l.padding = typeof l.padding === 'object' ? sides(l.padding, 'padding') : by(l.padding, one, 'padding');
    for (const [f, k] of [['gap', down ? ky : kx], ['crossGap', down ? kx : ky]]) if (l[f] !== undefined && l[f] !== 'auto') l[f] = by(l[f], k, 'gap');
    at.layout = l;
  }
  if (g.radius !== undefined) at.radius = Array.isArray(g.radius) ? g.radius.map((n) => by(n, one, 'radius')) : whole(g.radius, 'radius');
  if (g.border && typeof g.border === 'object') {
    const b = at.border = { ...g.border };
    if (b.width !== undefined) b.width = Array.isArray(b.width) ? b.width.map((n, i) => by(n, i % 2 ? kx : ky, 'border')) : whole(b.width, 'border');
    // (a dash stated as a word, dashed, holds no length)
    if (Array.isArray(b.dash)) b.dash = b.dash.map((n) => by(n, one, 'dash'));
  }
  for (const f of ['shadow', 'vertexRadii']) if (g[f]) unsaid.push(f);
  for (const f of Object.keys(at)) if (JSON.stringify(at[f]) === JSON.stringify(g[f])) delete at[f];
  return { at, unsaid };
}

/* The size a mark `id` is drawn at in `parts` (the reading's anatomy at some props), one way, `f`: its own number, or where it
   fills its parent the parent's between its padding, as to-markup's boxOf says it; undefined where it states none (it is
   the drawing's own), null where it fills a parent whose size, padding or other parts beside it leave it unknown. */
function markSide(parts, id, f) {
  const e = parts[id] || {}, up = e.parent || 'root', P = parts[up] || {}, l = P.layout || {}, pad = l.padding || {};
  if (e[f] !== 'fill') return typeof e[f] === 'number' ? e[f] : undefined;
  const ends = (f === 'width' ? ['start', 'end'] : ['top', 'bottom']).map((s) => (typeof pad === 'object' ? pad[s] || 0 : pad));
  const along = !!l.direction && (l.direction === 'column') === (f === 'height');
  if (typeof P[f] !== 'number' || ends.some((n) => typeof n !== 'number') || l.direction === 'grid'
    || (along && Object.entries(parts).some(([k, x]) => k !== id && x.parent === up && !x.absolute))) return null;
  return P[f] - ends[0] - ends[1];
}

/* The layers a held drawing's mark draws (markGlyph's `d`), put under the mark `id` where it is read: the base (`own`
   null) or the variant that adds it, `own`; as the drawing's main has them
   at the instance's props: the drawing's own geometry, absolute, constraints, paths, is its main's (an instance's insides
   record none of it); its graphic keeps the main's own colour with the collections that name it (a token the build writes
   per collection is no variable without them: 2026-12-20, a button's chevron, its glyph's color/icon taken down with none,
   was written var(--color-icon), no property, and drew black). A mark drawn at another box than the drawing's root draws
   the whole drawing at that box's share of it (to-markup's markSays), so every length of each layer is said at it
   (lengthsAt), and again in each variant that changes the box. A length no number says stays the drawing's own, and
   `notes` says so. Used by markColourInside (which puts the colour read in the main's place) and modesInside. */
function drawingLayers(fromCode, own, id, e, d, mainOf, atProps, notes) {
  const a = own ? own.add : fromCode.anatomy, vs = fromCode.variants || [];
  const R = (atProps(mainOf(e.component, e.key), e.with || {}).root) || {}, layers = d.layers.map(([k, { absolute, constraints, paths, ...g }]) => [`${id}/${k}`, g]);
  const say = (why) => { const s = `${id}: ${why}, so it is read at the drawing's own`; once(notes, s); };
  // (the reading's parts at the props `when` names, `but` one variant)
  const drawnAt = (when, but = null) => {
    const on = vs.filter((u) => u !== but && Object.entries(u.when || {}).every(([k, x]) => (when || {})[k] === x));
    return drawLayers(fromCode, on.filter((u) => !u.combination), on.filter((u) => u.combination));
  };
  const shareOf = (parts) => ['width', 'height'].map((f) => {
    const n = markSide(parts, id, f);
    if (n === null && typeof R[f] === 'number') say(`its ${f} fills a box whose room is not known`);
    return typeof n === 'number' && typeof R[f] === 'number' && R[f] > 0 ? n / R[f] : 1;
  });
  const lengths = (g, [kx, ky]) => {
    const { at, unsaid } = lengthsAt(g, kx, ky);
    if (unsaid.length) say(`its drawing's ${unsaid.join(', ')} at another size is no number the reading can say`);
    return at;
  };
  const first = shareOf(drawnAt(own && own.when));
  for (const [k, g] of layers) a[k] = { ...g, ...lengths(g, first), parent: g.parent === 'root' ? id : `${id}/${g.parent}` };
  const same = (x) => x && ['component', 'key', 'with'].every((f) => JSON.stringify(x[f]) === JSON.stringify(e[f]));
  const wrote = [], sizes = ['width', 'height'], fills = [e, ...vs.map((v) => v.set || {})].some((x) => sizes.some((f) => x[f] === 'fill' || x[`${id}.${f}`] === 'fill'));
  const moves = (v) => sizes.some((f) => Object.hasOwn(v.set || {}, `${id}.${f}`)) || (fills && (Object.keys(v.add || {}).length || (v.remove || []).length || Object.keys(v.set || {}).some((p) => p.startsWith(`${e.parent || 'root'}.`) || p.endsWith('.absolute'))));
  for (const v of vs) {
    if (v === own || !moves(v) || (own && !compatible(own, v)) || (v.add || {})[id] || (v.remove || []).includes(id)) continue;
    const when = { ...(own && own.when), ...v.when }, now = drawnAt(when), was = drawnAt(when, v);
    if (!same(now[id]) || !same(was[id])) continue; // (another drawing there, or none)
    const to = shareOf(now), from = shareOf(was);
    if (to[0] === from[0] && to[1] === from[1]) continue;
    for (const [k, g] of layers) {
      const next = { ...g, ...lengths(g, to) }, prev = { ...g, ...lengths(g, from) };
      for (const f of Object.keys(next)) if (f !== 'parent' && JSON.stringify(next[f]) !== JSON.stringify(prev[f])) (v.set ||= {})[`${k}.${f}`] = next[f];
    }
    wrote.push(v);
  }
  // (two variants that each move the box and can hold at once, as one sets the parent's size and one its padding: what
  // the later one sets is the box at its own props alone)
  for (const [i, u] of wrote.entries()) for (const v of wrote.slice(i + 1)) {
    if (!compatible(u, v)) continue;
    const parts = drawnAt({ ...(own && own.when), ...u.when, ...v.when }), k = shareOf(parts);
    if (same(parts[id]) && layers.some(([p, g]) => parts[p] && Object.entries({ ...g, ...lengths(g, k) }).some(([f, x]) => LENGTH_FIELDS.has(f) && JSON.stringify(parts[p][f]) !== JSON.stringify(x)))) {
      say(`its size where ${JSON.stringify(u.when)} and ${JSON.stringify(v.when)} hold at once is neither's, which no one variant of the reading says`);
    }
  }
}
const LENGTH_FIELDS = new Set([...SIZES.map(([f]) => f), 'layout', 'radius', 'border']);

/* A colour read on a mark that is the instance of a drawing the library holds (labelGlyphs, asIcon) whose one graphic sits
   inside boxes (markGlyph): the colour is that graphic's, as the design says it, on the layer under the instance, with
   the boxes it sits in, so the instance carries none of its own. Where the graphic is at the root the mark's colour is
   read as it was. A variant that sets another colour on such a mark sets it on the same graphic. Changes the reading in place; true where
   any moved. `atProps(main, with)` the drawing's anatomy at the instance's props. Tested by test-from-code.mjs. */
export function markColourInside(fromCode, mainOf, atProps, notes = []) {
  let moved = false;
  const base = fromCode.anatomy || {};
  const place = (a, id, e) => {
    const m = e.kind === 'instance' && typeof e.background === 'string' && mainOf(e.component, e.key);
    const d = m && isDrawing(m) && markGlyph(atProps(m, e.with || {}));
    if (!d || !d.up.length || e.background === d.layers[d.layers.length - 1][1].background || Object.keys(a).some((k) => k.startsWith(`${id}/`))) return null;
    return d;
  };
  const at = (id, k) => `${id}/${k}`;
  const down = (own, id, e, d) => {
    const a = own ? own.add : base;
    drawingLayers(fromCode, own, id, e, d, mainOf, atProps, notes);
    const { collections: _main, ...g } = a[at(id, d.key)];
    a[at(id, d.key)] = { ...g, background: e.background, ...(e.collections && e.collections[e.background] && { collections: { [e.background]: e.collections[e.background] } }) };
    if (e.collections) { delete e.collections[e.background]; if (!Object.keys(e.collections).length) delete e.collections; }
    delete e.background;
    moved = true;
  };
  const inside = {};
  for (const [id, e] of Object.entries(base)) { const d = place(base, id, e); if (d) { down(null, id, e, d); inside[id] = at(id, d.key); } }
  const added = [];
  for (const v of fromCode.variants || []) for (const [id, e] of Object.entries(v.add || {})) { const d = place(v.add, id, e); if (d) { down(v, id, e, d); added.push([v, id, at(id, d.key)]); } }
  // a variant's colour on a mark whose base colour went inside goes to the same graphic, its collections with it, where
  // the variant places the same drawing there (no other component, key or props of it, whose graphic is not that one);
  // so does one on a mark another variant adds whose colour went inside, where the two can hold together (compatible:
  // the set lands on that add) and every such add took it to the same graphic (review of 8fd55c58a: a button's chevron,
  // added by one boolean prop, coloured by that prop with a style variant)
  for (const v of fromCode.variants || []) {
    const s = v.set;
    if (!s) continue;
    const goes = new Map(Object.entries(inside));
    const onAdds = new Map();
    for (const [w, id, g] of added) if (w !== v && !Object.hasOwn(inside, id) && compatible(w, v)) onAdds.set(id, [...(onAdds.get(id) || []), g]);
    // (only where no compatible add of that id leaves its colour on the mark, nor takes it to another graphic)
    for (const [id, gs] of onAdds) {
      const all = (fromCode.variants || []).filter((w) => w !== v && w.add && w.add[id] && compatible(w, v));
      if (gs.length === all.length && gs.every((g) => g === gs[0])) goes.set(id, gs[0]);
    }
    for (const [id, g] of goes) {
      // (nor where the variant adds its own layer there or removes it: that layer is not the base's drawing)
      if (!Object.hasOwn(s, `${id}.background`) || ['component', 'key', 'with'].some((f) => Object.hasOwn(s, `${id}.${f}`))
        || Object.hasOwn(v.add || {}, id) || (v.remove || []).includes(id)) continue;
      const bg = s[`${id}.background`], c = s[`${id}.collections`];
      s[`${g}.background`] = bg; delete s[`${id}.background`];
      // (only the colour's own collection goes with it; any other stays on the mark, as the base keeps it)
      if (c && typeof c === 'object' && Object.hasOwn(c, bg)) {
        s[`${g}.collections`] = { [bg]: c[bg] };
        const rest = Object.fromEntries(Object.entries(c).filter(([k]) => k !== bg));
        if (Object.keys(rest).length) s[`${id}.collections`] = rest; else delete s[`${id}.collections`];
      } else s[`${g}.collections`] = null; // (none of its own: the base colour's, which the graphic took in the base, is not this one's)
      moved = true;
    }
  }
  return moved;
}

/* A mark's modes the markup says are a layer's inside its drawing (to-markup markSays' data-modes-in, read as
   `modesIn`: URL search parameters, each mode key and the layer's path in the drawing): moved onto that layer, in the
   base, a variant's added layers and each variant's set of them, where the reading holds that layer (markColourInside
   puts the drawing's layers there); where it holds none they stay on the mark, a row, never a layer made up. `modesIn`
   is taken off everywhere. Changes the reading in place; true where any moved. Tested by test-from-code.mjs. */
export function modesInside(fromCode, mainOf = null, atProps = null, notes = []) {
  let moved = false;
  const parse = (q) => (typeof q === 'string' && q ? [...new URLSearchParams(q)] : []);
  const base = fromCode.anatomy || {}, vs = fromCode.variants || [];
  // (a mark the markup names a layer of, read as a held drawing's instance with none of its layers under it, as one that
  // draws in its drawing's own colour is (no colour took them down, markColourInside): that drawing's layers put under it,
  // where the layer named is its one graphic, so the reading holds it. 2026-12-20: a button's chevron, added by
  // iconAfter=true in its own colour, kept each mode its narrower variants set on its glyph)
  if (mainOf && atProps) {
    const named = new Map(), note = (id, q) => { for (const [, p] of parse(q)) { if (!named.has(id)) named.set(id, new Set()); named.get(id).add(p); } };
    for (const a of [base, ...vs.map((v) => v.add || {})]) for (const [id, e] of Object.entries(a)) note(id, e.modesIn);
    for (const v of vs) for (const p of Object.keys(v.set || {})) if (p.endsWith('.modesIn')) note(p.slice(0, -'.modesIn'.length), v.set[p]);
    for (const own of [null, ...vs]) for (const [id, e] of Object.entries(own ? own.add || {} : base)) {
      const a = own ? own.add : base;
      if (!named.has(id) || e.kind !== 'instance' || [a, base].some((x) => Object.keys(x).some((k) => k.startsWith(`${id}/`)))) continue;
      const m = mainOf(e.component, e.key), d = m && isDrawing(m) && markGlyph(atProps(m, e.with || {}));
      if (!d || !named.get(id).has(d.key)) continue;
      drawingLayers(fromCode, own, id, e, d, mainOf, atProps, notes); moved = true;
      // (a mark the reading colours, in the base or any variant, states its colour there: its glyph laid down in the
      // main's colour too would say two, one of them the colour the code replaced. Review, 2026-12-20)
      if ([base, ...vs.map((v) => v.add || {})].some((x) => x[id] && 'background' in x[id]) || vs.some((v) => Object.hasOwn(v.set || {}, `${id}.background`))) {
        const g = a[`${id}/${d.key}`]; delete g.background; delete g.collections;
      }
    }
  }
  // (the variants whose `when` holds wherever v's does, fewest props named first: their adds and their sets' modesIn
  // draw and say the mark where v only sets its modes. 2026-12-20: a button's icon added by iconBefore=true, its mode set
  // by iconBefore=true + isSelected=true, stayed on the mark)
  const under = (v) => vs.filter((u) => u !== v && Object.entries(u.when || {}).every(([k, x]) => (v.when || {})[k] === x)).sort((a, b) => Object.keys(a.when || {}).length - Object.keys(b.when || {}).length);
  const saidBy = new Map(vs.map((u) => [u, Object.fromEntries([...Object.entries(u.add || {}).filter(([, e]) => parse(e.modesIn).length).map(([id, e]) => [id, parse(e.modesIn)]),
    ...Object.keys(u.set || {}).filter((p) => p.endsWith('.modesIn')).map((p) => [p.slice(0, -'.modesIn'.length), parse(u.set[p])])])]));
  const addedUnder = (v, to) => { let e = null; for (const u of under(v)) { if ((u.remove || []).includes(to)) e = null; if ((u.add || {})[to]) e = u.add[to]; } return e; };
  // (a variant's set of a layer's modes replaces the whole object, so one written there starts from what the variant
  // draws there: its own set, else its added layer's, else one a variant under it adds, else the base's)
  const drawn = (v, to) => ({ ...((v.set && v.set[`${to}.modes`]) || ((v.add || {})[to] || addedUnder(v, to) || base[to] || {}).modes || {}) });
  // (each base move, `${id}\n${k}` → the layer it went to: a variant that no longer says it there clears it there)
  const baseMoved = new Map();
  const keys = (v) => Object.keys(v.when || {}).length;
  const take = (a, id, e, said, v, put) => {
    const pairs = parse(e.modesIn);
    if (pairs.length) said[id] = pairs; else if (v) delete said[id]; // (a variant's add of the mark says its own, or none)
    delete e.modesIn;
    for (const [k, path] of pairs) {
      const to = `${id}/${path}`;
      if (!e.modes || !(k in e.modes)) continue;
      if (a[to]) (a[to].modes ||= {})[k] = e.modes[k];
      // (a variant's add never writes the base: a base layer it draws takes the mode in that variant's set)
      else if (v && base[to] && !(v.remove || []).includes(to)) (v.set ||= {})[`${to}.modes`] = { ...drawn(v, to), [k]: e.modes[k] };
      else continue;
      if (v) put.add(`${id}\n${k}\n${to}`); else baseMoved.set(`${id}\n${k}`, to);
      delete e.modes[k]; moved = true;
    }
    if (e.modes && !Object.keys(e.modes).length) delete e.modes;
  };
  // (a mark one variant adds, saying a mode inside, whose mode a variant that partly overlaps it sets: where both hold the
  // set lands on the added mark, so a layer at both their props, empty, is put in for the loop below to move it into,
  // after every variant as narrow as it; one left empty is taken out. Review, 2026-12-20)
  const made = [];
  for (const u of [...vs]) for (const [id, e] of Object.entries(u.add || {})) {
    const ks = parse(e.modesIn).map(([k]) => k);
    if (u.combination || !ks.length) continue;
    for (const v of [...vs]) {
      const m = v !== u && !v.combination && compatible(u, v) && (v.set || {})[`${id}.modes`];
      if (!m || typeof m !== 'object' || !ks.some((k) => k in m) || under(v).includes(u) || under(u).includes(v)) continue;
      const when = { ...u.when, ...v.when };
      if (vs.some((x) => !x.combination && sameWhen(x.when || {}, when))) continue;
      const w = { when, set: {} }, at = vs.findIndex((x) => x.combination || keys(x) > keys(w));
      vs.splice(at < 0 ? vs.length : at, 0, w); saidBy.set(w, {}); made.push(w);
    }
  }
  const inBase = {}, emptied = [];
  for (const [id, e] of Object.entries(base)) take(base, id, e, inBase);
  for (const v of fromCode.variants || []) {
    // (what this variant's render says: the base's, its own added layers', its own set's; a set that clears modesIn
    // says none)
    const said = { ...inBase }, put = new Set();
    for (const u of under(v)) for (const [id, pairs] of Object.entries(saidBy.get(u))) { if (pairs.length) said[id] = pairs; else delete said[id]; }
    for (const [id, e] of Object.entries(v.add || {})) take(v.add, id, e, said, v, put);
    const s = v.set;
    if (s) for (const p of Object.keys(s)) if (p.endsWith('.modesIn')) {
      const id = p.slice(0, -'.modesIn'.length), pairs = parse(s[p]);
      if (pairs.length) said[id] = pairs; else delete said[id];
      delete s[p];
    }
    // (a base move this variant no longer draws: its mark is added anew without that mode put there, sets modes
    // without that key, or no longer says it there; the base layer keeps no such mode in this variant)
    for (const [ik, to] of baseMoved) {
      const [id, k] = ik.split('\n');
      if ((v.add || {})[to] || (v.remove || []).some((r) => r === to || r === id)) continue;
      const m = s && s[`${id}.modes`];
      if ((v.add || {})[id]) { if (put.has(`${ik}\n${to}`)) continue; } else if ((said[id] || []).some(([q, path]) => q === k && `${id}/${path}` === to) && (!m || typeof m !== 'object' || k in m)) continue;
      const now = drawn(v, to);
      if (!(k in now)) continue;
      delete now[k]; (v.set ||= {})[`${to}.modes`] = now; moved = true;
    }
    for (const [id, pairs] of Object.entries(said)) {
      // (none of its own: the last set under it that gives the mark modes is what lands there, where it names a mode
      // said inside, a set of v's own written to move it)
      let m = v.set && v.set[`${id}.modes`];
      if (!(v.set && `${id}.modes` in v.set)) {
        const up = under(v).filter((u) => u.set && `${id}.modes` in u.set).pop(), h = up && up.set[`${id}.modes`];
        if (!h || typeof h !== 'object' || !pairs.some(([k, path]) => k in h && ((v.add || {})[`${id}/${path}`] || addedUnder(v, `${id}/${path}`) || base[`${id}/${path}`]))) continue;
        m = (v.set ||= {})[`${id}.modes`] = { ...h };
      }
      if (!m || typeof m !== 'object') continue;
      const vs_ = v.set;
      for (const [k, path] of pairs) {
        const to = `${id}/${path}`;
        if (!(k in m) || !((v.add || {})[to] || addedUnder(v, to) || base[to])) continue;
        vs_[`${to}.modes`] = { ...drawn(v, to), [k]: m[k] }; delete m[k]; moved = true;
      }
      // (kept, emptied: the set replaces the mark's whole modes, so dropping it would bring the base's back)
      if (!Object.keys(m).length) emptied.push([v, id]);
    }
  }
  // (an emptied set dropped where nothing under it draws the mark with any modes: no add, no base, no wider variant's set
  // left with some; the widest first, so a wider one dropped is not counted. 2026-12-20: a button's icon, added with
  // none, kept an empty set in every variant that moved its mode inside)
  for (const [v, id] of emptied.sort(([a], [b]) => keys(a) - keys(b))) {
    if (Object.keys(((v.add || {})[id] || addedUnder(v, id) || base[id] || {}).modes || {}).length) continue;
    if (under(v).some((u) => u.set && u.set[`${id}.modes`] && Object.keys(u.set[`${id}.modes`]).length)) continue;
    if (under(v).some((u) => u.set && `${id}.modes` in u.set && !emptied.some(([x, i]) => x === u && i === id))) continue;
    // (nor where a variant that partly overlaps v's sets the mark some modes: where both hold, v's set overrides it, and
    // dropped, that variant's modes came back. Review, 2026-12-20)
    if (vs.some((u) => u !== v && !under(v).includes(u) && Object.entries(u.when || {}).every(([k, x]) => !(k in (v.when || {})) || v.when[k] === x)
      && u.set && u.set[`${id}.modes`] && Object.keys(u.set[`${id}.modes`]).length)) continue;
    delete v.set[`${id}.modes`];
  }
  for (const w of made) if (!Object.keys(w.set).length) vs.splice(vs.indexOf(w), 1);
  return moved;
}

/* Each mark labelGlyphs read as a design component's instance (`said`) that the code sets no colour on of its own (`own`,
   the ids whose color or fill the code authors; `inherited` the ids markInherits read the keyword currentColor on,
   whose keyword stays): the colour read there is the colour around it, no override of the
   icon, so it is taken off, in the base, a variant's added layers and every variant's set of it. The toolkit's sheet
   writes a colour the design sets on an icon, or on its glyph inside, as the icon's own color (to-code's glyph
   colour), so on the self leg a mark with none is one the design leaves its own colour: read from the code, never the
   design. Changes the reading in place; true where any colour was taken off. Tested by test-from-code.mjs. */
export function ownGlyphColour(fromCode, said, own = new Set(), inherited = new Set()) {
  const ids = new Set();
  for (const a of [fromCode.anatomy || {}, ...(fromCode.variants || []).map((v) => v.add || {})]) for (const [id, e] of Object.entries(a)) if (said.has(e) && !own.has(id)) ids.add(id);
  let took = false;
  for (const id of ids) {
    // (only where the said mark is what is drawn there: a variant's added layer of another kind, or a set that draws
    // another kind there, keeps its colour)
    // (nor the keyword currentColor where markInherits read it (`inherited`, by where it came from, never by its value):
    // the code's own paint the keyword and the design's glyph painted currentColor, the code's statement that the glyph
    // takes the colour around it; taken off, the drawing's main colour came back in its place. 2026-12-20, a button's
    // chevron. keywordFill differs: it reads the code's keyword on any box, with no look at the design, so a keyword it
    // wrote on a said mark is the colour around it and goes, as any other; on the self leg the reader has it read no said
    // glyph's box (glyphKeywordByDesign, at each render), so a keyword on one is markInherits' at that render. `inherited`
    // holds ids for the whole component, never per render: the per-render decision is that skip)
    const around = (c) => !(inherited.has(id) && inheritsColour(c));
    for (const a of [fromCode.anatomy || {}, ...(fromCode.variants || []).map((v) => v.add || {})]) if (a[id] && said.has(a[id]) && 'background' in a[id] && around(a[id].background)) { delete a[id].background; took = true; }
    for (const v of fromCode.variants || []) if (v.set && `${id}.background` in v.set && !(`${id}.kind` in v.set) && !(`${id}.asset` in v.set) && around(v.set[`${id}.background`])) { delete v.set[`${id}.background`]; took = true; }
  }
  return took;
}

/* Whether a mark's colour read is its box's fill, the code's own (`mark` an icon mark, `box` the fill its box was read
   with, markFill's, named; `now` the colour the reading says there after its glyph's): a placed component the library
   does not hold, drawn as a mark with its surface painted (a button's brand fill), which to-code writes as a box's
   background. Such a fill is no colour around a glyph, so ownGlyphColour keeps it; one the glyph's colour replaced
   (iconHere) is the glyph's, and one the code paints currentColor is the colour around it, no surface of its own.
   Tested by test-from-code.mjs. */
export const boxFillKept = (mark, box, now, token = null) => !!mark && box != null && !inheritsColour(box, token) && JSON.stringify(box) === JSON.stringify(now);
/* The ids whose colour is the code's own (ownGlyphColour's `own`): those whose color or fill it authors (`ownIcon`), and
   each whose box fill was kept (`kept`, boxFillKept) at no render where its glyph's colour replaced it (`gone`): a mark
   kept at one combination and replaced at another keeps no colour as its own, as one id holds every render. Tested by
   test-from-code.mjs. */
export const ownColourIds = (ownIcon, kept = new Set(), gone = new Set()) => new Set([...ownIcon, ...[...kept].filter((id) => !gone.has(id))]);

/* The collection a token was read from, where the build writes its name per collection (`kept`, the settings'
   prefixedTokens) and a var the code wrote (`vars`) is that collection's custom property (names.mjs tokenProperty, as
   to-code names it): what the reading records as the layer's `collections` for it, as the walk records a binding's;
   null where the name is one token, or no var names one collection's. */
export function heldBy(token, vars, table, kept, slugs = null) {
  if (!kept || !kept.size || !perCollection(token, kept)) return null;
  const cols = [...new Set(table.filter((t) => t[0] === token).map((t) => t[3]).filter(Boolean))];
  return cols.find((c) => { const r = tokenProperty(token, c, kept, slugs); return !!r.css && (vars || []).includes(r.css); }) || null;
}

/* What tok keeps of a token read for a part's field (`field`, `<id>.<field>`, as tok is asked for it): [field, token,
   collection] where heldBy names one, else null; and heldOn, which gives part `id` (its reading `x`) the collections
   read for its own fields, of the tokens it still says, as its `collections`. */
export const heldRead = (field, token, vars, table, kept, slugs = null) => { const c = heldBy(token, vars, table, kept, slugs); return c ? [field, token, c] : null; };
// (`x`, a field's value read, for each token it says that is one of `table`'s, as heldRead)
export const heldIn = (field, x, vars, table, { kept = null, slugs = null } = {}) => (x && typeof x === 'object' ? Object.values(x) : [x]).flatMap((t) => { const h = typeof t === 'string' && heldRead(field, t, vars, table, kept, slugs); return h ? [h] : []; });
export function heldOn(id, x, heldAt) {
  const held = heldAt.filter(([at, t]) => at.startsWith(`${id}.`) && Object.entries(x).some(([k, v]) => k !== 'collections' && JSON.stringify(v).includes(JSON.stringify(t))));
  if (held.length) x.collections = { ...(x.collections || {}), ...Object.fromEntries(held.map(([, t, c]) => [t, c])) };
  return x;
}
