/*
 * Runs one converter of the round trip, or each, over the repo's own fixtures and writes what it gives under `out`:
 *   node tools/component-contract/fixtures/same-output-run.mjs <out> [converter…]
 * Started twice by test-same-output.mjs, each time in another world (same-output-world.mjs). A converter with a command
 * is run by it, so the command's own reads and order are held too. The keys of an object are written in the order the
 * converter gives them: in a contract that order is the design's.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const [out, ...only] = process.argv.slice(2);
const ROOT = fileURLToPath(new URL('../', import.meta.url)), SAMPLE = path.join(ROOT, '..', 'contract-editor', 'sample');
const req = createRequire(import.meta.url), read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const folders = fs.readdirSync(path.join(SAMPLE, 'components')).sort();
const command = (name, ...args) => {
  const r = spawnSync(process.execPath, [path.join(ROOT, name), ...args], { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.status) throw new Error(`${name} ${args.join(' ')}: ${r.stdout.slice(-300)}${r.stderr.slice(-1200)}`);
  return r.stdout;
};
const json = (dir, name, x) => fs.writeFileSync(path.join(dir, name), `${JSON.stringify(x, null, 2)}\n`);
// a code repo holding the sample library, as snapshot.config.json tells the commands of one
const repo = (dir, framework, naming) => {
  fs.cpSync(path.join(SAMPLE, 'components'), path.join(dir, 'components'), { recursive: true });
  json(dir, 'snapshot.config.json', { framework, paths: { components: 'components', componentStyles: 'styles' }, styles: { naming } });
  return ['--repo', dir];
};
const CLASS = { kind: 'class', prefix: 'ds-', part: '__' }, ELEMENT = { kind: 'element', prefix: 'ds-' };
const chip = async () => { const { walkChip } = await import('./walked-chip.mjs'); return walkChip({ sizes: ['Small', 'Medium', 'Large'] }); };

export const RUNS = {
  'derive.cjs': async (dir) => {
    const { centredGroupSpec } = await import('./centred-group-spec.mjs');
    const specs = { 'data-table-header-item': read(path.join(ROOT, 'fixtures/oracle-figma/figma.json')), 'centred-group': centredGroupSpec() };
    for (const [f, spec] of Object.entries(specs)) { fs.mkdirSync(path.join(dir, f)); json(path.join(dir, f), 'figma.json', spec); }
    command('write.cjs', dir);
  },
  'to-code.mjs': async (dir) => {
    command('to-code.mjs', ...repo(dir, 'react', CLASS));
    // (the sample's components set too few hooks on one another to have an order: two given here)
    const { edgeHooks } = await import('../to-code.mjs');
    json(dir, 'hooks.json', [...edgeHooks({ card: {} }, null, () => [['part', 'tag', 'label', 'color'], ['part', 'tag', 'icon', 'fill']])]);
  },
  'css.mjs': async (dir) => {
    const { declarations } = await import('../css.mjs'), { namesFor, HOUSE } = await import('../to-code.mjs');
    for (const f of folders) json(dir, `${f}.json`, Object.entries(read(path.join(SAMPLE, 'components', f, 'contract.json')).anatomy).map(([id, e]) => [id, declarations(e, { root: id === 'root', vector: e.kind === 'graphic' }, namesFor(HOUSE))]));
  },
  'to-markup.mjs': (dir) => {
    for (const [framework, naming] of [['react', CLASS], ['kirby', ELEMENT]]) { fs.mkdirSync(path.join(dir, framework)); command('to-markup.mjs', ...repo(path.join(dir, framework), framework, naming)); }
  },
  // (the drawing's lock is a time, given here as the caller gives it, runCode's `token`: the one value of the code that
  // is a run's own. Its other times are read inside Figma, by code that is the same text each run)
  'to-figma.mjs': async (dir) => {
    const { runCode } = await import('../to-figma.mjs');
    json(dir, 'keys.json', {});
    for (const f of folders) {
      const contract = path.join(SAMPLE, 'components', f, 'contract.json');
      fs.writeFileSync(path.join(dir, `${f}.command.js`), command('to-figma.mjs', contract, path.join(dir, 'keys.json')));
      fs.writeFileSync(path.join(dir, `${f}.run.js`), runCode(read(contract), {}, { token: 1 }));
    }
  },
  'from-code.mjs': async (dir) => {
    const { asFigma, delta } = await import('../from-code-figma.mjs'), { readerCode } = await import('../from-code-boxes.mjs');
    const contracts = folders.map((f) => read(path.join(SAMPLE, 'components', f, 'contract.json')));
    contracts.forEach((c, i) => json(dir, `${folders[i]}.json`, asFigma(c, { axisOrder: ['Size', 'Role', 'State'] })));
    json(dir, 'deltas.json', contracts.map((c, i) => delta(c.anatomy, contracts[(i + 1) % contracts.length].anatomy)));
    json(dir, 'reader.json', readerCode());
  },
  'contract-rows.mjs': async (dir) => {
    const { rowsFromWalk, rowsOf, propsOf } = await import('../contract-rows.mjs'), { derive } = req('../derive.cjs');
    json(dir, 'walked.json', rowsFromWalk((await chip()).components, { known: ['Chip', 'Glyph'] }));
    const spec = read(path.join(ROOT, 'fixtures/oracle-figma/figma.json')), contract = derive(spec, [spec.name], {});
    json(dir, 'stored.json', [rowsOf(contract, spec), propsOf(contract, spec)]);
  },
  'rest-walk.mjs': async (dir) => {
    const { walkRest } = await import('../rest-walk.mjs');
    const alias = (id) => ({ type: 'VARIABLE_ALIAS', id: `VariableID:${id}` }), flat = { relativeTransform: [[1, 0, 0], [0, 1, 0]], strokes: [], effects: [] };
    const collection = (name, values, keys) => ({ modes: [name], defaultMode: name, keys, values: { [name]: values }, alias: {} });
    const tokens = { collections: { Spacing: collection('Default', { 'Spacing/8': '8' }, { 'Spacing/8': 'k8' }), Colour: collection('Light', { 'Colour/Ink': '#111111' }, { 'Colour/Ink': 'ki' }) } };
    const sizes = ['sm', 'md', 'lg'], text = (id) => ({ ...flat, id: `${id}:t`, name: 'Label', type: 'TEXT', characters: 'Hi', size: { x: 10, y: 12 }, relativeTransform: [[1, 0, 8], [0, 1, 4]], styles: { text: 'S:1' },
      fills: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0, a: 1 }, boundVariables: { color: alias('ki/2:2') } }], style: { fontFamily: 'Inter', fontStyle: 'Medium', fontSize: 12, textAlignHorizontal: 'LEFT', lineHeightUnit: 'INTRINSIC_%', letterSpacing: 0 } });
    const doc = { ...flat, id: '9:1', name: 'Tag', type: 'COMPONENT_SET', size: { x: 40, y: 80 }, fills: [], componentPropertyDefinitions: { Size: { type: 'VARIANT', defaultValue: 'sm', variantOptions: sizes } },
      children: sizes.map((s, i) => ({ ...flat, id: `9:${i + 2}`, name: `Size=${s}`, type: 'COMPONENT', layoutMode: 'HORIZONTAL', paddingLeft: 8, paddingRight: 8, itemSpacing: 4, size: { x: 40, y: 20 }, fills: [], boundVariables: { paddingLeft: alias('k8/1:1') }, children: [text(`9:${i + 2}`)] })) };
    const r = await walkRest({ doc, tokens, components: Object.fromEntries(sizes.map((s, i) => [`9:${i + 2}`, { key: `c${i}`, name: `Size=${s}` }])), componentSets: { '9:1': { key: 'sk', name: 'Tag' } }, styles: { 'S:1': { name: 'Label/xs', styleType: 'TEXT' } }, pageName: 'Tag', textDefaults: true });
    if (!r.comp) throw new Error(`the walk refused its fixture: ${(r.unmeasured || []).join('; ')}`);
    json(dir, 'tag.json', r);
  },
};

for (const name of only.length ? only : Object.keys(RUNS)) {
  const dir = path.join(out, name);
  fs.mkdirSync(dir, { recursive: true });
  await RUNS[name](dir);
}
