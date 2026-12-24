/*
 * tools/shared/page-place.mjs — where a rendered box lands among others, by what the browser says of the page: the grid
 * lines it stands on. One rule for both readers of a rendered page, component-contract/from-code-boxes.mjs and
 * parity/probe.mjs. Each function runs in the page, passed as its source: gridCellSource and gridMakesSource, with what
 * the two share written into them.
 */

/* Whether grid `grid` (its computed style `g`) may hold tracks before its first line on axis `k` (Row, Column): an item
   counts its lines from before it. The computed list holds those tracks and does not say so
   (browser-fact:grid-list-holds-implicit-tracks). */
export function tracksBefore(grid, k, style) {
  const whole = (v) => (/^[1-9]\d*$/.test(v) ? +v : null), spans = (v) => whole((/^span (\d+)$/.exec(v) || [])[1]);
  return [...grid.children].some((c) => { const s = style(c), [a, z] = [s[`grid${k}Start`], s[`grid${k}End`]].map((v) => String(v).trim()); return a[0] === '-' || (!whole(a) && (z[0] === '-' || (whole(z) && whole(z) <= (spans(a) ?? 1)))); });
}

/* The tracks grid `el` makes on each axis, { row, column }: `written` how many its template sizes (null where the
   template leaves the count to the browser: auto-fill, auto-fit, a subgrid), `auto` the sizes it gives any other
   (grid-auto-rows, css-grid-1 §7.6), `grows` whether its content adds tracks there (grid-auto-flow, §7.7), `before` as
   tracksBefore. Null for no grid. The template is read as computed before layout, which a computed style never gives. */
export function gridMakes(el, style, before = tracksBefore) {
  const g = style(el);
  if (!/grid/.test(g.display)) return null;
  const words = (t) => { const out = ['']; let deep = 0; for (const c of t.trim()) { deep += c === '(' ? 1 : c === ')' ? -1 : 0; if (/\s/.test(c) && !deep) out.push(''); else out[out.length - 1] += c; } return out.filter(Boolean); };
  const count = (t) => words(t).reduce((n, w) => { const m = /^repeat\(\s*(\d+)\s*,([^]*)\)$/.exec(w); return n + (m ? m[1] * count(m[2]) : 1); }, 0);
  const at = (k) => { const said = el.computedStyleMap ? String(el.computedStyleMap().get(`grid-template-${k.toLowerCase()}s`)) : null;
    return { written: said === null || /\bauto-fi(ll|t)\b|\bsubgrid\b/.test(said) ? null : said === 'none' ? 0 : count(said.replace(/\[[^\]]*\]/g, ' ')), auto: words(g[`gridAuto${k}s`]), grows: /^column/.test(g.gridAutoFlow) === (k === 'Column'), before: before(el, k, style) }; };
  return { row: at('Row'), column: at('Column') };
}
export const gridMakesSource = () => `(el, style) => (${gridMakes})(el, style, ${tracksBefore})`;

/* The lines box `el` stands on in the grid it is an item of: { row, column }, each { start, span }, `landed` where the
   browser chose it, or { unread: why }. A line or a span the sheet states is the computed one (css-grid-1 §8.3: "specified
   keyword, identifier, and/or integer"; start and end numbers, a span, `auto` a span of one). What it leaves to the
   browser (`auto`, a name, a line counted from the end) is read from where the box is: its margin box against the used
   tracks (browser-fact:grid-list-holds-implicit-tracks), the gaps and the free space the grid shares out, from the edge
   its direction and writing mode start at. A box aligned to its cell's start or end is held to that edge, any other to
   both. One at no one line's edge, moved from its place, or in no grid is unread. `style` is getComputedStyle. */
export const gridCellSource = () => `(el, style) => (${gridCell})(el, style, ${tracksBefore})`;
export function gridCell(el, style, before = tracksBefore) {
  const s = style(el), px = (v) => parseFloat(v) || 0;
  const whole = (v) => (/^[1-9]\d*$/.test(v) ? +v : null), spans = (v) => whole((/^span (\d+)$/.exec(v) || [])[1]);
  const endsOf = (c, k) => [c[`grid${k}Start`], c[`grid${k}End`]].map((v) => String(v).trim());
  let up = el.parentElement;
  while (up && style(up).display === 'contents') up = up.parentElement;
  const g = up && style(up);
  const landed = (k, n) => {
    if (!g || !/grid/.test(g.display)) return { unread: 'its parent lays out no grid' };
    if (/^(absolute|fixed)$/.test(s.position)) return { unread: 'it is out of the grid\'s flow' };
    if ([s.transform, s.translate, s.rotate, s.scale].some((v) => v && v !== 'none') || (/^(relative|sticky)$/.test(s.position) && [s.top, s.right, s.bottom, s.left].some(px))) return { unread: 'it is drawn away from its place' };
    const tracks = String(g[`gridTemplate${k}s`]).replace(/\[[^\]]*\]/g, ' ').trim().split(/\s+/);
    if (!tracks.every((t) => /^[\d.]+(e-?\d+)?px$/.test(t))) return { unread: `its grid's ${k.toLowerCase()}s have no used sizes` };
    if (before(up, k, style)) return { unread: 'its grid may have tracks before its first line' };
    const inline = k === 'Column', mode = g.writingMode || 'horizontal-tb', vertical = inline !== /^horizontal/.test(mode);
    const back = inline ? (g.direction === 'rtl') !== (mode === 'sideways-lr') : /-rl$/.test(mode);
    const [near, far] = (vertical ? ['Top', 'Bottom'] : ['Left', 'Right'])[back ? 'reverse' : 'slice'](), extent = vertical ? 'Height' : 'Width';
    const R = up.getBoundingClientRect(), r = el.getBoundingClientRect(), at = (b, side) => (back ? -1 : 1) * b[side.toLowerCase()];
    if ([[up, R], [el, r]].some(([e, b]) => ['Width', 'Height'].some((d) => e[`offset${d}`] !== undefined && Math.abs(e[`offset${d}`] - b[d.toLowerCase()]) >= 1))) return { unread: 'its grid is drawn scaled or turned' };
    const inset = (side) => px(g[`border${side}Width`]) + px(g[`padding${side}`]), bar = up[`offset${extent}`] - up[`client${extent}`] - px(g[`border${near}Width`]) - px(g[`border${far}Width`]);
    const room = Math.abs(at(R, far) - at(R, near)) - inset(near) - inset(far) - (bar > 0.5 ? bar : 0), origin = at(R, near) + inset(near) - (back ? -1 : 1) * (vertical ? up.scrollTop : up.scrollLeft);
    const lo = at(r, near) - px(s[`margin${near}`]) - origin, hi = at(r, far) + px(s[`margin${far}`]) - origin;
    // the free space shared out around the tracks (css-align-3 §4, §5.1): what overflows is shared to neither side
    const sizes = tracks.map(px), count = sizes.length, gapOf = g[inline ? 'columnGap' : 'rowGap'], gap = /%$/.test(gapOf) ? (px(gapOf) / 100) * room : px(gapOf);
    const free = room - sizes.reduce((t, x) => t + x, 0) - gap * (count - 1), said = String(g[inline ? 'justifyContent' : 'alignContent']), word = said.replace(/^(un)?safe\s+/, ''), spread = Math.max(free, 0), kept = /^safe/.test(said) ? spread : free;
    const [lead, more] = { center: [kept / 2, 0], end: [kept, 0], 'flex-end': [kept, 0], [back ? 'left' : 'right']: [kept, 0], 'space-between': [0, count > 1 ? spread / (count - 1) : 0], 'space-around': [spread / count / 2, spread / count], 'space-evenly': [spread / (count + 1), spread / (count + 1)] }[word] || [0, 0];
    const starts = sizes.map((_, i) => lead + sizes.slice(0, i).reduce((t, x) => t + x + gap + more, 0));
    // (within the browser's own layout unit, 1/64 px: browser-fact:grid-list-holds-implicit-tracks)
    const on = (a, b) => Math.abs(a - b) <= 1 / 64 + 1e-3;
    const own = s[inline ? 'justifySelf' : 'alignSelf'], self = String(own === 'auto' ? g[inline ? 'justifyItems' : 'alignItems'] : own).replace(/^(un)?safe\s+/, '');
    const fits = (i, m) => { const a = on(starts[i], lo), z = on(starts[i + m - 1] + sizes[i + m - 1], hi); return n === null ? a && z : /^(normal|stretch|start|flex-start)$/.test(self) ? a : /^(flex-)?end$/.test(self) ? z : a && z; };
    const found = sizes.flatMap((_, i) => (n === null ? sizes.map((x, j) => j + 1) : [n]).filter((m) => i + m <= count && fits(i, m)).map((m) => ({ start: i + 1, span: m, landed: true })));
    return found.length === 1 ? found[0] : { unread: 'its box is at no one line\'s edge' };
  };
  const read = (k) => {
    const [a, z] = endsOf(s, k), from = whole(a), to = whole(z), n = spans(a) ?? spans(z) ?? (a === 'auto' || z === 'auto' ? 1 : null);
    if (from && to > from) return { start: from, span: to - from };
    if (from && !to && n && (z === 'auto' || spans(z))) return { start: from, span: n };
    if (to && !from && n < to && (a === 'auto' || spans(a))) return { start: to - n, span: n };
    return landed(k, !from && !to && [a, z].every((v) => v === 'auto' || spans(v)) ? n : null);
  };
  return { row: read('Row'), column: read('Column') };
}
