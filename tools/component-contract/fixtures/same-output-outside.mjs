/*
 * Runs one converter that lives outside this folder over the fixtures its own tests use, and writes what it gives:
 *   node tools/component-contract/fixtures/same-output-outside.mjs <out> <root> <translators.json path of the converter>
 * The sibling of same-output-run.mjs, which runs this folder's; started by same-output.mjs. `root` is the tree whose
 * converter is run. RUNS holds the converters a run here reaches; one with none is said by the counter as not run.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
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
const AUDIT = 'skills/figma-components-audit/scripts/from-snapshot.mjs', FOUNDATIONS = 'skills/figma-foundations-audit/scripts/from-snapshot.mjs', DESCRIBE = 'skills/figma-component-descriptions';

export const RUNS = {
  'tools/tokens/from-snapshot.mjs': dtcg,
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
  [`${DESCRIBE}/scripts/sections.mjs`]: () => put('sections.json', command(`${DESCRIBE}/scripts/sections.mjs`, '--composition', at(`${DESCRIBE}/tests/fixtures/sections-composition.json`), '--settings', at(`${DESCRIBE}/tests/fixtures/sections-settings.json`))),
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
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!RUNS[only]) throw new Error(`no run for ${only}`);
  await RUNS[only]();
}
