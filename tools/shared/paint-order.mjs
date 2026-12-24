/* tools/shared/paint-order.mjs: which of two elements of a page the browser paints on top, whatever stands between them.
   Two halves: `stackingChain` runs in the page and records what decides it, and `paintsOver` compares two such records.
   https://www.w3.org/TR/CSS22/zindex.html Appendix E; https://www.w3.org/TR/css-position-4/#top-layer;
   https://www.w3.org/TR/css-flexbox-1/#painting and https://www.w3.org/TR/css-grid-1/#z-order (`order` moves what an item
   paints over; one placed absolutely counts as order 0).
   Tested by tools/parity/test-probe.mjs against the pixels Chrome draws, and tools/parity/test-adapt-facts.mjs. */

import { drawnParent, drawnKids, laidSource } from './page-place.mjs';

/* An element's boxes from the page's root to itself, one entry each, a box of display: contents left out:
     at      its place among its parent box's children, in document order
     order   its CSS order, where it is a flex or grid item in the flow
     top     it stands in the browser's top layer (a modal dialog, an open popover, an element shown full screen)
     context it makes a stacking context, at `z` (`isolates` in a part of an svg, which is moved by none)
     lifted  it paints with the positioned
     level   among the rest: 0 a block, 1 a float, 2 what paints as inline content, a flex or grid item included
     line    it is a plain inline box: its own paint stands at its level, and what it holds stands at its own (Appendix E,
             steps 4, 5 and 7), where a float or an atomic box paints all it holds with itself
   Null where it cannot be known: a pseudo-element other than ::before and ::after, a box of a display not named here, a
   child its parent draws nowhere, or what a foreignObject holds. `lifts` is rules.mjs liftsAlone. */
export const stackingChainSource = () => `(() => { ${laidSource()} return ${stackingChain}; })()`;
function stackingChain(el, pseudo, lifts, style) {
  if (pseudo && !/^::(before|after)$/.test(pseudo)) return null;
  const line = [];
  for (let n = el; n; n = drawnParent(n)) line.unshift(n);
  // what the animations current or in effect move (those getAnimations lists: web-animations-1 §dom-animatable-getanimations)
  const movedOf = (n, fake) => (n.getAnimations ? n.getAnimations({ subtree: !!fake }) : []).filter((a) => a.effect && a.effect.target === n && a.effect.pseudoElement === fake)
    .flatMap((a) => a.effect.getKeyframes().flatMap(Object.keys)).map((k) => k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`));
  const inSvg = (n) => !!n.ownerSVGElement;
  if (line.slice(0, -1).some((n) => n.localName === 'foreignObject')) return null;
  const chain = [];
  let holder = null, at = [], known = true;
  const push = (n, s, place, moved) => {
    at.push(place);
    if (place < 0 && n) known = false;
    if (s.display === 'contents') return;
    const own = (p) => (p === 'position' ? '' : s.getPropertyValue(p));
    // (a part of an svg paints in document order: no property here moves it)
    if (n && inSvg(n)) { chain.push({ at, level: 0, ...(lifts(own, { moved }) && { isolates: true }) }); at = []; return; }
    // (the displays Appendix E and flex and grid layout place: https://www.w3.org/TR/css-display-3/#the-display-properties)
    if (!/^(block|flow-root|list-item|inline|(inline-)?(block|flex|grid|table)|-webkit-(inline-)?box|table-(row|cell|caption|(row|header|footer)-group))$/.test(s.display)) known = false;
    const out = /^(absolute|fixed)$/.test(s.position), item = !!holder && /flex|grid|box$/.test(holder.display), root = chain.length === 0;
    // (a picture or a control in a line is atomic, and has a client box where it draws at all; a plain inline has none: CSSOM View §dom-element-clientwidth)
    const inline = s.display === 'inline' && !(n && (n.clientWidth || n.clientHeight));
    const z = s.zIndex !== 'auto' && (item || s.position !== 'static') ? +s.zIndex : null;
    const context = root || z !== null || /^(fixed|sticky)$/.test(s.position) || lifts(own, { inline, moved });
    const top = !!n && [':modal', ':popover-open', ':fullscreen'].some((q) => CSS.supports(`selector(${q})`) && n.matches(q));
    chain.push({ at, ...(item && !out && +s.order && { order: +s.order }), ...(top && { top }), ...((context || top) && { context: true, z: z ?? 0 }), ...((context || top || s.position !== 'static') && { lifted: true }),
      level: item || /inline/.test(s.display) ? 2 : s.cssFloat !== 'none' ? 1 : 0, ...(inline && { line: true }) });
    holder = s;
    at = [];
  };
  line.forEach((n, i) => push(n, style(n), i ? drawnKids(line[i - 1]).indexOf(n) : 0, movedOf(n, null)));
  if (pseudo) push(null, style(el, pseudo), pseudo === '::before' ? -1 : drawnKids(el).length, movedOf(el, pseudo));
  return at.length || !known ? null : chain;
}

/* Whether chain `a` paints over chain `b`: true, false, or `{ unread }` with the reason. Of their own boxes, not of the
   words they hold. */
export function paintsOver(a, b) {
  if (!a || !b) return { unread: 'what stacks one of them is not recorded' };
  const lex = (p, q) => { for (let i = 0; i < Math.max(p.length, q.length); i++) if (p[i] !== q[i]) return (p[i] ?? -Infinity) - (q[i] ?? -Infinity); return 0; };
  // how many boxes the two share, from the root
  let shared = 0;
  while (shared < a.length && shared < b.length && lex(a[shared].at, b[shared].at) === 0) shared++;
  if (shared === a.length && shared === b.length) return { unread: 'they are one element' };
  // the later of two boxes, one in each chain, as the page lays them out: a box before what it holds
  const later = (i, j) => (i < shared || j < shared ? i - j : (a[shared].order || 0) - (b[shared].order || 0) || lex(a[shared].at, b[shared].at));
  const topOf = (c) => c.findLastIndex((x) => x.top), s = topOf(a), t = topOf(b);
  if (s !== t || s >= shared) {
    if (s < 0 || t < 0) return t < 0;
    return { unread: 'both stand in the top layer, which paints them in the order they were opened' };
  }
  // the last stacking context they share, then what each paints as inside it: the next context, else the last positioned box
  const base = a.findLastIndex((x, i) => i < shared && x.context);
  const holds = (c) => base === c.length - 1 && !c[base].line; // (an inline's own paint stands with the content of its lines)
  if (holds(a) || holds(b)) return holds(b);
  const unit = (c) => { const next = c.findIndex((x, i) => i > base && x.context); return next >= 0 ? next : c.findLastIndex((x, i) => i > base && x.lifted); };
  const u = unit(a), v = unit(b), z = (c, i) => (i < 0 ? 0 : c[i].z || 0);
  if (z(a, u) !== z(b, v)) return z(a, u) > z(b, v);
  if (u < 0 !== v < 0) return u >= 0;
  if (u >= 0 && !(u === v && u < shared)) return later(u, v) > 0;
  // neither leaves the box they share: by the level of the first box each has to itself that paints what it holds with it
  const level = (c) => { const own = c.slice(Math.min(shared, c.length - 1)); return (own.find((x, i) => x.level && (!x.line || i === own.length - 1)) || { level: 0 }).level; };
  if (shared === a.length && !a[shared - 1].line) return false;
  if (shared === b.length && !b[shared - 1].line) return true;
  // (an inline a block stands in is broken round it: its own paint is partly under, partly over what the block's lines hold)
  if ((shared === a.length || shared === b.length) && level(a) === level(b) && (a[shared] || b[shared]).level === 0) return { unread: 'one is a line broken round a block that holds the other, and draws before it and after' };
  return level(a) !== level(b) ? level(a) > level(b) : shared === a.length ? false : shared === b.length || later(shared, shared) > 0;
}
