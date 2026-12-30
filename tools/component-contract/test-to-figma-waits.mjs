#!/usr/bin/env node
// tools/component-contract/to-figma.mjs: a drawing waits on Figma within a bound. A call, a font or a timer that never answers
// is said and ended, in a new drawing and in an update in place. test-to-figma.mjs holds the plan and the rest.
import fs from 'node:fs';
import { DEADLINES, HEARD, pairProps, pluginCode, runCode, unansweredOf } from './to-figma.mjs';
import { ok, passed, patchSource, run } from './fixtures/drawn-offline.mjs';
import { fakeNode, pluginData, creates, watchTimers } from './fixtures/figma-stand-ins.mjs';
import { saysNothing } from './fixtures/page-stand-ins.mjs';
import { always, gives, itself, never } from '../shared/fixtures/answers.mjs';
import { NS as DATA_NS } from '../shared/cloud-draw.mjs';

{ // no call to Figma that waits can hold a drawing (2026-11-30: two components timed out on every redraw, with no hint of
  // where): each is bounded by its kind, its silence said; and the drawing says where it is as it goes
  const { unansweredFrom } = await import('./to-figma.mjs');
  // (both programs whole, a new drawing and an update in place: whatever either waits on Figma for, a write too)
  const CALL = /\.(?!all\b)\w+Async\(|\b(either|imp|importVar|importStyle)\(|\bawait \w+\[\w+\]\(|\$\{LOAD_PAGES\}/, BOUND = /\b(answer|tried|read|answered|settle|listing|__bounded|__within|__asked|inTime|put|restyle)\(/, HELPER = /^\s*const (either|imp|lent|importVar|importStyle|LOAD_PAGES) = /;
  const c0 = { contract: 1, component: 'C', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] };
  const loose = (code) => code.split('\n').filter((l) => CALL.test(l) && !BOUND.test(l) && !HELPER.test(l) && !/^\s*\/\//.test(l)).map((l) => l.trim().slice(0, 100));
  for (const [what, code] of [['a new drawing', runCode(c0, {}, {})], ['an update in place', runCode(c0, {}, { patch: { set: '1:2', drawn: true } })]]) {
    ok(`every call ${what} waits on Figma for, from its first line to its last, is bounded, and the helpers that wrap an import (either, imp, lent, importVar, importStyle) are only ever called under a bound`, !loose(code).length, loose(code));
    // (each wait found by itself: with any one line's bound taken off, that line is named)
    const lines = code.split('\n'), bounded = lines.map((l, i) => [l, i]).filter(([l]) => CALL.test(l) && BOUND.test(l) && !HELPER.test(l) && !/^\s*\/\//.test(l));
    ok(`…and a wait of ${what} left with no bound is named, whichever it is (${bounded.length} lines)`, bounded.length > 5 && bounded.every(([l, i]) => loose(lines.with(i, l.replace(new RegExp(BOUND, 'g'), 'free(')).join('\n')).length === 1)); }
  // (and every other program: the file's own text, whatever is sent from it, a lookup, a read back, a claim, one added later)
  { const file = fs.readFileSync(new URL('./to-figma.mjs', import.meta.url), 'utf8').replace(/^ *\/\*[\s\S]*?\*\/$/gm, (c) => c.replace(/[^\n]/g, '')), free = loose(file);
    ok('every call any code to-figma.mjs sends waits on Figma for is bounded, a read as a drawing', !free.length, free);
    for (const line of ['  await pg.loadAsync();', '  const st = await figma.getStyleByIdAsync(id);']) ok(`…and one put there with no bound is named: ${line.trim()}`, loose(file.replace('export const lookupSource', () => `${line}\nexport const lookupSource`)).length === free.length + 1); }
  // (…and one that stays silent ends its call, named, as a call that ran out of its time: busyRead's own words)
  { const F = await import('./to-figma.mjs'), was = globalThis.figma, layer = { type: 'TEXT', name: 'T', textStyleId: 's' }, want = { styles: ['a'], icons: [], vars: [], fillStyles: [], swaps: [], components: [] };
    const ends = async (code, more) => { globalThis.figma = { loadAllPagesAsync: gives(null), getStyleByIdAsync: gives(null), getNodeByIdAsync: gives(null), ...more, root: { children: [], findAllWithCriteria: () => [layer] } }; try { await new (async () => {}).constructor(code)(); return 'answered'; } catch (e) { return e.message; } finally { globalThis.figma = was; } };
    for (const [what, code, silent, named] of [['the lookup', F.lookupSource(want, 5020), 'getStyleByIdAsync', 'a text style'], ['the lookup', F.lookupSource(want, 5020), 'loadAllPagesAsync', 'the pages of the file'], ['the read back', F.readbackSource('C', '1:2', 'C', 5020), 'getNodeByIdAsync', 'the drawn set'], ["the library's modes", F.modeCopiesCode('C', 5020), 'loadAllPagesAsync', 'the pages of the file']]) {
      const said = await ends(code, { [silent]: () => never() }), control = await ends(code, {});
      ok(`${what} left unanswered at ${silent} ends in its time, saying at what`, said === `${named} timed out: no answer from Figma` && control === 'answered', [said, control]); } }
  const pd = { 'to-figma-running': '1' }, sets = [], texts = [];
  let stepWrites = 0, onFrame = () => {};
  const mk = (type, extra = {}) => fakeNode(type, { ...extra,
    appendChild(c) { if (c.name === 'Cell' && c.type === 'INSTANCE') { if (refuseAppend) throw new Error('in appendChild: unloaded font'); log.push('append'); } c.parent = this; this.children.push(c); } });
  // a placed Cell with three props, its words in a font Figma never loads, and inside it an Icon whose main component
  // Figma never gives
  const main = mk('COMPONENT', { name: 'Cell', key: 'k-cell' });
  main.createInstance = () => {
    const i = mk('INSTANCE', { name: 'Cell', effectStyleId: '', componentProperties: { Size: { type: 'VARIANT', value: 'S', variantOptions: ['S', 'M'] }, 'Show#1:0': { type: 'BOOLEAN', value: false }, 'Label#2:0': { type: 'TEXT', value: perVariant ? 'Hi' : '' }, 'Icon#3:0': { type: 'INSTANCE_SWAP', value: 'n-now' } } });
    i.setProperties = (p) => { log.push('props'); sets.push(Object.keys(p).map((k) => k.split('#')[0]).join('+')); if (p['Label#2:0'] === 'bad') throw new Error('refused'); if (p['Icon#3:0']) throw new Error('not a preferred instance'); if (perVariant) { for (const [k, v] of Object.entries(p)) i.componentProperties[k].value = v; if (p.Size === 'M') i.componentProperties['Label#2:0'].value = 'Bye'; } };
    i.getMainComponentAsync = gives(main);
    i.findAllWithCriteria = () => (words ? i.children.filter((c) => c.type === 'TEXT' && !(noteHidden && c.name === 'Note')) : [mk('TEXT', { name: 'Words', fontName: { family: slowWords ? 'Slow' : 'Fast', style: 'Regular' } })]);
    for (const [name, family] of words ? [['Words', slowWords ? 'Slow' : 'Fast'], ['Note', noteHidden ? 'Slow' : 'Fast']] : []) i.appendChild(mk('TEXT', { name, characters: 'x', fontName: { family, style: 'Regular' } }));
    // (two icons of two names: of one name, which is which is not recorded, and neither is found, no-guess audit row 60)
    for (const name of ['Icon', 'Icon 2']) { const icon = mk('INSTANCE', { name }); icon.getMainComponentAsync = () => (iconsSilent ? new Promise(() => {}) : Promise.resolve(null)); i.appendChild(icon); }
    return i;
  };
  let iconsSilent = false, perVariant = false, words = false, slowWords = false, newSilent = false, noteHidden = false, refuseAppend = false;
  const log = [];
  const saved = globalThis.figma, quiet = globalThis.setTimeout, waits = [];
  // (and a page of a component drawn here, which Figma refuses to load)
  const refusing = { type: 'PAGE', name: '_Part', children: [], loadAsync: () => Promise.reject(new Error('cannot load')) };
  globalThis.figma = { root: { children: [refusing], ...pluginData(pd), setSharedPluginData(ns, k, v) { if (k === 'to-figma-step') stepWrites++; pd[k] = v; }, findAllWithCriteria: always([]) }, currentPage: mk('PAGE'), mixed: Symbol('mixed'),
    ...creates(mk), createFrame: () => { onFrame(); return mk('FRAME'); }, createText: () => { const t = mk('TEXT', { fontName: { family: 'Inter', style: 'Regular' } }); texts.push(t); return t; },
    combineAsVariants: (ns) => { const set = mk('COMPONENT_SET', { resizeWithoutConstraints() {}, addComponentProperty: (name) => `${name}#0:1` }); for (const c of ns) set.appendChild(c); return set; },
    loadFontAsync: (f) => (log.push(`font ${f.family}`), /^(Slow|Brand Sans)$/.test(f.family) || (newSilent && f.family === 'Inter') ? never() : Promise.resolve()), listAvailableFontsAsync: async () => [{ fontName: { family: 'Brand Sans', style: 'Bold' } }, { fontName: { family: 'Fast', style: 'Bold' } }],
    importStyleByKeyAsync: async (k) => ({ id: `S:${k}`, key: k, name: 'Body', type: 'TEXT', fontName: { family: 'Fast', style: 'Regular' } }), getStyleByIdAsync: gives(null), getNodeByIdAsync: gives(null),
    importComponentByKeyAsync: (k) => (/^k-gone/.test(k) ? never() : Promise.resolve(main)), importComponentSetByKeyAsync: (k) => (/^k-gone/.test(k) ? never() : Promise.reject(new Error('a component, not a set'))),
    variables: { importVariableByKeyAsync: gives(null), getVariableByIdAsync: gives(null), setBoundVariableForPaint: itself, createVariableAlias: saysNothing } };
  // (Figma's waits run at once, and each one's length and what the drawing said it was doing as it began are kept)
  globalThis.setTimeout = (f, ms) => { if ([2000, 8000, 30000, 60000].includes(ms)) { waits.push([ms, pd['to-figma-step']]); return quiet(f, 0); } return quiet(f, ms); };
  const held = () => new Promise((r) => { const t = quiet(() => r('held'), 3000); t.unref(); });
  const draw = (label, more = {}, swap = {}, keys = {}) => Promise.race([run('const __token = 1;\n' + pluginCode({ contract: 1, component: 'Row', props: {}, variants: [], anatomy: { root: { kind: 'container' },
    cell: { kind: 'instance', parent: 'root', name: 'Cell', component: 'Cell', key: 'k-cell', with: { Size: 'M', Show: true, Label: label, ...swap } }, 'cell/icon': { kind: 'instance', parent: 'cell', name: 'Icon', component: 'Icon' }, 'cell/icon2': { kind: 'instance', parent: 'cell', name: 'Icon 2', component: 'Icon' }, ...more } },
  { variants: { Cell: { Cell: 'k-cell' }, Gone: { Gone: 'k-gone' } }, ...keys })), held()]);
  const waited = (re) => waits.filter(([, s]) => re.test(s || '')).map(([ms]) => ms).join();
  try {
    iconsSilent = true; waits.length = 0;
    // (each 10 s beat ticked once as it is set, and each one counted till it is cleared)
    const quietI = globalThis.setInterval, quietC = globalThis.clearInterval, beats = new Set();
    let beaten = 0;
    globalThis.setInterval = (f, ms) => { const h = quietI(f, 1e9); h.unref(); if (ms === 10000) { beats.add(h); beaten++; } return h; };
    globalThis.clearInterval = (h) => { beats.delete(h); quietC(h); };
    const busy = await draw('Hi').finally(() => { globalThis.setInterval = quietI; globalThis.clearInterval = quietC; });
    iconsSilent = false;
    ok('…while a read of the file\'s own waits its minute, no timer beats inside the call (the claim\'s lapse outlasts the wait)',
      beaten === 0 && beats.size === 0, { beaten, left: beats.size });
    ok('…a read of the file\'s own Figma never answers (the main component of a placed instance) refuses the drawing, naming where, after one wait of a minute: the last good drawing stays',
      busy !== 'held' && /^Figma busy: refused at variant 1 of 1 .*› cell\/icon › the main component of Icon$/.test(busy.refused || '') && JSON.stringify(busy.unanswered) === '["the main component of Icon (no answer: Figma busy)"]', { busy, waits });
    ok('…the breaker: the next read, of the second icon, is never waited on a minute more', waited(/the main component of Icon( 2)?$/) === '60000', waits);
    ok('…and as it waited, the drawing had said where it was: the variant, the part and the call', waits.some(([, x]) => /variant 1 of 1 .*› cell\/icon › the main component of Icon$/.test(x || '')), waits);
    ok('…an own-file read\'s silence is unanswered as an import\'s is', JSON.stringify(unansweredOf(['the page P (no answer: Figma busy)', 'font of x (no answer)'])) === '["the page P (no answer: Figma busy)"]');
    const pageRefused = await draw('Hi', { part: { kind: 'instance', parent: 'root', name: 'Part', component: '_Part', order: 5 } });
    ok('…a read of the file\'s own that Figma refuses is said as a row, never swallowed', pageRefused !== 'held' && pageRefused.missing.includes('the page _Part (cannot load)'), pageRefused);
    waits.length = 0; slowWords = true;
    const res = await draw('Hi', { title: { kind: 'text', parent: 'root', name: 'Title', typography: 'literal 14/20 bold Brand Sans', content: 'Hi', order: 1 }, gone: { kind: 'instance', parent: 'root', name: 'Gone', component: 'Gone', key: 'k-gone', order: 2 } });
    ok('…a library\'s import Figma never answers: 8 s and one retry, said as no answer, the one silence that refuses the drawing',
      res.missing.includes('Gone Gone (no answer)') && waited(/› Gone Gone$/).replace(',2000', '') === '8000,8000' && JSON.stringify(unansweredOf(res.missing)) === '["Gone Gone (no answer)"]', { missing: res.missing, waits });
    // (report 5977a55f: the retry asked after a pause of 2 s, never at once, and the drawing goes on past it: the parts
    // after the import still drawn, the silence named, never the drawing stopped there)
    ok('…its retry asked after a pause of 2 s (Figma throttles a burst of imports), and the drawing goes on past it, the import named',
      waited(/› Gone Gone$/) === '8000,2000,8000' && waits.findIndex(([, x]) => /› Gone Gone$/.test(x || '')) < waits.findIndex(([, x]) => /› cell\/icon › /.test(x || '')) && res.missing.includes('Gone (its key would not import)'), { waits, missing: res.missing });
    slowWords = false;
    ok('…a placed instance whose words\' font never loads keeps its place, its props never set (they rebuild those words), said once',
      res.missing.includes("Cell's props (a font of its words did not load: not set)") && !res.missing.some((m) => /drawn as a box/.test(m)), res.missing);
    ok('…a font Figma never loads: half a minute, once, said as `font of` and its own name, never refusing; a placed instance\'s words\' font so too',
      res.missing.includes('font of Brand Sans Bold (no answer)') && res.missing.includes('font of Slow Regular (no answer)') && waited(/› font of Slow Regular$/) === '30000' && waited(/font of Brand Sans Bold$/) === '30000', { missing: res.missing, waits });
    ok('…and a literal whose font never answered is never set in it (Figma would refuse it, "unloaded font"): its text keeps the font it was made in',
      texts.length > 1 && texts.every((t) => t.fontName.family === 'Inter') && res.missing.some((m) => /^literal 14\/20 bold Brand Sans \(no face of Brand Sans for bold loads\)$/.test(m)), { fonts: texts.map((t) => t.fontName), missing: res.missing });
    // four library imports in a row that Figma never answers (its servers out of reach): the first three wait their 16 s,
    // the fourth is not asked, said as the variables' breaker says it; each would cost 16 s more, and a drawing of many
    // parts outran its nine minutes (2026-12-04)
    waits.length = 0;
    const gones = Object.fromEntries([1, 2, 3, 4].map((i) => [`gone${i}`, { kind: 'instance', parent: 'root', name: `Gone${i}`, component: `Gone${i}`, key: `k-gone${i}`, order: i }]));
    const four = await draw('Hi', gones, {}, { variants: { Cell: { Cell: 'k-cell' }, ...Object.fromEntries([1, 2, 3, 4].map((i) => [`Gone${i}`, { [`Gone${i}`]: `k-gone${i}` }])) } });
    ok('…three library imports unanswered in a row: the next is not asked, said as no answer, so the drawing is still refused',
      four !== 'held' && waited(/› Gone[123] Gone[123]$/) === '8000,2000,8000,8000,2000,8000,8000,2000,8000' && waited(/› Gone4 Gone4$/) === ''
      && four.missing.includes('Gone4 Gone4 (no answer: the library answered none of the last three)') && unansweredOf(four.missing).length === 4, { missing: four && four.missing, waits });
    // (only imports asked one after another count: a burst asked side by side, slow together, is not the library's
    // silence three times, so the import after it is still asked; after review)
    waits.length = 0;
    const burst = await draw('Hi', { gone1: gones.gone1 }, {}, { variants: { Cell: { Cell: 'k-cell' }, Gone1: { Gone1: 'k-gone1' } }, sets: { A: 'k-goneA', B: 'k-goneB', C: 'k-goneC', D: 'k-goneD' } });
    ok('…a side-by-side burst of four unanswered imports does not trip the breaker: the next import is asked',
      burst !== 'held' && waited(/› Gone1 Gone1$/) === '8000,2000,8000' && !burst.missing.some((m) => /none of the last three/.test(m)), { missing: burst && burst.missing, waits });
    ok('…eval reads what went unanswered from the runner\'s one line of JSON, a layer name\'s commas and colons whole, never from the prose',
      JSON.stringify(unansweredFrom('refused: an import went unanswered: Row, a: b (no answer)\nunanswered: ["Row, a: b (no answer)"]\n')) === '["Row, a: b (no answer)"]'
      && JSON.stringify(unansweredFrom('refused: an import went unanswered: Space/150 (no answer)\n')) === '[]');
    sets.length = 0;
    await draw('Hi', {}, { Size: 'S' });
    ok("an instance's props are set in one call, not one a prop: each call rebuilds the instance", JSON.stringify(sets) === '["Show+Label"]', sets);
    sets.length = 0;
    await draw('Hi');
    ok('…a variant that changes is set first, alone, the rest after it', JSON.stringify(sets) === '["Size","Show+Label"]', sets);
    // (review of 2026-12-01: a text each variant words its own way, at the contract's value before the variant changed
    // and another after it, was compared before the change and left unset)
    sets.length = 0; perVariant = true;
    await draw('Hi').finally(() => { perVariant = false; });
    ok('…a prop at its value only before the variant changed is compared after it, and set', JSON.stringify(sets) === '["Size","Show+Label"]', sets);
    sets.length = 0;
    await draw('', {}, { Show: false });
    ok('…a variant that changes with nothing else to set: one call', JSON.stringify(sets) === '["Size"]', sets);
    // (a swap the contract gives before the variant: the variant set first, so the swap's component is chosen against it)
    sets.length = 0;
    await draw('Hi', { cell: { kind: 'instance', parent: 'root', name: 'Cell', component: 'Cell', key: 'k-cell', with: { Icon: 'Cell', Size: 'M' } } });
    ok('…a swap given before the variant is set after it', JSON.stringify(sets) === '["Size","Icon"]', sets);
    sets.length = 0;
    const refused = await draw('Hi', {}, { Icon: 'Cell' });
    ok('…a swap Figma refuses is said with its prop, and the drawing goes on', refused !== 'held' && !(refused instanceof Error) && refused.missing.includes('Cell Icon=Cell (not a preferred instance)'), refused);
    sets.length = 0;
    const bad = await draw('bad');
    ok('…one Figma refuses is set again a prop at a time, so the one refused is said and the rest are set',
      JSON.stringify(sets) === '["Size","Show+Label","Show","Label"]' && bad.missing.includes('Cell Label=bad (refused)'), { sets, missing: bad.missing });
    // the step written at most every half second but before each wait: sixty parts drawn at once are a few writes
    const frames = Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`f${i}`, { kind: 'container', parent: 'root', name: `F${i}`, order: 3 + i }]));
    stepWrites = 0;
    await draw('Hi', frames);
    ok('the step is written at most every half second, and before each wait: sixty parts drawn at once are a handful of writes', stepWrites > 0 && stepWrites < 15, stepWrites);
    // a drawing given up on writes no step more (its clock run a second a call, so nothing is held back by the half second)
    const now = Date.now; let clock = now(), after = null;
    Date.now = () => (clock += 1000);
    let made = 0;
    onFrame = () => { if (++made === 30) { pd['to-figma-running'] = 'newer'; after = stepWrites; } };
    try { await draw('Hi', frames).catch(() => null); } finally { Date.now = now; onFrame = () => {}; pd['to-figma-running'] = '1'; }
    ok('…a drawing given up on writes no step more', after !== null && stepWrites === after, { after, stepWrites });
    // (2026-12-01) a font is loaded once a run, never once per text per variant: a placed text's words were loaded at
    // every variant, so a font Figma never answers waited its half minute in each, and a slider of 120 variants outran
    // its time at variant 86 on one label's font; one that never answers is given up once and said once
    words = true; slowWords = true; waits.length = 0;
    const loads = {}, load = globalThis.figma.loadFontAsync;
    globalThis.figma.loadFontAsync = (f) => { loads[`${f.family} ${f.style}`] = (loads[`${f.family} ${f.style}`] || 0) + 1; return load(f); };
    const sizes = ['a', 'b', 'c', 'd'];
    const many = await Promise.race([run('const __token = 1;\n' + pluginCode({ contract: 1, component: 'Row', props: { size: { type: 'enum', values: sizes, default: 'a', figma: 'Size' } }, variants: [], anatomy: { root: { kind: 'container' },
      cell: { kind: 'instance', parent: 'root', name: 'Cell', component: 'Cell', key: 'k-cell', with: {} },
      'cell/words': { kind: 'text', parent: 'cell', name: 'Words', content: 'Go', autoResize: 'height' }, 'cell/note': { kind: 'text', parent: 'cell', name: 'Note', content: 'Go', autoResize: 'height' },
      one: { kind: 'text', parent: 'root', name: 'One', typography: 'literal 14/20 bold Brand Sans', content: 'Hi', order: 1 }, two: { kind: 'text', parent: 'root', name: 'Two', typography: 'literal 16/24 bold Brand Sans', content: 'Hi', order: 2 } } },
    { variants: { Cell: { Cell: 'k-cell' } } })), held()]).finally(() => { globalThis.figma.loadFontAsync = load; words = false; slowWords = false; });
    const silent = many !== 'held' && many.missing ? many.missing.filter((m) => /^font of .*\(no answer\)$/.test(m)) : many;
    ok('…a font is loaded once a run, whatever asks for it: each placed text\'s font once across its variants, a face two literals share once',
      many !== 'held' && loads['Slow Regular'] === 1 && loads['Fast Regular'] === 1 && loads['Brand Sans Bold'] === 1, { loads, many });
    ok('…and a font that never answers, a placed instance\'s words\' or a literal\'s, is waited on once across the variants, and said once',
      waited(/font of Slow Regular$/) === '30000' && waited(/font of Brand Sans Bold$/) === '30000' && JSON.stringify(silent) === '["font of Brand Sans Bold (no answer)","font of Slow Regular (no answer)"]', { waits, silent });
    // a new text is made in Figma's font for one: where that never loads, its words and sizing are written in its own
    // style's or literal's font where that loaded, else not written, said (Figma refuses them, "unloaded font")
    newSilent = true; texts.length = 0;
    const plain = await draw('Hi', { a: { kind: 'text', parent: 'root', name: 'Plain', typography: 'Caption', content: 'One', autoResize: 'height', order: 1 },
      b: { kind: 'text', parent: 'root', name: 'Lit', typography: 'literal 14/20 bold Fast', content: 'Two', order: 2 }, c: { kind: 'text', parent: 'root', name: 'Styled', typography: 'Body', content: 'Three', order: 3 } }, {}, { styles: { Body: 'k-body' } }).finally(() => { newSilent = false; });
    const madeAs = (name) => texts.find((t) => t.name === name) || {};
    ok('…a new text whose font never loads: its words and sizing not written, said; written in its literal\'s or its style\'s font where that loaded',
      plain !== 'held' && plain.missing.includes("Plain's words and sizing (no font of it loaded: not written)") && !madeAs('Plain').characters && !madeAs('Plain').textAutoResize
      && madeAs('Lit').characters === 'Two' && madeAs('Lit').fontName.style === 'Bold' && madeAs('Styled').characters === 'Three' && madeAs('Styled').fontName.family === 'Fast',
      { missing: plain.missing, made: texts.map((t) => [t.name, t.characters, t.fontName]) });
    // a placed text whose sizing changes, its font not loaded: said, its sizing left as it was
    words = true; noteHidden = true;
    const sized = await draw('Hi', { 'cell/note': { kind: 'text', parent: 'cell', name: 'Note', content: 'Go', autoResize: 'height' } }).finally(() => { words = false; noteHidden = false; });
    ok("…a placed text whose sizing changes and whose font never loads: said, its sizing left as it was", sized !== 'held' && sized.missing.includes("Note's sizing (its font did not load: not set)"), sized.missing || sized);
    // a placed instance's fonts are loaded before its props are set and before it is placed (Figma refuses an unloaded
    // font in either)
    log.length = 0;
    await draw('Hi');
    const at = (x) => log.indexOf(x);
    ok("a placed instance's words' font is loaded before its props are set and before it is placed", at('font Fast') >= 0 && at('font Fast') < at('props') && at('props') < at('append'), log);
    // one Figma will not place for a font of its words not loaded ("unloaded font"): a box of its size in its place,
    // said once, and its parts not drawn, never loose inside the box
    refuseAppend = true;
    const comps = [], mkComp = globalThis.figma.createComponent;
    globalThis.figma.createComponent = () => { const c = mkComp(); comps.push(c); return c; };
    const refusedAt = await draw('Hi', { cell: { kind: 'instance', parent: 'root', name: 'Cell', component: 'Cell', key: 'k-cell', width: 40, height: 20, with: {} }, 'cell/icon': { kind: 'instance', parent: 'cell', name: 'Icon', component: 'Icon' }, 'cell/icon_2': { kind: 'instance', parent: 'cell', name: 'Icon', component: 'Icon' } })
      .finally(() => { refuseAppend = false; globalThis.figma.createComponent = mkComp; });
    const kids = (comps[0] || { children: [] }).children, box = kids.find((c) => c.name === 'Cell') || {};
    ok('…one Figma will not place for an unloaded font is a box of its size in its place, said once, its parts not drawn inside it',
      refusedAt !== 'held' && !kids.some((c) => c.type === 'INSTANCE') && box.type === 'FRAME' && box.width === 40 && box.height === 20 && !box.children.length
      && refusedAt.missing.filter((m) => /drawn as a box/.test(m)).length === 1 && refusedAt.missing.includes("Cell's parts (inside a box: not drawn)") && !refusedAt.missing.some((m) => /^Icon /.test(m)),
      { missing: refusedAt.missing, kids: kids.map((c) => [c.type, c.name, c.width, c.height]) });
    // (review of 4207b1a1: a layer cut as the component's own of one boxed for its font is not drawn, as its parts are not;
    // nothing is said of it, neither the box's parts nor a style it alone needs)
    refuseAppend = true;
    const fontCell = { cell: { kind: 'instance', parent: 'root', name: 'Cell', component: 'Cell', key: 'k-cell', width: 40, height: 20, with: {} } };
    const fontOwn = await draw('Hi', fontCell, {}, { ownParts: { '': { 'cell/mark': { kind: 'text', parent: 'cell', name: 'Mark', content: 'x', typography: 'Body', order: 0 } } }, ownUnkeyed: ['text style Body'] });
    const fontBare = await draw('Hi', fontCell).finally(() => { refuseAppend = false; });
    ok('…a layer cut as its component\'s own under one boxed for its font is not drawn, and says nothing the box without it does not, nor its style',
      fontOwn !== 'held' && fontOwn.missing.filter((m) => /drawn as a box/.test(m)).length === 1 && JSON.stringify(fontOwn.missing) === JSON.stringify(fontBare.missing), [fontOwn.missing || fontOwn, fontBare.missing]);
    // a box's parts are not the box: no link of a part's prop lands on it, and a part kept whole under it is said as inside
    // a box, never as not found again
    refuseAppend = true; comps.length = 0;
    globalThis.figma.createComponent = () => { const c = mkComp(); c.addComponentProperty = (name) => `${name}#0:1`; comps.push(c); return c; };
    const linked = await Promise.race([run('const __token = 1;\n' + pluginCode({ contract: 1, component: 'Row', props: { label: { type: 'string', figma: 'Label' }, show: { type: 'boolean', default: true, figma: 'Show', shows: ['cell/icon'] } }, variants: [],
      anatomy: { root: { kind: 'container' }, cell: { kind: 'instance', parent: 'root', name: 'Cell', component: 'Cell', key: 'k-cell', opacity: 0.5, with: {} }, 'cell/words': { kind: 'text', parent: 'cell', name: 'Words', content: '{label}' }, 'cell/icon': { kind: 'instance', parent: 'cell', name: 'Icon', component: 'Icon' } } },
    { variants: { Cell: { Cell: 'k-cell' } } }, { whole: { '': ['cell/icon'] } })), held()]).finally(() => { refuseAppend = false; globalThis.figma.createComponent = mkComp; });
    const lbox = ((comps[0] || { children: [] }).children.find((c) => c.name === 'Cell')) || {};
    ok('…no link of a boxed part\'s prop (its words, its showing) lands on the box', linked !== 'held' && lbox.type === 'FRAME' && !lbox.componentPropertyReferences, { refs: lbox.componentPropertyReferences, missing: linked.missing });
    // covers to-figma: opacity
    ok('…a part kept whole under the box is said inside it, never not found again; the instance\'s own opacity is the box\'s',
      linked.missing.includes("Cell's parts (inside a box: not drawn)") && !linked.missing.some((m) => /not found again/.test(m)) && lbox.opacity === 0.5, { missing: linked.missing, opacity: lbox.opacity });
    // a style queued for the instance (its shadow) is set on the box that took its place, never on the instance removed
    refuseAppend = true;
    const styled = [], mkFrame = globalThis.figma.createFrame;
    globalThis.figma.createFrame = () => { const f = mkFrame(); f.setEffectStyleIdAsync = async (sid) => { styled.push(['FRAME', f.name, sid]); }; return f; };
    const shadowed = await draw('Hi', { cell: { kind: 'instance', parent: 'root', name: 'Cell', component: 'Cell', key: 'k-cell', shadow: 'Raised', with: {} } }, {}, { effects: { Raised: 'k-raised' } })
      .finally(() => { refuseAppend = false; globalThis.figma.createFrame = mkFrame; });
    // covers to-figma: effect-style
    ok('…a style queued for the instance (its shadow) is set on the box in its place, never on the instance removed',
      shadowed !== 'held' && JSON.stringify(styled) === '[["FRAME","Cell","S:k-raised"]]', { styled, missing: shadowed.missing });
  } finally { globalThis.setTimeout = quiet; globalThis.figma = saved; }
}
{ // (2026-12-01) an update in place loads every font its copy needs at once, through the same bound as the drawing,
  // before the library's set changes: one Figma never answers is waited on half a minute, once, and said, the text's own
  // fields left as they were and the rest copied; never hung on; and a run taken over or out of time while they loaded
  // changes nothing
  const { pairProps } = await import('./to-figma.mjs');
  const src = patchSource;
  const after = new Function('pairProps', 'bareProp', 'DATA_NS', `return ${src}`)(pairProps, (k) => k.replace(/#.*$/, ''), DATA_NS);
  const saved = globalThis.figma, quiet = globalThis.setTimeout, quietI = globalThis.setInterval, now = Date.now;
  const text = (name, characters, family, extra = {}) => fakeNode('TEXT', { name, characters, fontName: { family, style: 'Regular' }, fontSize: 14, opacity: 1, textStyleId: '', x: 0, y: 0, ...extra });
  const comp = (id, kids) => { const c = fakeNode('COMPONENT', { name: 'C', id, children: kids, x: 0, y: 0, findAllWithCriteria: always(kids) }); for (const k of kids) k.parent = c; return c; };
  const patchWith = async ({ onLoad = () => {} } = {}) => {
    const fresh = comp('New', [text('Label', 'New', 'Slow', { fontSize: 16, opacity: 0.5 }), text('Hint', 'New', 'Slower'), text('Same', 'Same', 'Never', { opacity: 0.5 })]), target = comp('Old', [text('Label', 'Old', 'Slow'), text('Hint', 'Old', 'Slower'), text('Same', 'Same', 'Never')]);
    const token = now(), pd = { 'to-figma-running': String(token) }, events = [];
    let tick = () => {}, stepAt = null;
    globalThis.figma = { root: pluginData(pd), mixed: Symbol('mixed'), getNodeByIdAsync: async () => fresh,
      loadFontAsync: (f) => { events.push(`load ${f.family}`); if (stepAt === null) stepAt = pd['to-figma-step'] || ''; onLoad(pd, tick); return new Promise(() => {}); } };
    globalThis.setTimeout = (f, ms) => quiet(ms === 30000 ? () => { events.push('gave up'); f(); } : f, ms === 30000 ? 0 : ms);
    globalThis.setInterval = (f, ms) => { events.push('timer'); const h = quietI(f, 1e9); h.unref(); return h; };
    try {
      const res = await Promise.race([after({ set: 'New', missing: [] }, target, token, () => {}), new Promise((r) => quiet(() => r('held'), 3000))]);
      return { res, events, target, fresh, step: stepAt };
    } finally { globalThis.setTimeout = quiet; globalThis.setInterval = quietI; globalThis.figma = saved; Date.now = now; }
  };
  const { res, events, target, step: stepSeen } = await patchWith();
  const [label, hint] = target.children;
  ok('an update in place never hangs on a font Figma never answers: it refuses before anything changes, naming the fonts, each said once',
    res !== 'held' && res.refused === 'a font would not load (Slow Regular, Slower Regular, Never Regular); nothing was changed' && res.missing.includes('font of Slow Regular (no answer)')
    && label.characters === 'Old' && hint.characters === 'Old' && label.fontSize === 14 && label.opacity === 1 && target.children[2].opacity === 1, { res, events });
  ok('…every font loaded at once before the copy, each once: two silent fonts cost one half minute, not two; no timer beats while they load',
    JSON.stringify(events) === '["load Slow","load Slower","load Never","gave up","gave up","gave up"]', events);
  ok('…and it says where it is before the wait', /the library set, its fonts$/.test(stepSeen), stepSeen);
  let beatAfter = null;
  const taken = await patchWith({ onLoad: (pd) => { pd['to-figma-running'] = 'newer'; pd['to-figma-beat'] = 'newer'; beatAfter = pd['to-figma-beat']; } });
  ok('…a run taken over while its fonts loaded changes nothing, and beats no more over the newer one', /^a newer drawing began while its fonts loaded/.test(taken.res.refused || '') && taken.target.children[0].characters === 'Old' && taken.fresh.removed && beatAfter === 'newer', { res: taken.res, beatAfter });
  // a swap brings in the drawing's texts and a text prop rewrites them: their fonts loaded before, never refused midway
  {
    const loaded = new Set();
    const inst = (main, value, kids) => { const i = { type: 'INSTANCE', name: 'Field', main, children: kids, componentProperties: { 'Label#1:0': { type: 'TEXT', value } }, x: 0, y: 0, width: 10, height: 10, boundVariables: {},
      getMainComponentAsync: async () => i.main, swapComponent(m) { i.main = m; }, setProperties(p) { if (!loaded.has('Swapped')) throw new Error('in setProperties: unloaded font'); i.componentProperties['Label#1:0'].value = p['Label#1:0']; } }; for (const k of kids) k.parent = i; return i; };
    const walk = (n) => (n.children || []).flatMap((c) => [...(c.type === 'TEXT' ? [c] : []), ...walk(c)]);
    const comp2 = (id, kids) => { const c = comp(id, kids); c.findAllWithCriteria = () => walk(c); return c; };
    const fresh = comp2('New', [inst({ id: 'B' }, 'Hi', [text('Words', 'Hi', 'Swapped')])]), target = comp2('Old', [inst({ id: 'A' }, 'Old', [])]);
    const token = now(), pd = { 'to-figma-running': String(token) };
    globalThis.figma = { root: pluginData(pd), mixed: Symbol('mixed'), getNodeByIdAsync: async () => fresh, loadFontAsync: async (f) => { loaded.add(f.family); } };
    let swapped;
    try { swapped = await after({ set: 'New', missing: [] }, target, token, () => {}).catch((e) => e); } finally { globalThis.figma = saved; }
    ok('…a swap and a text prop in the patch: the swapped-in texts\' fonts loaded before, the prop set, never refused midway',
      !(swapped instanceof Error) && target.children[0].main.id === 'B' && target.children[0].componentProperties['Label#1:0'].value === 'Hi', swapped);
    // the swapped-in texts' font refused: the update refused before anything changes, never midway
    const fresh2 = comp2('New', [inst({ id: 'B' }, 'Hi', [text('Words', 'Hi', 'Swapped')])]), target2 = comp2('Old', [inst({ id: 'A' }, 'Old', [])]);
    const token2 = now(), pd2 = { 'to-figma-running': String(token2) };
    loaded.clear();
    globalThis.figma = { root: pluginData(pd2), mixed: Symbol('mixed'), getNodeByIdAsync: async () => fresh2,
      loadFontAsync: async (f) => { if (f.family === 'Swapped') throw new Error('font not found'); loaded.add(f.family); } };
    let refusedFont;
    try { refusedFont = await after({ set: 'New', missing: [] }, target2, token2, () => {}).catch((e) => e); } finally { globalThis.figma = saved; }
    ok('…a font Figma refuses there refuses the update before it changes anything, naming the font; the library as it was',
      !(refusedFont instanceof Error) && refusedFont.refused === 'a font would not load (Swapped Regular); nothing was changed' && target2.children[0].main.id === 'A' && target2.children[0].componentProperties['Label#1:0'].value === 'Old' && fresh2.removed, refusedFont);
  }
  const late = await patchWith({ onLoad: () => { Date.now = () => now() + 400000; } });
  ok('…one out of its time once they loaded changes nothing', /^the drawing took too long while its fonts loaded/.test(late.res.refused || '') && late.target.children[0].characters === 'Old', late.res);
}
{ // 2026-12-07: Figma minimised stalled the drawing's timers: a font given 30 s waited 543 s. A deadline the timer never
  // keeps is ended by the runner's HEARD beat once it is due, and not before
  const vm = await import('node:vm');
  let now = 1000;
  const ctx = vm.createContext({ setTimeout: () => 0, Date: { now: () => now }, Promise, figma: { root: { getSharedPluginData: always('') } } });
  ctx.globalThis = ctx;
  vm.runInContext(DEADLINES, ctx);
  let ended = false;
  vm.runInContext('__after(30000)', ctx).then(() => { ended = true; });
  const beat = () => vm.runInContext(`(() => { ${HEARD} })()`, ctx);
  now += 29000; beat(); await new Promise((r) => setImmediate(r));
  const early = ended;
  now += 2000; beat(); await new Promise((r) => setImmediate(r));
  ok('a deadline whose timer never fires is ended by the next HEARD past it, never before', !early && ended && vm.runInContext('globalThis.__due.length', ctx) === 0);
  // a deadline whose race is won leaves nothing waiting: this suite, and Figma, held each one's timer up to 60 s after it (2026-12-23)
  const live = new Set(), timed = vm.createContext({ setTimeout: (f, ms) => { const t = { f, ms }; live.add(t); return t; }, clearTimeout: (t) => live.delete(t), Date, Promise });
  timed.globalThis = timed; vm.runInContext(DEADLINES, timed);
  const won = await vm.runInContext(`typeof __bounded === 'function' && __bounded(Promise.resolve('read'), 60000, null)`, timed), left = live.size, due = vm.runInContext('globalThis.__due.length', timed);
  const threw = won && await vm.runInContext(`__bounded(Promise.reject('no'), 60000, null).catch((e) => e)`, timed), leftAfterThrow = live.size;
  const lost = won && vm.runInContext(`__bounded(new Promise(() => {}), 60000, 'late')`, timed); for (const t of [...live]) { live.delete(t); t.f(); }
  ok('a deadline is dropped once what it bounds answers or fails, its timer and its place in __due; one that passes gives what is said for late', won === 'read' && left === 0 && due === 0 && threw === 'no' && leftAfterThrow === 0 && await lost === 'late', JSON.stringify({ won, left, due, threw, leftAfterThrow }));
  const { fakeFigma, runOffline } = await import('./offline-figma.mjs'), timers = watchTimers();
  try { await runOffline(pluginCode({ component: 'Chip', props: {}, anatomy: { root: { kind: 'container' }, label: { kind: 'text', in: 'root', text: 'Hi' } }, variants: [] }, {}), fakeFigma()); } finally { timers.restore(); }
  ok('…so a whole drawing leaves no deadline running behind it', timers.uncleared.size === 0, JSON.stringify([...timers.uncleared.values()]));
  ok('…and every race inside the drawing is __bounded, none on a timer or a deadline of its own', ['to-figma.mjs', 'to-figma-tokens.mjs'].every((f) => !/setTimeout\(\(\) => res?\(|__after\([^)]*\)\.then/.test(fs.readFileSync(new URL(`./${f}`, import.meta.url), 'utf8'))));
}
passed();
