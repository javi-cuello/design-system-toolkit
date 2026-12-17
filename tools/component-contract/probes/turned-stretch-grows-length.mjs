/* figma-fact:turned-stretch-grows-length — a layer turned a quarter and placed by constraints is stretched on its
   parent's axes: when an instance of its component is made taller, a layer turned 90 or -90 and stretched top to bottom
   grows its own width (its length, standing on screen) by the change and keeps its own height (its thickness); one
   turned 90 lying across (4 by 100, 100 wide on screen), stretched left to right, grows its own height when made wider.
   Built as a vertical slider holds its row of stops: a 44 by 354 component, no auto layout, a rectangle 354 by 4 turned
   90, CENTER across and STRETCH top to bottom, one turned -90 alike, and a 180 by 44 component holding the one lying
   across. Run by probe.mjs. */
export const code = `
const read = (n) => Object.fromEntries(n.children.map((c) => [c.name, { w: Math.round(c.width * 100) / 100, h: Math.round(c.height * 100) / 100, r: Math.round(c.rotation * 100) / 100, x: Math.round(c.x * 100) / 100, y: Math.round(c.y * 100) / 100 }]));
const tall = figma.createComponent(); tall.name = 'Rail'; page.appendChild(tall); tall.resize(44, 354);
const turn = (into, name, w, h, rot, cons) => { const r = figma.createRectangle(); r.name = name; into.appendChild(r); r.resize(w, h); r.rotation = rot; r.constraints = cons; return r; };
const a = turn(tall, 'turned 90', 354, 4, 90, { horizontal: 'CENTER', vertical: 'STRETCH' }); a.x = 20; a.y = 354;
const b = turn(tall, 'turned -90', 354, 4, -90, { horizontal: 'CENTER', vertical: 'STRETCH' }); b.x = 24; b.y = 0;
const wide = figma.createComponent(); wide.name = 'Bar'; page.appendChild(wide); wide.resize(180, 44);
const c = turn(wide, 'turned 90 across', 4, 100, 90, { horizontal: 'STRETCH', vertical: 'CENTER' }); c.x = 40; c.y = 24;
const tallI = tall.createInstance(); page.appendChild(tallI); tallI.resize(44, 454);
const wideI = wide.createInstance(); page.appendChild(wideI); wideI.resize(260, 44);
return { main: read(tall), taller: read(tallI), wideMain: read(wide), wider: read(wideI) };`;

/* Each turned layer's length (its own width up and down, its own height across) grows by the parent's change on the
   axis it stretches, its thickness and turn kept. */
export function holds(s) {
  const grew = (m, r, d, k) => m && r && Math.abs(r[k] - (m[k] + d)) < 0.02 && Math.abs(r[k === 'w' ? 'h' : 'w'] - m[k === 'w' ? 'h' : 'w']) < 0.02 && r.r === m.r;
  const ok = grew(s.main['turned 90'], s.taller['turned 90'], 100, 'w') && grew(s.main['turned -90'], s.taller['turned -90'], 100, 'w') && grew(s.wideMain['turned 90 across'], s.wider['turned 90 across'], 80, 'h');
  return { holds: !!ok, said: `made 100 taller: turned 90 ${JSON.stringify(s.main['turned 90'])} -> ${JSON.stringify(s.taller['turned 90'])}; turned -90 ${JSON.stringify(s.main['turned -90'])} -> ${JSON.stringify(s.taller['turned -90'])}; made 80 wider: ${JSON.stringify(s.wideMain['turned 90 across'])} -> ${JSON.stringify(s.wider['turned 90 across'])}` };
}
