/*
 * tools/shared/page-place.mjs — where a rendered box lands among others, by what the browser says of the page: what lays
 * it out, and the grid lines it stands on. One rule for every reader of a rendered page: component-contract/from-code-boxes.mjs,
 * parity/probe.mjs and paint-order.mjs. The functions run in the page, passed as source with those they ask by name:
 * gridCellSource, gridMakesSource, and laidSource for the two that walk the drawn tree.
 */

/* The element that lays `n` out in the tree as drawn, a slot or a shadow host included, and what `p` holds there
   (https://drafts.csswg.org/css-scoping-1/#flat-tree). */
export const drawnParent = (n) => n.assignedSlot || n.parentElement || ((n.getRootNode && n.getRootNode().host) ?? null);
export const drawnKids = (p) => (p.localName === 'slot' && p.assignedElements().length ? p.assignedElements() : [...(p.shadowRoot || p).children]);
export const laidSource = () => `const drawnParent = ${drawnParent}, drawnKids = ${drawnKids};`;

// a computed length as its px number, whole as computed; one that is no number (auto, normal, none) is 0
export const barePx = (v) => parseFloat(v) || 0;

// a line or a span as a computed grid placement writes it: a whole number, `span n`, else null; and whether it leaves the line to the browser
const wholeOf = (v) => (/^[1-9]\d*$/.test(v) ? +v : null);
const spanOf = (v) => wholeOf((/^span (\d+)$/.exec(v) || [])[1]);
const isFree = (v) => v === 'auto' || /^span /.test(v);
const linesOf = (s, k) => [s[`grid${k}Start`], s[`grid${k}End`]].map((v) => String(v).trim());

/* How many tracks grid `el` states on axis `k` (Row, Column): `written` those its template sizes, `named` those its areas
   draw, `stated` the larger, which is the explicit grid (css-grid-1 §7.1). `written` is null where the template leaves the count to the
   browser: auto-fill, auto-fit, a subgrid. The template is read as computed before layout, which a computed style never gives. */
function statedTracks(el, k, style) {
  const words = (t) => { const out = ['']; let deep = 0; for (const c of t.trim()) { deep += c === '(' ? 1 : c === ')' ? -1 : 0; if (/\s/.test(c) && !deep) out.push(''); else out[out.length - 1] += c; } return out.filter(Boolean); };
  const count = (t) => words(t).reduce((n, w) => { const m = /^repeat\(\s*(\d+)\s*,([^]*)\)$/.exec(w); return n + (m ? m[1] * count(m[2]) : 1); }, 0);
  const said = el.computedStyleMap ? String(el.computedStyleMap().get(`grid-template-${k.toLowerCase()}s`)) : null, areas = String(style(el).gridTemplateAreas).match(/"[^"]*"/g) || [];
  const written = said === null || /\bauto-fi(ll|t)\b|\bsubgrid\b/.test(said) ? null : said === 'none' ? 0 : count(said.replace(/\[[^\]]*\]/g, ' ')), named = k === 'Row' ? areas.length : areas.length && words(areas[0].slice(1, -1)).length;
  return { written, stated: Math.max(written || 0, named), auto: words(style(el)[`gridAuto${k}s`] || '') };
}

/* The items of grid `grid` in its flow, as computed styles: what a box of display: contents holds stands for it, and a
   ::before or ::after that is drawn is one (css-display-3 §box-generation, css-grid-1 §4). */
function gridItems(grid, style) {
  const from = (p) => [['::before'], ...drawnKids(p), ['::after']].flatMap((c) => {
    const s = Array.isArray(c) ? style(p, c[0]) : style(c);
    if (Array.isArray(c) ? !s || /^(none|normal)$/.test(s.content ?? 'none') : s.display === 'contents') return Array.isArray(c) ? [] : from(c);
    return s.display === 'none' || /^(absolute|fixed)$/.test(s.position) ? [] : [{ el: Array.isArray(c) ? null : c, s }];
  });
  return from(grid);
}

/* Whether grid `grid` may hold tracks before its first line on axis `k` (Row, Column): an item counts its lines from
   before it. The computed list holds those tracks and does not say so (browser-fact:grid-list-holds-implicit-tracks).
   Known to hold none: every item starts by itself, at a line from the first on, or at a name (css-grid-1 §8.3), and none
   is spanned or turned round (§8.3.1) to a line before it. */
function tracksBefore(grid, k, style) {
  const { stated } = statedTracks(grid, k, style);
  // (a line counted from the end stands at the first or after it while the template states as many)
  const from = (v) => wholeOf(v) ?? (/^-\d+$/.test(v) && -v <= stated + 1 ? stated + 2 + +v : null);
  return !gridItems(grid, style).every(({ s }) => {
    const [a, z] = linesOf(s, k);
    if (isFree(a)) return isFree(z) || from(z) > (a === 'auto' ? 1 : spanOf(a) ?? Infinity);
    const line = (v) => from(v) !== null || !/^-|\s-/.test(v);
    return line(a) && (isFree(z) || line(z));
  });
}

/* The tracks grid `el` makes on each axis, { row, column }: `written` how many its template sizes (statedTracks), `auto`
   the sizes it gives any other (grid-auto-rows, css-grid-1 §7.6), `grows` whether its content adds tracks there
   (grid-auto-flow, §7.7), `before` as tracksBefore, `empty` how many of its used tracks after the written ones no item
   stands on, which only an area or a line the sheet states makes (§7.1; §8.5: placing an item adds the tracks it stands
   on); null where an item's lines are not told. Null for no grid. */
function gridMakes(el, style) {
  const g = style(el);
  if (!/grid/.test(g.display)) return null;
  const items = gridItems(el, style);
  const cells = items.map((x) => (x.el ? gridCell(x.el, style) : { row: { unread: true }, column: { unread: true } }));
  const at = (k) => { const { written, stated, auto } = statedTracks(el, k, style), list = usedTracks(g, k), on = cells.map((c) => c[k.toLowerCase()]);
    // (a count the template leaves to the browser holds the areas' rows too, and is said by its null)
    const lined = items.some(({ s }) => !linesOf(s, k).every(isFree));
    const bare = (list || []).filter((_, i) => i >= (written || 0) && (lined || (written !== null && i < stated)) && !on.some((c) => c.start <= i + 1 && i + 1 < c.start + c.span)).length;
    return { written, auto, grows: /^column/.test(g.gridAutoFlow) === (k === 'Column'), before: tracksBefore(el, k, style), empty: bare && on.some((c) => c.unread) ? null : bare }; };
  return { row: at('Row'), column: at('Column') };
}

// a laid out grid's used tracks on axis `k`, in px as the browser writes them; null where it gives no used sizes
function usedTracks(g, k) {
  const tracks = String(g[`gridTemplate${k}s`]).replace(/\[[^\]]*\]/g, ' ').trim().split(/\s+/);
  return tracks.every((t) => /^[\d.]+(e-?\d+)?px$/.test(t)) ? tracks : null;
}
const inPage = (fn) => `(() => { ${laidSource()} const barePx = ${barePx}, wholeOf = ${wholeOf}, spanOf = ${spanOf}, isFree = ${isFree}, linesOf = ${linesOf}; ${[statedTracks, gridItems, tracksBefore, usedTracks, gridCell, gridMakes].join('\n')}\nreturn ${fn.name}; })()`;
export const gridMakesSource = () => inPage(gridMakes);

/* The lines box `el` stands on in the grid it is an item of: { row, column }, each { start, span }, `landed` where the
   browser chose it, or { unread: why }. A line or a span the sheet states is the computed one (css-grid-1 §8.3: "specified
   keyword, identifier, and/or integer"; start and end numbers, a span, `auto` a span of one). What it leaves to the
   browser (`auto`, a name, a line counted from the end) is read from where the box is: its margin box against the used
   tracks (browser-fact:grid-list-holds-implicit-tracks), the gaps and the free space the grid shares out, from the edge
   its direction and writing mode start at. A box aligned to its cell's start or end is held to that edge, any other to
   both. The box is taken where the page draws it, to the fraction, only once the layout's own offsets, which no transform
   moves and which are whole px (CSSOM View §dom-htmlelement-offsetleft), put it there too: so none turned, mirrored, scaled
   or moved is read, whatever did it, nor one that a line beside its own is as near as those tell. One at no one line's
   edge, moved from its place, stuck to an edge as its holder scrolls, or in no grid is unread. `style` is getComputedStyle. */
export const gridCellSource = () => inPage(gridCell);
export function gridCell(el, style) {
  const s = style(el), px = barePx;
  let up = drawnParent(el);
  while (up && style(up).display === 'contents') up = drawnParent(up);
  const g = up && style(up);
  // whether both boxes are drawn where the layout puts them, by its whole px: each offset is rounded, so two are 1px off at most
  const asLaid = (R, r) => {
    const sized = (e, b) => ['Width', 'Height'].every((d) => Math.abs(e[`offset${d}`] - b[d.toLowerCase()]) <= 1);
    if (!sized(up, R)) return false;
    // (an svg has no such offsets: its own matrix to the window says whether it is turned, css-transforms-1 §svg-user-coordinate-space)
    if (el.offsetWidth === undefined && el.getScreenCTM) { const m = el.getScreenCTM(); return !!m && m.a > 0 && m.d > 0 && m.b === 0 && m.c === 0 && [s.transform, s.translate, s.rotate, s.scale, s.offsetPath].every((v) => !v || v === 'none'); }
    const inside = el.offsetParent === up, body = inside && up.localName === 'body' && g.position === 'static';
    return sized(el, r) && (inside || el.offsetParent === up.offsetParent) && [['Left', 'X'], ['Top', 'Y']].every(([d, a]) => {
      const laid = el[`offset${d}`] - (body ? R[d.toLowerCase()] + window[`scroll${a}`] : inside ? -px(g[`border${d}Width`]) + up[`scroll${d}`] : up[`offset${d}`] + up[`scroll${d}`]);
      return Math.abs(laid - (r[d.toLowerCase()] - R[d.toLowerCase()])) <= 1; });
  };
  const landed = (k, n) => {
    if (!g || !/grid/.test(g.display)) return { unread: 'its parent lays out no grid' };
    if (/^(absolute|fixed)$/.test(s.position)) return { unread: 'it is out of the grid\'s flow' };
    const insets = [s.top, s.right, s.bottom, s.left];
    if (s.position === 'sticky' ? insets.some((v) => v !== 'auto') : s.position === 'relative' && insets.some(px)) return { unread: 'it is drawn away from its place' };
    const tracks = usedTracks(g, k);
    if (!tracks) return { unread: `its grid's ${k.toLowerCase()}s have no used sizes` };
    if (tracksBefore(up, k, style)) return { unread: 'its grid may have tracks before its first line' };
    const inline = k === 'Column', mode = g.writingMode || 'horizontal-tb', vertical = inline !== /^horizontal/.test(mode);
    const back = inline ? (g.direction === 'rtl') !== (mode === 'sideways-lr') : /-rl$/.test(mode);
    const [near, far] = (vertical ? ['Top', 'Bottom'] : ['Left', 'Right'])[back ? 'reverse' : 'slice'](), extent = vertical ? 'Height' : 'Width';
    const R = up.getBoundingClientRect(), r = el.getBoundingClientRect(), at = (b, side) => (back ? -1 : 1) * b[side.toLowerCase()];
    if (!asLaid(R, r)) return { unread: 'it or its grid is drawn away from its place, scaled or turned' };
    const inset = (side) => px(g[`border${side}Width`]) + px(g[`padding${side}`]), bar = up[`offset${extent}`] - up[`client${extent}`] - px(g[`border${near}Width`]) - px(g[`border${far}Width`]);
    const room = Math.abs(at(R, far) - at(R, near)) - inset(near) - inset(far) - (bar > 0.5 ? bar : 0), origin = at(R, near) + inset(near) - (back ? -1 : 1) * (vertical ? up.scrollTop : up.scrollLeft);
    const lo = at(r, near) - px(s[`margin${near}`]) - origin, hi = at(r, far) + px(s[`margin${far}`]) - origin;
    // the free space shared out around the tracks (css-align-3 §4, §5.1): what overflows is shared to neither side
    const sizes = tracks.map(px), count = sizes.length, gapOf = g[inline ? 'columnGap' : 'rowGap'], gap = /%$/.test(gapOf) ? (px(gapOf) / 100) * room : px(gapOf);
    const free = room - sizes.reduce((t, x) => t + x, 0) - gap * (count - 1), said = String(g[inline ? 'justifyContent' : 'alignContent']), word = said.replace(/^(un)?safe\s+/, ''), spread = Math.max(free, 0), kept = /^safe/.test(said) ? spread : free;
    const [lead, more] = { center: [kept / 2, 0], end: [kept, 0], 'flex-end': [kept, 0], [back ? 'left' : 'right']: [kept, 0], 'space-between': [0, count > 1 ? spread / (count - 1) : 0], 'space-around': [spread / count / 2, spread / count], 'space-evenly': [spread / (count + 1), spread / (count + 1)] }[word] || [0, 0];
    const starts = sizes.map((_, i) => lead + sizes.slice(0, i).reduce((t, x) => t + x + gap + more, 0));
    const own = s[inline ? 'justifySelf' : 'alignSelf'], self = String(own === 'auto' ? g[inline ? 'justifyItems' : 'alignItems'] : own).replace(/^(un)?safe\s+/, '');
    const fits = (i, m, off) => { const on = (x, y) => Math.abs(x - y) <= off, a = on(starts[i], lo), z = on(starts[i + m - 1] + sizes[i + m - 1], hi); return n === null ? a && z : /^(normal|stretch|start|flex-start)$/.test(self) ? a : /^(flex-)?end$/.test(self) ? z : a && z; };
    const found = (off) => sizes.flatMap((_, i) => (n === null ? sizes.map((x, j) => j + 1) : [n]).filter((m) => i + m <= count && fits(i, m, off)).map((m) => ({ start: i + 1, span: m, landed: true })));
    // (on the line within the browser's own layout unit, 1/64 px: browser-fact:grid-list-holds-implicit-tracks; and no other
    // within the 2px the layout's offsets, 1px off, and the box as drawn, 1px off them, leave open)
    const at1 = found(1 / 64 + 1e-3);
    return at1.length === 1 && found(2).length === 1 ? at1[0] : { unread: 'its box is at no one line\'s edge' };
  };
  const read = (k) => {
    const [a, z] = linesOf(s, k), from = wholeOf(a), to = wholeOf(z), n = spanOf(a) ?? spanOf(z) ?? (a === 'auto' || z === 'auto' ? 1 : null);
    if (from && to > from) return { start: from, span: to - from };
    if (from && !to && n && (z === 'auto' || spanOf(z))) return { start: from, span: n };
    if (to && !from && n < to && (a === 'auto' || spanOf(a))) return { start: to - n, span: n };
    return landed(k, !from && !to && [a, z].every((v) => v === 'auto' || spanOf(v)) ? n : null);
  };
  return { row: read('Row'), column: read('Column') };
}
