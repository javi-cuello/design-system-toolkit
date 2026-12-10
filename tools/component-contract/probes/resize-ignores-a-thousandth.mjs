/* figma-fact:resize-ignores-a-thousandth — whether resize() sets a layer's size when it is off by less than a thousandth of
   a pixel, and whether a size taken a unit off first then reaches it. Run by probe.mjs. */
export const code = `
const f = figma.createFrame(); page.appendChild(f); f.resize(100, 100);
const r = figma.createRectangle(); f.appendChild(r); r.resize(50, 24.000999);
const out = { start: r.height };
r.resize(50, 24); out.direct = r.height;
r.resize(50, 25); r.resize(50, 24); out.viaUnit = r.height;
r.resize(50, 24.0005); out.half = r.height;
return out;`;

export function holds(s) {
  const ok = Math.abs(s.start - 24.000999) < 1e-4 && Math.abs(s.direct - 24.000999) < 1e-4 && s.viaUnit === 24 && s.half === 24;
  return { holds: ok, said: `a layer 24.000999 high resized to 24 reads ${s.direct}; taken to 25 first, then 24, it reads ${s.viaUnit}; a further resize to 24.0005 reads ${s.half} (ignored too)` };
}
