// The case file's script (case-file.mjs) on a stand-in Figma (tools/shared/fake-clone.mjs, extended here to draw), then
// the audit's own finder over each drawn screen: every rule's case is found, an exact screen holds no other rule's
// defect, a second run leaves the same screens, and another page stays as it was.
//   node skills/figma-screens-repair/tests/test-case-file.mjs
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import * as FAKE from '../../../tools/shared/fake-clone.mjs';
import * as OV from '../../../tools/shared/overrides.mjs';
import { always } from '../../../tools/shared/fixtures/answers.mjs';
import { caseScript, PAGE } from './case-file.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const FCA = createRequire(import.meta.url)(path.join(ROOT, 'skills/figma-components-audit/scripts/probes.js'));
const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
let n = 0;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, name + (why ? '\n' + why : '')); };
const F = FAKE.L;

// (a library as its stored tokens.json holds it: spacing 8 and 16 by one variable each, 12 by two, one text size run)
const tokens = {
  collections: { G: { defaultMode: 'M', values: { M: { 'Space/8': 8, 'Space/12': 12, 'Gap/12': 12, 'Space/16': 16, 'Font/16': 16 } },
    keys: { 'Space/8': 'k8', 'Space/12': 'k12', 'Gap/12': 'kg12', 'Space/16': 'k16', 'Font/16': 'kf16' },
    scopes: { 'Space/8': ['GAP'], 'Space/12': ['GAP'], 'Gap/12': ['GAP'], 'Space/16': ['GAP'], 'Font/16': ['FONT_SIZE'] } } },
  textStyles: [{ name: 'Body/md', key: 'ts-body', family: 'Inter', weight: 'Regular', size: 16 }, { name: 'Body/lg', key: 'ts-lg', family: 'Inter', weight: 'Medium', size: 18 }],
};
const give = { component: 'comp-key', foreign: 'far-key', foreignMatch: 'match-key' };

// the stand-in's drawing: frames, texts, a component (two layers) with its instances, imports by key, detach
let seq = 100;
const make = (type, extra = {}) => FAKE.tree({ type, name: type, id: 'n' + ++seq, visible: true, children: [], fills: [], strokes: [], opacity: 1, layoutMode: 'NONE', itemSpacing: 0, paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0, ...extra });
const shared = (x) => { const d = {}; x.getSharedPluginData = (ns, k) => d[ns + '/' + k] || ''; x.setSharedPluginData = (ns, k, v) => { d[ns + '/' + k] = v; }; return x; };
const frame = (extra) => shared(Object.assign(make('FRAME', extra), { resize(w, h) { this.width = w; this.height = h; } }));
const comp = (key) => Object.assign(make('COMPONENT', { name: 'Button', key, layoutMode: 'VERTICAL', paddingTop: 8, boundVariables: { paddingTop: { id: 'V1' } } }), {
  createInstance() {
    const inst = shared(make('INSTANCE', { name: this.name, comp: this, overrides: [] }));
    inst.detachInstance = function () {
      const fr = frame({ name: this.name, layoutMode: 'VERTICAL', paddingTop: 8, boundVariables: { paddingTop: { id: 'V1' } }, detachedInfo: { type: 'COMPONENT' } });
      const at = this.parent.children.indexOf(this); this.parent.children[at] = fr; fr.parent = this.parent; this.removed = true; return fr;
    };
    for (const c of this.children) {
      const k = Object.assign(make(c.type, { name: c.name, id: 'I' + inst.id + ';' + c.id }), { opacity: 1 });
      let o = 1; Object.defineProperty(k, 'opacity', { enumerable: true, get: () => o, set: (v) => { o = v; inst.overrides = [...inst.overrides, { id: k.id, overriddenFields: ['opacity'] }]; } });
      k.parent = inst; inst.children.push(k);
    }
    return inst;
  },
});
const stand = (hang = []) => {
  const lib = comp('comp-key'); lib.children = [make('FRAME', { name: 'Body', id: 'b1' })]; FAKE.tree(lib);
  const other = comp('far-key'); other.name = 'Faraway'; other.children = [make('FRAME', { name: 'Body', id: 'b2' })]; FAKE.tree(other);
  const byKey = { 'comp-key': lib, 'far-key': other, 'match-key': lib };
  const flows = F('PAGE', 'Flows', 'P1', { children: [F('FRAME', 'Home', 'h1', { fills: [], strokes: [], children: [] })] });
  const fig = FAKE.figmaWith([flows], {
    createFrame: () => frame(), createText: () => make('TEXT', { characters: '', fontSize: 14, textStyleId: '', setTextStyleIdAsync: async function (id) { this.textStyleId = id; } }),
    importComponentByKeyAsync: (k) => (hang.includes(k) ? new Promise(() => {}) : byKey[k] ? Promise.resolve(byKey[k]) : Promise.reject(new Error('no component ' + k))),
    importStyleByKeyAsync: async (k) => ({ id: 'S:' + k }), setCurrentPageAsync: async () => {},
  });
  globalThis.figma = fig;
  return { fig, flows, home: flows.children[0] };
};
const play = (fig, o) => new AsyncFunction('figma', caseScript({ tokens, ...give, ...o }))(fig);
const cases = (fig) => (fig.root.children.find((p) => p.name === PAGE) || { children: [] }).children;

// what the audit's finder says of one screen
const defects = async (s) => {
  const verdicts = new Map();
  for (const i of s.findAll((x) => x.type === 'INSTANCE')) for (const c of i.children) if (c.opacity !== 1) verdicts.set(c.id + '|opacity', { verdict: 'real', now: c.opacity, truth: 1 });
  const r = await FCA.composedFindings(s, (x) => x.getMainComponentAsync(), [], { sources: { components: new Set(['comp-key', 'match-key']) }, overrides: OV, verdicts });
  return r.findings;
};
const IS = {
  'screen-detached': (f) => f.kind === 'detached', 'screen-text': (f) => f.kind === 'raw' && f.type === 'TEXT' && !f.styled,
  'screen-foreign': (f) => f.kind === 'foreign', 'screen-unbound': (f) => f.kind === 'unbound', 'screen-override': (f) => f.kind === 'override', move: always(false),
};

{
  const { fig, home } = stand(), before = JSON.stringify(fig.root.children[0], (k, v) => (k === 'parent' ? undefined : v));
  const r = await play(fig, {});
  const got = r.drawn.map((d) => d.rule + '/' + d.kind).sort();
  const want = ['screen-detached', 'screen-text', 'screen-unbound'].flatMap((x) => ['exact', 'near', 'none'].map((k) => x + '/' + k)).concat(['screen-foreign/exact', 'screen-foreign/near', 'screen-override/exact', 'move/exact']).sort();
  ok('every rule drawn in its kinds, the foreign one with a match but none without said missing', JSON.stringify(got) === JSON.stringify(want) && r.missing.map((m) => m.rule + '/' + m.kind).join() === 'screen-foreign/none' && r.page === PAGE, JSON.stringify(r));
  ok('each drawn screen carries its expected outcome in shared plugin data (fca / case)', r.drawn.every((d) => { const s = cases(fig).find((x) => x.id === d.id), v = JSON.parse(s.getSharedPluginData('fca', 'case')); return v.rule === d.rule && v.kind === d.kind && v.expect === d.expect && d.expect === (d.kind === 'exact' || (d.rule === 'screen-foreign' && d.kind === 'near') ? 'fixed' : 'offered'); }));
  for (const d of r.drawn) {
    const s = cases(fig).find((x) => x.id === d.id), f = await defects(s);
    if (d.rule === 'move') ok('the screen to move holds three plain instances and no defect', s.children.length === 3 && !f.length, JSON.stringify(f));
    else ok(`${d.rule} (${d.kind}): the finder finds the defect the rule needs`, f.some(IS[d.rule]), JSON.stringify(f));
    if (d.kind === 'exact') ok(`${d.rule} exact: no other rule's defect on it`, f.every(IS[d.rule]), JSON.stringify(f.filter((x) => !IS[d.rule](x))));
  }
  const pad = (k) => cases(fig).find((s) => s.name === `screen-unbound (${k})`).children[0].paddingLeft;
  ok('the paddings: exact is the one gap variable\'s 8 or 16, near the shared 12, none a value no variable has', [8, 16].includes(pad('exact')) && pad('near') === 12 && ![8, 12, 16].includes(pad('none')), [pad('exact'), pad('near'), pad('none')].join());
  const size = (k) => cases(fig).find((s) => s.name === `screen-text (${k})`).children[0].fontSize;
  ok('the text sizes: near one more than a style\'s, none a size no style has (the stand-in gives no style\'s own size back)', size('near') === 17 && size('none') === 11, [size('near'), size('none')].join());
  ok('texts end unstyled with a font set', cases(fig).filter((s) => /^screen-text/.test(s.name)).every((s) => s.children[0].textStyleId === '' && s.children[0].fontName.family === 'Inter'));
  const count = cases(fig).length;
  // (a frame of the person's own on the page stays; the second run draws what the first did, no more)
  const mine = frame({ name: 'Mine' }); fig.root.children.find((p) => p.name === PAGE).appendChild(mine);
  const r2 = await play(fig, {});
  ok('a second run leaves the same number of screens, and the page\'s own frame', cases(fig).length === count + 1 && cases(fig).includes(mine) && r2.drawn.length === r.drawn.length, `${cases(fig).length} vs ${count + 1}`);
  ok('a page the script did not draw is untouched', JSON.stringify(fig.root.children[0], (k, v) => (k === 'parent' ? undefined : v)) === before && home.children.length === 0 && fig.root.children.filter((p) => p.name === PAGE).length === 1);
}
{
  const { fig } = stand(), r = await play(fig, { foreign: null, foreignMatch: null });
  ok('no --foreign: the foreign cases are reported missing, never faked', r.missing.filter((m) => m.rule === 'screen-foreign').length === 3 && !r.drawn.some((d) => d.rule === 'screen-foreign') && cases(fig).every((s) => !/foreign/.test(s.name)), JSON.stringify(r.missing));
}
{
  const { fig } = stand(), r = await play(fig, { foreignMatch: null });
  ok('--foreign without a match: drawn as "none", the exact and near cases reported missing', r.drawn.some((d) => d.rule === 'screen-foreign' && d.kind === 'none') && r.missing.some((m) => m.rule === 'screen-foreign' && m.kind === 'exact') && r.missing.some((m) => m.rule === 'screen-foreign' && m.kind === 'near'), JSON.stringify(r));
}
{
  const { fig } = stand(['far-key']), t0 = Date.now(), r = await play(fig, { importMs: 60 });
  ok('an import that hangs is reported, the rest still drawn', r.missing.length === 3 && r.missing.every((m) => m.rule === 'screen-foreign') && r.missing.filter((m) => /did not answer/.test(m.why)).length === 2 && r.drawn.length === 11 && Date.now() - t0 < 5000, JSON.stringify(r.missing));
  ok('…and the screen of the failed case is not left behind', cases(fig).length === 11 && !cases(fig).some((s) => /foreign/.test(s.name)));
}
{
  // (tokens that cannot give a kind: one gap variable per value, no text style)
  const thin = { collections: { G: { defaultMode: 'M', values: { M: { 'Space/8': 8 } }, keys: { 'Space/8': 'k8' }, scopes: { 'Space/8': ['GAP'] } } } };
  const { fig } = stand(), r = await new AsyncFunction('figma', caseScript({ tokens: thin, ...give }))(fig);
  const m = (rule, kind) => r.missing.some((x) => x.rule === rule && x.kind === kind && x.why);
  ok('a kind the tokens cannot give is reported missing, with why', m('screen-unbound', 'near') && m('screen-text', 'exact') && m('screen-text', 'none') && !r.drawn.some((d) => d.rule === 'screen-text') && r.drawn.some((d) => d.rule === 'screen-unbound' && d.kind === 'exact'), JSON.stringify(r.missing));
}
console.log(`${n} checks passed`);
