#!/usr/bin/env node
// static-gates.mjs: what a generated component is judged on with no browser. Each rule is seen to fire on a sheet that
// breaks it alone and to pass one that does not; an undrawable component is never a pass; bytes are held to nothing.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CSS_GATES, unreducedMotion, iconFilesOf, drawnEach, staticOf, withStatic, withBytes, staticLine } from './static-gates.mjs';
import { ICONS, projectIcons } from './to-markup.mjs';
import { contractLibrary } from './layers.mjs';
import { qualityLines } from './eval-report.mjs';
import { qualityWorse } from './reading-gate.mjs';

let n = 0, failed = 0;
const ok = (what, cond, got) => { n++; if (!cond) { failed++; console.log(`FAIL ${what}${got === undefined ? '' : `: ${JSON.stringify(got)}`}`); } };
const same = (what, got, want) => ok(what, JSON.stringify(got) === JSON.stringify(want), got);

const card = { contract: 1, component: 'Card', props: {}, anatomy: { root: { kind: 'container', width: 48, height: 48 } }, variants: [] };
const library = contractLibrary([['card', card], ['chip', { ...card, component: 'Chip' }]]);
const layer = (css) => `@layer components {\n${css}\n}\n`;
const clean = layer('  ds-card {\n    display: flex;\n    color: var(--ink);\n  }');
const facts = { lengths: new Map([['16px', ['--spacing-16']]]), families: { pad: new Set(['--spacing-']) } };
const judged = (sheet, markup = '') => staticOf({ drawn: { card: { sheet, markup } } }, library, { folders: ['card'], ...facts });

// each css gate, on a sheet that breaks it: every key in the table has its case, so none is declared and never seen to run
const BREAKS = {
  'css:4-layers': 'ds-card { color: red; }',
  'css:4-important': layer('  ds-card {\n    color: red !important;\n  }'),
  'css:5': layer('  ds-card span {\n    color: red;\n  }'),
  'css:9': layer('  ds-card[data-state="hover"] {\n    color: red;\n  }'),
  'css:11': `${layer('  ds-container {\n    max-inline-size: 60rem;\n  }')}@layer layout { main { max-inline-size: 60rem; } }`,
  'css:16': '@layer tokens {\n  [data-theme="dark"] {\n    --ink: #fff;\n  }\n  @media (prefers-color-scheme: dark) {\n    :root {\n      --ink: #fff;\n    }\n  }\n}',
  'css:22-reason': layer('  ds-card {\n    inline-size: 37px;\n  }'),
  'css:22-token': layer('  ds-card {\n    padding: 16px;\n  }'),
  'css:39': `${layer('  ds-card > [data-part="label"] {\n    color: red;\n  }')}@layer layout { main [data-part="label"] { color: blue; } }`,
  'css:40': layer('  ds-card {\n    outline: none;\n  }'),
  'css:42': layer('  ds-card {\n    block-size: calc(var(--font-size) * var(--line-height));\n  }'),
  'css:48': layer('  ds-card > a {\n    text-decoration: none;\n  }'),
  'css:70': layer('  ds-card {\n    corner-shape: squircle;\n  }'),
};
same('every css gate has its case', Object.keys(BREAKS), Object.keys(CSS_GATES));
for (const [rule, sheet] of Object.entries(BREAKS)) ok(`${rule} fires on a sheet that breaks it, and passes the clean one`, judged(sheet).quality.card[rule] > 0 && CSS_GATES[rule](clean, facts).length === 0, judged(sheet).quality.card);
same('a clean sheet breaks nothing: judged, met, {}', (({ met, judged: j, quality, failing }) => ({ met, j, quality, failing }))(judged(clean)), { met: 1, j: 1, quality: { card: {} }, failing: [] });

// motion
const still = '@media (prefers-reduced-motion: reduce) {\n';
same('a transition with no reduced form is one finding', unreducedMotion(layer('ds-card { transition: opacity 1s; }')), ['ds-card { transition: opacity 1s }']);
same('one restated at its selector under the query has its form', unreducedMotion(layer(`ds-card { transition: opacity 1s; }\n${still}ds-card { transition: none; } }`)), []);
same('one restated at another selector, or for the other family, has not', [unreducedMotion(layer(`ds-card { transition: opacity 1s; }\n${still}ds-chip { transition: none; } }`)).length, unreducedMotion(layer(`ds-card { transition: opacity 1s; }\n${still}ds-card { animation: none; } }`)).length], [1, 1]);
same('each selector of a list needs its own', unreducedMotion(layer(`ds-card, ds-chip { transition: opacity 1s; }\n${still}ds-card { transition: none; } }`)).length, 1);
same('motion given only where none is asked to be reduced has its form', unreducedMotion(layer('@media (prefers-reduced-motion: no-preference) { ds-card { transition: opacity 1s; } }')), []);
same('transition: none is no motion, nor is one in a comment', unreducedMotion(layer('/* transition: opacity 1s; */ ds-card { transition: none; }')), []);
same('an animation and its keyframes are each said', unreducedMotion('@keyframes spin { to { rotate: 1turn; } }\n@layer components { ds-card { animation: spin 1s; } }'), ['ds-card { animation: spin 1s }', '@keyframes spin']);
same('keyframes a reduced animation names have its form', unreducedMotion(`@keyframes spin { to { rotate: 1turn; } }\n@layer components { ds-card { animation: spin 1s; } ${still}ds-card { animation: none; } } }`), []);
same('an inline style can hold no query', unreducedMotion(clean, 'h("i", { "style": "color: red; transition: opacity 1s" })'), ['inline transition: opacity 1s']);
ok('it is counted with the rest', judged(layer('  ds-card {\n    transition: opacity var(--fast);\n  }')).quality.card['motion:not-reduced'] === 1);

// icons: the file the whitelist refuses is a finding, one not there is a gap and no refusal
{
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'static-gates-'));
  const iconed = (svg) => {
    const icons = path.join(root, svg === null ? 'none' : svg.length.toString()), e = (name, order) => ({ kind: 'instance', parent: 'root', component: `Icon/${name}`, key: `k-${name}`, with: { Size: '16' }, width: 16, height: 16, order });
    fs.mkdirSync(icons, { recursive: true });
    if (svg !== null) fs.writeFileSync(path.join(icons, 'pin-16.svg'), svg);
    const lib = contractLibrary([['card', { ...card, anatomy: { ...card.anatomy, icon: e('pin', 0) } }]]);
    Object.defineProperty(lib, ICONS, { value: projectIcons({ icons, components: root, tokens: { _meta: { sources: { L: { file: 'UI library', owns: { icons: ['pin'], iconPage: 'Icon' } } } } }, framework: 'web-components' }) });
    return iconFilesOf(Object.values(lib)[0], lib);
  };
  const good = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path d="M0 0h16v16z"/></svg>';
  same('a file the whitelist takes is no finding', iconed(good), { refused: [], missing: [] });
  same('one holding a script is refused', iconed(good.replace('<path', '<script>x()</script><path')), { refused: ['pin-16.svg'], missing: [] });
  same('one not stored is missing, never refused', iconed(null), { refused: [], missing: ['pin-16.svg'] });
  fs.rmSync(root, { recursive: true, force: true });
}

// not drawn: said, with no quality, and it takes no other component with it
{
  const draw = (lib, { only } = {}) => { if (!only || only.has('chip')) throw new Error('Chip: no such part\nat x'); return { card: { sheet: clean, markup: '' } }; };
  const each = drawnEach(library, {}, draw), st = staticOf(each, library);
  same('one that cannot be drawn is not judged, its reason kept, the other judged', [st.notJudged, st.quality, st.judged, st.met], [{ chip: 'Chip: no such part' }, { card: {} }, 1, 1]);
  ok('and the line says so', /1 of 1 judged/.test(staticLine('x', st)) && /not judged 1: chip \(Chip: no such part\)/.test(staticLine('x', st)), staticLine('x', st));
}
{ const { drawn, failed: none } = drawnEach(library, { dir: null }); const st = staticOf({ drawn, failed: none }, library, facts);
  ok('the toolkit\'s own generated markup and sheet are read, their bytes with them', st.judged === 2 && st.bytes.card.sheet === Buffer.byteLength(drawn.card.sheet) && st.bytes.card.markup > 0, st); }

// one line with accessibility's, held by the same judge; bytes are on it and held to nothing
{
  const ax = { met: 1, judged: 3, rows: { name: 1 }, failing: ['chip'], quality: { card: {}, chip: { name: 1 }, lost: {} }, unread: 0 };
  const st = { quality: { card: { 'css:40': 2 }, chip: {}, extra: {} }, bytes: { card: { sheet: 10, markup: 5 }, chip: { sheet: 1, markup: 1 }, extra: { sheet: 1, markup: 1 } } };
  const one = withStatic(ax, st), at = { commit: 'c', date: 'd' }, sets = [{ names: ['card', 'chip', 'lost'], whole: true }];
  same('the two are one, a component only one judged left out', [one.quality, one.rows, one.failing, one.met], [{ card: { 'css:40': 2 }, chip: { name: 1 } }, { name: 1, 'css:40': 2 }, ['card', 'chip'], 1]);
  const [line] = withBytes(qualityLines('x', one, at, sets), st);
  same('its line holds the bytes of the components it holds', [line.leg, line.sameSet, line.bytes], ['a11y', [], { card: { sheet: 10, markup: 5 }, chip: { sheet: 1, markup: 1 } }]);
  const [grown] = withBytes([line], { bytes: { card: { sheet: 999, markup: 5 }, chip: st.bytes.chip } });
  same('a sheet that grew is not worse; a finding more is', [qualityWorse(line.quality, grown.quality).worse, qualityWorse(line.quality, { ...line.quality, card: { 'css:40': 3 } }).worse], [{}, { card: { 'css:40': [2, 3] } }]);
}

console.log(failed ? `test-static-gates: ${failed} of ${n} failed` : `test-static-gates: ${n} passed`);
process.exit(failed ? 1 : 0);
