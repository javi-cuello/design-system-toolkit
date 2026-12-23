/* figma-fact:group-follows-its-children — a group has no constraints of its own: in a fixed frame made another size each
   layer in it moves by its own constraints, measured from the frame that holds the group, and the group's box is the
   union of its layers' boxes after. So layers of one word move the group by that word, and layers of two leave it a box
   no one word says. A boolean operation, whose Plugin API type has none either, alike, and a group in a group; an instance of another size and the frame itself resized alike. Run by
   probe.mjs. */
export const code = `
const main = figma.createComponent(); main.name = 'Groups'; page.appendChild(main); main.resize(100, 100);
const rect = (name, x, y, h, v) => { const r = figma.createRectangle(); main.appendChild(r); r.name = name; r.resize(10, 10); r.x = x; r.y = y; r.constraints = { horizontal: h, vertical: v }; return r; };
const group = (name, kids) => { const g = figma.group(kids, main); g.name = name; return g; };
const two = (h, v, h2 = h, v2 = v) => [rect('a', 20, 20, h, v), rect('b', 50, 40, h2, v2)];
for (const w of ['MIN', 'CENTER', 'MAX', 'SCALE', 'STRETCH']) group('all ' + w, two(w, w));
group('SCALE and MIN', two('SCALE', 'SCALE', 'MIN', 'MIN'));
group('MIN and MAX', two('MIN', 'MIN', 'MAX', 'MAX'));
group('CENTER and MAX', two('CENTER', 'CENTER', 'MAX', 'MAX'));
group('SCALE across, MIN and MAX down', two('SCALE', 'MIN', 'SCALE', 'MAX'));
group('nested, all SCALE', [group('inner', two('SCALE', 'SCALE')), rect('c', 70, 70, 'SCALE', 'SCALE')]);
group('nested, MAX in MIN', [group('inner', two('MAX', 'MAX')), rect('c', 70, 70, 'MIN', 'MIN')]);
const union = (name, kids) => { const b = figma.union(kids, main); b.name = name; return b; };
union('boolean, all SCALE', two('SCALE', 'SCALE'));
union('boolean, all MAX', two('MAX', 'MAX'));
union('boolean, SCALE and MIN', two('SCALE', 'SCALE', 'MIN', 'MIN'));
const r3 = (v) => Math.round(v * 1000) / 1000;
const one = (n) => ({ name: n.name, box: [n.x, n.y, n.width, n.height].map(r3), constraints: 'constraints' in n && n.constraints ? n.constraints.horizontal + '/' + n.constraints.vertical : null, ...('children' in n && { in: n.children.map(one) }) });
const read = (f) => ({ size: [f.width, f.height], groups: f.children.map(one) });
const before = read(main);
const inst = main.createInstance(); page.appendChild(inst); inst.resize(160, 200);
const instance = read(inst);
main.resize(160, 200);
return { main: before, instance, frame: read(main) };`;

const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 0.02);
/* One layer's near edge and size on an axis, by its constraint, in a frame grown from `was` to `now`. */
const moved = (c, at, size, was, now) => ({ MIN: [at, size], MAX: [at + now - was, size], CENTER: [at + Math.round(now / 2) - Math.round(was / 2), size], STRETCH: [at, size + now - was], SCALE: [at * now / was, size * now / was] }[c]);
/* Where the rule puts a layer: its own constraints, or a group's layers' union. */
export function expected(n, was, now) {
  if (!n.in) { const [h, v] = n.constraints.split('/'), [x, w] = moved(h, n.box[0], n.box[2], was[0], now[0]), [y, t] = moved(v, n.box[1], n.box[3], was[1], now[1]); return [x, y, w, t]; }
  const b = n.in.map((k) => expected(k, was, now)), x = Math.min(...b.map((k) => k[0])), y = Math.min(...b.map((k) => k[1]));
  return [x, y, Math.max(...b.map((k) => k[0] + k[2])) - x, Math.max(...b.map((k) => k[1] + k[3])) - y];
}

export function holds(s) {
  if (s.error) return { holds: false, said: s.error };
  const off = [], said = [];
  const check = (m, i, was, now, where) => {
    if (!i || !near(i.box, expected(m, was, now))) off.push(where);
    if (m.in && m.constraints) off.push(`${where} states ${m.constraints}`);
    (m.in || []).forEach((k, j) => check(k, i && i.in && i.in[j], was, now, `${where} > ${k.name}`));
  };
  for (const side of ['instance', 'frame']) s.main.groups.forEach((g, j) => check(g, s[side].groups[j], s.main.size, s[side].size, `${side}: ${g.name}`));
  s.main.groups.forEach((g, j) => said.push(`${g.name} ${g.box.join(',')} → ${s.instance.groups[j].box.join(',')}`));
  return { holds: !off.length && s.main.groups.length === 14, said: `${off.length ? `off the rule: ${off.join('; ')}; ` : ''}no group states constraints; ${s.main.size.join('x')} → ${s.instance.size.join('x')}, the frame resized alike: ${said.join('; ')}` };
}
