/* figma-fact:centre-follows-rounded-middle — a layer CENTER-constrained in a component keeps, in an instance of another
   size, its centre's distance from the frame's middle rounded to whole px (half up): its x or y is x0 + w0/2 +
   round(W/2) - round(W0/2) - w/2, each axis alike, never the exact half (379 to 80: -150, not -149.5), never a floor of
   the change (380 to 81: -149), never the new place rounded (133.5 stays half). Its own size changing (a hugging frame
   a hidden layer shrinks) keeps its centre unrounded (113 to 16 tall: 32.5). Built as one library's card holds its
   text: a 360 by 379 auto-layout main, padding 16, a hugging frame (40 by 112) placed absolutely at 160, 134, and
   cases about it: other places, sizes and resizes up and down by whole, half and odd amounts, a hidden layer, a frame
   with no auto layout, a rectangle, and a main or instance at a half-px canvas place (x, y are the parent's own, so
   the canvas place does not enter). Run by probe.mjs. */
export const CASES = [
  ['y134 379→80', { toH: 80 }], ['y134 379→81', { toH: 81 }], ['y133 379→80', { y: 133, toH: 80 }],
  ['y133.5 379→80', { y: 133.5, toH: 80 }], ['y136 379→80', { y: 136, toH: 80 }], ['h111 y134 379→80', { h2: 91, toH: 80 }],
  ['y134 379→80.5', { toH: 80.5 }], ['y134 379→80 hidden', { toH: 80, hide: true }],
  ['y134 379→380', { toH: 380 }], ['y134 379→382', { toH: 382 }], ['y134 379→378.4', { toH: 378.4 }], ['y134 379→379.6', { toH: 379.6 }],
  ['y134 380→81', { H0: 380, toH: 81 }], ['h113 y134 379→80 hidden', { h2: 93, toH: 80, hide: true }], ['h113 y134 379 hidden', { h2: 93, hide: true }],
  ['x160.5 w40 360→301', { x: 160.5, toW: 301 }], ['x160 w41 360→301', { bw: 41, toW: 301 }], ['x160 360→300.5', { toW: 300.5 }],
  ['x160 w40 360→361', { toW: 361 }],
  ['no layout y134 379→80', { layout: false, toH: 80 }], ['no layout x160 360→301', { layout: false, toW: 301 }],
  ['rect 40x112 y134 379→80', { rect: [40, 112], toH: 80 }], ['rect 40x112 y134 379→80.5', { rect: [40, 112], toH: 80.5 }],
  ['main at 0.5 y134 379→80', { at: 0.5, toH: 80 }], ['instance at 0.5 y134 379→80', { iat: 0.5, toH: 80 }],
  ['both at 0.5 x160 360→301', { at: 0.5, iat: 0.5, toW: 301 }],
];

export const code = `
const CASES = ${JSON.stringify(CASES)};
const r2 = (v) => Math.round(v * 1000) / 1000;
const make = (name, o) => {
  const main = figma.createComponent(); main.name = name; page.appendChild(main);
  if (o.layout !== false) {
    main.layoutMode = 'VERTICAL'; main.paddingLeft = main.paddingRight = main.paddingTop = main.paddingBottom = 16;
    main.primaryAxisAlignItems = 'CENTER'; main.counterAxisAlignItems = 'CENTER';
    main.primaryAxisSizingMode = 'FIXED'; main.counterAxisSizingMode = 'FIXED';
  }
  main.resize(o.W0 ?? 360, o.H0 ?? 379);
  if (o.at != null) { main.x = o.at; main.y = o.at; }
  let t;
  if (o.rect) { t = figma.createRectangle(); t.name = 'text'; main.appendChild(t); t.resize(o.rect[0], o.rect[1]); }
  else {
    t = figma.createFrame(); t.name = 'text'; main.appendChild(t); t.layoutMode = 'VERTICAL'; t.itemSpacing = 4;
    t.primaryAxisSizingMode = 'AUTO'; t.counterAxisSizingMode = 'AUTO'; t.fills = [];
    const a = figma.createRectangle(); a.name = 'a'; t.appendChild(a); a.resize(29, 16);
    const b = figma.createRectangle(); b.name = 'b'; t.appendChild(b); b.resize(o.bw ?? 40, o.h2 ?? 92);
  }
  if (o.layout !== false) t.layoutPositioning = 'ABSOLUTE';
  t.constraints = { horizontal: 'CENTER', vertical: 'CENTER' }; t.x = o.x ?? 160; t.y = o.y ?? 134;
  return main;
};
const read = (n) => { const t = n.findOne((x) => x.name === 'text'); return { x: r2(t.x), y: r2(t.y), w: r2(t.width), h: r2(t.height), W: r2(n.width), H: r2(n.height) }; };
const out = {};
for (const [name, o] of CASES) {
  const m = make(name, o); const i = m.createInstance(); page.appendChild(i);
  if (o.iat != null) { i.x = 1000 + o.iat; i.y = 1000 + o.iat; }
  if (o.hide) i.findOne((x) => x.name === 'b').visible = false;
  i.resize(o.toW ?? (o.W0 ?? 360), o.toH ?? (o.H0 ?? 379));
  out[name] = { main: read(m), inst: read(i) };
}
return out;`;

const r2 = (v) => Math.round(v * 1000) / 1000;
/* Where the rule puts the layer in the instance, from the main and the instance's own size. */
export const expected = (m, i) => ({ x: r2(m.x + m.w / 2 + Math.round(i.W / 2) - Math.round(m.W / 2) - i.w / 2), y: r2(m.y + m.h / 2 + Math.round(i.H / 2) - Math.round(m.H / 2) - i.h / 2) });

export function holds(s) {
  if (s.error) return { holds: false, said: s.error };
  const missing = CASES.map(([k]) => k).filter((k) => !s[k]);
  if (missing.length) return { holds: false, said: `no reading for ${missing.join(', ')}` };
  const off = CASES.filter(([k]) => { const e = expected(s[k].main, s[k].inst); return Math.abs(e.x - s[k].inst.x) > 0.01 || Math.abs(e.y - s[k].inst.y) > 0.01; }).map(([k]) => k);
  const said = CASES.map(([k]) => { const { main: m, inst: i } = s[k]; return `${k}: main ${m.x},${m.y} ${m.w}x${m.h} in ${m.W}x${m.H} → ${i.x},${i.y} ${i.w}x${i.h} in ${i.W}x${i.H}`; }).join('; ');
  return { holds: !off.length, said: `${off.length ? `off the rule: ${off.join(', ')}; ` : ''}${said}` };
}
