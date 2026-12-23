/* figma-fact:transform-group-follows-its-children — a transform group has no constraints of its own: in a fixed frame made
   another size each layer in it moves by its own, as in a group (figma-fact:group-follows-its-children), and a linear repeat
   then adds its offset in px, unscaled, to the box they make. An instance of another size and the frame itself resized
   alike. Run by probe.mjs. */
import { expected } from './group-follows-its-children.mjs';

export const code = `
const main = figma.createComponent(); main.name = 'Transform groups'; page.appendChild(main); main.resize(100, 100);
const rect = (name, x, y, w) => { const r = figma.createRectangle(); main.appendChild(r); r.name = name; r.resize(10, 10); r.x = x; r.y = y; r.constraints = { horizontal: w, vertical: w }; return r; };
const two = (w, w2 = w) => [rect('a', 20, 20, w), rect('b', 50, 40, w2)];
const group = (name, kids, modifiers) => { const g = figma.transformGroup(kids, main, main.children.length - kids.length, modifiers); g.name = name; };
for (const w of ['MIN', 'CENTER', 'MAX', 'SCALE', 'STRETCH']) group('all ' + w, two(w), []);
group('SCALE and MIN', two('SCALE', 'MIN'), []);
for (const w of ['MIN', 'MAX', 'SCALE']) group('repeat, all ' + w, two(w), [{ type: 'REPEAT', repeatType: 'LINEAR', count: 2, unitType: 'PIXELS', offset: 15, axis: 'HORIZONTAL' }]);
const r3 = (v) => Math.round(v * 1000) / 1000;
const one = (n) => ({ name: n.name, type: n.type, box: [n.x, n.y, n.width, n.height].map(r3), constraints: 'constraints' in n && n.constraints ? n.constraints.horizontal + '/' + n.constraints.vertical : null, ...('children' in n && { in: n.children.map(one) }) });
const read = (f) => ({ size: [f.width, f.height], groups: f.children.map(one) });
const before = read(main);
const inst = main.createInstance(); page.appendChild(inst); inst.resize(160, 200);
const instance = read(inst);
main.resize(160, 200);
return { main: before, instance, frame: read(main) };`;

export function holds(s) {
  if (s.error) return { holds: false, said: s.error };
  const off = [], said = [];
  s.main.groups.forEach((g, j) => {
    if (g.type !== 'TRANSFORM_GROUP' || g.constraints) off.push(`${g.name}: ${g.type} states ${g.constraints}`);
    for (const side of ['main', 'instance', 'frame']) {
      const [x, y, w, h] = expected({ in: g.in }, s.main.size, s[side].size), at = [x, y, w + (g.name.startsWith('repeat') ? 15 : 0), h];
      if (!s[side].groups[j].box.every((v, i) => Math.abs(v - at[i]) < 0.02)) off.push(`${side}: ${g.name} ${s[side].groups[j].box} not ${at}`);
    }
    said.push(`${g.name} ${g.box.join(',')} → ${s.instance.groups[j].box.join(',')}`);
  });
  return { holds: !off.length && s.main.groups.length === 9, said: `${off.length ? `off the rule: ${off.join('; ')}; ` : ''}no transform group states constraints; ${s.main.size.join('x')} → ${s.instance.size.join('x')}, the frame resized alike: ${said.join('; ')}` };
}
