/*
 * A made-up library walked by the snapshot plugin's own code: plugins/design-system-snapshot/code.js runs collectLibrary
 * over it in a stand-in `figma`, as test-walk.mjs runs it, and the payload a snapshot sends comes back. A Chip set (a Size
 * axis; Show icon, Label and Icon properties; padding bound), and the Glyph component its icon is an instance of.
 *
 * `walkChip(opts)` walks one state of the library, so a test can walk it again changed, as a designer changes it in Figma:
 *   sizes    the Size axis's values, in order (Small first, the default); Medium is drawn between the others
 *   props    which of the three properties the set has: { showIcon, label, icon }, each true unless false
 *   radius   the variants' corner radius (unbound)
 *   pads     the variable each size's padding is bound to, by size: { Small: 'v-space', … }, its value the padding
 *   values   each variable's value, by id: { 'v-space': 8, … }
 * Used by test-walk-derive.mjs and test-resnapshot.mjs.
 */
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { always, gives } from '../../shared/fixtures/answers.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(path.join(HERE, '../../../plugins/design-system-snapshot/code.js'), 'utf8');

export const CHIP_KEY = 'c0ffee'.repeat(6) + 'c0ffee'.slice(0, 4); // a Figma component key: 40 hex
export const FILE_KEY = 'KFAKE';
export const GLYPH_KEY = 'beef'.repeat(10);
const VARS = { 'v-space': ['Space/200', 'FLOAT', 8], 'v-space-m': ['Space/250', 'FLOAT', 10], 'v-space-l': ['Space/300', 'FLOAT', 12] };

export async function walkChip({ sizes = ['Small', 'Large'], props = {}, radius = 4, pads = {}, values = {} } = {}) {
  const has = { showIcon: props.showIcon !== false, label: props.label !== false, icon: props.icon !== false };
  const valueOf = (id) => (id in values ? values[id] : VARS[id][2]);
  const padOf = (size) => pads[size] || ({ Small: 'v-space', Medium: 'v-space-m', Large: 'v-space-l' })[size];
  const MIXED = Symbol('mixed');
  const alias = (id) => ({ type: 'VARIABLE_ALIAS', id });
  const ink = { r: 0.1, g: 0.1, b: 0.1 };
  const solid = (bound) => ({ type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', color: ink, ...(bound && { boundVariables: { color: alias(bound) } }) });
  const all = new Map();
  function node(p, children = []) {
    const x = { visible: true, x: 0, y: 0, width: 10, height: 10, rotation: 0, opacity: 1, blendMode: 'PASS_THROUGH', layoutMode: 'NONE', boundVariables: {},
      fills: [], strokes: [], effects: [], strokeWeight: 0, cornerRadius: 0, componentPropertyReferences: null, ...p, children };
    for (const c of children) c.parent = x;
    x.findAll = (f = always(true)) => children.flatMap((c) => [...(f(c) ? [c] : []), ...(c.findAll ? c.findAll(f) : [])]);
    x.findAllWithCriteria = ({ types }) => x.findAll((c) => types.includes(c.type));
    if (x.id) all.set(x.id, x);
    return x;
  }
  const text = (id, characters, ref) => node({ id, name: 'Label', type: 'TEXT', width: 30, height: 16, characters, textStyleId: '', textAlignHorizontal: 'LEFT', textAlignVertical: 'TOP',
    textAutoResize: 'WIDTH_AND_HEIGHT', fontSize: 12, fontName: { family: 'Inter', style: 'Medium' }, lineHeight: { unit: 'PIXELS', value: 16 }, letterSpacing: { unit: 'PIXELS', value: 0 },
    textCase: 'ORIGINAL', textDecoration: 'NONE', fills: [solid('v-ink')], layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG', componentPropertyReferences: ref,
    getStyledTextSegments: (f, s = 0, e = characters.length) => [{ characters: characters.slice(s, e), start: s, end: e, fontName: { family: 'Inter', style: 'Medium' }, fontSize: 12 }] });
  const glyph = node({ id: '3:1', name: 'Glyph', type: 'COMPONENT', key: GLYPH_KEY, width: 16, height: 16, description: '', componentPropertyDefinitions: {} },
    [node({ id: '3:2', name: 'Shape', type: 'ELLIPSE', width: 16, height: 16, fills: [solid('v-ink')] })]);
  const mainOfIcon = async () => glyph;
  const iconRefs = { ...(has.showIcon && { visible: 'Show icon#1:0' }), ...(has.icon && { mainComponent: 'Icon#3:0' }) };
  const icon = (id) => node({ id, name: 'Icon', type: 'INSTANCE', width: 16, height: 16, overrides: [], componentProperties: {}, isExposedInstance: false,
    layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED', getMainComponentAsync: mainOfIcon,
    componentPropertyReferences: Object.keys(iconRefs).length ? iconRefs : null }, [node({ id: `I${id};3:2`, name: 'Shape', type: 'ELLIPSE', width: 16, height: 16, fills: [solid('v-ink')] })]);
  const variant = (id, size, i) => {
    const p = valueOf(padOf(size));
    return node({ id, name: `Size=${size}`, type: 'COMPONENT', width: 30 + 16 + 4 + 2 * p, height: 16 + 2 * p, x: i * 100, layoutMode: 'HORIZONTAL',
      primaryAxisAlignItems: 'MIN', counterAxisAlignItems: 'CENTER', primaryAxisSizingMode: 'AUTO', counterAxisSizingMode: 'AUTO', layoutWrap: 'NO_WRAP',
      paddingTop: p, paddingRight: p, paddingBottom: p, paddingLeft: p, itemSpacing: 4, fills: [solid('v-ink')], cornerRadius: radius,
      layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG',
      boundVariables: { paddingTop: alias(padOf(size)), paddingRight: alias(padOf(size)), paddingBottom: alias(padOf(size)), paddingLeft: alias(padOf(size)) } },
    [icon(`${id.split(':')[0]}:${+id.split(':')[1] + 1}`), text(`${id.split(':')[0]}:${+id.split(':')[1] + 2}`, 'Chip', has.label ? { characters: 'Label#2:0' } : null)]);
  };
  const chipDefs = {
    Size: { type: 'VARIANT', defaultValue: sizes[0], variantOptions: sizes },
    ...(has.showIcon && { 'Show icon#1:0': { type: 'BOOLEAN', defaultValue: true } }),
    ...(has.label && { 'Label#2:0': { type: 'TEXT', defaultValue: 'Chip' } }),
    ...(has.icon && { 'Icon#3:0': { type: 'INSTANCE_SWAP', defaultValue: '3:1', preferredValues: [] } }),
  };
  // each size keeps its node id whatever the others are (Small 1:10, Medium 1:30, Large 1:20), as Figma keeps a variant's
  const ids = { Small: '1:10', Large: '1:20', Medium: '1:30' };
  const order = ['Small', 'Medium', 'Large'].filter((s) => sizes.includes(s));
  const chip = node({ id: '1:0', name: 'Chip', type: 'COMPONENT_SET', key: CHIP_KEY, width: 300, height: 60, description: '', componentPropertyDefinitions: chipDefs },
    order.map((s, i) => variant(ids[s], s, i)));
  chip.defaultVariant = chip.children.find((v) => v.name === `Size=${sizes[0]}`);
  for (const v of chip.children) v.componentPropertyDefinitions = chipDefs;

  /* createInstance: the variant's layers under instance ids (I<instance>;<id>), its booleans applied by setProperties,
     a hidden layer left out while skipInvisibleInstanceChildren is on, as Figma hands an instance's children over */
  let made = 0;
  let figma;
  function instanceOf(v) {
    const iid = `9:${++made}`, pre = `I${iid};`;
    const copy = (c) => {
      const kids = (c.children || []).map(copy);
      const out = { ...c, id: pre + c.id.replace(/^I/, ''), children: kids };
      for (const k of kids) k.parent = out;
      out.findAll = (f = always(true)) => kids.flatMap((k) => [...(f(k) ? [k] : []), ...k.findAll(f)]);
      return out;
    };
    const kids = v.children.map(copy);
    const inst = { ...v, id: iid, type: 'INSTANCE', overrides: [], componentProperties: {}, removed: false, getMainComponentAsync: async () => v };
    for (const k of kids) k.parent = inst;
    Object.defineProperty(inst, 'children', { get: () => (figma.skipInvisibleInstanceChildren ? kids.filter((k) => k.visible !== false) : kids) });
    inst.findAll = (f = always(true)) => kids.flatMap((k) => [...(f(k) ? [k] : []), ...k.findAll(f)]);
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

  const varIds = [...Object.keys(VARS), 'v-ink'];
  const collection = { id: 'c1', name: 'Base', modes: [{ name: 'Default', modeId: 'm1' }], defaultModeId: 'm1', variableIds: varIds, isExtension: false, remote: false, hiddenFromPublishing: false };
  const variable = (id, name, resolvedType, value) => ({ id, name, key: 'k' + id, resolvedType, scopes: ['ALL_SCOPES'], codeSyntax: {}, description: '', remote: false, hiddenFromPublishing: false,
    variableCollectionId: 'c1', valuesByMode: { m1: id in values ? values[id] : value } });
  const vars = Object.fromEntries([...Object.entries(VARS).map(([id, [name, type, v]]) => [id, variable(id, name, type, v)]), ['v-ink', variable('v-ink', 'Color/ink', 'COLOR', { ...ink, a: 1 })]]);

  figma = {
    root: { name: 'Made-up kit', children: pages, getPluginData: always(''), findAllWithCriteria: ({ types }) => pages.flatMap((p) => p.findAllWithCriteria({ types })) },
    fileKey: FILE_KEY, skipInvisibleInstanceChildren: false,
    loadAllPagesAsync: async () => {},
    getNodeByIdAsync: async (id) => all.get(id) || null,
    variables: { getLocalVariablesAsync: async () => Object.values(vars), getLocalVariableCollectionsAsync: gives([collection]),
      getVariableByIdAsync: async (id) => vars[id] || null, getVariableCollectionByIdAsync: async (id) => (id === 'c1' ? collection : null) },
    getLocalTextStylesAsync: async () => [], getLocalPaintStylesAsync: async () => [], getLocalEffectStylesAsync: async () => [], getStyleByIdAsync: gives(null),
    createPage: () => ({ type: 'PAGE', name: 'Snapshot (temporary)', children: [], setSharedPluginData() {}, appendChild(c) { this.children.push(c); c.parent = this; }, remove() {} }),
    mixed: MIXED,
  };
  return vm.runInContext(src + '\n;collectLibrary(false)', vm.createContext({ figma, console, setTimeout, clearTimeout }));
}
