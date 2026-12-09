/* figma-fact:line-stroke-room-not-drawable — a centre-stroked LINE takes no room in a hugging auto layout frame that
   includes strokes in layout, nor an outside stroke, when drawn through the plugin API: new frames take Figma's new
   auto layout version, where only inside strokes count (help.figma.com/hc/articles/42031586813719). Run by probe.mjs. */
export const code = `
const frame = () => { const f = figma.createFrame(); page.appendChild(f); f.layoutMode = 'VERTICAL'; f.primaryAxisSizingMode = 'AUTO'; f.counterAxisSizingMode = 'AUTO'; f.strokesIncludedInLayout = true; f.fills = []; return f; };
const stroke = (n, align, w) => { n.strokes = [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }]; n.strokeWeight = w; n.strokeAlign = align; };
const out = {};
let f = frame(); const l = figma.createLine(); l.resize(100, 0); stroke(l, 'CENTER', 1); f.appendChild(l); out.centreLine = [f.width, f.height, f.strokesIncludedInLayout];
f = frame(); let r = figma.createRectangle(); r.resize(20, 20); stroke(r, 'OUTSIDE', 4); f.appendChild(r); out.outsideRect = [f.width, f.height];
f = frame(); r = figma.createRectangle(); r.resize(20, 20); stroke(r, 'INSIDE', 4); f.appendChild(r); out.insideRect = [f.width, f.height];
return out;`;

export function holds(s) {
  const ok = s.centreLine[1] === 0 && s.centreLine[2] === true && s.outsideRect[0] === 20 && s.outsideRect[1] === 20;
  return { holds: ok, said: `strokes in layout on, a 1 px centre-stroked line: the frame ${s.centreLine[0]} by ${s.centreLine[1]}; a 20 by 20 rectangle with a 4 px outside stroke: ${s.outsideRect.join(' by ')} (inside: ${s.insideRect.join(' by ')})` };
}
