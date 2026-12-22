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

  // facts Figma does not give are gaps, each at its node, with nothing written in their place (toolkit-standard §D 15)
  const top = sets[0].children[0];
  Object.assign(top.children[0], { id: '1:3', textStyleId: 'S:gone', fills: figma.mixed });
  Object.assign(top.children[1], { id: '1:4', type: 'INSTANCE', children: [], getMainComponentAsync: async () => null });
  const lost = await run('const SCOPE = ["1:1", "9:9"];');
  const [text, inst] = lost.components[0].variants[0].children;
  ok('walk-figma · a style, a main component, a SCOPE id and a mixed fill it cannot read are gaps, nothing written for them', JSON.stringify(lost.unstated.gaps.map((g) => [g.at, g.kind])) === '[["9:9","component"],["1:3","fills"],["1:3","textStyle"],["1:4","instanceOf"]]' && !('textStyle' in text) && !('fills' in text) && !('instanceOf' in inst) && lost.components.length === 1);
}

console.log(`${n}/${n} passed`);
