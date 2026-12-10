#!/usr/bin/env node
/*
 * node tools/component-contract/test-walk-derive.mjs — the snapshot plugin's own walk, handed to derive the way a
 * snapshot hands it: the plugin's code (plugins/design-system-snapshot/code.js) runs collectLibrary over a made-up
 * library in a stand-in `figma`, as test-walk.mjs runs it; the store writes what it sends (store.cjs writeLibrary,
 * the call deliver.cjs makes); the stored figma.json is read back as every reader reads it (readSpecs) and derived.
 *
 * test-contract.mjs and test-check-specs.cjs build their specs by hand and test-walk.mjs never reaches derive, so a
 * field the walk renamed or dropped showed only in a live project run (independent review, 2026-12-10). Here the
 * contract must rebuild every stored variant (selfCheck) and carry each named field: a variant axis, a boolean that
 * shows a layer, a text property, an instance swap, a bound variable and auto layout padding. A control renames one
 * walk field in a copy of the payload and the same check fails.
 */
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const store = require('../snapshot/store.cjs');
const { derive, selfCheck } = require('./derive.cjs');
const src = fs.readFileSync(path.join(HERE, '../../plugins/design-system-snapshot/code.js'), 'utf8');

let n = 0;
const ok = (name, cond, why) => { n++; assert.ok(cond, why ? name + '\n' + why : name); console.log('ok', name); };

/* ---- a made-up library: a Chip set (Size axis; Show icon, Label and Icon properties; padding bound), and the Glyph
   component its icon is an instance of ---- */
const MIXED = Symbol('mixed');
const alias = (id) => ({ type: 'VARIABLE_ALIAS', id });
const ink = { r: 0.1, g: 0.1, b: 0.1 };
const solid = (bound) => ({ type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', color: ink, ...(bound && { boundVariables: { color: alias(bound) } }) });
const all = new Map();
function node(props, children = []) {
  const x = { visible: true, x: 0, y: 0, width: 10, height: 10, rotation: 0, opacity: 1, blendMode: 'PASS_THROUGH', layoutMode: 'NONE', boundVariables: {},
    fills: [], strokes: [], effects: [], strokeWeight: 0, cornerRadius: 0, componentPropertyReferences: null, ...props, children };
  for (const c of children) c.parent = x;
  x.findAll = (f = () => true) => children.flatMap((c) => [...(f(c) ? [c] : []), ...(c.findAll ? c.findAll(f) : [])]);
  x.findAllWithCriteria = ({ types }) => x.findAll((c) => types.includes(c.type));
  if (x.id) all.set(x.id, x);
  return x;
}
const text = (id, characters, ref) => node({ id, name: 'Label', type: 'TEXT', width: 30, height: 16, characters, textStyleId: '', textAlignHorizontal: 'LEFT', textAlignVertical: 'TOP',
  textAutoResize: 'WIDTH_AND_HEIGHT', fontSize: 12, fontName: { family: 'Inter', style: 'Medium' }, lineHeight: { unit: 'PIXELS', value: 16 }, letterSpacing: { unit: 'PIXELS', value: 0 },
  textCase: 'ORIGINAL', textDecoration: 'NONE', fills: [solid('v-ink')], layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG', componentPropertyReferences: ref,
  getStyledTextSegments: (f, s = 0, e = characters.length) => [{ characters: characters.slice(s, e), start: s, end: e, fontName: { family: 'Inter', style: 'Medium' }, fontSize: 12 }] });
const glyph = node({ id: '3:1', name: 'Glyph', type: 'COMPONENT', key: 'kglyph', width: 16, height: 16, description: '', componentPropertyDefinitions: {} },
  [node({ id: '3:2', name: 'Shape', type: 'ELLIPSE', width: 16, height: 16, fills: [solid('v-ink')] })]);
const mainOfIcon = async () => glyph;
const icon = (id) => node({ id, name: 'Icon', type: 'INSTANCE', width: 16, height: 16, overrides: [], componentProperties: {}, isExposedInstance: false,
  layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED', getMainComponentAsync: mainOfIcon,
  componentPropertyReferences: { visible: 'Show icon#1:0', mainComponent: 'Icon#3:0' } }, [node({ id: `I${id};3:2`, name: 'Shape', type: 'ELLIPSE', width: 16, height: 16, fills: [solid('v-ink')] })]);
const pad = (size) => (size === 'Large' ? 'v-space-l' : 'v-space');
const variant = (id, size) => {
  const p = size === 'Large' ? 12 : 8;
  return node({ id, name: `Size=${size}`, type: 'COMPONENT', width: 30 + 16 + 4 + 2 * p, height: 16 + 2 * p, x: size === 'Large' ? 100 : 0, layoutMode: 'HORIZONTAL',
    primaryAxisAlignItems: 'MIN', counterAxisAlignItems: 'CENTER', primaryAxisSizingMode: 'AUTO', counterAxisSizingMode: 'AUTO', layoutWrap: 'NO_WRAP',
    paddingTop: p, paddingRight: p, paddingBottom: p, paddingLeft: p, itemSpacing: 4, fills: [solid('v-ink')], cornerRadius: 4,
    layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG',
    boundVariables: { paddingTop: alias(pad(size)), paddingRight: alias(pad(size)), paddingBottom: alias(pad(size)), paddingLeft: alias(pad(size)) } },
  [icon(`${id.split(':')[0]}:${+id.split(':')[1] + 1}`), text(`${id.split(':')[0]}:${+id.split(':')[1] + 2}`, 'Chip', { characters: 'Label#2:0' })]);
};
const chipDefs = {
  Size: { type: 'VARIANT', defaultValue: 'Small', variantOptions: ['Small', 'Large'] },
  'Show icon#1:0': { type: 'BOOLEAN', defaultValue: true },
  'Label#2:0': { type: 'TEXT', defaultValue: 'Chip' },
  'Icon#3:0': { type: 'INSTANCE_SWAP', defaultValue: '3:1', preferredValues: [] },
};
const chip = node({ id: '1:0', name: 'Chip', type: 'COMPONENT_SET', width: 200, height: 60, description: '', componentPropertyDefinitions: chipDefs }, [variant('1:10', 'Small'), variant('1:20', 'Large')]);
chip.defaultVariant = chip.children[0];
for (const v of chip.children) v.componentPropertyDefinitions = chipDefs;

/* createInstance: the variant's layers under instance ids (I<instance>;<id>), its booleans applied by setProperties,
   a hidden layer left out while skipInvisibleInstanceChildren is on, as Figma hands an instance's children over */
let made = 0;
function instanceOf(v) {
  const iid = `9:${++made}`, pre = `I${iid};`;
  const copy = (c) => {
    const kids = (c.children || []).map(copy);
    const out = { ...c, id: pre + c.id.replace(/^I/, ''), children: kids };
    for (const k of kids) k.parent = out;
    out.findAll = (f = () => true) => kids.flatMap((k) => [...(f(k) ? [k] : []), ...k.findAll(f)]);
    return out;
  };
  const kids = v.children.map(copy);
  const inst = { ...v, id: iid, type: 'INSTANCE', overrides: [], componentProperties: {}, removed: false, getMainComponentAsync: async () => v };
  for (const k of kids) k.parent = inst;
  Object.defineProperty(inst, 'children', { get: () => (figma.skipInvisibleInstanceChildren ? kids.filter((k) => k.visible !== false) : kids) });
  inst.findAll = (f = () => true) => kids.flatMap((k) => [...(f(k) ? [k] : []), ...k.findAll(f)]);
  inst.setProperties = (p) => {
    for (const [key, val] of Object.entries(p)) for (const k of [inst, ...inst.findAll()]) {
      if ((k.componentPropertyReferences || {}).visible === key) { k.visible = val; inst.overrides.push({ id: k.id, overriddenFields: ['visible'] }); }
    }
  };
  inst.resize = (w, h) => { inst.width = w; inst.height = h; };
  inst.remove = () => { inst.removed = true; };
  return inst;
}
for (const v of chip.children) v.createInstance = () => instanceOf(v);

const pageOf = (name, kids) => { const p = node({ id: `p:${name}`, name, type: 'PAGE' }, kids); p.loadAsync = async () => {}; return p; };
const pages = [pageOf('Chip', [chip]), pageOf('Glyph', [glyph])];

const collection = { id: 'c1', name: 'Base', modes: [{ name: 'Default', modeId: 'm1' }], defaultModeId: 'm1', variableIds: ['v-space', 'v-space-l', 'v-ink'], isExtension: false, remote: false, hiddenFromPublishing: false };
const variable = (id, name, resolvedType, value) => ({ id, name, key: 'k' + id, resolvedType, scopes: ['ALL_SCOPES'], codeSyntax: {}, description: '', remote: false, hiddenFromPublishing: false,
  variableCollectionId: 'c1', valuesByMode: { m1: value } });
const vars = { 'v-space': variable('v-space', 'Space/200', 'FLOAT', 8), 'v-space-l': variable('v-space-l', 'Space/300', 'FLOAT', 12), 'v-ink': variable('v-ink', 'Color/ink', 'COLOR', { ...ink, a: 1 }) };

const scratchPages = [];
const figma = {
  root: { name: 'Made-up kit', children: pages, getPluginData: () => '', findAllWithCriteria: ({ types }) => pages.flatMap((p) => p.findAllWithCriteria({ types })) },
  fileKey: 'KFAKE', skipInvisibleInstanceChildren: false,
  loadAllPagesAsync: async () => {},
  getNodeByIdAsync: async (id) => all.get(id) || null,
  variables: { getLocalVariablesAsync: async () => Object.values(vars), getLocalVariableCollectionsAsync: async () => [collection],
    getVariableByIdAsync: async (id) => vars[id] || null, getVariableCollectionByIdAsync: async (id) => (id === 'c1' ? collection : null) },
  getLocalTextStylesAsync: async () => [], getLocalPaintStylesAsync: async () => [], getLocalEffectStylesAsync: async () => [], getStyleByIdAsync: async () => null,
  createPage: () => { const p = { type: 'PAGE', name: 'Snapshot (temporary)', children: [], appendChild(c) { this.children.push(c); c.parent = this; }, remove() {} }; scratchPages.push(p); return p; },
  mixed: MIXED,
};

const payload = await vm.runInContext(src + '\n;collectLibrary(false)', vm.createContext({ figma, console, setTimeout, clearTimeout }));
ok('the plugin\'s collectLibrary runs over the made-up library and sends its two components', payload.components.map((c) => c.name).join() === 'Chip,Glyph', JSON.stringify(payload.components.map((c) => c.name)));

/* ---- the hand-off: the store writes the payload as a snapshot does, a reader reads it back, derive takes it ---- */
function handOff(p) {
  const P = store.paths(fs.mkdtempSync(path.join(os.tmpdir(), 'walk-derive-')));
  try {
    const r = store.writeLibrary(p, P, { ids: ['KFAKE'], files: [['KFAKE']] });
    if (r.refused) throw new Error(r.refused);
    const { spec } = store.readSpecs(P.components).find((x) => x.spec.name === 'Chip');
    const written = JSON.parse(fs.readFileSync(path.join(P.components, store.folderOf('Chip'), 'contract.json'), 'utf8'));
    return { spec, written };
  } finally { fs.rmSync(path.dirname(P.components), { recursive: true, force: true }); }
}
/* each named field as the contract carries it, or why not */
function arrived(c) {
  const p = c.props || {}, missing = [];
  const find = (f) => Object.entries(c.anatomy || {}).find(([, e]) => f(e));
  if (!(p.size && p.size.type === 'enum' && p.size.values.join() === 'small,large')) missing.push('variant axis Size');
  if (!(p.showIcon && p.showIcon.type === 'boolean' && (p.showIcon.shows || []).some((s) => /icon/i.test(s)))) missing.push('boolean Show icon showing the icon');
  if (!(p.label && p.label.type === 'string' && (p.label.sets || []).join() === 'label' && p.label.default === 'Chip' && c.anatomy.label.content === '{label}')) missing.push('text property Label');
  if (!(p.icon && p.icon.type === 'instance' && (p.icon.swaps || []).length === 1)) missing.push('instance swap Icon');
  const root = c.anatomy && c.anatomy.root;
  const padding = root && root.layout && root.layout.padding;
  if (!(padding && padding.start === 'Space/200')) missing.push('padding bound to Space/200');
  if (!find((e) => e.background === 'Color/ink' || e.color === 'Color/ink')) missing.push('a fill bound to Color/ink');
  return missing;
}

const { spec, written } = handOff(payload);
const contract = derive(spec);
ok('the store derives the contract as it writes the spec, and a reader deriving from the stored spec makes the same one', JSON.stringify(written) === JSON.stringify(contract));
const bad = selfCheck(spec, contract);
ok(`the contract rebuilds every one of the ${spec.variants.length} stored variants (selfCheck)`, bad.length === 0 && spec.variants.length === 4, bad.join('\n'));
const missing = arrived(contract);
ok('the variant axis, the boolean that shows a layer, the text property, the instance swap, the bound variable and the padding all arrive', missing.length === 0,
  missing.join('\n') + '\n' + JSON.stringify({ props: contract.props, root: contract.anatomy && contract.anatomy.root }, null, 1));

// the control: a walk field derive reads renamed in a copy of the payload (the plugin's `pad`, its value and its
// binding, as `padding`), the check fails
const renamed = JSON.parse(JSON.stringify(payload));
const swap = (o) => { if (o && 'pad' in o) { o.padding = o.pad; delete o.pad; } };
const unpad = (t) => { swap(t); swap(t && t.bindings); for (const c of (t && t.children) || []) unpad(c); };
for (const v of renamed.components.find((c) => c.name === 'Chip').variants) unpad(v);
const control = handOff(renamed);
ok('…and a walk field renamed in a copy of the payload (pad as padding) is caught', arrived(derive(control.spec)).includes('padding bound to Space/200'));

console.log(`${n}/${n} passed`);
