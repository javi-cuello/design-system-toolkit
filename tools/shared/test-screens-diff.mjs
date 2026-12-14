// screens-diff.mjs: a screen at a version against now, layers paired by place.
import assert from 'node:assert/strict';
import { diffScreens } from './screens-diff.mjs';

let n = 0;
const ok = (what, cond, why = '') => { assert.ok(cond, what + (why ? ': ' + why : '')); n++; };
const at = (x, y, w, h) => ({ x, y, width: w, height: h });
const icon = (name, dx, flip) => ({ id: 'i' + name, name, type: 'INSTANCE', absoluteBoundingBox: at(dx + 10, 10, 16, 16), componentProperties: flip ? { a: 2, b: 1 } : { b: 1, a: 2 } });
const screen = (dx, conf, names) => ({ id: 's', name: 'Done', type: 'FRAME', absoluteBoundingBox: at(dx, 0, 400, 300), children: [
  { id: 'c', name: 'confetti', type: 'INSTANCE', absoluteBoundingBox: at(dx + 10, 10, conf, conf) },
  { id: 'b1', name: 'Button', type: 'INSTANCE', absoluteBoundingBox: at(dx + 10, 200, 80, 32), children: [icon(names[0], dx, dx > 0)] },
  { id: 'b2', name: 'Button', type: 'INSTANCE', absoluteBoundingBox: at(dx + 100, 200, 80, 32), children: [icon(names[1], dx, dx > 0)] },
] });

const same = diffScreens(screen(0, 88, ['Icon', 'house']), screen(500, 88, ['Icon', 'house']));
ok('the same screen, moved, its props in another key order: no difference', same.differences === 0 && same.layers[0] === 6, JSON.stringify(same));
const grown = diffScreens(screen(0, 88, ['Icon', 'house']), screen(0, 320, ['Icon', 'house']));
ok('an instance that lost its size: one row, at its trail', grown.differences === 1 && grown.rows[0].field === 'absoluteBoundingBox' && /confetti/.test(grown.rows[0].at), JSON.stringify(grown));
const swapped = diffScreens(screen(0, 88, ['Icon', 'house']), screen(0, 88, ['house', 'Icon']));
ok('two siblings of one name paired by place: each renamed icon said', swapped.differences === 2 && swapped.rows.every((r) => r.field === 'layer'), JSON.stringify(swapped));
const b = screen(0, 88, ['Icon', 'house']); b.children.pop();
const gone = diffScreens(screen(0, 88, ['Icon', 'house']), b);
ok('a layer gone: said', gone.rows.some((r) => r.field === 'layer' && r.now === null), JSON.stringify(gone));
console.log(`pass — ${n} of ${n} assertions`);
