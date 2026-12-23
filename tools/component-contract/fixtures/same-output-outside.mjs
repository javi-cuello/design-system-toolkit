/*
 * Runs one converter that lives outside this folder over the fixtures its own tests use, and writes what it gives:
 *   node tools/component-contract/fixtures/same-output-outside.mjs <out> <root> <translators.json path of the converter>
 * The sibling of same-output-run.mjs, which runs this folder's; started by same-output.mjs. `root` is the tree whose
 * converter is run. RUNS holds the converters a run here reaches; one with none is said by the counter as not run.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire, registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

const [out, root, only] = process.argv.slice(2);
const at = (f) => path.join(root, f), load = (f) => import(pathToFileURL(at(f)).href), read = (f) => JSON.parse(fs.readFileSync(at(f), 'utf8'));
const req = createRequire(at('package.json'));
const put = (name, x) => fs.writeFileSync(path.join(out, name), typeof x === 'string' ? x : `${JSON.stringify(x, null, 2)}\n`);
const command = (tool, ...args) => {
  const r = spawnSync(process.execPath, [at(tool), ...args], { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.status) throw new Error(`${tool}: ${r.stdout.slice(-300)}${r.stderr.slice(-1200)}`);
  return r.stdout;
};
const snapshot = async () => (await load('tools/tokens/fixture-snapshot.mjs')).snapshot();
// (with the width its Desktop mode starts at, which the build asks for)
const dtcg = async () => { const s = await snapshot(); s.collections.Layout = { modes: ['Default'], values: { Default: { 'Breakpoint/md': 768 } }, alias: {} }; put('snapshot.json', s); command('tools/tokens/from-snapshot.mjs', path.join(out, 'snapshot.json'), path.join(out, 'dtcg')); return path.join(out, 'dtcg'); };
const stored = () => { const fx = read('skills/figma-components-audit/tests/fixtures/stored-slice.json'); return { fx, input: { pages: Object.values(fx.tokens._meta.sources)[0].pages, specs: fx.specs, tokens: fx.tokens, fileKey: fx.fileKey } }; };
const AUDIT = 'skills/figma-components-audit/scripts/from-snapshot.mjs', FOUNDATIONS = 'skills/figma-foundations-audit/scripts/from-snapshot.mjs', DESCRIBE = 'skills/figma-component-descriptions/scripts';

const REPAIR = 'skills/figma-screens-repair/scripts', TABLES = 'skills/figma-doc-generator/scripts';

/* A script pasted into Figma, run with the names it finds there. */
const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor, source = (f) => fs.readFileSync(at(f), 'utf8');
const pasted = (code, given, Fn = Function) => new Fn(...Object.keys(given), code)(...Object.values(given));
const paint = (r) => [{ type: 'SOLID', visible: true, opacity: 1, color: { r, g: r, b: r } }];

/* A screen in the stand-in Figma the repair's own tests use, and one of the repair's scripts loaded over it. `children`
   and `components` are made by the caller from its `L`. */
const onScreen = async (script, make) => {
  const FAKE = await load('tools/shared/fake-clone.mjs'), OVERRIDES = await load('tools/shared/overrides.mjs'), FCA = req('./skills/figma-components-audit/scripts/probes.js');
  const box = { x: 0, y: 0, width: 100, height: 40, opacity: 1, strokes: [], effects: [], fills: [] };
  const L = (type, name, id, more = {}) => FAKE.L(type, name, id, { ...box, ...more });
  const { children, components = [], live = {} } = make(L);
  const screen = L('FRAME', 'Home', '1:1', { children }), page = L('PAGE', 'Flows', 'P1', { children: [screen] }), figma = FAKE.figmaWith([page]);
  figma.currentPage = page;
  for (const c of components) FAKE.placeable(c, () => figma.currentPage);
  Object.assign(figma, { importComponentByKeyAsync: async (key) => components.find((c) => c.key === key), importStyleByKeyAsync: async (key) => live[key] });
  figma.variables = { ...figma.variables, importVariableByKeyAsync: async (key) => ({ id: `V:${key}`, key }), getVariableByIdAsync: async (id) => ({ id, key: id.slice(2) }) };
  globalThis.figma = figma;
  const W = pasted(source('tools/shared/screens-walk.js'), { FCA, figma, OVERRIDES }), RELINK = pasted(source(`${REPAIR}/relink-book.js`), {}), LOOK = pasted(source(`${REPAIR}/relink-look.js`), { figma, W });
  return { screen, components: components.map(({ key, name }) => ({ key, name, set: null })), tool: pasted(source(`${REPAIR}/${script}`), { FCA, figma, W, RELINK, LOOK, OVERRIDES }) };
};
/* A component in no set, holding one drawing. */
const icon = (L, key) => ({ type: 'COMPONENT', id: `c${key}`, key, name: 'Icon', remote: true, parent: null, description: '', children: [], findAll: () => [], props: {}, componentPropertyDefinitions: {},
  kids: (id) => [L('VECTOR', 'Vector', `I${id};${key}`, { fillGeometry: [{ windingRule: 'NONZERO', data: 'M 0 0 L 8 8' }] })], look: { x: 0, y: 0, width: 100, height: 40, opacity: 1, strokes: [], effects: [], fills: [] } });

export const RUNS = {
  'tools/tokens/from-snapshot.mjs': dtcg,
  'tools/tokens/from-css.mjs': async () => {
    put('a.css', ':root{--ink:#000;--bg:#fff;--on:var(--bg);--gap:1rem;--fast:200ms;--what:red-ish} [data-theme="dark"]{--bg:#111}');
    put('b.css', '@property --size{syntax:"<length>";inherits:true;initial-value:4px} :root{--size:8px} [data-theme="light"]{--bg:#fff}');
    put('says.txt', command('tools/tokens/from-css.mjs', path.join(out, 'tokens.json'), path.join(out, 'a.css'), path.join(out, 'b.css')).replaceAll(out, ''));
  },
  'tools/tokens/dtcg.js': async () => {
    const { toDtcgSnapshot } = await load('tools/tokens/from-snapshot.mjs');
    put('files.json', req('./tools/tokens/dtcg.js').buildFiles(toDtcgSnapshot(await snapshot()), { colorFormat: 'object', unit: 'px', rootSize: 16 }));
  },
  // (Style Dictionary is installed beside this tree's own token build, and in no plain clone of another commit)
  'tools/tokens/build-tokens.mjs': async () => {
    const own = createRequire(new URL('../../tokens/package.json', import.meta.url)), SD = (await import(pathToFileURL(own.resolve('style-dictionary')).href)).default;
    const files = await (await load('tools/tokens/build-tokens.mjs')).buildTokens(SD, { tokens: await dtcg(), out: '', write: false });
    put('css.json', [...files]);
  },
  'tools/tokens/generate-ts.mjs': async () => { command('tools/tokens/generate-ts.mjs', await dtcg(), path.join(out, 'ts')); },
  'tools/snapshot/recipes.cjs': () => {
    const frame = (name, gap, children) => ({ name, type: 'FRAME', gap, pad: [0, 0, 0, 0], bindings: { gap: `Spacing/${gap}`, pad: [null, null, null, null] }, children });
    const placed = (component) => ({ name: component, type: 'INSTANCE', instanceOf: `${component} / Size=md`, children: [] });
    const screen = (name, gap) => ({ name, tree: { name, type: 'FRAME', children: [placed('Sidebar'), frame('Main', 0, [placed('Page header'), frame('Section', gap, [placed('Card')])])] } });
    // (from a store on disk, by the command: the listing of the screens is the converter's own)
    fs.mkdirSync(path.join(out, 'design', 'screens'), { recursive: true });
    fs.writeFileSync(path.join(out, 'snapshot.config.json'), JSON.stringify({ paths: { screens: 'design/screens' } }));
    for (const [slug, name, gap] of [['b', '<Lists> 1-2 - List - Empty', 32], ['a', '<Lists> 1-1 - List', 32], ['c', '<Lists> 2-1 - Rename', 40]]) {
      fs.mkdirSync(path.join(out, 'design', 'screens', slug));
      fs.writeFileSync(path.join(out, 'design', 'screens', slug, 'figma.json'), JSON.stringify(screen(name, gap)));
    }
    put('recipes.json', command('tools/snapshot/recipes.cjs', '--repo', out));
  },
  [`${DESCRIBE}/sections.mjs`]: () => put('sections.json', command(`${DESCRIBE}/sections.mjs`, '--composition', at(`${DESCRIBE}/../tests/fixtures/sections-composition.json`), '--settings', at(`${DESCRIBE}/../tests/fixtures/sections-settings.json`))),
  [AUDIT]: async () => {
    const { fx, input } = stored(), { auditStored, factsFromSnapshot } = await load(AUDIT);
    put('audit.json', await auditStored(input, fx.settings.tokens, fx.settings.optionOrder));
    put('unstated.json', factsFromSnapshot(input).unstated);
  },
  [FOUNDATIONS]: () => { put('in.json', stored().input); put('foundations.json', command(FOUNDATIONS, '--input', path.join(out, 'in.json'))); },
  'skills/figma-context-capture/scripts/pass-c-scales.mjs': () => {
    const names = [...[8, 0, 4, 16, 2, 12].map((v) => `Spacing/${v}`), 'Radius/8', 'Radius/4', 'Radius/full', 'Text/Primary/Rest'];
    put('c.json', { collections: [{ key: 'k1', name: 'Tokens', library: 'Foundations', count: names.length, truncated: false, names }] });
    put('scales.json', command('skills/figma-context-capture/scripts/pass-c-scales.mjs', path.join(out, 'c.json')));
  },
  'skills/figma-context-capture/scripts/registry.mjs': () => {
    put('a.json', { fileKey: 'LIB', fileName: 'Components', pages: [] });
    put('c.json', { collections: ['Icons', 'Foundations'].map((library, i) => ({ key: `k${i}`, name: 'Tokens', library, count: 0, truncated: false, names: [] })) });
    put('registry.md', command('skills/figma-context-capture/scripts/registry.mjs', path.join(out, 'a.json'), '--c', path.join(out, 'c.json')));
  },
  'skills/component-validator/scripts/walk-figma.js': async () => {
    const layer = (type, name, more = {}) => ({ type, name, width: 10, height: 10, visible: true, ...more });
    const sets = ['Tag', 'Chip'].map((name, i) => {
      const set = layer('COMPONENT_SET', name, { id: `${i}:1`, componentPropertyDefinitions: {} }), text = layer('TEXT', 'Hint', { characters: 'x', lineHeight: { unit: 'AUTO' }, letterSpacing: { unit: 'PIXELS', value: 0 }, fontSize: 12 });
      const variant = layer('COMPONENT', 'State=Rest', { parent: set, children: [text, layer('VECTOR', 'Icon')] });
      for (const c of variant.children) c.parent = variant;
      set.children = [variant];
      return set;
    });
    const figma = { mixed: Symbol('mixed'), currentPage: { findAll: (f) => sets.filter(f) }, getNodeByIdAsync: async (id) => sets.find((s) => s.id === id) || null, getStyleByIdAsync: async () => null };
    put('walk.json', await new Function('figma', fs.readFileSync(at('skills/component-validator/scripts/walk-figma.js'), 'utf8'))(figma));
  },
  'skills/figma-doc-generator/scripts/docgen.js': async () => {
    // (the fixture's styles, with the key and the authored units a snapshot of today keeps)
    const s = await snapshot(), authored = { lineHeight: { unit: 'PERCENT', value: 110 }, letterSpacing: { unit: 'PERCENT', value: 0 } };
    put('styles.json', req('./skills/figma-doc-generator/scripts/docgen.js').stylesFromSnapshot({ ...s, textStyles: s.textStyles.map((x) => ({ ...x, key: 'k1', authored })), effects: s.effects.map((x) => ({ ...x, key: 'k2' })) }));
  },
  'plugins/design-system-snapshot/code.js': async () => {
    const none = async () => null, list = async () => [];
    const figma = { root: { children: [] }, getNodeByIdAsync: none, getStyleByIdAsync: none, variables: { getVariableByIdAsync: none, getVariableCollectionByIdAsync: none, getLocalVariablesAsync: list, getLocalVariableCollectionsAsync: list } };
    const { walk, unrecorded } = vm.runInContext(`${source('plugins/design-system-snapshot/code.js')}\n;({ walk, unrecorded })`, vm.createContext({ figma, console, setTimeout, clearTimeout }));
    const layer = (type, name, more = {}) => ({ type, name, visible: true, x: 0, y: 0, width: 200, height: 40, boundVariables: {}, children: [], ...more });
    const row = layer('FRAME', 'Row', { layoutMode: 'HORIZONTAL', paddingTop: 4, paddingRight: 8, paddingBottom: 4, paddingLeft: 8, itemSpacing: 8, layoutWrap: 'WRAP', counterAxisSpacing: 12, primaryAxisAlignItems: 'MIN', counterAxisAlignItems: 'CENTER',
      children: ['Start', 'End'].map((name) => layer('FRAME', name, { layoutMode: 'NONE', width: 10, height: 10 })) });
    const walked = await walk(row, 1);
    put('walked.json', { walked, unrecorded: unrecorded(row, walked) });
  },
  // (over a made-up project of its own, which the site finds as it finds any other)
  'tools/docs-site/src/lib/snapshot.js': async () => {
    const home = path.join(out, 'made-up', 'figma-design-system'), tokens = read('tools/contract-editor/sample/tokens.json');
    for (const t of tokens.textStyles || []) t.bound ||= {};
    fs.mkdirSync(path.join(home, 'snapshot'), { recursive: true });
    fs.writeFileSync(path.join(home, 'snapshot', 'tokens.json'), JSON.stringify(tokens));
    fs.writeFileSync(path.join(home, 'design-system-context.md'), `# Made up\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ files: { library: { key: 'MADEUPKEY000000', id: 'fmade', roles: ['components', 'tokens'] } } })}\n\`\`\`\n`);
    Object.assign(process.env, { DOCS_PROJECT: 'made-up', TOOLKIT_PROJECTS_ROOT: out }); // projects-path: the run's own root
    process.chdir(at('tools/docs-site'));
    // (the site's bundler gives import.meta.env; here the loaded file is given the one value it reads)
    registerHooks({ load: (url, context, next) => { const r = next(url, context); return url.endsWith('/docs-site/src/lib/format.js') ? { ...r, source: `import.meta.env = { BASE_URL: '/' };\n${r.source}` } : r; } });
    const { collectionPages, componentPages, componentGroups, iconGroups, assetGroups } = await load('tools/docs-site/src/lib/snapshot.js');
    put('pages.json', { collectionPages, componentPages, componentGroups, iconGroups, assetGroups });
  },
  'tools/parity/propose.mjs': async () => {
    const { propose } = await load('tools/parity/propose.mjs'), node = { type: 'FRAME' };
    const el = (i, tag, parent, attrs, y) => ({ i, tag, parent, attrs, x: 0, y, w: 400, h: 60, text: '' });
    put('proposed.json', propose([{ path: 'Header', node, x: 0, y: 0, w: 400, h: 60 }, { path: 'Main', node, x: 0, y: 60, w: 400, h: 60 }, { path: 'Far', node, x: 0, y: 4000, w: 10, h: 10 }],
      [el(0, 'header', null, {}, 0), el(1, 'main', null, {}, 60), el(2, 'section', 1, { 'aria-label': 'Results' }, 60)]));
  },
  'tools/parity/adapt.mjs': async () => {
    const values = { 'Spacing/12': 12, 'Colour/Text': '#121212' };
    const label = { name: 'Label', type: 'TEXT', x: 12, y: 12, w: 40, h: 16, sizing: 'HUG/HUG', textStyle: 'Body/md', fill: 'Colour/Text' };
    put('expected.json', (await load('tools/parity/adapt.mjs')).adapt({ name: 'Card', type: 'FRAME', w: 200, h: 40, sizing: 'FIXED/HUG', layout: 'HORIZONTAL', gap: 'Spacing/12', padding: [12, 12, 12, 12], children: [label] }, { layers: { $root: '.card', Label: '.card span' } }, {
      tier: 'Light', snapshot: { collections: { c: { modes: ['Light'], values: { Light: values } } }, textStyles: [{ name: 'Body/md', family: 'Inter', weight: 'Regular', size: 16, lineHeight: 1.5, letterSpacing: 0 }], effects: [], paintStyles: [], _meta: { components: ['Card'] } } }));
  },
  [`${DESCRIBE}/composition.js`]: async () => {
    const icons = { type: 'COMPONENT_SET', name: 'Icon' }, main = (name, parent = null) => ({ type: 'COMPONENT', name, parent });
    const placed = (name, m) => ({ type: 'INSTANCE', name, getMainComponentAsync: async () => m });
    const variant = (name, ...parts) => { const v = { type: 'COMPONENT', name, width: 80, height: 32, layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'FIXED', findAllWithCriteria: () => parts, findAll: (f) => [{ type: 'TEXT', name: 'Hint', componentPropertyReferences: { visible: 'Has hint#1:1' } }].filter(f) }; for (const p of parts) p.parent = v; return v; };
    const set = { type: 'COMPONENT_SET', name: 'Button', description: 'A &lt;button&gt;.', componentPropertyDefinitions: { Icon: { type: 'VARIANT', variantOptions: ['False', 'True'] }, 'Label#1:0': { type: 'TEXT' } },
      children: [variant('Icon=False', placed('Label', main('Label'))), variant('Icon=True', placed('Icon', main('Kind=Plus', icons)), placed('Label', main('Label')))] };
    put('composition.json', await pasted(source(`${DESCRIBE}/composition.js`).replace(/ids: \[\]/, "ids: ['1:1', '9:9']"), { figma: { getNodeByIdAsync: async (id) => (id === '1:1' ? set : null) } }, AsyncFunction));
  },
  'skills/figma-properties-table/scripts/properties-table.js': async () => {
    const { L, tree } = await load('tools/shared/fake-clone.mjs'), kept = new Map();
    const comp = (name, id) => L('COMPONENT', name, id, { key: `k${id}` });
    const page = tree(L('PAGE', 'Button', 'P1', { loadAsync: async () => {}, children: [comp('Button group', '1:1'), comp('Button', '1:2'), L('INSTANCE', 'Properties', '1:3')] }));
    globalThis.figma = { root: { children: [page], getPluginData: (k) => kept.get(k) || '', setPluginData: (k, v) => kept.set(k, v) } };
    req('./skills/figma-properties-table/scripts/properties-table.js').factory();
    globalThis.PT.setConfig({ schema: 4, tableName: 'Properties' });
    globalThis.PT.rows(Object.fromEntries(['Button', 'Button group'].map((name) => [name, { name, rows: [{ values: ['Size', 'sm, md', 'md'] }] }])));
    put('plan.json', await globalThis.PT.plan('Button'));
  },
  'skills/figma-tokens-examples/scripts/tokens-mapping.js': async () => {
    const { rowsFor } = await pasted(source('skills/figma-tokens-examples/scripts/tokens-mapping.js'), {}, AsyncFunction);
    put('rows.json', rowsFor(['Accent/Primary/soft-rest', 'Accent/Primary/soft-hover', 'Neutral/soft-rest', 'Feedback/Danger/strong', 'x'].map((name) => `Colour/Background/${name}`)));
  },
  [`${TABLES}/recipes.js`]: async () => {
    const { L, tree } = await load('tools/shared/fake-clone.mjs');
    let made = 0;
    const id = () => `n${made++}`, node = (type, name, more = {}) => Object.assign(tree(L(type, name, id(), { width: 720, height: 100, x: 0, y: 0, fills: [], ...more })), { resize(w, h) { this.width = w; this.height = h; } });
    const placed = (name, props, children = []) => node('INSTANCE', name, { componentProperties: props, children, setProperties(p) { for (const [k, v] of Object.entries(p)) this.componentProperties[k] = { ...this.componentProperties[k], value: v }; } });
    const words = (value) => ({ type: 'TEXT', value });
    const cell = () => placed('Cell - Default', { 'Label text#0:1': words('Label'), 'Swatch#0:2': { type: 'BOOLEAN', value: false }, Content: { type: 'VARIANT', value: 'Text' } }, [node('FRAME', 'Swatch', { fills: paint(0) }), node('TEXT', 'Label', { characters: 'Label' })]);
    const row = (name) => placed(name, {}, [node('SLOT', 'Content slot', { children: [cell(), cell()] })]);
    const table = () => placed('Table - Colour', {}, [placed('_Title', { 'Title text#0:2': words('Title') }), row('Row - Header'), node('SLOT', 'Rows slot', { children: [row('Row - Colour')] })]);
    const set = (name, variant, make) => { const v = { name: variant, createInstance: make }; return { name, children: [v], defaultVariant: v }; };
    const collection = { id: 'c1', name: 'Palette', modes: [{ modeId: 'm1', name: 'Light' }] };
    const vars = [2, 1].map((k) => ({ id: `v${k}`, name: `Blue/${k}`, description: '', resolvedType: 'COLOR', variableCollectionId: 'c1', valuesByMode: { m1: { r: k / 2, g: 0, b: 1 } } }));
    const root = node('DOCUMENT', 'Made up', { children: [node('PAGE', 'Existing')] }), by = (all) => async (k) => all.find((x) => x.id === k) || null;
    globalThis.figma = { root, currentPage: root.children[0], mixed: Symbol('mixed'), createFrame: () => node('FRAME', 'Frame'), createPage: () => { const p = node('PAGE', 'Page'); root.appendChild(p); return p; }, setCurrentPageAsync: async (p) => { globalThis.figma.currentPage = p; }, loadFontAsync: async () => {},
      variables: { getLocalVariableCollectionsAsync: async () => [collection], getLocalVariablesAsync: async () => vars, getVariableByIdAsync: by(vars), getVariableCollectionByIdAsync: by([collection]), setBoundVariableForPaint: (p, field, v) => ({ ...p, boundVariables: { [field]: { id: v.id } } }) } };
    for (const f of ['docgen.js', 'figma-helpers.js', 'recipes.js']) (0, eval)(source(`${TABLES}/${f}`));
    const page = await globalThis.generate('Palette', 'Palette', 'hex', set('Section header', 'Subtitle=False', () => placed('Section header', { 'Heading text#0:7': words('Heading') })), set('Table - Colour', 'Alias=False', table), 'Name');
    const drawn = (n) => ({ type: n.type, name: n.name, props: n.componentProperties, fills: n.fills, kept: n.pluginData, children: (n.children || []).map(drawn) });
    put('page.json', drawn(page));
  },
  [`${REPAIR}/relink.js`]: async () => {
    const { screen, tool } = await onScreen('relink.js', (L) => ({ children: [L('FRAME', 'Container', '1:2', { layoutMode: 'VERTICAL', paddingTop: 40, paddingBottom: 24 })] }));
    const spacing = (name, value, key) => ({ name, key, value, type: 'FLOAT', scopes: ['GAP'] });
    put('relinked.json', await tool.relinkScreen(screen, [spacing('Spacing/40', 40, 'k40'), spacing('Spacing/24', 24, 'k24'), spacing('Gap/24', 24, 'g24')], {}));
  },
  [`${REPAIR}/relink-text.js`]: async () => {
    const style = { fontName: { family: 'Inter', style: 'Medium' }, fontSize: 16, lineHeight: { unit: 'PIXELS', value: 24 }, letterSpacing: { unit: 'PERCENT', value: 0 }, paragraphSpacing: 0, paragraphIndent: 0, listSpacing: 0, hangingPunctuation: false, hangingList: false, leadingTrim: 'NONE', textCase: 'ORIGINAL', textDecoration: 'NONE', textWrapStyle: 'AUTO' };
    const { screen, tool } = await onScreen('relink-text.js', (L) => ({ live: { k1: { id: 'S:k1', key: 'k1', ...style } }, children: [L('TEXT', 'Title', '1:2', { characters: 'Hello', textStyleId: '', ...style, fills: paint(0) })] }));
    put('styled.json', await tool.relinkTexts(screen, [{ name: 'Body/Strong', key: 'k1', family: 'Inter', weight: 'Medium', size: 16, lineHeight: 24, letterSpacing: 0, authored: { lineHeight: style.lineHeight, letterSpacing: style.letterSpacing } }], {}));
  },
  [`${REPAIR}/relink-detached.js`]: async () => {
    const { screen, components, tool } = await onScreen('relink-detached.js', (L) => { const c = icon(L, 'new'); return { components: [c], children: [L('FRAME', 'Icon', '1:2', { children: c.kids('1:2'), detachedInfo: { type: 'library', componentKey: 'new' } })] }; });
    put('replaced.json', await tool.relinkDetached(screen, components, { comments: { ids: [] } }));
  },
  [`${REPAIR}/relink-foreign.js`]: async () => {
    const { screen, components, tool } = await onScreen('relink-foreign.js', (L) => { const old = icon(L, 'old'); return { components: [icon(L, 'new')], children: [L('INSTANCE', 'Icon', '1:2', { comp: old, componentProperties: {}, children: old.kids('1:2') })] }; });
    put('swapped.json', await tool.relinkForeign(screen, components, { sources: { components: new Set(['new']) } }));
  },
  [`${REPAIR}/repair.js`]: async () => {
    const { screen, tool } = await onScreen('repair.js', (L) => { const c = icon(L, 'new'); return { children: [L('INSTANCE', 'Icon', '1:2', { comp: c, componentProperties: {}, children: [L('FRAME', 'Panel', 'I1:2;p', { fills: paint(1), base: { fills: paint(0) } })], overrides: [{ id: 'I1:2;p', overriddenFields: ['fills'] }] })] }; });
    put('repaired.json', await tool.repairScreen(screen, {}));
  },
};

if ((() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url)) {
  if (!RUNS[only]) throw new Error(`no run for ${only}`);
  await RUNS[only]();
}
