/* A keyboard-focus boolean folded into the state (fold-states.mjs), end to end in Chrome: a small library with a button
 * that tints at Focused and draws a ring only with its boolean on, generated, rendered and read back (from-code --self). */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { findChrome } from '../shared/cdp.mjs';
import { foldStates } from './fold-states.mjs';
import { roundTrip } from './to-figma.mjs';

const { recordSettings, librarySettingsFor } = createRequire(import.meta.url)('../snapshot/projects.cjs');
let failed = 0;
const ok = (name, pass, said = '') => { if (!pass) { failed++; console.log(`FAIL ${name}${said ? `\n     ${said}` : ''}`); } else console.log(`ok ${name}`); };

const ring = { kind: 'instance', parent: 'root', component: 'Ring', key: 'kr', position: 'absolute', absolute: { x: -2, y: -2, end: -2, bottom: -2 }, constraints: { horizontal: 'stretch', vertical: 'stretch' }, order: 1 };
const button = (more = []) => ({ contract: 1, component: 'Btn', element: 'button', props: {
  showRing: { type: 'boolean', default: false, figma: 'Show ring' },
  state: { type: 'enum', values: ['enabled', 'hovered', 'focused'], default: 'enabled', figmaValues: ['Enabled', 'Hovered', 'Focused'], role: 'interaction', pointer: ['hovered', 'focused'], figma: 'State' } },
anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0, align: 'start', crossAlign: 'start', padding: { top: 0, end: 0, bottom: 0, start: 0 } }, width: 80, height: 20, background: '#ffffff' }, dot: { kind: 'container', parent: 'root', order: 0, width: 10, height: 10, background: '#0000ff' } },
variants: [{ when: { state: 'hovered' }, set: { 'root.background': '#eeeeee' } }, { when: { state: 'focused' }, set: { 'root.background': '#ffff00' } }, { when: { showRing: true, state: 'focused' }, add: { ring }, combination: true }, ...more] });
const RING = { contract: 1, component: 'Ring', props: {}, anatomy: { root: { kind: 'container', width: 20, height: 20, border: { color: '#ff0000', align: 'outside', width: 3 } } }, variants: [] };
const ruled = { '*': { 'State=Focused': { pseudo: ':focus', source: 'https://www.w3.org/TR/selectors-4/#the-focus-pseudo' }, 'Show ring=True': { pseudo: ':focus-visible', source: 'https://www.w3.org/TR/selectors-4/#the-focus-visible-pseudo' } } };

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'fold-read-'));
process.env.TOOLKIT_PROJECTS_ROOT = home;
/* One reading: the design given, the state rulings given, and what the self leg says of the button. */
function readAt(label, design, stateValues) {
  const repo = path.join(home, label), own = path.join(repo, 'figma-design-system'), comps = path.join(own, 'snapshot', 'components');
  const put = (f, x) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof x === 'string' ? x : JSON.stringify(x)); };
  put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: label, paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
  put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
  put(path.join(own, 'snapshot', 'tokens.json'), {});
  const variants = { pseudoClasses: { Hovered: ':hover', Focused: ':focus-visible' }, ...(stateValues && { stateValues }) };
  put(path.join(own, 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', variants, components: { elements: { Btn: 'button' } }, code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
  for (const [folder, c, key] of [['btn', design, 'kb'], ['ring', RING, 'kr']]) {
    put(path.join(comps, folder, 'contract.json'), c);
    put(path.join(comps, folder, 'figma.json'), { name: c.component, id: '1:1', page: 'P', description: '', props: folder === 'btn' ? { 'Show ring': 'BOOLEAN', State: ['Enabled', 'Hovered', 'Focused'] } : {}, key, default: { name: folder === 'btn' ? 'State=Enabled' : c.component, type: 'COMPONENT', w: 20, h: 20, sizing: 'FIXED/FIXED', children: folder === 'btn' ? [{ name: 'Dot', type: 'FRAME', w: 10, h: 10 }, { name: 'Ring', type: 'INSTANCE', w: 84, h: 24, main: { name: 'Ring', key: 'kr' } }] : [] }, variants: folder === 'btn' ? ['State=Hovered', 'State=Focused'].map((name) => ({ name, delta: {} })) : [], variantCount: folder === 'btn' ? 3 : 1, library: 'K' });
  }
  const r = spawnSync(process.execPath, [path.join(import.meta.dirname, 'from-code.mjs'), '--project', label, 'btn', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
  const out = path.join(own, 'round-trip', 'self', 'from-code', 'btn.json'), got = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null;
  const settings = librarySettingsFor(comps)('btn');
  if (process.env.DBG) console.log(JSON.stringify(got && got.asFigma.variants), JSON.stringify(foldStates(recordSettings({ ...design, folder: 'btn' }, settings), settings).contract.variants), JSON.stringify(got && got.notes));
  return { status: r.status, got, settings, said: r.stderr.slice(-900) };
}
/* The rows left between a design, folded as the leg folds it, and a reading. */
const rowsOf = (design, x) => { const c = recordSettings({ ...design, folder: 'btn' }, x.settings); return roundTrip(foldStates(c, x.settings).contract, x.got.asFigma, { settings: x.settings }).rows; };
const ringNote = (x) => JSON.stringify((x.got || {}).notes || []).includes("browser's own");

try {
  if (!findChrome()) ok('Chrome is here to read a folded state in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const x = readAt('ruled', button(), ruled), state = x.got && x.got.asFigma.props.state;
    ok('a ruled boolean is read back as the state\'s keyboard half, the button\'s own prop no more', x.status === 0 && !!state && state.values.slice(1).join() === 'hovered,focused,focus-visible' && !x.got.asFigma.props.showRing, JSON.stringify([x.status, x.got && Object.keys(x.got.asFigma.props), state, x.said]));
    ok('nothing differs: tinted and ringless at plain focus, tinted and ringed at keyboard focus', !!x.got && rowsOf(button(), x).length === 0, x.got && JSON.stringify(rowsOf(button(), x)).slice(0, 900));
    ok('and no ring of the browser\'s own is noted', !!x.got && !ringNote(x), x.got && JSON.stringify(x.got.notes).slice(0, 600));
    const at = (set, when) => ({ ...button(), variants: button().variants.map((v) => (JSON.stringify(v.when) === JSON.stringify(when) ? { ...v, ...set } : v)) });
    ok('a tint that is not the design\'s is a row', !!x.got && rowsOf(at({ set: { 'root.background': '#00ff00' } }, { state: 'focused' }), x).length > 0);
    ok('a ring missing at keyboard focus is a row, and so is one drawn at plain focus', !!x.got && rowsOf({ ...button(), variants: button().variants.slice(0, 2) }, x).length > 0
      && rowsOf({ ...button(), variants: [...button().variants.slice(0, 2), { when: { state: 'focused' }, add: { ring } }] }, x).length > 0);
    const n = readAt('unruled', button(), null);
    ok('with no ruling the boolean stays a prop, and the browser\'s ring is said where the design draws none', !!n.got && !!n.got.asFigma.props.showRing && ringNote(n), JSON.stringify([n.status, n.got && n.got.notes, n.said]).slice(0, 900));
  }
} finally { fs.rmSync(home, { recursive: true, force: true }); }
if (failed) { console.log(`${failed} FAILED`); process.exit(1); }
console.log('all pass');
