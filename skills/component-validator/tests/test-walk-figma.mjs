#!/usr/bin/env node
// node tests/test-walk-figma.mjs — the skill's live reader, run as figma_execute
// runs it (a function body). The engine it feeds is tools/component-validator/validate.mjs,
// tested beside it (tools/component-validator/test-validate.mjs).
import assert from 'node:assert/strict';
import fs from 'node:fs';

let n = 0;
const ok = (name, cond) => { n++; assert.ok(cond, name); console.log('ok', name); };

{
  // The live reader, run as figma_execute runs it (a function body), against a fake page of two sets.
  const src = fs.readFileSync(new URL('../scripts/walk-figma.js', import.meta.url), 'utf8');
  const node = (type, name, extra = {}) => ({ type, name, width: 10, height: 10, visible: true, ...extra });
  const set = (id, name) => {
    const s = node('COMPONENT_SET', name, { id, componentPropertyDefinitions: {} });
    const v = node('COMPONENT', 'State=Rest', { parent: s, children: [node('TEXT', 'Hint', { visible: false, characters: 'x', lineHeight: { unit: 'AUTO' }, letterSpacing: { unit: 'PIXELS', value: 0 }, fontSize: 12 }), node('VECTOR', 'Icon'), node('RECTANGLE', 'Ring', { constraints: { horizontal: 'STRETCH', vertical: 'STRETCH' }, effects: [{ type: 'DROP_SHADOW', visible: true, spread: 0, boundVariables: { spread: { type: 'VARIABLE_ALIAS', id: 'v' } } }] }), node('RECTANGLE', 'Pinned', { constraints: { horizontal: 'MIN', vertical: 'MIN' } })] });
    for (const c of v.children) c.parent = v;
    s.children = [v];
    return s;
  };
  const sets = [set('1:1', 'Chip'), set('2:2', 'Tag')];
  const figma = { mixed: Symbol('mixed'), currentPage: { findAll: (f) => sets.filter(f) }, getNodeByIdAsync: async (id) => sets.find((s) => s.id === id) || null, getStyleByIdAsync: async () => null };
  const run = (prefix) => new Function('figma', `${prefix}\n${src}`)(figma);
  const all = (await run('')).components;
  ok('walk-figma · no SCOPE walks every set on the page', all.map((c) => c.name).join() === 'Chip,Tag');
  ok('walk-figma · a prepended SCOPE walks those sets alone', (await run('const SCOPE = ["2:2"];')).components.map((c) => c.name).join() === 'Tag');
  const [hint, icon, ring] = all[0].variants[0].children;
  ok('walk-figma · a hidden leaf layer is recorded hidden, a shown one is not', hint.hidden === true && icon.hidden === undefined);
  const pinned = all[0].variants[0].children[3];
  ok('walk-figma · a placed layer\'s constraints are recorded as the snapshot\'s walk records them, none at the default', ring.constraints === 'STRETCH/STRETCH' && pinned.constraints === undefined);
  ok('walk-figma · a bound spread whose stored value a colour re-bind zeroed is still a spread', JSON.stringify(ring.effects) === '["DROP_SHADOW:spread"]');

  // facts Figma does not give are gaps, each at its layer by name with the node's id beside it, with nothing written in their place (toolkit-standard §D 15)
  const top = sets[0].children[0];
  Object.assign(top.children[0], { id: '1:3', textStyleId: 'S:gone' });
  Object.assign(top.children[1], { id: '1:4', type: 'INSTANCE', children: [], getMainComponentAsync: async () => null });
  const lost = await run('const SCOPE = ["1:1", "9:9"];');
  const [text, inst] = lost.components[0].variants[0].children;
  ok('walk-figma · a style, a main component and a SCOPE id that resolve to nothing are gaps, nothing written for them', JSON.stringify(lost.unstated.gaps.map((g) => [g.id, g.kind])) === '[["9:9","component"],["1:3","textStyle"],["1:4","instanceOf"]]' && JSON.stringify(lost.unstated.assisted) === '{}' && !('textStyle' in text) && !('instanceOf' in inst) && lost.components.length === 1);

  // WF6: a gap says its component, variant and layer by name, as the stored audit does; an id with no node is all there is to say
  ok('walk-figma · each gap says its component, variant and layer by name', JSON.stringify(lost.unstated.gaps.map((g) => g.at)) === '["9:9","Chip | State=Rest | /Hint","Chip | State=Rest | /Icon"]', JSON.stringify(lost.unstated.gaps));
  top.children.push(node('FRAME', 'Row', { id: '1:6', parent: top, children: [node('TEXT', 'Hint', { id: '1:7', textStyleId: 'S:gone', characters: 'x', lineHeight: { unit: 'AUTO' }, letterSpacing: { unit: 'PIXELS', value: 0 }, fontSize: 12 }), node('TEXT', 'Hint', { id: '1:8', textStyleId: 'S:gone', characters: 'x', lineHeight: { unit: 'AUTO' }, letterSpacing: { unit: 'PIXELS', value: 0 }, fontSize: 12 })] }));
  ok('walk-figma · a nested layer says its whole path, and the second of one name is numbered', (await run('const SCOPE = ["1:1"];')).unstated.gaps.filter((g) => /Row/.test(g.at)).map((g) => g.at).join() === 'Chip | State=Rest | /Row/Hint,Chip | State=Rest | /Row/Hint[2]');
  top.children.pop();

  // WF3: a value Figma gives as mixed is read from each side, corner or part of the text, never a gap where Figma can say it
  const m = figma.mixed;
  const solid = [{ type: 'SOLID', boundVariables: { color: {} } }], raw = [{ type: 'SOLID' }], all12 = { AUTO: { unit: 'AUTO' }, PX: { unit: 'PIXELS', value: 0 }, PC: { unit: 'PERCENT', value: -2 }, LH: { unit: 'PERCENT', value: 120 } };
  // (as Figma answers: one segment per run of the fields asked, each with those fields alone)
  const parts = [{ characters: '12 ', start: 0, end: 3, textStyleId: 'S:body', fills: solid, lineHeight: all12.LH, letterSpacing: all12.PC, fontSize: 14 }, { characters: 'of 340', start: 3, end: 9, textStyleId: '', fills: raw, lineHeight: all12.AUTO, letterSpacing: all12.PX, fontSize: 11 }];
  figma.getStyleByIdAsync = async (id) => (id === 'S:body' ? { name: 'Body' } : null);
  Object.assign(top.children[0], { characters: '12 of 340', textStyleId: m, fills: m, lineHeight: m, letterSpacing: m, fontSize: m, getStyledTextSegments: (keys) => parts.map((p) => Object.fromEntries(['start', 'end', 'characters', ...keys].map((k) => [k, p[k]]))) });
  Object.assign(top.children[1], { type: 'VECTOR', strokes: [{ type: 'SOLID' }], strokeWeight: 1, cornerRadius: m, vectorNetwork: { vertices: [{ cornerRadius: 2 }, {}, { cornerRadius: 4 }] } });
  Object.assign(top.children[2], { id: '1:5', strokes: [{ type: 'SOLID' }], strokeWeight: m, strokeTopWeight: 1, strokeRightWeight: 0, strokeBottomWeight: 2, strokeLeftWeight: 0, cornerRadius: m, topLeftRadius: 8, topRightRadius: 8, bottomRightRadius: 0, bottomLeftRadius: 4 });
  const mixed = await run('const SCOPE = ["1:1"];');
  const [mt, mv, mr] = mixed.components[0].variants[0].children;
  ok('walk-figma · a text in parts is read part by part, no gap: each part its fill, style, line height, letter spacing and size', mixed.unstated.gaps.length === 0 && JSON.stringify([mt.fillRanges, mt.styledTextSegments]) === JSON.stringify([
    [{ start: 0, end: 3, fills: ['VAR'] }, { start: 3, end: 9, fills: ['SOLID'] }],
    [{ start: 0, end: 3, textStyle: 'Body', lineHeight: '120%', letterSpacing: 'PERCENT', letterSpacingValue: -2, fontSize: 14 }, { start: 3, end: 9, textStyle: 'literal', lineHeight: 'auto', letterSpacing: 'PIXELS', letterSpacingValue: 0, fontSize: 11 }]]));
  Object.assign(top.children[0], { textStyleId: 'S:body', fills: raw, lineHeight: { unit: 'PIXELS', value: 18 }, letterSpacing: all12.PC });
  const sized = (await run('const SCOPE = ["1:1"];')).components[0].variants[0].children[0];
  ok('walk-figma · a part says only what differs, so its style is the text\'s own and never "literal"', JSON.stringify([sized.textStyle, sized.styledTextSegments]) === '["Body",[{"start":0,"end":3,"fontSize":14},{"start":3,"end":9,"fontSize":11}]]' && !('fillRanges' in sized));
  ok('walk-figma · a line height keeps its value with its unit', sized.lineHeight === '18px');
  // a style both parts name that resolves to nothing is one gap; a network Figma will not give is one, and the walk goes on
  Object.assign(top.children[0], { textStyleId: m, fontSize: 12, getStyledTextSegments: () => parts.map((p) => ({ ...p, textStyleId: 'S:gone' })) });
  Object.defineProperty(top.children[1], 'vectorNetwork', { configurable: true, get() { throw new Error('in get_vectorNetwork'); } });
  const unread = (await run('const SCOPE = ["1:1"];')).unstated.gaps;
  ok('walk-figma · one missing style in two parts is one gap, and a vector network that throws is a radius gap', JSON.stringify(unread.map((g) => g.kind)) === '["textStyle","radius"]');
  ok('walk-figma · a vector whose corners differ gives each vertex its radius', JSON.stringify(mv.radius) === '[2,0,4]');
  ok('walk-figma · a stroke weight or corner radius that differs per side or corner is read from each, no gap', JSON.stringify([mr.strokeSides, mr.radius]) === '[[1,0,2,0],[8,8,0,4]]' && !('strokeWeight' in mr));

  // WF4: a broken instance does not end the walk; any other error does
  const broken = (message) => Object.assign(top.children[1], { type: 'INSTANCE', strokes: [], cornerRadius: 0, getMainComponentAsync: async () => { throw new Error(message); } });
  broken('The node with id "7:9" does not exist');
  const cut = await run('const SCOPE = ["1:1"];').catch(() => null);
  ok('walk-figma · an instance whose main does not exist is a gap, and the walk goes on', !!cut && cut.unstated.gaps.some((g) => g.id === '1:4' && g.kind === 'instanceOf') && cut.components[0].variants[0].children.length === 4);
  sets[0].componentPropertyDefinitions = { 'Icon#1:1': { type: 'BOOLEAN' }, 'Icon#1:2': { type: 'INSTANCE_SWAP' }, 'Label#1:3': { type: 'TEXT' } };
  const twice = await run('const SCOPE = ["1:1"];');
  ok('walk-figma · two properties of one name are a gap at the component, neither standing for both', JSON.stringify([twice.components[0].props, twice.unstated.gaps.filter((g) => g.kind === 'property').map((g) => [g.at, g.id])]) === '[{"Label":"TEXT"},[["Chip","1:1"]]]');
  broken('network down');
  await assert.rejects(run('const SCOPE = ["1:1"];'), /network down/);
  ok('walk-figma · any other error still rejects', true);
}

console.log(`${n}/${n} passed`);
